import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

// Notifikasi singkat di pojok layar (berhasil / gagal)
export default function Toast({ toast, onClose }) {
  if (!toast) return null;
  const Icon = toast.type === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div className={`toast toast-${toast.type || 'success'}`} role="status">
      <Icon size={18} style={{ flexShrink: 0 }} />
      <span>{toast.message}</span>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Tutup notifikasi">
        <X size={15} />
      </button>
    </div>
  );
}
