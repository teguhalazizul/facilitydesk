import React, { useCallback, useEffect, useState } from 'react';
import { Search, Plus, Edit3, KeyRound, Trash2, Eye, EyeOff, AlertCircle } from 'lucide-react';
import Dialog from '../components/Dialog';
import useEscapeKey from '../hooks/useEscapeKey';
import { authService, userService } from '../services/api';
import { formatDateTime } from '../data/initialData';
import { ROLE_TITLES } from '../data/roleTitles';

const FILTERS = [
  { id: 'ALL', label: 'Semua', test: () => true },
  { id: 'pegawai', label: 'Pegawai', test: (u) => u.role === 'pegawai' },
  { id: 'admin', label: 'Admin', test: (u) => u.role === 'admin' },
  { id: 'inactive', label: 'Nonaktif', test: (u) => !u.isActive },
];

const EMPTY_FORM = {
  email: '',
  password: '',
  name: '',
  role: 'pegawai',
  roleTitle: ROLE_TITLES[0],
  nip: '',
  phone: '',
};

function NewPasswordField({ id, value, onChange }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        className="form-input"
        autoComplete="new-password"
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function UserManagement({ currentUserId, onNotice, onSelfUpdated }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');

  // Dialog: { type: 'create' | 'edit' | 'password' | 'status' | 'delete', user? }
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const closeDialog = () => {
    if (!saving) setDialog(null);
  };
  useEscapeKey(Boolean(dialog), closeDialog);

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await userService.list());
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    userService
      .list()
      .then((rows) => active && setUsers(rows))
      .catch((err) => active && setLoadError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const retry = () => {
    setLoading(true);
    loadUsers();
  };

  const q = search.trim().toLowerCase();
  const activeFilter = FILTERS.find((f) => f.id === filter);
  const visibleUsers = users.filter(
    (u) =>
      activeFilter.test(u) &&
      (!q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.nip || '').toLowerCase().includes(q) ||
        (u.roleTitle || '').toLowerCase().includes(q))
  );

  // ---------------- DIALOG ----------------
  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setDialog({ type: 'create' });
  };
  const openEdit = (user) => {
    setForm({
      ...EMPTY_FORM,
      name: user.name,
      email: user.email || '',
      role: user.role,
      roleTitle: user.roleTitle || '',
      nip: user.nip || '',
      phone: user.phone || '',
    });
    setFormError('');
    setDialog({ type: 'edit', user });
  };
  const openPassword = (user) => {
    setForm({ ...EMPTY_FORM, password: '' });
    setFormError('');
    setDialog({ type: 'password', user });
  };
  const openStatus = (user) => {
    setFormError('');
    setDialog({ type: 'status', user });
  };
  const openDelete = (user) => {
    setFormError('');
    setDialog({ type: 'delete', user });
  };

  const field = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setFormError('');
  };

  const submit = async (action, successMessage) => {
    setSaving(true);
    try {
      await action();
      setDialog(null);
      onNotice(successMessage);
      await loadUsers();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError('Nama wajib diisi.');
    if (!EMAIL_PATTERN.test(form.email.trim())) return setFormError('Format email tidak valid.');
    if (form.password.length < 6) return setFormError('Kata sandi awal minimal 6 karakter.');
    return submit(
      () => userService.create({ ...form, email: form.email.trim(), name: form.name.trim() }),
      `Akun ${form.name.trim()} dibuat. Berikan email dan kata sandi awalnya kepada yang bersangkutan.`
    );
  };

  const handleEdit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError('Nama wajib diisi.');
    if (!form.roleTitle.trim()) return setFormError('Jabatan wajib diisi.');
    const email = form.email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) return setFormError('Format email tidak valid.');
    const { user } = dialog;
    const self = user.id === currentUserId;
    const emailChanged = email !== (user.email || '').toLowerCase();
    return submit(async () => {
      if (emailChanged) {
        await userService.updateEmail(user.id, email);
        if (self) await authService.refreshSession();
      }
      await userService.update(user.id, form);
      if (self) await onSelfUpdated();
    }, emailChanged
      ? `Data ${form.name.trim()} diperbarui. Login berikutnya memakai ${email}.`
      : `Data ${form.name.trim()} diperbarui.`);
  };

  const handlePassword = (e) => {
    e.preventDefault();
    if (form.password.length < 6) return setFormError('Kata sandi baru minimal 6 karakter.');
    return submit(
      () => userService.resetPassword(dialog.user.id, form.password),
      `Kata sandi ${dialog.user.name} diatur ulang.`
    );
  };

  const handleStatus = () => {
    const { user } = dialog;
    return submit(
      () => userService.setActive(user.id, !user.isActive),
      user.isActive ? `Akun ${user.name} dinonaktifkan.` : `Akun ${user.name} diaktifkan kembali.`
    );
  };

  const handleDelete = () => {
    const { user } = dialog;
    return submit(() => userService.remove(user.id), `Akun ${user.name} dihapus permanen.`);
  };

  const errorBox = formError && (
    <div className="auth-alert" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{formError}</span>
    </div>
  );

  const isSelfEdit = dialog?.user?.id === currentUserId;

  // Kolom profil yang sama untuk dialog tambah & ubah
  const profileFields = (
    <>
      <div className="form-group">
        <label className="form-label" htmlFor="u-name">
          Nama lengkap <span className="required">*</span>
        </label>
        <input id="u-name" type="text" className="form-input" value={form.name} onChange={field('name')} autoFocus />
      </div>

      <div className="form-row-2">
        <div className="form-group">
          <label className="form-label" htmlFor="u-role">
            Peran
          </label>
          <select
            id="u-role"
            className="form-select"
            value={form.role}
            onChange={field('role')}
            disabled={isSelfEdit}
            aria-describedby="u-role-hint"
          >
            <option value="pegawai">Pegawai</option>
            <option value="admin">Admin sarpras</option>
          </select>
          <p className="field-hint" id="u-role-hint">
            {isSelfEdit
              ? 'Peran akun Anda sendiri tidak bisa diubah.'
              : form.role === 'admin'
                ? 'Bisa mengelola pengaduan, data master, dan pengguna.'
                : 'Bisa membuat dan memantau pengaduan miliknya.'}
          </p>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="u-roleTitle">
            Jabatan / unit kerja <span className="required">*</span>
          </label>
          <input id="u-roleTitle" type="text" className="form-input" list="u-role-titles"
            value={form.roleTitle} onChange={field('roleTitle')} />
          <datalist id="u-role-titles">
            {ROLE_TITLES.map((rt) => (
              <option key={rt} value={rt} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="form-row-2">
        <div className="form-group">
          <label className="form-label" htmlFor="u-nip">
            NIP / ID pegawai <span className="form-optional">(opsional)</span>
          </label>
          <input id="u-nip" type="text" className="form-input" inputMode="numeric" value={form.nip} onChange={field('nip')} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="u-phone">
            No. telepon <span className="form-optional">(opsional)</span>
          </label>
          <input id="u-phone" type="tel" className="form-input" placeholder="08xx" value={form.phone} onChange={field('phone')} />
        </div>
      </div>
    </>
  );

  return (
    <section className="admin-tab-pane" aria-labelledby="pengguna-title">
      <div className="section-head">
        <div>
          <h2 id="pengguna-title">Pengguna</h2>
          <p>Akun pegawai dan admin yang bisa masuk ke FacilityDesk.</p>
        </div>
        <div className="section-head-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} aria-hidden="true" /> Tambah pengguna
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-field">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="form-input"
            aria-label="Cari pengguna"
            placeholder="Cari nama, email, NIP, atau jabatan"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="status-filter" role="group" aria-label="Saring pengguna">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-chip ${filter === f.id ? 'active' : ''}`}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              <span className="filter-count">{users.filter(f.test).length}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="state-box" role="status">
          <span className="spinner-sm dark" aria-hidden="true" />
          <p>Memuat daftar pengguna...</p>
        </div>
      ) : loadError ? (
        <div className="state-box" role="alert">
          <h3>Daftar pengguna gagal dimuat</h3>
          <p>{loadError}</p>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Coba lagi
          </button>
        </div>
      ) : (
        <div className="panel table-panel">
          <table className="master-table user-table">
            <thead>
              <tr>
                <th scope="col">Nama</th>
                <th scope="col">Jabatan</th>
                <th scope="col">Peran</th>
                <th scope="col">Pengaduan</th>
                <th scope="col">Terakhir masuk</th>
                <th scope="col">Status</th>
                <th scope="col" className="col-actions">
                  <span className="visually-hidden">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty">
                    {users.length === 0
                      ? 'Belum ada pengguna.'
                      : q
                        ? `Tidak ada pengguna yang cocok dengan "${search}".`
                        : 'Tidak ada pengguna pada saringan ini.'}
                  </td>
                </tr>
              ) : (
                visibleUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className={u.isActive ? '' : 'row-inactive'}>
                      <td>
                        <div className="user-cell">
                          {u.avatar ? (
                            <img src={u.avatar} alt="" width="32" height="32" className="user-avatar" />
                          ) : (
                            <span className="user-avatar user-avatar-initial" aria-hidden="true">
                              {u.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <span className="cell-strong">
                              {u.name}
                              {isSelf && <span className="choice-tag">Anda</span>}
                            </span>
                            <span className="muted block">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {u.roleTitle || <span className="muted">-</span>}
                        {u.nip && <span className="muted block">NIP {u.nip}</span>}
                      </td>
                      <td>
                        <span className={`role-pill ${u.role}`}>{u.role === 'admin' ? 'Admin' : 'Pegawai'}</span>
                      </td>
                      <td>{u.requestCount}</td>
                      <td>
                        {u.lastSignInAt ? formatDateTime(u.lastSignInAt) : <span className="muted">Belum pernah</span>}
                      </td>
                      <td>
                        <span className={`status-pill ${u.isActive ? 'on' : 'off'}`}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="col-actions">
                        <button type="button" className="icon-btn" aria-label={`Ubah ${u.name}`} onClick={() => openEdit(u)}>
                          <Edit3 size={16} aria-hidden="true" />
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Atur ulang kata sandi ${u.name}`}
                              onClick={() => openPassword(u)}
                            >
                              <KeyRound size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${u.isActive ? 'btn-ghost' : 'btn-secondary'} status-btn`}
                              onClick={() => openStatus(u)}
                            >
                              {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Hapus akun ${u.name}`}
                              onClick={() => openDelete(u)}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ================= DIALOG ================= */}
      {dialog?.type === 'create' && (
        <Dialog
          title="Tambah pengguna"
          subtitle="Akun langsung aktif tanpa konfirmasi email."
          onClose={closeDialog}
        >
          <form onSubmit={handleCreate} noValidate>
            {profileFields}
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label" htmlFor="u-email">
                  Email untuk masuk <span className="required">*</span>
                </label>
                <input id="u-email" type="email" className="form-input" autoComplete="off" placeholder="nama@email.com"
                  value={form.email} onChange={field('email')} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="u-password">
                  Kata sandi awal <span className="required">*</span>
                </label>
                <NewPasswordField id="u-password" value={form.password} onChange={field('password')} />
                <p className="field-hint" id="u-password-hint">
                  Minimal 6 karakter. Minta pengguna menggantinya di halaman Profil.
                </p>
              </div>
            </div>
            {errorBox}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={closeDialog} disabled={saving}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Buat akun'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog?.type === 'edit' && (
        <Dialog title="Ubah pengguna" subtitle={dialog.user.email} onClose={closeDialog}>
          <form onSubmit={handleEdit} noValidate>
            {profileFields}
            <div className="form-group">
              <label className="form-label" htmlFor="u-edit-email">
                Email untuk masuk <span className="required">*</span>
              </label>
              <input id="u-edit-email" type="email" className="form-input" autoComplete="off" placeholder="nama@email.com"
                value={form.email} onChange={field('email')} aria-describedby="u-edit-email-hint" />
              <p className="field-hint" id="u-edit-email-hint">
                {isSelfEdit
                  ? 'Email login Anda sendiri. Setelah diganti, masuk dengan email baru dan kata sandi yang sama.'
                  : 'Setelah diganti, pengguna masuk dengan email baru dan kata sandi yang sama.'}
              </p>
            </div>
            {errorBox}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={closeDialog} disabled={saving}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan perubahan'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog?.type === 'password' && (
        <Dialog
          size="sm"
          title="Atur ulang kata sandi"
          subtitle={`${dialog.user.name} · ${dialog.user.email}`}
          onClose={closeDialog}
        >
          <form onSubmit={handlePassword} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="u-reset">
                Kata sandi baru
              </label>
              <NewPasswordField id="u-reset" value={form.password} onChange={field('password')} />
              <p className="field-hint" id="u-reset-hint">
                Minimal 6 karakter. Pengguna akan keluar dari semua perangkat dan harus masuk dengan kata sandi ini.
              </p>
            </div>
            {errorBox}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={closeDialog} disabled={saving}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan kata sandi'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog?.type === 'status' && (
        <Dialog
          size="sm"
          title={dialog.user.isActive ? 'Nonaktifkan akun?' : 'Aktifkan akun?'}
          onClose={closeDialog}
        >
          <p className="dialog-text">
            {dialog.user.isActive ? (
              <>
                <strong>{dialog.user.name}</strong> tidak bisa masuk lagi dan langsung keluar dari semua perangkat.
                Riwayat pengaduannya tetap tersimpan, dan akun bisa diaktifkan kembali kapan saja.
              </>
            ) : (
              <>
                <strong>{dialog.user.name}</strong> bisa masuk lagi dengan kata sandi terakhirnya.
              </>
            )}
          </p>
          {errorBox}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={closeDialog} disabled={saving} autoFocus>
              Batal
            </button>
            <button
              type="button"
              className={`btn ${dialog.user.isActive ? 'btn-danger-solid' : 'btn-primary'}`}
              onClick={handleStatus}
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : dialog.user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </div>
        </Dialog>
      )}

      {dialog?.type === 'delete' && (
        <Dialog
          size="sm"
          title={dialog.user.requestCount > 0 ? 'Akun tidak bisa dihapus' : 'Hapus akun?'}
          onClose={closeDialog}
        >
          {dialog.user.requestCount > 0 ? (
            <>
              <p className="dialog-text">
                <strong>{dialog.user.name}</strong> punya {dialog.user.requestCount} pengaduan. Menghapus akun akan ikut
                menghapus seluruh riwayat pengaduannya. Nonaktifkan akun ini agar ia tidak bisa masuk lagi, sementara
                datanya tetap tersimpan.
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={closeDialog} autoFocus>
                  Tutup
                </button>
                {dialog.user.isActive && (
                  <button type="button" className="btn btn-danger-solid" onClick={() => openStatus(dialog.user)}>
                    Nonaktifkan akun
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="dialog-text">
                Akun <strong>{dialog.user.name}</strong> ({dialog.user.email}) beserta profil dan notifikasinya akan
                dihapus permanen dan tidak bisa dikembalikan. Email ini bisa didaftarkan ulang setelahnya.
              </p>
              {errorBox}
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={closeDialog} disabled={saving} autoFocus>
                  Batal
                </button>
                <button type="button" className="btn btn-danger-solid" onClick={handleDelete} disabled={saving}>
                  {saving ? 'Menghapus...' : 'Hapus permanen'}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </section>
  );
}
