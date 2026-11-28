<?php
require_once "config.php";

$action = $_GET['action'] ?? '';
$input  = json_decode(file_get_contents("php://input"), true);

// 1. AMBIL SEMUA DATA (Tenants, Menus, Reviews, Surveys)
if ($action === 'get_all') {
    echo json_encode([
        "tenants" => $pdo->query("SELECT * FROM tenants ORDER BY code ASC")->fetchAll(PDO::FETCH_ASSOC),
        "menus"   => $pdo->query("SELECT * FROM menus ORDER BY id DESC")->fetchAll(PDO::FETCH_ASSOC),
        "reviews" => $pdo->query("SELECT * FROM reviews ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC),
        "surveys" => $pdo->query("SELECT * FROM surveys ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC),
    ]);
    exit;
}

// 2. TAMBAH TENANT (CRUD Admin)
if ($action === 'add_tenant' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $stmt = $pdo->prepare("INSERT INTO tenants (code, campus, name, category, owner_name, description, status) VALUES (?, ?, ?, ?, ?, ?, 'Aktif')");
    $stmt->execute([
        $input['code'], $input['campus'], $input['name'],
        $input['category'], $input['owner'], $input['desc']
    ]);
    echo json_encode(["status" => "ok", "id" => $pdo->lastInsertId()]);
    exit;
}

// 3. HAPUS TENANT
if ($action === 'delete_tenant' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $stmt = $pdo->prepare("DELETE FROM tenants WHERE id = ?");
    $stmt->execute([$input['id']]);
    echo json_encode(["status" => "ok"]);
    exit;
}

// 4. TAMBAH / EDIT MENU (CRUD Admin & Pengajuan Penjual)
if ($action === 'save_menu' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!empty($input['id'])) {
        $stmt = $pdo->prepare("UPDATE menus SET name=?, category=?, price=?, description=? WHERE id=?");
        $stmt->execute([$input['name'], $input['category'], $input['price'], $input['desc'], $input['id']]);
    } else {
        $isVerified = !empty($input['verified']) ? 1 : 0;
        $status = $isVerified ? 'Aktif' : 'Menunggu Verifikasi';
        $stmt = $pdo->prepare("INSERT INTO menus (tenant_id, name, category, price, description, status, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$input['tenantId'], $input['name'], $input['category'], $input['price'], $input['desc'], $status, $isVerified]);
    }
    echo json_encode(["status" => "ok"]);
    exit;
}

// 5. HAPUS MENU
if ($action === 'delete_menu' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $stmt = $pdo->prepare("DELETE FROM menus WHERE id = ?");
    $stmt->execute([$input['id']]);
    echo json_encode(["status" => "ok"]);
    exit;
}

// 6. VERIFIKASI MENU PENJUAL OLEH ADMIN
if ($action === 'verify_menu' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $stmt = $pdo->prepare("UPDATE menus SET is_verified = 1, status = 'Aktif' WHERE id = ?");
    $stmt->execute([$input['id']]);
    echo json_encode(["status" => "ok"]);
    exit;
}