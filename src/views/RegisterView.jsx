import React, { useState } from 'react';
import { Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { ROLE_TITLES } from '../data/roleTitles';
import AuthLayout from '../components/AuthLayout';
import { authService } from '../services/api';



export default function RegisterView({ onGoToLogin }) {
  const [form, setForm] = useState({
    name: '',
    nip: '',
    phone: '',
    roleTitle: ROLE_TITLES[0],
    email: '',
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
    if (!form.email.trim()) return 'Email wajib diisi.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Format email tidak valid.';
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
      const { needsConfirmation } = await authService.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        name: form.name.trim(),
        nip: form.nip.trim(),
        phone: form.phone.trim(),
        roleTitle: form.roleTitle,
      });

      // Supabase otomatis membuat sesi setelah daftar; keluar dulu agar
      // pegawai login secara normal lewat halaman login.
      if (!needsConfirmation) await authService.signOut();

      setSuccessMessage(
        needsConfirmation
          ? 'Kami mengirim tautan konfirmasi ke email Anda. Buka tautan itu, lalu masuk dengan email dan kata sandi yang baru dibuat.'
          : 'Silakan masuk dengan email dan kata sandi yang baru Anda buat.'
      );
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-wrap">
        {successMessage ? (
          <div className="auth-success" role="status">
            <CheckCircle2 size={44} aria-hidden="true" className="auth-success-icon" />
            <h2>Akun berhasil dibuat</h2>
            <p>{successMessage}</p>
            <button type="button" className="btn btn-primary auth-submit" onClick={onGoToLogin}>
              Lanjut ke halaman masuk
            </button>
          </div>
        ) : (
          <>
            <div className="auth-form-header">
              <h2>Daftar akun pegawai</h2>
              <p>Akun admin sarpras dibuat oleh pengelola sistem, bukan lewat form ini.</p>
            </div>

            {errorMessage && (
              <div className="auth-alert" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-name">Nama lengkap</label>
                <input id="reg-name" name="name" type="text" className="form-input" placeholder="Nama sesuai data kepegawaian" autoComplete="name"
                  value={form.name} onChange={handleChange} />
              </div>

              <div className="form-row-2">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-nip">NIP / ID pegawai</label>
                <input id="reg-nip" name="nip" type="text" className="form-input"
                  value={form.nip} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-phone">No. telepon <span className="form-optional">(opsional)</span></label>
                <input id="reg-phone" name="phone" type="tel" className="form-input" autoComplete="tel" placeholder="08xx"
                  value={form.phone} onChange={handleChange} />
              </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="reg-roleTitle">Jabatan / unit kerja</label>
                <select id="reg-roleTitle" name="roleTitle" className="form-input" value={form.roleTitle} onChange={handleChange}>
                  {ROLE_TITLES.map((rt) => (
                    <option key={rt} value={rt}>{rt}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="reg-email">Email untuk masuk</label>
                <input id="reg-email" name="email" type="email" className="form-input" placeholder="nama@email.com" autoComplete="email"
                  value={form.email} onChange={handleChange} />
              </div>

              <div className="form-row-2">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-password">Kata sandi</label>
                <div className="password-field">
                  <input id="reg-password" name="password" type={showPassword ? 'text' : 'password'} className="form-input"
                    autoComplete="new-password" placeholder="Minimal 6 karakter" value={form.password} onChange={handleChange} />
                  <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={showPassword}>
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-confirm">Ulangi kata sandi</label>
                <div className="password-field">
                  <input id="reg-confirm" name="confirmPassword" type={showConfirm ? 'text' : 'password'} className="form-input"
                    autoComplete="new-password" placeholder="" value={form.confirmPassword} onChange={handleChange} />
                  <button type="button" className="password-toggle" onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={showConfirm}>
                    {showConfirm ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              </div>

              <button type="submit" className="btn btn-primary auth-submit" disabled={isLoading}>
                {isLoading && <span className="spinner-sm" aria-hidden="true" />}
                <span>{isLoading ? 'Mendaftarkan...' : 'Daftarkan akun'}</span>
              </button>
            </form>

            <p className="auth-switch">
              Sudah punya akun?{' '}
              <button type="button" className="link-btn" onClick={onGoToLogin}>Masuk</button>
            </p>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
