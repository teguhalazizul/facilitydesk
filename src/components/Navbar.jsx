import React from 'react';
import { LogOut } from 'lucide-react';
import NotificationBell from './NotificationBell';
import plnLogo from '../assets/main_logo__1_-removebg-preview.png';

export default function Navbar({ currentUser, onLogout, onOpenProfile, profileActive, onOpenNotification }) {
  const roleLabel = currentUser?.role === 'admin' ? 'Admin Sarpras' : 'Pegawai';

  return (
    <header className="navbar-wrapper">
      <div className="navbar-container">
        <div className="brand-section">
          <img src={plnLogo} alt="PLN Batam" width="637" height="391" className="brand-logo-img" />
          <span className="brand-divider" aria-hidden="true" />
          <div>
            <span className="brand-title">FacilityDesk</span>
            <div className="brand-subtitle">Pengaduan fasilitas gedung</div>
          </div>
        </div>

        {currentUser && (
          <div className="navbar-right">
            <NotificationBell userId={currentUser.id} onOpenItem={onOpenNotification} />
            <button
              type="button"
              className={`user-profile-badge ${profileActive ? 'active' : ''}`}
              onClick={onOpenProfile}
              aria-label={`Profil saya: ${currentUser.name}, ${roleLabel}`}
              aria-current={profileActive ? 'page' : undefined}
            >
              {currentUser.avatar ? (
                <img src={currentUser.avatar} alt="" width="32" height="32" className="user-avatar" />
              ) : (
                <span className="user-avatar user-avatar-initial" aria-hidden="true">
                  {currentUser.name?.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="user-info-text" aria-hidden="true">
                <span className="user-name">{currentUser.name}</span>
                <span className="user-role-label">Profil saya</span>
              </span>
            </button>

            <button type="button" className="btn btn-secondary btn-sm logout-btn" onClick={onLogout}>
              <LogOut size={15} aria-hidden="true" />
              <span className="logout-text">Keluar</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
