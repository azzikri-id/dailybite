# DailyBite

Web app langganan katering sehat di Bandung. Pelanggan memilih paket, lalu mengatur jadwal rantang Senin sampai Sabtu langsung dari HP: menjeda hari, mengganti menu, atau memindah hari, paling lambat pukul 18.00 sehari sebelumnya.

**Demo:** https://dailybite-96i.pages.dev

![Beranda DailyBite](docs/beranda.webp)

> Proyek untuk tim usaha DailyBite (mata kuliah Technopreneur). Pembayaran masih **simulasi** (Midtrans mode sandbox dan tombol "Bayar (demo)"), jadi tidak ada uang sungguhan. Profil ahli gizi di web adalah contoh dan diberi label "Contoh profil".

## Fitur

- Katalog 8 menu dengan kalori, protein, karbohidrat, lemak, alergen, dan filter
- 3 paket langganan (Hemat Kampus, Work Fit, Fit Goal), termasuk paket 12 porsi sarapan dan makan siang
- Halaman langganan: rantang 6 tingkat yang bisa dijeda, diganti menunya, atau dipindah harinya sampai batas 18.00 H-1
- Pesan satuan dengan keranjang, jam antar pagi (06.30–08.30) atau siang (10.30–12.00)
- Tanggal merah: dapur tetap buka dengan menu terbatas, dan jadwal yang sudah ada dirapikan otomatis
- Kalkulator kebutuhan gizi (Mifflin-St Jeor) dengan saran paket
- Konsultasi ahli gizi: jadwal, chat realtime, dan penilaian sesi
- Akun pelanggan: profil, alamat, alergi, riwayat pesanan, invoice

## Teknologi

| Bagian | Dipakai |
|---|---|
| Tampilan | HTML, CSS, JavaScript biasa (tanpa framework), animasi gulir buatan sendiri |
| Database dan login | Supabase (PostgreSQL, Auth, Realtime) dengan Row Level Security |
| Server | Cloudflare Pages Functions (`functions/api/*`) |
| Pembayaran | Midtrans Core API mode sandbox (QRIS dan virtual account) |
| Pengujian | Playwright (laptop dan HP) dan uji SQL dengan PGlite |

Harga, jadwal, batas ubah, dan status bayar dihitung oleh fungsi di database, bukan di browser, jadi total belanja tidak bisa diakali dari sisi pengguna. Hanya server (service role) yang bisa menandai pesanan lunas.

## Struktur

```
publik/              situs statis (index.html, css, js, gambar, font)
  js/app.js          layar dan aksi
  js/db.js           sambungan ke Supabase
  js/gerak.js        animasi rantang dan perpindahan layar
functions/api/       bayar, cek status, webhook Midtrans, bayar demo
lib/bayar.js         panggilan ke Midtrans dan Supabase dari server
supabase/            migrasi SQL dan data awal
docs/                gambar untuk README
```

## Menjalankan sendiri

1. **Supabase.** Buat project baru, lalu jalankan file ini di SQL Editor sesuai urutan:
   `migrations/20261225000000_dasar.sql` → `migrations/20261225010000_hak_tabel.sql` → `seed.sql` → `migrations/20261230000000_revisi_klien.sql` → `migrations/20261231000000_tanggal_merah.sql`
2. **Alamat dan kunci publik.** Ganti `SB_URL` dan `SB_KEY` di `publik/js/db.js`, dan `SUPABASE_URL` di `wrangler.toml`, dengan milik project-mu. Kunci publik (publishable) memang boleh ada di browser.
3. **Kunci rahasia.** Jangan ditulis di file. Untuk Cloudflare:
   ```
   npx wrangler pages secret put SUPABASE_SECRET_KEY
   npx wrangler pages secret put MIDTRANS_SERVER_KEY
   ```
   Untuk mencoba di laptop, salin `.dev.vars.contoh` menjadi `.dev.vars` lalu isi nilainya, kemudian jalankan `npx wrangler pages dev`.
4. **Deploy.** `npx wrangler pages deploy`

`DEMO_BAYAR = "1"` di `wrangler.toml` menyalakan tombol "Bayar (demo)" yang menandai pesanan lunas tanpa uang. Ganti jadi `"0"` sebelum web dipakai pelanggan sungguhan.

## Dibuat dengan bantuan AI

Kode, desain visual, aset 3D, dan skrip uji dibuat bersama Claude (Anthropic). Arsitektur, pilihan layanan, komunikasi dan revisi klien, pengaturan akun dan kunci rahasia, migrasi database, serta deploy dikerjakan dan diputuskan oleh pemilik proyek.
