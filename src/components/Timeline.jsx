import React from 'react';
import { STATUS_LIST, formatDateTime } from '../data/initialData';

// Riwayat perjalanan tiket: kapan diajukan, diterima, dikerjakan, selesai
export default function Timeline({ items = [] }) {
  if (items.length === 0) {
    return <p className="timeline-empty">Belum ada riwayat aktivitas.</p>;
  }

  return (
    <ol className="timeline">
      {items.map((item, idx) => {
        const info = STATUS_LIST[item.status] || { label: item.status, color: 'slate' };
        return (
          <li key={item.id ?? idx} className={`timeline-item tl-${info.color}`}>
            <span className="timeline-dot" />
            <div className="timeline-body">
              <div className="timeline-head">
                <span className="timeline-status">{info.label}</span>
                <span className="timeline-time">{formatDateTime(item.time)}</span>
              </div>
              <p className="timeline-note">{item.note}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
