// Service API untuk Komunikasi dengan Database XAMPP MySQL
const API_URL = 'http://localhost/facility_api/index.php';

export const apiService = {
  // 1. Ambil Semua Data dari Database MySQL
  async getAllData() {
    try {
      const res = await fetch(`${API_URL}?action=get_all`);
      if (!res.ok) throw new Error(`HTTP Error: ${res.status}`);
      const result = await res.json();
      return result.data;
    } catch (err) {
      console.warn('Gagal memuat data dari MySQL XAMPP, beralih ke local fallback:', err);
      return null;
    }
  },

  // 2. Buat Pengaduan Baru ke Database MySQL
  async createRequest(reqData) {
    try {
      const res = await fetch(`${API_URL}?action=create_request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqData),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal createRequest ke MySQL:', err);
      return null;
    }
  },

  // 3. Batalkan Pengaduan di Database MySQL
  async cancelRequest(id, requesterName) {
    try {
      const res = await fetch(`${API_URL}?action=cancel_request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, requesterName }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal cancelRequest ke MySQL:', err);
      return null;
    }
  },

  // 4. Terima Pengaduan di Database MySQL
  async acceptRequest(id, technicianId, adminName) {
    try {
      const res = await fetch(`${API_URL}?action=accept_request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, technicianId, adminName }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal acceptRequest ke MySQL:', err);
      return null;
    }
  },

  // 5. Tolak Pengaduan di Database MySQL
  async rejectRequest(id, reason) {
    try {
      const res = await fetch(`${API_URL}?action=reject_request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reason }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal rejectRequest ke MySQL:', err);
      return null;
    }
  },

  // 6. Ganti Petugas Teknisi di Database MySQL
  async assignTechnician(id, technicianId) {
    try {
      const res = await fetch(`${API_URL}?action=assign_technician`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, technicianId }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal assignTechnician ke MySQL:', err);
      return null;
    }
  },

  // 7. Ubah Status Pengerjaan di Database MySQL
  async updateStatus(id, status) {
    try {
      const res = await fetch(`${API_URL}?action=update_status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal updateStatus ke MySQL:', err);
      return null;
    }
  },

  // 8. Tambah Catatan Progres di Database MySQL
  async addNotes(id, notes) {
    try {
      const res = await fetch(`${API_URL}?action=add_notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, notes }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal addNotes ke MySQL:', err);
      return null;
    }
  },

  // 9. Selesaikan & Tutup Tiket Resmi di Database MySQL
  async closeTicket(id, completionNotes) {
    try {
      const res = await fetch(`${API_URL}?action=close_ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, completionNotes }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal closeTicket ke MySQL:', err);
      return null;
    }
  },

  // 10. Beri Penilaian & Feedback di Database MySQL
  async submitFeedback(id, rating, feedbackComment) {
    try {
      const res = await fetch(`${API_URL}?action=submit_feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, rating, feedbackComment }),
      });
      return await res.json();
    } catch (err) {
      console.error('Gagal submitFeedback ke MySQL:', err);
      return null;
    }
  },
};
