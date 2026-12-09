import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import { authService } from '../services/api';

export default function LoginView({ onLoginSuccess, onGoToRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Isi email dan kata sandi terlebih dahulu.');
      return;
    }

    setIsLoading(true);
    try {
      const profile = await authService.signInWithProfile(cleanEmail, password);
      onLoginSuccess(profile);
    } catch (err) {
      setErrorMessage(err.message);
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-wrap">
        <div className="auth-form-header">
          <h2>Masuk</h2>
          <p>Pegawai dan admin sarpras masuk lewat form yang sama. Halaman yang terbuka mengikuti peran akun Anda.</p>
        </div>

        {errorMessage && (
          <div className="auth-alert" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              placeholder="nama@email.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Kata sandi</label>
            <div className="password-field">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary auth-submit" disabled={isLoading}>
            {isLoading && <span className="spinner-sm" aria-hidden="true" />}
            <span>{isLoading ? 'Memeriksa akun...' : 'Masuk'}</span>
          </button>
        </form>

        <p className="auth-switch">
          Belum punya akun pegawai?{' '}
          <button type="button" className="link-btn" onClick={onGoToRegister}>
            Daftar akun baru
          </button>
        </p>
      </div>
    </AuthLayout>
  );
}
