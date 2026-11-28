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
