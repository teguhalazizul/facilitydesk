// Service API: seluruh komunikasi aplikasi dengan backend Supabase
import { supabase } from '../lib/supabase';

const PHOTO_BUCKET = 'request-photos';

const REQUEST_SELECT = `
  *,
  category:categories ( id, name ),
  requester:profiles ( id, name ),
  technician:technicians ( id, name, specialty, phone ),
  timeline:request_timelines ( id, status, note, created_at )
`;

// Ubah pesan error teknis Supabase menjadi pesan yang mudah dipahami
function friendlyError(error) {
  const msg = error?.message || String(error);
  if (msg.includes('Invalid login credentials')) return 'Email atau kata sandi tidak cocok.';
  if (/user is banned/i.test(msg)) return 'Akun Anda dinonaktifkan. Hubungi admin sarpras.';
  if (msg.includes('Email not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk email Anda.';
  if (msg.includes('User already registered')) return 'Email sudah terdaftar. Silakan login.';
  if (msg.includes('Password should be at least')) return 'Kata sandi minimal 6 karakter.';
  if (/Email address .* is invalid/i.test(msg)) return 'Alamat email tidak diterima. Gunakan alamat email lain yang aktif.';
  if (msg.includes('not authorized')) return 'Email konfirmasi tidak dapat dikirim ke alamat ini. Hubungi admin sarpras.';
  if (/rate limit/i.test(msg)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  if (msg.includes('Signups not allowed')) return 'Pendaftaran akun baru sedang dinonaktifkan.';
  if (msg.includes('duplicate key')) return 'Data dengan nama yang sama sudah ada.';
  if (msg.includes('violates foreign key')) return 'Data ini masih dipakai oleh data lain.';
  if (msg.includes('same_password') || msg.includes('should be different from the old password'))
    return 'Kata sandi baru harus berbeda dari kata sandi lama.';
  if (msg.includes('Failed to fetch')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return msg;
}

function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error));
  return data;
}

// Bentuk data dari database -> bentuk yang dipakai komponen React
function mapRequest(row) {
  return {
    id: row.id,
    ticketNo: row.ticket_no,
    category: row.category_id,
    categoryName: row.category?.name || row.category_id,
    location: row.location,
    description: row.description,
    urgency: row.urgency,
    requesterId: row.requester_id,
    requesterName: row.requester?.name || 'Pegawai',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status: row.status,
    photoUrl: row.photo_url,
    assignedTechnician: row.technician || null,
    adminNotes: row.admin_notes || '',
    completionNotes: row.completion_notes || '',
    rating: row.rating,
    feedbackComment: row.feedback_comment || '',
    timeline: (row.timeline || [])
      .slice()
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.id - b.id)
      .map((t) => ({ id: t.id, status: t.status, note: t.note, time: t.created_at })),
  };
}

function mapProfile(row, email) {
  return {
    id: row.id,
    email: email || '',
    name: row.name,
    role: row.role,
    roleTitle: row.role_title,
    nip: row.nip,
    phone: row.phone,
    avatar: row.avatar_url,
  };
}

