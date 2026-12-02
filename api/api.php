<?php
require_once "config.php";
require_once "floorplan.php";

if (file_exists(__DIR__ . "/google_config.php")) {
    require_once __DIR__ . "/google_config.php";
}

$action = $_GET['action'] ?? '';

function getJsonInput() {
    $raw = file_get_contents("php://input");
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function handleMultipleImageUpload($fieldName = 'images') {
    $savedPaths = [];
    if (!isset($_FILES[$fieldName])) {
        return $savedPaths;
    }

    $uploadDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'tenants' . DIRECTORY_SEPARATOR;
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }

    $files = $_FILES[$fieldName];
    $count = is_array($files['name']) ? count($files['name']) : 0;
    $allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

    for ($i = 0; $i < $count; $i++) {
        if ($files['error'][$i] === UPLOAD_ERR_OK && !empty($files['tmp_name'][$i])) {
            $ext = strtolower(pathinfo($files['name'][$i], PATHINFO_EXTENSION));
            if (!in_array($ext, $allowedExt)) continue;
            $newName = 'tenant_' . time() . '_' . $i . '_' . bin2hex(random_bytes(3)) . '.' . $ext;
            $dest = $uploadDir . $newName;
            if (move_uploaded_file($files['tmp_name'][$i], $dest)) {
                $savedPaths[] = 'uploads/tenants/' . $newName;
            }
        }
    }
    return $savedPaths;
}

