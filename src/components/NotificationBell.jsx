import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { notificationService } from '../services/api';
import useEscapeKey from '../hooks/useEscapeKey';

// Waktu relatif singkat, contoh: "baru saja", "5 menit lalu", "2 hari lalu"
function timeAgo(value) {
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'baru saja';
  if (min < 60) return `${min} menit lalu`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} jam lalu`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day} hari lalu`;
  return new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function NotificationBell({ userId, onOpenItem }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef(null);

  const load = useCallback(async () => {
    try {
      setItems(await notificationService.list());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    let timer;
    const unsubscribe = notificationService.subscribe(userId, () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [userId, load]);

  // Tutup panel saat klik di luar
  useEffect(() => {
    if (!open) return undefined;
    const handleClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const close = useCallback(() => setOpen(false), []);
  useEscapeKey(open, close);

  const unread = items.filter((n) => !n.isRead).length;

  const handleOpenItem = async (n) => {
    setOpen(false);
    if (!n.isRead) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      notificationService.markRead(n.id).catch(() => load());
    }
    onOpenItem?.(n);
  };

  const handleMarkAll = async () => {
    setItems((list) => list.map((x) => ({ ...x, isRead: true })));
    try {
      await notificationService.markAllRead(userId);
    } catch {
      load();
    }
  };

  return (
    <div className="notif-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`notif-btn ${open ? 'active' : ''}`}
        aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && (
          <span className="notif-count" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-panel" role="region" aria-label="Daftar notifikasi">
          <div className="notif-head">
            <strong>Notifikasi</strong>
            {unread > 0 && (
              <button type="button" className="link-btn" onClick={handleMarkAll}>
                Tandai semua dibaca
              </button>
            )}
          </div>

          {error ? (
            <p className="notif-empty">Gagal memuat notifikasi. {error}</p>
          ) : items.length === 0 ? (
            <p className="notif-empty">Belum ada notifikasi. Perubahan status pengaduan akan muncul di sini.</p>
          ) : (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`notif-item ${n.isRead ? '' : 'unread'}`}
                    onClick={() => handleOpenItem(n)}
                  >
                    <span className="notif-title">
                      {!n.isRead && <span className="visually-hidden">Belum dibaca: </span>}
                      {n.title}
                    </span>
                    <span className="notif-msg">{n.message}</span>
                    <span className="notif-time">{timeAgo(n.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
