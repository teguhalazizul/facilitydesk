import React, { useState, useEffect } from 'react';
import { formatDateTime } from '../data/initialData';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import useEscapeKey from '../hooks/useEscapeKey';
import Dialog from '../components/Dialog';
import UserManagement from './UserManagement';
import ReportView from './ReportView';
import SettingsView from './SettingsView';
import { 
  Users, 
  Wrench, 
  CheckCircle2, 
  AlertCircle, 
  MapPin, 
  Edit3, 
  Search, 
  Check,
  UserCheck,
  Star,
  Building2,
  Plus,
  Trash2,
  ClipboardList,
  ChevronDown,
  UserCog,
  Tags,
  BarChart3,
  Settings,
} from 'lucide-react';

const STATUS_FILTERS = [
  { id: 'ALL', label: 'Semua' },
  { id: 'PENDING', label: 'Menunggu' },
  { id: 'ACCEPTED', label: 'Diterima' },
  { id: 'IN_PROGRESS', label: 'Dikerjakan' },
  { id: 'COMPLETED', label: 'Selesai' },
  { id: 'REJECTED', label: 'Ditolak' },
  { id: 'CANCELLED', label: 'Dibatalkan' },
];

export default function AdminView({
  requests,
  onAcceptRequest,
  onRejectRequest,
  onAssignTechnician,
  onUpdateStatus,
  onAddAdminNotes,
  onCloseTicket,
  onViewPhoto,
  locations = [],
  categories = [],
  focusRequest,
  technicians = [],
  specialties: specialtyRows = [],
  masterActions,
  currentUserId,
  onSelfUpdated,
}) {
  // Daftar nama spesialisasi (untuk pilihan di form teknisi)
  const specialties = specialtyRows.map((s) => s.name);

  // Tiket yang sedang menampilkan timeline
  const [openTimelineId, setOpenTimelineId] = useState(null);
  // Tombol yang sedang memproses aksi (mencegah klik ganda)
  const [busyId, setBusyId] = useState(null);

  const runBusy = async (id, action) => {
    setBusyId(id);
    try {
      return await action();
    } finally {
      setBusyId(null);
    }
  };
  // Tab Navigasi Admin: 'pengaduan' | 'rekap' | 'kategori' | 'lokasi' | 'teknisi' | 'pengguna'
  const [activeTab, setActiveTab] = useState('pengaduan');
  // Tiket yang disorot setelah notifikasi diklik
  const [highlightId, setHighlightId] = useState(null);

  // Filter & Search untuk Tab Pengaduan
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Assign Teknisi
  const [assignModalReq, setAssignModalReq] = useState(null);
  const currentTechList = technicians;
  const [selectedTechId, setSelectedTechId] = useState(null);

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

  // --- STATE KELOLA KATEGORI ---
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', desc: '' });
  const [catDeleteConfirm, setCatDeleteConfirm] = useState(null);

  // --- STATE KELOLA LOKASI ---
  const [locSearch, setLocSearch] = useState('');
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState(null);
  const [locInputName, setLocInputName] = useState('');
  const [locDeleteConfirm, setLocDeleteConfirm] = useState(null);
  const [savingMaster, setSavingMaster] = useState(false);

  // --- STATE KELOLA TEKNISI & SPESIALISASI ---
  const [techSearch, setTechSearch] = useState('');
  const [techModalOpen, setTechModalOpen] = useState(false);
  const [editingTechId, setEditingTechId] = useState(null);
  const [techForm, setTechForm] = useState({
    name: '',
    specialty: 'Teknisi Kelistrikan & Jaringan',
    phone: '',
    email: '',
  });
  const [techDeleteConfirm, setTechDeleteConfirm] = useState(null);

  // Mode manual untuk spesialisasi baru di form teknisi
  const [isCustomSpecialty, setIsCustomSpecialty] = useState(false);
  const [customSpecialtyInput, setCustomSpecialtyInput] = useState('');

  // Modal khusus Tambah Spesialisasi Standalone
  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [newSpecInput, setNewSpecInput] = useState('');

  // Escape menutup dialog yang sedang terbuka
  const anyDialogOpen = Boolean(
    catModalOpen || catDeleteConfirm || locModalOpen || locDeleteConfirm || techModalOpen || specModalOpen || techDeleteConfirm || assignModalReq || notesModalReq || closeModalReq
  );
  const closeAllDialogs = () => {
    setCatModalOpen(false);
    setCatDeleteConfirm(null);
    setLocModalOpen(false);
    setLocDeleteConfirm(null);
    setTechModalOpen(false);
    setSpecModalOpen(false);
    setTechDeleteConfirm(null);
    setAssignModalReq(null);
    setNotesModalReq(null);
    setCloseModalReq(null);
  };
  useEscapeKey(anyDialogOpen, closeAllDialogs);

  // Statistik Tiket
  const totalCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const ratedRequests = requests.filter((r) => r.rating);
  const avgRating = ratedRequests.length
    ? (ratedRequests.reduce((sum, r) => sum + r.rating, 0) / ratedRequests.length).toFixed(1)
    : '-';

  // Filter Data Pengaduan
  const q = searchQuery.toLowerCase();
  const filteredRequests = requests.filter((req) => {
    const matchStatus = filterStatus === 'ALL' || req.status === filterStatus;
    const matchSearch =
      req.ticketNo.toLowerCase().includes(q) ||
      req.categoryName.toLowerCase().includes(q) ||
      req.location.toLowerCase().includes(q) ||
      req.description.toLowerCase().includes(q) ||
      req.requesterName.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  // Filter Data Lokasi
  const filteredLocations = locations.filter((loc) =>
    loc.name.toLowerCase().includes(locSearch.toLowerCase())
  );

  // Filter Data Teknisi
  const filteredTechnicians = (currentTechList || []).filter(
    (t) =>
      t.name.toLowerCase().includes(techSearch.toLowerCase()) ||
      t.specialty.toLowerCase().includes(techSearch.toLowerCase()) ||
      (t.phone && t.phone.toLowerCase().includes(techSearch.toLowerCase())) ||
      (t.email && t.email.toLowerCase().includes(techSearch.toLowerCase()))
  );

  // Handler Modal Assign
  const handleOpenAssign = (req) => {
    setAssignModalReq(req);
    setSelectedTechId(req.assignedTechnician ? req.assignedTechnician.id : currentTechList[0]?.id ?? null);
  };

  const handleSaveAssign = async () => {
    if (!assignModalReq) return;
    const tech = currentTechList.find((t) => t.id === selectedTechId);
    if (!tech) return;
    if (tech.id === assignModalReq.assignedTechnician?.id) {
      setAssignModalReq(null);
      return;
    }
    const ok = await runBusy('assign', () => onAssignTechnician(assignModalReq.id, tech));
    if (ok) setAssignModalReq(null);
  };

  // Handler Modal Catatan
  const handleOpenNotes = (req) => {
    setNotesModalReq(req);
    setNoteContent(req.adminNotes || '');
  };

  const handleSaveNotes = async () => {
    if (!notesModalReq) return;
    const ok = await runBusy('notes', () => onAddAdminNotes(notesModalReq.id, noteContent.trim()));
    if (ok) setNotesModalReq(null);
  };

  // Handler Modal Tutup Tiket
  const handleOpenCloseModal = (req) => {
    setCloseModalReq(req);
    setCompletionNotes(req.completionNotes || 'Pekerjaan perbaikan telah selesai dan fasilitas telah berfungsi normal kembali.');
  };

  const handleConfirmClose = async () => {
    if (!closeModalReq) return;
    const ok = await runBusy('close', () => onCloseTicket(closeModalReq.id, completionNotes.trim()));
    if (ok) setCloseModalReq(null);
  };

  // Jalankan aksi data master dengan status "menyimpan"
  const saveMaster = async (action) => {
    setSavingMaster(true);
    try {
      return await action();
    } finally {
      setSavingMaster(false);
    }
  };

  // Notifikasi diklik: buka tab pengaduan, tampilkan tiketnya, lalu sorot
  useEffect(() => {
    if (!focusRequest) return undefined;
    const req = requests.find((r) => r.id === focusRequest.id);
    if (!req) return undefined;
    setActiveTab('pengaduan');
    setFilterStatus('ALL');
    setSearchQuery(req.ticketNo);
    setHighlightId(req.id);
    const scrollTimer = setTimeout(() => {
      document.getElementById(`ticket-${req.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    const clearTimer = setTimeout(() => setHighlightId(null), 2600);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearTimer);
    };
    // Hanya dijalankan saat notifikasi baru diklik, bukan setiap data berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  // === HANDLER KELOLA KATEGORI ===
  const categoryUsage = (cat) => requests.filter((r) => r.category === cat.id).length;

  const handleOpenAddCat = () => {
    setEditingCat(null);
    setCatForm({ name: '', desc: '' });
    setCatModalOpen(true);
  };

  const handleOpenEditCat = (cat) => {
    setEditingCat(cat);
    setCatForm({ name: cat.name, desc: cat.desc || '' });
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    const name = catForm.name.trim();
    const desc = catForm.desc.trim();
    if (!name) return;
    const duplicate = categories.some(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== editingCat?.id
    );
    if (duplicate) {
      showNotice('Nama kategori ini sudah ada dalam daftar.', 'error');
      return;
    }
    const ok = await saveMaster(() =>
      editingCat
        ? masterActions.updateCategory(editingCat.id, { name, desc })
        : masterActions.addCategory({ name, desc })
    );
    if (ok) {
      setCatModalOpen(false);
      setEditingCat(null);
    }
  };

  const handleConfirmDeleteCat = async () => {
    if (!catDeleteConfirm) return;
    const ok = await saveMaster(() => masterActions.deleteCategory(catDeleteConfirm));
    if (ok) setCatDeleteConfirm(null);
  };

  // === HANDLER KELOLA LOKASI ===
  const handleOpenAddLoc = () => {
    setEditingLoc(null);
    setLocInputName('');
    setLocModalOpen(true);
  };

  const handleOpenEditLoc = (loc) => {
    setEditingLoc(loc);
    setLocInputName(loc.name);
    setLocModalOpen(true);
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    const cleanName = locInputName.trim();
    if (!cleanName) return;

    const duplicate = locations.some(
      (l) => l.name.toLowerCase() === cleanName.toLowerCase() && l.id !== editingLoc?.id
    );
    if (duplicate) {
      showNotice('Nama lokasi ini sudah ada dalam daftar!', 'error');
      return;
    }

    const ok = await saveMaster(() =>
      editingLoc ? masterActions.updateLocation(editingLoc.id, cleanName) : masterActions.addLocation(cleanName)
    );
    if (ok) {
      setLocModalOpen(false);
      setLocInputName('');
      setEditingLoc(null);
    }
  };

  const handleConfirmDeleteLoc = async () => {
    if (!locDeleteConfirm) return;
    const ok = await saveMaster(() => masterActions.deleteLocation(locDeleteConfirm));
    if (ok) setLocDeleteConfirm(null);
  };

  // === HANDLER SPESIALISASI MASTER ===
  const handleSaveNewSpecialty = async (e) => {
    e.preventDefault();
    const clean = newSpecInput.trim();
    if (!clean) return;
    if (specialties.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      showNotice('Bidang spesialisasi ini sudah ada di dalam daftar!', 'error');
      return;
    }
    const ok = await saveMaster(() => masterActions.addSpecialty(clean));
    if (ok) setNewSpecInput('');
  };

  const handleDeleteSpecialty = async (specToDelete) => {
    if (currentTechList.some((t) => t.specialty === specToDelete)) {
      showNotice(`Spesialisasi "${specToDelete}" masih dipakai teknisi dan tidak dapat dihapus.`, 'error');
      return;
    }
    const row = specialtyRows.find((s) => s.name === specToDelete);
    if (row) await saveMaster(() => masterActions.deleteSpecialty(row));
  };

  // === HANDLER KELOLA TEKNISI ===
  const handleOpenAddTech = () => {
    setEditingTechId(null);
    setTechForm({
      name: '',
      specialty: specialties[0] || 'Teknisi Kelistrikan & Jaringan',
      phone: '',
      email: '',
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
      email: tech.email || '',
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

  const handleSaveTech = async (e) => {
    e.preventDefault();
    if (!techForm.name.trim()) return;

    // Ambil spesialisasi: dari ketik manual atau dari pilihan select
    const chosenSpecialty = isCustomSpecialty ? customSpecialtyInput.trim() : techForm.specialty.trim();
    if (!chosenSpecialty) {
      showNotice('Mohon pilih atau ketik bidang keahlian / spesialisasi teknisi!', 'error');
      return;
    }

    const data = {
      name: techForm.name.trim(),
      specialty: chosenSpecialty,
      phone: techForm.phone.trim(),
      email: techForm.email.trim(),
    };

    const ok = await saveMaster(() =>
      editingTechId ? masterActions.updateTechnician(editingTechId, data) : masterActions.addTechnician(data)
    );
    if (ok) {
      setTechModalOpen(false);
      setEditingTechId(null);
    }
  };

  const handleConfirmDeleteTech = async () => {
    if (!techDeleteConfirm) return;
    const ok = await saveMaster(() => masterActions.deleteTechnician(techDeleteConfirm));
    if (ok) setTechDeleteConfirm(null);
  };

  return (
    <div className="admin-layout">
      {/* ================= NAVIGASI ADMIN ================= */}
      <aside className="admin-sidebar" aria-label="Menu admin">
        <p className="admin-nav-group">Menu</p>
        <nav className="admin-sidebar-nav">
          {[
            { id: 'pengaduan', label: 'Pengaduan', Icon: ClipboardList, count: pendingCount, countLabel: 'menunggu', alert: pendingCount > 0 },
            { id: 'rekap', label: 'Rekap', Icon: BarChart3 },
            { id: 'kategori', label: 'Kategori', Icon: Tags, count: categories.length, countLabel: 'kategori' },
            { id: 'lokasi', label: 'Lokasi', Icon: Building2, count: locations.length, countLabel: 'ruangan' },
            { id: 'teknisi', label: 'Teknisi', Icon: Users, count: currentTechList.length, countLabel: 'orang' },
            { id: 'pengguna', label: 'Pengguna', Icon: UserCog },
            { id: 'pengaturan', label: 'Pengaturan', Icon: Settings },
          ].map(({ id, label, Icon, count, countLabel, alert }) => (
            <button
              key={id}
              type="button"
              className={`admin-nav-item ${activeTab === id ? 'active' : ''}`}
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="admin-nav-label">{label}</span>
              {count !== undefined && (
                <span className={`admin-nav-count ${alert ? 'alert' : ''}`} aria-label={`${count} ${countLabel}`}>
                  {count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      {/* ================= KONTEN UTAMA ================= */}
      <div className="admin-main-area">
        {adminNotice && (
          <div className={`admin-alert ${adminNotice.type}`} role={adminNotice.type === 'error' ? 'alert' : 'status'}>
            {adminNotice.type === 'error' ? <AlertCircle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            <span>{adminNotice.msg}</span>
          </div>
        )}

        {/* ================= TAB 1: PENGADUAN ================= */}
        {activeTab === 'pengaduan' && (
          <section className="admin-tab-pane" aria-labelledby="pengaduan-title">
            <div className="section-head">
              <div>
                <h2 id="pengaduan-title">Pengaduan</h2>
                <p>
                  {pendingCount > 0
                    ? `${pendingCount} pengaduan menunggu verifikasi.`
                    : 'Tidak ada pengaduan yang menunggu verifikasi.'}
                  {ratedRequests.length > 0 && ` Rata-rata kepuasan ${avgRating} dari ${ratedRequests.length} penilaian.`}
                </p>
              </div>
            </div>

            <div className="toolbar">
              <div className="search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="form-input"
                  aria-label="Cari pengaduan"
                  placeholder="Cari tiket, pelapor, kategori, lokasi"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="status-filter" role="group" aria-label="Saring menurut status">
                {STATUS_FILTERS.map((f) => {
                  const count = f.id === 'ALL' ? totalCount : requests.filter((r) => r.status === f.id).length;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`filter-chip ${filterStatus === f.id ? 'active' : ''}`}
                      aria-pressed={filterStatus === f.id}
                      onClick={() => setFilterStatus(f.id)}
                    >
                      {f.label}
                      <span className="filter-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredRequests.length === 0 ? (
              <div className="state-box">
                {totalCount === 0 ? (
                  <>
                    <h3>Belum ada pengaduan</h3>
                    <p>Pengaduan dari pegawai akan muncul di sini secara otomatis.</p>
                  </>
                ) : (
                  <>
                    <h3>Tidak ada pengaduan yang cocok</h3>
                    <p>Ubah kata kunci atau pilih status lain.</p>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setSearchQuery('');
                        setFilterStatus('ALL');
                      }}
                    >
                      Tampilkan semua
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="ticket-list">
                {filteredRequests.map((req) => {
                  const timelineOpen = openTimelineId === req.id;
                  return (
                    <article
                      key={req.id}
                      id={`ticket-${req.id}`}
                      className={`ticket ${req.status === 'PENDING' ? 'needs-action' : ''} ${highlightId === req.id ? 'ticket-focus' : ''}`}
                    >
                      <div className="ticket-top">
                        <span className="ticket-no">{req.ticketNo}</span>
                        <StatusBadge status={req.status} />
                      </div>

                      <div className="ticket-body">
                        <div className="ticket-text">
                          <h3 className="ticket-title">{req.categoryName}</h3>
                          <p className="ticket-location">
                            <MapPin size={14} aria-hidden="true" />
                            {req.location}
                          </p>
                          <p className="ticket-desc">{req.description}</p>
                        </div>
                        {req.photoUrl && (
                          <button
                            type="button"
                            className="ticket-photo"
                            onClick={() => onViewPhoto(req.photoUrl)}
                            aria-label={`Perbesar foto ${req.ticketNo}`}
                          >
                            <img src={req.photoUrl} alt="" width="96" height="96" loading="lazy" />
                          </button>
                        )}
                      </div>

                      <dl className="ticket-facts">
                        <div>
                          <dt>Pelapor</dt>
                          <dd>{req.requesterName}</dd>
                        </div>
                        <div>
                          <dt>Masuk</dt>
                          <dd>{formatDateTime(req.createdAt)}</dd>
                        </div>
                        <div>
                          <dt>Prioritas</dt>
                          <dd className={`urgency-text u-${req.urgency?.toLowerCase()}`}>{req.urgency}</dd>
                        </div>
                        <div>
                          <dt>Teknisi</dt>
                          <dd>
                            {req.assignedTechnician ? (
                              <>
                                {req.assignedTechnician.name}
                                <span className="muted block">{req.assignedTechnician.specialty}</span>
                              </>
                            ) : (
                              <span className="muted">Belum ditugaskan</span>
                            )}
                          </dd>
                        </div>
                      </dl>

                      {req.adminNotes && (
                        <p className="ticket-note note-info">
                          <strong>Catatan admin:</strong> {req.adminNotes}
                        </p>
                      )}
                      {req.completionNotes && (
                        <p className="ticket-note note-success">
                          <strong>Hasil pengerjaan:</strong> {req.completionNotes}
                        </p>
                      )}
                      {req.rating && (
                        <div className="rating-row compact">
                          <div>
                            <span className="rating-stars" aria-label={`${req.rating} dari 5 bintang`}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star key={s} size={15} aria-hidden="true" className={s <= req.rating ? 'on' : ''} />
                              ))}
                            </span>
                            <span className="rating-value">Penilaian pelapor</span>
                            {req.feedbackComment && <p className="rating-comment">“{req.feedbackComment}”</p>}
                          </div>
                        </div>
                      )}

                      <div className="timeline-toggle-wrap">
                        <button
                          type="button"
                          className="timeline-toggle"
                          aria-expanded={timelineOpen}
                          onClick={() => setOpenTimelineId(timelineOpen ? null : req.id)}
                        >
                          Riwayat tiket ({req.timeline.length})
                          <ChevronDown size={15} aria-hidden="true" className={timelineOpen ? 'rotated' : ''} />
                        </button>
                        {timelineOpen && <Timeline items={req.timeline} />}
                      </div>

                      {req.status !== 'CANCELLED' && (
                        <div className="ticket-actions">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleOpenNotes(req)}>
                            <Edit3 size={14} aria-hidden="true" /> {req.adminNotes ? 'Ubah catatan' : 'Tambah catatan'}
                          </button>

                          <div className="ticket-actions-main">
                            {req.status === 'PENDING' && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={busyId === req.id}
                                  onClick={() => runBusy(req.id, () => onRejectRequest(req.id))}
                                >
                                  Tolak
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busyId === req.id}
                                  onClick={() => runBusy(req.id, () => onAcceptRequest(req.id))}
                                >
                                  <Check size={15} aria-hidden="true" /> Terima dan tugaskan teknisi
                                </button>
                              </>
                            )}

                            {(req.status === 'ACCEPTED' || req.status === 'IN_PROGRESS') && (
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleOpenAssign(req)}>
                                <UserCheck size={15} aria-hidden="true" /> Ganti teknisi
                              </button>
                            )}

                            {req.status === 'ACCEPTED' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyId === req.id}
                                onClick={() => runBusy(req.id, () => onUpdateStatus(req.id, 'IN_PROGRESS'))}
                              >
                                <Wrench size={15} aria-hidden="true" /> Mulai dikerjakan
                              </button>
                            )}

                            {req.status === 'IN_PROGRESS' && (
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleOpenCloseModal(req)}>
                                <CheckCircle2 size={15} aria-hidden="true" /> Selesai, tutup tiket
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ================= PENGATURAN ================= */}
        {activeTab === 'pengaturan' && <SettingsView onNotice={showNotice} />}

        {/* ================= REKAP ================= */}
        {activeTab === 'rekap' && <ReportView requests={requests} categories={categories} technicians={technicians} />}

        {/* ================= KATEGORI ================= */}
        {activeTab === 'kategori' && (
          <section className="admin-tab-pane" aria-labelledby="kategori-title">
            <div className="section-head">
              <div>
                <h2 id="kategori-title">Kategori</h2>
                <p>Jenis kerusakan yang bisa dipilih pegawai saat membuat pengaduan.</p>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleOpenAddCat}>
                <Plus size={16} aria-hidden="true" /> Tambah kategori
              </button>
            </div>

            <div className="panel table-panel">
              <table className="master-table">
                <thead>
                  <tr>
                    <th scope="col">Nama kategori</th>
                    <th scope="col">Contoh kerusakan</th>
                    <th scope="col">Jumlah pengaduan</th>
                    <th scope="col" className="col-actions">
                      <span className="visually-hidden">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {categories.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="table-empty">
                        Belum ada kategori. Tambahkan kategori pertama agar pegawai bisa membuat pengaduan.
                      </td>
                    </tr>
                  ) : (
                    categories.map((cat) => {
                      const usage = categoryUsage(cat);
                      return (
                        <tr key={cat.id}>
                          <td className="cell-strong">{cat.name}</td>
                          <td className="cell-wrap">{cat.desc || '-'}</td>
                          <td>{usage}</td>
                          <td className="col-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Ubah ${cat.name}`}
                              onClick={() => handleOpenEditCat(cat)}
                            >
                              <Edit3 size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Hapus ${cat.name}`}
                              onClick={() => setCatDeleteConfirm({ ...cat, usage })}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ================= TAB 2: LOKASI ================= */}
        {activeTab === 'lokasi' && (
          <section className="admin-tab-pane" aria-labelledby="lokasi-title">
            <div className="section-head">
              <div>
                <h2 id="lokasi-title">Lokasi</h2>
                <p>Ruangan yang bisa dipilih pegawai saat membuat pengaduan.</p>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleOpenAddLoc}>
                <Plus size={16} aria-hidden="true" /> Tambah lokasi
              </button>
            </div>

            <div className="toolbar">
              <div className="search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="form-input"
                  aria-label="Cari lokasi"
                  placeholder="Cari nama ruangan atau lantai"
                  value={locSearch}
                  onChange={(e) => setLocSearch(e.target.value)}
                />
              </div>
              <span className="toolbar-meta">
                {filteredLocations.length} dari {locations.length} lokasi
              </span>
            </div>

            <div className="panel table-panel">
              <table className="master-table">
                <thead>
                  <tr>
                    <th scope="col">Nama ruangan</th>
                    <th scope="col">Jumlah pengaduan</th>
                    <th scope="col" className="col-actions">
                      <span className="visually-hidden">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLocations.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="table-empty">
                        {locations.length === 0
                          ? 'Belum ada lokasi. Tambahkan ruangan pertama agar pegawai bisa membuat pengaduan.'
                          : `Tidak ada lokasi yang cocok dengan "${locSearch}".`}
                      </td>
                    </tr>
                  ) : (
                    filteredLocations.map((loc) => {
                      const usage = requests.filter((r) => r.location === loc.name).length;
                      return (
                        <tr key={loc.id}>
                          <td className="cell-strong">{loc.name}</td>
                          <td>{usage}</td>
                          <td className="col-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Ubah ${loc.name}`}
                              onClick={() => handleOpenEditLoc(loc)}
                            >
                              <Edit3 size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Hapus ${loc.name}`}
                              onClick={() => setLocDeleteConfirm(loc)}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ================= TAB 4: PENGGUNA ================= */}
        {activeTab === 'pengguna' && (
          <UserManagement currentUserId={currentUserId} onNotice={showNotice} onSelfUpdated={onSelfUpdated} />
        )}

        {/* ================= TAB 3: TEKNISI ================= */}
        {activeTab === 'teknisi' && (
          <section className="admin-tab-pane" aria-labelledby="teknisi-title">
            <div className="section-head">
              <div>
                <h2 id="teknisi-title">Teknisi</h2>
                <p>Petugas yang bisa ditugaskan ke pengaduan, beserta beban tiket aktifnya.</p>
              </div>
              <div className="section-head-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setSpecModalOpen(true)}>
                  Kelola spesialisasi
                </button>
                <button type="button" className="btn btn-primary" onClick={handleOpenAddTech}>
                  <Plus size={16} aria-hidden="true" /> Tambah teknisi
                </button>
              </div>
            </div>

            <div className="toolbar">
              <div className="search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="form-input"
                  aria-label="Cari teknisi"
                  placeholder="Cari nama, spesialisasi, atau nomor"
                  value={techSearch}
                  onChange={(e) => setTechSearch(e.target.value)}
                />
              </div>
              <span className="toolbar-meta">
                {filteredTechnicians.length} dari {currentTechList.length} teknisi
              </span>
            </div>

            <div className="panel table-panel">
              <table className="master-table">
                <thead>
                  <tr>
                    <th scope="col">Nama</th>
                    <th scope="col">Spesialisasi</th>
                    <th scope="col">Kontak</th>
                    <th scope="col">Tiket aktif</th>
                    <th scope="col" className="col-actions">
                      <span className="visually-hidden">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTechnicians.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        {currentTechList.length === 0
                          ? 'Belum ada teknisi. Tambahkan teknisi agar pengaduan bisa ditugaskan.'
                          : `Tidak ada teknisi yang cocok dengan "${techSearch}".`}
                      </td>
                    </tr>
                  ) : (
                    filteredTechnicians.map((tech) => {
                      const activeAssigned = requests.filter(
                        (r) =>
                          r.assignedTechnician?.id === tech.id &&
                          (r.status === 'ACCEPTED' || r.status === 'IN_PROGRESS')
                      ).length;
                      return (
                        <tr key={tech.id}>
                          <td>
                            <span className="cell-strong">{tech.name}</span>
                            <span className="muted block">TEK-{String(tech.id).padStart(3, '0')}</span>
                          </td>
                          <td>{tech.specialty}</td>
                          <td>
                            {tech.phone ? (
                              <a href={`tel:${tech.phone}`} className="table-link">
                                {tech.phone}
                              </a>
                            ) : (
                              <span className="muted">Belum diisi</span>
                            )}
                            {tech.email ? (
                              <span className="cell-sub">{tech.email}</span>
                            ) : (
                              <span className="cell-sub muted">Email belum diisi</span>
                            )}
                          </td>
                          <td>
                            <span className={`load-pill ${activeAssigned > 0 ? 'busy' : ''}`}>{activeAssigned}</span>
                          </td>
                          <td className="col-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Ubah ${tech.name}`}
                              onClick={() => handleOpenEditTech(tech)}
                            >
                              <Edit3 size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Hapus ${tech.name}`}
                              onClick={() => setTechDeleteConfirm(tech)}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* ================= DIALOG KATEGORI ================= */}
      {catModalOpen && (
        <Dialog title={editingCat ? 'Ubah kategori' : 'Tambah kategori'} onClose={() => setCatModalOpen(false)}>
          <form onSubmit={handleSaveCategory}>
            <div className="form-group">
              <label className="form-label" htmlFor="cat-name">
                Nama kategori <span className="required">*</span>
              </label>
              <input
                id="cat-name"
                type="text"
                className="form-input"
                maxLength={60}
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                required
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cat-desc">
                Contoh kerusakan
              </label>
              <input
                id="cat-desc"
                type="text"
                className="form-input"
                aria-describedby="cat-desc-hint"
                maxLength={120}
                value={catForm.desc}
                onChange={(e) => setCatForm({ ...catForm, desc: e.target.value })}
              />
              <p className="field-hint" id="cat-desc-hint">
                Tampil di bawah nama kategori pada form pengaduan, misalnya: Lift macet, pintu lift tidak menutup.
              </p>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setCatModalOpen(false)}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingMaster}>
                {savingMaster ? 'Menyimpan...' : editingCat ? 'Simpan perubahan' : 'Tambah kategori'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {catDeleteConfirm && (
        <Dialog
          size="sm"
          title={catDeleteConfirm.usage > 0 ? 'Kategori masih dipakai' : 'Hapus kategori?'}
          onClose={() => setCatDeleteConfirm(null)}
        >
          {catDeleteConfirm.usage > 0 ? (
            <>
              <p className="dialog-text">
                <strong>{catDeleteConfirm.name}</strong> dipakai oleh {catDeleteConfirm.usage} pengaduan, jadi tidak bisa
                dihapus agar rekap tetap utuh. Ubah namanya jika kategori ini perlu diganti.
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-primary" onClick={() => setCatDeleteConfirm(null)} autoFocus>
                  Mengerti
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="dialog-text">
                <strong>{catDeleteConfirm.name}</strong> tidak akan muncul lagi di form pengaduan.
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setCatDeleteConfirm(null)} autoFocus>
                  Batal
                </button>
                <button type="button" className="btn btn-danger-solid" onClick={handleConfirmDeleteCat} disabled={savingMaster}>
                  {savingMaster ? 'Menghapus...' : 'Hapus kategori'}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}

      {/* ================= DIALOG LOKASI ================= */}
      {locModalOpen && (
        <Dialog title={editingLoc ? 'Ubah lokasi' : 'Tambah lokasi'} onClose={() => setLocModalOpen(false)}>
          <form onSubmit={handleSaveLocation}>
            <div className="form-group">
              <label className="form-label" htmlFor="lokasi-name-input">
                Nama ruangan <span className="required">*</span>
              </label>
              <input
                id="lokasi-name-input"
                type="text"
                className="form-input"
                aria-describedby="lokasi-hint"
                value={locInputName}
                onChange={(e) => setLocInputName(e.target.value)}
                required
                autoFocus
              />
              <p className="field-hint" id="lokasi-hint">
                Sertakan lantai agar teknisi mudah menemukan ruangan, misalnya Ruang Rapat Utama (Lt. 2).
              </p>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setLocModalOpen(false)}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingMaster}>
                {savingMaster ? 'Menyimpan...' : editingLoc ? 'Simpan perubahan' : 'Tambah lokasi'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {locDeleteConfirm && (
        <Dialog size="sm" title="Hapus lokasi?" onClose={() => setLocDeleteConfirm(null)}>
          <p className="dialog-text">
            <strong>{locDeleteConfirm.name}</strong> tidak bisa dipilih lagi di form pengaduan. Pengaduan lama di ruangan
            ini tetap tersimpan.
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setLocDeleteConfirm(null)} autoFocus>
              Batal
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={handleConfirmDeleteLoc} disabled={savingMaster}>
              {savingMaster ? 'Menghapus...' : 'Hapus lokasi'}
            </button>
          </div>
        </Dialog>
      )}

      {/* ================= DIALOG TEKNISI ================= */}
      {techModalOpen && (
        <Dialog title={editingTechId ? 'Ubah data teknisi' : 'Tambah teknisi'} onClose={() => setTechModalOpen(false)}>
          <form onSubmit={handleSaveTech}>
            <div className="form-group">
              <label className="form-label" htmlFor="tech-name">
                Nama lengkap <span className="required">*</span>
              </label>
              <input
                id="tech-name"
                type="text"
                className="form-input"
                value={techForm.name}
                onChange={(e) => setTechForm({ ...techForm, name: e.target.value })}
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <div className="label-row">
                <label className="form-label" htmlFor={isCustomSpecialty ? 'tech-specialty-new' : 'tech-specialty'}>
                  Spesialisasi <span className="required">*</span>
                </label>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setIsCustomSpecialty(!isCustomSpecialty);
                    if (!isCustomSpecialty) setCustomSpecialtyInput('');
                  }}
                >
                  {isCustomSpecialty ? 'Pilih dari daftar' : 'Ketik spesialisasi baru'}
                </button>
              </div>

              {!isCustomSpecialty ? (
                <select
                  id="tech-specialty"
                  className="form-select"
                  value={techForm.specialty}
                  onChange={(e) => setTechForm({ ...techForm, specialty: e.target.value })}
                >
                  {specialties.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    id="tech-specialty-new"
                    type="text"
                    className="form-input"
                    aria-describedby="spec-hint"
                    value={customSpecialtyInput}
                    onChange={(e) => setCustomSpecialtyInput(e.target.value)}
                    required
                    autoFocus
                  />
                  <p className="field-hint" id="spec-hint">
                    Spesialisasi baru otomatis ditambahkan ke daftar pilihan.
                  </p>
                </>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="tech-phone">
                Nomor telepon <span className="required">*</span>
              </label>
              <input
                id="tech-phone"
                type="tel"
                className="form-input"
                autoComplete="off"
                placeholder="08xx"
                value={techForm.phone}
                onChange={(e) => setTechForm({ ...techForm, phone: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="tech-email">
                Email
              </label>
              <input
                id="tech-email"
                type="email"
                className="form-input"
                autoComplete="off"
                aria-describedby="tech-contact-hint"
                value={techForm.email}
                onChange={(e) => setTechForm({ ...techForm, email: e.target.value })}
              />
              <p className="field-hint" id="tech-contact-hint">
                Email dipakai untuk mengirim pemberitahuan saat teknisi ditugaskan. Tanpa email, teknisi tidak menerima pemberitahuan.
              </p>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setTechModalOpen(false)}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingMaster}>
                {savingMaster ? 'Menyimpan...' : editingTechId ? 'Simpan perubahan' : 'Tambah teknisi'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* ================= DIALOG SPESIALISASI ================= */}
      {specModalOpen && (
        <Dialog
          title="Spesialisasi teknisi"
          subtitle="Daftar ini muncul sebagai pilihan saat menambah teknisi."
          onClose={() => setSpecModalOpen(false)}
        >
          <form onSubmit={handleSaveNewSpecialty} className="form-group">
            <label className="form-label" htmlFor="new-spec-input">
              Tambah spesialisasi
            </label>
            <div className="inline-field">
              <input
                id="new-spec-input"
                type="text"
                className="form-input"
                value={newSpecInput}
                onChange={(e) => setNewSpecInput(e.target.value)}
                required
                autoFocus
              />
              <button type="submit" className="btn btn-primary" disabled={savingMaster}>
                Tambah
              </button>
            </div>
          </form>

          <p className="form-label">Terdaftar ({specialties.length})</p>
          {specialties.length === 0 ? (
            <p className="field-hint">Belum ada spesialisasi. Tambahkan yang pertama di atas.</p>
          ) : (
            <ul className="spec-list">
              {specialties.map((spec) => {
                const countUsing = currentTechList.filter((t) => t.specialty === spec).length;
                return (
                  <li key={spec}>
                    <span className="cell-strong">{spec}</span>
                    <span className="muted">{countUsing} teknisi</span>
                    {countUsing === 0 ? (
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label={`Hapus spesialisasi ${spec}`}
                        onClick={() => handleDeleteSpecialty(spec)}
                        disabled={savingMaster}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="spec-locked" title="Masih dipakai teknisi, tidak bisa dihapus">
                        Dipakai
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setSpecModalOpen(false)}>
              Selesai
            </button>
          </div>
        </Dialog>
      )}

      {techDeleteConfirm && (
        <Dialog size="sm" title="Hapus teknisi?" onClose={() => setTechDeleteConfirm(null)}>
          <p className="dialog-text">
            <strong>{techDeleteConfirm.name}</strong> ({techDeleteConfirm.specialty}) akan dihapus. Tiket yang sedang
            ditanganinya berubah menjadi belum ditugaskan.
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setTechDeleteConfirm(null)} autoFocus>
              Batal
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={handleConfirmDeleteTech} disabled={savingMaster}>
              {savingMaster ? 'Menghapus...' : 'Hapus teknisi'}
            </button>
          </div>
        </Dialog>
      )}

      {/* ================= DIALOG TIKET ================= */}
      {assignModalReq && (
        <Dialog
          title="Ganti teknisi"
          subtitle={`${assignModalReq.ticketNo} · ${assignModalReq.categoryName} · ${assignModalReq.location}`}
          onClose={() => setAssignModalReq(null)}
        >
          {currentTechList.length === 0 ? (
            <p className="field-hint">Belum ada teknisi. Tambahkan dulu di menu Teknisi.</p>
          ) : (
            <fieldset>
              <legend className="form-label">Pilih teknisi</legend>
              <div className="choice-list">
                {currentTechList.map((tech) => {
                  const load = requests.filter(
                    (r) => r.assignedTechnician?.id === tech.id && (r.status === 'ACCEPTED' || r.status === 'IN_PROGRESS')
                  ).length;
                  const isCurrent = assignModalReq.assignedTechnician?.id === tech.id;
                  return (
                    <label key={tech.id} className={`choice ${selectedTechId === tech.id ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="technician"
                        value={tech.id}
                        checked={selectedTechId === tech.id}
                        onChange={() => setSelectedTechId(tech.id)}
                      />
                      <span className="choice-text">
                        <span className="cell-strong">
                          {tech.name}
                          {isCurrent && <span className="choice-tag">Saat ini</span>}
                        </span>
                        <span className="muted">{tech.specialty}</span>
                      </span>
                      <span className="choice-meta">{load} tiket aktif</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setAssignModalReq(null)}>
              Batal
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveAssign}
              disabled={busyId === 'assign' || !selectedTechId}
            >
              {busyId === 'assign' ? 'Menyimpan...' : 'Simpan penugasan'}
            </button>
          </div>
        </Dialog>
      )}

      {notesModalReq && (
        <Dialog
          title={notesModalReq.adminNotes ? 'Ubah catatan' : 'Tambah catatan'}
          subtitle={`${notesModalReq.ticketNo} · ${notesModalReq.categoryName}`}
          onClose={() => setNotesModalReq(null)}
        >
          <div className="form-group">
            <label className="form-label" htmlFor="catatan-admin">
              Catatan
            </label>
            <textarea
              id="catatan-admin"
              className="form-textarea"
              rows={4}
              aria-describedby="catatan-hint"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              autoFocus
            />
            <p className="field-hint" id="catatan-hint">
              Pelapor bisa membaca catatan ini di kartu tiketnya.
            </p>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setNotesModalReq(null)}>
              Batal
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSaveNotes} disabled={busyId === 'notes'}>
              {busyId === 'notes' ? 'Menyimpan...' : 'Simpan catatan'}
            </button>
          </div>
        </Dialog>
      )}

      {closeModalReq && (
        <Dialog
          title="Tutup tiket"
          subtitle={`${closeModalReq.ticketNo} · ${closeModalReq.categoryName} · ${closeModalReq.location}`}
          onClose={() => setCloseModalReq(null)}
        >
          <p className="dialog-text">
            Tutup tiket hanya jika fasilitas sudah berfungsi normal. Pelapor akan diminta memberi penilaian.
          </p>
          <div className="form-group">
            <label className="form-label" htmlFor="laporan-hasil">
              Hasil pengerjaan
            </label>
            <textarea
              id="laporan-hasil"
              className="form-textarea"
              rows={3}
              aria-describedby="hasil-hint"
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
            />
            <p className="field-hint" id="hasil-hint">
              Tampil di riwayat pelapor sebagai hasil pengerjaan.
            </p>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setCloseModalReq(null)}>
              Batal
            </button>
            <button type="button" className="btn btn-primary" onClick={handleConfirmClose} disabled={busyId === 'close'}>
              {busyId === 'close' ? 'Menyimpan...' : 'Tutup tiket'}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