export const authService = {
  async signIn(email, password) {
    const data = unwrap(await supabase.auth.signInWithPassword({ email, password }));
    return data.user;
  },

  // Satu pintu login untuk pegawai dan admin. Role dibaca dari tabel profiles,
  // lalu aplikasi membuka halaman sesuai role tersebut.
  async signInWithProfile(email, password) {
    const user = await this.signIn(email, password);
    try {
      return await this.getProfile(user.id);
    } catch {
      await this.signOut();
      throw new Error("Profil akun tidak ditemukan. Hubungi admin sarpras.");
    }
  },

  async signUp({ email, password, name, nip, phone, roleTitle }) {
    const data = unwrap(
      await supabase.auth.signUp({
        email,
        password,
        options: { data: { name, nip, phone, role_title: roleTitle } },
      })
    );
    // session null => Supabase meminta konfirmasi email terlebih dahulu
    return { user: data.user, needsConfirmation: !data.session };
  },

  // Ambil ulang sesi agar email yang baru diganti ikut terbaca
  async refreshSession() {
    unwrap(await supabase.auth.refreshSession());
  },

  async signOut() {
    await supabase.auth.signOut();
  },

  async getProfile(userId) {
    const row = unwrap(await supabase.from('profiles').select('*').eq('id', userId).single());
    const { data } = await supabase.auth.getSession();
    return mapProfile(row, data.session?.user?.email);
  },

  // Pengguna mengubah profilnya sendiri. Peran tidak ikut dikirim.
  async updateProfile(userId, { name, roleTitle, nip, phone, avatarUrl }) {
    const row = unwrap(
      await supabase
        .from('profiles')
        .update({
          name: name.trim(),
          role_title: roleTitle.trim(),
          nip: nip.trim() || null,
          phone: phone.trim() || null,
          avatar_url: avatarUrl,
        })
        .eq('id', userId)
        .select()
        .single()
    );
    const { data } = await supabase.auth.getSession();
    return mapProfile(row, data.session?.user?.email);
  },

  // Foto profil disimpan di folder milik pengguna sendiri pada bucket foto
  async uploadAvatar(userId, file) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${userId}/avatar-${Date.now()}.${ext}`;
    unwrap(await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { contentType: file.type }));
    return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  },

  // Ganti kata sandi: kata sandi lama dicek dulu dengan login ulang
  async changePassword(email, currentPassword, newPassword) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (error) {
      throw new Error(
        error.message.includes('Invalid login credentials') ? 'Kata sandi saat ini salah.' : friendlyError(error)
      );
    }
    unwrap(await supabase.auth.updateUser({ password: newPassword }));
  },
};

// Khusus admin: dijalankan lewat fungsi database yang mengecek peran admin
export const userService = {
  async list() {
    const rows = unwrap(await supabase.rpc('admin_list_users'));
    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role,
      roleTitle: r.role_title,
      nip: r.nip,
      phone: r.phone,
      avatar: r.avatar_url,
      createdAt: r.created_at,
      lastSignInAt: r.last_sign_in_at,
      isActive: r.is_active,
      requestCount: Number(r.request_count) || 0,
    }));
  },
  async create({ email, password, name, role, roleTitle, nip, phone }) {
    return unwrap(
      await supabase.rpc('admin_create_user', {
        p_email: email,
        p_password: password,
        p_name: name,
        p_role: role,
        p_role_title: roleTitle,
        p_nip: nip,
        p_phone: phone,
      })
    );
  },
  async update(id, { name, role, roleTitle, nip, phone }) {
    unwrap(
      await supabase
        .from('profiles')
        .update({
          name: name.trim(),
          role,
          role_title: roleTitle.trim(),
          nip: nip.trim() || null,
          phone: phone.trim() || null,
        })
        .eq('id', id)
    );
  },
  async updateEmail(id, email) {
    unwrap(await supabase.rpc('admin_update_email', { p_user_id: id, p_email: email }));
  },
  async setActive(id, active) {
    unwrap(await supabase.rpc('admin_set_user_active', { p_user_id: id, p_active: active }));
  },
  async resetPassword(id, password) {
    unwrap(await supabase.rpc('admin_reset_password', { p_user_id: id, p_password: password }));
  },
  async remove(id) {
    unwrap(await supabase.rpc('admin_delete_user', { p_user_id: id }));
  },
};

export const apiService = {
  // ---------------- DATA MASTER ----------------
  async getMasterData() {
    const [categories, locations, technicians, specialties] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('locations').select('*').order('name'),
      supabase.from('technicians').select('*').order('name'),
      supabase.from('specialties').select('*').order('name'),
    ]);
    return {
      categories: unwrap(categories).map((c) => ({ id: c.id, name: c.name, icon: c.icon, desc: c.description })),
      locations: unwrap(locations),
      technicians: unwrap(technicians),
      specialties: unwrap(specialties),
    };
  },

  async addLocation(name) {
    return unwrap(await supabase.from('locations').insert({ name }).select().single());
  },
  async updateLocation(id, name) {
    return unwrap(await supabase.from('locations').update({ name }).eq('id', id).select().single());
  },
  async deleteLocation(id) {
    unwrap(await supabase.from('locations').delete().eq('id', id));
  },

  // ID kategori dibentuk dari nama, contoh "Lift & Eskalator" -> "lift-eskalator"
  async addCategory({ name, desc }) {
    const base =
      name
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'kategori';
    const { data: taken } = await supabase.from('categories').select('id').like('id', `${base}%`);
    const ids = new Set((taken || []).map((c) => c.id));
    let id = base;
    for (let n = 2; ids.has(id); n += 1) id = `${base}-${n}`;
    return unwrap(
      await supabase.from('categories').insert({ id, name, description: desc }).select().single()
    );
  },
  async updateCategory(id, { name, desc }) {
    return unwrap(
      await supabase.from('categories').update({ name, description: desc }).eq('id', id).select().single()
    );
  },
  async deleteCategory(id) {
    unwrap(await supabase.from('categories').delete().eq('id', id));
  },

  async addSpecialty(name) {
    return unwrap(await supabase.from('specialties').insert({ name }).select().single());
  },
  async deleteSpecialty(id) {
    unwrap(await supabase.from('specialties').delete().eq('id', id));
  },

  async addTechnician({ name, specialty, phone, email }) {
    return unwrap(
      await supabase.from('technicians').insert({ name, specialty, phone, email: email || null }).select().single()
    );
  },
  async updateTechnician(id, { name, specialty, phone, email }) {
    return unwrap(
      await supabase.from('technicians').update({ name, specialty, phone, email: email || null }).eq('id', id).select().single()
    );
  },
  async deleteTechnician(id) {
    unwrap(await supabase.from('technicians').delete().eq('id', id));
  },

  // ---------------- PENGADUAN ----------------
  async getRequests() {
    const rows = unwrap(
      await supabase.from('requests').select(REQUEST_SELECT).order('created_at', { ascending: false })
    );
    return rows.map(mapRequest);
  },

  async uploadPhoto(userId, file) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    unwrap(await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { contentType: file.type }));
    return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  },

  // Pegawai: buat pengaduan baru (foto diunggah dulu ke Storage)
  async createRequest(userId, { category, location, description, urgency, photoFile }) {
    const photoUrl = photoFile ? await this.uploadPhoto(userId, photoFile) : null;
    const row = unwrap(
      await supabase
        .from('requests')
        .insert({
          category_id: category,
          location,
          description,
          urgency,
          requester_id: userId,
          photo_url: photoUrl,
        })
        .select('ticket_no')
        .single()
    );
    return row.ticket_no;
  },

  async updateRequest(id, changes) {
    unwrap(await supabase.from('requests').update(changes).eq('id', id));
  },

  // Pegawai
  cancelRequest(id) {
    return this.updateRequest(id, { status: 'CANCELLED' });
  },
  submitFeedback(id, rating, feedbackComment) {
    return this.updateRequest(id, { rating, feedback_comment: feedbackComment });
  },

  // Admin
  acceptRequest(id, technicianId) {
    return this.updateRequest(id, { status: 'ACCEPTED', assigned_technician_id: technicianId });
  },
  rejectRequest(id, reason) {
    return this.updateRequest(id, { status: 'REJECTED', admin_notes: `Alasan penolakan: ${reason}` });
  },
  assignTechnician(id, technicianId) {
    return this.updateRequest(id, { assigned_technician_id: technicianId });
  },
  updateStatus(id, status) {
    return this.updateRequest(id, { status });
  },
  addNotes(id, notes) {
    return this.updateRequest(id, { admin_notes: notes });
  },
  closeTicket(id, completionNotes) {
    return this.updateRequest(id, { status: 'COMPLETED', completion_notes: completionNotes });
  },

  // Dengarkan perubahan data secara realtime
  subscribeToRequests(onChange) {
    const channel = supabase
      .channel('requests-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'requests' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'request_timelines' }, onChange)
      .subscribe();
    return () => supabase.removeChannel(channel);
  },
};

// Notifikasi milik pengguna yang sedang login (dibuat otomatis oleh trigger database)
export const notificationService = {
  async list() {
    const rows = unwrap(
      await supabase
        .from('notifications')
        .select('id, request_id, title, message, is_read, created_at')
        .order('created_at', { ascending: false })
        .limit(30)
    );
    return rows.map((n) => ({
      id: n.id,
      requestId: n.request_id,
      title: n.title,
      message: n.message,
      isRead: n.is_read,
      createdAt: n.created_at,
    }));
  },
  async markRead(id) {
    unwrap(await supabase.from('notifications').update({ is_read: true }).eq('id', id));
  },
  async markAllRead(userId) {
    unwrap(
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false)
    );
  },
  subscribe(userId, onChange) {
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        onChange
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  },
};

// Pengaturan notifikasi email (khusus admin).
// Kata sandi SMTP tidak pernah dikirim balik ke browser.
export const settingsService = {
  async get() {
    return unwrap(await supabase.rpc('admin_get_settings'));
  },
  async update(values) {
    unwrap(await supabase.rpc('admin_update_settings', { p: values }));
  },
  async sendTest() {
    return unwrap(await supabase.rpc('admin_send_test_message'));
  },
  async listOutbound(limit = 30) {
    return unwrap(
      await supabase
        .from('outbound_messages')
        .select('id, event, recipient_role, recipient_name, target, original_target, subject, status, error, created_at, sent_at')
        .eq('channel', 'email')
        .order('id', { ascending: false })
        .limit(limit)
    );
  },
  subscribeOutbound(onChange) {
    const channel = supabase
      .channel('outbound-messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'outbound_messages' }, onChange)
      .subscribe();
    return () => supabase.removeChannel(channel);
  },
};
