import React, { useCallback, useEffect, useState } from 'react';
import { Send, RefreshCw } from 'lucide-react';
import { settingsService } from '../services/api';
import { formatDateTime } from '../data/initialData';

const EMPTY = {
  wa_enabled: false,
  wa_sender: '',
  fonnte_token: '',
  email_enabled: false,
  smtp_host: 'smtp.gmail.com',
  smtp_port: 465,
  smtp_user: '',
  smtp_pass: '',
  mail_from_name: '',
  app_url: '',
  test_mode: true,
  test_wa: '',
  test_email: '',
};

const EVENT_LABEL = {
  NEW_REQUEST: 'Pengaduan baru',
  ASSIGNED: 'Penugasan teknisi',
  COMPLETED: 'Pengaduan selesai',
  REJECTED: 'Pengaduan ditolak',
  TEST: 'Pesan uji',
};

const STATUS_LABEL = { pending: 'Antre', sending: 'Mengirim', sent: 'Terkirim', failed: 'Gagal' };

function Toggle({ id, checked, onChange, label, hint }) {
  return (
    <div className="toggle-row">
      <input id={id} type="checkbox" className="toggle-input" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id} className="toggle-label">
        <span className="toggle-title">{label}</span>
        {hint && <span className="toggle-hint">{hint}</span>}
      </label>
    </div>
  );
}

