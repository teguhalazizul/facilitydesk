import React, { useState } from 'react';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  IdCard,
  Phone,
  Briefcase,
  UserPlus,
} from 'lucide-react';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

const ROLE_TITLES = [
  'Staf Administrasi & Umum',
  'Staf Akademik & Lab',
  'Staf Keuangan & Akuntansi',
  'Staf IT & Jaringan',
  'Staf SDM & Kepegawaian',
  'Staf Hukum & Kepatuhan',
  'Staf Pengadaan & Logistik',
  'Staf Operasional Lapangan',
  'Staf Pelayanan Pelanggan',
];

export default function RegisterView({ onGoToLogin, onRegisterSuccess }) {
  const [form, setForm] = useState({
    name: '',
    nip: '',
    phone: '',
    roleTitle: ROLE_TITLES[0],
    username: '',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrorMessage('');
  };

  const validate = () => {
    if (!form.name.trim()) return 'Nama lengkap wajib diisi.';
    if (!form.nip.trim()) return 'NIP / ID Pegawai wajib diisi.';
    if (!form.username.trim()) return 'Username wajib diisi.';
    if (form.username.trim().length < 4) return 'Username minimal 4 karakter.';
    if (!form.password) return 'Kata sandi wajib diisi.';
    if (form.password.length < 6) return 'Kata sandi minimal 6 karakter.';
    if (form.password !== form.confirmPassword) return 'Konfirmasi kata sandi tidak cocok.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setErrorMessage(err); return; }

    setIsLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch('http://localhost/facility_api/index.php?action=register_user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          nip: form.nip.trim(),
          phone: form.phone.trim(),
          roleTitle: form.roleTitle,
          username: form.username.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const result = await res.json();

      if (result.success) {
        // Simpan juga ke localStorage agar login bisa menemukannya
        const newUser = {
          id: result.user?.id || `user-emp-${Date.now()}`,
          username: form.username.trim().toLowerCase(),
          password: form.password,
          name: form.name.trim(),
          role: 'pegawai',
          roleTitle: form.roleTitle,
          nip: form.nip.trim(),
          phone: form.phone.trim(),
          avatar: result.user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(form.name.trim())}&background=0082c8&color=fff&size=150`,
        };
        const savedUsers = JSON.parse(localStorage.getItem('facility_desk_extra_users') || '[]');
        // Hindari duplikat jika username sudah ada
        const alreadyExists = savedUsers.some((u) => u.username === newUser.username);
        if (!alreadyExists) {
          savedUsers.push(newUser);
          localStorage.setItem('facility_desk_extra_users', JSON.stringify(savedUsers));
        }

        setSuccessMessage(result.message || 'Akun berhasil dibuat! Silakan login.');
        if (onRegisterSuccess) onRegisterSuccess(newUser);
      } else {
        setErrorMessage(result.message || 'Gagal membuat akun. Coba lagi.');
      }
    } catch (err) {
      // Fallback: simpan ke localStorage jika API tidak tersedia
      const savedUsers = JSON.parse(localStorage.getItem('facility_desk_extra_users') || '[]');
      const duplicate = savedUsers.find(
        (u) => u.username.toLowerCase() === form.username.trim().toLowerCase()
      );
      if (duplicate) {
        setErrorMessage('Username sudah terdaftar. Gunakan username lain.');
      } else {
        const newUser = {
          id: `user-emp-${Date.now()}`,
          username: form.username.trim().toLowerCase(),
          password: form.password,
          name: form.name.trim(),
          role: 'pegawai',
          roleTitle: form.roleTitle,
          nip: form.nip.trim(),
          phone: form.phone.trim(),
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(form.name.trim())}&background=0082c8&color=fff&size=150`,
        };
        savedUsers.push(newUser);
        localStorage.setItem('facility_desk_extra_users', JSON.stringify(savedUsers));
        setSuccessMessage('Akun berhasil dibuat! Silakan login dengan akun baru Anda.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page-wrapper">
      <div className="login-card-container">

        {/* Panel Kiri: Branding */}
        <div className="login-brand-panel">
          <div>
            <div className="brand-logo-large">
              <img src={plnLogo} alt="PLN Batam" className="brand-logo-img-lg" />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <h2>FacilityDesk</h2>
              <span className="pln-brand-badge-lg">PLN BATAM</span>
            </div>
            <p className="brand-panel-tagline">
              Sistem Terpadu Pelaporan Fasilitas & Pemeliharaan Sarana Gedung PT PLN Batam
            </p>

            <div className="benefits-list">
              <div className="benefit-item">
                <CheckCircle2 size={18} className="benefit-icon" />
                <div>
                  <strong>Daftarkan Akun Anda</strong>
                  <p>Buat akun pegawai untuk mengakses sistem pengaduan fasilitas secara resmi.</p>
                </div>
              </div>
              <div className="benefit-item">
                <CheckCircle2 size={18} className="benefit-icon" />
                <div>
                  <strong>Pelaporan Terstruktur</strong>
                  <p>Laporkan gangguan fasilitas dengan cepat tanpa perlu chat/telepon ke teknisi.</p>
                </div>
              </div>
              <div className="benefit-item">
                <CheckCircle2 size={18} className="benefit-icon" />
                <div>
                  <strong>Pantau Status Real-Time</strong>
                  <p>Lihat progres penanganan tiket Anda kapan saja dan di mana saja.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="brand-panel-footer">
            <span>© 2026 PT Pelayanan Listrik Nasional Batam (PLN Batam)</span>
          </div>
        </div>

        {/* Panel Kanan: Form Register */}
        <div className="login-form-panel">

          {successMessage ? (
            <div className="register-success-box">
              <div className="register-success-icon">
                <CheckCircle2 size={52} />
              </div>
              <h3>Pendaftaran Berhasil!</h3>
              <p>{successMessage}</p>
              <button type="button" className="btn btn-primary btn-block" onClick={onGoToLogin}>
                <ArrowLeft size={16} />
                <span>Kembali ke Halaman Login</span>
              </button>
            </div>
          ) : (
            <>
              <div className="login-header">
                <div className="register-header-icon">
                  <UserPlus size={28} />
                </div>
                <h3>Buat Akun Pegawai</h3>
                <p>Isi data diri Anda untuk mendaftarkan akun baru.</p>
              </div>

              {errorMessage && (
                <div className="login-error-alert">
                  <AlertCircle size={17} />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="login-form register-form">

                {/* Nama Lengkap */}
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-name">Nama Lengkap</label>
                  <div className="input-with-icon">
                    <User size={16} className="input-icon" />
                    <input
                      id="reg-name" name="name" type="text"
                      className="form-input has-icon"
                      placeholder="Contoh: Budi Santoso, S.T."
                      value={form.name} onChange={handleChange} required
                    />
                  </div>
                </div>

                {/* NIP & Telepon */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-nip">NIP / ID Pegawai</label>
                    <div className="input-with-icon">
                      <IdCard size={16} className="input-icon" />
                      <input
                        id="reg-nip" name="nip" type="text"
                        className="form-input has-icon"
                        placeholder="19980512..."
                        value={form.nip} onChange={handleChange} required
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-phone">No. Telepon <span style={{ fontWeight: 400, opacity: .6 }}>(Opsional)</span></label>
                    <div className="input-with-icon">
                      <Phone size={16} className="input-icon" />
                      <input
                        id="reg-phone" name="phone" type="tel"
                        className="form-input has-icon"
                        placeholder="0812-xxxx-xxxx"
                        value={form.phone} onChange={handleChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Jabatan */}
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-roleTitle">Jabatan / Unit Kerja</label>
                  <div className="input-with-icon">
                    <Briefcase size={16} className="input-icon" />
                    <select
                      id="reg-roleTitle" name="roleTitle"
                      className="form-input has-icon"
                      value={form.roleTitle} onChange={handleChange}
                    >
                      {ROLE_TITLES.map((rt) => (
                        <option key={rt} value={rt}>{rt}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Username */}
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-username">Username Login</label>
                  <div className="input-with-icon">
                    <User size={16} className="input-icon" />
                    <input
                      id="reg-username" name="username" type="text"
                      className="form-input has-icon"
                      placeholder="Buat username unik (min. 4 karakter)"
                      value={form.username} onChange={handleChange} required
                    />
                  </div>
                </div>

                {/* Password & Konfirmasi */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-password">Kata Sandi</label>
                    <div className="input-with-icon">
                      <Lock size={16} className="input-icon" />
                      <input
                        id="reg-password" name="password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-input has-icon"
                        placeholder="Min. 6 karakter"
                        value={form.password} onChange={handleChange} required
                      />
                      <button type="button" className="password-toggle-btn" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-confirm">Konfirmasi Sandi</label>
                    <div className="input-with-icon">
                      <Lock size={16} className="input-icon" />
                      <input
                        id="reg-confirm" name="confirmPassword"
                        type={showConfirm ? 'text' : 'password'}
                        className="form-input has-icon"
                        placeholder="Ulangi kata sandi"
                        value={form.confirmPassword} onChange={handleChange} required
                      />
                      <button type="button" className="password-toggle-btn" onClick={() => setShowConfirm(!showConfirm)}>
                        {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={isLoading}>
                  {isLoading ? (
                    <><span className="spinner-sm" /><span>Mendaftarkan...</span></>
                  ) : (
                    <><UserPlus size={16} /><span>Daftarkan Akun Pegawai</span></>
                  )}
                </button>
              </form>

              <div className="register-back-link">
                <span>Sudah punya akun?</span>
                <button type="button" className="link-btn" onClick={onGoToLogin}>
                  <ArrowLeft size={14} />
                  Kembali Login
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
