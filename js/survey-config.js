// =========================================================================
// KONFIGURASI KUISIONER SURVEI KEPUASAN TENANT
// -------------------------------------------------------------------------
// Ubah daftar pertanyaan di bawah ini agar sesuai dengan file Excel rekapan
// survei kepuasan. Cukup edit teks `text` / tambah / hapus baris — halaman
// survei, rekap Monev, dan ekspor Excel akan mengikuti otomatis.
//
//   key   : kode unik pertanyaan (q1, q2, ... huruf kecil + angka, maks. 30 karakter)
//   group : kelompok skor lama di database ->
//           'penyajian' | 'layanan' | 'kebersihan' | 'kecepatan'
//   text  : kalimat pertanyaan (skala 1-5)
//
// Catatan: pertanyaan penutup "Saran spesifik untuk tenant ..." selalu
// ditambahkan otomatis di akhir survei.
// =========================================================================
const SURVEY_SCALE_LABELS = ['Sangat Tidak Setuju', 'Tidak Setuju', 'Netral', 'Setuju', 'Sangat Setuju'];

const SURVEY_GROUP_LABELS = {
  penyajian: 'Kualitas Makanan & Harga',
  layanan: 'Layanan',
  kebersihan: 'Kebersihan',
  kecepatan: 'Kecepatan'
};

// Sumber: file "Survei Kepuasan Kantin Baru UNUSA" (15 pernyataan skala 1-5).
const SURVEY_QUESTIONS = [
  { key: 'q1',  group: 'penyajian',  text: 'Rasa makanan sesuai harapan.' },
  { key: 'q2',  group: 'penyajian',  text: 'Porsi sesuai dengan harga.' },
  { key: 'q3',  group: 'penyajian',  text: 'Kualitas bahan makanan terasa segar dan layak.' },
  { key: 'q4',  group: 'penyajian',  text: 'Makanan disajikan pada suhu yang tepat.' },
  { key: 'q5',  group: 'kebersihan', text: 'Area memasak/penyajian terlihat bersih.' },
  { key: 'q6',  group: 'kebersihan', text: 'Penjual menerapkan standar kebersihan yang baik.' },
  { key: 'q7',  group: 'kebersihan', text: 'Meja dan area makan bersih.' },
  { key: 'q8',  group: 'kebersihan', text: 'Tempat sampah tersedia dan tidak menimbulkan bau.' },
  { key: 'q9',  group: 'kebersihan', text: 'Peralatan makan/kemasan bersih dan layak.' },
  { key: 'q10', group: 'kecepatan',  text: 'Waktu tunggu pesanan tergolong cepat.' },
  { key: 'q11', group: 'kecepatan',  text: 'Sistem antrean tertib dan jelas.' },
  { key: 'q12', group: 'layanan',    text: 'Penjual ramah dan komunikatif.' },
  { key: 'q13', group: 'penyajian',  text: 'Harga sesuai dengan kualitas makanan.' },
  { key: 'q14', group: 'layanan',    text: 'Metode pembayaran mudah dan praktis.' },
  { key: 'q15', group: 'layanan',    text: 'Informasi harga dan menu terlihat jelas.' }
];
