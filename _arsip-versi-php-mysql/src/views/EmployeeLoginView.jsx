import React, { useState } from 'react';
import { DEFAULT_USERS } from '../data/initialData';
import { 
  Lock, 
  User, 
  ArrowRight, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  AlertCircle 
} from 'lucide-react';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

export default function EmployeeLoginView({ onLoginSuccess, onGoToRegister, onGoToAdminLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanUsername || !cleanPassword) {
      setErrorMessage('Silakan isi username dan kata sandi Anda.');
      return;
    }

    // 1. Coba login via MySQL API
    try {
      const res = await fetch('http://localhost/facility_api/index.php?action=login_user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUsername, password: cleanPassword }),
      });
      const result = await res.json();

      if (result.success && result.user) {
        const user = result.user;
        // Validasi role
        if (user.role !== 'pegawai') {
          setErrorMessage('Akun ini terdaftar sebagai Administrator Sarpras. Halaman ini khusus untuk login Pegawai.');
          return;
        }
        onLoginSuccess(user);
        return;
      } else if (result.message && !result.success) {
        // API aktif tapi credentials salah — jangan lanjut ke localStorage
        setErrorMessage('Username atau kata sandi tidak cocok. Silakan periksa kembali!');
        return;
      }
    } catch (_) {
      // API tidak tersedia, lanjut ke fallback localStorage
    }

    // 2. Fallback: cari di daftar default (hardcoded)
    let user = DEFAULT_USERS.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername &&
        u.password === cleanPassword
    );

    // 3. Fallback: cari di akun register lokal (localStorage)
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

    // Validasi role: Halaman ini hanya untuk Pegawai
    if (user.role !== 'pegawai') {
      setErrorMessage('Akun ini terdaftar sebagai Administrator Sarpras. Halaman ini khusus untuk login Pegawai.');
      return;
    }

    // Login Berhasil
    onLoginSuccess(user);
  };

  return (
    <div className="login-page-wrapper portal-pegawai">
      <div className="login-card-container">
        {/* Kolom Kiri: Branding Khusus Pegawai */}
        <div className="login-brand-panel brand-pegawai">
          <div>
            <div className="brand-logo-large">
              <img src={plnLogo} alt="PLN Batam" className="brand-logo-img-lg" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <h2>FacilityDesk</h2>
              <span className="pln-brand-badge-lg">PLN BATAM</span>
            </div>

            <div className="portal-indicator-badge">
              <User size={14} />
              <span>PORTAL LAYANAN PEGAWAI</span>
            </div>

            <p className="brand-panel-tagline">
              Layanan Mandiri Pelaporan Kerusakan Fasilitas & Pemantauan Perbaikan Gedung Kantor PT PLN Batam
            </p>

            <div className="benefits-list">
              <div className="benefit-item">
                <CheckCircle2 size={18} className="benefit-icon" />
                <div>
                  <strong>Pelaporan Cepat & Terstruktur</strong>
                  <p>Laporkan kendala AC, listrik, mebel, plumbing, dan ruang rapat dalam satu pintu resmi.</p>
                </div>
              </div>

              <div className="benefit-item">
                <CheckCircle2 size={18} className="benefit-icon" />
                <div>
                  <strong>Pantau Penugasan Teknisi</strong>
                  <p>Ketahui nama teknisi spesialis dan pantau riwayat progres penanganan tiket Anda.</p>
                </div>
              </div>

              <div className="benefit-item">
                <CheckCircle2 size={18} className="benefit-icon" />
                <div>
                  <strong>Evaluasi & Ulasan Layanan</strong>
                  <p>Beri rating dan ulasan kepuasan pengerjaan setelah perbaikan fasilitas rampung.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="brand-panel-footer">
            <span>© 2026 PT Pelayanan Listrik Nasional Batam (PLN Batam)</span>
          </div>
        </div>

        {/* Kolom Kanan: Form Login Khusus Pegawai */}
        <div className="login-form-panel">
          <div className="login-header">
            <div className="portal-sub-tag blue">HALAMAN LOGIN PEGAWAI</div>
            <h3>Masuk Akun Pegawai</h3>
            <p>Silakan masukkan NIP atau username pegawai Anda untuk melanjutkan.</p>
          </div>

          {errorMessage && (
            <div className="login-error-alert">
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <div>
                <span>{errorMessage}</span>
                {errorMessage.includes('Administrator') && onGoToAdminLogin && (
                  <div style={{ marginTop: '6px' }}>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ color: '#991b1b', textDecoration: 'underline' }}
                      onClick={onGoToAdminLogin}
                    >
                      Buka Halaman Login Admin Disini →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="pegawai-username">
                NIP / Username Pegawai
              </label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" />
                <input
                  id="pegawai-username"
                  type="text"
                  className="form-input has-icon"
                  placeholder="Masukkan NIP atau username Anda..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pegawai-password">
                Kata Sandi (Password)
              </label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="pegawai-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input has-icon"
                  placeholder="Masukkan kata sandi..."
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

            <button type="submit" className="btn btn-primary btn-block">
              <span>Masuk ke Portal Pegawai</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Navigasi Pendaftaran Pegawai */}
          <div style={{ marginTop: '20px', borderTop: '1px solid var(--slate-100)', paddingTop: '16px' }}>
            <div className="register-back-link" style={{ justifyContent: 'center', margin: 0 }}>
              <span>Belum memiliki akun pegawai?</span>
              <button type="button" className="link-btn" onClick={onGoToRegister}>
                Daftar sebagai Pegawai Baru
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
