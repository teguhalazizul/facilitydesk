import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { STATUS_LIST, formatDate, formatDateTime } from '../data/initialData';
import { buildXlsx, downloadBlob } from '../lib/xlsx';

const STATUS_ORDER = ['PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED'];

// Tanggal lokal dalam format YYYY-MM-DD (dipakai input type="date")
const toInputDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function presetRange(id) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (id) {
    case 'this-month':
      return { from: toInputDate(new Date(y, m, 1)), to: toInputDate(new Date(y, m + 1, 0)) };
    case 'last-month':
      return { from: toInputDate(new Date(y, m - 1, 1)), to: toInputDate(new Date(y, m, 0)) };
    case 'last-3':
      return { from: toInputDate(new Date(y, m - 2, 1)), to: toInputDate(new Date(y, m + 1, 0)) };
    case 'this-year':
      return { from: toInputDate(new Date(y, 0, 1)), to: toInputDate(new Date(y, 11, 31)) };
    default:
      return { from: '', to: '' };
  }
}

const PRESETS = [
  { id: 'this-month', label: 'Bulan ini' },
  { id: 'last-month', label: 'Bulan lalu' },
  { id: 'last-3', label: '3 bulan terakhir' },
  { id: 'this-year', label: 'Tahun ini' },
  { id: 'all', label: 'Semua' },
];

// Durasi dalam jam -> teks singkat, contoh "1 hari 4 jam", "3 jam", "25 menit"
function formatDuration(hours) {
  if (hours === null || hours === undefined || Number.isNaN(hours)) return '-';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} menit`;
  if (hours < 24) return `${Math.round(hours)} jam`;
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours - days * 24);
  return rest > 0 ? `${days} hari ${rest} jam` : `${days} hari`;
}

// Waktu tiket selesai: dari timeline COMPLETED, cadangan updatedAt
function completedAt(req) {
  const entry = [...req.timeline].reverse().find((t) => t.status === 'COMPLETED');
  return entry ? entry.time : req.updatedAt;
}

const resolutionHours = (req) => (new Date(completedAt(req)) - new Date(req.createdAt)) / 3600000;

const average = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

const formatRating = (v) => (v === null ? '-' : v.toFixed(1).replace('.', ','));

// Satu baris batang horizontal. Angka selalu tertulis, batang hanya pembanding.
function BarRow({ label, value, max, note }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <li className="bar-row">
      <span className="bar-label">{label}</span>
      <span className="bar-track" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${value > 0 ? Math.max(pct, 1.5) : 0}%` }} />
      </span>
      <span className="bar-value">
        {value}
        {note && <span className="bar-note"> {note}</span>}
      </span>
    </li>
  );
}

