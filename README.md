# FacilityDesk: Sistem Pengaduan Fasilitas Gedung

Aplikasi web untuk mengganti pelaporan kerusakan fasilitas lewat WhatsApp, telepon, atau datang langsung ke teknisi menjadi satu sistem yang terstruktur.

**Teknologi:** React 19 + Vite (frontend) · Supabase (database PostgreSQL, Auth, Storage, Realtime)

## Fitur

**Pegawai**
- Daftar akun dan login dengan email
- Membuat pengaduan: kategori, lokasi, rincian masalah, urgensi, dan foto bukti
- Melihat status pengaduan dan melacak progresnya lewat timeline
- Melihat riwayat pengaduan yang sudah selesai, ditolak, atau dibatalkan
- Membatalkan pengaduan yang masih menunggu verifikasi
- Memberi penilaian (rating 1–5 bintang) dan ulasan
- Halaman Profil: mengubah nama, jabatan, NIP, telepon, dan foto, serta mengganti kata sandi

**Admin Sarpras**
- Dashboard statistik: total, menunggu, diproses, selesai, rata-rata kepuasan
- Melihat semua pengaduan, dengan pencarian dan filter status
- Menerima pengaduan (teknisi dipilih otomatis sesuai kategori) atau menolak dengan alasan
- Mengganti petugas teknisi
- Mengubah status menjadi sedang dikerjakan
- Menambahkan catatan dan melihat foto
- Menutup tiket dengan laporan hasil pengerjaan
- Mengelola data master: lokasi, teknisi, dan bidang spesialisasi
- Manajemen pengguna: menambah akun, mengubah data dan peran (pegawai/admin), mengatur ulang kata sandi, serta menonaktifkan atau mengaktifkan kembali akun

## Cara Menjalankan

### 1. Siapkan Supabase
1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor > New query**, tempel isi [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run**.
3. Buat query baru lagi, tempel isi [`supabase/seed.sql`](supabase/seed.sql), lalu klik **Run**. Langkah ini membuat data awal dan akun contoh.
4. Agar pegawai bisa langsung login setelah mendaftar, buka **Authentication > Sign In / Providers > Email** dan matikan **Confirm email**. Jika opsi ini tetap aktif, pegawai harus mengklik link di email terlebih dahulu.

### 2. Hubungkan aplikasi
1. Salin `.env.example` menjadi `.env`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari **Project Settings > API**.

### 3. Jalankan
```bash
npm install
npm run dev
```
Buka `http://localhost:5173`. Pegawai dan admin masuk lewat halaman login yang sama; aplikasi membuka dashboard sesuai peran akun.

### Akun awal
`supabase/seed.sql` membuat satu akun admin dan dua akun pegawai contoh. Email dan kata sandinya bisa dilihat di file tersebut. Setelah membuat akun admin sendiri, nonaktifkan akun contoh lewat menu **Pengguna** atau ganti kata sandinya, terutama jika aplikasi sudah online.

Untuk menjadikan akun lain sebagai admin, jalankan di SQL Editor:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'email@contoh.com');
```

## Struktur Database

| Tabel | Isi |
|---|---|
| `profiles` | Data pegawai/admin, terhubung ke Supabase Auth |
| `categories` | Kategori fasilitas (AC, listrik, proyektor, dan lainnya) |
| `locations` | Daftar ruangan/lokasi gedung |
| `specialties` | Bidang keahlian teknisi |
| `technicians` | Data petugas teknisi |
| `requests` | Pengaduan fasilitas |
| `request_timelines` | Riwayat perubahan status tiap pengaduan, dicatat otomatis oleh trigger |

Foto bukti kerusakan disimpan di Storage bucket `request-photos`.

**Keamanan:** semua tabel memakai Row Level Security.
- Pegawai hanya bisa melihat pengaduannya sendiri.
- Pegawai hanya boleh membatalkan pengaduan yang masih menunggu verifikasi dan memberi rating untuk pengaduan yang sudah selesai. Aturan ini dicek di database, bukan hanya di tampilan.
- Hanya admin yang bisa mengubah data master dan memproses pengaduan.
- Setiap pengguna hanya bisa mengubah profilnya sendiri. Peran hanya bisa diubah admin, dan admin tidak bisa mengubah peran atau menonaktifkan akunnya sendiri.
- Akun yang dinonaktifkan tidak bisa masuk, tetapi riwayat pengaduannya tetap tersimpan.

## Alur Status Pengaduan
`PENDING` (Menunggu Verifikasi) → `ACCEPTED` (Diterima & Ditugaskan) → `IN_PROGRESS` (Sedang Dikerjakan) → `COMPLETED` (Selesai) → pegawai memberi rating

Status akhir lain: `REJECTED` (ditolak admin) dan `CANCELLED` (dibatalkan pegawai).

## Deploy
Bisa di-deploy gratis ke Vercel atau Netlify (build command `npm run build`, output folder `dist`). Tambahkan dua variabel `VITE_SUPABASE_*` di pengaturan Environment Variables hosting.

Versi lama (PHP + MySQL/XAMPP) tersimpan di folder `_arsip-versi-php-mysql/`.
