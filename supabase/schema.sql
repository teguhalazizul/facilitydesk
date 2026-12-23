-- =====================================================================
-- FacilityDesk - Skema Database Supabase (PostgreSQL)
-- Sistem Pengaduan & Pemeliharaan Fasilitas Gedung
--
-- Cara pakai: buka Supabase Dashboard > SQL Editor > New query,
-- tempel seluruh isi file ini, lalu klik "Run".
-- Setelah itu jalankan file seed.sql untuk data awal & akun demo.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PROFIL PENGGUNA (terhubung ke Supabase Auth: auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null,
  role        text not null default 'pegawai' check (role in ('pegawai', 'admin')),
  role_title  text not null default 'Staf Administrasi & Umum',
  nip         text,
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now()
);

-- Fungsi bantu: apakah user yang sedang login adalah admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Buat profil otomatis saat ada akun baru mendaftar.
-- Role SELALU 'pegawai'; admin hanya bisa dijadikan lewat SQL Editor.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
begin
  insert into public.profiles (id, name, role, role_title, nip, phone, avatar_url)
  values (
    new.id,
    v_name,
    'pegawai',
    coalesce(nullif(new.raw_user_meta_data ->> 'role_title', ''), 'Staf Administrasi & Umum'),
    new.raw_user_meta_data ->> 'nip',
    new.raw_user_meta_data ->> 'phone',
    'https://ui-avatars.com/api/?background=0082c8&color=fff&size=150&name=' || replace(v_name, ' ', '+')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. DATA MASTER
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id          text primary key,
  name        text not null,
  icon        text,
  description text
);