export default function SettingsView({ onNotice }) {
  const [form, setForm] = useState(EMPTY);
  const [secretsSet, setSecretsSet] = useState({ token: false, pass: false });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [log, setLog] = useState([]);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setInput = (key) => (e) => set(key)(e.target.value);

  const loadSettings = useCallback(async () => {
    try {
      const s = await settingsService.get();
      setForm({ ...EMPTY, ...s, fonnte_token: '', smtp_pass: '' });
      setSecretsSet({ token: s.has_fonnte_token, pass: s.has_smtp_pass });
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLog = useCallback(async () => {
    try {
      setLog(await settingsService.listOutbound(30));
    } catch {
      /* riwayat tidak wajib tampil */
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadLog();
    let timer;
    const unsubscribe = settingsService.subscribeOutbound(() => {
      clearTimeout(timer);
      timer = setTimeout(loadLog, 300);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [loadSettings, loadLog]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.test_mode && !form.test_wa.trim() && !form.test_email.trim()) {
      onNotice('Mode uji aktif: isi minimal satu tujuan uji (WhatsApp atau email).', 'error');
      return;
    }
    setSaving(true);
    try {
      await settingsService.update({ ...form, smtp_port: Number(form.smtp_port) || 465 });
      await loadSettings();
      onNotice('Pengaturan notifikasi disimpan.');
    } catch (err) {
      onNotice(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const count = await settingsService.sendTest();
      onNotice(`${count} pesan uji masuk antrean. Lihat statusnya di Riwayat pengiriman.`);
      await loadLog();
    } catch (err) {
      onNotice(err.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <section className="admin-tab-pane">
        <div className="state-box">
          <span className="spinner-sm dark" aria-hidden="true" />
          <p>Memuat pengaturan...</p>
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="admin-tab-pane">
        <div className="state-box">
          <h3>Pengaturan gagal dimuat</h3>
          <p>{loadError}</p>
          <button type="button" className="btn btn-secondary" onClick={loadSettings}>
            Coba lagi
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-tab-pane" aria-labelledby="pengaturan-title">
      <div className="section-head">
        <div>
          <h2 id="pengaturan-title">Pengaturan notifikasi</h2>
          <p>Pesan WhatsApp dan email otomatis untuk admin, teknisi, dan pegawai.</p>
        </div>
      </div>

      <div className="panel settings-rules">
        <h3>Kapan pesan dikirim</h3>
        <ul>
          <li><strong>Pengaduan masuk</strong> ke admin sarpras.</li>
          <li><strong>Teknisi ditugaskan atau diganti</strong> ke teknisi tersebut.</li>
          <li><strong>Pengaduan selesai atau ditolak</strong> ke pegawai pelapor.</li>
        </ul>
      </div>

      <form onSubmit={handleSave} className="settings-form">
        <fieldset className="panel settings-panel">
          <legend>WhatsApp (Fonnte)</legend>
          <Toggle id="wa-enabled" checked={form.wa_enabled} onChange={set('wa_enabled')} label="Kirim notifikasi WhatsApp" />
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="wa-sender">Nomor WhatsApp pengirim</label>
              <input id="wa-sender" type="tel" className="form-input" placeholder="08xx" value={form.wa_sender} onChange={setInput('wa_sender')} aria-describedby="wa-sender-hint" />
              <p className="field-hint" id="wa-sender-hint">Nomor yang tersambung di perangkat Fonnte. Hanya sebagai keterangan.</p>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="fonnte-token">Token Fonnte</label>
              <input
                id="fonnte-token"
                type="password"
                className="form-input"
                autoComplete="off"
                placeholder={secretsSet.token ? 'Tersimpan. Isi hanya untuk mengganti' : 'Belum diisi'}
                value={form.fonnte_token}
                onChange={setInput('fonnte_token')}
                aria-describedby="fonnte-hint"
              />
              <p className="field-hint" id="fonnte-hint">Dari dashboard Fonnte, menu Device, tombol Token.</p>
            </div>
          </div>
        </fieldset>

        <fieldset className="panel settings-panel">
          <legend>Email (SMTP)</legend>
          <Toggle id="email-enabled" checked={form.email_enabled} onChange={set('email_enabled')} label="Kirim notifikasi email" />
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="smtp-host">Server SMTP</label>
              <input id="smtp-host" type="text" className="form-input" value={form.smtp_host} onChange={setInput('smtp_host')} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="smtp-port">Port</label>
              <input id="smtp-port" type="number" min="1" max="65535" className="form-input" value={form.smtp_port} onChange={setInput('smtp_port')} aria-describedby="smtp-port-hint" />
              <p className="field-hint" id="smtp-port-hint">Gunakan 465 (SSL). Port 587 diblokir oleh server pengirim.</p>
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="smtp-user">Email pengirim</label>
              <input id="smtp-user" type="email" className="form-input" autoComplete="off" value={form.smtp_user} onChange={setInput('smtp_user')} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="smtp-pass">Kata sandi aplikasi</label>
              <input
                id="smtp-pass"
                type="password"
                className="form-input"
                autoComplete="new-password"
                placeholder={secretsSet.pass ? 'Tersimpan. Isi hanya untuk mengganti' : 'Belum diisi'}
                value={form.smtp_pass}
                onChange={setInput('smtp_pass')}
                aria-describedby="smtp-pass-hint"
              />
              <p className="field-hint" id="smtp-pass-hint">
                Untuk Gmail, gunakan App Password 16 karakter (Akun Google, Keamanan, Sandi aplikasi), bukan kata sandi login.
              </p>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="mail-from">Nama pengirim</label>
            <input id="mail-from" type="text" className="form-input" value={form.mail_from_name} onChange={setInput('mail_from_name')} />
          </div>
        </fieldset>

        <fieldset className="panel settings-panel">
          <legend>Link aplikasi dan mode uji</legend>
          <div className="form-group">
            <label className="form-label" htmlFor="app-url">Link aplikasi</label>
            <input id="app-url" type="url" className="form-input" placeholder="https://facilitydesk.vercel.app" value={form.app_url} onChange={setInput('app_url')} aria-describedby="app-url-hint" />
            <p className="field-hint" id="app-url-hint">Ditambahkan di akhir pesan agar penerima bisa langsung membuka aplikasi.</p>
          </div>
          <Toggle
            id="test-mode"
            checked={form.test_mode}
            onChange={set('test_mode')}
            label="Mode uji"
            hint="Semua pesan dialihkan ke tujuan uji di bawah, tidak ke admin, teknisi, atau pegawai yang sebenarnya."
          />
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="test-wa">WhatsApp tujuan uji</label>
              <input id="test-wa" type="tel" className="form-input" placeholder="08xx" value={form.test_wa} onChange={setInput('test_wa')} disabled={!form.test_mode} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="test-email">Email tujuan uji</label>
              <input id="test-email" type="email" className="form-input" value={form.test_email} onChange={setInput('test_email')} disabled={!form.test_mode} />
            </div>
          </div>
        </fieldset>

        <div className="settings-actions">
          <button type="button" className="btn btn-secondary" onClick={handleTest} disabled={testing || saving}>
            <Send size={16} aria-hidden="true" /> {testing ? 'Mengirim...' : 'Kirim pesan uji'}
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
          </button>
        </div>
      </form>

      <div className="report-subhead settings-log-head">
        <div>
          <h3>Riwayat pengiriman</h3>
          <p>30 pesan terakhir. Status berubah otomatis setelah pesan diproses.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadLog}>
          <RefreshCw size={14} aria-hidden="true" /> Muat ulang
        </button>
      </div>
      <div className="panel table-panel">
        <table className="master-table">
          <thead>
            <tr>
              <th scope="col">Waktu</th>
              <th scope="col">Kejadian</th>
              <th scope="col">Kanal</th>
              <th scope="col">Penerima</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {log.length === 0 ? (
              <tr>
                <td colSpan={5} className="table-empty">
                  Belum ada pesan. Aktifkan WhatsApp atau email, simpan, lalu tekan Kirim pesan uji.
                </td>
              </tr>
            ) : (
              log.map((m) => (
                <tr key={m.id}>
                  <td>{formatDateTime(m.created_at)}</td>
                  <td>
                    <span className="cell-strong">{EVENT_LABEL[m.event] || m.event}</span>
                    <span className="cell-sub">{m.subject}</span>
                  </td>
                  <td>{m.channel === 'wa' ? 'WhatsApp' : 'Email'}</td>
                  <td>
                    {m.recipient_name || '-'}
                    <span className="cell-sub">
                      {m.target}
                      {m.original_target && m.original_target !== m.target && ` (asli: ${m.original_target})`}
                    </span>
                  </td>
                  <td className="cell-wrap-sm">
                    <span className={`send-pill ${m.status}`}>{STATUS_LABEL[m.status] || m.status}</span>
                    {m.error && <span className="cell-sub send-error">{m.error}</span>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
