import React, { useState, useCallback, useEffect } from 'react';
import { FACILITY_CATEGORIES, URGENCY_LEVELS, STATUS_LIST, formatDate } from '../data/initialData';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import useEscapeKey from '../hooks/useEscapeKey';
import { Plus, MapPin, AlertTriangle, Upload, CheckCircle, Star, X, Camera, ChevronDown, Trash2 } from 'lucide-react';

const MAX_PHOTO_MB = 5;

// Tahapan tiket yang dilihat pegawai, sesuai urutan status di database
const PROGRESS_STEPS = ['Diajukan', 'Diterima', 'Dikerjakan', 'Selesai'];

const RATING_LABELS = { 1: 'Tidak puas', 2: 'Kurang puas', 3: 'Cukup puas', 4: 'Puas', 5: 'Sangat puas' };

export default function EmployeeView({
  requests,
  categories = FACILITY_CATEGORIES,
  locations = [],
  onCreateRequest,
  onCancelRequest,
  onSubmitFeedback,
  onViewPhoto,
  focusRequest,
}) {
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'create' | 'history'
  // Tiket yang disorot setelah notifikasi diklik
  const [highlightId, setHighlightId] = useState(null);

  // State form pembuatan pengaduan
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('Sedang');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [formError, setFormError] = useState('');

  // Kartu yang sedang menampilkan riwayat progres
  const [openTimelineId, setOpenTimelineId] = useState(null);

  // State dialog penilaian
  const [ratingModalReq, setRatingModalReq] = useState(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);

  const closeRating = useCallback(() => setRatingModalReq(null), []);
  useEscapeKey(Boolean(ratingModalReq), closeRating);

  // Lokasi terpilih; jika belum dipilih / sudah dihapus admin, pakai lokasi pertama
  // Kategori terpilih; jika belum dipilih / sudah dihapus admin, pakai kategori pertama
  const selectedCategory = categories.some((c) => c.id === category) ? category : categories[0]?.id || '';

  const selectedLocation = locations.includes(location) ? location : locations[0] || '';

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('File harus berupa gambar (JPG, PNG, atau WEBP).');
      return;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setFormError(`Ukuran foto maksimal ${MAX_PHOTO_MB} MB.`);
      return;
    }
    setFormError('');
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const resetForm = () => {
    setDescription('');
    setUrgency('Sedang');
    handleRemovePhoto();
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setFormError('Tulis dulu kendala yang terjadi.');
      return;
    }
    if (!selectedCategory) {
      setFormError('Belum ada data kategori. Hubungi admin sarpras.');
      return;
    }
    if (!selectedLocation) {
      setFormError('Belum ada data lokasi. Hubungi admin sarpras.');
      return;
    }

    setSubmitting(true);
    const ok = await onCreateRequest({
      category: selectedCategory,
      location: selectedLocation,
      description: description.trim(),
      urgency,
      photoFile,
    });
    setSubmitting(false);

    if (ok) {
      setSubmitSuccess(true);
      setTimeout(() => {
        setSubmitSuccess(false);
        resetForm();
        setActiveTab('list');
      }, 1400);
    }
  };

  const handleOpenFeedback = (req) => {
    setRatingModalReq(req);
    setSelectedStars(req.rating || 5);
    setFeedbackText(req.feedbackComment || '');
  };

  const handleSendFeedback = async () => {
    if (!ratingModalReq) return;
    setSendingFeedback(true);
    const ok = await onSubmitFeedback(ratingModalReq.id, selectedStars, feedbackText.trim());
    setSendingFeedback(false);
    if (ok) setRatingModalReq(null);
  };

  const activeRequests = requests.filter(
    (r) => r.status === 'PENDING' || r.status === 'ACCEPTED' || r.status === 'IN_PROGRESS'
  );
  const historyRequests = requests.filter(
    (r) => r.status === 'COMPLETED' || r.status === 'CANCELLED' || r.status === 'REJECTED'
  );

  // Notifikasi diklik: buka tab tempat tiket berada, lalu gulir dan sorot kartunya
  useEffect(() => {
    if (!focusRequest) return undefined;
    const req = requests.find((r) => r.id === focusRequest.id);
    if (!req) return undefined;
    const isActive = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(req.status);
    setActiveTab(isActive ? 'list' : 'history');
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

  // ---------- Bagian kartu tiket ----------
  const renderProgress = (req) => {
    const current = STATUS_LIST[req.status]?.step || 1;
    return (
      <ol className="progress-steps" aria-label="Tahap pengaduan">
        {PROGRESS_STEPS.map((label, idx) => {
          const step = idx + 1;
          const state = step < current ? 'done' : step === current ? 'current' : 'todo';
          return (
            <li key={label} className={`progress-step ${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              {label}
            </li>
          );
        })}
      </ol>
    );
  };

  const renderTimelineToggle = (req) => {
    const open = openTimelineId === req.id;
    return (
      <div className="timeline-toggle-wrap">
        <button
          type="button"
          className="timeline-toggle"
          aria-expanded={open}
          onClick={() => setOpenTimelineId(open ? null : req.id)}
        >
          Riwayat tiket ({req.timeline.length})
          <ChevronDown size={15} aria-hidden="true" className={open ? 'rotated' : ''} />
        </button>
        {open && <Timeline items={req.timeline} />}
      </div>
    );
  };

  const renderTicket = (req, extra, footer) => (
    <article key={req.id} id={`ticket-${req.id}`} className={`ticket ${highlightId === req.id ? 'ticket-focus' : ''}`}>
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
          <dt>Diajukan</dt>
          <dd>{formatDate(req.createdAt)}</dd>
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
                {req.assignedTechnician.phone && (
                  <a className="ticket-phone" href={`tel:${req.assignedTechnician.phone}`}>
                    {req.assignedTechnician.phone}
                  </a>
                )}
              </>
            ) : (
              <span className="muted">Belum ditugaskan</span>
            )}
          </dd>
        </div>
      </dl>

      {extra}
      {renderTimelineToggle(req)}
      {footer}
    </article>
  );

  const tabs = [
    { id: 'list', label: 'Pengaduan aktif', count: activeRequests.length },
    { id: 'create', label: 'Buat pengaduan' },
    { id: 'history', label: 'Riwayat', count: historyRequests.length },
  ];

  return (
    <div className="employee-view">
      <nav className="tabs-nav" aria-label="Menu pegawai">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.id === 'create' && <Plus size={16} aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && <span className="tab-badge">{tab.count}</span>}
          </button>
        ))}
      </nav>

      {/* ---------- BUAT PENGADUAN ---------- */}
      {activeTab === 'create' && (
        <section className="panel form-panel" aria-labelledby="form-title">
          <div className="panel-head">
            <h2 id="form-title">Laporkan kerusakan</h2>
            <p>Admin sarpras akan memverifikasi laporan lalu menugaskan teknisi.</p>
          </div>

          {submitSuccess ? (
            <div className="state-box success" role="status">
              <CheckCircle size={40} aria-hidden="true" />
              <h3>Pengaduan terkirim</h3>
              <p>Tiket Anda sudah masuk antrean admin sarpras. Statusnya bisa dipantau di tab Pengaduan aktif.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <fieldset className="form-group">
                <legend className="form-label">
                  Kategori <span className="required">*</span>
                </legend>
                <div className="category-grid">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`category-card ${selectedCategory === cat.id ? 'selected' : ''}`}
                      aria-pressed={selectedCategory === cat.id}
                      onClick={() => setCategory(cat.id)}
                    >
                      <span className="cat-title">{cat.name}</span>
                      <span className="cat-desc">{cat.desc}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="form-group">
                <label className="form-label" htmlFor="lokasi-ruang">
                  Lokasi / ruangan <span className="required">*</span>
                </label>
                <select
                  id="lokasi-ruang"
                  className="form-select"
                  value={selectedLocation}
                  onChange={(e) => setLocation(e.target.value)}
                >
                  {locations.length === 0 && <option value="">Belum ada data lokasi</option>}
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="deskripsi-masalah">
                  Kendala yang terjadi <span className="required">*</span>
                </label>
                <textarea
                  id="deskripsi-masalah"
                  className="form-textarea"
                  rows={4}
                  placeholder="Contoh: AC tidak dingin, hanya keluar angin, dan ada tetesan air di lantai."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <fieldset className="form-group">
                <legend className="form-label">Prioritas</legend>
                <div className="urgency-group">
                  {URGENCY_LEVELS.map((lvl) => (
                    <button
                      type="button"
                      key={lvl}
                      className={`urgency-btn u-${lvl.toLowerCase()} ${urgency === lvl ? 'selected' : ''}`}
                      aria-pressed={urgency === lvl}
                      onClick={() => setUrgency(lvl)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="form-group">
                <span className="form-label" id="foto-label">
                  Foto kondisi <span className="form-optional">(opsional, maks. {MAX_PHOTO_MB} MB)</span>
                </span>
                {photoPreview ? (
                  <div className="photo-preview-box">
                    <img src={photoPreview} alt="Pratinjau foto yang akan dikirim" width="96" height="96" />
                    <div>
                      <div className="photo-preview-name">{photoFile?.name}</div>
                      <div className="photo-preview-size">{(photoFile?.size / 1024 / 1024).toFixed(2)} MB</div>
                      <div className="photo-preview-actions">
                        <label className="btn btn-secondary btn-sm">
                          <Upload size={14} aria-hidden="true" /> Ganti foto
                          <input type="file" accept="image/*" onChange={handleFileUpload} className="visually-hidden" />
                        </label>
                        <button type="button" className="btn btn-danger btn-sm" onClick={handleRemovePhoto}>
                          <Trash2 size={14} aria-hidden="true" /> Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label className="photo-dropzone">
                    <Camera size={26} aria-hidden="true" />
                    <span className="photo-dropzone-title">Pilih foto atau ambil dari kamera</span>
                    <span className="photo-dropzone-hint">JPG, PNG, atau WEBP</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileUpload}
                      className="visually-hidden"
                      aria-labelledby="foto-label"
                    />
                  </label>
                )}
              </div>

              {formError && (
                <div className="auth-alert" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('list')}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting && <span className="spinner-sm" aria-hidden="true" />}
                  {submitting ? (photoFile ? 'Mengunggah foto...' : 'Mengirim...') : 'Kirim pengaduan'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* ---------- PENGADUAN AKTIF ---------- */}
      {activeTab === 'list' && (
        <section aria-labelledby="aktif-title">
          <div className="section-head">
            <div>
              <h2 id="aktif-title">Pengaduan aktif</h2>
              <p>Tiket yang masih menunggu verifikasi atau sedang dikerjakan.</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setActiveTab('create')}>
              <Plus size={16} aria-hidden="true" /> Buat pengaduan
            </button>
          </div>

          {activeRequests.length === 0 ? (
            <div className="state-box">
              <h3>Tidak ada pengaduan aktif</h3>
              <p>Ada fasilitas yang rusak? Buat pengaduan baru, lalu pantau progresnya di sini.</p>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('create')}>
                Buat pengaduan
              </button>
            </div>
          ) : (
            <div className="ticket-list">
              {activeRequests.map((req) =>
                renderTicket(
                  req,
                  <>
                    {renderProgress(req)}
                    {req.adminNotes && (
                      <p className="ticket-note note-info">
                        <strong>Catatan admin:</strong> {req.adminNotes}
                      </p>
                    )}
                  </>,
                  req.status === 'PENDING' && (
                      <div className="ticket-actions">
                        <span className="muted">Bisa dibatalkan selama belum diverifikasi.</span>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => onCancelRequest(req.id)}>
                          Batalkan pengaduan
                        </button>
                      </div>
                  )
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* ---------- RIWAYAT ---------- */}
      {activeTab === 'history' && (
        <section aria-labelledby="riwayat-title">
          <div className="section-head">
            <div>
              <h2 id="riwayat-title">Riwayat</h2>
              <p>Tiket yang sudah selesai, ditolak, atau dibatalkan.</p>
            </div>
          </div>

          {historyRequests.length === 0 ? (
            <div className="state-box">
              <h3>Belum ada riwayat</h3>
              <p>Tiket yang sudah selesai dikerjakan akan tersimpan di sini, lengkap dengan penilaian Anda.</p>
            </div>
          ) : (
            <div className="ticket-list">
              {historyRequests.map((req) =>
                renderTicket(
                  req,
                  <>
                    {req.status === 'REJECTED' && req.adminNotes && (
                      <p className="ticket-note note-danger">{req.adminNotes}</p>
                    )}
                    {req.completionNotes && (
                      <p className="ticket-note note-success">
                        <strong>Hasil pengerjaan:</strong> {req.completionNotes}
                      </p>
                    )}
                    {req.status === 'COMPLETED' && (
                      <div className="rating-row">
                        {req.rating ? (
                          <div>
                            <span className="rating-stars" aria-label={`${req.rating} dari 5 bintang`}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star key={s} size={16} aria-hidden="true" className={s <= req.rating ? 'on' : ''} />
                              ))}
                            </span>
                            <span className="rating-value">{RATING_LABELS[req.rating]}</span>
                            {req.feedbackComment && <p className="rating-comment">“{req.feedbackComment}”</p>}
                          </div>
                        ) : (
                          <span className="muted">Anda belum menilai perbaikan ini.</span>
                        )}
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleOpenFeedback(req)}>
                          {req.rating ? 'Ubah penilaian' : 'Beri penilaian'}
                        </button>
                      </div>
                    )}
                  </>
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* ---------- DIALOG PENILAIAN ---------- */}
      {ratingModalReq && (
        <div className="modal-overlay" onClick={closeRating}>
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rating-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h3 id="rating-title">Nilai hasil perbaikan</h3>
                <p>
                  {ratingModalReq.ticketNo} · {ratingModalReq.categoryName} · {ratingModalReq.location}
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={closeRating} aria-label="Tutup">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              <fieldset className="rating-picker">
                <legend>Seberapa puas Anda dengan hasil kerja teknisi?</legend>
                <div className="rating-picker-stars">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${star <= selectedStars ? 'on' : ''}`}
                      aria-label={`${star} bintang, ${RATING_LABELS[star].toLowerCase()}`}
                      aria-pressed={star === selectedStars}
                      onClick={() => setSelectedStars(star)}
                    >
                      <Star size={30} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <p className="rating-picker-label" aria-live="polite">{RATING_LABELS[selectedStars]}</p>
              </fieldset>

              <div className="form-group">
                <label className="form-label" htmlFor="feedback-comment">
                  Komentar <span className="form-optional">(opsional)</span>
                </label>
                <textarea
                  id="feedback-comment"
                  className="form-textarea"
                  rows={3}
                  placeholder="Misalnya soal kecepatan atau hasil perbaikan."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={closeRating}>
                  Batal
                </button>
                <button type="button" className="btn btn-primary" onClick={handleSendFeedback} disabled={sendingFeedback}>
                  {sendingFeedback ? 'Menyimpan...' : 'Simpan penilaian'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
