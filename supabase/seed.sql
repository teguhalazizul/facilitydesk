-- =====================================================================
-- FacilityDesk - Data Awal (Seed) & Akun Demo
-- Jalankan SETELAH schema.sql di Supabase SQL Editor.
-- Aman dijalankan ulang (tidak membuat data ganda).
--
-- Akun demo yang dibuat:
--   Admin   : admin@facilitydesk.id    / admin123
--   Pegawai : pegawai@facilitydesk.id  / pegawai123
--   Pegawai : siti@facilitydesk.id     / pegawai123
-- Ganti kata sandi ini sebelum aplikasi dipakai sungguhan.
-- =====================================================================

-- 1. Kategori fasilitas
insert into public.categories (id, name, icon, description) values
  ('ac',        'Air Conditioner (AC)', 'Snowflake', 'Tidak dingin, bocor air, mati total, berisik'),
  ('listrik',   'Kelistrikan & Lampu',  'Zap',       'Lampu putus, saklar/stopkontak rusak, korsleting'),
  ('proyektor', 'Proyektor & Audio',    'Tv',        'Proyektor mati/buram, kabel VGA/HDMI, speaker aula'),
  ('sanitasi',  'Sanitasi & Plumbing',  'Droplets',  'Kran bocor, wastafel mampet, toilet rusak, air tidak mengalir'),
  ('jaringan',  'Jaringan & WiFi',      'Wifi',      'Koneksi lambat, kabel LAN putus, router error'),
  ('mebel',     'Sarana & Mebel',       'Armchair',  'Pintu/jendela rusak, kursi/meja patah, lemari dokumen')
on conflict (id) do update set name = excluded.name, icon = excluded.icon, description = excluded.description;

-- 2. Lokasi / ruangan
insert into public.locations (name) values
  ('Ruang Aula 01 (Lt. 1)'),
  ('Ruang Aula 02 (Lt. 1)'),
  ('Ruang Rapat Utama (Lt. 2)'),
  ('Ruang Rapat Komisi (Lt. 2)'),
  ('Ruang Staf Administrasi (Lt. 1)'),
  ('Ruang Bidang IT & Server (Lt. 2)'),
  ('Laboratorium Komputer (Lt. 3)'),
  ('Pantry & Dapur Bersama (Lt. 1)'),
  ('Toilet Pria / Wanita (Lt. 1)'),
  ('Toilet Pria / Wanita (Lt. 2)')
on conflict (name) do nothing;

-- 3. Bidang spesialisasi teknisi
insert into public.specialties (name) values
  ('Teknisi AC & Pendingin'),
  ('Teknisi Kelistrikan & Jaringan'),
  ('Teknisi Plumbing & Bangunan'),
  ('Teknisi Multimedia & Audio'),
  ('Teknisi Sarana Umum & Sipil'),
  ('Teknisi IT & Jaringan Komputer')
on conflict (name) do nothing;

-- 4. Teknisi internal
insert into public.technicians (name, specialty, phone)
select v.name, v.specialty, v.phone
from (values
  ('Bambang Sudirjo', 'Teknisi AC & Pendingin',         '0812-3456-7890'),
  ('Hendro Pratama',  'Teknisi Kelistrikan & Jaringan', '0813-9876-5432'),
  ('Agus Setiawan',   'Teknisi Plumbing & Bangunan',    '0857-1122-3344'),
  ('Rian Hidayat',    'Teknisi Multimedia & Audio',     '0819-5566-7788')
) as v(name, specialty, phone)
where not exists (select 1 from public.technicians t where t.name = v.name);

