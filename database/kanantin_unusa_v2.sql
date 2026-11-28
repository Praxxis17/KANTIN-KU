-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 28, 2026 at 10:12 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `kanantin_unusa`
--

-- --------------------------------------------------------

--
-- Table structure for table `menus`
--

CREATE TABLE `menus` (
  `id` int(11) NOT NULL,
  `tenant_id` int(11) NOT NULL,
  `name` varchar(120) NOT NULL,
  `category` enum('Makanan','Minuman','Jajan') NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `description` text DEFAULT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  `status` enum('Aktif','Menunggu Verifikasi','Tidak Aktif') DEFAULT 'Menunggu Verifikasi',
  `is_verified` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `menus`
--

INSERT INTO `menus` (`id`, `tenant_id`, `name`, `category`, `price`, `description`, `image_url`, `status`, `is_verified`, `created_at`) VALUES
(22, 19, 'Nasi Campur', 'Makanan', 12000.00, 'lauk bisa pilih ikan, ayam, telur', NULL, 'Aktif', 1, '2026-11-27 14:44:17'),
(23, 19, 'Es Teh Manis', 'Minuman', 3000.00, 'es teh segar butuh saat cuaca panas', NULL, 'Aktif', 1, '2026-11-27 14:48:24');

-- --------------------------------------------------------

--
-- Table structure for table `reviews`
--

CREATE TABLE `reviews` (
  `id` int(11) NOT NULL,
  `tenant_id` int(11) NOT NULL,
  `menu_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `user_name` varchar(120) NOT NULL,
  `rating` tinyint(4) NOT NULL CHECK (`rating` between 1 and 5),
  `rasa_makanan` enum('Kurang enak','Cukup','Enak') NOT NULL,
  `penyajian_makanan` enum('Kurang rapi','Cukup','Rapi') NOT NULL,
  `kebersihan_makanan` enum('Kurang bersih','Cukup','Bersih') NOT NULL,
  `porsi_makanan` enum('Kurang','Pas','Banyak') NOT NULL,
  `kesesuaian_harga` enum('Kurang sesuai','Cukup','Sesuai') NOT NULL,
  `comment` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `reviews`
--

INSERT INTO `reviews` (`id`, `tenant_id`, `menu_id`, `user_id`, `user_name`, `rating`, `rasa_makanan`, `penyajian_makanan`, `kebersihan_makanan`, `porsi_makanan`, `kesesuaian_harga`, `comment`, `created_at`) VALUES
(6, 19, 22, 1, 'IRSYAD PRASISTA R.', 5, 'Enak', 'Rapi', 'Bersih', 'Pas', 'Sesuai', 'enak banget bikin kenyang', '2026-11-27 14:49:53');

-- --------------------------------------------------------

--
-- Table structure for table `surveys`
--

CREATE TABLE `surveys` (
  `id` int(11) NOT NULL,
  `tenant_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `user_name` varchar(120) NOT NULL,
  `skor_penyajian` tinyint(4) NOT NULL CHECK (`skor_penyajian` between 1 and 5),
  `skor_layanan` tinyint(4) NOT NULL CHECK (`skor_layanan` between 1 and 5),
  `skor_kebersihan` tinyint(4) NOT NULL CHECK (`skor_kebersihan` between 1 and 5),
  `skor_kecepatan` tinyint(4) NOT NULL CHECK (`skor_kecepatan` between 1 and 5),
  `saran` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `surveys`
--

INSERT INTO `surveys` (`id`, `tenant_id`, `user_id`, `user_name`, `skor_penyajian`, `skor_layanan`, `skor_kebersihan`, `skor_kecepatan`, `saran`, `created_at`) VALUES
(3, 19, 1, 'IRSYAD PRASISTA R.', 4, 5, 3, 5, 'okee sip dah buat cak min', '2026-11-27 14:50:32');

-- --------------------------------------------------------

--
-- Table structure for table `tenants`
--

CREATE TABLE `tenants` (
  `id` int(11) NOT NULL,
  `code` varchar(10) NOT NULL,
  `campus` enum('Kampus A','Kampus B','Kampus C') NOT NULL,
  `name` varchar(120) NOT NULL,
  `category` varchar(80) NOT NULL,
  `owner_name` varchar(120) NOT NULL,
  `operating_hours` varchar(100) DEFAULT 'Senin-Jumat, 07.00-16.00 WIB',
  `description` text DEFAULT NULL,
  `images` text DEFAULT NULL COMMENT 'JSON array path gambar tenant',
  `status` enum('Aktif','Nonaktif') DEFAULT 'Aktif',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tenants`
--

INSERT INTO `tenants` (`id`, `code`, `campus`, `name`, `category`, `owner_name`, `operating_hours`, `description`, `images`, `status`, `created_at`) VALUES
(19, 'B-06', 'Kampus B', 'Warung Cak Min', 'Nasi Campur', 'Pak Min', 'Senin-Jumat, 08.00-17.00 WIB', 'sedia nasi campur', '[\"uploads\\/tenants\\/tenant_1795787418_0_35593e.jpg\",\"uploads\\/tenants\\/tenant_1795787418_1_814f68.jpg\"]', 'Aktif', '2026-11-27 13:50:18'),
(20, 'A-01', 'Kampus A', 'Kantin Tante Juice F&B', 'Jajan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Jus dan Jajanan', '[\"uploads\\/tenants\\/tenant_1795853559_0_86a6dd.jpeg\",\"uploads\\/tenants\\/tenant_1795853559_1_c3b9e4.jpeg\",\"uploads\\/tenants\\/tenant_1795853559_2_15f003.jpeg\",\"uploads\\/tenants\\/tenant_1795853559_3_b1f60a.jpeg\"]', 'Aktif', '2026-11-28 08:12:39'),
(21, 'A-02', 'Kampus A', 'Kantin Umma Gavin', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Penyetan', '[\"uploads\\/tenants\\/tenant_1795853716_0_015c0e.jpeg\",\"uploads\\/tenants\\/tenant_1795853716_1_f99d45.jpeg\",\"uploads\\/tenants\\/tenant_1795853716_2_105e77.jpeg\"]', 'Aktif', '2026-11-28 08:15:16'),
(22, 'A-03', 'Kampus A', 'Es Teh Saudagar', 'Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Minuman Teh dan Susu Segar', '[\"uploads\\/tenants\\/tenant_1795853823_0_1932bc.jpeg\",\"uploads\\/tenants\\/tenant_1795853823_1_a5bef5.jpeg\",\"uploads\\/tenants\\/tenant_1795853823_2_ef84a9.jpeg\",\"uploads\\/tenants\\/tenant_1795853823_3_65c9e7.jpeg\"]', 'Aktif', '2026-11-28 08:17:03'),
(23, 'A-04', 'Kampus A', 'Plan Warkop Angkringan (Kampus A)', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Rice Bowl, Nasi Bakar, dan Minuman Segar', '[\"uploads\\/tenants\\/tenant_1795854245_0_912c6f.jpg\",\"uploads\\/tenants\\/tenant_1795854245_1_4d6914.jpg\",\"uploads\\/tenants\\/tenant_1795854245_2_8fd4c5.jpg\"]', 'Aktif', '2026-11-28 08:24:05'),
(25, 'B-04', 'Kampus B', 'Plan Warkop Angkringan (Kampus B)', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Rice Bowl, Nasi Bakar, dan Minuman Segar', '[\"uploads\\/tenants\\/tenant_1795854509_0_739e7e.jpg\",\"uploads\\/tenants\\/tenant_1795854509_1_42b390.jpg\",\"uploads\\/tenants\\/tenant_1795854509_2_ed7153.jpg\"]', 'Aktif', '2026-11-28 08:28:29'),
(26, 'C-03', 'Kampus C', 'Plan Warkop Angkringan (Kampus C)', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Rice Bowl, Nasi Bakar, dan Minuman Segar', '[\"uploads\\/tenants\\/tenant_1795854553_0_2bbe37.jpg\",\"uploads\\/tenants\\/tenant_1795854553_1_cd6f45.jpg\",\"uploads\\/tenants\\/tenant_1795854553_2_ab5603.jpg\",\"uploads\\/tenants\\/tenant_1795854553_3_81492b.jpg\"]', 'Aktif', '2026-11-28 08:29:13'),
(27, 'A-05', 'Kampus A', 'Warung Nasi Babat Mbak Sri', 'Makanan dan Minuman', 'Mbak Sri', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Nasi Babat', '[\"uploads\\/tenants\\/tenant_1795854842_0_653dc6.jpeg\"]', 'Aktif', '2026-11-28 08:34:02'),
(28, 'A-06', 'Kampus A', 'Teh Hitam & Teh Hijau', 'Jajanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Bakso dan Aneka Minuman Segar', '[\"uploads\\/tenants\\/tenant_1795854945_0_6cbefc.jpeg\",\"uploads\\/tenants\\/tenant_1795854945_1_e524bd.jpeg\"]', 'Aktif', '2026-11-28 08:35:45'),
(30, 'A-07', 'Kampus A', 'Kantin Bu Joko', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Nasi Bungkus dan Minuman Segar', '[]', 'Aktif', '2026-11-28 08:37:14'),
(31, 'B-01', 'Kampus B', 'Soto Ayam khas Lamongan, Sotoku', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Soto Ayam Gurih dan Aneka Jus', '[\"uploads\\/tenants\\/tenant_1795855158_0_edc46f.jpg\",\"uploads\\/tenants\\/tenant_1795855158_1_738f84.jpg\"]', 'Aktif', '2026-11-28 08:39:18'),
(32, 'B-02', 'Kampus B', 'Penyetan dan Nasi Pecel Mbak Tin', 'Makanan dan Minuman', 'Bu Tin', 'Senin-Jumat, 07.30-16.00 WIB', 'Nasi Pecel, Aneka Penyetan, Botok, Sayur,Gorengan, dan Minuman Segar', '[\"uploads\\/tenants\\/tenant_1795855613_0_2a8b3e.jpg\",\"uploads\\/tenants\\/tenant_1795855613_1_e234fd.jpg\",\"uploads\\/tenants\\/tenant_1795855613_2_bcf98e.jpg\"]', 'Aktif', '2026-11-28 08:46:53'),
(33, 'B-03', 'Kampus B', 'Ayam Geprek, Ayam Celup, dan Bakso', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Sedia Ayam Geprek level 1-5', '[\"uploads\\/tenants\\/tenant_1795855867_0_dc54c5.jpg\"]', 'Aktif', '2026-11-28 08:51:07'),
(34, 'C-01', 'Kampus C', 'AiAi Snack, Potato Fun Fries', 'Jajan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Jajanan Kentang dan Minuman Segar', '[\"uploads\\/tenants\\/tenant_1795856206_0_f9c985.jpg\",\"uploads\\/tenants\\/tenant_1795856206_1_fba509.jpg\",\"uploads\\/tenants\\/tenant_1795856206_2_ed3d31.jpg\",\"uploads\\/tenants\\/tenant_1795856206_3_2959e9.jpg\",\"uploads\\/tenants\\/tenant_1795856206_4_658aaf.jpg\",\"uploads\\/tenants\\/tenant_1795856206_5_569fe3.jpg\",\"uploads\\/tenants\\/tenant_1795856206_6_7ed643.jpg\"]', 'Aktif', '2026-11-28 08:56:46'),
(35, 'C-02', 'Kampus C', 'Kantin Mrinio', 'Makanan dan Minuman', '-', 'Senin-Jumat, 07.30-16.00 WIB', 'Aneka Makanan, Snack, dan Minuman', '[\"uploads\\/tenants\\/tenant_1795856369_0_7a285c.jpg\",\"uploads\\/tenants\\/tenant_1795856369_1_51ea48.jpg\"]', 'Aktif', '2026-11-28 08:59:29');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `username` varchar(50) NOT NULL,
  `email` varchar(120) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `full_name` varchar(120) NOT NULL,
  `role` enum('pembeli','penjual','admin') NOT NULL DEFAULT 'pembeli',
  `tenant_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `email`, `password_hash`, `full_name`, `role`, `tenant_id`, `created_at`) VALUES
(1, 'irsyad.prasista', 'irsyad.prasista@student.unusa.ac.id', '123456', 'IRSYAD PRASISTA R.', 'pembeli', NULL, '2026-11-27 08:12:19'),
(2, 'warungbusiti', 'siti.aminah@kantin.unusa.ac.id', '123456', 'Siti Aminah', 'penjual', NULL, '2026-11-27 08:12:19'),
(3, 'adminkantin', 'admin@unusa.ac.id', 'admin123', 'Admin Kantin UNUSA', 'admin', NULL, '2026-11-27 08:12:19'),
(4, 'syamdhin', 'syam@gmail.com', 'qwerty', 'DHIN SYAMSUDIN', 'pembeli', NULL, '2026-11-27 08:46:36'),
(5, 'ilhamgod', 'ilhamgod@gmail.com', '$2y$10$z/eSLEwxsGWQwfMgDQ9pl.mOIEoza5oAXRpQ4ufZhvV4hA4nNPAXu', 'MUHAMMAD ILHAM ARDIANSYAH', 'pembeli', NULL, '2026-11-28 09:08:44');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `menus`
--
ALTER TABLE `menus`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_menu_tenant` (`tenant_id`);

--
-- Indexes for table `reviews`
--
ALTER TABLE `reviews`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_rev_tenant` (`tenant_id`),
  ADD KEY `fk_rev_menu` (`menu_id`),
  ADD KEY `fk_rev_user` (`user_id`);

--
-- Indexes for table `surveys`
--
ALTER TABLE `surveys`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_srv_tenant` (`tenant_id`),
  ADD KEY `fk_srv_user` (`user_id`);

--
-- Indexes for table `tenants`
--
ALTER TABLE `tenants`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `fk_user_tenant` (`tenant_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `menus`
--
ALTER TABLE `menus`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=24;

--
-- AUTO_INCREMENT for table `reviews`
--
ALTER TABLE `reviews`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `surveys`
--
ALTER TABLE `surveys`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `tenants`
--
ALTER TABLE `tenants`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=36;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `menus`
--
ALTER TABLE `menus`
  ADD CONSTRAINT `fk_menu_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `reviews`
--
ALTER TABLE `reviews`
  ADD CONSTRAINT `fk_rev_menu` FOREIGN KEY (`menu_id`) REFERENCES `menus` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_rev_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_rev_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `surveys`
--
ALTER TABLE `surveys`
  ADD CONSTRAINT `fk_srv_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_srv_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `fk_user_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

-- =========================================================================
-- MIGRASI: DENAH KANTIN (tata letak per kampus, dapat diatur admin)
-- Aman diimpor ke database `kanantin_unusa` yang sudah ada (tidak menyentuh
-- tabel lain). Mengisi ulang denah Kampus A, B, dan C ke tata letak bawaan.
-- Catatan: aplikasi juga membuat tabel ini otomatis saat pertama dibuka,
-- jadi file ini opsional / untuk instalasi baru lewat phpMyAdmin.
-- =========================================================================

CREATE TABLE IF NOT EXISTS `floorplan_settings` (
  `campus` varchar(20) NOT NULL,
  `grid_cols` int(11) NOT NULL DEFAULT 24,
  `grid_rows` int(11) NOT NULL DEFAULT 10,
  PRIMARY KEY (`campus`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `floorplan_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campus` varchar(20) NOT NULL,
  `item_type` varchar(10) NOT NULL COMMENT 'stall | tables | door',
  `tenant_id` int(11) DEFAULT NULL,
  `label` varchar(80) NOT NULL DEFAULT '',
  `pos_x` int(11) NOT NULL DEFAULT 0,
  `pos_y` int(11) NOT NULL DEFAULT 0,
  `width` int(11) NOT NULL DEFAULT 3,
  `height` int(11) NOT NULL DEFAULT 3,
  `orient` varchar(10) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_fp_campus` (`campus`),
  KEY `idx_fp_tenant` (`tenant_id`),
  CONSTRAINT `fk_fp_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

DELETE FROM `floorplan_items`;

INSERT INTO `floorplan_settings` (`campus`, `grid_cols`, `grid_rows`) VALUES
('Kampus A', 27, 11),
('Kampus B', 24, 10),
('Kampus C', 24, 11)
ON DUPLICATE KEY UPDATE `grid_cols` = VALUES(`grid_cols`), `grid_rows` = VALUES(`grid_rows`);

INSERT INTO `floorplan_items` (`campus`, `item_type`, `tenant_id`, `label`, `pos_x`, `pos_y`, `width`, `height`, `orient`) VALUES
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-01' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 1', 0, 0, 3, 3, ''),
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-02' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 2', 3, 0, 3, 3, ''),
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-03' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 3', 6, 0, 3, 3, ''),
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-04' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 4', 9, 0, 3, 3, ''),
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-05' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 5', 12, 0, 3, 3, ''),
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-06' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 6', 15, 0, 3, 3, ''),
('Kampus A', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'A-07' AND `campus` = 'Kampus A' LIMIT 1), 'Kantin 7', 18, 0, 3, 3, ''),
('Kampus A', 'stall', NULL, 'Kantin 8', 21, 0, 3, 3, ''),
('Kampus A', 'stall', NULL, 'Kantin 9', 24, 0, 3, 3, ''),
('Kampus A', 'door', NULL, 'Pintu Masuk/Keluar', 0, 3, 5, 2, 'left'),
('Kampus A', 'door', NULL, 'Pintu Masuk/Keluar', 22, 3, 5, 2, 'right'),
('Kampus A', 'tables', NULL, 'Meja, Kursi', 2, 5, 5, 6, 'v'),
('Kampus A', 'tables', NULL, 'Meja, Kursi', 8, 5, 5, 6, 'v'),
('Kampus A', 'tables', NULL, 'Meja, Kursi', 14, 5, 5, 6, 'v'),
('Kampus A', 'tables', NULL, 'Meja, Kursi', 20, 5, 5, 6, 'v'),
('Kampus B', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'B-01' AND `campus` = 'Kampus B' LIMIT 1), 'Kantin 1', 0, 0, 4, 3, ''),
('Kampus B', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'B-02' AND `campus` = 'Kampus B' LIMIT 1), 'Kantin 2', 4, 0, 4, 3, ''),
('Kampus B', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'B-03' AND `campus` = 'Kampus B' LIMIT 1), 'Kantin 3', 8, 0, 4, 3, ''),
('Kampus B', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'B-04' AND `campus` = 'Kampus B' LIMIT 1), 'Kantin 4', 12, 0, 4, 3, ''),
('Kampus B', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'B-06' AND `campus` = 'Kampus B' LIMIT 1), 'Kantin 5', 16, 0, 4, 3, ''),
('Kampus B', 'tables', NULL, 'Meja, Kursi', 0, 4, 3, 6, 'v'),
('Kampus B', 'tables', NULL, 'Meja, Kursi', 4, 4, 3, 6, 'v'),
('Kampus B', 'tables', NULL, 'Meja, Kursi', 8, 4, 3, 6, 'v'),
('Kampus B', 'tables', NULL, 'Meja, Kursi', 12, 4, 3, 6, 'v'),
('Kampus B', 'tables', NULL, 'Meja, Kursi', 16, 4, 3, 6, 'v'),
('Kampus B', 'door', NULL, 'Pintu Masuk/Keluar', 20, 4, 4, 5, 'down'),
('Kampus C', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'C-01' AND `campus` = 'Kampus C' LIMIT 1), 'Kantin 1', 11, 1, 3, 3, ''),
('Kampus C', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'C-02' AND `campus` = 'Kampus C' LIMIT 1), 'Kantin 2', 15, 1, 3, 3, ''),
('Kampus C', 'stall', (SELECT `id` FROM `tenants` WHERE `code` = 'C-03' AND `campus` = 'Kampus C' LIMIT 1), 'Kantin 3', 19, 1, 3, 3, ''),
('Kampus C', 'tables', NULL, 'Meja, Kursi', 0, 0, 4, 5, 'v'),
('Kampus C', 'tables', NULL, 'Meja, Kursi', 5, 0, 4, 5, 'v'),
('Kampus C', 'tables', NULL, 'Meja, Kursi', 0, 6, 4, 5, 'v'),
('Kampus C', 'tables', NULL, 'Meja, Kursi', 5, 6, 4, 5, 'v'),
('Kampus C', 'tables', NULL, 'Meja, Kursi', 10, 7, 4, 3, 'h'),
('Kampus C', 'tables', NULL, 'Meja, Kursi', 15, 7, 4, 3, 'h'),
('Kampus C', 'door', NULL, 'Pintu Masuk/Keluar', 20, 5, 4, 5, 'down');
