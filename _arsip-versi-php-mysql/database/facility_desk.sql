-- Database: facility_desk_db
-- Dibuat untuk Sistem Manajemen Pengaduan & Fasilitas Gedung (Project Magang)

CREATE DATABASE IF NOT EXISTS `facility_desk_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `facility_desk_db`;

-- 1. Tabel Users (Pegawai & Admin)
DROP TABLE IF EXISTS `request_timelines`;
DROP TABLE IF EXISTS `requests`;
DROP TABLE IF EXISTS `technicians`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `locations`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id` VARCHAR(50) NOT NULL,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `password` VARCHAR(100) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `role` ENUM('pegawai', 'admin') NOT NULL,
  `role_title` VARCHAR(100) NOT NULL,
  `nip` VARCHAR(50) DEFAULT NULL,
  `phone` VARCHAR(20) DEFAULT NULL,
  `avatar` TEXT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `users` (`id`, `username`, `password`, `name`, `role`, `role_title`, `nip`, `phone`, `avatar`) VALUES
('user-emp-1', 'pegawai', '123', 'Afdhal, S.Kom', 'pegawai', 'Staf Administrasi & Umum', '19980512 202401 1 002', NULL, 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'),
('user-emp-2', 'siti', '123', 'Siti Rahma', 'pegawai', 'Staf Akademik & Lab', '19990820 202402 2 001', NULL, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'),
('user-admin-1', 'admin', 'admin', 'Bapak Gunawan', 'admin', 'Koordinator Sarana & Aset (Admin)', '19850315 201001 1 004', NULL, 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&auto=format&fit=crop&q=80');

-- 2. Tabel Kategori Fasilitas
CREATE TABLE `categories` (
  `id` VARCHAR(50) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `icon` VARCHAR(50) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `categories` (`id`, `name`, `icon`, `description`) VALUES
('ac', 'Air Conditioner (AC)', 'Snowflake', 'Tidak dingin, bocor air, mati total, berisik'),
('listrik', 'Kelistrikan & Lampu', 'Zap', 'Lampu putus, saklar/stopkontak rusak, korsleting'),
('proyektor', 'Proyektor & Audio', 'Tv', 'Proyektor mati/buram, kabel VGA/HDMI, speaker aula'),
('sanitasi', 'Sanitasi & Plumbing', 'Droplets', 'Kran bocor, wastafel mampet, toilet rusak, air tidak mengalir'),
('jaringan', 'Jaringan & WiFi', 'Wifi', 'Koneksi lambat, kabel LAN putus, router error'),
('mebel', 'Sarana & Mebel', 'Armchair', 'Pintu/jendela rusak, kursi/meja patah, lemari dokumen');

-- 3. Tabel Lokasi / Ruangan
CREATE TABLE `locations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `locations` (`name`) VALUES
('Ruang Aula 01 (Lt. 1)'),
('Ruang Aula 02 (Lt. 1)'),
('Ruang Rapat Utama (Lt. 2)'),
('Ruang Rapat Komisi (Lt. 2)'),
('Ruang Staf Administrasi (Lt. 1)'),
('Ruang Bidang IT & Server (Lt. 2)'),
('Laboratorium Komputer (Lt. 3)'),
('Pantry & Dapur Bersama (Lt. 1)'),
('Toilet Pria / Wanita (Lt. 1)'),
('Toilet Pria / Wanita (Lt. 2)');

-- 4. Tabel Teknisi Internal
CREATE TABLE `technicians` (
  `id` VARCHAR(50) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `specialty` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(50) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `technicians` (`id`, `name`, `specialty`, `phone`) VALUES
('tech-1', 'Bambang Sudirjo', 'Teknisi AC & Pendingin', '0812-3456-7890'),
('tech-2', 'Hendro Pratama', 'Teknisi Kelistrikan & Jaringan', '0813-9876-5432'),
('tech-3', 'Agus Setiawan', 'Teknisi Plumbing & Bangunan', '0857-1122-3344'),
('tech-4', 'Rian Hidayat', 'Teknisi Multimedia & Audio', '0819-5566-7788');

-- 5. Tabel Pengaduan (Requests)
CREATE TABLE `requests` (
  `id` VARCHAR(50) NOT NULL,
  `ticket_no` VARCHAR(50) NOT NULL UNIQUE,
  `category_id` VARCHAR(50) NOT NULL,
  `category_name` VARCHAR(100) NOT NULL,
  `location` VARCHAR(150) NOT NULL,
  `description` TEXT NOT NULL,
  `urgency` ENUM('Rendah', 'Sedang', 'Tinggi', 'Darurat') DEFAULT 'Sedang',
  `requester_name` VARCHAR(100) NOT NULL,
  `requester_id` VARCHAR(50) NOT NULL,
  `status` ENUM('PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED') DEFAULT 'PENDING',
  `photo_url` LONGTEXT DEFAULT NULL,
  `assigned_technician_id` VARCHAR(50) DEFAULT NULL,
  `admin_notes` TEXT DEFAULT NULL,
  `completion_notes` TEXT DEFAULT NULL,
  `rating` INT DEFAULT NULL,
  `feedback_comment` TEXT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE CASCADE,
  FOREIGN KEY (`assigned_technician_id`) REFERENCES `technicians`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `requests` (`id`, `ticket_no`, `category_id`, `category_name`, `location`, `description`, `urgency`, `requester_name`, `requester_id`, `status`, `photo_url`, `assigned_technician_id`, `admin_notes`, `completion_notes`, `rating`, `feedback_comment`, `created_at`) VALUES
('REQ-2026-001', '#FAC-1001', 'ac', 'Air Conditioner (AC)', 'Ruang Aula 02 (Lt. 1)', 'AC tidak dingin sama sekali, hanya keluar angin biasa dan mengeluarkan tetesan air di bagian bawah unit indoor.', 'Tinggi', 'Afdhal, S.Kom', 'user-emp-1', 'PENDING', 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80', NULL, '', '', NULL, '', '2026-10-06 14:30:00'),
('REQ-2026-002', '#FAC-1002', 'proyektor', 'Proyektor & Audio', 'Laboratorium Komputer (Lt. 3)', 'Proyektor gantung tiba-tiba mati mendadak saat presentasi dan lampu indikator menyala merah berkedip.', 'Sedang', 'Siti Rahma', 'user-emp-2', 'IN_PROGRESS', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop&q=80', 'tech-4', 'Penggantian lampu proyektor cadangan sedang disiapkan dari gudang logistik.', '', NULL, '', '2026-10-05 09:15:00'),
('REQ-2026-003', '#FAC-1003', 'sanitasi', 'Sanitasi & Plumbing', 'Toilet Pria / Wanita (Lt. 1)', 'Kran air wastafel patah pada gagang pemutar sehingga air terus menetes deras.', 'Tinggi', 'Afdhal, S.Kom', 'user-emp-1', 'COMPLETED', 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=600&auto=format&fit=crop&q=80', 'tech-3', 'Kran baru tipe stainless sudah diganti.', 'Pengerjaan selesai pada 04 Okt 2026 13:20. Pipa dan kran sudah dites tanpa rembes.', 5, 'Respon sangat cepat dan kran air diganti baru dengan rapi. Terima kasih!', '2026-10-04 11:00:00');

-- 6. Tabel Riwayat Timeline Pengaduan
CREATE TABLE `request_timelines` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `request_id` VARCHAR(50) NOT NULL,
  `status` VARCHAR(50) NOT NULL,
  `note` TEXT NOT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `request_timelines` (`request_id`, `status`, `note`, `created_at`) VALUES
('REQ-2026-001', 'PENDING', 'Pengaduan diajukan oleh pemohon Afdhal, S.Kom.', '2026-10-06 14:30:00'),
('REQ-2026-002', 'PENDING', 'Pengaduan dibuat oleh Siti Rahma.', '2026-10-05 09:15:00'),
('REQ-2026-002', 'ACCEPTED', 'Diterima oleh Admin. Ditugaskan ke Rian Hidayat.', '2026-10-05 09:40:00'),
('REQ-2026-002', 'IN_PROGRESS', 'Teknisi sedang melakukan pengecekan unit di lokasi.', '2026-10-05 10:15:00'),
('REQ-2026-003', 'PENDING', 'Pengaduan diajukan oleh Afdhal, S.Kom.', '2026-10-04 11:00:00'),
('REQ-2026-003', 'ACCEPTED', 'Admin menugaskan Agus Setiawan.', '2026-10-04 11:15:00'),
('REQ-2026-003', 'IN_PROGRESS', 'Teknisi melakukan perbaikan dan penggantian valve.', '2026-10-04 11:45:00'),
('REQ-2026-003', 'COMPLETED', 'Pekerjaan dinyatakan selesai oleh Admin & Petugas.', '2026-10-04 13:20:00');