-- 5. Akun demo (dibuat langsung di Supabase Auth)
create or replace function pg_temp.create_demo_user(
  p_email text, p_password text, p_name text, p_role_title text, p_nip text, p_role text
) returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;

  if v_id is null then
    v_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      p_email, crypt(p_password, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('name', p_name, 'role_title', p_role_title, 'nip', p_nip),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end if;

  -- Trigger handle_new_user sudah membuat profil; tetapkan role-nya di sini
  update public.profiles set role = p_role where id = v_id;
  return v_id;
end;
$$;

select pg_temp.create_demo_user('admin@facilitydesk.id',   'admin123',   'Bapak Gunawan', 'Koordinator Sarana & Aset (Admin)', '19850315 201001 1 004', 'admin');
select pg_temp.create_demo_user('pegawai@facilitydesk.id', 'pegawai123', 'Afdhal, S.Kom', 'Staf Administrasi & Umum',          '19980512 202401 1 002', 'pegawai');
select pg_temp.create_demo_user('siti@facilitydesk.id',    'pegawai123', 'Siti Rahma',    'Staf Akademik & Lab',               '19990820 202402 2 001', 'pegawai');

-- 6. Contoh pengaduan (hanya dibuat jika tabel requests masih kosong)
do $$
declare
  v_afdhal uuid := (select id from auth.users where email = 'pegawai@facilitydesk.id');
  v_siti   uuid := (select id from auth.users where email = 'siti@facilitydesk.id');
  v_rian   bigint := (select id from public.technicians where name = 'Rian Hidayat' limit 1);
  v_agus   bigint := (select id from public.technicians where name = 'Agus Setiawan' limit 1);
  r1 uuid; r2 uuid; r3 uuid;
begin
  if exists (select 1 from public.requests) then
    return;
  end if;

  insert into public.requests (category_id, location, description, urgency, requester_id, status, photo_url, created_at)
  values ('ac', 'Ruang Aula 02 (Lt. 1)',
          'AC tidak dingin sama sekali, hanya keluar angin biasa dan mengeluarkan tetesan air di bagian bawah unit indoor.',
          'Tinggi', v_afdhal, 'PENDING',
          'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80',
          '2026-10-06 14:30:00+07')
  returning id into r1;

  insert into public.requests (category_id, location, description, urgency, requester_id, status, photo_url,
                               assigned_technician_id, admin_notes, created_at)
  values ('proyektor', 'Laboratorium Komputer (Lt. 3)',
          'Proyektor gantung tiba-tiba mati mendadak saat presentasi dan lampu indikator menyala merah berkedip.',
          'Sedang', v_siti, 'IN_PROGRESS',
          'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop&q=80',
          v_rian, 'Penggantian lampu proyektor cadangan sedang disiapkan dari gudang logistik.',
          '2026-10-05 09:15:00+07')
  returning id into r2;

  insert into public.requests (category_id, location, description, urgency, requester_id, status, photo_url,
                               assigned_technician_id, admin_notes, completion_notes, rating, feedback_comment, created_at)
  values ('sanitasi', 'Toilet Pria / Wanita (Lt. 1)',
          'Kran air wastafel patah pada gagang pemutar sehingga air terus menetes deras.',
          'Tinggi', v_afdhal, 'COMPLETED',
          'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=600&auto=format&fit=crop&q=80',
          v_agus, 'Kran baru tipe stainless sudah diganti.',
          'Pengerjaan selesai pada 04 Okt 2026 13:20. Pipa dan kran sudah dites tanpa rembes.',
          5, 'Respon sangat cepat dan kran air diganti baru dengan rapi. Terima kasih!',
          '2026-10-04 11:00:00+07')
  returning id into r3;

  -- Ganti timeline otomatis dengan riwayat yang lebih realistis
  delete from public.request_timelines where request_id in (r1, r2, r3);

  insert into public.request_timelines (request_id, status, note, created_at) values
    (r1, 'PENDING',     'Pengaduan diajukan oleh Afdhal, S.Kom.',                 '2026-10-06 14:30:00+07'),
    (r2, 'PENDING',     'Pengaduan diajukan oleh Siti Rahma.',                    '2026-10-05 09:15:00+07'),
    (r2, 'ACCEPTED',    'Diterima oleh Admin (Bapak Gunawan). Ditugaskan ke Rian Hidayat (Teknisi Multimedia & Audio).', '2026-10-05 09:40:00+07'),
    (r2, 'IN_PROGRESS', 'Teknisi sedang melakukan pengecekan unit di lokasi.',    '2026-10-05 10:15:00+07'),
    (r3, 'PENDING',     'Pengaduan diajukan oleh Afdhal, S.Kom.',                 '2026-10-04 11:00:00+07'),
    (r3, 'ACCEPTED',    'Diterima oleh Admin (Bapak Gunawan). Ditugaskan ke Agus Setiawan (Teknisi Plumbing & Bangunan).', '2026-10-04 11:15:00+07'),
    (r3, 'IN_PROGRESS', 'Teknisi melakukan perbaikan dan penggantian valve.',     '2026-10-04 11:45:00+07'),
    (r3, 'COMPLETED',   'Pekerjaan selesai dan tiket ditutup oleh Bapak Gunawan.', '2026-10-04 13:20:00+07');
end $$;
