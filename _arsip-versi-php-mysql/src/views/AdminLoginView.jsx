import React, { useState } from 'react';
import { DEFAULT_USERS } from '../data/initialData';
import { 
  Lock, 
  ShieldCheck, 
  ArrowRight, 
  Eye, 
  EyeOff, 
  AlertCircle,
  Building2,
  Wrench,
  ShieldAlert
} from 'lucide-react';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

export default function AdminLoginView({ onLoginSuccess, onGoToEmployeeLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanUsername || !cleanPassword) {
      setErrorMessage('Silakan isi username admin dan kata sandi.');
      return;
    }

    // 1. Cari user di daftar default
    let user = DEFAULT_USERS.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername &&
        u.password === cleanPassword
    );

    // 2. Jika tidak ditemukan, cari di akun tambahan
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
      setErrorMessage('Username administrator atau kata sandi tidak cocok. Silakan periksa kembali!');
      return;
    }

    // Validasi role: Halaman ini KHUSUS untuk Admin
    if (user.role !== 'admin') {
      setErrorMessage(
        'Akses ditolak. Akun Anda terdaftar sebagai Pegawai dan tidak memiliki hak akses Administrator Sarpras.'
      );
      return;
    }

    // Login Berhasil
    onLoginSuccess(user);
  };

  return (
    <div className="login-page-wrapper portal-admin">
      <div className="login-card-container">
        {/* Kolom Kiri: Branding Khusus Administrator */}
        <div className="login-brand-panel brand-admin">
          <div>
            <div className="brand-logo-large">
              <img src={plnLogo} alt="PLN Batam" className="brand-logo-img-lg" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <h2>FacilityDesk</h2>
              <span className="pln-brand-badge-lg">PLN BATAM</span>
            </div>

            <div className="portal-indicator-badge">
              <ShieldCheck size={14} />
              <span>PORTAL KHUSUS ADMINISTRATOR</span>
            </div>

            <p className="brand-panel-tagline">
              Pusat Kendali Pengelolaan Sarana Prasarana, Disposisi Teknisi, dan Penanganan Aduan Fasilitas PT PLN Batam
            </p>

            <div className="benefits-list">
              <div className="benefit-item">
                <Building2 size={18} className="benefit-icon" />
                <div>
                  <strong>Verifikasi & Disposisi Aduan</strong>
                  <p>Menerima, meninjau urgensi, dan menugaskan teknisi spesialis ke setiap tiket pengaduan masuk.</p>
                </div>
              </div>

              <div className="benefit-item">
                <Wrench size={18} className="benefit-icon" />
                <div>
                  <strong>Tata Kelola Master Data Terpadu</strong>
                  <p>Mengelola daftar ruangan gedung, petugas teknisi internal, dan bidang spesialisasi perbaikan.</p>
                </div>
              </div>

              <div className="benefit-item">
                <ShieldCheck size={18} className="benefit-icon" />
                <div>
                  <strong>Penyelesaian Resmi & Akuntabel</strong>
                  <p>Mencatat laporan hasil akhir pengerjaan dan menutup tiket secara resmi dengan dokumentasi lengkap.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="brand-panel-footer">
            <span>© 2026 PT Pelayanan Listrik Nasional Batam (PLN Batam)</span>
          </div>
        </div>

        {/* Kolom Kanan: Form Login Khusus Admin */}
        <div className="login-form-panel">
          <div className="login-header">
            <div className="portal-sub-tag navy">HALAMAN LOGIN ADMINISTRATOR</div>
            <h3>Masuk Panel Admin</h3>
            <p>Halaman autentikasi khusus pengelola sarana dan prasarana PT PLN Batam.</p>
          </div>

          {errorMessage && (
            <div className="login-error-alert">
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <div>
                <span>{errorMessage}</span>
                {errorMessage.includes('Pegawai') && onGoToEmployeeLogin && (
                  <div style={{ marginTop: '6px' }}>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ color: '#991b1b', textDecoration: 'underline' }}
                      onClick={onGoToEmployeeLogin}
                    >
                      Buka Halaman Login Pegawai Disini →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="admin-username">
                Username Administrator
              </label>
              <div className="input-with-icon">
                <ShieldCheck size={16} className="input-icon" />
                <input
                  id="admin-username"
                  type="text"
                  className="form-input has-icon"
                  placeholder="Masukkan username admin sarpras..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="admin-password">
                Kata Sandi (Password)
              </label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input has-icon"
                  placeholder="Masukkan kata sandi admin..."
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

            <button type="submit" className="btn btn-block btn-admin-login">
              <span>Masuk ke Panel Administrator</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Catatan Keamanan */}
          <div style={{ marginTop: '20px', borderTop: '1px solid var(--slate-100)', paddingTop: '16px' }}>
            <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--slate-200)', fontSize: '12px', color: 'var(--slate-600)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldAlert size={16} style={{ color: '#d97706', flexShrink: 0 }} />
              <span>Akses dibatasi khusus staf & penanggung jawab sarpras resmi PT PLN Batam.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
