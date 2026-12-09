// Data Master Kategori Fasilitas
export const FACILITY_CATEGORIES = [
  { id: 'ac', name: 'Air Conditioner (AC)', icon: 'Snowflake', desc: 'Tidak dingin, bocor air, mati total, berisik' },
  { id: 'listrik', name: 'Kelistrikan & Lampu', icon: 'Zap', desc: 'Lampu putus, saklar/stopkontak rusak, korsleting' },
  { id: 'proyektor', name: 'Proyektor & Audio', icon: 'Tv', desc: 'Proyektor mati/buram, kabel VGA/HDMI, speaker aula' },
  { id: 'sanitasi', name: 'Sanitasi & Plumbing', icon: 'Droplets', desc: 'Kran bocor, wastafel mampet, toilet rusak, air tidak mengalir' },
  { id: 'jaringan', name: 'Jaringan & WiFi', icon: 'Wifi', desc: 'Koneksi lambat, kabel LAN putus, router error' },
  { id: 'mebel', name: 'Sarana & Mebel', icon: 'Armchair', desc: 'Pintu/jendela rusak, kursi/meja patah, lemari dokumen' },
];

// Daftar Ruangan / Lokasi Gedung
export const LOCATIONS = [
  'Ruang Aula 01 (Lt. 1)',
  'Ruang Aula 02 (Lt. 1)',
  'Ruang Rapat Utama (Lt. 2)',
  'Ruang Rapat Komisi (Lt. 2)',
  'Ruang Staf Administrasi (Lt. 1)',
  'Ruang Bidang IT & Server (Lt. 2)',
  'Laboratorium Komputer (Lt. 3)',
  'Pantry & Dapur Bersama (Lt. 1)',
  'Toilet Pria / Wanita (Lt. 1)',
  'Toilet Pria / Wanita (Lt. 2)',
];

// Daftar Petugas Teknisi Internal
export const TECHNICIANS = [
  { id: 'tech-1', name: 'Bambang Sudirjo', specialty: 'Teknisi AC & Pendingin', phone: '0812-3456-7890' },
  { id: 'tech-2', name: 'Hendro Pratama', specialty: 'Teknisi Kelistrikan & Jaringan', phone: '0813-9876-5432' },
  { id: 'tech-3', name: 'Agus Setiawan', specialty: 'Teknisi Plumbing & Bangunan', phone: '0857-1122-3344' },
  { id: 'tech-4', name: 'Rian Hidayat', specialty: 'Teknisi Multimedia & Audio', phone: '0819-5566-7788' },
];

// Status Alur Pengaduan
export const STATUS_LIST = {
  PENDING: { label: 'Menunggu Verifikasi', color: 'amber', step: 1 },
  ACCEPTED: { label: 'Diterima & Ditugaskan', color: 'blue', step: 2 },
  IN_PROGRESS: { label: 'Sedang Dikerjakan', color: 'indigo', step: 3 },
  COMPLETED: { label: 'Selesai', color: 'emerald', step: 4 },
  REJECTED: { label: 'Ditolak', color: 'rose', step: 0 },
  CANCELLED: { label: 'Dibatalkan', color: 'slate', step: 0 },
};

// Akun Login Pengguna (Pegawai & Admin)
export const DEFAULT_USERS = [
  {
    id: 'user-emp-1',
    username: 'pegawai',
    password: '123',
    name: 'Afdhal, S.Kom',
    role: 'pegawai',
    roleTitle: 'Staf Administrasi & Umum',
    nip: '19980512 202401 1 002',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'user-emp-2',
    username: 'siti',
    password: '123',
    name: 'Siti Rahma',
    role: 'pegawai',
    roleTitle: 'Staf Akademik & Lab',
    nip: '19990820 202402 2 001',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'user-admin-1',
    username: 'admin',
    password: 'admin',
    name: 'Bapak Gunawan',
    role: 'admin',
    roleTitle: 'Koordinator Sarana & Aset (Admin)',
    nip: '19850315 201001 1 004',
    avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&auto=format&fit=crop&q=80',
  },
];

