import { useEffect } from 'react';

// Tutup dialog dengan tombol Escape selama dialog terbuka
export default function useEscapeKey(active, onClose) {
  useEffect(() => {
    if (!active) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [active, onClose]);
}
