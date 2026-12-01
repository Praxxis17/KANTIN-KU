# KANTIN-KU (Katalog Tenant Kantin UNUSA) — Full-Stack PHP & MySQL (XAMPP / phpMyAdmin)

## Cara Instalasi & Menjalankan di XAMPP
1. Ekstrak folder `kanantin-unusa` ke `C:\xampp\htdocs\kanantin-unusa\` (timpa folder lama jika sudah ada).
2. Nyalakan **Apache** dan **MySQL** di XAMPP Control Panel.
3. Buka **phpMyAdmin** (`http://localhost/phpmyadmin`), klik database `kanantin_unusa`, lalu masuk ke tab **Import** dan pilih file `database/kanantin_unusa_v2.sql` (sudah termasuk tabel denah).
   > Sudah punya database lama? Cukup impor `database/migrasi_denah.sql` ke database yang sama. Tabel denah juga dibuat otomatis saat aplikasi pertama dibuka.
4. Buka aplikasi melalui browser di:
   **`http://localhost/<nama-folder-proyek>/`** (contoh: `http://localhost/KANANTIN_UNUSA/`)

## Pembaruan v3
- **Login** otomatis mengenali peran (Pembeli / Penjual / Admin) dari database; pemilih peran & akun demo cepat dihapus.
- **Survei Kepuasan** memakai 15 pernyataan dari file Excel survei, tersimpan di `js/survey-config.js` (edit file ini bila kuisioner berubah). Jawaban per pertanyaan disimpan di kolom `surveys.jawaban` (dibuat otomatis; atau impor `database/migrasi_survei_v3.sql`).
- **Admin → Monev Ulasan**: klik tenant untuk detail ulasan, grafik tren rating, dan rekapan survei (Excel / Google Sheets). Ekspor ringkasan seluruh tenant dalam `.xlsx`.
- **Penjual → Ulasan & Survei** memakai tampilan detail yang sama; menu yang sudah terverifikasi bisa diedit penjual.
- Tombol **Kembali** di semua halaman, navbar & halaman responsif untuk smartphone.
- Ekspor `.xlsx` dibuat langsung di browser (`js/xlsx-lite.js`) tanpa library/internet tambahan.

## Akun Demo
| Peran | Username | Password |
| :--- | :--- | :--- |
| **Pembeli** | `irsyad.prasista` | `123456` |
| **Penjual Kantin** | `warungbusiti` | `123456` |
| **Admin** | `adminkantin` | `admin123` |

## Denah Kantin per Kampus
- Setiap kampus punya tata letak sendiri (Kampus A: 9 slot stan + 2 pintu, Kampus B: stan di atas + pintu ke bawah, Kampus C: meja di kiri + stan di kanan).
- **Admin → Kelola Denah**: tambah / ubah / hapus elemen denah (Stan Kantin, Meja & Kursi, Pintu).
  - Geser elemen untuk memindahkan, tarik kotak biru di sudut kanan-bawah untuk mengubah ukuran.
  - Panel di kanan untuk mengatur tenant pada stan, label, arah panah/bangku, serta posisi & ukuran numerik.
  - Ukuran area (kolom × baris) bisa diubah; tombol "Kembalikan ke bawaan" mengembalikan tata letak awal.
- Tabel: `floorplan_settings` dan `floorplan_items`. Data bawaan ada di `api/floorplan_seed.json`.