// Data Mock Awal Pengaduan
export const INITIAL_REQUESTS = [
  {
    id: 'REQ-2026-001',
    ticketNo: '#FAC-1001',
    category: 'ac',
    categoryName: 'Air Conditioner (AC)',
    location: 'Ruang Aula 02 (Lt. 1)',
    description: 'AC tidak dingin sama sekali, hanya keluar angin biasa dan mengeluarkan tetesan air di bagian bawah unit indoor.',
    urgency: 'Tinggi', // Rendah, Sedang, Tinggi, Darurat
    requesterName: 'Afdhal (Staf Pegawai)',
    requesterId: 'emp-01',
    createdAt: '2026-10-06T14:30:00Z',
    status: 'PENDING',
    photoUrl: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80',
    assignedTechnician: null,
    adminNotes: '',
    completionNotes: '',
    rating: null,
    feedbackComment: '',
    timeline: [
      {
        status: 'PENDING',
        time: '06 Okt 2026, 14:30',
        note: 'Pengaduan diajukan oleh Afdhal (Staf Pegawai).',
      },
    ],
  },
  {
    id: 'REQ-2026-002',
    ticketNo: '#FAC-1002',
    category: 'proyektor',
    categoryName: 'Proyektor & Audio',
    location: 'Laboratorium Komputer (Lt. 3)',
    description: 'Proyektor gantung tiba-tiba mati mendadak saat presentasi dan lampu indikator menyala merah berkedip.',
    urgency: 'Sedang',
    requesterName: 'Siti Rahma (Staf Akademik)',
    requesterId: 'emp-02',
    createdAt: '2026-10-05T09:15:00Z',
    status: 'IN_PROGRESS',
    photoUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop&q=80',
    assignedTechnician: {
      id: 'tech-4',
      name: 'Rian Hidayat',
      specialty: 'Teknisi Multimedia & Audio',
    },
    adminNotes: 'Penggantian lampu proyektor cadangan sedang disiapkan dari gudang logistik.',
    completionNotes: '',
    rating: null,
    feedbackComment: '',
    timeline: [
      {
        status: 'PENDING',
        time: '05 Okt 2026, 09:15',
        note: 'Pengaduan dibuat oleh Siti Rahma.',
      },
      {
        status: 'ACCEPTED',
        time: '05 Okt 2026, 09:40',
        note: 'Diterima oleh Admin. Ditugaskan ke Rian Hidayat.',
      },
      {
        status: 'IN_PROGRESS',
        time: '05 Okt 2026, 10:15',
        note: 'Teknisi sedang melakukan pengecekan unit di lokasi.',
      },
    ],
  },
  {
    id: 'REQ-2026-003',
    ticketNo: '#FAC-1003',
    category: 'sanitasi',
    categoryName: 'Sanitasi & Plumbing',
    location: 'Toilet Pria / Wanita (Lt. 1)',
    description: 'Kran air wastafel patah pada gagang pemutar sehingga air terus menetes deras.',
    urgency: 'Tinggi',
    requesterName: 'Afdhal (Staf Pegawai)',
    requesterId: 'emp-01',
    createdAt: '2026-10-04T11:00:00Z',
    status: 'COMPLETED',
    photoUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=600&auto=format&fit=crop&q=80',
    assignedTechnician: {
      id: 'tech-3',
      name: 'Agus Setiawan',
      specialty: 'Teknisi Plumbing & Bangunan',
    },
    adminNotes: 'Kran baru tipe stainless sudah diganti.',
    completionNotes: 'Pengerjaan selesai pada 04 Okt 2026 13:20. Pipa dan kran sudah dites tanpa rembes.',
    rating: 5,
    feedbackComment: 'Respon sangat cepat dan kran air diganti baru dengan rapi. Terima kasih!',
    timeline: [
      {
        status: 'PENDING',
        time: '04 Okt 2026, 11:00',
        note: 'Pengaduan diajukan.',
      },
      {
        status: 'ACCEPTED',
        time: '04 Okt 2026, 11:15',
        note: 'Admin menugaskan Agus Setiawan.',
      },
      {
        status: 'IN_PROGRESS',
        time: '04 Okt 2026, 11:45',
        note: 'Teknisi melakukan perbaikan dan penggantian valve.',
      },
      {
        status: 'COMPLETED',
        time: '04 Okt 2026, 13:20',
        note: 'Pekerjaan dinyatakan selesai oleh Admin & Petugas.',
      },
    ],
  },
];