export default function ReportView({ requests, categories = [], technicians = [] }) {
  const [preset, setPreset] = useState('this-month');
  const [range, setRange] = useState(() => presetRange('this-month'));

  const choosePreset = (id) => {
    setPreset(id);
    setRange(presetRange(id));
  };
  const changeDate = (key, value) => {
    setPreset('custom');
    setRange((r) => ({ ...r, [key]: value }));
  };

  const rangeInvalid = range.from && range.to && range.from > range.to;

  const report = useMemo(() => {
    const inRange = requests.filter((r) => {
      const day = toInputDate(new Date(r.createdAt));
      return (!range.from || day >= range.from) && (!range.to || day <= range.to);
    });

    const completed = inRange.filter((r) => r.status === 'COMPLETED');
    const rated = inRange.filter((r) => r.rating);
    const durations = completed.map(resolutionHours).filter((h) => h >= 0);

    const byStatus = STATUS_ORDER.map((s) => ({
      id: s,
      label: STATUS_LIST[s].label,
      count: inRange.filter((r) => r.status === s).length,
    }));

    // Kategori: termasuk kategori yang sudah dihapus tetapi masih punya data
    const catMap = new Map(categories.map((c) => [c.id, { label: c.name, count: 0 }]));
    inRange.forEach((r) => {
      if (!catMap.has(r.category)) catMap.set(r.category, { label: r.categoryName, count: 0 });
      catMap.get(r.category).count += 1;
    });
    const byCategory = [...catMap.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    const locMap = new Map();
    inRange.forEach((r) => locMap.set(r.location, (locMap.get(r.location) || 0) + 1));
    const byLocation = [...locMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    const byTechnician = technicians
      .map((t) => {
        const mine = inRange.filter((r) => r.assignedTechnician?.id === t.id);
        const done = mine.filter((r) => r.status === 'COMPLETED');
        const ratings = done.filter((r) => r.rating).map((r) => r.rating);
        return {
          id: t.id,
          name: t.name,
          specialty: t.specialty,
          assigned: mine.length,
          active: mine.filter((r) => r.status === 'ACCEPTED' || r.status === 'IN_PROGRESS').length,
          done: done.length,
          avgHours: average(done.map(resolutionHours).filter((h) => h >= 0)),
          avgRating: average(ratings),
          ratingCount: ratings.length,
        };
      })
      .sort((a, b) => b.done - a.done || b.assigned - a.assigned || a.name.localeCompare(b.name));

    return {
      rows: inRange,
      total: inRange.length,
      completed: completed.length,
      avgHours: average(durations),
      avgRating: average(rated.map((r) => r.rating)),
      ratedCount: rated.length,
      byStatus,
      byCategory,
      byLocation,
      byTechnician,
    };
  }, [requests, categories, technicians, range]);

  const periodText =
    range.from || range.to
      ? `${range.from ? formatDate(range.from) : 'awal'} s.d. ${range.to ? formatDate(range.to) : 'sekarang'}`
      : 'Semua waktu';

  const completedPct = report.total ? Math.round((report.completed / report.total) * 100) : 0;
  const maxStatus = Math.max(0, ...report.byStatus.map((s) => s.count));
  const maxCategory = Math.max(0, ...report.byCategory.map((s) => s.count));
  const maxLocation = Math.max(0, ...report.byLocation.map((s) => s.count));

  const handleExport = () => {
    const summary = [
      { title: 'Rekap Pengaduan Fasilitas - FacilityDesk PT PLN Batam' },
      ['Periode', periodText],
      ['Dibuat', formatDateTime(new Date())],
      [],
      { header: ['Ringkasan', 'Nilai'] },
      ['Total pengaduan', report.total],
      ['Selesai', report.completed],
      ['Rata-rata waktu penyelesaian', formatDuration(report.avgHours)],
      ['Rata-rata kepuasan (1-5)', report.avgRating === null ? '-' : Number(report.avgRating.toFixed(2))],
      ['Jumlah penilaian', report.ratedCount],
      [],
      { header: ['Status', 'Jumlah'] },
      ...report.byStatus.map((s) => [s.label, s.count]),
      [],
      { header: ['Kategori', 'Jumlah'] },
      ...report.byCategory.map((s) => [s.label, s.count]),
      [],
      { header: ['Lokasi', 'Jumlah'] },
      ...report.byLocation.map((s) => [s.label, s.count]),
    ];
    const techRows = [
      {
        header: ['Teknisi', 'Spesialisasi', 'Ditugaskan', 'Masih dikerjakan', 'Selesai', 'Rata-rata waktu', 'Rata-rata rating', 'Jumlah penilaian'],
      },
      ...report.byTechnician.map((t) => [
        t.name,
        t.specialty,
        t.assigned,
        t.active,
        t.done,
        formatDuration(t.avgHours),
        t.avgRating === null ? '-' : Number(t.avgRating.toFixed(2)),
        t.ratingCount,
      ]),
    ];
    const detailRows = [
      {
        header: ['No. tiket', 'Tanggal masuk', 'Pelapor', 'Kategori', 'Lokasi', 'Urgensi', 'Status', 'Teknisi', 'Selesai pada', 'Lama penyelesaian', 'Rating', 'Deskripsi'],
      },
      ...report.rows.map((r) => [
        r.ticketNo,
        formatDateTime(r.createdAt),
        r.requesterName,
        r.categoryName,
        r.location,
        r.urgency,
        STATUS_LIST[r.status]?.label || r.status,
        r.assignedTechnician?.name || '-',
        r.status === 'COMPLETED' ? formatDateTime(completedAt(r)) : '-',
        r.status === 'COMPLETED' ? formatDuration(resolutionHours(r)) : '-',
        r.rating || '-',
        r.description,
      ]),
    ];
    const blob = buildXlsx([
      { name: 'Ringkasan', rows: summary, widths: [34, 40] },
      { name: 'Kinerja Teknisi', rows: techRows, widths: [26, 30, 12, 16, 10, 18, 16, 16] },
      { name: 'Daftar Pengaduan', rows: detailRows, widths: [12, 20, 22, 24, 30, 10, 22, 22, 20, 18, 8, 60] },
    ]);
    const stamp = range.from || range.to ? `${range.from || 'awal'}_${range.to || 'sekarang'}` : 'semua';
    downloadBlob(blob, `Rekap-Pengaduan-${stamp}.xlsx`);
  };

  return (
    <section className="admin-tab-pane report" aria-labelledby="rekap-title">
      <div className="section-head">
        <div>
          <h2 id="rekap-title">Rekap pengaduan</h2>
          <p>Periode: {periodText}. Dihitung dari tanggal pengaduan masuk.</p>
        </div>
        <div className="section-head-actions no-print">
          <button type="button" className="btn btn-secondary" onClick={() => window.print()} disabled={rangeInvalid}>
            <Printer size={16} aria-hidden="true" /> Cetak / simpan PDF
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExport} disabled={rangeInvalid}>
            <Download size={16} aria-hidden="true" /> Unduh Excel
          </button>
        </div>
      </div>

      <div className="report-filter no-print">
        <div className="status-filter" role="group" aria-label="Pilih periode">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`filter-chip ${preset === p.id ? 'active' : ''}`}
              aria-pressed={preset === p.id}
              onClick={() => choosePreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="date-range">
          <label className="date-field">
            <span>Dari</span>
            <input type="date" className="form-input" value={range.from} onChange={(e) => changeDate('from', e.target.value)} />
          </label>
          <label className="date-field">
            <span>Sampai</span>
            <input type="date" className="form-input" value={range.to} onChange={(e) => changeDate('to', e.target.value)} />
          </label>
        </div>
      </div>

      {rangeInvalid ? (
        <div className="state-box">
          <h3>Rentang tanggal terbalik</h3>
          <p>Tanggal "Dari" harus sebelum tanggal "Sampai".</p>
        </div>
      ) : (
        <>
          <div className="report-stats">
            <div className="report-stat">
              <span className="report-stat-label">Total pengaduan</span>
              <span className="report-stat-value">{report.total}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Selesai</span>
              <span className="report-stat-value">{report.completed}</span>
              <span className="report-stat-note">{report.total ? `${completedPct}% dari total` : 'Belum ada data'}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Rata-rata waktu penyelesaian</span>
              <span className="report-stat-value">{formatDuration(report.avgHours)}</span>
              <span className="report-stat-note">Dari pengaduan masuk sampai tiket ditutup</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Rata-rata kepuasan</span>
              <span className="report-stat-value">
                {formatRating(report.avgRating)}
                {report.avgRating !== null && <span className="report-stat-unit"> / 5</span>}
              </span>
              <span className="report-stat-note">
                {report.ratedCount ? `Dari ${report.ratedCount} penilaian` : 'Belum ada penilaian'}
              </span>
            </div>
          </div>

          {report.total === 0 ? (
            <div className="state-box">
              <h3>Tidak ada pengaduan pada periode ini</h3>
              <p>Pilih periode lain, misalnya "Semua", untuk melihat seluruh data.</p>
            </div>
          ) : (
            <div className="report-grid">
              <div className="panel report-panel">
                <h3>Menurut status</h3>
                <ul className="bar-list">
                  {report.byStatus.map((s) => (
                    <BarRow key={s.id} label={s.label} value={s.count} max={maxStatus} />
                  ))}
                </ul>
              </div>

              <div className="panel report-panel">
                <h3>Menurut kategori</h3>
                <ul className="bar-list">
                  {report.byCategory.map((s) => (
                    <BarRow key={s.label} label={s.label} value={s.count} max={maxCategory} />
                  ))}
                </ul>
              </div>

              <div className="panel report-panel report-panel-wide">
                <h3>Menurut lokasi</h3>
                <ul className="bar-list">
                  {report.byLocation.map((s) => (
                    <BarRow key={s.label} label={s.label} value={s.count} max={maxLocation} />
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="report-subhead">
            <h3>Kinerja teknisi</h3>
            <p>Rata-rata waktu dan rating dihitung dari tiket yang sudah selesai.</p>
          </div>
          <div className="panel table-panel">
            <table className="master-table report-table">
              <thead>
                <tr>
                  <th scope="col">Teknisi</th>
                  <th scope="col" className="num">Ditugaskan</th>
                  <th scope="col" className="num">Masih dikerjakan</th>
                  <th scope="col" className="num">Selesai</th>
                  <th scope="col">Rata-rata waktu</th>
                  <th scope="col">Rata-rata rating</th>
                </tr>
              </thead>
              <tbody>
                {report.byTechnician.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="table-empty">Belum ada data teknisi.</td>
                  </tr>
                ) : (
                  report.byTechnician.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <span className="cell-strong">{t.name}</span>
                        <span className="cell-sub">{t.specialty}</span>
                      </td>
                      <td className="num">{t.assigned}</td>
                      <td className="num">{t.active}</td>
                      <td className="num">{t.done}</td>
                      <td>{formatDuration(t.avgHours)}</td>
                      <td>
                        {t.avgRating === null ? (
                          '-'
                        ) : (
                          <>
                            {formatRating(t.avgRating)} / 5 <span className="cell-sub-inline">({t.ratingCount})</span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
