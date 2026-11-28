-- =====================================================================
-- SKEMA & DATA AWAL DATABASE MYSQL / PHPMYADMIN: KANANTIN UNUSA
-- Import file ini ke database `kanantin_unusa` di phpMyAdmin (XAMPP)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS kanantin_unusa
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kanantin_unusa;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS surveys;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS menus;
DROP TABLE IF EXISTS tenants;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Tabel Tenant Kantin (dilengkapi kolom images untuk foto tenant ala Google Maps)
CREATE TABLE tenants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  campus ENUM('Kampus A', 'Kampus B', 'Kampus C') NOT NULL,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(80) NOT NULL,
  owner_name VARCHAR(120) NOT NULL,
  operating_hours VARCHAR(100) DEFAULT 'Senin-Jumat, 07.00-16.00 WIB',
  description TEXT,
  images TEXT NULL COMMENT 'JSON array path gambar tenant',
  status ENUM('Aktif', 'Nonaktif') DEFAULT 'Aktif',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel Pengguna (Pembeli, Penjual Kantin, Admin)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('pembeli', 'penjual', 'admin') NOT NULL DEFAULT 'pembeli',
  tenant_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL
);

-- 3. Tabel Menu Tenant
CREATE TABLE menus (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  category ENUM('Makanan', 'Minuman', 'Jajan') NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  description TEXT,
  image_url VARCHAR(255) NULL,
  status ENUM('Aktif', 'Menunggu Verifikasi', 'Tidak Aktif') DEFAULT 'Menunggu Verifikasi',
  is_verified TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_menu_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
);

