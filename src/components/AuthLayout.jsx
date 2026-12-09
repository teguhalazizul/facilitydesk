import React from 'react';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

// Kerangka halaman login & daftar: panel identitas di kiri, form di kanan.
export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <div className="auth-shell">
        <aside className="auth-brand">
          <div className="auth-logo-plate">
            <img src={plnLogo} alt="PLN Batam" width="637" height="391" className="auth-logo" />
          </div>

          <h1 className="auth-wordmark">FacilityDesk</h1>
          <p className="auth-lead">
            Laporan kerusakan fasilitas gedung kantor PT PLN Batam, dari pengaduan sampai perbaikan selesai.
          </p>

          <ol className="auth-flow">
            <li>
              <strong>Laporkan</strong>
              <span>Pilih kategori dan ruangan, tulis kendalanya, lampirkan foto.</span>
            </li>
            <li>
              <strong>Pantau</strong>
              <span>Lihat teknisi yang ditugaskan dan setiap perubahan status tiket.</span>
            </li>
            <li>
              <strong>Nilai</strong>
              <span>Beri penilaian setelah perbaikan selesai.</span>
            </li>
          </ol>

          <p className="auth-footnote">PT PLN Batam · Sarana dan Prasarana Gedung</p>
        </aside>

        <main className="auth-main">{children}</main>
      </div>
    </div>
  );
}
