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

revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_create_user(text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.admin_set_user_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_reset_password(uuid, text) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_create_user(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;
