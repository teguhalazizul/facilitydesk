import React, { useState } from 'react';
import {
  FACILITY_CATEGORIES,
  LOCATIONS
} from '../data/initialData';
import StatusBadge from '../components/StatusBadge';
import {
  PlusCircle,
  ListFilter,
  MapPin,
  Clock,
  AlertTriangle,
  Upload,
  CheckCircle,
  Star,
  X,
  Image as ImageIcon,
  UserCheck,
  Send,
  MessageSquare
} from 'lucide-react';

export default function EmployeeView({
  requests,
  onCreateRequest,
  onCancelRequest,
  onSubmitFeedback,
  onViewPhoto,
  locations = LOCATIONS,
}) {
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'create' | 'history'

  // State Form Pembuatan Request
  const [category, setCategory] = useState(FACILITY_CATEGORIES[0].id);
  const [location, setLocation] = useState(locations[0] || 'Ruang Aula 01 (Lt. 1)');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('Sedang');
  const [photoPreview, setPhotoPreview] = useState('https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // State Modal Feedback & Rating
  const [ratingModalReq, setRatingModalReq] = useState(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');

  // Sample Foto Cepat untuk Pengujian
  const samplePhotos = [
    { label: 'AC Rusak/Bocor', url: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80' },
    { label: 'Lampu/Kelistrikan', url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&auto=format&fit=crop&q=80' },
    { label: 'Sanitasi/Plumbing', url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=600&auto=format&fit=crop&q=80' },
    { label: 'Proyektor/Layar', url: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop&q=80' },
  ];

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!description.trim()) {
      alert('Mohon isi deskripsi kendala masalah!');
      return;
    }

    const catObj = FACILITY_CATEGORIES.find((c) => c.id === category);

    onCreateRequest({
      category,
      categoryName: catObj ? catObj.name : category,
      location,
      description,
      urgency,
      photoUrl: photoPreview,
    });

    setSubmitSuccess(true);
    setTimeout(() => {
      setSubmitSuccess(false);
      setDescription('');
      setActiveTab('list');
    }, 1200);
  };

  const handleOpenFeedback = (req) => {
    setRatingModalReq(req);
    setSelectedStars(req.rating || 5);
    setFeedbackText(req.feedbackComment || '');
  };

  const handleSendFeedback = () => {
    if (ratingModalReq) {
      onSubmitFeedback(ratingModalReq.id, selectedStars, feedbackText);
      setRatingModalReq(null);
    }
  };

  const activeRequests = requests.filter(
    (r) => r.status === 'PENDING' || r.status === 'ACCEPTED' || r.status === 'IN_PROGRESS'
  );

  const historyRequests = requests.filter(
    (r) => r.status === 'COMPLETED' || r.status === 'CANCELLED' || r.status === 'REJECTED'
  );

  return (
    <div className="employee-view">
      {/* Tab Navigasi Pegawai */}
      <div className="tabs-nav">
        <button
          className={`tab-btn ${activeTab === 'list' ? 'active' : ''}`}
          onClick={() => setActiveTab('list')}
        >
          <ListFilter size={17} />
          <span>Pengaduan Aktif</span>
          <span className="tab-badge">{activeRequests.length}</span>
        </button>

        <button
          className={`tab-btn ${activeTab === 'create' ? 'active' : ''}`}
          onClick={() => setActiveTab('create')}
        >
          <PlusCircle size={17} />
          <span>Buat Pengaduan Baru</span>
        </button>

        <button
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <Clock size={17} />
          <span>Riwayat & Selesai</span>
          <span className="tab-badge">{historyRequests.length}</span>
        </button>
      </div>

      {/* VIEW: TAB BUAT PENGADUAN BARU */}
      {activeTab === 'create' && (
        <div className="card" style={{ padding: '28px', maxWidth: '800px', margin: '0 auto' }}>
          <div style={{ marginBottom: '22px' }}>
            <h2>Form Pelaporan Kendala Fasilitas</h2>
            <p style={{ color: 'var(--slate-500)', fontSize: '14px', marginTop: '4px' }}>
              Laporkan kerusakan sarana prasarana gedung agar segera diverifikasi dan ditangani oleh teknisi.
            </p>
          </div>

          {submitSuccess ? (
            <div style={{ textAlign: 'center', padding: '40px 20px' }}>
              <CheckCircle size={56} color="#059669" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ color: '#065f46' }}>Pengaduan Berhasil Dikirim!</h3>
              <p style={{ color: 'var(--slate-600)', marginTop: '8px' }}>
                Tiket pengaduan Anda telah masuk ke antrean admin helpdesk untuk penugasan petugas.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {/* 1. Kategori Fasilitas */}
              <div className="form-group">
                <label className="form-label">
                  Pilih Kategori Fasilitas <span className="required">*</span>
                </label>
                <div className="category-grid">
                  {FACILITY_CATEGORIES.map((cat) => (
                    <div
                      key={cat.id}
                      className={`category-card ${category === cat.id ? 'selected' : ''}`}
                      onClick={() => setCategory(cat.id)}
                    >
                      <div className="cat-title">{cat.name}</div>
                      <div className="cat-desc">{cat.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Lokasi Ruangan */}
              <div className="form-group">
                <label className="form-label" htmlFor="lokasi-ruang">
                  Lokasi / Ruangan <span className="required">*</span>
                </label>
                <select
                  id="lokasi-ruang"
                  className="form-select"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Deskripsi Kendala */}
              <div className="form-group">
                <label className="form-label" htmlFor="deskripsi-masalah">
                  Rincian Masalah / Kerusakan <span className="required">*</span>
                </label>
                <textarea
                  id="deskripsi-masalah"
                  className="form-textarea"
                  rows={3}
                  placeholder="Contoh: AC di ruang aula tidak dingin, hanya berhembus angin dan ada tetesan air di lantai..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              {/* 4. Prioritas Urgensi */}
              <div className="form-group">
                <label className="form-label">Tingkat Urgensi</label>
                <div className="urgency-group">
                  {['Rendah', 'Sedang', 'Tinggi', 'Darurat'].map((lvl) => (
                    <button
                      type="button"
                      key={lvl}
                      className={`urgency-btn ${urgency === lvl ? 'selected' : ''}`}
                      onClick={() => setUrgency(lvl)}
                    >
                      {lvl === 'Darurat' && '🚨 '}
                      {lvl === 'Tinggi' && '⚠️ '}
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Upload Foto Kerusakan */}
              <div className="form-group">
                <label className="form-label">
                  Foto Bukti Kondisi / Kerusakan
                </label>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  {photoPreview && (
                    <div style={{ position: 'relative', width: '150px', height: '110px' }}>
                      <img
                        src={photoPreview}
                        alt="Preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--slate-300)' }}
                      />
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', marginBottom: '10px' }}>
                      <Upload size={14} /> Pilih Foto dari Perangkat
                      <input type="file" accept="image/*" onChange={handleFileUpload} style={{ display: 'none' }} />
                    </label>



                  </div>
                </div>
              </div>

              {/* Tombol Kirim */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '28px', borderTop: '1px solid var(--slate-200)', paddingTop: '18px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setActiveTab('list')}
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-primary">
                  <Send size={15} /> Kirim Pengaduan Fasilitas
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* VIEW: TAB PENGADUAN AKTIF */}
      {activeTab === 'list' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3>Status Pengaduan Fasilitas Anda</h3>
              <p style={{ color: 'var(--slate-500)', fontSize: '13.5px' }}>
                Pantau proses verifikasi, penugasan teknisi, dan pengerjaan tiket Anda.
              </p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setActiveTab('create')}>
              <PlusCircle size={15} /> Buat Pengaduan Baru
            </button>
          </div>

          {activeRequests.length === 0 ? (
            <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
              <CheckCircle size={44} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
              <h4>Tidak Ada Pengaduan Aktif</h4>
              <p style={{ color: 'var(--slate-500)', marginTop: '4px', fontSize: '14px' }}>
                Semua pengaduan fasilitas Anda sudah selesai atau belum ada laporan baru.
              </p>
            </div>
          ) : (
            <div className="requests-grid">
              {activeRequests.map((req) => (
                <div key={req.id} className="request-card">
                  <div className="req-header">
                    <div>
                      <span className="req-ticket">{req.ticketNo}</span>
                      <div className="req-date">Diajukan: {new Date(req.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div>
                    <h4 className="req-title">{req.categoryName}</h4>
                    <div className="req-location" style={{ marginTop: '4px' }}>
                      <MapPin size={14} color="#64748b" />
                      <span>{req.location}</span>
                    </div>
                  </div>

                  <p className="req-desc">{req.description}</p>

                  {/* Foto Kerusakan */}
                  {req.photoUrl && (
                    <img
                      src={req.photoUrl}
                      alt="Bukti Kerusakan"
                      className="req-photo-thumb"
                      onClick={() => onViewPhoto(req.photoUrl)}
                      title="Klik untuk perbesar foto"
                    />
                  )}

                  {/* Petugas Ditugaskan */}
                  {req.assignedTechnician ? (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '10px 12px' }}>
                      <div style={{ fontSize: '11.5px', color: '#166534', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <UserCheck size={13} /> PETUGAS / TEKNISI:
                      </div>
                      <div style={{ fontWeight: '700', color: '#14532d', fontSize: '13.5px', marginTop: '2px' }}>
                        {req.assignedTechnician.name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#15803d' }}>
                        {req.assignedTechnician.specialty} ({req.assignedTechnician.phone})
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: '#f8fafc', border: '1px dashed var(--slate-300)', borderRadius: '8px', padding: '8px 12px', fontSize: '12.5px', color: 'var(--slate-500)' }}>
                      Menunggu admin menugaskan petugas teknisi...
                    </div>
                  )}

                  {/* Catatan Admin jika ada */}
                  {req.adminNotes && (
                    <div style={{ fontSize: '12.5px', color: '#1e40af', background: '#eff6ff', padding: '8px 10px', borderRadius: '6px', borderLeft: '3px solid #3b82f6' }}>
                      <strong>Catatan Petugas:</strong> {req.adminNotes}
                    </div>
                  )}

                  {/* Footer Aksi */}
                  <div className="req-footer">
                    <span style={{ fontSize: '12px', color: 'var(--slate-500)' }}>
                      Prioritas: <strong>{req.urgency}</strong>
                    </span>

                    {/* Pembatalan request hanya bila masih PENDING */}
                    {req.status === 'PENDING' && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onCancelRequest(req.id)}
                      >
                        <X size={13} /> Batalkan Request
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW: TAB RIWAYAT PENGADUAN */}
      {activeTab === 'history' && (
        <div>
          <div style={{ marginBottom: '18px' }}>
            <h3>Riwayat Pengaduan & Feedback</h3>
            <p style={{ color: 'var(--slate-500)', fontSize: '13.5px' }}>
              Daftar tiket yang telah selesai dikerjakan, dibatalkan, atau ditutup.
            </p>
          </div>

          {historyRequests.length === 0 ? (
            <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
              <h4>Belum Ada Riwayat Tiket</h4>
              <p style={{ color: 'var(--slate-500)', fontSize: '13.5px', marginTop: '4px' }}>
                Tiket yang sudah selesai dikerjakan akan tersimpan di halaman riwayat ini.
              </p>
            </div>
          ) : (
            <div className="requests-grid">
              {historyRequests.map((req) => (
                <div key={req.id} className="request-card">
                  <div className="req-header">
                    <div>
                      <span className="req-ticket">{req.ticketNo}</span>
                      <div className="req-date">Diajukan: {new Date(req.createdAt).toLocaleDateString('id-ID')}</div>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div>
                    <h4 className="req-title">{req.categoryName}</h4>
                    <div className="req-location" style={{ marginTop: '4px' }}>
                      <MapPin size={14} color="#64748b" />
                      <span>{req.location}</span>
                    </div>
                  </div>

                  <p className="req-desc">{req.description}</p>

                  {/* Catatan Selesai */}
                  {req.completionNotes && (
                    <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '10px 12px', borderRadius: '8px', fontSize: '12.5px', color: '#065f46' }}>
                      <strong>Laporan Teknisi:</strong> {req.completionNotes}
                    </div>
                  )}

                  {/* Feedback & Penilaian */}
                  {req.status === 'COMPLETED' && (
                    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#92400e' }}>
                          PENILAIAN LAYANAN
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 8px', fontSize: '11.5px' }}
                          onClick={() => handleOpenFeedback(req)}
                        >
                          {req.rating ? 'Ubah Ulasan' : 'Beri Ulasan'}
                        </button>
                      </div>

                      {req.rating ? (
                        <div style={{ marginTop: '8px' }}>
                          <div style={{ display: 'flex', gap: '3px', color: '#f59e0b' }}>
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                size={15}
                                fill={s <= req.rating ? '#f59e0b' : 'none'}
                                color={s <= req.rating ? '#f59e0b' : '#cbd5e1'}
                              />
                            ))}
                            <span style={{ fontSize: '12px', color: '#78350f', fontWeight: '700', marginLeft: '6px' }}>
                              {req.rating}/5 Bintang
                            </span>
                          </div>
                          {req.feedbackComment && (
                            <p style={{ fontSize: '12px', color: '#78350f', marginTop: '4px', fontStyle: 'italic' }}>
                              "{req.feedbackComment}"
                            </p>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#b45309', marginTop: '6px' }}>
                          ⭐ Anda belum memberikan penilaian untuk pengerjaan ini.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL FEEDBACK / RATING PENILAIAN */}
      {ratingModalReq && (
        <div className="modal-overlay" onClick={() => setRatingModalReq(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '17px' }}>Beri Penilaian Layanan Fasilitas</h3>
                <p style={{ fontSize: '13px', color: 'var(--slate-500)', marginTop: '2px' }}>
                  {ratingModalReq.ticketNo} - {ratingModalReq.categoryName} ({ratingModalReq.location})
                </p>
              </div>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
                onClick={() => setRatingModalReq(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <p style={{ fontSize: '14px', fontWeight: '600', color: 'var(--slate-700)', marginBottom: '10px' }}>
                  Seberapa puas Anda dengan hasil perbaikan teknisi?
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className="star-btn"
                      onClick={() => setSelectedStars(star)}
                    >
                      <Star
                        size={32}
                        fill={star <= selectedStars ? '#f59e0b' : 'none'}
                        color={star <= selectedStars ? '#f59e0b' : '#cbd5e1'}
                      />
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '13px', color: '#b45309', fontWeight: '700', marginTop: '6px' }}>
                  {selectedStars === 5 && 'Sangat Puas ⭐⭐⭐⭐⭐'}
                  {selectedStars === 4 && 'Puas ⭐⭐⭐⭐'}
                  {selectedStars === 3 && 'Cukup Puas ⭐⭐⭐'}
                  {selectedStars === 2 && 'Kurang Puas ⭐⭐'}
                  {selectedStars === 1 && 'Tidak Puas ⭐'}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="feedback-comment">
                  Komentar / Masukan Tambahan
                </label>
                <textarea
                  id="feedback-comment"
                  className="form-textarea"
                  rows={3}
                  placeholder="Tuliskan pengalaman atau saran Anda terkait kecepatan dan hasil kerja teknisi..."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRatingModalReq(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSendFeedback}
                >
                  Kirim Penilaian
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
