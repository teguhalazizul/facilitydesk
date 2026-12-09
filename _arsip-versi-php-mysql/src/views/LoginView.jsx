import React, { useState } from 'react';
import { DEFAULT_USERS } from '../data/initialData';
import { 
  Lock, 
  User, 
  ShieldCheck, 
  ArrowRight, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  AlertCircle,
  Building2,
  Wrench,
  ShieldAlert
} from 'lucide-react';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

export default function LoginView({ onLoginSuccess, onGoToRegister }) {
  // Pilihan Portal: 'pegawai' | 'admin'
  const [activePortal, setActivePortal] = useState('pegawai');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Saat beralih portal login
  const handlePortalSwitch = (portal) => {
    setActivePortal(portal);
    setErrorMessage('');
    setUsername('');
    setPassword('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanUsername || !cleanPassword) {
      setErrorMessage('Silakan isi username dan kata sandi Anda.');
      return;
    }

    // 1. Cari user dari daftar default
    let user = DEFAULT_USERS.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername &&
        u.password === cleanPassword
    );

    // 2. Jika tidak ditemukan, cari dari akun hasil registrasi (localStorage)
    if (!user) {
      try {
        const extraUsers = JSON.parse(localStorage.getItem('facility_desk_extra_users') || '[]');
        user = extraUsers.find(
          (u) =>
            u.username.toLowerCase() === cleanUsername &&
            u.password === cleanPassword
        );
      } catch (err) {
        console.error('Failed to parse extra users:', err);
      }
    }

    if (!user) {
      setErrorMessage('Username atau kata sandi tidak cocok. Silakan periksa kembali!');
      return;
    }

    // Validasi apakah role akun sesuai dengan portal yang sedang dibuka
    if (user.role !== activePortal) {
      if (activePortal === 'admin') {
        setErrorMessage(
          `Akun "${user.name}" terdaftar sebagai Pegawai. Silakan gunakan tab "Portal Pegawai" untuk masuk.`
        );
      } else {
        setErrorMessage(
          `Akun "${user.name}" terdaftar sebagai Administrator. Silakan gunakan tab "Portal Administrator" untuk masuk.`
        );
      }
      return;
    }

    // Login Berhasil
    onLoginSuccess(user);
  };

  const isPegawai = activePortal === 'pegawai';

  return (
    <div className={`login-page-wrapper portal-${activePortal}`}>
      <div className="login-card-container">
        {/* ================= KOLOM KIRI: BRANDING & INFORMASI ROLE ================= */}
        <div className={`login-brand-panel ${isPegawai ? 'brand-pegawai' : 'brand-admin'}`}>
          <div>
            <div className="brand-logo-large">
              <img src={plnLogo} alt="PLN Batam" className="brand-logo-img-lg" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <h2>FacilityDesk</h2>
              <span className="pln-brand-badge-lg">PLN BATAM</span>
            </div>

            <div className="portal-indicator-badge">
              {isPegawai ? (
                <>
                  <User size={14} />
                  <span>PORTAL KHUSUS PEGAWAI</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={14} />
                  <span>PORTAL ADMINISTRATOR SARPRAS</span>
                </>
              )}
            </div>

            <p className="brand-panel-tagline">
              {isPegawai
                ? 'Layanan Mandiri Pelaporan Kerusakan Fasilitas & Pemantauan Perbaikan Kantor PT PLN Batam'
                : 'Pusat Kendali Pengelolaan Fasilitas, Disposisi Petugas Teknisi, dan Penanganan Sarana Prasarana'}
            </p>

            {/* Poin Informasi Sesuai Role */}
            <div className="benefits-list">
              {isPegawai ? (
                <>
                  <div className="benefit-item">
                    <CheckCircle2 size={18} className="benefit-icon" />
                    <div>
                      <strong>Pelaporan Mudah & Transparan</strong>
                      <p>Sampaikan kendala AC, kelistrikan, ruang rapat, mebel, dan sanitasi kantor secara resmi.</p>
                    </div>
                  </div>

                  <div className="benefit-item">
                    <CheckCircle2 size={18} className="benefit-icon" />
                    <div>
                      <strong>Pantau Penugasan Teknisi</strong>
                      <p>Ketahui nama petugas teknisi spesialis dan pantau status progres secara real-time.</p>
                    </div>
                  </div>

                  <div className="benefit-item">
                    <CheckCircle2 size={18} className="benefit-icon" />
                    <div>
                      <strong>Ulasan & Rating Layanan</strong>
                      <p>Beri penilaian kepuasan pengerjaan setelah perbaikan fasilitas dinyatakan selesai.</p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="benefit-item">
                    <Building2 size={18} className="benefit-icon" />
                    <div>
                      <strong>Verifikasi Aduan Masuk</strong>
                      <p>Terima atau tolak pengaduan dari seluruh unit kerja pegawai dengan catatan resmi.</p>
                    </div>
                  </div>

                  <div className="benefit-item">
                    <Wrench size={18} className="benefit-icon" />
                    <div>
                      <strong>Disposisi Teknisi & Master Data</strong>
                      <p>Kelola penugasan teknisi internal serta pembaruan master lokasi dan spesialisasi.</p>
                    </div>
                  </div>

                  <div className="benefit-item">
                    <ShieldCheck size={18} className="benefit-icon" />
                    <div>
                      <strong>Penyelesaian & Penutupan Tiket</strong>
                      <p>Laporan hasil pengerjaan akhir dan penutupan tiket sarana prasarana yang akuntabel.</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="brand-panel-footer">
            <span>© 2026 PT Pelayanan Listrik Nasional Batam (PLN Batam)</span>
          </div>
        </div>

        {/* ================= KOLOM KANAN: FORM LOGIN SESUAI PORTAL ================= */}
        <div className="login-form-panel">
          {/* Header Tab Pemilih Halaman Login */}
          <div className="login-role-selector">
            <button
              type="button"
              className={`role-select-btn ${isPegawai ? 'active pegawai' : ''}`}
              onClick={() => handlePortalSwitch('pegawai')}
            >
              <User size={16} />
              <span>Login Pegawai</span>
            </button>
            <button
              type="button"
              className={`role-select-btn ${!isPegawai ? 'active admin' : ''}`}
              onClick={() => handlePortalSwitch('admin')}
            >
              <ShieldCheck size={16} />
              <span>Login Admin Sarpras</span>
            </button>
          </div>

          {/* Judul & Keterangan Sesuai Halaman */}
          <div className="login-header">
            {isPegawai ? (
              <>
                <div className="portal-sub-tag blue">PORTAL PEGAWAI</div>
                <h3>Masuk Akun Pegawai</h3>
                <p>Silakan masukkan NIP atau username pegawai Anda untuk melanjutkan.</p>
              </>
            ) : (
              <>
                <div className="portal-sub-tag navy">ADMINISTRATOR SARPRAS</div>
                <h3>Masuk Panel Admin</h3>
                <p>Akses khusus pengelola sarana dan prasarana PT PLN Batam.</p>
              </>
            )}
          </div>

          {/* Pesan Kesalahan Jika Login Gagal */}
          {errorMessage && (
            <div className="login-error-alert">
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Formulir Autentikasi */}
          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="login-username">
                {isPegawai ? 'NIP / Username Pegawai' : 'Username Administrator'}
              </label>
              <div className="input-with-icon">
                {isPegawai ? (
                  <User size={16} className="input-icon" />
                ) : (
                  <ShieldCheck size={16} className="input-icon" />
                )}
                <input
                  id="login-username"
                  type="text"
                  className="form-input has-icon"
                  placeholder={
                    isPegawai
                      ? 'Masukkan NIP atau username pegawai...'
                      : 'Masukkan username administrator sarpras...'
                  }
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Kata Sandi (Password)
              </label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input has-icon"
                  placeholder="Masukkan kata sandi akun..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={`btn btn-block ${isPegawai ? 'btn-primary' : 'btn-admin-login'}`}
            >
              <span>
                {isPegawai ? 'Masuk ke Portal Pegawai' : 'Masuk ke Panel Administrator'}
              </span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Footer Navigasi Sesuai Halaman */}
          {isPegawai ? (
            <div style={{ marginTop: '20px', borderTop: '1px solid var(--slate-100)', paddingTop: '16px' }}>
              <div className="register-back-link" style={{ justifyContent: 'center', margin: 0 }}>
                <span>Belum memiliki akun pegawai?</span>
                <button type="button" className="link-btn" onClick={onGoToRegister}>
                  Daftar sebagai Pegawai Baru
                </button>
              </div>
              <div style={{ textAlign: 'center', marginTop: '12px' }}>
                <button
                  type="button"
                  className="link-btn"
                  style={{ color: 'var(--slate-500)', fontSize: '12px' }}
                  onClick={() => handlePortalSwitch('admin')}
                >
                  🔒 Masuk ke Portal Administrator Sarpras →
                </button>
              </div>
            </div>
          ) : (
            <div style={{ marginTop: '20px', borderTop: '1px solid var(--slate-100)', paddingTop: '16px' }}>
              <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--slate-200)', fontSize: '12px', color: 'var(--slate-600)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldAlert size={16} style={{ color: '#d97706', flexShrink: 0 }} />
                <span>Panel ini memiliki hak akses khusus pengelolaan fasilitas dan petugas.</span>
              </div>
              <div style={{ textAlign: 'center', marginTop: '14px' }}>
                <button
                  type="button"
                  className="link-btn"
                  style={{ color: 'var(--primary-600)', fontSize: '12.5px' }}
                  onClick={() => handlePortalSwitch('pegawai')}
                >
                  ← Kembali ke Portal Login Pegawai
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
