<?php
header("Content-Type: application/json; charset=UTF-8");

$host = "127.0.0.1";
$db   = "kanantin_unusa";
$user = "root";
$pass = ""; // Default password XAMPP adalah kosong

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Koneksi database MySQL gagal: " . $e->getMessage()
    ]);
    exit;
}
