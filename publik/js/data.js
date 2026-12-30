/* Isi yang tidak berubah-ubah. Menu, harga, paket, gerai, dan ahli gizi dimuat dari database
   (lihat js/db.js) dan diisi ke wadah di bawah ini saat halaman dibuka.
   Gambar tiap menu memakai id-nya: img/tingkat/<id>.webp, img/atas/<id>.webp, img/putar/<id>.webp */

const MENU = [];
const HARGA = {};
const PAKET = {};
const GERAI = [];
const AHLI = [];

/* tambahan gizi untuk porsi besar dan extra protein */
const TAMBAH = { besar: { kkal: 110, p: 0, k: 22, l: 2 }, extra: { kkal: 75, p: 12, k: 0, l: 3 } };

const KATEGORI = { tinggi: 'Tinggi protein', seimbang: 'Seimbang', rendah: 'Rendah kalori' };
const ALERGEN = { kacang: 'Kacang & wijen', ikan: 'Ikan & seafood', telur: 'Telur', kedelai: 'Kedelai' };

/* jam antar = jam tiba di tempatmu. Senin sampai Sabtu, tanpa kiriman sore */
const SLOT = { pagi: ['Pagi', '06.30–08.30', 'Sarapan, sampai sebelum berangkat'], siang: ['Siang', '10.30–12.00', 'Sampai sebelum jam makan siang'] };
/* pesanan lama yang masih memakai slot sore tetap bisa ditampilkan */
const SLOT_LAMA = { sore: ['Sore', '16.30–18.00', 'Kiriman sore (jadwal lama)'] };
const slotDari = (k) => SLOT[k] || SLOT_LAMA[k] || SLOT.siang;
/* kurir berangkat dari dapur, per slot */
const BERANGKAT = { pagi: '06.00', siang: '10.00', sore: '16.00' };
const CATAT_4JAM = 'Sebaiknya dimakan dalam 4 jam setelah diterima.';
/* tanggal merah: dapur tetap buka, tapi menunya terbatas (menu yang libur = true). Diisi dari tabel tanggal_merah */
const MERAH = new Map();
const merahDi = (iso) => MERAH.get(iso) || '';
const bolehDi = (m, iso) => !MERAH.has(iso) || !!(m && m.libur);
const menuLibur = () => MENU.filter((m) => m.libur);

const AKTIVITAS = [[1.2, 'Jarang olahraga'], [1.375, '1–3 kali seminggu'], [1.55, '3–5 kali seminggu'], [1.725, 'Hampir setiap hari']];
const TUJUAN = { turun: ['Turun berat', 'turun'], otot: ['Tambah otot', 'otot'], jaga: ['Jaga berat', 'imbang'] };

/* kontak CS untuk tombol "Butuh bantuan?" (nomor WhatsApp format internasional, tanpa +) */
const CS_WA = '6281155500188';