create table if not exists public.locations (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists public.specialties (
  id          bigint generated always as identity primary key,
  name        text not null unique
);

create table if not exists public.technicians (
  id          bigint generated always as identity primary key,
  name        text not null,
  specialty   text not null,
  phone       text not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. PENGADUAN (REQUESTS)
-- ---------------------------------------------------------------------
create sequence if not exists public.ticket_seq start 1001;

create table if not exists public.requests (
  id                      uuid primary key default gen_random_uuid(),
  ticket_no               text unique not null default ('#FAC-' || nextval('public.ticket_seq')),
  category_id             text not null references public.categories (id) on update cascade,
  location                text not null,
  description             text not null check (length(trim(description)) > 0),
  urgency                 text not null default 'Sedang' check (urgency in ('Rendah', 'Sedang', 'Tinggi', 'Darurat')),
  requester_id            uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status                  text not null default 'PENDING'
                          check (status in ('PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED')),
  photo_url               text,
  assigned_technician_id  bigint references public.technicians (id) on delete set null,
  admin_notes             text not null default '',
  completion_notes        text not null default '',
  rating                  int check (rating between 1 and 5),
  feedback_comment        text not null default '',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index if not exists requests_requester_idx on public.requests (requester_id);
create index if not exists requests_status_idx on public.requests (status);
create index if not exists requests_technician_idx on public.requests (assigned_technician_id);

-- Riwayat perubahan status (timeline) tiap pengaduan
create table if not exists public.request_timelines (
  id          bigint generated always as identity primary key,
  request_id  uuid not null references public.requests (id) on delete cascade,
  status      text not null,
  note        text not null,
  created_at  timestamptz not null default now()
);

create index if not exists request_timelines_request_idx on public.request_timelines (request_id);

-- ---------------------------------------------------------------------
-- 4. ATURAN BISNIS (TRIGGER)
-- ---------------------------------------------------------------------

-- 4a. Validasi perubahan oleh pegawai & isi updated_at.
--     Pegawai hanya boleh: membatalkan tiket yang masih PENDING,
--     atau memberi rating/ulasan untuk tiket yang sudah COMPLETED.
create or replace function public.guard_request_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  -- Dijalankan dari SQL Editor / service role, atau oleh admin: bebas
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  -- Kolom yang tidak boleh diubah pegawai sama sekali
  if new.requester_id <> old.requester_id
     or new.category_id <> old.category_id
     or new.location <> old.location
     or new.description <> old.description
     or new.urgency <> old.urgency
     or new.ticket_no <> old.ticket_no
     or new.photo_url is distinct from old.photo_url
     or new.assigned_technician_id is distinct from old.assigned_technician_id
     or new.admin_notes <> old.admin_notes
     or new.completion_notes <> old.completion_notes then
    raise exception 'Pegawai tidak diizinkan mengubah data ini.';
  end if;

  if new.status <> old.status then
    if not (old.status = 'PENDING' and new.status = 'CANCELLED') then
      raise exception 'Pengaduan hanya bisa dibatalkan selama masih menunggu verifikasi.';
    end if;
  end if;

  if (new.rating is distinct from old.rating or new.feedback_comment <> old.feedback_comment)
     and old.status <> 'COMPLETED' then
    raise exception 'Penilaian hanya bisa diberikan untuk pengaduan yang sudah selesai.';
  end if;

  return new;
end;
$$;

drop trigger if exists requests_guard_update on public.requests;
create trigger requests_guard_update
  before update on public.requests
  for each row execute function public.guard_request_update();

-- 4b. Catat timeline otomatis setiap ada pengaduan baru / perubahan status / ganti teknisi
create or replace function public.log_request_timeline()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   text;
  v_tech    text;
  v_note    text;
begin
  select name into v_actor from public.profiles where id = auth.uid();
  v_actor := coalesce(v_actor, 'Sistem');

  if new.assigned_technician_id is not null then
    select name || ' (' || specialty || ')' into v_tech
    from public.technicians where id = new.assigned_technician_id;
  end if;

  if tg_op = 'INSERT' then
    select name into v_actor from public.profiles where id = new.requester_id;
    insert into public.request_timelines (request_id, status, note)
    values (new.id, 'PENDING', 'Pengaduan diajukan oleh ' || coalesce(v_actor, 'pemohon') || '.');
    return new;
  end if;

  if new.status <> old.status then
    v_note := case new.status
      when 'ACCEPTED'    then 'Diterima oleh Admin (' || v_actor || ')' ||
                              coalesce('. Ditugaskan ke ' || v_tech, '') || '.'
      when 'IN_PROGRESS' then 'Teknisi mulai mengerjakan perbaikan.'
      when 'COMPLETED'   then 'Pekerjaan selesai dan tiket ditutup oleh ' || v_actor ||
                              case when new.completion_notes <> '' then '. Catatan: ' || new.completion_notes else '.' end
      when 'REJECTED'    then 'Pengaduan ditolak oleh Admin (' || v_actor || ').' ||
                              case when new.admin_notes <> '' then ' ' || new.admin_notes else '' end
      when 'CANCELLED'   then 'Pengaduan dibatalkan oleh ' || v_actor || '.'
      else 'Status diubah menjadi ' || new.status || '.'
    end;
    insert into public.request_timelines (request_id, status, note)
    values (new.id, new.status, v_note);
  elsif new.assigned_technician_id is distinct from old.assigned_technician_id
        and new.assigned_technician_id is not null then
    insert into public.request_timelines (request_id, status, note)
    values (new.id, 'ASSIGNED', 'Petugas dialihkan ke ' || coalesce(v_tech, 'teknisi') || '.');
  end if;

  return new;
end;
$$;

drop trigger if exists requests_log_insert on public.requests;
create trigger requests_log_insert
  after insert on public.requests
  for each row execute function public.log_request_timeline();

drop trigger if exists requests_log_update on public.requests;
create trigger requests_log_update
  after update on public.requests
  for each row execute function public.log_request_timeline();

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (hak akses per baris data)
-- ---------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.categories        enable row level security;
alter table public.locations         enable row level security;
alter table public.specialties       enable row level security;
alter table public.technicians       enable row level security;
alter table public.requests          enable row level security;
alter table public.request_timelines enable row level security;

-- Profiles: pegawai melihat profilnya sendiri, admin melihat semua
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- Data master: semua user login boleh membaca, hanya admin yang mengubah
do $$
declare t text;
begin
  foreach t in array array['categories', 'locations', 'specialties', 'technicians'] loop
    execute format('drop policy if exists "%1$s_select" on public.%1$I', t);
    execute format('create policy "%1$s_select" on public.%1$I for select to authenticated using (true)', t);
    execute format('drop policy if exists "%1$s_admin_write" on public.%1$I', t);
    execute format('create policy "%1$s_admin_write" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Requests
drop policy if exists "requests_select" on public.requests;
create policy "requests_select" on public.requests
  for select to authenticated
  using (requester_id = auth.uid() or public.is_admin());

drop policy if exists "requests_insert" on public.requests;
create policy "requests_insert" on public.requests
  for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'PENDING'
    and assigned_technician_id is null
    and rating is null
  );

drop policy if exists "requests_update" on public.requests;
create policy "requests_update" on public.requests
  for update to authenticated
  using (requester_id = auth.uid() or public.is_admin())
  with check (requester_id = auth.uid() or public.is_admin());

-- Timeline: bisa dibaca jika pengaduannya bisa dibaca. Ditulis hanya oleh trigger.
drop policy if exists "timelines_select" on public.request_timelines;
create policy "timelines_select" on public.request_timelines
  for select to authenticated
  using (
    exists (
      select 1 from public.requests r
      where r.id = request_id
        and (r.requester_id = auth.uid() or public.is_admin())
    )
  );

-- Fungsi trigger tidak boleh dipanggil langsung lewat API;
-- is_admin() hanya untuk user yang sudah login (dipakai oleh policy).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_request_update() from public, anon, authenticated;
revoke execute on function public.log_request_timeline() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 6. STORAGE: bucket foto bukti kerusakan
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "request_photos_read" on storage.objects;
create policy "request_photos_read" on storage.objects
  for select using (bucket_id = 'request-photos');

-- Pegawai hanya boleh upload ke folder miliknya sendiri: <user_id>/nama-file.jpg
drop policy if exists "request_photos_upload" on storage.objects;
create policy "request_photos_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'request-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------
-- 7. REALTIME: perubahan pengaduan langsung tampil tanpa refresh
-- ---------------------------------------------------------------------
do $$
begin
  begin
    alter publication supabase_realtime add table public.requests;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.request_timelines;
  exception when duplicate_object then null;
  end;
end $$;

-- ---------------------------------------------------------------------
-- 8. PROFIL & MANAJEMEN PENGGUNA
-- ---------------------------------------------------------------------

-- Setiap pengguna boleh mengubah profilnya sendiri; admin boleh mengubah semua.
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Peran hanya boleh diubah admin, dan admin tidak bisa mengubah perannya sendiri
-- (supaya selalu ada minimal satu admin yang aktif).
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.id <> old.id then
    raise exception 'ID profil tidak bisa diubah.';
  end if;
  if length(trim(new.name)) = 0 then
    raise exception 'Nama tidak boleh kosong.';
  end if;
  if new.role <> old.role then
    if not public.is_admin() then
      raise exception 'Hanya admin yang boleh mengubah peran pengguna.';
    end if;
    if old.id = auth.uid() then
      raise exception 'Anda tidak bisa mengubah peran akun sendiri.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Daftar pengguna lengkap dengan email & status aktif (khusus admin)
create or replace function public.admin_list_users()
returns table (
  id uuid,
  email text,
  name text,
  role text,
  role_title text,
  nip text,
  phone text,
  avatar_url text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  is_active boolean,
  request_count bigint
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh melihat daftar pengguna.';
  end if;
  return query
    select p.id, u.email::text, p.name, p.role, p.role_title, p.nip, p.phone, p.avatar_url,
           p.created_at, u.last_sign_in_at,
           (u.banned_until is null or u.banned_until < now()) as is_active,
           (select count(*) from public.requests r where r.requester_id = p.id) as request_count
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.role, p.name;
end;
$$;

-- Admin membuat akun baru (langsung aktif, tanpa konfirmasi email)
create or replace function public.admin_create_user(
  p_email text, p_password text, p_name text, p_role text,
  p_role_title text default null, p_nip text default null, p_phone text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_id    uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh menambah pengguna.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Format email tidak valid.';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Kata sandi minimal 6 karakter.';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Nama tidak boleh kosong.';
  end if;
  if p_role not in ('pegawai', 'admin') then
    raise exception 'Peran tidak dikenal.';
  end if;
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'Email sudah terdaftar.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    v_email, crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', trim(p_name), 'role_title', nullif(trim(coalesce(p_role_title, '')), ''),
                       'nip', nullif(trim(coalesce(p_nip, '')), ''), 'phone', nullif(trim(coalesce(p_phone, '')), '')),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', null, now(), now()
  );

  -- Profil sudah dibuat trigger handle_new_user dengan peran 'pegawai'
  update public.profiles set role = p_role where id = v_id;
  return v_id;
end;
$$;

-- Admin menonaktifkan / mengaktifkan kembali akun. Data pengaduan tetap tersimpan.
create or replace function public.admin_set_user_active(p_user_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengubah status akun.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Anda tidak bisa menonaktifkan akun sendiri.';
  end if;
  update auth.users
     set banned_until = case when p_active then null else now() + interval '100 years' end,
         updated_at = now()
   where id = p_user_id;
  if not p_active then
    -- Paksa keluar dari semua perangkat
    delete from auth.sessions where user_id = p_user_id;
  end if;
end;
$$;

-- Admin mengatur ulang kata sandi pengguna lain
create or replace function public.admin_reset_password(p_user_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengatur ulang kata sandi.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Ganti kata sandi Anda sendiri lewat halaman Profil.';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Kata sandi minimal 6 karakter.';
  end if;
  update auth.users
     set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now()
   where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
end;
$$;

-- Admin menghapus akun secara permanen. Hanya untuk akun yang belum punya
-- pengaduan; akun yang punya riwayat cukup dinonaktifkan agar data tetap utuh.
create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $
declare
  v_count bigint;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh menghapus akun.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Anda tidak bisa menghapus akun sendiri.';
  end if;
  select count(*) into v_count from public.requests where requester_id = p_user_id;
  if v_count > 0 then
    raise exception 'Akun ini punya % pengaduan. Nonaktifkan saja agar riwayat pengaduannya tetap tersimpan.', v_count;
  end if;
  -- profiles, notifications, sessions, dan identities ikut terhapus (on delete cascade)
  delete from auth.users where id = p_user_id;
  if not found then
    raise exception 'Akun tidak ditemukan.';
  end if;
end;
$;

revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- Admin mengganti email login akun mana pun, termasuk akunnya sendiri.
-- Langsung berlaku tanpa konfirmasi email; kata sandi tidak berubah.
create or replace function public.admin_update_email(p_user_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengganti email akun.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Format email tidak valid.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email and id <> p_user_id) then
    raise exception 'Email sudah dipakai akun lain.';
  end if;

  -- Link reset atau ganti email yang terkirim ke alamat lama ikut dibatalkan
  update auth.users
     set email = v_email,
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         email_change = '', email_change_token_new = '', recovery_token = '',
         updated_at = now()
   where id = p_user_id;
  if not found then
    raise exception 'Akun tidak ditemukan.';
  end if;
  delete from auth.one_time_tokens where user_id = p_user_id;

  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', v_email),
         updated_at = now()
   where user_id = p_user_id and provider = 'email';
end;
$$;

revoke execute on function public.admin_update_email(uuid, text) from public, anon;
grant execute on function public.admin_update_email(uuid, text) to authenticated;

revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_create_user(text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.admin_set_user_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_reset_password(uuid, text) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_create_user(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 9. NOTIFIKASI
--    Dibuat otomatis oleh trigger saat pengaduan berubah:
--    - Admin: pengaduan baru, penilaian baru dari pegawai
--    - Pegawai: tiketnya diterima, ditolak, mulai dikerjakan, atau selesai
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  request_id  uuid references public.requests (id) on delete cascade,
  title       text not null,
  message     text not null,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_request_idx on public.notifications (request_id);

alter table public.notifications enable row level security;

-- Pengguna hanya melihat dan menandai notifikasinya sendiri.
-- Tidak ada policy insert: notifikasi hanya ditulis oleh trigger.
drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "notifications_delete" on public.notifications;
create policy "notifications_delete" on public.notifications
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Pengguna hanya boleh mengubah kolom is_read
revoke update on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;

create or replace function public.notify_request_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cat    text;
  v_title  text;
  v_msg    text;
begin
  select name into v_cat from public.categories where id = new.category_id;
  v_cat := coalesce(v_cat, new.category_id);

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, request_id, title, message)
    select p.id, new.id, 'Pengaduan baru ' || new.ticket_no,
           v_cat || ' di ' || new.location || ' (urgensi ' || new.urgency || ').'
    from public.profiles p
    where p.role = 'admin';
    return new;
  end if;

  if new.status <> old.status and new.status in ('ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED') then
    v_title := case new.status
      when 'ACCEPTED'    then 'Pengaduan ' || new.ticket_no || ' diterima'
      when 'REJECTED'    then 'Pengaduan ' || new.ticket_no || ' ditolak'
      when 'IN_PROGRESS' then 'Pengaduan ' || new.ticket_no || ' sedang dikerjakan'
      when 'COMPLETED'   then 'Pengaduan ' || new.ticket_no || ' selesai'
    end;
    v_msg := case new.status
      when 'ACCEPTED'    then v_cat || ' di ' || new.location || ' sudah diverifikasi dan diserahkan ke teknisi.'
      when 'REJECTED'    then coalesce(nullif(new.admin_notes, ''), 'Pengaduan tidak dapat diproses.')
      when 'IN_PROGRESS' then 'Teknisi mulai memperbaiki ' || lower(v_cat) || ' di ' || new.location || '.'
      when 'COMPLETED'   then 'Perbaikan selesai. Beri penilaian agar layanan sarpras bisa dievaluasi.'
    end;
    insert into public.notifications (user_id, request_id, title, message)
    values (new.requester_id, new.id, v_title, v_msg);
  end if;

  if old.rating is null and new.rating is not null then
    insert into public.notifications (user_id, request_id, title, message)
    select p.id, new.id, 'Penilaian baru ' || new.ticket_no,
           'Pegawai memberi ' || new.rating || ' dari 5 bintang' ||
           case when new.feedback_comment <> '' then ': "' || new.feedback_comment || '"' else '.' end
    from public.profiles p
    where p.role = 'admin';
  end if;

  return new;
end;
$$;

drop trigger if exists requests_notify on public.requests;
create trigger requests_notify
  after insert or update on public.requests
  for each row execute function public.notify_request_change();

revoke execute on function public.notify_request_change() from public, anon, authenticated;

do $$
begin
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then null;
  end;
end $$;

-- ---------------------------------------------------------------------
-- 10. NOTIFIKASI EMAIL (SMTP)
--     Pengaturan disimpan di tabel app_settings dan diubah admin lewat
--     menu Pengaturan. Pesan keluar dicatat di outbound_messages lalu
--     dikirim oleh Edge Function "send-notifications".
-- ---------------------------------------------------------------------
create extension if not exists pg_net with schema extensions;

alter table public.technicians add column if not exists email text;

create table if not exists public.app_settings (
  id              int primary key default 1 check (id = 1),
  email_enabled   boolean not null default false,
  smtp_host       text not null default 'smtp.gmail.com',
  smtp_port       int not null default 465,
  smtp_user       text not null default '',
  smtp_pass       text not null default '',
  mail_from_name  text not null default 'FacilityDesk PLN Batam',
  app_url         text not null default '',
  test_mode       boolean not null default true,
  test_email      text not null default '',
  functions_url   text not null default '',
  webhook_secret  text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  updated_at      timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- Notifikasi WhatsApp tidak dipakai lagi: buang pengaturannya (termasuk token)
alter table public.app_settings
  drop column if exists wa_enabled,
  drop column if exists wa_sender,
  drop column if exists fonnte_token,
  drop column if exists test_wa;

-- Tidak ada policy: tabel ini hanya dibaca lewat fungsi admin di bawah
-- dan oleh Edge Function (service role). Kata sandi SMTP tidak pernah
-- dikirim ke browser.
alter table public.app_settings enable row level security;

create table if not exists public.outbound_messages (
  id               bigint generated always as identity primary key,
  request_id       uuid references public.requests (id) on delete set null,
  event            text not null,
  channel          text not null default 'email' check (channel in ('email', 'wa')), -- 'wa' hanya riwayat lama
  recipient_role   text not null,
  recipient_name   text not null default '',
  target           text not null,
  original_target  text not null default '',
  subject          text not null,
  body             text not null,
  status           text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  error            text,
  created_at       timestamptz not null default now(),
  sent_at          timestamptz
);
create index if not exists outbound_messages_status_idx on public.outbound_messages (status, id);
create index if not exists outbound_messages_request_idx on public.outbound_messages (request_id);

alter table public.outbound_messages enable row level security;
drop policy if exists "outbound_select_admin" on public.outbound_messages;
create policy "outbound_select_admin" on public.outbound_messages
  for select to authenticated
  using (public.is_admin());

-- Pesan WhatsApp lama yang belum terkirim tidak perlu dikirim lagi
update public.outbound_messages
   set status = 'failed', error = 'Notifikasi WhatsApp sudah tidak dipakai.'
 where channel = 'wa' and status in ('pending', 'sending');

-- Masukkan satu email ke antrean sesuai pengaturan.
-- Saat mode uji aktif, semua email dialihkan ke alamat uji.
drop function if exists public.queue_outbound(uuid, text, text, text, text, text, text, text);
create or replace function public.queue_outbound(
  p_request uuid, p_event text, p_role text, p_name text,
  p_email text, p_subject text, p_body text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.app_settings;
  v_target text;
  v_count int := 0;
begin
  select * into s from public.app_settings where id = 1;
  if not found then return 0; end if;

  if s.email_enabled then
    v_target := case when s.test_mode then nullif(trim(s.test_email), '') else nullif(trim(coalesce(p_email, '')), '') end;
    if v_target is not null then
      insert into public.outbound_messages (request_id, event, channel, recipient_role, recipient_name, target, original_target, subject, body)
      values (p_request, p_event, 'email', p_role, coalesce(p_name, ''), v_target, coalesce(p_email, ''), p_subject, p_body);
      v_count := v_count + 1;
    end if;
  end if;

  return v_count;
end;
$$;

-- Bangunkan Edge Function pengirim (dikirim setelah transaksi selesai)
create or replace function public.dispatch_outbound()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.app_settings;
begin
  select * into s from public.app_settings where id = 1;
  if s.functions_url = '' then return; end if;
  perform net.http_post(
    url := s.functions_url || '/send-notifications',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', s.webhook_secret)
  );
end;
$$;

-- Aturan pengiriman:
--   pengaduan masuk          -> admin sarpras
--   teknisi ditugaskan/diganti -> teknisi yang ditugaskan
--   pengaduan selesai/ditolak  -> pegawai pelapor
create or replace function public.queue_request_messages()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_cat     text;
  v_req     text;
  v_detail  text;
  v_count   int := 0;
  r         record;
  t         public.technicians;
begin
  select name into v_cat from public.categories where id = new.category_id;
  select name into v_req from public.profiles where id = new.requester_id;
  v_detail := 'Kategori : ' || coalesce(v_cat, new.category_id) || E'\n' ||
              'Lokasi   : ' || new.location || E'\n' ||
              'Urgensi  : ' || new.urgency || E'\n' ||
              'Pelapor  : ' || coalesce(v_req, '-') || E'\n' ||
              'Kendala  : ' || new.description;

  if tg_op = 'INSERT' then
    for r in
      select p.name, u.email
      from public.profiles p join auth.users u on u.id = p.id
      where p.role = 'admin' and (u.banned_until is null or u.banned_until < now())
    loop
      v_count := v_count + public.queue_outbound(
        new.id, 'NEW_REQUEST', 'admin', r.name, r.email,
        'Pengaduan baru ' || new.ticket_no,
        'Ada pengaduan baru yang menunggu verifikasi.' || E'\n\n' || 'No. tiket: ' || new.ticket_no || E'\n' || v_detail);
    end loop;
  else
    if new.assigned_technician_id is not null
       and new.assigned_technician_id is distinct from old.assigned_technician_id then
      select * into t from public.technicians where id = new.assigned_technician_id;
      if found then
        v_count := v_count + public.queue_outbound(
          new.id, 'ASSIGNED', 'teknisi', t.name, t.email,
          'Tugas perbaikan ' || new.ticket_no,
          'Halo ' || t.name || ', Anda ditugaskan menangani pengaduan berikut.' || E'\n\n' ||
          'No. tiket: ' || new.ticket_no || E'\n' || v_detail ||
          case when new.admin_notes <> '' then E'\n' || 'Catatan admin: ' || new.admin_notes else '' end);
      end if;
    end if;

    if new.status <> old.status and new.status in ('COMPLETED', 'REJECTED') then
      select p.name, u.email into r
      from public.profiles p join auth.users u on u.id = p.id
      where p.id = new.requester_id;
      if found then
        v_count := v_count + public.queue_outbound(
          new.id, new.status, 'pegawai', r.name, r.email,
          'Pengaduan ' || new.ticket_no || case when new.status = 'COMPLETED' then ' selesai' else ' ditolak' end,
          'Halo ' || r.name || ', ' ||
          case when new.status = 'COMPLETED'
            then 'perbaikan untuk pengaduan Anda sudah selesai.' ||
                 case when new.completion_notes <> '' then E'\n' || 'Hasil pengerjaan: ' || new.completion_notes else '' end ||
                 E'\n' || 'Silakan beri penilaian di aplikasi agar layanan sarpras bisa dievaluasi.'
            else 'pengaduan Anda tidak dapat diproses.' ||
                 case when new.admin_notes <> '' then E'\n' || new.admin_notes else '' end
          end || E'\n\n' || 'No. tiket: ' || new.ticket_no || E'\n' || v_detail);
      end if;
    end if;
  end if;

  if v_count > 0 then
    perform public.dispatch_outbound();
  end if;
  return new;
end;
$$;

drop trigger if exists requests_queue_messages on public.requests;
create trigger requests_queue_messages
  after insert or update on public.requests
  for each row execute function public.queue_request_messages();

-- Dipakai Edge Function: ambil pesan yang menunggu dan tandai "sending"
-- (FOR UPDATE SKIP LOCKED mencegah pesan terkirim dua kali)
create or replace function public.claim_outbound_messages(p_limit int default 50)
returns setof public.outbound_messages
language sql
security definer
set search_path = public
as $$
  update public.outbound_messages m
     set status = 'sending'
   where m.id in (
     select id from public.outbound_messages
     where status = 'pending'
     order by id
     limit p_limit
     for update skip locked
   )
  returning m.*;
$$;

-- ---------- Fungsi admin untuk menu Pengaturan ----------
create or replace function public.admin_get_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s public.app_settings;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh melihat pengaturan.';
  end if;
  select * into s from public.app_settings where id = 1;
  return jsonb_build_object(
    'email_enabled', s.email_enabled,
    'smtp_host', s.smtp_host,
    'smtp_port', s.smtp_port,
    'smtp_user', s.smtp_user,
    'has_smtp_pass', s.smtp_pass <> '',
    'mail_from_name', s.mail_from_name,
    'app_url', s.app_url,
    'test_mode', s.test_mode,
    'test_email', s.test_email,
    'updated_at', s.updated_at
  );
end;
$$;

-- Kata sandi hanya diganti bila diisi (kosong = tetap)
create or replace function public.admin_update_settings(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengubah pengaturan.';
  end if;
  if (p ->> 'smtp_port') is not null and (p ->> 'smtp_port')::int not between 1 and 65535 then
    raise exception 'Port SMTP tidak valid.';
  end if;
  update public.app_settings set
    email_enabled  = coalesce((p ->> 'email_enabled')::boolean, email_enabled),
    smtp_host      = coalesce(trim(p ->> 'smtp_host'), smtp_host),
    smtp_port      = coalesce((p ->> 'smtp_port')::int, smtp_port),
    smtp_user      = coalesce(trim(p ->> 'smtp_user'), smtp_user),
    smtp_pass      = coalesce(nullif(p ->> 'smtp_pass', ''), smtp_pass),
    mail_from_name = coalesce(trim(p ->> 'mail_from_name'), mail_from_name),
    app_url        = coalesce(trim(p ->> 'app_url'), app_url),
    test_mode      = coalesce((p ->> 'test_mode')::boolean, test_mode),
    test_email     = coalesce(trim(p ->> 'test_email'), test_email),
    updated_at     = now()
  where id = 1;
end;
$$;

-- Kirim pesan uji ke tujuan uji (atau ke kontak admin yang sedang login)
create or replace function public.admin_send_test_message()
returns int
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_name  text;
  v_email text;
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengirim pesan uji.';
  end if;
  select p.name, u.email into v_name, v_email
  from public.profiles p join auth.users u on u.id = p.id where p.id = auth.uid();
  v_count := public.queue_outbound(
    null, 'TEST', 'admin', v_name, v_email,
    'Pesan uji FacilityDesk',
    'Ini pesan uji dari menu Pengaturan FacilityDesk. Jika pesan ini sampai, pengaturan notifikasi sudah benar.');
  if v_count = 0 then
    raise exception 'Tidak ada pesan yang dikirim. Aktifkan email dan pastikan email tujuan uji terisi.';
  end if;
  perform public.dispatch_outbound();
  return v_count;
end;
$$;

revoke execute on function public.queue_outbound(uuid, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.dispatch_outbound() from public, anon, authenticated;
revoke execute on function public.queue_request_messages() from public, anon, authenticated;
revoke execute on function public.claim_outbound_messages(int) from public, anon, authenticated;
grant execute on function public.claim_outbound_messages(int) to service_role;
revoke execute on function public.admin_get_settings() from public, anon;
revoke execute on function public.admin_update_settings(jsonb) from public, anon;
revoke execute on function public.admin_send_test_message() from public, anon;
grant execute on function public.admin_get_settings() to authenticated;
grant execute on function public.admin_update_settings(jsonb) to authenticated;
grant execute on function public.admin_send_test_message() to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.outbound_messages;
  exception when duplicate_object then null; end;
end $$;
