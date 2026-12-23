import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { authService, userService } from '../services/api';
import { ROLE_TITLES } from '../data/roleTitles';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function PasswordInput({ id, label, value, onChange, autoComplete, hint }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <div className="password-field">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className="form-input"
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export default function ProfileView({ currentUser, onProfileUpdated, onBack, showToast }) {
  const isAdmin = currentUser.role === 'admin';
  const initialForm = {
    name: currentUser.name || '',
    roleTitle: currentUser.roleTitle || '',
    nip: currentUser.nip || '',
    phone: currentUser.phone || '',
    email: currentUser.email || '',
  };
  const [form, setForm] = useState(initialForm);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(currentUser.avatar || null);
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // URL pratinjau foto lokal dilepas saat diganti atau saat halaman ditutup
  const blobUrl = useRef(null);
  const setLocalPreview = (file) => {
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    blobUrl.current = file ? URL.createObjectURL(file) : null;
    setAvatarFile(file);
    if (file) setAvatarPreview(blobUrl.current);
  };
  useEffect(() => () => blobUrl.current && URL.revokeObjectURL(blobUrl.current), []);

  const isDirty =
    avatarFile !== null ||
    avatarPreview !== (currentUser.avatar || null) ||
    Object.keys(initialForm).some((k) => form[k].trim() !== initialForm[k].trim());

  const handleField = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setProfileError('');
  };

  const handlePickAvatar = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileError('File foto harus berupa gambar (JPG, PNG, atau WEBP).');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileError('Ukuran foto maksimal 2 MB.');
      return;
    }
    setProfileError('');
    setLocalPreview(file);
  };

  const handleRemoveAvatar = () => {
    setLocalPreview(null);
    setAvatarPreview(null);
  };

  const handleResetProfile = () => {
    setForm(initialForm);
    setLocalPreview(null);
    setAvatarPreview(currentUser.avatar || null);
    setProfileError('');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setProfileError('Nama tidak boleh kosong.');
      return;
    }
    if (!form.roleTitle.trim()) {
      setProfileError('Jabatan tidak boleh kosong.');
      return;
    }
    // Hanya admin yang boleh mengganti email login (dicek lagi di database)
    const email = form.email.trim().toLowerCase();
    const emailChanged = isAdmin && email !== initialForm.email.toLowerCase();
    if (emailChanged && !EMAIL_PATTERN.test(email)) {
      setProfileError('Format email tidak valid.');
      return;
    }
    setSavingProfile(true);
    try {
      if (emailChanged) {
        await userService.updateEmail(currentUser.id, email);
        await authService.refreshSession();
      }
      const avatarUrl = avatarFile ? await authService.uploadAvatar(currentUser.id, avatarFile) : avatarPreview;
      const updated = await authService.updateProfile(currentUser.id, { ...form, avatarUrl });
      setLocalPreview(null);
      setAvatarPreview(updated.avatar || null);
      setForm((prev) => ({ ...prev, email: updated.email }));
      onProfileUpdated(updated);
      showToast(emailChanged ? `Profil disimpan. Login berikutnya memakai ${email}.` : 'Profil berhasil disimpan.');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePwField = (key) => (e) => {
    setPw((prev) => ({ ...prev, [key]: e.target.value }));
    setPwError('');
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!pw.current) return setPwError('Masukkan kata sandi saat ini.');
    if (pw.next.length < 6) return setPwError('Kata sandi baru minimal 6 karakter.');
    if (pw.next === pw.current) return setPwError('Kata sandi baru harus berbeda dari kata sandi saat ini.');
    if (pw.next !== pw.confirm) return setPwError('Konfirmasi kata sandi baru tidak cocok.');

    setSavingPw(true);
    try {
      await authService.changePassword(currentUser.email, pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      showToast('Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya.');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const roleLabel = isAdmin ? 'Admin Sarpras' : 'Pegawai';

  return (
    <div className="profile-page">
      <button type="button" className="btn btn-ghost back-link" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> Kembali ke dashboard
      </button>

      <div className="section-head">
        <div>
          <h2>Profil saya</h2>
          <p>Data ini tampil di tiket pengaduan dan dipakai admin untuk menghubungi Anda.</p>
        </div>
      </div>

      <div className="profile-layout">
        {/* ================= DATA DIRI ================= */}
        <form className="panel profile-panel" onSubmit={handleSaveProfile} noValidate>
          <h3 className="panel-title">Data diri</h3>

          <div className="avatar-row">
            {avatarPreview ? (
              <img src={avatarPreview} alt="" width="72" height="72" className="avatar-lg" />
            ) : (
              <span className="avatar-lg avatar-initial" aria-hidden="true">
                {form.name.trim().charAt(0).toUpperCase() || '?'}
              </span>
            )}
            <div className="avatar-actions">
              <div className="avatar-buttons">
                <label className="btn btn-secondary btn-sm file-btn">
                  {avatarPreview ? 'Ganti foto' : 'Unggah foto'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="visually-hidden"
                    onChange={handlePickAvatar}
                  />
                </label>
                {avatarPreview && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleRemoveAvatar}>
                    Hapus foto
                  </button>
                )}
              </div>
              <p className="field-hint">JPG, PNG, atau WEBP, maksimal 2 MB.</p>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="pf-name">
              Nama lengkap <span className="required">*</span>
            </label>
            <input id="pf-name" name="name" type="text" className="form-input" autoComplete="name"
              value={form.name} onChange={handleField} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="pf-roleTitle">
              Jabatan / unit kerja <span className="required">*</span>
            </label>
            <input id="pf-roleTitle" name="roleTitle" type="text" className="form-input" list="pf-role-titles"
              value={form.roleTitle} onChange={handleField} />
            <datalist id="pf-role-titles">
              {ROLE_TITLES.map((rt) => (
                <option key={rt} value={rt} />
              ))}
            </datalist>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="pf-nip">
                NIP / ID pegawai <span className="form-optional">(opsional)</span>
              </label>
              <input id="pf-nip" name="nip" type="text" className="form-input" inputMode="numeric"
                value={form.nip} onChange={handleField} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pf-phone">
                No. telepon <span className="form-optional">(opsional)</span>
              </label>
              <input id="pf-phone" name="phone" type="tel" className="form-input" autoComplete="tel" placeholder="08xx"
                value={form.phone} onChange={handleField} />
            </div>
          </div>

          {isAdmin && (
            <div className="form-group">
              <label className="form-label" htmlFor="pf-email">
                Email untuk masuk <span className="required">*</span>
              </label>
              <input id="pf-email" name="email" type="email" className="form-input" autoComplete="email" placeholder="nama@email.com"
                value={form.email} onChange={handleField} aria-describedby="pf-email-hint" />
              <p className="field-hint" id="pf-email-hint">
                Setelah diganti, masuk dengan email baru dan kata sandi yang sama.
              </p>
            </div>
          )}

          <dl className="profile-facts">
            {!isAdmin && (
              <div>
                <dt>Email untuk masuk</dt>
                <dd>{currentUser.email || '-'}</dd>
              </div>
            )}
            <div>
              <dt>Peran</dt>
              <dd>{roleLabel}</dd>
            </div>
          </dl>
          <p className="field-hint">{isAdmin ? 'Peran akun Anda sendiri tidak bisa diubah.' : 'Email dan peran hanya bisa diubah oleh admin sarpras.'}</p>

          {profileError && (
            <div className="auth-alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{profileError}</span>
            </div>
          )}

          <div className="form-actions">
            {isDirty && (
              <button type="button" className="btn btn-secondary" onClick={handleResetProfile} disabled={savingProfile}>
                Batalkan perubahan
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={!isDirty || savingProfile}>
              {savingProfile ? 'Menyimpan...' : 'Simpan profil'}
            </button>
          </div>
        </form>

        {/* ================= KATA SANDI ================= */}
        <form className="panel profile-panel" onSubmit={handleSavePassword} noValidate>
          <h3 className="panel-title">Ganti kata sandi</h3>
          <p className="panel-lead">Masukkan kata sandi saat ini untuk memastikan ini memang Anda.</p>

          {/* Bantu pengelola kata sandi browser mengenali akun */}
          <input type="email" name="username" autoComplete="username" value={currentUser.email || ''} readOnly hidden />

          <PasswordInput id="pw-current" label="Kata sandi saat ini" autoComplete="current-password"
            value={pw.current} onChange={handlePwField('current')} />
          <PasswordInput id="pw-next" label="Kata sandi baru" autoComplete="new-password" hint="Minimal 6 karakter."
            value={pw.next} onChange={handlePwField('next')} />
          <PasswordInput id="pw-confirm" label="Ulangi kata sandi baru" autoComplete="new-password"
            value={pw.confirm} onChange={handlePwField('confirm')} />

          {pwError && (
            <div className="auth-alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{pwError}</span>
            </div>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={savingPw}>
              {savingPw ? 'Menyimpan...' : 'Ganti kata sandi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
