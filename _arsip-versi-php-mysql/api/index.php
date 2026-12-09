<?php
// CORS Headers untuk komunikasi dengan React Vite (localhost:5173)
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Konfigurasi Database XAMPP
$host     = "localhost";
$username = "root";
$password = "";
$dbname   = "facility_desk_db";

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Gagal koneksi ke database MySQL XAMPP: ' . $e->getMessage()
    ]);
    exit();
}

// Tangkap action dan body JSON
$action = isset($_GET['action']) ? $_GET['action'] : '';
$input = json_decode(file_get_contents('php://input'), true) ?? [];

switch ($action) {

    // 0. Login Validasi User dari Database MySQL
    case 'login_user':
        try {
            $username = strtolower(trim($input['username'] ?? ''));
            $password = $input['password'] ?? '';

            if (!$username || !$password) {
                echo json_encode(['success' => false, 'message' => 'Username dan kata sandi wajib diisi.']);
                break;
            }

            $stmt = $pdo->prepare("SELECT id, username, name, role, role_title AS roleTitle, nip, phone, avatar FROM users WHERE username = ? AND password = ?");
            $stmt->execute([$username, $password]);
            $user = $stmt->fetch();

            if (!$user) {
                echo json_encode(['success' => false, 'message' => 'Username atau kata sandi tidak cocok.']);
            } else {
                echo json_encode(['success' => true, 'user' => $user]);
            }
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 1. Ambil Semua Data Master & Pengaduan
    case 'get_all':
        try {
            // Ambil Requests dengan join teknisi
            $stmt = $pdo->query("
                SELECT r.*, 
                       t.name AS tech_name, 
                       t.specialty AS tech_specialty, 
                       t.phone AS tech_phone
                FROM requests r
                LEFT JOIN technicians t ON r.assigned_technician_id = t.id
                ORDER BY r.created_at DESC
            ");
            $rawRequests = $stmt->fetchAll();

            $requests = [];
            foreach ($rawRequests as $row) {
                // Ambil timeline untuk tiap request
                $tStmt = $pdo->prepare("SELECT status, note, created_at AS time FROM request_timelines WHERE request_id = ? ORDER BY id ASC");
                $tStmt->execute([$row['id']]);
                $timeline = $tStmt->fetchAll();

                $assignedTech = null;
                if (!empty($row['assigned_technician_id'])) {
                    $assignedTech = [
                        'id' => $row['assigned_technician_id'],
                        'name' => $row['tech_name'],
                        'specialty' => $row['tech_specialty'],
                        'phone' => $row['tech_phone'],
                    ];
                }

                $requests[] = [
                    'id' => $row['id'],
                    'ticketNo' => $row['ticket_no'],
                    'category' => $row['category_id'],
                    'categoryName' => $row['category_name'],
                    'location' => $row['location'],
                    'description' => $row['description'],
                    'urgency' => $row['urgency'],
                    'requesterName' => $row['requester_name'],
                    'requesterId' => $row['requester_id'],
                    'createdAt' => $row['created_at'],
                    'status' => $row['status'],
                    'photoUrl' => $row['photo_url'],
                    'assignedTechnician' => $assignedTech,
                    'adminNotes' => $row['admin_notes'] ?? '',
                    'completionNotes' => $row['completion_notes'] ?? '',
                    'rating' => $row['rating'] !== null ? (int)$row['rating'] : null,
                    'feedbackComment' => $row['feedback_comment'] ?? '',
                    'timeline' => $timeline,
                ];
            }

            // Ambil Kategori
            $categories = $pdo->query("SELECT id, name, icon, description AS `desc` FROM categories")->fetchAll();

            // Ambil Lokasi
            $locs = $pdo->query("SELECT name FROM locations ORDER BY id ASC")->fetchAll();
            $locations = array_column($locs, 'name');

            // Ambil Teknisi
            $technicians = $pdo->query("SELECT * FROM technicians ORDER BY name ASC")->fetchAll();

            // Ambil Users
            $users = $pdo->query("SELECT id, username, password, name, role, role_title AS roleTitle, nip, phone, avatar FROM users")->fetchAll();

            echo json_encode([
                'success' => true,
                'data' => [
                    'requests' => $requests,
                    'categories' => $categories,
                    'locations' => $locations,
                    'technicians' => $technicians,
                    'users' => $users,
                ]
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 2. Buat Pengaduan Baru (Pegawai)
    case 'create_request':
        try {
            $id = $input['id'] ?? ('REQ-' . time());
            $ticketNo = $input['ticketNo'] ?? ('#FAC-' . rand(1000, 9999));
            $categoryId = $input['category'] ?? 'ac';
            $categoryName = $input['categoryName'] ?? 'Fasilitas';
            $location = $input['location'] ?? 'Ruang Umum';
            $description = $input['description'] ?? '';
            $urgency = $input['urgency'] ?? 'Sedang';
            $requesterName = $input['requesterName'] ?? 'Pegawai';
            $requesterId = $input['requesterId'] ?? 'user-emp-1';
            $photoUrl = $input['photoUrl'] ?? '';

            $stmt = $pdo->prepare("
                INSERT INTO requests 
                (id, ticket_no, category_id, category_name, location, description, urgency, requester_name, requester_id, status, photo_url, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, NOW())
            ");
            $stmt->execute([
                $id, $ticketNo, $categoryId, $categoryName, $location, $description, $urgency, $requesterName, $requesterId, $photoUrl
            ]);

            // Insert Timeline Awal
            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, 'PENDING', ?, NOW())");
            $tStmt->execute([$id, "Pengaduan diajukan oleh pemohon: $requesterName"]);

            echo json_encode([
                'success' => true,
                'message' => 'Pengaduan berhasil dibuat di database MySQL!',
                'id' => $id,
                'ticketNo' => $ticketNo,
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 3. Batalkan Pengaduan (Pegawai)
    case 'cancel_request':
        try {
            $id = $input['id'];
            $requesterName = $input['requesterName'] ?? 'pemohon';

            $stmt = $pdo->prepare("UPDATE requests SET status = 'CANCELLED' WHERE id = ?");
            $stmt->execute([$id]);

            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, 'CANCELLED', ?, NOW())");
            $tStmt->execute([$id, "Pengaduan dibatalkan oleh $requesterName."]);

            echo json_encode(['success' => true, 'message' => 'Pengaduan berhasil dibatalkan']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 4. Terima Pengaduan & Disposisi Teknisi (Admin)
    case 'accept_request':
        try {
            $id = $input['id'];
            $techId = $input['technicianId'] ?? 'tech-1';
            $adminName = $input['adminName'] ?? 'Admin Helpdesk';

            // Ambil info nama teknisi
            $tInfo = $pdo->prepare("SELECT name FROM technicians WHERE id = ?");
            $tInfo->execute([$techId]);
            $tech = $tInfo->fetch();
            $techName = $tech ? $tech['name'] : 'Teknisi';

            $stmt = $pdo->prepare("UPDATE requests SET status = 'ACCEPTED', assigned_technician_id = ? WHERE id = ?");
            $stmt->execute([$techId, $id]);

            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, 'ACCEPTED', ?, NOW())");
            $tStmt->execute([$id, "Diterima oleh Admin ($adminName). Ditugaskan ke $techName."]);

            echo json_encode(['success' => true, 'message' => 'Pengaduan berhasil diterima dan ditugaskan']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 5. Tolak Pengaduan (Admin)
    case 'reject_request':
        try {
            $id = $input['id'];
            $reason = $input['reason'] ?? 'Fasilitas bukan aset gedung / info belum lengkap';

            $stmt = $pdo->prepare("UPDATE requests SET status = 'REJECTED', admin_notes = ? WHERE id = ?");
            $stmt->execute(["Alasan penolakan: " . $reason, $id]);

            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, 'REJECTED', ?, NOW())");
            $tStmt->execute([$id, "Pengaduan ditolak oleh Admin. Alasan: $reason"]);

            echo json_encode(['success' => true, 'message' => 'Pengaduan ditolak']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 6. Ganti/Tugaskan Teknisi (Admin)
    case 'assign_technician':
        try {
            $id = $input['id'];
            $techId = $input['technicianId'];

            $tInfo = $pdo->prepare("SELECT name, specialty FROM technicians WHERE id = ?");
            $tInfo->execute([$techId]);
            $tech = $tInfo->fetch();
            $techName = $tech ? $tech['name'] : 'Teknisi';
            $techSpec = $tech ? $tech['specialty'] : '';

            $stmt = $pdo->prepare("UPDATE requests SET assigned_technician_id = ? WHERE id = ?");
            $stmt->execute([$techId, $id]);

            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, 'ASSIGNED', ?, NOW())");
            $tStmt->execute([$id, "Petugas dialihkan ke $techName ($techSpec)."]);

            echo json_encode(['success' => true, 'message' => 'Petugas teknisi berhasil ditugaskan']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 7. Ubah Status (Admin - misal: IN_PROGRESS)
    case 'update_status':
        try {
            $id = $input['id'];
            $newStatus = $input['status'];

            $stmt = $pdo->prepare("UPDATE requests SET status = ? WHERE id = ?");
            $stmt->execute([$newStatus, $id]);

            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, ?, ?, NOW())");
            $tStmt->execute([$id, $newStatus, "Status pekerjaan diubah menjadi $newStatus."]);

            echo json_encode(['success' => true, 'message' => 'Status berhasil diubah']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 8. Tambah Catatan Progres (Admin)
    case 'add_notes':
        try {
            $id = $input['id'];
            $notes = $input['notes'] ?? '';

            $stmt = $pdo->prepare("UPDATE requests SET admin_notes = ? WHERE id = ?");
            $stmt->execute([$notes, $id]);

            echo json_encode(['success' => true, 'message' => 'Catatan admin berhasil disimpan']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 9. Selesaikan & Tutup Tiket Resmi (Admin)
    case 'close_ticket':
        try {
            $id = $input['id'];
            $completionNotes = $input['completionNotes'] ?? 'Perbaikan telah selesai dan fasilitas telah berfungsi normal.';

            $stmt = $pdo->prepare("UPDATE requests SET status = 'COMPLETED', completion_notes = ? WHERE id = ?");
            $stmt->execute([$completionNotes, $id]);

            $tStmt = $pdo->prepare("INSERT INTO request_timelines (request_id, status, note, created_at) VALUES (?, 'COMPLETED', ?, NOW())");
            $tStmt->execute([$id, "Pekerjaan selesai dan tiket ditutup. Catatan: $completionNotes"]);

            echo json_encode(['success' => true, 'message' => 'Tiket pengaduan resmi ditutup']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 10. Berikan Rating & Ulasan (Pegawai)
    case 'submit_feedback':
        try {
            $id = $input['id'];
            $rating = (int)($input['rating'] ?? 5);
            $feedbackComment = $input['feedbackComment'] ?? '';

            $stmt = $pdo->prepare("UPDATE requests SET rating = ?, feedback_comment = ? WHERE id = ?");
            $stmt->execute([$rating, $feedbackComment, $id]);

            echo json_encode(['success' => true, 'message' => 'Penilaian berhasil disimpan di database']);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 11. Registrasi Akun Pegawai Baru
    case 'register_user':
        try {
            $name      = trim($input['name'] ?? '');
            $nip       = trim($input['nip'] ?? '');
            $phone     = trim($input['phone'] ?? '');
            $roleTitle = trim($input['roleTitle'] ?? 'Staf Administrasi & Umum');
            $username  = strtolower(trim($input['username'] ?? ''));
            $password  = $input['password'] ?? '';

            if (!$name || !$username || !$password) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Nama, username, dan kata sandi wajib diisi.']);
                break;
            }

            // Cek duplikat username
            $checkStmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
            $checkStmt->execute([$username]);
            if ($checkStmt->fetch()) {
                echo json_encode(['success' => false, 'message' => 'Username sudah terdaftar. Silakan gunakan username lain.']);
                break;
            }

            $newId = 'user-emp-' . time();
            $avatar = 'https://ui-avatars.com/api/?name=' . urlencode($name) . '&background=0082c8&color=fff&size=150';

            $stmt = $pdo->prepare("
                INSERT INTO users (id, username, password, name, role, role_title, nip, phone, avatar, created_at)
                VALUES (?, ?, ?, ?, 'pegawai', ?, ?, ?, ?, NOW())
            ");
            $stmt->execute([$newId, $username, $password, $name, $roleTitle, $nip, $phone, $avatar]);

            $newUser = [
                'id'        => $newId,
                'username'  => $username,
                'name'      => $name,
                'role'      => 'pegawai',
                'roleTitle' => $roleTitle,
                'nip'       => $nip,
                'phone'     => $phone,
                'avatar'    => $avatar,
            ];

            echo json_encode([
                'success' => true,
                'message' => 'Akun pegawai berhasil dibuat! Silakan login dengan akun baru Anda.',
                'user'    => $newUser,
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    default:
        echo json_encode([
            'success' => true,
            'message' => 'FacilityDesk API v1.0 (XAMPP MySQL is connected)',
            'time' => date('Y-m-d H:i:s')
        ]);
        break;
}
