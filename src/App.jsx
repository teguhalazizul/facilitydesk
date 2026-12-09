import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar';
import Toast from './components/Toast';
import EmployeeView from './views/EmployeeView';
import AdminView from './views/AdminView';
import LoginView from './views/LoginView';
import RegisterView from './views/RegisterView';
import ProfileView from './views/ProfileView';
import { apiService, authService } from './services/api';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { X } from 'lucide-react';
import useEscapeKey from './hooks/useEscapeKey';
import './App.css';

// Pilih teknisi default berdasarkan kategori kerusakan
function pickDefaultTechnician(category, technicians) {
  const keywords = {
    ac: ['ac', 'pendingin'],
    listrik: ['listrik'],
    jaringan: ['jaringan', 'it'],
    sanitasi: ['plumbing', 'sanitasi', 'bangunan'],
    mebel: ['sipil', 'sarana', 'bangunan'],
    proyektor: ['multimedia', 'audio'],
  }[category] || [];

  return (
    technicians.find((t) => keywords.some((k) => t.specialty?.toLowerCase().includes(k))) ||
    technicians[0] ||
    null
  );
}

const getPageFromUrl = () => {
  const path = window.location.pathname.toLowerCase();
  if (path.includes('/register')) return 'register';
  return 'login';
};

const isProfileUrl = () => window.location.pathname.toLowerCase().startsWith('/profil');

