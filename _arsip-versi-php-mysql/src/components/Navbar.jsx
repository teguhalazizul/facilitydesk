import React from 'react';
import { LogOut } from 'lucide-react';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

export default function Navbar({
  currentUser,
  onLogout,
}) {
  return (
    <header className="navbar-wrapper">
      <div className="navbar-container">
        {/* Brand PLN Batam */}
        <div className="brand-section">
          <div className="brand-logo">
            <img src={plnLogo} alt="PLN Batam" className="brand-logo-img" />
          </div>
          <div>
            <span className="brand-title">FacilityDesk</span>
            <div className="brand-subtitle">Sistem Pengaduan & Fasilitas Gedung PT PLN Batam</div>
          </div>
        </div>

        {/* User Profile & Actions */}
        <div className="navbar-right">

          {/* User Profile Badge */}
          {currentUser && (
            <div className="user-profile-badge">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="user-avatar"
              />
              <div className="user-info-text">
                <div className="user-name">{currentUser.name}</div>
                <div className="user-role-label">
                  {currentUser.role === 'admin' ? '🛡️ Admin Sarpras' : '👤 Staf Pegawai'}
                </div>
              </div>

              {/* Logout Button */}
              <button
                type="button"
                className="btn btn-secondary btn-sm logout-btn"
                onClick={onLogout}
                title="Keluar dari Akun (Logout)"
              >
                <LogOut size={14} />
                <span className="logout-text">Keluar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
