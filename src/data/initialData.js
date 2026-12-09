// Konstanta tampilan. Data sebenarnya (kategori, lokasi, teknisi, pengaduan)
// diambil dari database Supabase. Daftar kategori di bawah hanya cadangan
// bila tabel categories belum terisi.

export const FACILITY_CATEGORIES = [
  { id: 'ac', name: 'Air Conditioner (AC)', icon: 'Snowflake', desc: 'Tidak dingin, bocor air, mati total, berisik' },
  { id: 'listrik', name: 'Kelistrikan & Lampu', icon: 'Zap', desc: 'Lampu putus, saklar/stopkontak rusak, korsleting' },
  { id: 'proyektor', name: 'Proyektor & Audio', icon: 'Tv', desc: 'Proyektor mati/buram, kabel VGA/HDMI, speaker aula' },
  { id: 'sanitasi', name: 'Sanitasi & Plumbing', icon: 'Droplets', desc: 'Kran bocor, wastafel mampet, toilet rusak, air tidak mengalir' },
  { id: 'jaringan', name: 'Jaringan & WiFi', icon: 'Wifi', desc: 'Koneksi lambat, kabel LAN putus, router error' },
  { id: 'mebel', name: 'Sarana & Mebel', icon: 'Armchair', desc: 'Pintu/jendela rusak, kursi/meja patah, lemari dokumen' },
];

// Status alur pengaduan
export const STATUS_LIST = {
  PENDING: { label: 'Menunggu Verifikasi', color: 'amber', step: 1 },
  ACCEPTED: { label: 'Diterima & Ditugaskan', color: 'blue', step: 2 },
  IN_PROGRESS: { label: 'Sedang Dikerjakan', color: 'indigo', step: 3 },
  COMPLETED: { label: 'Selesai', color: 'emerald', step: 4 },
  REJECTED: { label: 'Ditolak', color: 'rose', step: 0 },
  CANCELLED: { label: 'Dibatalkan', color: 'slate', step: 0 },
  ASSIGNED: { label: 'Ganti Petugas', color: 'blue', step: 0 },
};

export const URGENCY_LEVELS = ['Rendah', 'Sedang', 'Tinggi', 'Darurat'];

// Format tanggal & jam Indonesia, contoh: "06 Okt 2026, 14.30"
export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}