export default function App() {
  // Pengguna yang sedang login (profil dari tabel profiles)
  const [currentUser, setCurrentUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Data dari Supabase
  const [requests, setRequests] = useState([]);
  const [master, setMaster] = useState({
    categories: [],
    locations: [],
    technicians: [],
    specialties: [],
  });
  const [loadingData, setLoadingData] = useState(false);

  // UI
  const [toast, setToast] = useState(null);
  const [viewPhotoUrl, setViewPhotoUrl] = useState(null);
  const [authPage, setAuthPage] = useState(getPageFromUrl);
  // Halaman setelah login: dashboard atau profil
  const [showProfile, setShowProfile] = useState(isProfileUrl);
  // Tiket yang dibuka dari notifikasi; nonce membuat klik ulang tetap terbaca
  const [focusRequest, setFocusRequest] = useState(null);
  const toastTimer = useRef(null);
  const closePhoto = useCallback(() => setViewPhotoUrl(null), []);
  useEscapeKey(Boolean(viewPhotoUrl), closePhoto);

  const showToast = useCallback((message, type = 'success') => {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  // ---------------- NAVIGASI HALAMAN AUTH ----------------
  const navigateTo = (page) => {
    setAuthPage(page);
    const targetPath = page === 'register' ? '/register' : '/login';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      setAuthPage(getPageFromUrl());
      setShowProfile(isProfileUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // ---------------- SESI LOGIN ----------------
  useEffect(() => {
    let active = true;

    // Pulihkan sesi yang tersimpan saat halaman dibuka ulang
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session?.user) {
        try {
          const profile = await authService.getProfile(data.session.user.id);
          if (active) setCurrentUser(profile);
        } catch {
          await authService.signOut();
        }
      }
      if (active) setCheckingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setCurrentUser(null);
        setRequests([]);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // ---------------- MEMUAT DATA ----------------
  // Bergantung pada ID saja, supaya menyimpan profil tidak memuat ulang semua data
  const currentUserId = currentUser?.id;
  const loadRequests = useCallback(async () => {
    try {
      setRequests(await apiService.getRequests());
    } catch (err) {
      showToast(`Gagal memuat pengaduan: ${err.message}`, 'error');
    }
  }, [showToast]);

  const loadMaster = useCallback(async () => {
    try {
      const data = await apiService.getMasterData();
      setMaster(data);
    } catch (err) {
      showToast(`Gagal memuat data master: ${err.message}`, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    if (!currentUserId) return undefined;

    setLoadingData(true);
    Promise.all([loadRequests(), loadMaster()]).finally(() => setLoadingData(false));

    // Realtime: muat ulang otomatis bila ada perubahan dari pengguna lain
    let timer;
    const unsubscribe = apiService.subscribeToRequests(() => {
      clearTimeout(timer);
      timer = setTimeout(loadRequests, 400);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [currentUserId, loadRequests, loadMaster]);

  // ---------------- LOGIN / LOGOUT ----------------
  const handleLoginSuccess = (profile) => {
    setCurrentUser(profile);
    setShowProfile(false);
    const target = profile.role === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== target) window.history.pushState({}, '', target);
  };

  const dashboardPath = currentUser?.role === 'admin' ? '/admin' : '/';
  const openProfile = () => {
    setShowProfile(true);
    if (window.location.pathname !== '/profil') window.history.pushState({}, '', '/profil');
    window.scrollTo(0, 0);
  };
  const openDashboard = () => {
    setShowProfile(false);
    if (window.location.pathname !== dashboardPath) window.history.pushState({}, '', dashboardPath);
    window.scrollTo(0, 0);
  };

  const handleOpenNotification = (n) => {
    if (showProfile) openDashboard();
    if (n.requestId) setFocusRequest({ id: n.requestId, nonce: Date.now() });
  };

  const handleLogout = async () => {
    await authService.signOut();
    setCurrentUser(null);
    setShowProfile(false);
    navigateTo('login');
  };

  // Jalankan aksi ke database, tampilkan notifikasi, lalu muat ulang data
  const runAction = async (action, successMessage) => {
    try {
      const result = await action();
      if (successMessage) showToast(typeof successMessage === 'function' ? successMessage(result) : successMessage);
      await loadRequests();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  };

  // ---------------- AKSI PEGAWAI ----------------
  const handleCreateRequest = (data) =>
    runAction(
      () => apiService.createRequest(currentUser.id, data),
      (ticketNo) => `Pengaduan ${ticketNo} berhasil dikirim.`
    );

  const handleCancelRequest = (id) => {
    if (!window.confirm('Apakah Anda yakin ingin membatalkan pengaduan ini?')) return Promise.resolve(false);
    return runAction(() => apiService.cancelRequest(id), 'Pengaduan berhasil dibatalkan.');
  };

  const handleSubmitFeedback = (id, rating, comment) =>
    runAction(() => apiService.submitFeedback(id, rating, comment), 'Terima kasih atas penilaian Anda!');

  // ---------------- AKSI ADMIN: PENGADUAN ----------------
  const handleAcceptRequest = (id) => {
    const req = requests.find((r) => r.id === id);
    const tech = pickDefaultTechnician(req?.category, master.technicians);
    if (!tech) {
      showToast('Belum ada data teknisi. Tambahkan teknisi terlebih dahulu.', 'error');
      return Promise.resolve(false);
    }
    return runAction(
      () => apiService.acceptRequest(id, tech.id),
      `Pengaduan diterima dan ditugaskan ke ${tech.name}.`
    );
  };

  const handleRejectRequest = (id) => {
    const reason = window.prompt(
      'Alasan penolakan pengaduan:',
      'Fasilitas bukan merupakan aset kantor / deskripsi kurang spesifik'
    );
    if (reason === null) return Promise.resolve(false);
    return runAction(() => apiService.rejectRequest(id, reason.trim() || '-'), 'Pengaduan ditolak.');
  };

  const handleAssignTechnician = (id, tech) =>
    runAction(() => apiService.assignTechnician(id, tech.id), `Teknisi ${tech.name} berhasil ditugaskan.`);

  const handleUpdateStatus = (id, status) =>
    runAction(() => apiService.updateStatus(id, status), 'Status pengerjaan diperbarui.');

  const handleAddAdminNotes = (id, notes) =>
    runAction(() => apiService.addNotes(id, notes), 'Catatan admin disimpan.');

  const handleCloseTicket = (id, notes) =>
    runAction(() => apiService.closeTicket(id, notes), 'Tiket resmi diselesaikan dan ditutup.');

  // ---------------- AKSI ADMIN: DATA MASTER ----------------
  const runMasterAction = async (action, successMessage) => {
    try {
      await action();
      showToast(successMessage);
      await loadMaster();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  };

  const masterActions = {
    addCategory: (data) => runMasterAction(() => apiService.addCategory(data), `Kategori "${data.name}" ditambahkan.`),
    updateCategory: async (id, data) => {
      const ok = await runMasterAction(() => apiService.updateCategory(id, data), 'Kategori diperbarui.');
      if (ok) await loadRequests();
      return ok;
    },
    deleteCategory: (cat) => runMasterAction(() => apiService.deleteCategory(cat.id), `Kategori "${cat.name}" dihapus.`),
    addLocation: (name) => runMasterAction(() => apiService.addLocation(name), `Lokasi "${name}" ditambahkan.`),
    updateLocation: (id, name) => runMasterAction(() => apiService.updateLocation(id, name), 'Nama lokasi diperbarui.'),
    deleteLocation: (loc) => runMasterAction(() => apiService.deleteLocation(loc.id), `Lokasi "${loc.name}" dihapus.`),
    addSpecialty: (name) => runMasterAction(() => apiService.addSpecialty(name), `Spesialisasi "${name}" ditambahkan.`),
    deleteSpecialty: (spec) =>
      runMasterAction(() => apiService.deleteSpecialty(spec.id), `Spesialisasi "${spec.name}" dihapus.`),
    addTechnician: async (data) => {
      if (!master.specialties.some((s) => s.name === data.specialty)) {
        await apiService.addSpecialty(data.specialty).catch(() => {});
      }
      return runMasterAction(() => apiService.addTechnician(data), `Teknisi "${data.name}" didaftarkan.`);
    },
    updateTechnician: async (id, data) => {
      if (!master.specialties.some((s) => s.name === data.specialty)) {
        await apiService.addSpecialty(data.specialty).catch(() => {});
      }
      const ok = await runMasterAction(() => apiService.updateTechnician(id, data), `Data teknisi "${data.name}" diperbarui.`);
      if (ok) await loadRequests();
      return ok;
    },
    deleteTechnician: async (tech) => {
      const ok = await runMasterAction(() => apiService.deleteTechnician(tech.id), `Teknisi "${tech.name}" dihapus.`);
      if (ok) await loadRequests();
      return ok;
    },
  };

  // ---------------- TAMPILAN ----------------
  if (!isSupabaseConfigured) {
    return (
      <div className="setup-screen">
        <div className="card setup-card">
          <h2>Konfigurasi Supabase Belum Diisi</h2>
          <p>
            Salin file <code>.env.example</code> menjadi <code>.env</code>, isi <code>VITE_SUPABASE_URL</code> dan{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> dari Supabase Dashboard &gt; Project Settings &gt; API, lalu jalankan
            ulang <code>npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }

  if (checkingSession) {
    return (
      <div className="setup-screen">
        <div className="spinner-lg" />
        <p style={{ color: 'var(--slate-500)', marginTop: '14px' }}>Memuat sesi...</p>
      </div>
    );
  }

  // Belum login: tampilkan halaman auth sesuai URL
  if (!currentUser) {
    if (authPage === 'register') {
      return <RegisterView onGoToLogin={() => navigateTo('login')} />;
    }
    return <LoginView onLoginSuccess={handleLoginSuccess} onGoToRegister={() => navigateTo('register')} />;
  }

  const isPegawai = currentUser.role === 'pegawai';

  return (
    <div className="app-wrapper">
      <Navbar
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenProfile={openProfile}
        profileActive={showProfile}
        onOpenNotification={handleOpenNotification}
      />

      <main className="main-container">
        {showProfile ? (
          <ProfileView
            key={currentUser.id}
            currentUser={currentUser}
            onProfileUpdated={setCurrentUser}
            onBack={openDashboard}
            showToast={showToast}
          />
        ) : (
          <>
            <div className="page-intro">
              <div>
                <h1>Halo, {currentUser.name}</h1>
                <p>
                  {isPegawai
                    ? 'Laporkan kerusakan fasilitas dan pantau perbaikannya di sini.'
                    : 'Verifikasi pengaduan masuk, tugaskan teknisi, dan tutup tiket yang sudah selesai.'}
                </p>
              </div>
              {loadingData && (
                <span className="page-intro-loading" role="status">
                  <span className="spinner-sm dark" aria-hidden="true" /> Memuat data...
                </span>
              )}
            </div>

            {isPegawai ? (
              <EmployeeView
                requests={requests}
                categories={master.categories}
                locations={master.locations.map((l) => l.name)}
                onCreateRequest={handleCreateRequest}
                onCancelRequest={handleCancelRequest}
                onSubmitFeedback={handleSubmitFeedback}
                onViewPhoto={setViewPhotoUrl}
                focusRequest={focusRequest}
              />
            ) : (
              <AdminView
                requests={requests}
                locations={master.locations}
                categories={master.categories}
                focusRequest={focusRequest}
                technicians={master.technicians}
                specialties={master.specialties}
                masterActions={masterActions}
                currentUserId={currentUser.id}
                onSelfUpdated={async () => setCurrentUser(await authService.getProfile(currentUser.id))}
                onAcceptRequest={handleAcceptRequest}
                onRejectRequest={handleRejectRequest}
                onAssignTechnician={handleAssignTechnician}
                onUpdateStatus={handleUpdateStatus}
                onAddAdminNotes={handleAddAdminNotes}
                onCloseTicket={handleCloseTicket}
                onViewPhoto={setViewPhotoUrl}
              />
            )}
          </>
        )}
      </main>

      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* Modal foto ukuran penuh */}
      {viewPhotoUrl && (
        <div className="modal-overlay" onClick={closePhoto}>
          <div className="photo-modal" role="dialog" aria-modal="true" aria-label="Foto kerusakan" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="photo-modal-close" onClick={closePhoto} aria-label="Tutup foto" autoFocus>
              <X size={20} aria-hidden="true" />
            </button>
            <img src={viewPhotoUrl} alt="Foto kondisi fasilitas yang dilaporkan" />
          </div>
        </div>
      )}
    </div>
  );
}
