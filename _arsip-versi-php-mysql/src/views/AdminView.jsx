import React, { useState } from 'react';
import { TECHNICIANS, FACILITY_CATEGORIES, LOCATIONS } from '../data/initialData';
import StatusBadge from '../components/StatusBadge';
import { 
  Users, 
  Clock, 
  Wrench, 
  CheckCircle2, 
  AlertCircle, 
  MapPin, 
  UserPlus, 
  Edit3, 
  X, 
  Search, 
  Filter, 
  FileText, 
  ShieldAlert,
  Check,
  Send,
  UserCheck,
  Star,
  Building2,
  Plus,
  Trash2,
  Phone,
  Layers,
  Sparkles,
  ClipboardList,
  ChevronRight,
  Info
} from 'lucide-react';

export default function AdminView({
  requests,
  onAcceptRequest,
  onRejectRequest,
  onAssignTechnician,
  onUpdateStatus,
  onAddAdminNotes,
  onCloseTicket,
  onViewPhoto,
  locations = LOCATIONS,
  onUpdateLocations,
  technicians = TECHNICIANS,
  onUpdateTechnicians,
}) {
  // Tab Navigasi Admin: 'pengaduan' | 'lokasi' | 'teknisi'
  const [activeTab, setActiveTab] = useState('pengaduan');

  // Filter & Search untuk Tab Pengaduan
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Assign Teknisi
  const [assignModalReq, setAssignModalReq] = useState(null);
  const currentTechList = technicians && technicians.length > 0 ? technicians : TECHNICIANS;
  const [selectedTechId, setSelectedTechId] = useState(currentTechList[0]?.id || 'tech-1');

  // Modal Tambah Catatan
  const [notesModalReq, setNotesModalReq] = useState(null);
  const [noteContent, setNoteContent] = useState('');

  // Modal Selesaikan / Tutup Tiket
  const [closeModalReq, setCloseModalReq] = useState(null);
  const [completionNotes, setCompletionNotes] = useState('');

  // Notifikasi / Feedback Aksi Master Data
  const [adminNotice, setAdminNotice] = useState(null);

  const showNotice = (msg, type = 'success') => {
    setAdminNotice({ msg, type });
    setTimeout(() => setAdminNotice(null), 3500);
  };

  // --- STATE KELOLA LOKASI ---
  const [locSearch, setLocSearch] = useState('');
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLocIndex, setEditingLocIndex] = useState(null);
  const [locInputName, setLocInputName] = useState('');
  const [locDeleteConfirm, setLocDeleteConfirm] = useState(null);

  // --- STATE KELOLA TEKNISI & SPESIALISASI ---
  const DEFAULT_SPECIALTIES = [
    'Teknisi AC & Pendingin',
    'Teknisi Kelistrikan & Jaringan',
    'Teknisi Plumbing & Bangunan',
    'Teknisi Multimedia & Audio',
    'Teknisi Sarana Umum & Sipil',
    'Teknisi IT & Jaringan Komputer',
  ];

  const [specialties, setSpecialties] = useState(() => {
    const saved = localStorage.getItem('facility_desk_specialties');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error('Failed to parse saved specialties:', e);
      }
    }
    return DEFAULT_SPECIALTIES;
  });

  const [techSearch, setTechSearch] = useState('');
  const [techModalOpen, setTechModalOpen] = useState(false);
  const [editingTechId, setEditingTechId] = useState(null);
  const [techForm, setTechForm] = useState({
    name: '',
    specialty: 'Teknisi Kelistrikan & Jaringan',
    phone: '',
  });
  const [techDeleteConfirm, setTechDeleteConfirm] = useState(null);

  // Mode manual untuk spesialisasi baru di form teknisi
  const [isCustomSpecialty, setIsCustomSpecialty] = useState(false);
  const [customSpecialtyInput, setCustomSpecialtyInput] = useState('');

  // Modal khusus Tambah Spesialisasi Standalone
  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [newSpecInput, setNewSpecInput] = useState('');

  // Simpan master spesialisasi ke localStorage
  React.useEffect(() => {
    localStorage.setItem('facility_desk_specialties', JSON.stringify(specialties));
  }, [specialties]);

  // Statistik Tiket
  const totalCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const inProgressCount = requests.filter((r) => r.status === 'IN_PROGRESS' || r.status === 'ACCEPTED').length;
  const completedCount = requests.filter((r) => r.status === 'COMPLETED').length;

  // Filter Data Pengaduan
  const filteredRequests = requests.filter((req) => {
    const matchStatus = filterStatus === 'ALL' || req.status === filterStatus;
    const matchSearch =
      req.ticketNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.categoryName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.requesterName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchSearch;
  });

  // Filter Data Lokasi
  const filteredLocations = (locations || []).filter((loc) =>
    loc.toLowerCase().includes(locSearch.toLowerCase())
  );

  // Filter Data Teknisi
  const filteredTechnicians = (currentTechList || []).filter(
    (t) =>
      t.name.toLowerCase().includes(techSearch.toLowerCase()) ||
      t.specialty.toLowerCase().includes(techSearch.toLowerCase()) ||
      (t.phone && t.phone.toLowerCase().includes(techSearch.toLowerCase()))
  );

  // Handler Modal Assign
  const handleOpenAssign = (req) => {
    setAssignModalReq(req);
    setSelectedTechId(
      req.assignedTechnician ? req.assignedTechnician.id : (currentTechList[0]?.id || 'tech-1')
    );
  };

  const handleSaveAssign = () => {
    if (assignModalReq) {
      const tech = currentTechList.find((t) => t.id === selectedTechId) || currentTechList[0];
      if (tech) {
        onAssignTechnician(assignModalReq.id, tech);
        showNotice(`Teknisi ${tech.name} berhasil ditugaskan ke tiket ${assignModalReq.ticketNo}`);
      }
      setAssignModalReq(null);
    }
  };

  // Handler Modal Catatan
  const handleOpenNotes = (req) => {
    setNotesModalReq(req);
    setNoteContent(req.adminNotes || '');
  };

  const handleSaveNotes = () => {
    if (notesModalReq) {
      onAddAdminNotes(notesModalReq.id, noteContent);
      showNotice(`Catatan admin untuk tiket ${notesModalReq.ticketNo} berhasil disimpan`);
      setNotesModalReq(null);
    }
  };

  // Handler Modal Tutup Tiket
  const handleOpenCloseModal = (req) => {
    setCloseModalReq(req);
    setCompletionNotes(req.completionNotes || 'Pekerjaan perbaikan telah selesai dan fasilitas telah berfungsi normal kembali.');
  };

  const handleConfirmClose = () => {
    if (closeModalReq) {
      onCloseTicket(closeModalReq.id, completionNotes);
      showNotice(`Tiket ${closeModalReq.ticketNo} resmi diselesaikan & ditutup`);
      setCloseModalReq(null);
    }
  };

  // === HANDLER KELOLA LOKASI ===
  const handleOpenAddLoc = () => {
    setEditingLocIndex(null);
    setLocInputName('');
    setLocModalOpen(true);
  };

  const handleOpenEditLoc = (index, currentName) => {
    setEditingLocIndex(index);
    setLocInputName(currentName);
    setLocModalOpen(true);
  };

  const handleSaveLocation = (e) => {
    e.preventDefault();
    const cleanName = locInputName.trim();
    if (!cleanName) return;

    if (editingLocIndex !== null) {
      // Edit mode
      const updated = [...locations];
      updated[editingLocIndex] = cleanName;
      onUpdateLocations && onUpdateLocations(updated);
      showNotice(`Nama lokasi berhasil diperbarui menjadi "${cleanName}"`);
    } else {
      // Add mode
      if (locations.includes(cleanName)) {
        alert('Nama lokasi ini sudah ada dalam daftar!');
        return;
      }
      const updated = [...locations, cleanName];
      onUpdateLocations && onUpdateLocations(updated);
      showNotice(`Lokasi baru "${cleanName}" berhasil ditambahkan`);
    }

    setLocModalOpen(false);
    setLocInputName('');
    setEditingLocIndex(null);
  };

  const handleConfirmDeleteLoc = () => {
    if (locDeleteConfirm) {
      const updated = locations.filter((loc) => loc !== locDeleteConfirm);
      onUpdateLocations && onUpdateLocations(updated);
      showNotice(`Lokasi "${locDeleteConfirm}" berhasil dihapus`, 'info');
      setLocDeleteConfirm(null);
    }
  };

  // === HANDLER SPESIALISASI MASTER ===
  const handleSaveNewSpecialty = (e) => {
    e.preventDefault();
    const clean = newSpecInput.trim();
    if (!clean) return;
    if (specialties.includes(clean)) {
      alert('Bidang spesialisasi ini sudah ada di dalam daftar!');
      return;
    }
    const updated = [...specialties, clean];
    setSpecialties(updated);
    localStorage.setItem('facility_desk_specialties', JSON.stringify(updated));
    showNotice(`Bidang spesialisasi baru "${clean}" berhasil ditambahkan ke master`);
    setNewSpecInput('');
    setSpecModalOpen(false);
  };

  const handleDeleteSpecialty = (specToDelete) => {
    const inUse = currentTechList.some((t) => t.specialty === specToDelete);
    if (inUse) {
      alert(`Spesialisasi "${specToDelete}" sedang digunakan oleh petugas teknisi dan tidak dapat dihapus.`);
      return;
    }
    const updated = specialties.filter((s) => s !== specToDelete);
    setSpecialties(updated);
    localStorage.setItem('facility_desk_specialties', JSON.stringify(updated));
    showNotice(`Spesialisasi "${specToDelete}" berhasil dihapus`, 'info');
  };

  // === HANDLER KELOLA TEKNISI ===
  const handleOpenAddTech = () => {
    setEditingTechId(null);
    setTechForm({
      name: '',
      specialty: specialties[0] || 'Teknisi Kelistrikan & Jaringan',
      phone: '',
    });
    setIsCustomSpecialty(false);
    setCustomSpecialtyInput('');
    setTechModalOpen(true);
  };

  const handleOpenEditTech = (tech) => {
    setEditingTechId(tech.id);
    const exists = specialties.includes(tech.specialty);
    setTechForm({
      name: tech.name,
      specialty: tech.specialty,
      phone: tech.phone || '',
    });
    if (!exists) {
      setIsCustomSpecialty(true);
      setCustomSpecialtyInput(tech.specialty);
    } else {
      setIsCustomSpecialty(false);
      setCustomSpecialtyInput('');
    }
    setTechModalOpen(true);
  };

  const handleSaveTech = (e) => {
    e.preventDefault();
    if (!techForm.name.trim()) return;

    // Ambil spesialisasi: dari ketik manual atau dari pilihan select
    const chosenSpecialty = isCustomSpecialty
      ? customSpecialtyInput.trim()
      : techForm.specialty.trim();

    if (!chosenSpecialty) {
      alert('Mohon pilih atau ketik bidang keahlian / spesialisasi teknisi!');
      return;
    }

    // Jika spesialisasi kustom baru belum terdaftar di master, masukkan otomatis!
    if (!specialties.includes(chosenSpecialty)) {
      const updatedSpecs = [...specialties, chosenSpecialty];
      setSpecialties(updatedSpecs);
      localStorage.setItem('facility_desk_specialties', JSON.stringify(updatedSpecs));
    }

    if (editingTechId) {
      // Edit mode
      const updated = currentTechList.map((t) =>
        t.id === editingTechId
          ? {
              ...t,
              name: techForm.name.trim(),
              specialty: chosenSpecialty,
              phone: techForm.phone.trim() || '0812-0000-0000',
            }
          : t
      );
      onUpdateTechnicians && onUpdateTechnicians(updated);
      showNotice(`Data teknisi "${techForm.name}" berhasil diperbarui`);
    } else {
      // Add mode
      const newTech = {
        id: `tech-${Date.now().toString().slice(-4)}`,
        name: techForm.name.trim(),
        specialty: chosenSpecialty,
        phone: techForm.phone.trim() || '0812-0000-0000',
      };
      const updated = [...currentTechList, newTech];
      onUpdateTechnicians && onUpdateTechnicians(updated);
      showNotice(`Teknisi baru "${newTech.name}" (${chosenSpecialty}) berhasil didaftarkan`);
    }

    setTechModalOpen(false);
    setEditingTechId(null);
  };

  const handleConfirmDeleteTech = () => {
    if (techDeleteConfirm) {
      const updated = currentTechList.filter((t) => t.id !== techDeleteConfirm.id);
      onUpdateTechnicians && onUpdateTechnicians(updated);
      showNotice(`Teknisi "${techDeleteConfirm.name}" berhasil dihapus`, 'info');
      setTechDeleteConfirm(null);
    }
  };

  return (
    <div className="admin-layout">
      {/* ================= SIDEBAR NAVIGASI ADMIN ================= */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-tag">SARPRAS ADMIN</div>
          <h2 className="admin-sidebar-title">Menu Panel</h2>
          <p className="admin-sidebar-subtitle">Pengelolaan Fasilitas & Master Data</p>
        </div>

        <nav className="admin-sidebar-nav">
          {/* 1. Pengaduan & Tiket */}
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'pengaduan' ? 'active' : ''}`}
            onClick={() => setActiveTab('pengaduan')}
          >
            <div className="admin-nav-icon">
              <ClipboardList size={18} />
            </div>
            <div className="admin-nav-text">
              <span className="admin-nav-label">Daftar Pengaduan</span>
              <span className="admin-nav-desc">Monitoring tiket masuk</span>
            </div>
            {pendingCount > 0 ? (
              <span className="admin-nav-badge warning">{pendingCount} baru</span>
            ) : (
              <span className="admin-nav-badge">{totalCount}</span>
            )}
          </button>

          {/* 2. Kelola Lokasi */}
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'lokasi' ? 'active' : ''}`}
            onClick={() => setActiveTab('lokasi')}
          >
            <div className="admin-nav-icon">
              <Building2 size={18} />
            </div>
            <div className="admin-nav-text">
              <span className="admin-nav-label">Kelola Lokasi</span>
              <span className="admin-nav-desc">Ruangan & gedung PLN</span>
            </div>
            <span className="admin-nav-badge">{locations.length}</span>
          </button>

          {/* 3. Kelola Teknisi */}
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'teknisi' ? 'active' : ''}`}
            onClick={() => setActiveTab('teknisi')}
          >
            <div className="admin-nav-icon">
              <Users size={18} />
            </div>
            <div className="admin-nav-text">
              <span className="admin-nav-label">Kelola Teknisi</span>
              <span className="admin-nav-desc">Petugas perbaikan</span>
            </div>
            <span className="admin-nav-badge">{currentTechList.length}</span>
          </button>
        </nav>

        {/* Sidebar Info Card PLN */}
        <div className="admin-sidebar-info-card">
          <div className="sidebar-info-header">
            <Sparkles size={16} className="sidebar-info-icon" />
            <span>Info Sistem</span>
          </div>
          <p className="sidebar-info-text">
            Perubahan master lokasi & teknisi akan langsung tersinkronisasi ke formulir pelaporan pegawai.
          </p>
          <div className="sidebar-info-footer">
            <span>PLN Batam Sarpras</span>
            <span className="sidebar-dot"></span>
            <span>Online</span>
          </div>
        </div>
      </aside>

      {/* ================= KONTEN UTAMA SESUAI TAB AKTIF ================= */}
      <div className="admin-main-area">
        {/* Floating Notification */}
        {adminNotice && (
          <div className={`admin-alert ${adminNotice.type}`}>
            <CheckCircle2 size={18} />
            <span>{adminNotice.msg}</span>
          </div>
        )}

        {/* ================= TAB 1: DAFTAR PENGADUAN ================= */}
        {activeTab === 'pengaduan' && (
          <div className="admin-tab-pane">
            {/* 1. Dashboard Ringkasan Statistik */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon-wrapper" style={{ background: '#eff6ff', color: '#2563eb' }}>
                  <FileText size={24} />
                </div>
                <div>
                  <div className="stat-number">{totalCount}</div>
                  <div className="stat-label">Total Pengaduan</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon-wrapper" style={{ background: '#fffbeb', color: '#d97706' }}>
                  <Clock size={24} />
                </div>
                <div>
                  <div className="stat-number">{pendingCount}</div>
                  <div className="stat-label">Menunggu Verifikasi</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon-wrapper" style={{ background: '#e0e7ff', color: '#4f46e5' }}>
                  <Wrench size={24} />
                </div>
                <div>
                  <div className="stat-number">{inProgressCount}</div>
                  <div className="stat-label">Sedang Diproses</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon-wrapper" style={{ background: '#ecfdf5', color: '#059669' }}>
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <div className="stat-number">{completedCount}</div>
                  <div className="stat-label">Selesai Dikerjakan</div>
                </div>
              </div>
            </div>

            {/* 2. Toolbar Pencarian & Filter */}
            <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {/* Search Box */}
                <div style={{ position: 'relative', flex: '1', minWidth: '260px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--slate-400)' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                    placeholder="Cari no. tiket, nama pegawai, kategori, lokasi..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Status Filter Pill Buttons */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: 'var(--slate-500)', marginRight: '6px' }}>
                    <Filter size={15} />
                    <span>Filter:</span>
                  </div>
                  {[
                    { id: 'ALL', label: 'Semua' },
                    { id: 'PENDING', label: 'Menunggu' },
                    { id: 'ACCEPTED', label: 'Diterima' },
                    { id: 'IN_PROGRESS', label: 'Dikerjakan' },
                    { id: 'COMPLETED', label: 'Selesai' },
                    { id: 'REJECTED', label: 'Ditolak' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`btn btn-sm ${filterStatus === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '6px 12px', fontSize: '12.5px' }}
                      onClick={() => setFilterStatus(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Daftar Kartu Pengaduan Masuk */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {filteredRequests.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}>
                  <AlertCircle size={44} style={{ color: 'var(--slate-400)', margin: '0 auto 12px' }} />
                  <h4 style={{ fontSize: '16px', color: 'var(--slate-700)' }}>Tidak Ada Pengaduan yang Cocok</h4>
                  <p style={{ color: 'var(--slate-500)', fontSize: '13.5px', marginTop: '4px' }}>
                    Coba sesuaikan kata kunci pencarian atau ubah filter status tiket di atas.
                  </p>
                </div>
              ) : (
                filteredRequests.map((req) => (
                  <div key={req.id} className="card request-card" style={{ padding: '22px' }}>
                    {/* Header Tiket */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontWeight: '800', fontSize: '15px', color: 'var(--primary-700)' }}>
                          {req.ticketNo}
                        </span>
                        <span className="badge badge-subtle">{req.categoryName}</span>
                        <span
                          className={`badge ${
                            req.urgency === 'Darurat' ? 'badge-danger' : req.urgency === 'Tinggi' ? 'badge-warning' : 'badge-info'
                          }`}
                        >
                          Urgensi: {req.urgency}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <StatusBadge status={req.status} />
                        <span style={{ fontSize: '12px', color: 'var(--slate-500)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} /> {req.createdAt}
                        </span>
                      </div>
                    </div>

                    {/* Konten & Deskripsi Kerusakan */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: '600', color: 'var(--slate-800)', marginBottom: '4px' }}>
                          <MapPin size={15} style={{ color: 'var(--primary-600)' }} />
                          {req.location}
                        </div>
                        <p style={{ fontSize: '13.5px', color: 'var(--slate-600)', lineHeight: '1.5' }}>
                          {req.description}
                        </p>

                        <div style={{ marginTop: '8px', fontSize: '12.5px', color: 'var(--slate-500)' }}>
                          Pelapor: <strong style={{ color: 'var(--slate-700)' }}>{req.requesterName}</strong>
                        </div>
                      </div>

                      {/* Foto Bukti Kerusakan & Teknisi */}
                      <div style={{ display: 'flex', gap: '14px', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {req.photoUrl && (
                          <div
                            style={{ position: 'relative', cursor: 'pointer', borderRadius: '8px', overflow: 'hidden', width: '84px', height: '84px', border: '1px solid var(--slate-200)', flexShrink: 0 }}
                            onClick={() => onViewPhoto(req.photoUrl)}
                            title="Klik untuk perbesar foto"
                          >
                            <img
                              src={req.photoUrl}
                              alt="Bukti Kerusakan"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '10px', fontWeight: '600' }}>
                              Lihat Foto
                            </div>
                          </div>
                        )}

                        <div style={{ minWidth: '180px', background: 'var(--slate-50)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--slate-200)' }}>
                          <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--slate-500)', fontWeight: '700', marginBottom: '4px' }}>
                            Petugas Teknisi
                          </div>
                          {req.assignedTechnician ? (
                            <div>
                              <div style={{ fontWeight: '700', fontSize: '13px', color: 'var(--slate-800)' }}>
                                {req.assignedTechnician.name}
                              </div>
                              <div style={{ fontSize: '11.5px', color: 'var(--slate-500)' }}>
                                {req.assignedTechnician.specialty}
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontSize: '12.5px', color: 'var(--slate-400)', fontStyle: 'italic' }}>
                              Belum ditugaskan
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Catatan Admin Jika Ada */}
                    {req.adminNotes && (
                      <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '6px', borderLeft: '3px solid var(--primary-600)', marginBottom: '16px', fontSize: '13px', color: 'var(--slate-700)' }}>
                        <strong>Catatan Admin Sarpras:</strong> {req.adminNotes}
                      </div>
                    )}

                    {/* Ulasan Pegawai Jika Tiket Selesai */}
                    {req.feedback && (
                      <div style={{ background: '#fffdf0', padding: '10px 14px', borderRadius: '6px', border: '1px solid #fef08a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ display: 'flex', gap: '2px', color: '#eab308' }}>
                          {[...Array(req.feedback.rating)].map((_, i) => (
                            <Star key={i} size={15} fill="#eab308" />
                          ))}
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#854d0e' }}>
                          <strong>Rating Pegawai:</strong> "{req.feedback.comment || 'Puas dengan kecepatan perbaikan.'}"
                        </div>
                      </div>
                    )}

                    {/* Aksi Operasional Tiket Pengaduan */}
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', paddingTop: '14px', borderTop: '1px solid var(--slate-100)' }}>
                      {/* PENDING -> Tombol Terima & Tolak */}
                      {req.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }}
                            onClick={() => onRejectRequest(req.id)}
                          >
                            <ShieldAlert size={14} /> Tolak Pengaduan
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => onAcceptRequest(req.id)}
                          >
                            <Check size={14} /> Terima & Tugaskan Teknisi
                          </button>
                        </>
                      )}

                      {/* ACCEPTED / IN_PROGRESS -> Ubah Status Pengerjaan */}
                      {(req.status === 'ACCEPTED' || req.status === 'IN_PROGRESS') && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleOpenAssign(req)}
                          >
                            <UserCheck size={14} /> Ganti Petugas
                          </button>

                          {req.status === 'ACCEPTED' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => onUpdateStatus(req.id, 'IN_PROGRESS')}
                            >
                              <Wrench size={14} /> Mulai Pengerjaan (In Progress)
                            </button>
                          )}

                          {req.status === 'IN_PROGRESS' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              onClick={() => handleOpenCloseModal(req)}
                            >
                              <CheckCircle2 size={14} /> Selesai & Tutup Tiket
                            </button>
                          )}
                        </>
                      )}

                      {/* Tombol Catatan Admin untuk Semua Status Aktif */}
                      {req.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleOpenNotes(req)}
                        >
                          <Edit3 size={14} /> {req.adminNotes ? 'Ubah Catatan' : 'Tambah Catatan'}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: KELOLA MASTER LOKASI ================= */}
        {activeTab === 'lokasi' && (
          <div className="admin-tab-pane">
            {/* Header Master Lokasi */}
            <div className="master-header-card">
              <div>
                <h3 className="master-title">Kelola Master Lokasi & Gedung</h3>
                <p className="master-subtitle">
                  Daftar ruangan, aula, dan area operasional PLN Batam yang dapat dipilih pegawai saat membuat laporan kerusakan.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenAddLoc}
              >
                <Plus size={16} /> Tambah Lokasi Baru
              </button>
            </div>

            {/* Toolbar Pencarian Lokasi */}
            <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1', minWidth: '260px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--slate-400)' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                    placeholder="Cari nama ruangan, lantai, gedung..."
                    value={locSearch}
                    onChange={(e) => setLocSearch(e.target.value)}
                  />
                </div>
                <div style={{ fontSize: '13px', color: 'var(--slate-500)', fontWeight: '600' }}>
                  Menampilkan <strong>{filteredLocations.length}</strong> dari {locations.length} lokasi
                </div>
              </div>
            </div>

            {/* List / Tabel Data Master Lokasi */}
            <div className="card" style={{ overflow: 'hidden', padding: 0 }}>
              <div className="master-table-wrapper">
                <table className="master-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px', textAlign: 'center' }}>No</th>
                      <th>Nama Ruangan / Fasilitas Gedung</th>
                      <th>Penggunaan di Tiket</th>
                      <th>Status Ruangan</th>
                      <th style={{ textAlign: 'center', width: '160px' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLocations.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--slate-500)' }}>
                          Tidak ada lokasi yang cocok dengan pencarian "{locSearch}".
                        </td>
                      </tr>
                    ) : (
                      filteredLocations.map((loc, idx) => {
                        const originalIndex = locations.indexOf(loc);
                        const ticketUsageCount = requests.filter((r) => r.location === loc).length;

                        return (
                          <tr key={loc}>
                            <td style={{ textAlign: 'center', fontWeight: '700', color: 'var(--slate-400)' }}>
                              {idx + 1}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div className="loc-icon-bubble">
                                  <MapPin size={16} />
                                </div>
                                <span style={{ fontWeight: '600', color: 'var(--slate-800)', fontSize: '14px' }}>
                                  {loc}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span className="badge badge-subtle">
                                {ticketUsageCount} pengaduan
                              </span>
                            </td>
                            <td>
                              <span className="badge badge-success" style={{ fontSize: '11.5px' }}>
                                Aktif Digunakan
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className="action-icon-btn edit"
                                  title="Edit Nama Lokasi"
                                  onClick={() => handleOpenEditLoc(originalIndex, loc)}
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="action-icon-btn delete"
                                  title="Hapus Lokasi"
                                  onClick={() => setLocDeleteConfirm(loc)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: KELOLA MASTER TEKNISI ================= */}
        {activeTab === 'teknisi' && (
          <div className="admin-tab-pane">
            {/* Header Master Teknisi */}
            <div className="master-header-card">
              <div>
                <h3 className="master-title">Kelola Master Petugas Teknisi</h3>
                <p className="master-subtitle">
                  Petugas teknisi sarana & prasarana yang ditugaskan menangani pemeliharaan dan perbaikan fasilitas gedung PLN Batam.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSpecModalOpen(true)}
                >
                  <Plus size={15} /> Tambah Spesialisasi Manual
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenAddTech}
                >
                  <Plus size={16} /> Tambah Teknisi Baru
                </button>
              </div>
            </div>

            {/* Toolbar Pencarian Teknisi */}
            <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1', minWidth: '260px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--slate-400)' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                    placeholder="Cari nama teknisi, spesialisasi, atau nomor kontak..."
                    value={techSearch}
                    onChange={(e) => setTechSearch(e.target.value)}
                  />
                </div>
                <div style={{ fontSize: '13px', color: 'var(--slate-500)', fontWeight: '600' }}>
                  Total <strong>{filteredTechnicians.length}</strong> petugas terdaftar
                </div>
              </div>
            </div>

            {/* Grid Kartu Teknisi */}
            <div className="tech-cards-grid">
              {filteredTechnicians.length === 0 ? (
                <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 20px' }}>
                  <Users size={40} style={{ color: 'var(--slate-400)', margin: '0 auto 10px' }} />
                  <h4 style={{ fontSize: '15px', color: 'var(--slate-700)' }}>Teknisi Tidak Ditemukan</h4>
                  <p style={{ color: 'var(--slate-500)', fontSize: '13px' }}>
                    Tidak ada data petugas teknisi yang cocok dengan kata kunci "{techSearch}".
                  </p>
                </div>
              ) : (
                filteredTechnicians.map((tech) => {
                  // Hitung tiket aktif yang saat ini ditugaskan ke teknisi ini
                  const activeAssignedCount = requests.filter(
                    (r) =>
                      r.assignedTechnician?.id === tech.id &&
                      (r.status === 'ACCEPTED' || r.status === 'IN_PROGRESS')
                  ).length;

                  // Inisial avatar
                  const initials = tech.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  return (
                    <div key={tech.id} className="card tech-card">
                      <div className="tech-card-header">
                        <div className="tech-avatar-circle">{initials}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <h4 className="tech-name">{tech.name}</h4>
                          <span className="tech-id-badge">{tech.id}</span>
                        </div>
                      </div>

                      <div className="tech-card-body">
                        <div className="tech-specialty-badge">
                          <Wrench size={13} />
                          <span>{tech.specialty}</span>
                        </div>

                        <div className="tech-phone-info">
                          <Phone size={13} style={{ color: 'var(--primary-600)' }} />
                          <span>{tech.phone || '0812-3456-7890'}</span>
                        </div>

                        <div className="tech-task-stat">
                          <span className="task-stat-label">Sedang Menangani:</span>
                          <span className={`task-stat-value ${activeAssignedCount > 0 ? 'active' : ''}`}>
                            {activeAssignedCount} Tiket Aktif
                          </span>
                        </div>
                      </div>

                      <div className="tech-card-footer">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          style={{ flex: 1 }}
                          onClick={() => handleOpenEditTech(tech)}
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }}
                          title="Hapus Petugas"
                          onClick={() => setTechDeleteConfirm(tech)}
                        >
                          <Trash2 size={13} /> Hapus
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* ================= MODAL TAMBAH / EDIT LOKASI ================= */}
      {locModalOpen && (
        <div className="modal-overlay" onClick={() => setLocModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Building2 size={20} style={{ color: 'var(--primary-600)' }} />
                {editingLocIndex !== null ? 'Ubah Nama Lokasi Ruangan' : 'Tambah Lokasi Ruangan Baru'}
              </h3>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setLocModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveLocation}>
              <div style={{ padding: '24px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="lokasi-name-input">
                    Nama Ruangan / Fasilitas Gedung <span className="required">*</span>
                  </label>
                  <input
                    id="lokasi-name-input"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: Ruang Pelayanan Pelanggan (Lt. 1)"
                    value={locInputName}
                    onChange={(e) => setLocInputName(e.target.value)}
                    required
                    autoFocus
                  />
                  <small style={{ display: 'block', marginTop: '6px', color: 'var(--slate-500)', fontSize: '12px' }}>
                    Cantumkan informasi lantai atau area untuk mempermudah teknisi menemukan lokasi (contoh: Ruang Transformator (Lt. 1)).
                  </small>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setLocModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary">
                    <Check size={15} /> {editingLocIndex !== null ? 'Simpan Perubahan' : 'Tambah Ruangan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI HAPUS LOKASI ================= */}
      {locDeleteConfirm && (
        <div className="modal-overlay" onClick={() => setLocDeleteConfirm(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div style={{ padding: '24px', textAlign: 'center' }}>
              <div style={{ width: '48px', height: '48px', background: '#fee2e2', color: '#dc2626', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                <AlertCircle size={26} />
              </div>
              <h3 style={{ fontSize: '17px', color: 'var(--slate-900)', marginBottom: '8px' }}>
                Hapus Lokasi Ruangan?
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--slate-600)', marginBottom: '20px', lineHeight: '1.5' }}>
                Apakah Anda yakin ingin menghapus <strong>"{locDeleteConfirm}"</strong> dari daftar master lokasi?
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setLocDeleteConfirm(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDeleteLoc}
                >
                  <Trash2 size={15} /> Ya, Hapus Lokasi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH / EDIT TEKNISI ================= */}
      {techModalOpen && (
        <div className="modal-overlay" onClick={() => setTechModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={20} style={{ color: 'var(--primary-600)' }} />
                {editingTechId ? 'Perbarui Data Petugas Teknisi' : 'Tambah Petugas Teknisi Baru'}
              </h3>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setTechModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveTech}>
              <div style={{ padding: '24px' }}>
                {/* 1. Nama Lengkap */}
                <div className="form-group">
                  <label className="form-label" htmlFor="tech-name">
                    Nama Lengkap Petugas <span className="required">*</span>
                  </label>
                  <input
                    id="tech-name"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: Doni Hendrawan"
                    value={techForm.name}
                    onChange={(e) => setTechForm({ ...techForm, name: e.target.value })}
                    required
                    autoFocus
                  />
                </div>

                {/* 2. Bidang Spesialisasi (Dukungan Tambah Manual) */}
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ margin: 0 }} htmlFor="tech-specialty">
                      Bidang Keahlian / Spesialisasi <span className="required">*</span>
                    </label>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ fontSize: '12px' }}
                      onClick={() => {
                        setIsCustomSpecialty(!isCustomSpecialty);
                        if (!isCustomSpecialty) {
                          setCustomSpecialtyInput('');
                        }
                      }}
                    >
                      {isCustomSpecialty ? '← Pilih dari Daftar Pilihan' : '+ Tambah / Ketik Manual'}
                    </button>
                  </div>

                  {!isCustomSpecialty ? (
                    <select
                      id="tech-specialty"
                      className="form-select"
                      value={techForm.specialty}
                      onChange={(e) => {
                        if (e.target.value === '__CUSTOM__') {
                          setIsCustomSpecialty(true);
                          setCustomSpecialtyInput('');
                        } else {
                          setTechForm({ ...techForm, specialty: e.target.value });
                        }
                      }}
                    >
                      {specialties.map((spec) => (
                        <option key={spec} value={spec}>
                          {spec}
                        </option>
                      ))}
                      <option value="__CUSTOM__" style={{ fontWeight: 700, color: 'var(--primary-600)' }}>
                        ➕ Ketik Spesialisasi Baru Manual...
                      </option>
                    </select>
                  ) : (
                    <div>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Teknisi Lift & Elevator, Teknisi Genset Trafo..."
                        value={customSpecialtyInput}
                        onChange={(e) => setCustomSpecialtyInput(e.target.value)}
                        required
                        autoFocus
                      />
                      <small style={{ display: 'block', marginTop: '6px', color: 'var(--primary-700)', fontSize: '11.5px', fontWeight: 600 }}>
                        ✨ Spesialisasi manual ini akan otomatis disimpan ke daftar master pilihan agar bisa dipilih lagi nanti.
                      </small>
                    </div>
                  )}
                </div>

                {/* 3. Nomor Kontak / WhatsApp */}
                <div className="form-group">
                  <label className="form-label" htmlFor="tech-phone">
                    Nomor WhatsApp / Telepon <span className="required">*</span>
                  </label>
                  <input
                    id="tech-phone"
                    type="tel"
                    className="form-input"
                    placeholder="Contoh: 0812-3456-7890"
                    value={techForm.phone}
                    onChange={(e) => setTechForm({ ...techForm, phone: e.target.value })}
                    required
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setTechModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary">
                    <Check size={15} /> {editingTechId ? 'Simpan Perubahan' : 'Daftarkan Teknisi'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL KELOLA & TAMBAH MASTER SPESIALISASI ================= */}
      {specModalOpen && (
        <div className="modal-overlay" onClick={() => setSpecModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wrench size={20} style={{ color: 'var(--primary-600)' }} />
                Kelola & Tambah Bidang Spesialisasi
              </h3>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setSpecModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              {/* Form Tambah Spesialisasi Manual */}
              <form onSubmit={handleSaveNewSpecialty} style={{ marginBottom: '22px' }}>
                <label className="form-label" htmlFor="new-spec-input">
                  Tambah Bidang Spesialisasi Baru <span className="required">*</span>
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input
                    id="new-spec-input"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: Teknisi Lift & Elevator, Teknisi Genset..."
                    value={newSpecInput}
                    onChange={(e) => setNewSpecInput(e.target.value)}
                    required
                    autoFocus
                  />
                  <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
                    <Plus size={15} /> Tambah
                  </button>
                </div>
                <small style={{ display: 'block', marginTop: '6px', color: 'var(--slate-500)', fontSize: '12px' }}>
                  Spesialisasi yang Anda tambahkan di sini akan otomatis muncul pada formulir penambahan petugas teknisi.
                </small>
              </form>

              {/* Daftar Spesialisasi yang Sudah Ada */}
              <div>
                <label className="form-label" style={{ marginBottom: '8px' }}>
                  Daftar Spesialisasi Terdaftar ({specialties.length})
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' }}>
                  {specialties.map((spec) => {
                    const countUsing = currentTechList.filter((t) => t.specialty === spec).length;
                    return (
                      <div
                        key={spec}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 14px',
                          background: 'var(--slate-50)',
                          border: '1px solid var(--slate-200)',
                          borderRadius: '8px',
                          fontSize: '13.5px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-600)' }} />
                          <span style={{ fontWeight: 600, color: 'var(--slate-800)' }}>{spec}</span>
                          <span className="badge badge-subtle" style={{ fontSize: '11px' }}>
                            {countUsing} teknisi
                          </span>
                        </div>
                        {countUsing === 0 && (
                          <button
                            type="button"
                            className="action-icon-btn delete"
                            style={{ width: '28px', height: '28px' }}
                            title="Hapus Spesialisasi (belum ada teknisi)"
                            onClick={() => handleDeleteSpecialty(spec)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSpecModalOpen(false)}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI HAPUS TEKNISI ================= */}
      {techDeleteConfirm && (
        <div className="modal-overlay" onClick={() => setTechDeleteConfirm(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div style={{ padding: '24px', textAlign: 'center' }}>
              <div style={{ width: '48px', height: '48px', background: '#fee2e2', color: '#dc2626', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                <AlertCircle size={26} />
              </div>
              <h3 style={{ fontSize: '17px', color: 'var(--slate-900)', marginBottom: '8px' }}>
                Hapus Data Teknisi?
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--slate-600)', marginBottom: '20px', lineHeight: '1.5' }}>
                Apakah Anda yakin ingin menghapus petugas <strong>"{techDeleteConfirm.name}"</strong> ({techDeleteConfirm.specialty})?
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setTechDeleteConfirm(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDeleteTech}
                >
                  <Trash2 size={15} /> Ya, Hapus Teknisi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL ASSIGN / GANTI TEKNISI PENGADUAN ================= */}
      {assignModalReq && (
        <div className="modal-overlay" onClick={() => setAssignModalReq(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '17px' }}>Pilih / Alihkan Teknisi Penanggung Jawab</h3>
                <p style={{ fontSize: '12.5px', color: 'var(--slate-500)', marginTop: '2px' }}>
                  Tiket: {assignModalReq.ticketNo} • {assignModalReq.categoryName} ({assignModalReq.location})
                </p>
              </div>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setAssignModalReq(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              <div className="form-group">
                <label className="form-label">Pilih Teknisi Penanggung Jawab</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '320px', overflowY: 'auto', paddingRight: '4px' }}>
                  {currentTechList.map((tech) => (
                    <label
                      key={tech.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: selectedTechId === tech.id ? '2px solid var(--primary-600)' : '1px solid var(--slate-200)',
                        background: selectedTechId === tech.id ? 'var(--primary-50)' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <input
                        type="radio"
                        name="technician"
                        value={tech.id}
                        checked={selectedTechId === tech.id}
                        onChange={() => setSelectedTechId(tech.id)}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: '700', fontSize: '14px', color: 'var(--slate-900)' }}>
                          {tech.name}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--slate-500)', marginTop: '2px' }}>
                          {tech.specialty} • {tech.phone}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAssignModalReq(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveAssign}
                >
                  <Check size={15} /> Simpan Penugasan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH / UBAH CATATAN ADMIN ================= */}
      {notesModalReq && (
        <div className="modal-overlay" onClick={() => setNotesModalReq(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px' }}>Catatan Admin Sarpras</h3>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setNotesModalReq(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              <p style={{ fontSize: '13px', color: 'var(--slate-500)', marginBottom: '14px' }}>
                Catatan ini dapat dibaca oleh staf pelapor pada riwayat tiket mereka.
              </p>

              <div className="form-group">
                <label className="form-label" htmlFor="catatan-admin">
                  Isi Catatan Internal / Arahan Perbaikan
                </label>
                <textarea
                  id="catatan-admin"
                  className="form-textarea"
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Contoh: Telah dicek langsung oleh tim AC, sedang menunggu penggantian kapasitor..."
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setNotesModalReq(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveNotes}
                >
                  <Send size={15} /> Simpan Catatan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL PENUTUPAN TIKET ================= */}
      {closeModalReq && (
        <div className="modal-overlay" onClick={() => setCloseModalReq(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px' }}>Konfirmasi Penyelesaian & Tutup Tiket</h3>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setCloseModalReq(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              <p style={{ fontSize: '13.5px', color: 'var(--slate-600)', marginBottom: '16px' }}>
                Apakah perbaikan untuk tiket <strong>{closeModalReq.ticketNo}</strong> ({closeModalReq.categoryName} di {closeModalReq.location}) sudah rampung dan berfungsi normal kembali?
              </p>

              <div className="form-group">
                <label className="form-label" htmlFor="laporan-hasil">
                  Laporan Hasil Akhir Pengerjaan
                </label>
                <textarea
                  id="laporan-hasil"
                  className="form-textarea"
                  rows={3}
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Tuliskan ringkasan hasil perbaikan yang telah dilakukan..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setCloseModalReq(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleConfirmClose}
                >
                  <CheckCircle2 size={15} /> Tutup Tiket Resmi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
