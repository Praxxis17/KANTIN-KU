-- Migrasi v3: jawaban survei per pertanyaan (JSON).
-- Catatan: kolom ini juga ditambahkan otomatis oleh api/api.php saat aplikasi dibuka.
ALTER TABLE `surveys` ADD COLUMN `jawaban` TEXT NULL AFTER `skor_kecepatan`;
