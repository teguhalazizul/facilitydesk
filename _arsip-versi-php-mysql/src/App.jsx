import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import EmployeeView from './views/EmployeeView';
import AdminView from './views/AdminView';
import EmployeeLoginView from './views/EmployeeLoginView';
import AdminLoginView from './views/AdminLoginView';
import RegisterView from './views/RegisterView';
import { INITIAL_REQUESTS, TECHNICIANS, LOCATIONS, DEFAULT_USERS } from './data/initialData';
import { apiService } from './services/api';
import { X, Shield, User, RefreshCw, Database } from 'lucide-react';
import './App.css';

export default function App() {
  // State Autentikasi Pengguna Aktif (Pegawai / Admin)
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = localStorage.getItem('facility_desk_user');
    if (savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch (e) {
        console.error('Failed to parse saved user session:', e);
      }
    }
    return null;
  });

  // State Status Koneksi Database MySQL XAMPP
  const [isDbConnected, setIsDbConnected] = useState(false);
  const [loadingDb, setLoadingDb] = useState(false);

  // State Utama Pengaduan Fasilitas
  const [requests, setRequests] = useState(() => {
    const saved = localStorage.getItem('facility_desk_requests');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved requests:', e);
      }
    }
    return INITIAL_REQUESTS;
  });

  // State Master Lokasi (Tersimpan di localStorage)
  const [locations, setLocations] = useState(() => {
    const saved = localStorage.getItem('facility_desk_locations');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved locations:', e);
      }
    }
    return LOCATIONS;
  });

  // State Master Teknisi (Tersimpan di localStorage)
  const [technicians, setTechnicians] = useState(() => {
    const saved = localStorage.getItem('facility_desk_technicians');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved technicians:', e);
      }
    }
    return TECHNICIANS;
  });

  // Simpan data master lokasi & teknisi ke localStorage saat ada pembaruan
  useEffect(() => {
    localStorage.setItem('facility_desk_locations', JSON.stringify(locations));
  }, [locations]);

  useEffect(() => {
    localStorage.setItem('facility_desk_technicians', JSON.stringify(technicians));
  }, [technicians]);

  // Modal Preview Foto Full Size
  const [viewPhotoUrl, setViewPhotoUrl] = useState(null);

  // Helper membaca link URL browser (misal: /admin, /register, /login)
  const getPageFromUrl = () => {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/admin')) return 'admin-login';
    if (path.includes('/register')) return 'register';
    return 'employee-login';
  };

  // State Halaman Auth Sesuai Link URL
  const [authPage, setAuthPage] = useState(getPageFromUrl);

  // Fungsi navigasi yang mengubah tampilan sekaligus memperbarui link URL browser
  const navigateTo = (page) => {
    setAuthPage(page);
    let targetPath = '/login';
    if (page === 'admin-login') targetPath = '/admin';
    else if (page === 'register') targetPath = '/register';
    else targetPath = '/login';

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  // Sinkronisasi ketika pengguna menekan tombol Back / Forward di browser
  useEffect(() => {
    const handlePopState = () => {
      setAuthPage(getPageFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Fungsi Sinkronisasi Data dari MySQL XAMPP
  const loadDataFromDatabase = async () => {
    setLoadingDb(true);
    const data = await apiService.getAllData();
    if (data && data.requests) {
      setRequests(data.requests);
      setIsDbConnected(true);
      localStorage.setItem('facility_desk_requests', JSON.stringify(data.requests));
    } else {
      setIsDbConnected(false);
    }
    setLoadingDb(false);
  };

  // Muat data dari database saat aplikasi pertama kali dibuka
  useEffect(() => {
    loadDataFromDatabase();
  }, []);

  // Simpan session user ke localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('facility_desk_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('facility_desk_user');
    }
  }, [currentUser]);

  // Handler Login Berhasil
  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    if (user.role === 'admin') {
      if (window.location.pathname !== '/admin') {
        window.history.pushState({}, '', '/admin');
      }
    } else {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
    }
  };

  // Handler Logout: Redirect kembali ke halaman login masing-masing role
  const handleLogout = () => {
    const roleBefore = currentUser?.role;
    setCurrentUser(null);
    if (roleBefore === 'admin') {
      navigateTo('admin-login');
    } else {
      navigateTo('employee-login');
    }
  };

  // Handler: Pegawai Membuat Request Baru (Simpan ke MySQL)
  const handleCreateRequest = async (newReqData) => {
    const newId = `REQ-${Date.now().toString().slice(-4)}`;
    const newTicket = `#FAC-${Math.floor(1000 + Math.random() * 9000)}`;

    const newRequest = {
      id: newId,
      ticketNo: newTicket,
      category: newReqData.category,
      categoryName: newReqData.categoryName,
      location: newReqData.location,
      description: newReqData.description,
      urgency: newReqData.urgency,
      requesterName: currentUser?.name || 'Afdhal, S.Kom',
      requesterId: currentUser?.id || 'user-emp-1',
      createdAt: new Date().toISOString(),
      status: 'PENDING',
      photoUrl: newReqData.photoUrl,
      assignedTechnician: null,
      adminNotes: '',
      completionNotes: '',
      rating: null,
      feedbackComment: '',
      timeline: [
        {
          status: 'PENDING',
          time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          note: `Pengaduan diajukan oleh ${currentUser?.name || 'Pemohon'}.`,
        },
      ],
    };

    // Update state lokal seketika
    setRequests([newRequest, ...requests]);

    // Kirim ke database MySQL XAMPP jika terhubung
    await apiService.createRequest(newRequest);
    loadDataFromDatabase();
  };

  // Handler: Pegawai Membatalkan Request (Simpan ke MySQL)
  const handleCancelRequest = async (id) => {
    if (window.confirm('Apakah Anda yakin ingin membatalkan pengaduan ini?')) {
      const requesterName = currentUser?.name || 'pemohon';
      setRequests(
        requests.map((r) =>
          r.id === id
            ? {
                ...r,
                status: 'CANCELLED',
                timeline: [
                  ...r.timeline,
                  {
                    status: 'CANCELLED',
                    time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                    note: `Pengaduan dibatalkan oleh ${requesterName}.`,
                  },
                ],
              }
            : r
        )
      );

      await apiService.cancelRequest(id, requesterName);
      loadDataFromDatabase();
    }
  };

  // Handler: Pegawai Mengisi Feedback & Penilaian (Simpan ke MySQL)
  const handleSubmitFeedback = async (id, rating, feedbackComment) => {
    setRequests(
      requests.map((r) =>
        r.id === id
          ? {
              ...r,
              rating,
              feedbackComment,
            }
          : r
      )
    );

    await apiService.submitFeedback(id, rating, feedbackComment);
    loadDataFromDatabase();
  };

  // Handler: Admin Menerima Request (Simpan ke MySQL)
  const handleAcceptRequest = async (id) => {
    const targetReq = requests.find((r) => r.id === id);
    let defaultTech = technicians[0] || TECHNICIANS[0];
    if (targetReq && technicians.length > 0) {
      if (targetReq.category === 'ac') {
        defaultTech = technicians.find((t) => t.specialty?.toLowerCase().includes('ac') || t.specialty?.toLowerCase().includes('pendingin')) || technicians[0];
      } else if (targetReq.category === 'listrik' || targetReq.category === 'jaringan') {
        defaultTech = technicians.find((t) => t.specialty?.toLowerCase().includes('listrik') || t.specialty?.toLowerCase().includes('jaringan')) || technicians[0];
      } else if (targetReq.category === 'sanitasi' || targetReq.category === 'mebel') {
        defaultTech = technicians.find((t) => t.specialty?.toLowerCase().includes('plumbing') || t.specialty?.toLowerCase().includes('bangunan') || t.specialty?.toLowerCase().includes('sanitasi')) || technicians[0];
      } else if (targetReq.category === 'proyektor') {
        defaultTech = technicians.find((t) => t.specialty?.toLowerCase().includes('audio') || t.specialty?.toLowerCase().includes('multimedia')) || technicians[0];
      }
    }

    setRequests(
      requests.map((r) => {
        if (r.id === id) {
          return {
            ...r,
            status: 'ACCEPTED',
            assignedTechnician: defaultTech,
            timeline: [
              ...r.timeline,
              {
                status: 'ACCEPTED',
                time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                note: `Diterima oleh Admin (${currentUser?.name || 'Helpdesk'}). Ditugaskan ke ${defaultTech.name}.`,
              },
            ],
          };
        }
        return r;
      })
    );

    await apiService.acceptRequest(id, defaultTech.id, currentUser?.name || 'Admin');
    loadDataFromDatabase();
  };

  // Handler: Admin Menolak Request (Simpan ke MySQL)
  const handleRejectRequest = async (id) => {
    const reason = window.prompt(
      'Alasan penolakan pengaduan:',
      'Fasilitas bukan merupakan aset kantor / deskripsi kurang spesifik'
    );
    if (reason !== null) {
      setRequests(
        requests.map((r) =>
          r.id === id
            ? {
                ...r,
                status: 'REJECTED',
                adminNotes: `Alasan penolakan: ${reason}`,
                timeline: [
                  ...r.timeline,
                  {
                    status: 'REJECTED',
                    time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                    note: `Pengaduan ditolak oleh Admin. Alasan: ${reason}`,
                  },
                ],
              }
            : r
        )
      );

      await apiService.rejectRequest(id, reason);
      loadDataFromDatabase();
    }
  };

  // Handler: Admin Menugaskan Teknisi (Simpan ke MySQL)
  const handleAssignTechnician = async (id, technician) => {
    setRequests(
      requests.map((r) =>
        r.id === id
          ? {
              ...r,
              assignedTechnician: technician,
              status: r.status === 'PENDING' ? 'ACCEPTED' : r.status,
              timeline: [
                ...r.timeline,
                {
                  status: 'ASSIGNED',
                  time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                  note: `Petugas dialihkan ke ${technician.name} (${technician.specialty}).`,
                },
              ],
            }
          : r
      )
    );

    await apiService.assignTechnician(id, technician.id);
    loadDataFromDatabase();
  };

  // Handler: Admin Mengubah Status (Simpan ke MySQL)
  const handleUpdateStatus = async (id, newStatus) => {
    setRequests(
      requests.map((r) =>
        r.id === id
          ? {
              ...r,
              status: newStatus,
              timeline: [
                ...r.timeline,
                {
                  status: newStatus,
                  time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                  note: `Status diubah menjadi ${newStatus}.`,
                },
              ],
            }
          : r
      )
    );

    await apiService.updateStatus(id, newStatus);
    loadDataFromDatabase();
  };

  // Handler: Admin Menambah Catatan (Simpan ke MySQL)
  const handleAddAdminNotes = async (id, notes) => {
    setRequests(
      requests.map((r) =>
        r.id === id
          ? {
              ...r,
              adminNotes: notes,
            }
          : r
      )
    );

    await apiService.addNotes(id, notes);
    loadDataFromDatabase();
  };

  // Handler: Admin Menutup Request Resmi (Simpan ke MySQL)
  const handleCloseTicket = async (id, completionNotes) => {
    setRequests(
      requests.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'COMPLETED',
              completionNotes,
              timeline: [
                ...r.timeline,
                {
                  status: 'COMPLETED',
                  time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                  note: `Pekerjaan selesai dan tiket ditutup. Catatan: ${completionNotes}`,
                },
              ],
            }
          : r
      )
    );

    await apiService.closeTicket(id, completionNotes);
    loadDataFromDatabase();
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  // JIKA PENGGUNA BELUM LOGIN -> TAMPILKAN LAYAR AUTH SESUAI LINK / ROUTE
  if (!currentUser) {
    if (authPage === 'register') {
      return (
        <RegisterView
          onGoToLogin={() => navigateTo('employee-login')}
          onRegisterSuccess={() => navigateTo('employee-login')}
        />
      );
    }

    // Halaman Khusus Login Administrator (/admin)
    if (authPage === 'admin-login') {
      return (
        <AdminLoginView
          onLoginSuccess={handleLoginSuccess}
          onGoToEmployeeLogin={() => navigateTo('employee-login')}
        />
      );
    }

    // Default: Halaman Khusus Login Pegawai (/ atau /login)
    return (
      <EmployeeLoginView
        onLoginSuccess={handleLoginSuccess}
        onGoToRegister={() => navigateTo('register')}
        onGoToAdminLogin={() => navigateTo('admin-login')}
      />
    );
  }

  // JIKA SUDAH LOGIN -> TAMPILKAN APLIKASI UTAMA
  return (
    <div className="app-wrapper">
      {/* 1. Navbar dengan Profile, DB Indicator & Logout */}
      <Navbar
        currentUser={currentUser}
        onLogout={handleLogout}
        isDbConnected={isDbConnected}
      />

      <main className="main-container">
        {/* Banner Penjelasan Alur Role & Status Database */}
        <div className="info-banner">
          <div className="info-banner-content">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <h3>
                {currentUser.role === 'pegawai'
                  ? `Portal Pegawai • Halo, ${currentUser.name}`
                  : `Portal Admin Sarpras • Halo, ${currentUser.name}`}
              </h3>
            </div>
            <p>
              {currentUser.role === 'pegawai'
                ? 'Sebagai Pegawai, Anda dapat membuat laporan kerusakan fasilitas, memantau penugasan teknisi, membatalkan request, dan memberi ulasan kepuasan.'
                : 'Sebagai Admin, Anda menerima seluruh aduan masuk dari semua pegawai, menugaskan teknisi spesialis, memperbarui progres pengerjaan, dan menutup tiket resmi.'}
            </p>
          </div>
        </div>


        {/* Tampilan Sesuai Role Login Pengguna - Terpisah Mutlak */}
        {currentUser.role === 'pegawai' ? (
          <EmployeeView
            requests={requests.filter(
              (r) =>
                r.requesterId === currentUser.id ||
                r.requesterName.toLowerCase().includes(currentUser.name.toLowerCase().split(',')[0].trim())
            )}
            onCreateRequest={handleCreateRequest}
            onCancelRequest={handleCancelRequest}
            onSubmitFeedback={handleSubmitFeedback}
            onViewPhoto={(url) => setViewPhotoUrl(url)}
            locations={locations}
          />
        ) : (
          <AdminView
            requests={requests}
            onAcceptRequest={handleAcceptRequest}
            onRejectRequest={handleRejectRequest}
            onAssignTechnician={handleAssignTechnician}
            onUpdateStatus={handleUpdateStatus}
            onAddAdminNotes={handleAddAdminNotes}
            onCloseTicket={handleCloseTicket}
            onViewPhoto={(url) => setViewPhotoUrl(url)}
            locations={locations}
            onUpdateLocations={setLocations}
            technicians={technicians}
            onUpdateTechnicians={setTechnicians}
          />
        )}
      </main>

      {/* MODAL FULL SIZE FOTO PREVIEW */}
      {viewPhotoUrl && (
        <div className="modal-overlay" onClick={() => setViewPhotoUrl(null)}>
          <div
            style={{
              position: 'relative',
              maxWidth: '85vw',
              maxHeight: '85vh',
              borderRadius: '12px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                background: 'rgba(0,0,0,0.6)',
                color: '#fff',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              onClick={() => setViewPhotoUrl(null)}
            >
              <X size={20} />
            </button>
            <img
              src={viewPhotoUrl}
              alt="Detail Bukti Foto"
              style={{ width: '100%', height: '100%', maxHeight: '80vh', objectFit: 'contain', background: '#000' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
