import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

// Kerangka dialog yang dipakai semua jendela admin.
// Fokus masuk ke dialog saat dibuka, Tab tidak keluar dari dialog,
// dan fokus kembali ke tombol pemicu saat ditutup.
// Escape ditangani oleh pemanggil lewat useEscapeKey.
export default function Dialog({ title, subtitle, onClose, size, children }) {
  const titleId = useId();
  const boxRef = useRef(null);
  // Elemen pemicu dicatat saat render pertama, sebelum autoFocus isi dialog memindahkan fokus
  const [trigger] = useState(() => document.activeElement);

  useEffect(() => {
    const box = boxRef.current;
    // Hormati autoFocus milik isi dialog; jika tidak ada, fokus ke dialog itu sendiri
    if (box && !box.contains(document.activeElement)) box.focus();

    const trapTab = (e) => {
      if (e.key !== 'Tab' || !box) return;
      const items = [...box.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', trapTab);
    return () => {
      document.removeEventListener('keydown', trapTab);
      if (trigger && document.contains(trigger)) trigger.focus();
    };
  }, [trigger]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={boxRef}
        tabIndex={-1}
        className={`modal-content ${size === 'sm' ? 'modal-sm' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3 id={titleId}>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
