# KANTIN-KU (Katalog Tenant Kantin UNUSA) — Full-Stack PHP & MySQL (XAMPP / phpMyAdmin)

## Cara Instalasi & Menjalankan di XAMPP
1. Ekstrak folder `kanantin-unusa` ke `C:\xampp\htdocs\kanantin-unusa\` (timpa folder lama jika sudah ada).
2. Nyalakan **Apache** dan **MySQL** di XAMPP Control Panel.
3. Buka **phpMyAdmin** (`http://localhost/phpmyadmin`), klik database `kanantin_unusa`, lalu masuk ke tab **Import** dan pilih file `database/kanantin_unusa_v2.sql` (sudah termasuk tabel denah).
   > Sudah punya database lama? Cukup impor `database/migrasi_denah.sql` ke database yang sama. Tabel denah juga dibuat otomatis saat aplikasi pertama dibuka.
4. Buka aplikasi melalui browser di:
   **`http://localhost/<nama-folder-proyek>/`** (contoh: `http://localhost/KANANTIN_UNUSA/`)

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