try {
    // 1. AMBIL SEMUA DATA
    if ($action === 'get_all') {
        $tenants = $pdo->query("SELECT * FROM tenants ORDER BY code ASC")->fetchAll();
        foreach ($tenants as &$t) {
            $imgs = json_decode($t['images'] ?? '[]', true);
            $t['images'] = is_array($imgs) ? $imgs : [];
        }
        unset($t);

        $menus = $pdo->query("SELECT * FROM menus ORDER BY id DESC")->fetchAll();
        $reviews = $pdo->query("SELECT * FROM reviews ORDER BY created_at DESC, id DESC")->fetchAll();
        $surveys = $pdo->query("SELECT * FROM surveys ORDER BY created_at DESC, id DESC")->fetchAll();

        echo json_encode([
            "status" => "ok",
            "tenants" => $tenants,
            "menus" => $menus,
            "reviews" => $reviews,
            "surveys" => $surveys,
            "floorplan" => fp_get_all($pdo)
        ]);
        exit;
    }

    

// 2. LOGIN
if ($action === 'login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = getJsonInput();
    $ident = trim($in['identifier'] ?? '');
    $pass  = $in['password'] ?? '';

    // Cari akun berdasarkan username atau email.
    // Role akan dikenali otomatis dari database.
    $stmt = $pdo->prepare("
        SELECT *
        FROM users
        WHERE LOWER(username) = LOWER(?)
           OR LOWER(email) = LOWER(?)
        LIMIT 1
    ");

    $stmt->execute([$ident, $ident]);
    $user = $stmt->fetch();

    // Periksa password hash maupun password lama (plain text).
    if (
        !$user ||
        (
            !password_verify($pass, $user['password_hash'] ?? '') &&
            $pass !== ($user['password_hash'] ?? '')
        )
    ) {
        http_response_code(401);
        echo json_encode([
            "status" => "error",
            "message" => "Username/email atau password tidak sesuai."
        ]);
        exit;
    }

    echo json_encode([
        "status" => "ok",
        "user" => [
            "id" => (int)$user['id'],
            "username" => $user['username'],
            "email" => $user['email'],
            "fullName" => $user['full_name'],
            "role" => $user['role'],
            "tenantId" => $user['tenant_id']
                ? (int)$user['tenant_id']
                : null
        ]
    ]);
    exit;
}

    // 2B. LOGIN / REGISTER VIA GOOGLE (KHUSUS PEMBELI)
    if ($action === 'google_login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!defined('GOOGLE_CLIENT_ID') || empty(GOOGLE_CLIENT_ID)) {
            http_response_code(500);
            echo json_encode(["status" => "error", "message" => "GOOGLE_CLIENT_ID belum dikonfigurasi di server."]);
            exit;
        }

        $in = getJsonInput();
        $idToken = trim($in['credential'] ?? '');

        if ($idToken === '') {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => "Token Google tidak ditemukan."]);
            exit;
        }

        // Verifikasi token ke server Google
        $verifyUrl = "https://oauth2.googleapis.com/tokeninfo?id_token=" . urlencode($idToken);
        $ch = curl_init($verifyUrl);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode !== 200) {
            http_response_code(401);
            echo json_encode(["status" => "error", "message" => "Token Google tidak valid atau kedaluwarsa."]);
            exit;
        }

        $payload = json_decode($response, true);
        if (($payload['aud'] ?? '') !== GOOGLE_CLIENT_ID) {
            http_response_code(401);
            echo json_encode(["status" => "error", "message" => "Client ID tidak sesuai."]);
            exit;
        }

        $googleId = $payload['sub'];
        $email    = trim($payload['email'] ?? '');
        $fullName = strtoupper(trim($payload['name'] ?? explode('@', $email)[0]));

        // Cek apakah user sudah ada berdasarkan google_id atau email
        $stmt = $pdo->prepare("SELECT * FROM users WHERE google_id = ? OR LOWER(email) = LOWER(?) LIMIT 1");
        $stmt->execute([$googleId, $email]);
        $user = $stmt->fetch();

        if ($user) {
            // Tolak jika email terdaftar sebagai Penjual atau Admin
            if ($user['role'] !== 'pembeli') {
                http_response_code(403);
                echo json_encode([
                    "status" => "error",
                    "message" => "Login Google hanya tersedia untuk akun Pembeli. Silakan masuk menggunakan username dan password."
                ]);
                exit;
            }

            if (empty($user['google_id'])) {
                $upd = $pdo->prepare("UPDATE users SET google_id = ? WHERE id = ?");
                $upd->execute([$googleId, $user['id']]);
            }
        } else {
            // Buat username unik otomatis dan daftarkan khusus sebagai 'pembeli'
            $baseUsername = preg_replace('/[^a-z0-9_]/', '', strtolower(explode('@', $email)[0]));
            if ($baseUsername === '') $baseUsername = 'user';
            $username = $baseUsername;
            $counter = 1;

            $chkUser = $pdo->prepare("SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1");
            while (true) {
                $chkUser->execute([$username]);
                if (!$chkUser->fetch()) break;
                $username = $baseUsername . $counter;
                $counter++;
            }

            $ins = $pdo->prepare("INSERT INTO users (username, email, google_id, password_hash, full_name, role, tenant_id) VALUES (?, ?, ?, NULL, ?, 'pembeli', NULL)");
            $ins->execute([$username, $email, $googleId, $fullName]);

            $newId = (int)$pdo->lastInsertId();
            $stmt = $pdo->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
            $stmt->execute([$newId]);
            $user = $stmt->fetch();
        }

        echo json_encode([
            "status" => "ok",
            "user" => [
                "id"       => (int)$user['id'],
                "username" => $user['username'],
                "email"    => $user['email'],
                "fullName" => $user['full_name'],
                "role"     => 'pembeli',
                "tenantId" => null
            ]
        ]);
        exit;
    }

    // 3. REGISTRASI AKUN BARU
    if ($action === 'register' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $fullName = strtoupper(trim($in['fullName'] ?? ''));
        $email    = trim($in['email'] ?? '');
        $username = trim($in['username'] ?? '');
        $pass     = $in['password'] ?? '';
        $role     = in_array($in['role'] ?? '', ['pembeli', 'penjual']) ? $in['role'] : 'pembeli';
        $tenantId = ($role === 'penjual' && !empty($in['tenantId'])) ? (int)$in['tenantId'] : null;

        $check = $pdo->prepare("SELECT id FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)");
        $check->execute([$username, $email]);
        if ($check->fetch()) {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => "Username atau email sudah terdaftar."]);
            exit;
        }

        $hash = password_hash($pass, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("INSERT INTO users (username, email, password_hash, full_name, role, tenant_id) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([$username, $email, $hash, $fullName, $role, $tenantId]);

        echo json_encode(["status" => "ok", "message" => "Registrasi berhasil!"]);
        exit;
    }

    // 4. TAMBAH TENANT (SUPPORT UPLOAD MULTI GAMBAR)
    if ($action === 'add_tenant' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $code     = trim($_POST['code'] ?? '');
        $campus   = trim($_POST['campus'] ?? 'Kampus A');
        $name     = trim($_POST['name'] ?? '');
        $category = trim($_POST['category'] ?? '');
        $owner    = trim($_POST['owner'] ?? '');
        $hours    = trim($_POST['hours'] ?? 'Senin-Jumat, 07.30-16.00 WIB');
        $desc     = trim($_POST['desc'] ?? '');

        $uploadedImages = handleMultipleImageUpload('images');
        $imagesJson = json_encode($uploadedImages);

        $stmt = $pdo->prepare("INSERT INTO tenants (code, campus, name, category, owner_name, operating_hours, description, images, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif')");
        $stmt->execute([$code, $campus, $name, $category, $owner, $hours, $desc, $imagesJson]);

        echo json_encode([
            "status" => "ok",
            "id" => (int)$pdo->lastInsertId(),
            "images" => $uploadedImages,
            "message" => "Tenant baru berhasil disimpan ke database!"
        ]);
        exit;
    }

    // 5. EDIT TENANT (SUPPORT TAMBAH / GANTI GAMBAR)
    if ($action === 'update_tenant' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $id       = (int)($_POST['id'] ?? 0);
        $code     = trim($_POST['code'] ?? '');
        $campus   = trim($_POST['campus'] ?? 'Kampus A');
        $name     = trim($_POST['name'] ?? '');
        $category = trim($_POST['category'] ?? '');
        $owner    = trim($_POST['owner'] ?? '');
        $hours    = trim($_POST['hours'] ?? 'Senin-Jumat, 07.30-16.00 WIB');
        $desc     = trim($_POST['desc'] ?? '');

        $oldStmt = $pdo->prepare("SELECT images FROM tenants WHERE id = ?");
        $oldStmt->execute([$id]);
        $oldRow = $oldStmt->fetch();
        $existingImages = json_decode($oldRow['images'] ?? '[]', true);
        if (!is_array($existingImages)) $existingImages = [];

        $newUploads = handleMultipleImageUpload('images');
        $finalImages = !empty($newUploads) ? array_merge($existingImages, $newUploads) : $existingImages;

        $stmt = $pdo->prepare("UPDATE tenants SET code=?, campus=?, name=?, category=?, owner_name=?, operating_hours=?, description=?, images=? WHERE id=?");
        $stmt->execute([$code, $campus, $name, $category, $owner, $hours, $desc, json_encode($finalImages), $id]);

        // Jika tenant dipindah kampus, lepaskan dari stan di denah kampus lama.
        fp_ensure_schema($pdo);
        $pdo->prepare("UPDATE floorplan_items SET tenant_id = NULL WHERE tenant_id = ? AND campus <> ?")->execute([$id, $campus]);

        echo json_encode(["status" => "ok", "message" => "Data tenant berhasil diperbarui!"]);
        exit;
    }

    // 6. HAPUS TENANT
    if ($action === 'delete_tenant' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $stmt = $pdo->prepare("DELETE FROM tenants WHERE id = ?");
        $stmt->execute([(int)($in['id'] ?? 0)]);
        echo json_encode(["status" => "ok", "message" => "Tenant berhasil dihapus dari database."]);
        exit;
    }

    // 7. TAMBAH / EDIT MENU (ADMIN & PENJUAL)
    if ($action === 'save_menu' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $id       = !empty($in['id']) ? (int)$in['id'] : 0;
        $tenantId = (int)($in['tenantId'] ?? 0);
        $name     = trim($in['name'] ?? '');
        $category = trim($in['category'] ?? 'Makanan');
        $price    = (float)($in['price'] ?? 0);
        $desc     = trim($in['desc'] ?? '');
        $verified = !empty($in['verified']) ? 1 : 0;
        $status   = $verified ? 'Aktif' : 'Menunggu Verifikasi';

        if ($id > 0) {
            $stmt = $pdo->prepare("UPDATE menus SET name=?, category=?, price=?, description=? WHERE id=?");
            $stmt->execute([$name, $category, $price, $desc, $id]);
            echo json_encode(["status" => "ok", "message" => "Perubahan menu berhasil disimpan ke database!"]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO menus (tenant_id, name, category, price, description, status, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$tenantId, $name, $category, $price, $desc, $status, $verified]);
            echo json_encode([
                "status" => "ok",
                "id" => (int)$pdo->lastInsertId(),
                "message" => $verified ? "Menu baru berhasil ditambahkan ke database!" : "Menu berhasil diajukan & masuk antrean verifikasi Admin!"
            ]);
        }
        exit;
    }

    // 8. VERIFIKASI MENU PENJUAL OLEH ADMIN
    if ($action === 'verify_menu' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $id = (int)($in['id'] ?? 0);
        $approved = !empty($in['approved']);

        if ($approved) {
            $stmt = $pdo->prepare("UPDATE menus SET is_verified = 1, status = 'Aktif' WHERE id = ?");
            $stmt->execute([$id]);
            echo json_encode(["status" => "ok", "message" => "Menu disetujui & aktif di database phpMyAdmin!"]);
        } else {
            $stmt = $pdo->prepare("DELETE FROM menus WHERE id = ?");
            $stmt->execute([$id]);
            echo json_encode(["status" => "ok", "message" => "Pengajuan menu ditolak dan dihapus dari database."]);
        }
        exit;
    }

    // 9. HAPUS MENU
    if ($action === 'delete_menu' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $stmt = $pdo->prepare("DELETE FROM menus WHERE id = ?");
        $stmt->execute([(int)($in['id'] ?? 0)]);
        echo json_encode(["status" => "ok", "message" => "Menu berhasil dihapus dari database."]);
        exit;
    }

    // 10. TAMBAH ULASAN MENU
    if ($action === 'add_review' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $stmt = $pdo->prepare("INSERT INTO reviews (tenant_id, menu_id, user_id, user_name, rating, rasa_makanan, penyajian_makanan, kebersihan_makanan, porsi_makanan, kesesuaian_harga, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            (int)$in['tenantId'],
            (int)$in['menuId'],
            (int)$in['userId'],
            trim($in['userName']),
            (int)$in['rating'],
            $in['rasa'],
            $in['penyajian'],
            $in['kebersihan'],
            $in['porsi'],
            $in['harga'],
            trim($in['comment'])
        ]);
        echo json_encode(["status" => "ok", "message" => "Ulasan berhasil disimpan ke database!"]);
        exit;
    }

    // 11. TAMBAH SURVEI KEPUASAN TENANT
    if ($action === 'add_survey' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = getJsonInput();
        $jawabanJson = isset($in['answers']) ? json_encode($in['answers']) : null;

        $stmt = $pdo->prepare("INSERT INTO surveys (tenant_id, user_id, user_name, skor_penyajian, skor_layanan, skor_kebersihan, skor_kecepatan, jawaban, saran) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            (int)$in['tenantId'],
            (int)$in['userId'],
            trim($in['userName']),
            (int)$in['penyajian'],
            (int)$in['layanan'],
            (int)$in['kebersihan'],
            (int)$in['kecepatan'],
            $jawabanJson,
            trim($in['saran'] ?? '-')
        ]);
        echo json_encode(["status" => "ok", "message" => "Survei kepuasan berhasil dikirim ke database!"]);
        exit;
    }

    // 12. SIMPAN ELEMEN DENAH (TAMBAH / EDIT / GESER / UBAH UKURAN)
    if ($action === 'save_floorplan_item' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        fp_ensure_schema($pdo);
        $in = getJsonInput();
        $id = !empty($in['id']) ? (int)$in['id'] : 0;
        try {
            $d = fp_validate_item($pdo, $in, $id);
        } catch (FpError $e) {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => $e->getMessage()]);
            exit;
        }
        if ($id > 0) {
            $stmt = $pdo->prepare("UPDATE floorplan_items SET campus=?, item_type=?, tenant_id=?, label=?, pos_x=?, pos_y=?, width=?, height=?, orient=? WHERE id=?");
            $stmt->execute([$d['campus'], $d['type'], $d['tenantId'], $d['label'], $d['x'], $d['y'], $d['w'], $d['h'], $d['orient'], $id]);
            echo json_encode(["status" => "ok", "id" => $id, "message" => "Elemen denah berhasil diperbarui!"]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO floorplan_items (campus, item_type, tenant_id, label, pos_x, pos_y, width, height, orient) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$d['campus'], $d['type'], $d['tenantId'], $d['label'], $d['x'], $d['y'], $d['w'], $d['h'], $d['orient']]);
            echo json_encode(["status" => "ok", "id" => (int)$pdo->lastInsertId(), "message" => "Elemen baru berhasil ditambahkan ke denah!"]);
        }
        exit;
    }

    // 13. HAPUS ELEMEN DENAH
    if ($action === 'delete_floorplan_item' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        fp_ensure_schema($pdo);
        $in = getJsonInput();
        $stmt = $pdo->prepare("DELETE FROM floorplan_items WHERE id = ?");
        $stmt->execute([(int)($in['id'] ?? 0)]);
        echo json_encode(["status" => "ok", "message" => "Elemen denah berhasil dihapus."]);
        exit;
    }

    // 14. UBAH UKURAN AREA DENAH (JUMLAH KOLOM & BARIS)
    if ($action === 'save_floorplan_settings' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        fp_ensure_schema($pdo);
        $in = getJsonInput();
        $campus = (string)($in['campus'] ?? '');
        $cols = (int)($in['cols'] ?? 0);
        $rows = (int)($in['rows'] ?? 0);
        if (!in_array($campus, FP_CAMPUSES, true) || $cols < 8 || $cols > 40 || $rows < 4 || $rows > 30) {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => "Ukuran denah harus 8–40 kolom dan 4–30 baris."]);
            exit;
        }
        // Tolak jika ada elemen yang akan terpotong.
        $st = $pdo->prepare("SELECT COUNT(*) FROM floorplan_items WHERE campus = ? AND (pos_x + width > ? OR pos_y + height > ?)");
        $st->execute([$campus, $cols, $rows]);
        if ((int)$st->fetchColumn() > 0) {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => "Ada elemen denah yang berada di luar ukuran baru. Geser atau kecilkan dulu elemen tersebut."]);
            exit;
        }
        $pdo->prepare("INSERT INTO floorplan_settings (campus, grid_cols, grid_rows) VALUES (?, ?, ?)
                       ON DUPLICATE KEY UPDATE grid_cols = VALUES(grid_cols), grid_rows = VALUES(grid_rows)")
            ->execute([$campus, $cols, $rows]);
        echo json_encode(["status" => "ok", "message" => "Ukuran denah " . $campus . " disimpan."]);
        exit;
    }

    // 15. KEMBALIKAN DENAH KE TATA LETAK BAWAAN
    if ($action === 'reset_floorplan' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        fp_ensure_schema($pdo);
        $in = getJsonInput();
        $campus = (string)($in['campus'] ?? '');
        if (!in_array($campus, FP_CAMPUSES, true)) {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => "Kampus tidak valid."]);
            exit;
        }
        fp_seed_campus($pdo, $campus);
        echo json_encode(["status" => "ok", "message" => "Denah " . $campus . " dikembalikan ke tata letak bawaan."]);
        exit;
    }

    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Action tidak dikenal."]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Server error: " . $e->getMessage()]);
}