-- 4. Tabel Ulasan Menu
CREATE TABLE reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  menu_id INT NOT NULL,
  user_id INT NOT NULL,
  user_name VARCHAR(120) NOT NULL,
  rating TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  rasa_makanan ENUM('Kurang enak', 'Cukup', 'Enak') NOT NULL,
  penyajian_makanan ENUM('Kurang rapi', 'Cukup', 'Rapi') NOT NULL,
  kebersihan_makanan ENUM('Kurang bersih', 'Cukup', 'Bersih') NOT NULL,
  porsi_makanan ENUM('Kurang', 'Pas', 'Banyak') NOT NULL,
  kesesuaian_harga ENUM('Kurang sesuai', 'Cukup', 'Sesuai') NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rev_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_menu FOREIGN KEY (menu_id) REFERENCES menus(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. Tabel Survei Kepuasan Tenant (Skala Likert 1-5 ala Google Form)
CREATE TABLE surveys (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  user_id INT NOT NULL,
  user_name VARCHAR(120) NOT NULL,
  skor_penyajian TINYINT NOT NULL CHECK (skor_penyajian BETWEEN 1 AND 5),
  skor_layanan TINYINT NOT NULL CHECK (skor_layanan BETWEEN 1 AND 5),
  skor_kebersihan TINYINT NOT NULL CHECK (skor_kebersihan BETWEEN 1 AND 5),
  skor_kecepatan TINYINT NOT NULL CHECK (skor_kecepatan BETWEEN 1 AND 5),
  saran TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_srv_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_srv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ===== DATA AWAL 17 TENANT (KAMPUS A: 9, KAMPUS B: 5, KAMPUS C: 3) =====
INSERT INTO tenants (id, code, campus, name, category, owner_name, operating_hours, description, images, status) VALUES
(1, 'A-01', 'Kampus A', 'Warung Bu Siti', 'Ayam & Nasi', 'Siti Aminah', 'Senin-Jumat, 07.00-16.00 WIB', 'Masakan rumahan akrab di lidah. Pilihan ayam geprek, nasi goreng, dan minuman segar.', '[]', 'Aktif'),
(2, 'A-02', 'Kampus A', 'Soto Pak Hadi', 'Soto & Sup', 'Hadi Santoso', 'Senin-Jumat, 07.30-15.30 WIB', 'Soto ayam Lamongan kuah kuning gurih dengan taburan koya melimpah.', '[]', 'Aktif'),
(3, 'A-03', 'Kampus A', 'Bakso Cak Dul', 'Bakso & Mi', 'Abdul Rahman', 'Senin-Sabtu, 08.00-16.30 WIB', 'Bakso daging sapi asli dengan pilihan bakso urat, pentol puyuh, dan gorengan renyah.', '[]', 'Aktif'),
(4, 'A-04', 'Kampus A', 'Kopi Sudut Kampus', 'Kopi & Minuman', 'Raka Pratama', 'Senin-Jumat, 07.00-17.00 WIB', 'Kopi susu gula aren, matcha latte, dan minuman dingin teman mengerjakan tugas.', '[]', 'Aktif'),
(5, 'A-05', 'Kampus A', 'Dapur Nusantara', 'Nasi & Lauk', 'Dewi Lestari', 'Senin-Jumat, 07.30-15.00 WIB', 'Aneka lauk prasmanan Nusantara mulai dari rendang, sayur asem, hingga telur balado.', '[]', 'Aktif'),
(6, 'A-06', 'Kampus A', 'Mie Ayam Barokah', 'Bakso & Mi', 'Agus Setiawan', 'Senin-Jumat, 08.00-16.00 WIB', 'Mie ayam pangsit kenyal dengan topping ayam kecap manis gurih.', '[]', 'Aktif'),
(7, 'A-07', 'Kampus A', 'Jus Segar Ceria', 'Jus & Minuman', 'Citra Wulandari', 'Senin-Jumat, 08.00-16.00 WIB', 'Aneka jus buah segar tanpa pemanis buatan, sop buah, dan es jeruk peras.', '[]', 'Aktif'),
(8, 'A-08', 'Kampus A', 'Pojok Jajanan', 'Jajan & Camilan', 'Lina Marlina', 'Senin-Jumat, 07.00-16.00 WIB', 'Risol mayo, pastel, tahu walik, dimsum, dan jajanan pasar untuk jeda kuliah.', '[]', 'Aktif'),
(9, 'A-09', 'Kampus A', 'Penyetan Mbak Rini', 'Ayam & Nasi', 'Rini Handayani', 'Senin-Jumat, 09.00-16.30 WIB', 'Penyetan lele, tempe, tahu, dan bebek goreng dengan sambal terasi dadakan.', '[]', 'Aktif'),
(10, 'B-01', 'Kampus B', 'Warung Mbak Yanti', 'Nasi & Lauk', 'Yanti Rahayu', 'Senin-Jumat, 07.00-16.00 WIB', 'Nasi campur, rawon, dan nasi pecel pincuk favorit mahasiswa Kampus B.', '[]', 'Aktif'),
(11, 'B-02', 'Kampus B', 'Geprek Mas Bro', 'Ayam & Nasi', 'Budi Santoso', 'Senin-Jumat, 08.00-16.30 WIB', 'Ayam geprek level 1-5 dengan pilihan sambal bawang, sambal matah, dan keju.', '[]', 'Aktif'),
(12, 'B-03', 'Kampus B', 'Kedai Kopi Kampus B', 'Kopi & Minuman', 'Fajar Nugroho', 'Senin-Sabtu, 07.30-17.00 WIB', 'Racikan kopi lokal, es cokelat, dan roti bakar hangat.', '[]', 'Aktif'),
(13, 'B-04', 'Kampus B', 'Soto Ayam Lamongan B', 'Soto & Sup', 'Slamet Riyadi', 'Senin-Jumat, 07.30-15.30 WIB', 'Soto ayam kampung kuah bening dan kuning lengkap dengan sate telur puyuh.', '[]', 'Aktif'),
(14, 'B-05', 'Kampus B', 'Jajanan & Gorengan B', 'Jajan & Camilan', 'Nurul Hidayah', 'Senin-Jumat, 07.00-16.00 WIB', 'Cireng bumbu rujak, pisang cokelat, sosis bakar, dan pentol pedas.', '[]', 'Aktif'),
(15, 'C-01', 'Kampus C', 'Kantin Sehat C', 'Nasi & Lauk', 'Wulan Sari', 'Senin-Jumat, 07.30-15.30 WIB', 'Menu sehat gizi seimbang, nasi merah, capcay, dan ayam panggang madu.', '[]', 'Aktif'),
(16, 'C-02', 'Kampus C', 'Mie & Bakso Ceria', 'Bakso & Mi', 'Hendra Wijaya', 'Senin-Jumat, 08.00-16.00 WIB', 'Mie pangsit Jakarta, bakso komplit, dan mie pedas level kampus.', '[]', 'Aktif'),
(17, 'C-03', 'Kampus C', 'Minuman Segar C', 'Jus & Minuman', 'Dina Kartika', 'Senin-Jumat, 08.00-16.00 WIB', 'Es teh jumbo, es jeruk, milkshake taro, dan aneka camilan ringan.', '[]', 'Aktif');

-- ===== DATA AWAL AKUN DEMO =====
INSERT INTO users (id, username, email, password_hash, full_name, role, tenant_id) VALUES
(1, 'irsyad.prasista', 'irsyad.prasista@student.unusa.ac.id', '123456', 'IRSYAD PRASISTA R.', 'pembeli', NULL),
(2, 'warungbusiti', 'siti.aminah@kantin.unusa.ac.id', '123456', 'Siti Aminah', 'penjual', 1),
(3, 'adminkantin', 'admin@unusa.ac.id', 'admin123', 'Admin Kantin UNUSA', 'admin', NULL);

-- ===== DATA AWAL MENU =====
INSERT INTO menus (id, tenant_id, name, category, price, description, status, is_verified) VALUES
(1, 1, 'Nasi Ayam Geprek', 'Makanan', 15000, 'Ayam goreng renyah digeprek dengan sambal bawang, nasi hangat, mentimun, dan lalapan.', 'Aktif', 1),
(2, 1, 'Nasi Ayam Goreng', 'Makanan', 15000, 'Ayam ungkep bumbu kuning digoreng garing dengan sambal tomat segar.', 'Aktif', 1),
(3, 1, 'Nasi Goreng Spesial', 'Makanan', 17000, 'Nasi goreng kampung dengan telur mata sapi, suwiran ayam, dan kerupuk.', 'Aktif', 1),
(4, 1, 'Tahu Crispy', 'Jajan', 8000, 'Tahu goreng tepung renyah disajikan dengan cabai rawit dan saus sambal.', 'Aktif', 1),
(5, 1, 'Es Teh Manis', 'Minuman', 4000, 'Teh seduh wangi melati dengan es batu kristal menyegarkan.', 'Aktif', 1),
(6, 1, 'Jus Mangga', 'Minuman', 10000, 'Jus buah mangga harum manis segar, kental dan tidak terlalu manis.', 'Aktif', 1),
(7, 1, 'Nasi Telur Barendo', 'Makanan', 12000, 'Telur dadar crispy khas Padang dengan sambal ijo dan nasi pulen.', 'Menunggu Verifikasi', 0),
(8, 2, 'Soto Ayam Koya', 'Makanan', 14000, 'Soto ayam kuah hangat dengan soun, kol, telur rebus, dan bubuk koya gurih.', 'Aktif', 1),
(9, 2, 'Es Jeruk Peras', 'Minuman', 6000, 'Perasan jeruk manis asli tanpa sirup buatan.', 'Aktif', 1),
(10, 3, 'Bakso Urat Komplit', 'Makanan', 16000, 'Bakso urat besar, 3 bakso halus, tahu isi, mie kuning, dan gorengan.', 'Aktif', 1),
(11, 4, 'Es Kopi Susu Aren', 'Minuman', 13000, 'Espresso arabika-robusta berpadu susu segar dan gula aren organik.', 'Aktif', 1),
(12, 5, 'Nasi Rendang Sapi', 'Makanan', 20000, 'Daging sapi empuk bumbu rendang Minang dengan daun singkong.', 'Aktif', 1),
(13, 6, 'Mie Ayam Pangsit', 'Makanan', 13000, 'Mie lembut dengan topping ayam manis dan 2 pangsit rebus.', 'Aktif', 1),
(14, 7, 'Jus Alpukat Cokelat', 'Minuman', 12000, 'Alpukat mentega segar diblender kental dengan susu cokelat.', 'Aktif', 1),
(15, 8, 'Risol Mayo Smoked Beef', 'Jajan', 5000, 'Risol isi daging asap, telur rebus, dan saus mayo creamy.', 'Aktif', 1),
(16, 9, 'Penyetan Lele Sambal Terasi', 'Makanan', 14000, 'Lele goreng garing, tahu tempe, lalapan segar, dan sambal ulek.', 'Aktif', 1),
(17, 10, 'Nasi Pecel Madiun', 'Makanan', 12000, 'Sayuran rebus segar, sambal kacang gurih, rempeyek, dan telur ceplok.', 'Aktif', 1),
(18, 11, 'Ayam Geprek Sambal Matah', 'Makanan', 16000, 'Ayam geprek renyah dengan topping sambal matah wangi serai.', 'Aktif', 1),
(19, 12, 'Matcha Latte Ice', 'Minuman', 14000, 'Bubuk matcha Jepang premium dengan susu full cream.', 'Aktif', 1),
(20, 15, 'Nasi Merah Ayam Madu', 'Makanan', 18000, 'Nasi merah pulen, dada ayam panggang madu, dan tumis brokoli.', 'Aktif', 1);

-- ===== DATA AWAL ULASAN =====
INSERT INTO reviews (tenant_id, menu_id, user_id, user_name, rating, rasa_makanan, penyajian_makanan, kebersihan_makanan, porsi_makanan, kesesuaian_harga, comment) VALUES
(1, 1, 1, 'Nadia Putri', 5, 'Enak', 'Rapi', 'Bersih', 'Pas', 'Sesuai', 'Ayamnya renyah, sambalnya pas dan porsinya mengenyangkan. Pilihan favorit saat jeda kuliah!'),
(1, 1, 1, 'Ahmad Rizki', 5, 'Enak', 'Rapi', 'Bersih', 'Pas', 'Sesuai', 'Sambalnya mantap dan ayamnya tidak berminyak. Porsinya cukup, harganya juga bersahabat untuk mahasiswa.'),
(2, 8, 1, 'Faisal Akbar', 5, 'Enak', 'Rapi', 'Bersih', 'Banyak', 'Sesuai', 'Kuahnya hangat dan koyanya bisa tambah sendiri. Cocok banget buat sarapan pagi sebelum masuk kelas.'),
(5, 12, 1, 'Rizal Pratama', 3, 'Cukup', 'Cukup', 'Cukup', 'Kurang', 'Kurang sesuai', 'Rasa bumbu rendangnya lumayan, tapi saat jam makan siang antreannya cukup lama.');

-- ===== DATA AWAL SURVEI =====
INSERT INTO surveys (tenant_id, user_id, user_name, skor_penyajian, skor_layanan, skor_kebersihan, skor_kecepatan, saran) VALUES
(1, 1, 'Nadia Putri', 5, 5, 5, 4, 'Pertahankan kebersihan meja dan keramahan penjualnya.'),
(5, 1, 'Rizal Pratama', 4, 3, 4, 3, 'Mohon percepat pelayanan saat jam istirahat pukul 12.00 WIB.');
