{
/* ================= Alat bantu ================= */
const $ = (s, r = document) => r.querySelector(s);
const i = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IKON[n] || ''}</svg>`;
const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const rb = (n) => n.toLocaleString('id-ID');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const menu = (id) => MENU.find((m) => m.id === id);
const tekan = (v) => `aria-pressed="${!!v}"`;
const peta = (arr, f) => arr.map(f).join('');
const gelap = (w) => (Gerak.gelapkah(w) ? 'gelap' : '');
/* angka yang bergulir saat nilainya berubah */
const ang = (k, n, uang) => `<span class="angka" data-n="${Math.round(n)}" data-nk="${k}" ${uang ? 'data-rp' : ''}>${uang ? rp(n) : rb(Math.round(n))}</span>`;
const atasnya = (m, vt = '') => `<img class="mk" data-mangkuk="${m.id}" src="img/atas/${m.id}.webp" alt="" width="800" height="800" ${vt ? `style="view-transition-name:${vt}"` : ''}>`;
const kecilnya = (m) => `<img class="mk-kecil" src="img/atas/${m.id}.webp" alt="" width="800" height="800" loading="lazy">`;
const tingkat = (id) => `<img src="img/tingkat/${id}.webp" alt="" width="1000" height="800" draggable="false">`;
const bahan = (j, x, y, t = 0, v = 1, z = 1, diam = '') => `<i class="bahan terbang ${diam}" aria-hidden="true" data-x="${x}" data-y="${y}" data-t="${t}" data-v="${v}" data-z="${z}" style="background-image:url(img/lepas/${j}.webp)${diam ? `;left:${x * 100}%;top:${y * 100}%;scale:${z}` : ''}"></i>`;

/* ================= Keadaan ================= */
/* isi akun sebelum masuk; setelah masuk diganti data dari database (muatAkun di db.js) */
const akunKosong = () => ({
  uid: null, user: null, diri: { nama: '', email: '', wa: '', alamat: '' }, alamat: [], utama: '', kirimKe: 'lain',
  gizi: { tujuan: 'jaga', jk: 'L', bb: 65, tb: 168, usia: 24, akt: 1.375 }, adaGizi: false,
  tas: [], alergi: new Set(), alergiLain: '', catatanAlergi: '', notif: { batas: true, kurir: true, menu: false },
  langganan: false, berhenti: false, aktif: null, lgId: null, jadwal: [], labelPekan: [], seninPekan: [], pekan: 0, pilih: 0, akhir: '',
  pesanan: [], sesi: null, chat: [],
});
/* menu yang boleh masuk rantang, tergantung paketnya */
const menuPaket = (k) => MENU.filter((m) => m.kat.some((x) => (PAKET[k] ? PAKET[k].kategori_menu : []).includes(x)));
const perPorsi = (k) => { const o = PAKET[k] && PAKET[k].opsi[0]; return o ? o.harga / o.porsi : 0; };
const paketMurah = () => Object.keys(PAKET).reduce((a, k) => (perPorsi(k) < perPorsi(a) ? k : a));
const termurah = () => perPorsi(paketMurah());
const pendekDari = (id) => (menu(id) || { pendek: 'Menu' }).pendek;
const KATA = ['Nol', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas', 'Dua belas'];

const S = {
  ...akunKosong(), masuk: false, siap: false,
  coba: { jeda: [3] },
  saring: { tujuan: 'semua', kat: 'semua', maks: 520, tanpa: new Set(), urut: 'protein' },
  ukuran: {}, extra: {},
  pesan: { paket: 'fit', opsi: 'm6', besar: false, extra: false, slot: 'siang', terima: 'antar', titik: '' },
  sumber: 'paket', bayar: 'qris', catatanKurir: '',
  kirim: { tgl: '', slot: 'siang' }, ew: { dompet: 'gopay', kirim: false }, va: 'bca',
  konsul: { ahli: '', tgl: '', jam: '', cara: 'Chat', topik: 'Memenuhi target protein' },
  gerai: '', ambil: { jam: '', isi: {} },
  tab: 'diri', edit: null, editId: null, drafAlergi: new Set(), drafPaket: null, drafNilai: null, nilaiSesi: { n: 0 }, kabarNanti: null, terakhir: null,
  asal: {}, lanjut: null, tunda: null, baru: false, calon: null, lupa: false, pulih: false,
  tagihan: null, minta: {}, sampai: 0, terisi: {},
};
S.hitung = { ...S.gizi };

const targetGizi = (g = S.gizi) => {
  const bmr = 10 * g.bb + 6.25 * g.tb - 5 * g.usia + (g.jk === 'L' ? 5 : -161);   // Mifflin–St Jeor
  const f = { turun: .85, otot: 1.1, jaga: 1 }[g.tujuan];
  const kkal = Math.max(g.jk === 'L' ? 1500 : 1200, Math.round(bmr * g.akt * f / 50) * 50);
  const bmi = g.bb / (g.tb / 100) ** 2;
  /* BMI di atas 30: protein dihitung dari berat badan yang disesuaikan (berat ideal pada BMI 25 + 40% kelebihannya) */
  const ideal = 25 * (g.tb / 100) ** 2, acuan = bmi > 30 ? ideal + .4 * (g.bb - ideal) : g.bb;
  const p = Math.round(acuan * { turun: 1.8, otot: 1.9, jaga: 1.4 }[g.tujuan] / 5) * 5;
  const l = Math.round(kkal * .27 / 9 / 5) * 5;
  const k = Math.max(0, Math.round((kkal - p * 4 - l * 9) / 4 / 5) * 5);
  return { kkal, p, k, l, bmi };
};
const nilai = (m, besar, extra) => ['kkal', 'p', 'k', 'l'].reduce((o, x) => (o[x] = m[x] + (besar ? TAMBAH.besar[x] : 0) + (extra ? TAMBAH.extra[x] : 0), o), {});
const harga = (m, besar, extra) => (m.kat.includes('tinggi') ? HARGA.tinggi : HARGA.reguler) + (besar ? HARGA.besar : 0) + (extra ? HARGA.extra : 0);
const jmlTas = () => S.tas.reduce((a, t) => a + t.n, 0);
const totalTas = () => S.tas.reduce((a, t) => a + t.n * harga(menu(t.id), t.besar, t.extra), 0);
const opsiPaket = () => PAKET[S.pesan.paket].opsi.find((o) => o.id === S.pesan.opsi) || PAKET[S.pesan.paket].opsi[0];
const totalPaket = () => { const o = opsiPaket(); return o.harga + o.porsi * ((S.pesan.besar ? HARGA.besar : 0) + (S.pesan.extra ? HARGA.extra : 0)); };
const tempat = (id) => GERAI.find((g) => g.id === id);
const totalAmbil = () => Object.entries(S.ambil.isi).reduce((a, [id, n]) => a + n * harga(menu(id)), 0);

/* hari antar pesanan satuan yang dipilih, atau yang terdekat */
const kirimDipilih = () => { const hk = hariKirim(); return hk.find((x) => x.iso === S.kirim.tgl) || hk[0]; };
/* Satu ringkasan pesanan untuk layar bayar */
const ringkasan = () => {
  const p = S.pesan;
  if (S.sumber === 'satuan') { const d = kirimDipilih(); return { judul: `Satuan, ${jmlTas()} porsi`, total: totalTas(), terima: 'antar', mulai: d ? `${tglHari(d.iso, true)}, ${slotDari(S.kirim.slot)[1]}` : 'Belum ada hari antar',
    baris: S.tas.map((t) => [`${t.n} × ${menu(t.id).pendek}${t.besar ? ', besar' : ''}${t.extra ? ', extra protein' : ''}`, rp(t.n * harga(menu(t.id), t.besar, t.extra))]) }; }
  if (S.sumber === 'ambil') return { judul: `Ambil di ${(tempat(S.gerai) || { nama: 'gerai' }).nama}`, total: totalAmbil(), terima: 'gerai', mulai: S.ambil.jam ? `Hari ini, pukul ${S.ambil.jam}` : 'Pilih jam ambil',
    baris: Object.entries(S.ambil.isi).map(([id, n]) => [`${n} × ${menu(id).pendek}`, rp(n * harga(menu(id)))]) };
  if (S.sumber === 'konsul') return { judul: 'Konsultasi ahli gizi', total: HARGA.konsul, terima: 'daring', mulai: S.konsul.tgl && S.konsul.jam ? `${tglHari(S.konsul.tgl)}, pukul ${S.konsul.jam}` : 'Pilih jadwal dulu',
    baris: [[(AHLI.find((a) => a.id === S.konsul.ahli) || { nama: 'Ahli gizi' }).nama, rp(HARGA.konsul)]] };
  const o = opsiPaket(), P = PAKET[p.paket], b = [[`${P.nama}, ${o.porsi} porsi`, rp(o.harga)]];
  if (p.besar) b.push([`Porsi besar × ${o.porsi}`, rp(o.porsi * HARGA.besar)]);
  if (p.extra) b.push([`Extra protein × ${o.porsi}`, rp(o.porsi * HARGA.extra)]);
  return { judul: `Paket ${P.nama}`, total: totalPaket(), terima: p.terima, mulai: `${tglHari(seninMulai(), true)}, ${(o.sehari > 1 ? SLOT.pagi : SLOT.siang)[1]}`, baris: b };
};
const totalAktif = (a = S.aktif) => { const o = PAKET[a.paket].opsi.find((x) => x.id === a.opsi) || PAKET[a.paket].opsi[0]; return o.harga + o.porsi * ((a.besar ? HARGA.besar : 0) + (a.extra ? HARGA.extra : 0)); };
const opsiDari = (a) => PAKET[a.paket].opsi.find((x) => x.id === a.opsi) || PAKET[a.paket].opsi[0];
const DOMPET = { gopay: 'GoPay', ovo: 'OVO', dana: 'DANA', shopeepay: 'ShopeePay' };
const BANK = { bca: ['BCA', '39358'], mandiri: ['Mandiri', '89608'], bni: ['BNI', '8578'], bri: ['BRI', '26215'] };
const namaDepan = () => esc(S.diri.nama.split(' ')[0]);
const menuKena = (m) => m.alergen.filter((a) => S.masuk && S.alergi.has(a));
/* layar yang hanya bisa dibuka setelah masuk, dan alasannya untuk ditampilkan di layar masuk */
const ALASAN = { langganan: 'melihat dan mengatur langganan', profil: 'membuka profilmu', keranjang: 'melihat keranjang', bayar: 'melanjutkan pembayaran', qris: 'melanjutkan pembayaran', ewallet: 'melanjutkan pembayaran', va: 'melanjutkan pembayaran',
  berhasil: 'melihat pesananmu', chat: 'membuka ruang chat', target: 'mengubah target gizi', pesanan: 'melihat pesananmu', invoice: 'melihat invoice', 'atur-paket': 'mengatur paket', 'sesi-selesai': 'melihat ringkasan sesi' };
const tamu = (alasan, a, d) => { if (S.masuk) return false; S.lanjut = { r: rute(), alasan, a, d }; ke('masuk'); return true; };

/* ================= Potongan yang dipakai ulang ================= */
const NAV = [['menu', 'Menu'], ['paket', 'Paket'], ['kalkulator', 'Kalkulator gizi'], ['konsultasi', 'Konsultasi'], ['gerai', 'Gerai']];
const logo = (polos, terang) => `<a class="logo ${polos ? 'polos' : ''}" href="#beranda" aria-label="DailyBite, ke beranda"><img src="img/emblem.png" alt="" width="275" height="294"><img src="img/tulisan${terang ? '-terang' : ''}.png" alt="" width="392" height="88"></a>`;
const INDUK = { chat: 'konsultasi', 'sesi-selesai': 'konsultasi', 'atur-paket': 'langganan', pesanan: 'profil', invoice: 'profil' };
const kini = (r, x) => (r === x || (x === 'menu' && r.startsWith('menu-')) || INDUK[r] === x ? 'aria-current="page"' : '');

const atas = (r) => `<header class="atas">${logo()}
  <nav aria-label="Utama">${peta(NAV, ([x, n]) => `<a href="#${x}" ${kini(r, x)}>${n}</a>`)}</nav>
  <div class="kanan">
    <a class="kotak-ikon" id="tas" href="#keranjang" aria-label="Keranjang, ${S.masuk ? jmlTas() : 0} porsi" ${kini(r, 'keranjang')}>${i('tas')}${S.masuk && jmlTas() ? `<span class="hitung">${jmlTas()}</span>` : ''}</a>
    ${S.masuk ? `<a class="tb kecil atas-tb" href="#langganan" ${kini(r, 'langganan')}>Langganan saya</a><a class="ava" href="#profil" aria-label="Profil ${esc(S.diri.nama)}" ${kini(r, 'profil')}>${esc(S.diri.nama[0] || 'A')}</a>`
      : `<a class="atas-taut" href="#masuk">Masuk</a><a class="tb kecil atas-tb" href="#daftar">Daftar</a>`}
  </div></header>`;
const atasRingkas = (r) => `<header class="atas">${logo()}<div class="kanan">${r === 'berhasil' || r === 'terdaftar' ? `<a class="atas-taut" href="#beranda">Ke beranda</a>` : `<a class="atas-taut" href="#${balikTagihan(r)}">${i('kiri')}Kembali</a>`}</div></header>`;
/* tombol Kembali di layar bayar: ke asal pesanan, atau ke detail pesanan kalau tagihannya dibuka lagi */
const balikTagihan = (r) => { if (r === 'bayar') return { paket: 'paket', satuan: 'keranjang', ambil: 'gerai', konsul: 'konsultasi' }[S.sumber]; const id = rute().split('/')[1]; return id && !(S.tagihan && S.tagihan.id === id) ? 'pesanan/' + id : 'bayar'; };
const tabBawah = (r) => `<nav class="tab-bawah" aria-label="Menu cepat">${peta([['beranda', 'beranda', 'Beranda'], ['menu', 'menu', 'Menu'], ['paket', 'paket', 'Paket'], ['langganan', 'kalender', 'Langganan'], [S.masuk ? 'profil' : 'masuk', 'user', 'Akun']], ([x, k, n]) => `<a href="#${x}" ${kini(r, x)}>${i(k)}<span>${n}</span></a>`)}</nav>`;

const bawah = () => `<footer class="blirik" data-latar="#0d5f30"><div class="ajak"><h2>Senin depan sudah bisa mulai</h2><div><p>Coba satu porsi dulu juga boleh. Cocok rasanya, baru langganan.</p><div class="baris"><a class="tb" href="#paket">Pilih paket</a><a class="tb garis" href="#menu">Lihat menu</a></div></div></div>
  <div class="kolom"><div>${logo(true, true)}<p>Katering sehat siap santap di Bandung, mulai ${rp(termurah())} per porsi.</p></div>
  <div><h3>Layanan</h3><ul>${peta([['menu', 'Menu minggu ini'], ['paket', 'Paket langganan'], ['kalkulator', 'Kalkulator gizi'], ['konsultasi', 'Konsultasi ahli gizi']], ([x, n]) => `<li><a href="#${x}">${n}</a></li>`)}</ul></div>
  <div><h3>Akun</h3><ul>${peta([['langganan', 'Atur atau jeda jadwal'], ['gerai', 'Gerai dan drop-point'], ['profil', 'Profil dan invoice']], ([x, n]) => `<li><a href="#${x}">${n}</a></li>`)}</ul></div>
  <div><h3>Hubungi kami</h3><ul><li>halo@dailybite.id</li><li>WhatsApp 0811-5550-0188</li><li>Jl. Cihampelas No. 88, Bandung</li></ul></div></div>
  <div class="akhir"><span>© 2026 DailyBite</span><span>Rantang di gambar adalah ilustrasi, kemasan aslinya bisa berbeda.</span></div></footer>`;

const opTb = (a, v, on, isi, lain = '') => `<button type="button" class="op" data-a="${a}" data-v="${v}" ${tekan(on)} ${lain}>${isi}</button>`;
/* rantang tertutup utuh; n = berapa rantang */
const rantangMini = (n = 1) => `<div class="mini-rt" aria-hidden="true">${'<img src="img/rantang.webp" alt="" width="500" height="807">'.repeat(n)}</div>`;

const PW = { hemat: ['#ffdcc4', 'tempe-teriyaki'], work: ['#ff7a14', 'salad-ayam-wijen'], fit: ['#201a17', 'beef-blackpepper'] };
const panelPaket = (k, pilih) => { const p = PAKET[k], o = p.opsi[0], [w, id] = PW[k] || ['#ffdcc4', MENU[0].id], on = pilih && S.pesan.paket === k;
  return `<article class="pn ${gelap(w)} ${on ? 'pilih' : ''}" style="--latar:${w}"><div class="pn-isi"><p>${p.untuk}</p><h3>${p.nama}</h3><div class="pn-hg"><b>${rp(o.harga / o.porsi)}</b><span>per porsi<br>${rp(o.harga)} untuk ${o.porsi} porsi</span></div>
    <ul>${peta(p.isi, (x) => `<li>${i('cek')}${x}</li>`)}</ul>
    <button class="tb ${k === 'fit' ? '' : 'gelap'}" data-a="pilihPaket" data-v="${k}" ${pilih ? tekan(on) : 'data-ke="paket"'}>${on ? i('cek') + 'Dipilih' : 'Pilih ' + p.nama}</button></div>
    <img class="pn-mk" src="img/tingkat/${id}.webp" alt="" width="1000" height="800" loading="lazy"></article>`; };

/* ================= Layar ================= */
const L = {};

const MINGGU_ASAL = [['Senin', 'ayam-madu', '#ffdcc4'], ['Selasa', 'bowl-sambal-matah', '#ffbe55'], ['Rabu', 'beef-blackpepper', '#201a17'], ['Kamis', 'ayam-bakar-tempe', '#ff7a14'], ['Jumat', 'dori-sambal-matah', '#cfe6b8'], ['Sabtu', 'tofu-edamame', '#ffb57a']];
let MINGGU = MINGGU_ASAL;   // diisi ulang setelah katalog dimuat (siapkanKatalog)
/* satu tingkat per hari antar; rangka.webp digambar untuk enam tingkat */
const rantangTutup = () => { const N = MINGGU.length; return `${peta(MINGGU, ([, id], k) => `<div class="tk" style="z-index:${N - k};--d:${(N - 1 - k) * .09}s;--b:${N - 1 - k}">${tingkat(id)}</div>`)}
    <div class="ttp" style="--d:.55s"><img src="img/tutup.webp" alt="" width="1000" height="800"></div><div class="rgk" style="--d:.73s"><img src="img/rangka.webp" alt="" width="1000" height="1975"></div>`; };
const angkaCoba = () => { const j = S.coba.jeda, aktif = MINGGU.filter((_, n) => !j.includes(n));
  return `<div><b>${ang('c-porsi', aktif.length)}</b><span>porsi diantar</span></div><div><b>${ang('c-p', aktif.reduce((a, [, id]) => a + menu(id).p, 0))} g</b><span>protein minggu ini</span></div><div><b>${ang('c-simpan', j.length)}</b><span>porsi dijeda</span></div>`; };
/* bahan yang melayang di beranda: jenis, x, y, muncul di layar ke berapa, kecepatan, ukuran */
const MELAYANG = [['tomat', .565, .20, 0, .9, .95], ['brokoli', .945, .27, 0, 1.2, 1.15], ['cabai', .585, .70, 0, 1.4, 1.1], ['jeruk', .93, .72, 0, 1.7, 1.2], ['edamame', .895, .10, 0, .8, .6], ['telur', .53, .45, 0, 1.1, .8],
  ['tomat', .93, .30, 1, 1.1, 1.15], ['daun', .07, .42, 1.05, 1.3, 1.1], ['jeruk', .86, .22, 1.2, .9, .8], ['cabai', .08, .36, 1.8, 1.2, 1.2], ['edamame', .92, .28, 1.82, 1.5, .9], ['brokoli', .85, .16, 1.9, 1, 1],
  ['brokoli', .08, .32, 2.64, 1.2, 1.25], ['tomat', .92, .24, 2.7, 1.4, 1], ['tempe', .07, .34, 3.46, 1.2, 1.15], ['timun', .92, .30, 3.5, 1.5, 1.05], ['cabai', .84, .16, 3.4, 1.7, .9], ['jeruk', .07, .34, 4.28, 1.2, 1.25], ['daun', .93, .28, 4.3, 1.4, 1.1], ['cabai', .16, .16, 4.4, 1, .9],
  ['edamame', .07, .32, 5.1, 1.2, 1.15], ['tomat', .92, .26, 5.12, 1.4, 1.05], ['timun', .85, .15, 5.2, 1.1, .9]];

L.beranda = () => `
<section class="panggung" data-latar="#ff7a14"><div class="lekat">
  <div class="hero-teks"><h1>Seminggu sehat, tinggal buka</h1>
    <p>Rantangan sehat di Bandung, Senin sampai Sabtu. Kalori dan protein tiap porsi ditulis jelas, dan harinya bisa dijeda.</p>
    <div class="baris">${S.masuk && S.langganan ? '<a class="tb gelap" href="#langganan">Atur rantangku</a><a class="tb garis" href="#menu">Pesan satuan</a>' : '<a class="tb gelap" href="#paket">Mulai langganan</a><a class="tb garis" href="#menu">Coba satu porsi</a>'}</div>
    <p class="mulai">Mulai <b>${rp(termurah())}</b> per porsi</p></div>
  <div class="rantang" aria-hidden="true">${rantangTutup()}</div>
  ${peta(MELAYANG, (b) => bahan(...b))}
  ${peta(MINGGU, ([h, id, w]) => { const m = menu(id), g = gelap(w); return `<article class="hari ${g}"><h2 class="hb" data-w="${w}">${h}</h2>
    <div class="hk"><h3>${m.nama}</h3><p>${m.bahan}</p><a class="tb kecil ${g ? '' : 'gelap'}" href="#menu-${id}" aria-label="Lihat isi ${m.nama}">Lihat isinya</a></div>
    <dl class="hn"><div><dt>Kalori</dt><dd>${m.kkal}<small>kkal</small></dd></div><div><dt>Protein</dt><dd>${m.p}<small>g</small></dd></div></dl></article>`; })}
  <nav class="titik" aria-label="Lompat ke hari">${peta(MINGGU, ([h]) => `<button aria-label="${h}" aria-current="false">${h.slice(0, 3)}</button>`)}</nav>
  <span class="petunjuk" aria-hidden="true">Gulir untuk membuka${i('bawah')}</span>
</div></section>

<section class="jeda-coba" data-latar="#fff1e8"><div class="jc-teks"><h2>Ada acara? Tarik harinya.</h2>
  <p class="sub">Ketuk salah satu tingkat untuk menjedanya. Batasnya pukul 18.00 sehari sebelumnya, tanpa perlu menghubungi admin.</p>
  <div class="jc-angka" id="jc-angka" role="status">${angkaCoba()}</div></div>
  <div class="tumpukan" id="coba" style="--n:${MINGGU.length}">${peta(MINGGU, ([h, id], k) => `<button class="tk" data-a="cobaJeda" data-v="${k}" aria-pressed="false">${tingkat(id)}<span class="kena"></span><span class="plester">${h}</span></button>`)}</div></section>

<section class="meja" data-latar="${MENU[0].warna}" style="--latar:${MENU[0].warna}"><div class="mj-teks"><h2>${KATA[MENU.length] || MENU.length} menu minggu ini</h2>
  <div class="mj-info">${peta(MENU, (m) => `<div class="mi ${gelap(m.warna)}" data-w="${m.warna}"><h3>${m.nama}</h3><dl><div><dt>Kalori</dt><dd>${m.kkal}<small>kkal</small></dd></div><div><dt>Protein</dt><dd>${m.p}<small>g</small></dd></div><div><dt>Harga</dt><dd>${rp(harga(m)).replace('Rp', '<small>Rp</small>')}</dd></div></dl><div class="baris"><button class="tb ${gelap(m.warna) ? '' : 'gelap'}" data-a="tambah" data-id="${m.id}" aria-label="Pesan ${m.nama}">${i('plus')}Pesan satuan</button><a class="tb garis" href="#menu-${m.id}" aria-label="Lihat isi ${m.nama}">Lihat isinya</a></div></div>`)}</div>
  <div class="mj-tombol"><button class="kotak-ikon isi" data-putar="-1" aria-label="Menu sebelumnya">${i('kiri')}</button><button class="kotak-ikon isi" data-putar="1" aria-label="Menu berikutnya">${i('kanan')}</button><span>atau putar mejanya</span></div></div>
  <div class="meja-area"><div class="roda">${peta(MENU, (m, k) => `<a href="#menu-${m.id}" style="--i:${k}" aria-label="${m.nama}">${atasnya(m)}</a>`)}</div></div></section>

<section class="banding" data-latar="#201a17"><h2>Harga satu porsi katering diet, di sini dapat tiga</h2>
  <div class="bd jatuh-saat-tampak"><figure><div class="susun" style="--n:1"><div class="tk" style="--b:0">${tingkat('dori-sambal-matah')}</div></div><figcaption><b>Rp74.400</b><span>1 porsi katering diet premium</span></figcaption></figure>
  <figure class="kita"><div class="susun" style="--n:3">${peta(['tofu-edamame', 'salad-ayam-wijen', 'tempe-teriyaki'], (id, k) => `<div class="tk" style="--b:${2 - k};--d:${(2 - k) * .16 + .1}s;z-index:${3 - k}">${tingkat(id)}</div>`)}</div><figcaption><b>${rp(3 * termurah())}</b><span>3 porsi ${PAKET[paketMurah()].nama}</span></figcaption></figure></div>
  <p class="sumber">Bisa semurah ini karena dimasak dapur katering lokal, jadi tidak menanggung biaya dapur pusat. Harga pembanding: Haibunda, 2024, harga terendah per porsi untuk paket 5 hari.</p></section>

<section class="paket-rumah" data-latar="#ffffff"><div class="pita"><h2>Satu rantang, enam porsi. Pilih isinya.</h2></div><div class="panel3">${peta(Object.keys(PAKET), (k) => panelPaket(k))}</div></section>

<section class="jalur" data-latar="#ffb57a"><h2>Dari dapur ke mejamu sebelum jam makan siang</h2>
  <div class="rute"><div class="rel"><div class="kurir"><img src="img/rantang.webp" alt="" width="500" height="807"></div></div>
  <ol>${peta([['18.00', 'Sehari sebelumnya', 'Batas terakhir ganti menu, pindah hari, atau jeda.'], ['Subuh', 'Dimasak dan ditimbang', 'Dapur mitra memasak sesuai jadwal semua pelanggan hari itu.'], ['06.30', 'Kiriman pagi', 'Sarapan sampai paling lambat 08.30. Statusnya bisa kamu pantau dari aplikasi.'], ['10.30', 'Kiriman siang', `Makan siang sampai paling lambat 12.00. ${CATAT_4JAM}`]], ([a, b, c]) => `<li><b>${a}</b><h3>${b}</h3><p>${c}</p></li>`)}</ol></div></section>`;

/* --- Katalog --- */
const hasilSaring = () => { const f = S.saring;
  const d = MENU.filter((m) => (f.tujuan === 'semua' || m.tujuan.includes(f.tujuan)) && (f.kat === 'semua' || (f.kat === 'nabati' ? m.nabati : m.kat.includes(f.kat))) && m.kkal <= f.maks && !m.alergen.some((a) => f.tanpa.has(a)));
  return d.sort({ protein: (a, b) => b.p - a.p, ringan: (a, b) => a.kkal - b.kkal, murah: (a, b) => harga(a) - harga(b) || b.p - a.p }[f.urut]); };
const awasAlergi = (m) => { const k = menuKena(m); return k.length ? `<span class="cap awas">${i('awas')}Ada ${k.map((a) => ALERGEN[a].toLowerCase()).join(', ')}</span>` : ''; };
const ubin = (m) => `<article class="ub ${gelap(m.warna)}" style="--latar:${m.warna};view-transition-name:u-${m.id}"><a class="ub-taut" href="#menu-${m.id}"><h3>${m.nama}</h3><p>${m.kkal} kkal<span>${m.p} g protein</span></p>${awasAlergi(m)}${atasnya(m, 'm-' + m.id)}</a>
  <div class="ub-bawah"><b>${rp(harga(m))}</b>${m.nabati ? '<span class="cap">Nabati</span>' : ''}<button class="kotak-ikon isi" data-a="tambah" data-id="${m.id}" aria-label="Tambah ${m.nama} ke pesanan">${i('plus')}</button></div></article>`;
const rakMenu = () => { const d = hasilSaring(); return d.length ? peta(d, ubin) : `<div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h3>Tidak ada menu yang cocok</h3><p>Naikkan batas kalori atau kurangi bahan yang disembunyikan.</p><button class="tb gelap" data-a="resetSaring">Hapus semua filter</button></div>`; };
L.menu = () => { const f = S.saring, t = targetGizi();
  return `<section class="kepala-menu" data-latar="#ffffff"><div class="km-judul"><h1>Menu minggu ini</h1>${S.masuk && S.adaGizi ? `<p>Target harianmu <b>${t.p} g protein</b>, <b>${rb(t.kkal)} kkal</b>. <a href="#target">Ubah</a></p>` : '<p>Belum tahu kebutuhanmu? <a href="#kalkulator">Hitung target gizi</a></p>'}</div>
  <div class="saring"><div class="pilah" role="group" aria-label="Tujuan">${peta([['semua', 'Semua'], ...Object.entries(TUJUAN).map(([k, v]) => [k, v[0]])], ([k, n]) => `<button data-a="saring" data-k="tujuan" data-v="${k}" ${tekan(f.tujuan === k)}>${n}</button>`)}</div>
    <div class="geser"><label for="maks">Maks. kalori</label><input id="maks" type="range" min="330" max="520" step="10" value="${f.maks}" data-i="maks" style="--p:${(f.maks - 330) / 1.9}%"><output id="maks-o" class="angka">${f.maks} kkal</output></div>
    <label class="urut">Urutkan <select id="urut" data-i="urut">${peta([['protein', 'Protein tertinggi'], ['ringan', 'Kalori terendah'], ['murah', 'Harga terendah']], ([k, n]) => `<option value="${k}" ${f.urut === k ? 'selected' : ''}>${n}</option>`)}</select></label>
    <div class="baris rapat" role="group" aria-label="Kategori">${peta([...Object.entries(KATEGORI), ['nabati', 'Nabati']], ([k, n]) => `<button class="keping" data-a="saring" data-k="kat" data-v="${k}" ${tekan(f.kat === k)}>${n}</button>`)}</div>
    <div class="baris rapat" role="group" aria-label="Sembunyikan bahan"><span>Tanpa</span>${peta(Object.entries(ALERGEN), ([k, n]) => `<button class="keping" data-a="tanpa" data-v="${k}" ${tekan(f.tanpa.has(k))}>${f.tanpa.has(k) ? i('x') : ''}${n}</button>`)}</div></div></section>
  <section class="mozaik" id="rak" data-latar="#ffffff">${rakMenu()}</section>`; };

/* --- Detail --- */
const giziDetail = (m) => { const b = !!S.ukuran[m.id], x = !!S.extra[m.id], g = nilai(m, b, x), t = targetGizi();
  return `<dl class="gizi">${peta([['Kalori', 'kkal', 'kkal'], ['Protein', 'p', 'g'], ['Karbohidrat', 'k', 'g'], ['Lemak', 'l', 'g']], ([n, k, s]) => { const pc = Math.round(g[k] / t[k] * 100); return `<div><dt>${n}</dt><dd>${ang('d-' + k + m.id, g[k])}<small>${s}</small></dd><dd class="pc"><i style="--p:${Math.min(100, pc)}%"></i>${pc}% target harian</dd></div>`; })}</dl>`; };
L.detail = (m) => { const b = !!S.ukuran[m.id], x = !!S.extra[m.id], g = gelap(m.warna), lanjut = MENU[(MENU.indexOf(m) + 1) % MENU.length];
  const bebas = Object.keys(ALERGEN).filter((a) => !m.alergen.includes(a)).map((a) => ALERGEN[a].toLowerCase());
  return `<section class="rinci ${g}" style="--latar:${m.warna}" data-latar="${m.warna}"><div class="rc-kiri"><a class="balik" href="#menu">${i('kiri')}Semua menu</a>
    <div class="putar ${b ? 'besar' : ''}" data-id="${m.id}" data-mangkuk="${m.id}" role="slider" tabindex="0" aria-label="Putar mangkuk" aria-valuemin="0" aria-valuemax="350" aria-valuenow="0" style="view-transition-name:m-${m.id}"><img src="img/putar/${m.id}-0.webp" alt="${m.nama}: ${m.bahan}" width="760" height="701" draggable="false"><canvas aria-hidden="true"></canvas></div>
    <span class="geser-hint" aria-hidden="true">${i('tukar')}Geser untuk memutar</span></div>
  <div class="rc-kanan"><h1>${m.nama}</h1>${menuKena(m).length ? `<div class="catat awas">${i('awas')}<div><b>Mengandung ${menuKena(m).map((a) => ALERGEN[a].toLowerCase()).join(', ')}</b><br>Bahan ini ada di catatan alergimu. <a href="#profil" data-a="keTab" data-v="alergi">Lihat catatan alergi</a></div></div>` : ''}<p class="sub">${m.cerita}</p>
    <div class="pilihan"><div class="pilah besar" role="group" aria-label="Ukuran porsi"><button data-a="ukuran" data-id="${m.id}" data-v="0" ${tekan(!b)}>Reguler</button><button data-a="ukuran" data-id="${m.id}" data-v="1" ${tekan(b)}>Besar <small>+${rb(HARGA.besar)}</small></button></div>
      <button class="keping tebal" data-a="extra" data-id="${m.id}" data-v="${x ? 0 : 1}" ${tekan(x)}>${i(x ? 'cek' : 'plus')}Extra protein <small>+${rb(HARGA.extra)}</small></button></div>
    <div id="gizi-d">${giziDetail(m)}</div>
    <div class="beli"><b class="hg">${ang('d-hg' + m.id, harga(m, b, x), 1)}</b><button class="tb ${g ? '' : 'gelap'}" data-a="tambah" data-id="${m.id}">${i('tas')}Pesan satuan</button><button class="tb garis" data-a="keJadwal" data-id="${m.id}">Masukkan ke jadwal</button></div></div></section>
  <section class="isi-detail" data-latar="#ffffff"><div><h2>Isinya</h2><ul class="takaran">${peta(m.isi, (z) => { const [a, q] = z.split(/, (?=\d)/); return `<li><span>${a}</span>${q ? `<b>${q}</b>` : ''}</li>`; })}</ul></div>
    <div><h2>Alergen</h2><p class="besar-teks">${m.alergen.length ? `Mengandung <b>${m.alergen.map((a) => ALERGEN[a].toLowerCase()).join(', ')}</b>.` : 'Tidak mengandung alergen utama.'}</p><p>Tidak memakai ${bebas.join(', ')}.</p><p>${S.masuk && S.adaGizi ? `Persentase gizi dihitung dari target harianmu, ${rb(targetGizi().kkal)} kkal. <a href="#target">Ubah target</a>` : `Persentase gizi memakai target contoh ${rb(targetGizi().kkal)} kkal. <a href="#kalkulator">Hitung targetmu sendiri</a>`}</p></div></section>
  <a class="lanjut ${gelap(lanjut.warna)}" href="#menu-${lanjut.id}" style="--latar:${lanjut.warna}" data-latar="${lanjut.warna}"><span>Menu berikutnya</span><b>${lanjut.nama}</b><img src="img/atas/${lanjut.id}.webp" alt="" width="800" height="800" loading="lazy"></a>`; };

/* --- Paket --- */
const asideRingkas = (aksi, hias = '') => { const r = ringkasan(); return `<div class="ringkas">${hias}<h2>${r.judul}</h2><dl>${peta(r.baris, ([a, b]) => `<div><dt>${a}</dt><dd class="angka">${b}</dd></div>`)}${r.terima === 'antar' || S.sumber === 'paket' ? '<div><dt>Ongkos kirim</dt><dd>Gratis</dd></div>' : ''}<div><dt>${{ konsul: 'Jadwal', satuan: 'Diantar', ambil: 'Diambil' }[S.sumber] || 'Mulai'}</dt><dd>${r.mulai}</dd></div></dl><div class="total"><span>Total</span><b>${ang('total', r.total, 1)}</b></div>${aksi}</div>`; };
/* jam tiba paket: 6 porsi = makan siang, 12 porsi = sarapan dan makan siang. Senin sampai Sabtu */
const jamPaket = (o, p) => `<div class="catat">${i('truk')}<div><b>${o.sehari > 1 ? 'Dua kali sehari, Senin sampai Sabtu' : 'Makan siang, Senin sampai Sabtu'}</b><br>${p.terima !== 'antar' ? 'Diambil sesuai jam buka tempat yang kamu pilih di bawah.'
  : o.sehari > 1 ? `Sarapan sampai ${SLOT.pagi[1]}, makan siang sampai ${SLOT.siang[1]}.` : `Sampai di tempatmu ${SLOT.siang[1]}.`} ${CATAT_4JAM}</div></div>`;
/* pilihan porsi, tambahan, jam, dan tempat terima; dipakai di Paket (a = 'pesan') dan Atur paket (a = 'aturPaket') */
const bagianPaket = (p, a) => { const P = PAKET[p.paket], o = opsiDari(p), hemat = !P.boleh_tambah, gerai = GERAI.filter((g) => g.jenis === 'gerai').map((g) => g.nama.replace('Gerai ', '')).join(', ');
  return `<section><h2>Berapa porsi?</h2>${P.opsi.length > 1 ? `<div class="opsi">${peta(P.opsi, (z) => opTb(a, z.id, o.id === z.id, `<b>${z.label}, ${rp(z.harga)}</b><span>${z.ket}</span><span>${rp(z.harga / z.porsi)} per porsi</span>`, 'data-k="opsi"'))}</div>`
      : p.paket === 'hemat' ? `<div class="catat">${i('kampus')}<div><b>${o.porsi} porsi seminggu, khusus mahasiswa</b><br>Tunjukkan KTM ke petugas titik kumpul saat pengambilan pertama.</div></div>` : `<div class="catat">${i('info')}<div><b>${o.label}, ${rp(o.harga)}</b><br>${o.ket}</div></div>`}</section>
    ${hemat ? '' : `<section><h2>Ada tambahan?</h2><div class="opsi">${opTb(a, p.besar ? 0 : 1, p.besar, `<b>Porsi besar</b><span>+${rp(HARGA.besar)} per porsi, nasi dan sayur +50%</span>`, 'data-k="besar"')}${opTb(a, p.extra ? 0 : 1, p.extra, `<b>Extra protein</b><span>+${rp(HARGA.extra)} per porsi, +12 g protein</span>`, 'data-k="extra"')}</div></section>
    <section><h2>Datang jam berapa?</h2>${jamPaket(o, p)}</section>`}
    <section><h2>Diterima di mana?</h2><div class="opsi">${peta([['antar', 'truk', 'Diantar ke alamat', 'Kos, rumah, atau kantor'], ['kampus', 'kampus', 'Drop-point kampus', 'Diambil bareng di titik kumpul'], ['gerai', 'toko', 'Ambil di gerai', gerai]].filter(([k]) => P.terima.includes(k) && (o.sehari < 2 || k === 'antar')), ([k, ic, x, y]) => opTb(a, k, p.terima === k, `${i(ic)}<b>${x}</b><span>${y}</span>`, 'data-k="terima"'))}</div>
      ${o.sehari > 1 ? `<p class="ket-kecil">Paket ${o.porsi} porsi diantar kurir ke alamatmu dua kali sehari, jadi tidak bisa diambil di kampus atau gerai.</p>` : ''}
      ${p.terima === 'antar' ? (a === 'aturPaket' ? `<label class="isian">Alamat pengantaran<input id="alamat" data-i="alamatPaket" value="${esc(p.alamat || '')}" placeholder="Nama jalan, nomor rumah, kecamatan" autocomplete="street-address" maxlength="300"></label>`
        : `<label class="isian">Alamat pengantaran<input id="alamat" data-i="diri" data-k="alamat" value="${esc(S.diri.alamat)}" placeholder="Nama jalan, nomor rumah, kecamatan" autocomplete="street-address" maxlength="300"></label>`)
      : `<label class="isian">${p.terima === 'kampus' ? 'Titik kumpul' : 'Gerai'}<select id="titik" data-i="titik" data-k="${a}">${peta(GERAI.filter((g) => g.jenis === p.terima), (g) => `<option value="${g.id}" ${p.titik === g.id ? 'selected' : ''}>${g.nama}, ${g.alamat} (${g.jam})</option>`)}</select></label>`}</section>`; };
/* pilihan yang tidak cocok dengan paketnya dirapikan */
const rapikan = (p) => { const P = PAKET[p.paket]; if (!P.opsi.some((o) => o.id === p.opsi)) p.opsi = P.opsi[0].id; if (!P.terima.includes(p.terima)) p.terima = P.terima[0];
  if (opsiDari(p).sehari > 1 && P.terima.includes('antar')) p.terima = 'antar';   // sarapan dan makan siang hanya diantar kurir
  const t = tempat(p.titik); if (p.terima !== 'antar' && (!t || t.jenis !== p.terima)) p.titik = (GERAI.find((g) => g.jenis === p.terima) || { id: '' }).id;
  if (!P.boleh_tambah) { p.besar = p.extra = false; p.slot = 'siang'; } };
L.paket = () => { S.sumber = 'paket'; const o = opsiPaket();
  return `<section class="pita" data-latar="#ffffff"><h1>Satu rantang, enam porsi</h1><p class="sub">Pilih isinya dulu, lalu atur pengirimannya. Semua paket bisa dijeda sampai pukul 18.00 sehari sebelumnya.</p>${S.masuk && S.langganan ? `<div class="catat">${i('info')}<div><b>Kamu sudah berlangganan ${PAKET[S.aktif.paket].nama}</b><br>Untuk mengganti paket yang sedang berjalan, buka <a href="#atur-paket">Atur paket</a>.</div></div>` : ''}</section>
  <div class="panel3 bisa-pilih" data-latar="#ffffff">${peta(Object.keys(PAKET), (k) => panelPaket(k, true))}</div>
  <section class="pita bagi" data-latar="#ffffff"><div class="langkah">${bagianPaket(S.pesan, 'pesan')}</div>
  <aside>${asideRingkas(`<a class="tb penuh" href="#bayar">Lanjut ke pembayaran</a><small>${S.masuk ? 'Menu minggu pertama kami isi otomatis. Kamu bisa menggantinya setelah membayar.' : 'Kamu akan diminta masuk atau daftar dulu sebelum membayar.'}</small>`, rantangMini(o.porsi / 6))}</aside></section>`; };

/* --- Checkout --- */
const alamatPilih = () => S.alamat.length ? `<div class="opsi satu">${peta(S.alamat, (a) => opTb('kirimKe', a.id, S.kirimKe === a.id, `${i(a.id === S.utama ? 'rumah' : 'pin')}<b>${esc(a.label)}${a.id === S.utama ? ' (utama)' : ''}</b><span>${esc(a.isi)}</span>`))}${opTb('kirimKe', 'lain', S.kirimKe === 'lain', `${i('plus')}<b>Alamat lain</b><span>Tulis alamat untuk pesanan ini</span>`)}</div>` : '';
const belumAda = () => (S.sumber === 'satuan' && !S.tas.length) || (S.sumber === 'ambil' && !Object.keys(S.ambil.isi).length);
const tanpaTagihan = () => (S.sumber === 'ambil' ? L.gerai() : L.keranjang());
L.bayar = () => { if (belumAda()) return tanpaTagihan();
  const r = ringkasan(), tt = () => tempat(S.sumber === 'ambil' ? S.gerai : S.pesan.titik), tulis = !S.alamat.length || S.kirimKe === 'lain';
  return `<section class="pita" data-latar="#ffffff"><h1>Periksa dan bayar</h1></section><section class="pita bagi sambung" data-latar="#ffffff"><div class="langkah">
    <section><h2>Penerima</h2><div class="dua"><label class="isian">Nama<input id="b-nama" data-i="diri" data-k="nama" value="${esc(S.diri.nama)}" autocomplete="name"></label><label class="isian">Nomor WhatsApp<input id="b-wa" data-i="diri" data-k="wa" value="${esc(S.diri.wa)}" inputmode="tel" autocomplete="tel"></label></div>
      ${r.terima === 'antar' ? `${alamatPilih()}${tulis ? `<label class="isian">Alamat${S.alamat.length ? ' untuk pesanan ini' : ''}<textarea id="b-alamat" data-i="diri" data-k="alamat" autocomplete="street-address" placeholder="Nama jalan, nomor rumah, kecamatan">${esc(S.diri.alamat)}</textarea>${S.alamat.length ? '' : '<small>Kami simpan juga di profilmu sebagai alamat utama.</small>'}</label>` : ''}<label class="isian">Patokan untuk kurir, kalau ada<input id="b-kurir" data-i="teks" data-k="catatanKurir" value="${esc(S.catatanKurir)}" placeholder="Pagar hitam, titip ke satpam"></label>` : r.terima === 'daring' || !tt() ? '' : `<div class="catat">${i('pin')}<div><b>${tt().nama}</b><br>${tt().alamat}</div></div>`}</section>
    ${S.sumber === 'konsul' ? '' : `<section><h2>Alergi atau pantangan</h2><div class="baris rapat">${peta([...Object.entries(ALERGEN), ['pedas', 'Tidak pedas']], ([k, n]) => `<button class="keping tebal" data-a="alergi" data-v="${k}" ${tekan(S.alergi.has(k))}>${n}</button>`)}</div><small>Diambil dari catatan alergi di profilmu. Perubahan di sini ikut tersimpan.</small><label class="isian">Catatan untuk dapur<input id="b-alergi" data-i="teks" data-k="catatanAlergi" value="${esc(S.catatanAlergi)}" placeholder="Sambalnya dipisah"></label></section>`}
    <section><h2>Cara bayar</h2><div class="opsi satu">${peta(CARA, ([k, ic, a, b]) => opTb('bayar', k, S.bayar === k, `${i(ic)}<b>${a}</b><span>${b}</span>`))}</div></section>
  </div><aside>${asideRingkas(`<button class="tb penuh" data-a="keTagihan">${i('gembok')}Bayar ${rp(r.total)}</button>`)}</aside></section>`; };

/* --- Tagihan: QRIS, e-wallet, virtual account --- */
const CARA = [['qris', 'qr', 'QRIS', 'Semua e-wallet dan mobile banking'], ['ewallet', 'dompet', 'E-wallet', 'GoPay, OVO, DANA, ShopeePay'], ['va', 'bank', 'Virtual account', 'BCA, Mandiri, BNI, BRI']];
const cariPesanan = (id) => S.pesanan.find((p) => p.id === id);
const batasBayar = (p) => `${tglHari(tglWib(new Date(p.bayarSebelum)))}, ${jamWib(p.bayarSebelum)}`;
const bisaDibayar = (p) => !!p && p.st === 'menunggu_bayar' && new Date(p.bayarSebelum).getTime() > Date.now();
/* tagihan diminta ke server pembayaran sekali saja per pesanan, cara, dan bank; hasilnya disimpan di S.minta */
const minta = (id, metode, kanal = '') => { const k = `${id}|${metode}|${kanal}`;
  if (!S.minta[k]) { S.minta[k] = { memuat: true, k };
    DB.mintaBayar(id, metode, kanal).then((d) => { S.minta[k] = { data: d, k }; }, (e) => { S.minta[k] = { galat: e.message, belum: !!e.belum, k }; })
      .then(() => { if (rute().split('/')[1] === id) gambar(); }); }
  const m = S.minta[k];   // kode QR / nomor VA yang sudah lewat masa berlakunya diganti dengan tombol "Buat kode baru"
  if (m.data && m.data.kedaluwarsa && new Date(m.data.kedaluwarsa).getTime() <= Date.now()) S.minta[k] = { habis: true, k };
  return S.minta[k]; };
/* catatan untuk pembayaran simulasi (Midtrans sandbox): cara membayarnya lewat Simulator Midtrans */
const catatSimulasi = (d, jenis, bank) => { if (!d || !d.simulator) return '';
  const [salin, teks] = jenis === 'va' ? [d.nomor_va, d.kode_perusahaan ? `Salin kode bayarnya, buka Simulator Midtrans, pilih Mandiri, isi bill code dengan ${esc(d.kode_perusahaan)} dan bill key dengan kode bayarnya, lalu selesaikan pembayarannya.`
      : `Salin nomor VA-nya, buka Simulator Midtrans${bank === 'BRI' ? ', pilih BRI' : ''}, tempel nomornya, lalu selesaikan pembayarannya.`]
    : d.qr_url ? [d.qr_url, 'Salin tautan kode QR, buka Simulator Midtrans, tempel tautannya, lalu selesaikan pembayarannya.']
    : [d.tautan, 'Salin tautan bayarnya, buka Simulator Midtrans, tempel di sana, lalu selesaikan pembayarannya.'];
  return `<div class="catat simulasi">${i('info')}<div><b>Mode simulasi, tidak ada uang sungguhan</b><br>${teks} Jangan bayar pakai aplikasi bank atau e-wallet sungguhan.
    <div class="baris rapat">${salin ? `<button class="tb kecil garis" data-a="salin" data-v="${esc(salin)}" data-t="Disalin. Tempel di Simulator Midtrans.">${jenis === 'va' ? (d.kode_perusahaan ? 'Salin kode bayar' : 'Salin nomor') : 'Salin tautan'}</button>` : ''}<a class="tb kecil gelap" href="${esc(d.simulator)}" target="_blank" rel="noopener">Buka Simulator Midtrans</a></div></div></div>`; };
/* tombol bayar demo (tanpa uang): muncul kalau server menyalakan DEMO_BAYAR */
let demoNyala = null;
const cekDemo = () => { if (demoNyala !== null) return; demoNyala = false;
  DB.demoAktif().then((a) => { demoNyala = a; if (a && ['qris', 'ewallet', 'va'].includes(layar())) gambar(); }); };
const catatDemo = (p) => (demoNyala ? `<div class="catat demo">${i('info')}<div><b>Mode demo</b><br>Tombol ini menandai pesanan sudah dibayar tanpa uang sungguhan. Hanya untuk mencoba web sebelum pembayaran online disambungkan.
  <div class="baris rapat"><button class="tb kecil gelap" data-a="bayarDemo" data-v="${p.id}">Bayar (demo) ${rp(p.total)}</button></div></div></div>` : '');
const aturSampai = (p, d) => { S.sampai = Math.min(new Date(p.bayarSebelum).getTime(), d && d.kedaluwarsa ? new Date(d.kedaluwarsa).getTime() : Infinity); };
const jam = () => { const s = Math.max(0, Math.floor((S.sampai - Date.now()) / 1000)), j = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d = s % 60, dua = (x) => String(x).padStart(2, '0');
  return j ? `${j}.${dua(m)}.${dua(d)}` : `${dua(m)}.${dua(d)}`; };
/* isi kotak tagihan sebelum kodenya siap, atau selama pembayaran online belum tersambung */
const tungguTagihan = (m, p) => `<div class="qr-tunggu">${m.memuat ? `${i('jam')}<span>Menyiapkan tagihan…</span>` : m.belum ? `${i('info')}<span>Pembayaran online belum tersambung. Pesanan ${p.id} sudah tersimpan dan menunggu pembayaran.</span>`
  : m.habis ? `${i('jam')}<span>Kode bayarnya sudah kedaluwarsa. Pesanan ${p.id} masih bisa dibayar sampai ${batasBayar(p)}.</span><button class="tb kecil gelap" data-a="mintaUlang" data-v="${esc(m.k)}">Buat kode baru</button>`
  : `${i('awas')}<span>${esc(m.galat || 'Tagihan belum bisa dibuat. Coba lagi sebentar, atau pilih cara bayar lain.')}</span><button class="tb kecil garis" data-a="mintaUlang" data-v="${esc(m.k)}">Coba lagi</button>`}</div>`;
/* pesanan yang sudah dibayar, atau yang lewat batas bayarnya, tidak ditagih lagi */
const tagihanTutup = (id) => { const p = cariPesanan(id); if (!p) return L.pesanan(id); if (bisaDibayar(p)) return '';
  return `<section class="layar-penuh qris" data-latar="#ff7a14"><div><h1>${p.lunas ? 'Pesanan ini sudah dibayar' : 'Batas bayarnya sudah lewat'}</h1><p>${p.lunas ? `${esc(p.judul)}, ${rp(p.total)}, dibayar dengan ${esc(p.bayar)}.` : `Pesanan ${p.id} tidak dibayar sampai ${batasBayar(p)}, jadi tidak kami proses. Kamu bisa memesan lagi.`}</p>
    <div class="baris"><a class="tb gelap" href="#pesanan/${p.id}">Lihat pesanan</a><a class="tb garis" href="#beranda">Ke beranda</a></div></div></section>`; };
const tbTagihan = (p, teks = 'Cek status pembayaran') => `<div class="baris"><button class="tb gelap" data-a="sudahBayar" data-v="${p.id}">${teks}</button><button class="tb garis" data-a="gantiCara" data-v="${p.id}">Ganti cara bayar</button></div>`;
const gbrQr = (url, alt) => `<img class="qr-gbr" src="${esc(url)}" alt="${alt}" width="300" height="300">`;
L.qris = (id) => { const t = tagihanTutup(id); if (t) return t; const p = cariPesanan(id), m = minta(id, 'qris'), d = m.data; aturSampai(p, d);
  return `<section class="layar-penuh qris" data-latar="#ff7a14"><div><h1>Scan untuk membayar ${rp(p.total)}</h1><p>${esc(p.judul)}. ${d && d.simulasi ? 'Ini tagihan simulasi: bayar lewat Simulator Midtrans seperti petunjuk di bawah, jangan di-scan pakai aplikasi sungguhan.' : 'Buka e-wallet atau mobile banking, pilih Scan, lalu arahkan ke kode.'} Halaman ini pindah sendiri begitu pembayaran masuk.</p>
    <p class="mundur"><b class="angka" id="mundur">${jam()}</b> tersisa</p>${catatSimulasi(d, 'qris')}${tbTagihan(p)}${catatDemo(p)}</div>
    <div class="qr">${d && d.qr_url ? gbrQr(d.qr_url, `Kode QRIS untuk membayar ${rp(p.total)}`) : tungguTagihan(m, p)}<b>QRIS</b><small>Nomor pesanan ${p.id}</small></div></section>`; };
L.ewallet = (id) => { const t = tagihanTutup(id); if (t) return t; const p = cariPesanan(id), e = S.ew, d = DOMPET[e.dompet], lewatQris = e.dompet === 'ovo' || e.dompet === 'dana';
  const m = e.kirim && !lewatQris ? minta(id, e.dompet) : null, x = m && m.data; aturSampai(p, x);
  return `<section class="layar-penuh qris tagihan" data-latar="#ff7a14"><div><h1>${x ? `Buka ${d} di HP-mu` : `Bayar ${rp(p.total)} pakai e-wallet`}</h1>
    ${m ? (x ? `<p>${x.simulasi ? `Tagihan simulasi ${rp(p.total)} sudah dibuat. Bayar lewat Simulator Midtrans seperti petunjuk di bawah.` : `Tagihan ${rp(p.total)} sudah dibuat di ${d}. Ketuk tombol di bawah untuk membuka aplikasinya${x.qr_url ? ', atau scan kodenya dari HP lain' : ''}, lalu setujui pembayaran dari DailyBite.`}</p><p class="mundur"><b class="angka" id="mundur">${jam()}</b> tersisa</p>${catatSimulasi(x, 'ewallet')}
      <div class="baris">${x.tautan ? `<a class="tb gelap" href="${esc(x.tautan)}" target="_blank" rel="noopener">Buka ${d}</a>` : ''}<button class="tb ${x.tautan ? 'garis' : 'gelap'}" data-a="sudahBayar" data-v="${p.id}">Cek status pembayaran</button><button class="tb garis" data-a="ewUlang">Ganti e-wallet</button></div>`
      : `${tungguTagihan(m, p)}<div class="baris"><button class="tb garis" data-a="ewUlang">Ganti e-wallet</button><button class="tb garis" data-a="gantiCara" data-v="${p.id}">Ganti cara bayar</button></div>`)
    : `<p>${esc(p.judul)}. Pilih e-wallet-nya dulu.</p><div class="baris rapat" role="group" aria-label="Pilih e-wallet">${peta(Object.entries(DOMPET), ([k, n]) => `<button class="keping tebal" data-a="ew" data-v="${k}" ${tekan(e.dompet === k)}>${n}</button>`)}</div>
      ${lewatQris ? `<div class="catat">${i('info')}<div><b>${d} dibayar lewat QRIS</b><br>Buka aplikasi ${d}, pilih Scan, lalu scan kode QRIS dari DailyBite.</div></div>` : ''}
      <div class="baris"><button class="tb gelap" data-a="ewKirim" data-v="${p.id}">${lewatQris ? 'Tampilkan QRIS' : `Bayar pakai ${d}`}</button><button class="tb garis" data-a="gantiCara" data-v="${p.id}">Ganti cara bayar</button></div>`}${catatDemo(p)}</div>
    <div class="qr kartu-bayar">${x && x.qr_url ? gbrQr(x.qr_url, `Kode QR ${d} untuk membayar ${rp(p.total)}`) : '<img src="img/emblem.png" alt="" width="275" height="294">'}<small>Tagihan dari DailyBite</small><b class="besar-rp angka">${rp(p.total)}</b><span class="cap">${i('dompet')}${d}</span>
      <ol class="tahap">${peta([`Buka aplikasi ${d}`, lewatQris ? 'Pilih Scan, lalu scan kode QRIS' : 'Buka tagihan dari DailyBite', `Periksa jumlahnya, lalu masukkan PIN ${d}`], (z, n) => `<li class="${x && n === 0 ? 'kini' : ''}">${z}</li>`)}</ol></div></section>`; };
L.va = (id) => { const t = tagihanTutup(id); if (t) return t; const p = cariPesanan(id), [b] = BANK[S.va], m = minta(id, 'va', S.va), x = m.data, no = x && x.nomor_va ? String(x.nomor_va) : '', kp = x && x.kode_perusahaan ? String(x.kode_perusahaan) : '';
  const langkah = S.va === 'mandiri'
    ? [['Lewat Livin’ by Mandiri', ['Buka aplikasi, lalu masuk.', 'Pilih Bayar, lalu E-Commerce atau Multipayment.', `Pilih penyedia jasa${kp ? ` dengan kode ${kp}` : ''}, lalu masukkan kode bayar${no ? ` ${no}` : ''}.`, `Pastikan jumlahnya ${rp(p.total)}, lalu masukkan PIN.`]],
      ['Lewat ATM Mandiri', ['Masukkan kartu dan PIN.', 'Pilih Bayar/Beli, lalu Lainnya, lalu Multipayment.', `Masukkan kode perusahaan${kp ? ` ${kp}` : ''} dan kode bayar${no ? ` ${no}` : ''}, lalu ikuti petunjuk di layar.`]]]
    : [[`Lewat m-${b}`, [`Buka aplikasi m-banking ${b}, lalu masuk.`, 'Pilih menu Transfer, lalu Virtual Account.', `Masukkan nomor${no ? ` ${no}` : ' virtual account'}.`, `Pastikan jumlahnya ${rp(p.total)}, lalu masukkan PIN.`]],
      [`Lewat ATM ${b}`, ['Masukkan kartu dan PIN.', 'Pilih Transaksi Lain, lalu Transfer, lalu Virtual Account.', `Masukkan nomor${no ? ` ${no}` : ' virtual account'}, lalu ikuti petunjuk di layar.`]]];
  return `<section class="layar-penuh qris tagihan" data-latar="#ff7a14"><div><h1>Transfer ${rp(p.total)} ke virtual account</h1><p>${esc(p.judul)}. Pilih bank, salin nomornya, lalu bayar lewat ${x && x.simulasi ? 'Simulator Midtrans' : 'm-banking, internet banking, atau ATM'}. Bayar sebelum <b>${batasBayar(p)}</b>.</p>
    <div class="baris rapat" role="group" aria-label="Pilih bank">${peta(Object.entries(BANK), ([k, [n]]) => `<button class="keping tebal" data-a="pilihBank" data-v="${k}" ${tekan(S.va === k)}>${n}</button>`)}</div>
    <div class="cara-bayar">${peta(langkah, ([j, l], n) => `<details ${n ? '' : 'open'}><summary>${j}</summary><ol>${peta(l, (z) => `<li>${z}</li>`)}</ol></details>`)}</div>
    ${catatSimulasi(x, 'va', b)}${tbTagihan(p, 'Saya sudah transfer')}${catatDemo(p)}</div>
    <div class="qr kartu-bayar"><span class="cap">${i('bank')}${b} Virtual Account</span>${no ? `${kp ? `<small>Kode perusahaan</small><b class="va-no angka">${esc(kp)}</b>` : ''}<small>${kp ? 'Kode bayar' : 'Nomor virtual account'}</small><b class="va-no angka">${esc(no).replace(/(\d{4})(?=\d)/g, '$1 ')}</b><button class="tb kecil garis" data-a="salin" data-v="${esc(no)}" data-t="Nomor disalin">Salin nomor</button>` : tungguTagihan(m, p)}
      <small>Jumlah transfer, harus sama persis</small><b class="besar-rp angka">${rp(p.total)}</b><button class="tb kecil garis" data-a="salin" data-v="${p.total}" data-t="Jumlah transfer disalin">Salin jumlah</button><small>Atas nama DailyBite</small></div></section>`; };

/* --- Pesanan yang sudah dibayar --- */
L.berhasil = (id) => { const p = cariPesanan(id || S.terakhir); if (!p || !p.lunas) return L.pesanan(id || '');
  const k = p.jenis;
  return `<section class="layar-penuh berhasil" data-latar="#ffbe55"><div class="rantang statis" id="rayakan" aria-hidden="true">${rantangTutup()}</div>
    <div><h1>${k === 'konsul' ? 'Sesinya sudah dipesan' : k === 'paket' ? 'Rantangmu siap diisi' : k === 'ambil' ? 'Pesananmu sedang disiapkan' : 'Pesananmu masuk dapur'}</h1><p>Terima kasih, ${namaDepan()}. ${k === 'konsul' ? 'Ruang chat dengan ahli gizimu ada di menu Konsultasi.' : k === 'paket' ? 'Menu minggu pertama sudah kami isi. Kamu bisa menggantinya sampai pukul 18.00 sehari sebelumnya.' : 'Status pesanannya bisa kamu lihat kapan saja dari profilmu.'}</p>
    ${p.kode ? `<div class="kode-ambil"><div><small>Kode ambil</small><b class="angka">${esc(p.kode)}</b><span>Tunjukkan ke kasir ${esc(p.alamat.split(',')[0])} pukul ${esc(p.jam)}</span></div></div>` : ''}
    <dl class="struk">${peta([['Nomor pesanan', p.id], ['Pesanan', esc(p.judul)], [{ konsul: 'Jadwal', ambil: 'Waktu ambil', satuan: 'Diantar' }[k] || 'Pengiriman pertama', p.mulai], ['Dibayar', `${rp(p.total)}, ${esc(p.bayar)}`]], ([a, b]) => `<div><dt>${a}</dt><dd class="angka">${b}</dd></div>`)}</dl>
    <div class="baris">${k === 'konsul' ? `<a class="tb gelap" href="#chat">Buka ruang chat</a>` : k === 'paket' ? `<a class="tb gelap" href="#langganan">Atur menu minggu pertama</a>` : `<a class="tb gelap" href="#pesanan/${p.id}">Lacak pesanan</a>`}<a class="tb garis" href="#invoice/${p.id}">${i('nota')}Lihat invoice</a></div></div></section>`; };

/* --- Detail pesanan dan pelacakan --- */
const pesananHariIni = () => { const hari = tglWib(), d = S.jadwal.flat().find((x) => x.tgl === hari && x.s === 'kini'); if (!d || !S.aktif) return null;
  const m = menu(d.m) || MENU[0], a = S.aktif, P = PAKET[a.paket] || { nama: '' }, sk = d.slot || a.slot || 'siang', sl = slotDari(sk), tt = tempat(a.titik);
  return { id: 'hari-ini', jenis: 'antar', judul: `Rantang ${HARI_L[hariKe(hari)]}: ${m.pendek}`, baris: [[`1 × ${m.nama}`, 'Bagian dari langganan']], total: 0, lunas: true, terima: a.terima,
    alamat: a.terima === 'antar' ? a.alamat || S.diri.alamat : tt ? `${tt.nama}, ${tt.alamat}` : '', bayar: `Langganan ${P.nama}`, mulai: `Hari ini, ${sl[1]}`, status: d.antar ? 'Sedang diantar' : 'Sedang dimasak',
    langkah: [['Menu dikunci', `${tglHari(tambahHari(hari, -1), true)}, 18.00`, 'ok'], ['Dimasak dan ditimbang', 'Di dapur mitra', d.antar ? 'ok' : 'kini'], ['Kurir berangkat', `Sekitar ${BERANGKAT[sk] || BERANGKAT.siang}`, d.antar ? 'kini' : ''], ['Sampai', sl[1], '']], kurir: a.terima === 'antar', slot: sk }; };
const tidakAda = () => `<section class="pita"><div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h1>Pesanan tidak ditemukan</h1><a class="tb gelap" href="#profil" data-a="keTab" data-v="riwayat">Lihat riwayat pesanan</a></div></section>`;
L.pesanan = (id) => { const p = id === 'hari-ini' ? pesananHariIni() : cariPesanan(id);
  if (!p) return tidakAda();
  const sel = p.langkah.every((l) => l[2] === 'ok'), menunggu = bisaDibayar(p);
  return `<section class="pita lacak-kepala" data-latar="#fff1e8"><button class="balik" data-a="mundur">${i('kiri')}Kembali</button><span class="st ${sel ? 'beres' : 'siap'}">${i(sel ? 'cek' : 'jam')}${p.status}</span><h1>${esc(p.judul)}</h1><p class="sub">${p.id === 'hari-ini' ? `${p.terima === 'antar' ? 'Diantar ke' : 'Diambil di'} ${esc(p.alamat)}` : `Nomor pesanan ${p.id}, ${p.lunas ? 'dibayar' : 'dibuat'} ${p.tgl}`}</p></section>
  <section class="pita bagi" data-latar="#ffffff"><div class="langkah">
    <section><h2>Status</h2><ol class="lacak">${peta(p.langkah, ([a, b, s]) => `<li class="${s}"><b>${a}</b><span>${b}</span></li>`)}</ol></section>
    ${p.kurir ? `<section><h2>Kurir</h2><div class="catat">${i('truk')}<div><b>Kurir berangkat sekitar ${BERANGKAT[p.slot] || BERANGKAT.siang}</b><br>Kalau sampai pukul ${p.mulai.split('–')[1] || '12.00'} rantangnya belum datang, tekan Butuh bantuan. ${CATAT_4JAM}</div></div></section>` : ''}
    ${p.kode ? `<section><h2>Kode ambil</h2><div class="kode-ambil terang"><div><small>Tunjukkan ke kasir</small><b class="angka">${esc(p.kode)}</b><span>${esc(p.alamat)}</span></div></div></section>` : ''}
    <section><h2>Isinya</h2><dl class="struk">${peta(p.baris, ([a, b]) => `<div><dt>${esc(a)}</dt><dd class="angka">${b}</dd></div>`)}</dl></section></div>
  <aside><div class="ringkas"><h2>Rincian</h2><dl>${peta([[p.terima === 'antar' ? 'Diantar ke' : p.terima === 'daring' ? 'Dengan' : 'Diambil di', esc(p.alamat)], [p.jenis === 'konsul' ? 'Jadwal' : 'Waktu', p.mulai], menunggu ? ['Bayar sebelum', batasBayar(p)] : ['Dibayar dengan', esc(p.bayar)]], ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>
    ${p.total ? `<div class="total"><span>Total</span><b>${rp(p.total)}</b></div>${menunggu ? `<button class="tb penuh" data-a="gantiCara" data-v="${p.id}">${i('gembok')}Bayar sekarang</button>` : ''}<a class="tb ${menunggu ? 'garis ' : ''}penuh" href="#invoice/${p.id}">${i('nota')}Lihat invoice</a>` : ''}<button class="tb garis penuh" data-a="bantuan" data-v="${p.id}">${i('chat')}Butuh bantuan?</button></div></aside></section>`; };

/* --- Invoice --- */
L.invoice = (id) => { const p = cariPesanan(id);
  if (!p) return L.pesanan(id);
  return `<section class="nota-latar" data-latar="#ffdcc4"><div class="nota-alat"><button class="balik" data-a="mundur">${i('kiri')}Kembali</button><button class="tb kecil gelap" data-a="cetak">${i('unduh')}Unduh PDF</button></div>
  <article class="nota"><header>${logo(true)}<div><h1>Invoice</h1><span class="st ${p.lunas ? 'beres' : 'siap'}">${i(p.lunas ? 'cek' : 'jam')}${p.lunas ? 'Lunas' : p.status}</span></div></header>
    <dl class="nota-info">${peta([['Nomor', p.id], ['Tanggal', p.tgl], ['Dibayar dengan', p.lunas ? esc(p.bayar) : 'Belum dibayar']], ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>
    <div class="nota-dua"><div><h2>Ditagihkan ke</h2><p><b>${esc(S.diri.nama)}</b><br>${esc(S.diri.email)}<br>${esc(S.diri.wa)}</p></div><div><h2>${p.terima === 'antar' ? 'Diantar ke' : p.terima === 'daring' ? 'Layanan' : 'Diambil di'}</h2><p>${esc(p.alamat)}<br>${p.mulai}</p></div></div>
    <table><thead><tr><th>Rincian</th><th>Harga</th></tr></thead><tbody>${peta(p.baris, ([a, b]) => `<tr><td>${esc(a)}</td><td>${b}</td></tr>`)}</tbody>
      <tfoot>${p.terima === 'antar' ? '<tr><td>Ongkos kirim</td><td>Gratis</td></tr>' : ''}<tr class="nota-total"><td>Total</td><td>${rp(p.total)}</td></tr></tfoot></table>
    <p class="nota-kaki">DailyBite, Jl. Cihampelas No. 88, Bandung. halo@dailybite.id, WhatsApp 0811-5550-0188.<br>${p.lunas ? 'Invoice ini dibuat otomatis dan sah tanpa tanda tangan.' : 'Pesanan ini belum dibayar, jadi invoice ini belum menjadi bukti pembayaran.'}</p></article></section>`; };

/* --- Langganan: rantangnya jadi alat pengatur --- */
const ST = { beres: ['cek', 'Sudah diterima'], kini: ['panci', 'Sedang dimasak'], siap: ['jam', 'Terjadwal'], jeda: ['jeda', 'Dijeda'], pindah: ['geser', 'Dipindah'], batal: ['x', 'Dibatalkan'] };
const bintang = (n) => `<span class="bintang-baca" role="img" aria-label="${n} dari 5 bintang">${peta([1, 2, 3, 4, 5], (k) => `<svg class="i ${k <= n ? 'isi' : ''}" viewBox="0 0 24 24" aria-hidden="true">${IKON.bintang}</svg>`)}</span>`;
/* kabar singkat dari jadwal dan pembayaran langganan */
const kabarLangganan = () => { const hari = tglWib(), semua = S.jadwal.flat(), out = [];
  const kini = semua.find((x) => x.tgl === hari && x.s === 'kini'); if (kini) out.push(['Hari ini', `${pendekDari(kini.m)} ${kini.antar ? 'sedang diantar kurir' : 'sedang dimasak di dapur mitra'}.`]);
  const ubahan = semua.find((x) => x.s === 'siap' && !x.kunci); if (ubahan) out.push([`Sampai ${teksBatas(ubahan.tgl)}`, `Menu ${HARI_L[hariKe(ubahan.tgl)]} masih bisa diganti, dijeda, atau dipindah.`]);
  const beres = semua.filter((x) => x.s === 'beres').pop(); if (beres) out.push([tglHari(beres.tgl), `${pendekDari(beres.m)} sudah diterima.${beres.nilai ? '' : ' Jangan lupa beri nilai.'}`]);
  const bayar = S.pesanan.find((p) => p.jenis === 'paket' && p.lunas); if (bayar) out.push([bayar.tgl, `Pembayaran ${esc(bayar.judul)} ${rp(bayar.total)} diterima.`]);
  return out; };
const lgKosong = (judul, isi, tombol) => `<section class="langganan lg-kosong" data-latar="#ffdcc4"><div class="lg-kosong-isi"><h1>${judul}</h1><p class="sub">${isi}</p><div class="baris">${tombol}</div></div>
    <div class="lg-kosong-gbr" aria-hidden="true"><img src="img/tingkat/kosong.webp" alt="" width="1000" height="800"><img src="img/tutup.webp" alt="" width="1000" height="800"></div></section>`;
L.langganan = () => { if (!S.langganan) return lgKosong('Rantangmu masih kosong', 'Kamu belum berlangganan. Pilih paket untuk mengisi rantang Senin sampai Sabtu, atau coba satu porsi dulu tanpa langganan.', '<a class="tb gelap" href="#paket">Pilih paket</a><a class="tb garis" href="#menu">Coba satu porsi</a>').replace('</div></div>', '</div><p>Belum tahu butuh berapa kalori? <a href="#kalkulator">Hitung target gizimu</a></p></div>');
  if (!S.jadwal.length) return lgKosong('Minggu langgananmu sudah selesai', `${S.akhir ? `Rantang terakhir diantar ${tglHari(S.akhir, true)}. ` : ''}Perpanjangan langsung dari aplikasi sedang kami siapkan. Untuk lanjut minggu depan, hubungi CS dulu, ya.`,
    `<a class="tb gelap" href="https://wa.me/${CS_WA}?text=${encodeURIComponent('Halo DailyBite, saya mau memperpanjang langganan.')}" target="_blank" rel="noopener">${i('chat')}Hubungi CS</a><a class="tb garis" href="#menu">Pesan satuan</a>`);
  const w = S.jadwal[S.pekan] || S.jadwal[0], jeda = S.jadwal.flat().filter((x) => x.s === 'jeda').length, n = Math.min(S.pilih, w.length - 1), d = w[n], m = menu(d.m) || MENU[0], st = ST[d.s] || ST.siap;
  const off = (x) => x.s === 'jeda' || x.s === 'pindah' || x.s === 'batal', pr = (id) => (menu(id) ? menu(id).p : 0), lebih = (x) => (x.ekstra || []).length + (x.sore || []).length;
  const protein = w.filter((x) => !off(x)).reduce((a, x) => a + pr(x.m) + [...(x.ekstra || []), ...(x.sore || [])].reduce((q, y) => q + pr(y), 0), 0);
  const dalam = w.map((x, k) => k).filter((k) => !off(w[k])), luar = w.map((x, k) => k).filter((k) => off(w[k]));
  const A0 = S.aktif, P0 = PAKET[A0.paket] || { nama: 'Langganan' }, o0 = opsiDari(A0), sen = S.seninPekan[S.pekan], senIni = seninDari(tglWib()), kb = kabarLangganan();
  const aksi = d.kunci ? '' : d.s === 'siap' ? `<button class="tb gelap" data-a="jedaHari" data-v="${n}">${i('jeda')}Jeda hari ini</button><button class="tb garis" data-a="gantiMenu" data-v="${n}">${i('tukar')}Ganti menu</button><button class="tb garis" data-a="pindahHari" data-v="${n}">${i('geser')}Pindah hari</button>`
    : d.s === 'jeda' ? `<button class="tb gelap" data-a="jedaHari" data-v="${n}">${i('main')}Aktifkan lagi</button>` : d.s === 'pindah' ? `<button class="tb gelap" data-a="batalPindah" data-v="${n}">Batalkan pindah hari</button>`
    : d.s === 'kini' ? (d.tgl === tglWib() ? `<a class="tb gelap" href="#pesanan/hari-ini">${i('truk')}Lacak pengantaran</a>` : '')
    : d.s === 'beres' ? (d.nilai ? `<p class="dinilai">Kamu memberi ${bintang(d.nilai)}</p><button class="tb garis" data-a="nilai" data-v="${n}">${i('pensil')}Ubah penilaian</button>` : `<button class="tb gelap" data-a="nilai" data-v="${n}">${i('bintang')}Beri nilai</button>`) : '';
  return `<section class="langganan" data-latar="#ffdcc4">${S.berhenti ? `<div class="catat">${i('info')}<div><b>Langgananmu tidak diperpanjang</b><br>Rantang yang sudah dibayar tetap diantar${S.akhir ? ` sampai ${tglHari(S.akhir, true)}` : ''}. <button class="taut" data-a="lanjutLangganan">Batalkan penghentian</button></div></div>` : ''}<div class="lg-kepala"><h1>Rantang minggu ${sen === senIni ? 'ini' : sen === tambahHari(senIni, 7) ? 'depan' : rentang(sen)}</h1>${S.labelPekan.length > 1 ? `<div class="pilah" role="group" aria-label="Pilih minggu">${peta(S.labelPekan, (t, x) => `<button data-a="pekan" data-v="${x}" ${tekan(S.pekan === x)}>${t}</button>`)}</div>` : `<span class="cap">${S.labelPekan[0]}</span>`}</div>
  <div class="lg-isi"><div class="tumpukan" style="--n:${dalam.length};--m:${luar.length}">${peta(w, (x, k) => { const q = luar.indexOf(k), b = q < 0 ? dalam.length - 1 - dalam.indexOf(k) : luar.length - 1 - q;
      return `<button class="tk ${x.s} ${q < 0 ? '' : 'luar'} ${k === n ? 'pilih' : ''} ${MERAH.has(x.tgl) ? 'merah' : ''}" data-a="pilihHari" data-v="${k}" style="--b:${b};z-index:${q < 0 ? 6 - k : 12 - k};view-transition-name:t-${k}" ${tekan(k === n)} aria-label="${tglHari(x.tgl, true)}${MERAH.has(x.tgl) ? ', tanggal merah' : ''}, ${pendekDari(x.m)}, ${(ST[x.s] || ST.siap)[1].toLowerCase()}">${tingkat(['beres', 'pindah', 'batal'].includes(x.s) ? 'kosong' : x.m)}<span class="kena"></span><span class="plester">${x.h} ${x.t}${lebih(x) ? ` +${lebih(x)}` : ''}</span></button>`; })}</div>
    <article class="lg-hari" style="view-transition-name:lg-hari"><span class="st ${d.s}">${i(st[0])}${st[1]}</span><h2>${tglHari(d.tgl, true)}</h2>
      <h3>${d.s === 'pindah' ? `Digabung ke ${d.ke}` : m.nama}</h3><p>${d.s === 'jeda' ? 'Rantang hari ini tidak dikirim. Bisa diaktifkan lagi sebelum batas ubah.' : d.s === 'pindah' ? m.nama + ' diantar bersama porsi hari itu.' : d.s === 'batal' ? 'Pengiriman hari ini dibatalkan.' : `${m.kkal} kkal, ${m.p} g protein. ${m.bahan}.`}</p>
      ${merahDi(d.tgl) ? `<p class="ket-merah">${i('info')}Tanggal merah, ${esc(merahDi(d.tgl))}. Dapur tetap buka dengan menu terbatas.</p>` : ''}
      ${(d.ekstra || []).length ? `<p><b>+ ${d.ekstra.map(pendekDari).join(', ')}</b>, porsi pindahan</p>` : ''}${(d.sore || []).length ? `<p><b>+ ${d.sore.map(pendekDari).join(', ')}</b>, untuk ${slotDari(d.slotKedua)[0].toLowerCase()}</p>` : ''}
      <div class="baris rapat">${aksi}</div>
      <small>${d.ket || (d.s === 'pindah' ? '' : d.batas)}</small></article></div></section>
  <section class="lg-bawah" data-latar="#ffffff"><div class="lg-paket"><h2>${P0.nama}</h2><p>${o0.porsi} porsi per ${o0.per}${o0.sehari > 1 ? ', pagi dan siang' : `, slot ${slotDari(A0.slot)[0].toLowerCase()}`}${A0.besar ? ', porsi besar' : ''}${A0.extra ? ', extra protein' : ''}</p><dl>${peta([['Protein minggu ini', ang('l-p', protein) + ' g'], ['Porsi dijeda', ang('l-s', jeda)], ['Rantang terakhir', S.akhir ? tglHari(S.akhir) : '-']], ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl><a class="tb" href="#atur-paket">${i('atur')}Atur paket</a></div>
    <div class="lg-wa"><h2>Kabar terbaru</h2>${kb.length ? `<ul class="wa">${peta(kb, ([a, b]) => `<li><small>${a}</small><span>${b}</span></li>`)}</ul>` : '<p>Belum ada kabar baru.</p>'}</div></section>`; };

/* --- Atur paket yang sedang berjalan --- */
L['atur-paket'] = () => { if (!S.langganan || !S.drafPaket || !S.drafPaket.paket) return L.langganan();
  const p = S.drafPaket, lama = S.aktif, sama = JSON.stringify(p) === JSON.stringify(lama), ket = (a) => { const o = opsiDari(a); return `${PAKET[a.paket].nama}, ${o.porsi} porsi`; };
  return `<section class="pita" data-latar="#ffffff"><button class="balik" data-a="mundur">${i('kiri')}Langganan saya</button><h1>Atur paketmu</h1><p class="sub">Jam antar dan tempat terima langsung dipakai untuk hari yang belum lewat batas ubah. Paket dan jumlah porsi dipakai saat langganan diperpanjang.</p></section>
  <section class="pita bagi sambung" data-latar="#ffffff"><div class="langkah">
    <section><h2>Paket</h2><div class="opsi tiga">${peta(Object.entries(PAKET), ([k, P]) => opTb('aturPaket', k, p.paket === k, `${i({ hemat: 'kampus', work: 'gedung', fit: 'otot' }[k] || 'daun')}<b>${P.nama}</b><span>${P.untuk}, mulai ${rp(P.opsi[0].harga)}</span>`, 'data-k="paket"'))}</div></section>
    ${bagianPaket(p, 'aturPaket')}
    <section class="zona"><h2>Berhenti dulu?</h2><p>Kalau cuma libur beberapa hari, cukup jeda harinya di halaman langganan.</p><div class="baris">${S.berhenti ? '<button class="tb garis" data-a="lanjutLangganan">Batalkan penghentian</button>' : '<button class="tb garis" data-a="henti">Hentikan langganan</button>'}</div></section>
  </div><aside><div class="ringkas"><h2>Ringkasan</h2><dl><div><dt>Sekarang</dt><dd>${ket(lama)}<br>${rp(totalAktif(lama))}</dd></div><div><dt>Setelah disimpan</dt><dd>${ket(p)}<br>${ang('atur', totalAktif(p), 1)}</dd></div></dl>
    <button class="tb penuh" data-a="simpanPaket" ${sama ? 'disabled' : ''}>Simpan perubahan</button><button class="tb garis penuh" data-a="mundur">Batal</button><small>${sama ? 'Belum ada yang diubah.' : 'Harga baru berlaku saat langganan diperpanjang.'}</small></div></aside></section>`; };

/* --- Kalkulator --- */
const samaGizi = () => ['tujuan', 'jk', 'bb', 'tb', 'usia', 'akt'].every((x) => S.hitung[x] === S.gizi[x]);
const hasilGizi = () => { const g = S.hitung, t = targetGizi(g), k0 = g.tujuan === 'jaga' ? 'work' : 'fit', k = PAKET[k0] ? k0 : Object.keys(PAKET)[0], P = PAKET[k], pk = Math.round(36 / t.p * 100), mode = rute() === 'target', lama = targetGizi(), sama = samaGizi();
  const simpan = mode ? `<div class="hs-paket"><p>Target yang tersimpan sekarang</p><h3 class="kecil">${rb(lama.kkal)} kkal, ${lama.p} g protein</h3><p>${sama ? 'Geser angkanya di sebelah kiri untuk mengubah target.' : `Berubah ${t.kkal >= lama.kkal ? '+' : '−'}${rb(Math.abs(t.kkal - lama.kkal))} kkal dan ${t.p >= lama.p ? '+' : '−'}${Math.abs(t.p - lama.p)} g protein.`}</p><div class="baris rapat"><button class="tb gelap" data-a="simpanTarget" ${sama ? 'disabled' : ''}>${i('cek')}Simpan target</button><button class="tb garis" data-a="mundur">Batal</button></div></div>`
    : `<div class="hs-simpan"><p>${S.masuk && S.adaGizi && sama ? 'Hasil ini sama dengan target harianmu sekarang.' : 'Simpan hasil ini sebagai target harianmu. Persentase gizi di setiap menu akan mengikuti angka ini.'}</p><button class="tb gelap" data-a="simpanTarget" ${S.masuk && S.adaGizi && sama ? 'disabled' : ''}>${i('cek')}Simpan jadi target</button></div>`;
  return `<div class="hs"><p>Kebutuhanmu sehari</p><b>${ang('h-kkal', t.kkal)}</b><span>kkal</span></div>
    <ul class="makro">${peta([['Protein', t.p, t.p * 4], ['Karbohidrat', t.k, t.k * 4], ['Lemak', t.l, t.l * 9]], ([n, x, e], z) => `<li><span>${n}</span><b>${ang('h-' + z, x)} g</b><i style="--p:${Math.round(e / t.kkal * 100)}%"></i></li>`)}</ul>
    <div class="hs-porsi"><img src="img/tingkat/beef-blackpepper.webp" alt="" width="1000" height="800"><p>Satu porsi menu tinggi protein, sekitar 36 g, memenuhi <b>${pk}%</b> kebutuhan proteinmu.</p></div>
    ${g.tujuan === 'turun' && t.bmi < 18.5 ? `<div class="catat awas">${i('awas')}<div><b>Berat badanmu sudah di bawah rentang sehat</b><br>Sebaiknya jangan diturunkan lagi. <a href="#konsultasi">Bicarakan dengan ahli gizi</a></div></div>` : ''}
    ${t.bmi >= 35 ? `<div class="catat awas">${i('awas')}<div><b>Angka ini hanya perkiraan kasar</b><br>Untuk BMI ${rb(Math.round(t.bmi))} ke atas, rumus umum bisa meleset jauh. Sebaiknya target harianmu ditentukan bersama ahli gizi. <a href="#konsultasi">Pilih ahli gizi</a></div></div>` : ''}
    ${mode ? simpan : `${simpan}<div class="hs-paket"><p>Paket yang cocok</p><h3>${P.nama}</h3><p>${rp(P.opsi[0].harga)} per minggu</p><div class="baris rapat"><button class="tb gelap" data-a="pilihPaket" data-v="${k}" data-ke="paket">Pilih ${P.nama}</button><button class="tb garis" data-a="menuCocok">Lihat menunya</button></div></div>`}
    <small>Perkiraan untuk orang dewasa sehat, dihitung dengan rumus Mifflin–St Jeor. Bukan pengganti saran medis.</small>`; };
L.target = () => L.kalkulator(true);
L.kalkulator = (mode) => { const g = S.hitung;
  return `<section class="kalk" data-latar="#ffffff"><div class="kl-isi"><div>${mode ? `<button class="balik" data-a="mundur">${i('kiri')}Kembali</button><h1>Ubah target harian</h1><p class="sub">Atur data badan dan tujuanmu. Target baru dipakai setelah kamu menekan Simpan.</p>` : '<h1>Badanmu butuh berapa?</h1><p class="sub">Geser angkanya, hasilnya langsung berubah.</p>'}</div>
    <div class="opsi tiga">${peta(Object.entries(TUJUAN), ([k, v]) => opTb('gizi', k, g.tujuan === k, `${i(v[1])}<b>${v[0]}</b><span>${{ turun: 'Pelan-pelan, tetap kenyang', otot: 'Protein lebih tinggi', jaga: 'Energi stabil' }[k]}</span>`, 'data-k="tujuan"'))}</div>
    <div class="pilah besar" role="group" aria-label="Jenis kelamin">${peta([['L', 'Laki-laki'], ['P', 'Perempuan']], ([k, n]) => `<button data-a="gizi" data-k="jk" data-v="${k}" ${tekan(g.jk === k)}>${n}</button>`)}</div>
    <div class="sliders">${peta([['bb', 'Berat', 'kg', 35, 500], ['tb', 'Tinggi', 'cm', 130, 210], ['usia', 'Usia', 'tahun', 17, 70]], ([k, n, s, a, b]) => `<label for="g-${k}"><span>${n}</span><output id="o-${k}">${g[k]}<small>${s}</small></output><input id="g-${k}" type="range" min="${a}" max="${b}" value="${g[k]}" data-i="gizi" data-k="${k}" data-s="${s}" style="--p:${(g[k] - a) / (b - a) * 100}%"></label>`)}</div>
    <fieldset><legend>Seberapa sering olahraga?</legend><div class="baris rapat">${peta(AKTIVITAS, ([v, n]) => `<button class="keping tebal" data-a="gizi" data-k="akt" data-v="${v}" ${tekan(g.akt === v)}>${n}</button>`)}</div></fieldset></div>
  <aside class="kl-hasil" id="hasil" aria-live="polite">${hasilGizi()}</aside></section>`; };

/* --- Konsultasi --- */
const isoHari = (iso) => hariKe(iso) || 7;   // 1 = Senin ... 7 = Minggu, sama dengan jadwal_ahli.hari
const waktuWib = (iso, j) => new Date(`${iso}T${j.replace('.', ':')}:00+07:00`).getTime();
const bisaDipesan = (iso, j) => waktuWib(iso, j) >= Date.now() + 36e5;
/* tanggal praktik dalam dua minggu ke depan yang masih punya jam kosong */
const hariAhli = (a) => { const out = []; for (let k = 0; k < 15 && out.length < 5; k++) { const iso = tambahHari(tglWib(), k), jm = a.jam.filter((x) => x.hari === isoHari(iso)).map((x) => x.jam); if (jm.some((j) => bisaDipesan(iso, j))) out.push({ iso, jam: jm }); } return out; };
/* jam yang sudah dipesan orang lain, dimuat sekali tiap layar konsultasi dibuka */
const terisiAhli = (id) => { if (S.terisi[id] === undefined) { S.terisi[id] = null;
    DB.slotTerisi(id, tglWib(), tambahHari(tglWib(), 15)).then((l) => { S.terisi[id] = new Set(l); }, () => { S.terisi[id] = new Set(); }).then(() => { if (layar() === 'konsultasi') gambar(); }); }
  return S.terisi[id]; };
/* rata-rata bintang dari sesi yang sudah selesai; dimuat ulang tiap layar konsultasi dibuka */
const ulasanSemua = () => { if (S.ulasan === undefined) { S.ulasan = null; DB.ulasanAhli().then((l) => { S.ulasan = l; }, () => { S.ulasan = []; }).then(() => { if (layar() !== 'konsultasi') return; gambar(); const d = dlg.open && dlg.querySelector('[data-a=pilihAhli]'); if (d) detailAhli(d.dataset.v); }); } return S.ulasan; };
const ulasDari = (id) => (S.ulasan || []).find((u) => u.id === id);
const satuDesimal = (n) => n.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const teksUlas = (id) => { if (S.ulasan === null) return 'Memuat ulasan…'; const u = ulasDari(id); return u && u.jumlah ? `${i('bintang')}${satuDesimal(u.bintang)} dari ${u.jumlah} penilaian` : 'Belum ada ulasan'; };
/* jadwal praktik, hari dengan jam yang sama digabung: "Senin–Jumat: 09.00, 11.00" */
const jadwalTeks = (a) => { const per = new Map(); (a.jam || []).forEach((x) => { per.set(x.hari, [...(per.get(x.hari) || []), x.jam]); });
  const hari = [...per.keys()].sort((x, y) => x - y), grup = [];
  hari.forEach((h) => { const j = per.get(h).join(', '), z = grup[grup.length - 1]; if (z && z.j === j && z.akhir === h - 1) z.akhir = h; else grup.push({ awal: h, akhir: h, j }); });
  return grup.map((g) => `${HARI_L[g.awal % 7]}${g.akhir > g.awal ? `${g.akhir - g.awal > 1 ? '–' : ' dan '}${HARI_L[g.akhir % 7]}` : ''}: ${g.j}`).join('. '); };
const detailAhli = (id) => { const a = AHLI.find((x) => x.id === id); if (!a) return; const u = ulasDari(a.id), daftar = (u && u.ulasan) || [], nm = esc(a.nama.split(',')[0]);
  const ulas = S.ulasan === null ? '<p>Memuat ulasan…</p>' : !u || !u.jumlah ? '<p class="ulas-kosong">Belum ada ulasan. Ulasan muncul setelah pelanggan menyelesaikan sesi dan memberi nilai.</p>'
    : `<p class="ulas-rata">${bintang(Math.floor(u.bintang + .25))}<b>${satuDesimal(u.bintang)}</b> dari ${u.jumlah} penilaian</p>${daftar.length ? `<ul class="ulas-daftar">${peta(daftar, (x) => `<li>${bintang(x.bintang)}<p>${esc(x.isi)}</p><small>${esc(x.nama)}${x.tanggal ? `, ${tglTahun(x.tanggal + 'T12:00:00+07:00')}` : ''}</small></li>`)}</ul>` : '<p class="ulas-kosong">Belum ada ulasan tertulis.</p>'}`;
  buka(esc(a.nama), `${a.contoh ? `<p class="cap contoh">${i('info')}Contoh profil, untuk gambaran saja</p>` : ''}
    <dl class="profil-ahli">${peta([['Fokus', a.fokus], ['Pendidikan', a.pendidikan], ['Pengalaman', a.pengalaman], ['Cara mendampingi', a.pendekatan], ['Nomor STR', a.str || 'Dalam proses verifikasi'], ['Jadwal praktik', jadwalTeks(a)]].filter(([, v]) => v), ([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)}</dl>
    ${(a.keahlian || []).length ? `<h3 class="dlg-sub">Bisa membantu soal</h3><ul class="baris rapat keahlian">${peta(a.keahlian, (k) => `<li class="keping">${esc(k)}</li>`)}</ul>` : ''}
    <h3 class="dlg-sub">Ulasan</h3>${ulas}
    <div class="laci-kaki"><button class="tb penuh gelap" data-a="pilihAhli" data-v="${a.id}">${S.konsul.ahli === a.id ? `${i('cek')}Lanjut dengan ${nm}` : `Pilih ${nm}`}</button></div>`); };
L.konsultasi = () => { const k = S.konsul; S.sumber = 'konsul'; const a = AHLI.find((x) => x.id === k.ahli) || AHLI[0]; ulasanSemua();
  if (!a) return `<section class="pita" data-latar="#ffffff"><div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h1>Belum ada ahli gizi yang praktik</h1><p>Coba lagi nanti, ya.</p></div></section>`;
  k.ahli = a.id; const hari = hariAhli(a), isi = terisiAhli(a.id); if (!hari.some((d) => d.iso === k.tgl)) k.tgl = hari[0] ? hari[0].iso : '';
  const jamHari = (hari.find((d) => d.iso === k.tgl) || { jam: [] }).jam, penuh = (j) => !!(isi && isi.has(`${k.tgl}|${j}`)), mati = (j) => penuh(j) || !bisaDipesan(k.tgl, j);
  if (k.jam && (!jamHari.includes(k.jam) || mati(k.jam))) k.jam = '';
  return `<section class="pita" data-latar="#ffffff"><h1>Ngobrol 30 menit dengan ahli gizi</h1><p class="sub">Bahas target, alergi, atau menu yang pas. ${rp(HARGA.konsul)} per sesi.</p></section>
  <div class="panel3 ahli3 bisa-pilih" data-latar="#ffffff">${peta(AHLI, (x, n) => { const w = ['#ffdcc4', '#ff7a14', '#cfe6b8'][n % 3], on = a.id === x.id; return `<article class="pn ahli ${on ? 'pilih' : ''}" style="--latar:${w}"><span class="inisial" aria-hidden="true">${esc(x.nama[0])}</span><div class="pn-isi"><b>${esc(x.nama)}</b><span class="ulas">${teksUlas(x.id)}</span><strong>${esc(x.fokus || '')}</strong><span>${esc(x.ket || '')}</span>
    <div class="ahli-aksi"><button class="cap pilih-ahli" data-a="konsul" data-k="ahli" data-v="${x.id}" ${tekan(on)} aria-label="Pilih ${esc(x.nama)}">${on ? i('cek') + 'Dipilih' : 'Pilih'}</button><button class="cap detail" data-a="detailAhli" data-v="${x.id}" aria-label="Detail ${esc(x.nama)}">Detail</button></div></div></article>`; })}</div>
  <section class="pita bagi" data-latar="#ffffff"><div class="langkah">
    <section><h2>Kapan?</h2>${hari.length ? `<div class="baris rapat">${peta(hari, (d) => `<button class="keping tebal" data-a="konsul" data-k="tgl" data-v="${d.iso}" ${tekan(k.tgl === d.iso)}>${tglHari(d.iso)}</button>`)}</div>
      <div class="baris rapat">${peta(jamHari, (j) => `<button class="keping tebal angka" data-a="konsul" data-k="jam" data-v="${j}" ${tekan(k.jam === j)} ${mati(j) ? 'disabled' : ''} aria-label="${j}${penuh(j) ? ', sudah dipesan' : mati(j) ? ', sudah lewat' : ''}">${j}</button>`)}</div>
      <small>${isi === null ? 'Memeriksa jam yang masih kosong…' : 'Jam yang pudar sudah dipesan orang lain atau kurang dari 1 jam lagi.'}</small>`
      : `<p>${esc(a.nama)} belum punya jadwal kosong dalam dua minggu ke depan. Coba pilih ahli gizi lain.</p>`}</section>
    <section><h2>Mau bahas apa?</h2><div class="dua"><label class="isian">Topik<select id="topik" data-i="konsul" data-k="topik">${peta(['Memenuhi target protein', 'Menurunkan berat badan', 'Alergi dan menu pengganti'], (t) => `<option ${k.topik === t ? 'selected' : ''}>${t}</option>`)}</select></label><label class="isian">Lewat<select id="cara" data-i="konsul" data-k="cara">${peta(['Chat', 'Panggilan video'], (t) => `<option ${k.cara === t ? 'selected' : ''}>${t}</option>`)}</select></label></div><label class="isian">Ceritakan sedikit, kalau mau<textarea id="cerita" data-i="konsul" data-k="cerita" maxlength="400" placeholder="Sering lapar jam 4 sore sebelum latihan">${esc(k.cerita || '')}</textarea></label></section></div>
  <aside>${asideRingkas(k.jam ? '<a class="tb penuh" href="#bayar">Pesan sesi</a>' : '<button class="tb penuh" disabled>Pilih jamnya dulu</button>')}</aside></section>`; };
const daftarAlergi = () => [...[...S.alergi].map((x) => ALERGEN[x] || 'Tidak pedas'), ...(S.alergiLain ? [S.alergiLain] : [])].join(', ');
const ahliSesi = () => AHLI.find((x) => x.id === (S.sesi && S.sesi.ahli)) || { nama: 'Ahli gizi' };
const labelSesi = (s) => { const m = new Date(s.mulai).getTime(), skrg = Date.now(), sisa = Math.ceil((m + 18e5 - skrg) / 6e4);
  if (s.status === 'selesai') return `Sesi ${tglHari(s.tgl)}, ${s.jam}, sudah selesai`;
  if (skrg < m) return `Mulai ${tglHari(s.tgl)}, pukul ${s.jam}`;
  return sisa > 0 ? `Sesi ${s.jam}, sisa ${sisa} menit` : `Waktu sesi ${s.jam} sudah habis`; };
const gelembungChat = () => { const nm = esc(ahliSesi().nama.split(',')[0]);
  return S.chat.length ? peta(S.chat, (c) => `<div class="${c.d === 'aku' ? 'aku' : 'dia'}"><small>${c.d === 'aku' ? 'Kamu' : nm}, ${c.j}</small><span>${esc(c.t).replace('{nama}', namaDepan())}</span>${c.m && menu(c.m) ? `<div class="saran">${kecilnya(menu(c.m))}<div><b>${menu(c.m).nama}</b><small>${menu(c.m).kkal} kkal, ${menu(c.m).p} g protein</small><button class="tb kecil" data-a="keJadwal" data-id="${c.m}">Masukkan ke jadwal</button></div></div>` : ''}</div>`)
    : '<p class="sub">Belum ada pesan. Ceritakan dulu kebutuhanmu, ahli gizi membalas di jam sesi.</p>'; };
L.chat = () => { const s = S.sesi, a = ahliSesi(), t = targetGizi();
  if (!s) return `<section class="pita" data-latar="#ffffff"><div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h1>Belum ada sesi konsultasi</h1><p>Pilih ahli gizi dan jadwalnya dulu. Ruang chat terbuka setelah sesi dibayar.</p><a class="tb gelap" href="#konsultasi">Pesan sesi</a></div></section>`;
  const beres = s.status === 'selesai', belum = (x) => (S.adaGizi ? x : 'Belum dihitung');
  return `<section class="ruang-chat" data-latar="#ffdcc4"><div class="chat"><header><div><h1>${esc(a.nama)}</h1><span>${labelSesi(s)}</span></div>${beres ? '<a class="tb kecil garis" href="#sesi-selesai">Lihat ringkasan</a>' : '<button class="tb kecil garis" data-a="akhiri">Akhiri sesi</button>'}</header>
    <div class="gelembung" id="gelembung" aria-live="polite">${gelembungChat()}</div>
    <form class="kolom-chat" data-s="kirimChat"><input id="pesan" aria-label="Tulis pesan" placeholder="${beres ? 'Sesi sudah selesai' : 'Tulis pesan'}" autocomplete="off" maxlength="2000" ${beres ? 'disabled' : ''}><button class="tb" aria-label="Kirim" ${beres ? 'disabled' : ''}>${i('kirim')}</button></form></div>
  <aside><h2>Yang dilihat ahli gizi</h2><dl class="data">${peta([['Tujuan', belum(TUJUAN[S.gizi.tujuan][0])], ['Kalori', belum(rb(t.kkal) + ' kkal')], ['Protein', belum(t.p + ' g')], ['Paket', S.langganan ? (PAKET[S.aktif.paket] || { nama: '-' }).nama : 'Belum berlangganan'], ['Alergi', esc(daftarAlergi()) || 'Tidak ada']], ([x, y]) => `<div><dt>${x}</dt><dd>${y}</dd></div>`)}</dl><div class="baris rapat"><a class="taut" href="#target">${i('pensil')}Ubah target</a><a class="taut" href="#profil" data-a="keTab" data-v="alergi">${i('perisai')}Ubah alergi</a></div></aside></section>`; };
L['sesi-selesai'] = () => { const s = S.sesi, a = ahliSesi(), z = S.nilaiSesi, nm = esc(a.nama.split(',')[0]);
  if (!s || s.status !== 'selesai') return L.chat();
  return `<section class="pita sesi-kepala" data-latar="#ffdcc4"><span class="st beres">${i('cek')}Sesi selesai</span><h1>Terima kasih sudah ngobrol, ${namaDepan()}</h1><p class="sub">Sesi dengan ${esc(a.nama)}, ${tglHari(s.tgl)}, ${s.jam}.</p></section>
  <section class="pita bagi" data-latar="#ffffff"><div class="langkah">
    <section><h2>Catatan dari ${nm}</h2>${s.catatan.length ? `<ol class="catatan-ahli">${peta(s.catatan, (t) => `<li>${esc(t)}</li>`)}</ol>` : `<div class="catat">${i('pensil')}<div><b>Catatannya sedang ditulis</b><br>Ringkasan dan saran dari ${nm} muncul di halaman ini setelah selesai ditulis.</div></div>`}</section>
    ${s.saran.length ? `<section><h2>Menu yang disarankan</h2><div class="daftar-menu saran-menu">${peta(s.saran, (id) => { const m = menu(id); return `<div class="dm">${kecilnya(m)}<span><b>${m.nama}</b><span>${m.kkal} kkal, ${m.p} g protein</span></span><button class="tb kecil" data-a="keJadwal" data-id="${id}">Masukkan ke jadwal</button></div>`; })}</div></section>` : ''}
  </div><aside><div class="ringkas"><h2>Nilai sesinya</h2>${s.nilai ? `<p>Kamu memberi ${bintang(s.nilai)}. Terima kasih, masukanmu kami teruskan ke ${nm}.</p>` : `<div class="bintang" role="group" aria-label="Nilai sesi">${peta([1, 2, 3, 4, 5], (k) => `<button data-a="bintang" data-v="${k}" ${tekan(z.n >= k)} aria-label="${k} bintang">${i('bintang')}</button>`)}</div><label class="isian">Ada masukan?<textarea id="nilai-catat" maxlength="500" placeholder="Penjelasannya mudah dipahami"></textarea></label><button class="tb penuh" data-a="kirimNilaiSesi" ${z.n ? '' : 'disabled'}>Kirim penilaian</button><small>Nilai dan ulasanmu tampil di profil ${nm} dengan nama disamarkan, misalnya "Pelanggan A."</small>`}
    <a class="tb garis penuh" href="#konsultasi">Pesan sesi lagi</a><a class="taut" href="#beranda">Ke beranda</a></div></aside></section>`; };

/* --- Gerai --- */
const JAM_AMBIL = ['11.30', '12.30', '15.30', '17.30'];
const jamAmbilHariIni = () => JAM_AMBIL.filter((j) => waktuWib(tglWib(), j) >= Date.now() + 30 * 6e4);
const jumlahStok = (g) => Object.values(g.stok || {}).reduce((a, b) => a + b, 0);
const stokGerai = (g) => { const isi = Object.entries(S.ambil.isi), jm = jamAmbilHariIni(), stok = Object.entries(g.stok || {}).filter(([id]) => menu(id)); if (!jm.includes(S.ambil.jam)) S.ambil.jam = jm[0] || '';
  return `<div class="stok-bagi" data-latar="#ffffff"><div class="mozaik dua-kolom">${stok.length ? peta(stok, ([id, n]) => { const m = menu(id), q = S.ambil.isi[id] || 0; return `<article class="ub ${gelap(m.warna)}" style="--latar:${m.warna}"><div class="ub-taut"><h3>${m.pendek}</h3><p>${m.kkal} kkal<span>${m.p} g protein</span><span>sisa ${n}</span></p>${atasnya(m)}</div><div class="ub-bawah"><b>${rp(harga(m))}</b>${q ? `<span class="jml"><button data-a="ambil" data-id="${id}" data-v="-1" aria-label="Kurangi ${m.pendek}">${i('minus')}</button><span class="angka">${q}</span><button data-a="ambil" data-id="${id}" data-v="1" aria-label="Tambah ${m.pendek}" ${q >= n ? 'disabled' : ''}>${i('plus')}</button></span>` : `<button class="kotak-ikon isi" data-a="ambil" data-id="${id}" data-v="1" aria-label="Tambah ${m.nama}">${i('plus')}</button>`}</div></article>`; })
      : '<div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h3>Stok hari ini sudah habis</h3><p>Stok gerai diisi ulang tiap pagi. Mau diantar saja? Pesan satuan untuk besok.</p><a class="tb gelap" href="#menu">Lihat menu</a></div>'}</div>
    <aside><div class="ringkas"><h2>Pesanan ambil</h2><div><p>Jam ambil</p>${jm.length ? `<div class="baris rapat">${peta(jm, (t) => `<button class="keping angka" data-a="jamAmbil" data-v="${t}" ${tekan(S.ambil.jam === t)}>${t}</button>`)}</div>` : '<p>Jam ambil hari ini sudah lewat. Besok pagi bisa pesan lagi.</p>'}</div>
      ${isi.length ? `<dl>${peta(isi, ([id, n]) => `<div><dt>${n} × ${menu(id).pendek}</dt><dd class="angka">${rp(n * harga(menu(id)))}</dd></div>`)}</dl><div class="total"><span>Total</span><b>${ang('ambil', totalAmbil(), 1)}</b></div><button class="tb penuh" data-a="bayarAmbil" ${jm.length ? '' : 'disabled'}>Bayar dan ambil nanti</button><small>Bayar dalam 30 menit setelah memesan, lalu tunjukkan kode ambil saat tiba di gerai.</small>` : '<p>Belum ada menu. Tambahkan dari daftar yang tersedia hari ini.</p>'}</div></aside></div>`; };
L.gerai = () => { const g = tempat(S.gerai) || GERAI[0], w = .012;
  if (!g) return '<section class="pita" data-latar="#ffffff"><div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h1>Belum ada gerai yang buka</h1></div></section>';
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${g.lon - w},${g.lat - w * .7},${g.lon + w},${g.lat + w * .7}&layer=mapnik&marker=${g.lat},${g.lon}`, H = PAKET.hemat;
  return `<section class="gerai" data-latar="#ffffff"><div class="gr-daftar"><h1>Ambil sendiri</h1>${peta([['gerai', 'Gerai'], ['kampus', 'Titik kumpul kampus, khusus langganan']], ([j, n]) => { const d = GERAI.filter((x) => x.jenis === j); return d.length ? `<h2>${n}</h2><div class="opsi satu">${peta(d, (x) => opTb('gerai', x.id, x.id === g.id, `<b>${x.nama}</b><span>${x.alamat}</span><span>${x.jam}${x.stok ? `, sisa ${jumlahStok(x)} porsi` : ', Senin–Sabtu'}</span>`))}</div>` : ''; })}</div>
    <div class="peta"><iframe title="Peta ${g.nama}" src="${src}"></iframe><div><div><h3>${g.nama}</h3><p>${g.alamat}, ${g.jam}</p></div><a class="tb kecil gelap" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lon}">${i('arah')}Petunjuk arah</a></div></div></section>
  ${g.stok ? `<section class="pita judul-stok" data-latar="#ffffff"><h2>Siap diambil hari ini di ${g.nama.replace('Gerai ', '')}</h2></section>${stokGerai(g)}` : `<section class="ajakan-kampus" data-latar="#ff7a14"><div><h2>Ambil bareng di ${g.nama}</h2><p>Pilih titik ini saat berlangganan.${H ? ` Paket ${H.nama} mulai ${rp(perPorsi('hemat'))} per porsi.` : ''}</p></div>${H ? `<button class="tb gelap" data-a="pilihPaket" data-v="hemat" data-ke="paket">Pilih ${H.nama}</button>` : '<a class="tb gelap" href="#paket">Lihat paket</a>'}</section>`}`; };

/* --- Profil --- */
const TAB = { diri: ['user', 'Data diri'], gizi: ['daun', 'Target gizi'], alamat: ['pin', 'Alamat'], alergi: ['perisai', 'Alergi'], riwayat: ['nota', 'Riwayat dan invoice'], notif: ['lonceng', 'Notifikasi'] };
const lihat = (rows) => `<dl class="data lihat">${peta(rows, ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`;
const tbSimpan = (t = 'Simpan') => `<div class="baris"><button class="tb">${i('cek')}${t}</button><button type="button" class="tb garis" data-a="batalEdit">Batal</button></div>`;
const LABEL = ['Rumah', 'Kos', 'Kantor', 'Kampus'];
const isiTab = {
  diri: () => S.edit === 'diri' ? `<form class="ubah-isi" data-s="simpanDiri" novalidate><div class="dua">${peta([['nama', 'Nama lengkap', 'text', 'name'], ['email', 'Email', 'email', 'email'], ['wa', 'Nomor WhatsApp', 'tel', 'tel']], ([k, n, t, ac]) => `<label class="isian">${n}<input id="p-${k}" type="${t}" value="${esc(S.diri[k])}" autocomplete="${ac}" required></label>`)}</div><p class="galat" id="galat" role="alert"></p>${tbSimpan()}</form>`
    : S.edit === 'sandi' ? `<form class="ubah-isi" data-s="simpanSandi" novalidate><label class="isian">Kata sandi sekarang<input id="s-lama" type="password" autocomplete="current-password" required></label><div class="dua"><label class="isian">Kata sandi baru<input id="s-baru" type="password" autocomplete="new-password" minlength="8" required><small>Minimal 8 karakter</small></label><label class="isian">Ulangi kata sandi baru<input id="s-ulang" type="password" autocomplete="new-password" required></label></div><p class="galat" id="galat" role="alert"></p>${tbSimpan('Ganti kata sandi')}</form>`
    : `${lihat([['Nama lengkap', esc(S.diri.nama)], ['Email', esc(S.diri.email)], ['Nomor WhatsApp', esc(S.diri.wa)], ['Kata sandi', '••••••••']])}<div class="baris"><button class="tb" data-a="edit" data-v="diri">${i('pensil')}Ubah data diri</button><button class="tb garis" data-a="edit" data-v="sandi">${i('gembok')}Ganti kata sandi</button></div>`,
  gizi: () => { const t = targetGizi(); return `<dl class="gizi">${peta([['Kalori', t.kkal, 'kkal'], ['Protein', t.p, 'g'], ['Karbohidrat', t.k, 'g'], ['Lemak', t.l, 'g']], ([a, b, c]) => `<div><dt>${a}</dt><dd>${rb(b)}<small>${c}</small></dd></div>`)}</dl><p>Tujuanmu ${TUJUAN[S.gizi.tujuan][0].toLowerCase()}. Dihitung dari berat ${S.gizi.bb} kg, tinggi ${S.gizi.tb} cm, usia ${S.gizi.usia} tahun, olahraga ${AKTIVITAS.find(([v]) => v === S.gizi.akt)[1].toLowerCase()}.</p><div><a class="tb" href="#target">${i('pensil')}Ubah target</a></div>`; },
  alamat: () => { if (S.edit === 'alamat') { const a = S.alamat.find((x) => x.id === S.editId) || { label: 'Rumah', isi: '', patokan: '' }, lain = !LABEL.includes(a.label);
      return `<form class="ubah-isi" data-s="simpanAlamat" novalidate><h3>${S.editId ? 'Ubah alamat' : 'Alamat baru'}</h3><div class="isian"><span>Simpan sebagai</span><div class="baris rapat" role="group" aria-label="Label alamat">${peta(LABEL, (l) => `<button type="button" class="keping tebal" data-a="labelAlamat" data-v="${l}" ${tekan(!lain && a.label === l)}>${l}</button>`)}<input id="al-label" class="label-lain" data-i="labelLain" maxlength="40" aria-label="Label lain" placeholder="Label lain" value="${lain ? esc(a.label) : ''}"></div></div>
        <label class="isian">Alamat lengkap<textarea id="al-isi" required maxlength="300" autocomplete="street-address" placeholder="Nama jalan, nomor rumah, RT/RW, kecamatan">${esc(a.isi)}</textarea></label><label class="isian">Patokan untuk kurir<input id="al-patokan" value="${esc(a.patokan || '')}" placeholder="Pagar hitam, titip ke satpam"></label>
        <label class="centang"><input type="checkbox" id="al-utama" ${!S.alamat.length || a.id === S.utama ? 'checked' : ''}>Jadikan alamat utama</label><p class="galat" id="galat" role="alert"></p>${tbSimpan('Simpan alamat')}</form>`; }
    return `${S.alamat.length ? `<div class="opsi">${peta(S.alamat, (a) => `<div class="op ${a.id === S.utama ? 'utama' : ''}"><b>${esc(a.label)}</b><span>${esc(a.isi)}</span>${a.patokan ? `<small>${esc(a.patokan)}</small>` : ''}${a.id === S.utama ? `<span class="cap">${i('cek')}Utama</span>` : ''}<span class="baris rapat">${a.id === S.utama ? '' : `<button class="taut" data-a="utamakan" data-v="${a.id}">Jadikan utama</button>`}<button class="taut" data-a="edit" data-v="alamat" data-id="${a.id}">Ubah</button><button class="taut" data-a="hapusAlamat" data-v="${a.id}">Hapus</button></span></div>`)}</div>` : `<div class="catat">${i('pin')}<div><b>Belum ada alamat tersimpan</b><br>Simpan alamat kos, rumah, atau kantor supaya tidak perlu mengetik ulang saat memesan.</div></div>`}
      <div><button class="tb garis" data-a="edit" data-v="alamat">${i('plus')}Tambah alamat</button></div>`; },
  alergi: () => { if (S.edit === 'alergi') return `<form class="ubah-isi" data-s="simpanAlergi" novalidate><p class="sub">Pilih bahan yang harus kamu hindari. Menu yang mengandungnya akan kami tandai, dan dapur menerima catatanmu.</p>
      <div class="baris rapat" role="group" aria-label="Alergi">${peta([...Object.entries(ALERGEN), ['pedas', 'Tidak pedas']], ([k, n]) => `<button type="button" class="keping tebal" data-a="drafAlergi" data-v="${k}" ${tekan(S.drafAlergi.has(k))}>${S.drafAlergi.has(k) ? i('cek') : ''}${n}</button>`)}</div>
      <label class="isian">Bahan lain, kalau ada<input id="a-lain" value="${esc(S.alergiLain)}" placeholder="Udang, susu sapi"><small>Pisahkan dengan koma</small></label><label class="isian">Catatan untuk dapur<textarea id="a-catat" placeholder="Sambalnya dipisah, jangan pakai MSG">${esc(S.catatanAlergi)}</textarea></label>${tbSimpan()}</form>`;
    const kena = MENU.filter((m) => m.alergen.some((a) => S.alergi.has(a)));
    if (!S.alergi.size && !S.alergiLain && !S.catatanAlergi) return `<div class="catat">${i('perisai')}<div><b>Belum ada alergi yang dicatat</b><br>Catat bahan yang harus kamu hindari. Menu yang mengandungnya akan kami tandai saat kamu memilih.</div></div><div><button class="tb" data-a="edit" data-v="alergi">${i('plus')}Tambah alergi</button></div>`;
    return `${lihat([['Hindari', [...S.alergi].map((x) => ALERGEN[x] || 'Tidak pedas').join(', ') || 'Tidak ada'], ['Bahan lain', esc(S.alergiLain) || 'Tidak ada'], ['Catatan untuk dapur', esc(S.catatanAlergi) || 'Tidak ada']])}
      ${kena.length ? `<div class="catat awas">${i('awas')}<div><b>${kena.length} menu kami tandai</b><br>${kena.map((m) => m.pendek).join(', ')}.</div></div>` : ''}<div><button class="tb" data-a="edit" data-v="alergi">${i('pensil')}Ubah alergi</button></div>`; },
  riwayat: () => S.pesanan.length ? `<ul class="riwayat">${peta(S.pesanan, (p) => `<li><span>${p.tgl}<small>${p.status}</small></span><a href="#pesanan/${p.id}"><b>${p.judul}</b><small>${p.id}</small></a><b class="angka">${rp(p.total)}</b><span class="baris rapat"><a class="taut" href="#pesanan/${p.id}">Detail</a><a class="taut" href="#invoice/${p.id}">${i('unduh')}Invoice</a></span></li>`)}</ul>`
    : `<div class="catat">${i('nota')}<div><b>Belum ada pesanan</b><br>Pesanan dan invoice-mu akan muncul di sini setelah pembayaran pertama.</div></div><div class="baris"><a class="tb" href="#paket">Pilih paket</a><a class="tb garis" href="#menu">Pesan satuan</a></div>`,
  notif: () => `<div>${peta([['batas', 'Pengingat batas ubah menu', 'Dikirim pukul 17.00, satu jam sebelum batas.'], ['kurir', 'Status pengantaran', 'Saat makanan berangkat dan saat tiba.'], ['menu', 'Menu baru dan promo', 'Paling banyak sekali seminggu.']], ([k, a, b]) => `<label class="saklar"><span><b>${a}</b><br>${b}</span><input type="checkbox" role="switch" id="n-${k}" data-i="notif" data-k="${k}" ${S.notif[k] ? 'checked' : ''}></label>`)}</div><small>Pilihanmu langsung tersimpan. Pengiriman pengingat lewat WhatsApp sedang kami siapkan.</small>`,
};
L.profil = () => `<section class="profil" data-latar="#ff7a14"><h1>Halo, ${namaDepan()}</h1><p>${S.langganan ? `Pelanggan ${PAKET[S.aktif.paket].nama}` : 'Belum berlangganan'}</p><img src="img/rantang.webp" alt="" width="500" height="807"></section>
  <section class="pita akun" data-latar="#ffffff"><nav aria-label="Akun">${peta(Object.entries(TAB), ([k, v]) => `<button data-a="tab" data-v="${k}" ${tekan(S.tab === k)}>${i(v[0])}${v[1]}</button>`)}<a href="#konsultasi">${i('chat')}Konsultasi</a><a href="#gerai">${i('toko')}Gerai</a><button data-a="keluar">${i('keluar')}Keluar</button></nav>
  <div class="akun-isi"><h2>${TAB[S.tab][1]}</h2>${isiTab[S.tab]()}</div></section>`;

/* --- Masuk & daftar --- */
const gerbang = (j, h, borang) => `<div class="gerbang"><div class="sisi" aria-hidden="true"><p>${h}</p><div class="rantang statis terbuka">${peta(['beef-blackpepper', 'tempe-teriyaki', 'salad-ayam-wijen'], (id, n) => `<div class="tk" style="z-index:${3 - n};--d:${(2 - n) * .1}s;--b:${2 - n}">${tingkat(id)}</div>`)}</div>${bahan('tomat', .14, .40, 0, 1, 1.1, 'diam')}${bahan('brokoli', .86, .34, 0, 1, 1.2, 'diam')}${bahan('jeruk', .12, .82, 0, 1, 1, 'diam')}${bahan('cabai', .88, .74, 0, 1, 1.1, 'diam')}</div>
  <main class="borang" id="isi" data-latar="#ffffff"><form data-s="${j}">${logo(true)}${borang}</form></main></div>`;
const isianSandi = (baru, nilai = '') => `<div class="isian"><label for="sandi">Kata sandi</label><span class="sandi"><input id="sandi" type="password" required minlength="8" autocomplete="${baru ? 'new' : 'current'}-password" value="${nilai}"><button type="button" class="kotak-ikon" data-a="lihatSandi" aria-label="Tampilkan kata sandi">${i('mata')}</button></span>${baru ? '<small>Minimal 8 karakter</small>' : ''}</div>`;
const alasanMasuk = () => { const d = rute().split('/')[0]; return S.lanjut && S.lanjut.alasan ? S.lanjut.alasan : ALASAN[d]; };
const catatMasuk = () => { const al = alasanMasuk();
  return S.baru && S.calon ? `<div class="catat hijau">${i('cek')}<div>${S.calon.konfirmasi ? `<b>Konfirmasi emailmu dulu</b><br>Buka tautan yang kami kirim ke ${esc(S.calon.email)}, lalu masuk di sini.` : '<b>Akunmu sudah jadi</b><br>Masuk pakai email dan kata sandi yang barusan kamu buat.'}</div></div>`
    : al ? `<div class="catat">${i('gembok')}<div><b>Masuk dulu untuk ${al}</b><br>Setelah masuk, kamu langsung kembali ke sini.</div></div>` : ''; };
L.masuk = () => gerbang('masuk', 'Makan siangmu sudah siap diatur', `<h1>Masuk</h1>${catatMasuk()}
  <label class="isian">Email<input id="m-email" type="email" required autocomplete="email" value="${esc(S.baru && S.calon ? S.calon.email : '')}"></label>${isianSandi(0)}
  <div class="baris sela"><label class="centang"><input type="checkbox" id="ingat" checked>Ingat saya</label><a class="taut" href="#lupa">Lupa kata sandi?</a></div><p class="galat" id="galat" role="alert"></p>
  <button class="tb penuh">Masuk</button><p>Belum punya akun? <a href="#daftar">Daftar</a></p>`);
L.daftar = () => gerbang('daftar', 'Mulai dari satu porsi dulu juga boleh', `<h1>Buat akun</h1>${S.lanjut && S.lanjut.alasan ? `<div class="catat">${i('gembok')}<div><b>Daftar dulu untuk ${S.lanjut.alasan}</b><br>Gratis, cukup sekali. Setelah itu kamu kembali ke sini.</div></div>` : ''}
  <label class="isian">Nama lengkap<input id="d-nama" required maxlength="80" autocomplete="name" value="${S.calon ? esc(S.calon.nama) : ''}"></label><label class="isian">Email<input id="d-email" type="email" required autocomplete="email" value="${S.calon ? esc(S.calon.email) : ''}"></label>
  <label class="isian">Nomor WhatsApp<input id="d-wa" inputmode="tel" required maxlength="20" autocomplete="tel" placeholder="08xx-xxxx-xxxx" value="${S.calon ? esc(S.calon.wa) : ''}"><small>Untuk dihubungi kurir dan CS</small></label>${isianSandi(1)}
  <label class="centang"><input type="checkbox" id="setuju" required><span>Saya setuju dengan syarat layanan dan kebijakan privasi DailyBite.</span></label><p class="galat" id="galat" role="alert"></p>
  <button class="tb penuh">Daftar</button><p>Sudah punya akun? <a href="#masuk">Masuk</a></p>`);
L.lupa = () => gerbang('lupa', 'Tenang, kata sandi bisa diatur ulang', S.lupa ? `<h1>Cek emailmu</h1><div class="catat hijau">${i('cek')}<div><b>Tautan sudah dikirim</b><br>Kalau ${esc(S.lupa)} terdaftar, tautan untuk membuat kata sandi baru sudah kami kirim ke sana. Tautannya berlaku 1 jam.</div></div>
  <p>Tidak ada di kotak masuk? Cek folder spam atau promosi.</p><p class="galat" id="galat" role="alert"></p><button type="button" class="tb penuh" data-a="kirimUlang">Kirim ulang</button><a class="tb garis penuh" href="#masuk">Kembali ke masuk</a>`
  : `<h1>Lupa kata sandi</h1><p>Masukkan email akunmu. Kami kirim tautan untuk membuat kata sandi baru.</p><label class="isian">Email<input id="l-email" type="email" required autocomplete="email" value="${esc(S.diri.email)}"></label><p class="galat" id="galat" role="alert"></p><button class="tb penuh">Kirim tautan</button><p>Ingat lagi? <a href="#masuk">Masuk</a></p>`);
L['sandi-baru'] = () => gerbang('sandiBaru', 'Satu langkah lagi, lalu kembali makan enak', S.pulih ? `<h1>Buat kata sandi baru</h1><p>Pakai minimal 8 karakter. Setelah disimpan, kamu langsung masuk.</p>${isianSandi(1)}
  <label class="isian">Ulangi kata sandi<input id="sandi-ulang" type="password" required autocomplete="new-password"></label><p class="galat" id="galat" role="alert"></p><button class="tb penuh">Simpan kata sandi</button>`
  : '<h1>Tautannya sudah tidak berlaku</h1><p>Buka halaman ini dari tautan di email, atau minta tautan baru.</p><a class="tb penuh" href="#lupa">Minta tautan baru</a><a class="tb garis penuh" href="#masuk">Kembali ke masuk</a>');
L.terdaftar = () => { if (!S.calon) return L.beranda(); const c = S.calon, kf = c.konfirmasi;
  return `<section class="layar-penuh berhasil terdaftar" data-latar="#ffbe55"><div class="rantang statis terbuka" id="rayakan" aria-hidden="true">${peta(['beef-blackpepper', 'tempe-teriyaki', 'salad-ayam-wijen'], (id, n) => `<div class="tk" style="z-index:${3 - n};--d:${(2 - n) * .1}s;--b:${2 - n}">${tingkat(id)}</div>`)}</div>
    <div><h1>${kf ? 'Tinggal satu langkah lagi' : 'Akunmu sudah jadi'}</h1><p>Selamat bergabung, ${esc(c.nama.split(' ')[0])}. ${kf ? `Kami kirim tautan konfirmasi ke <span class="utuh">${esc(c.email)}</span>. Buka tautannya dulu, setelah itu kamu bisa masuk.` : 'Kamu sudah masuk dan bisa langsung memesan.'}</p>
    <dl class="struk">${peta([['Nama', esc(c.nama)], ['Email', esc(c.email)], ['WhatsApp', esc(c.wa)]], ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>
    <ol class="langkah-awal">${peta([...(kf ? [['Buka email', 'dari DailyBite, lalu ketuk tautan konfirmasi'], ['Masuk', 'pakai email dan kata sandi tadi']] : []), ['Hitung target gizi', 'supaya tiap menu menunjukkan persentasenya'], ...(kf ? [] : [['Pilih paket', 'atau coba satu porsi dulu']])], ([a, b]) => `<li><span><b>${a}</b> ${b}</span></li>`)}</ol>
    <div class="baris">${kf ? '<a class="tb gelap" href="#masuk">Ke halaman masuk</a>' : `<button class="tb gelap" data-a="lanjutDaftar">${S.lanjut && S.lanjut.alasan ? `Lanjut ${esc(S.lanjut.alasan)}` : 'Mulai memesan'}</button>`}<a class="tb garis" href="#${kf ? 'beranda' : 'kalkulator'}">${kf ? 'Nanti saja' : 'Hitung target gizi'}</a></div></div></section>`; };

/* --- Keranjang --- */
L.keranjang = () => { S.sumber = 'satuan'; const k = S.kirim; if (!SLOT[k.slot]) k.slot = 'siang';
  const dk = kirimDipilih(), mr = dk ? dk.merah : '', tdk = mr ? S.tas.filter((t) => !bolehDi(menu(t.id), dk.iso)) : [];
  if (!S.tas.length) return `<section class="pita" data-latar="#ffffff"><div class="kosong"><img src="img/atas/kosong.webp" alt="" width="800" height="800"><h1>Keranjangmu masih kosong</h1><p>Pilih menu satuan tanpa perlu langganan. Diantar Senin sampai Sabtu, pesan paling lambat pukul 18.00 sehari sebelumnya.</p><div class="baris"><a class="tb gelap" href="#menu">Lihat menu</a><a class="tb garis" href="#paket">Lihat paket</a></div></div></section>`;
  return `<section class="pita" data-latar="#ffffff"><h1>Keranjang</h1><p class="sub">${jmlTas()} porsi. Diantar Senin sampai Sabtu, pesan paling lambat pukul 18.00 sehari sebelumnya.</p></section>
  <section class="pita bagi sambung" data-latar="#ffffff"><div class="langkah">
    <section><ul class="keranjang">${peta(S.tas, (t, n) => { const m = menu(t.id), kena = menuKena(m); return `<li>${kecilnya(m)}<div class="kr-isi"><a href="#menu-${m.id}"><b>${m.nama}</b></a><span>${t.besar ? 'Porsi besar' : 'Porsi reguler'}${t.extra ? ', extra protein' : ''}. ${rp(harga(m, t.besar, t.extra))} per porsi</span>${kena.length ? `<strong class="peringatan">Mengandung ${kena.map((a) => ALERGEN[a].toLowerCase()).join(', ')}</strong>` : ''}${mr && !bolehDi(m, dk.iso) ? '<strong class="peringatan">Tidak tersedia di tanggal merah</strong>' : ''}
      <span class="baris rapat"><button class="taut" data-a="ubahItem" data-v="${n}">${i('pensil')}Ubah</button><button class="taut" data-a="hapusItem" data-v="${n}">${i('x')}Hapus</button></span></div>
      <span class="jml"><button data-a="jmlTas" data-n="${n}" data-v="-1" aria-label="Kurangi ${m.pendek}">${i('minus')}</button><span class="angka">${t.n}</span><button data-a="jmlTas" data-n="${n}" data-v="1" aria-label="Tambah ${m.pendek}">${i('plus')}</button></span><b class="angka kr-harga">${rp(t.n * harga(m, t.besar, t.extra))}</b></li>`; })}</ul>
      <a class="taut" href="#menu">${i('plus')}Tambah menu lain</a></section>
    <section><h2>Kapan diantar?</h2><div class="baris rapat" role="group" aria-label="Hari">${peta(hariKirim(), (d) => `<button class="keping tebal" data-a="kirim" data-k="tgl" data-v="${d.iso}" ${tekan(kirimDipilih().iso === d.iso)}${d.merah ? ` aria-label="${d.label}, tanggal merah"` : ''}>${d.label}${d.merah ? '<i class="tgl-merah" aria-hidden="true"></i>' : ''}</button>`)}</div>
      ${mr ? `<div class="catat merah">${i('info')}<div><b>${tglHari(dk.iso, true)} tanggal merah (${esc(mr)})</b><br>Dapur tetap buka, tapi menunya terbatas: ${menuLibur().map((m) => m.pendek).join(', ')}.${tdk.length ? ` <b>${tdk.map((t) => menu(t.id).pendek).join(', ')}</b> tidak tersedia hari itu. Pilih hari lain atau hapus menunya.` : ''}</div></div>` : ''}
      <div class="opsi">${peta(Object.entries(SLOT), ([x, v]) => opTb('kirim', x, k.slot === x, `<b>${v[0]}, ${v[1]}</b><span>${v[2]}</span>`, 'data-k="slot"'))}</div>
      <div class="catat">${i('jam')}<div>Jam di atas adalah jam rantang sampai di tempatmu. ${CATAT_4JAM}</div></div></section>
  </div><aside>${asideRingkas(`${tdk.length ? '<button class="tb penuh" disabled>Lanjut ke pembayaran</button><small>Ada menu yang tidak tersedia di tanggal merah.</small>' : '<a class="tb penuh" href="#bayar">Lanjut ke pembayaran</a>'}${tdk.length ? '' : jmlTas() >= 4 && PAKET.fit ? `<small>Kalau beli 6 porsi seminggu, paket ${PAKET.fit.nama} hanya ${rp(perPorsi('fit'))} per porsi. <a href="#paket">Lihat paket</a></small>` : '<small>Ongkos kirim gratis di Bandung.</small>'}`)}</aside></section>`; };

/* ================= Dialog ================= */
const dlg = $('#dlg');
const kunciDari = (el) => (el && el.dataset && (el.dataset.a || el.dataset.i) ? JSON.stringify([el.dataset.a, el.dataset.k, el.dataset.v, el.dataset.id, el.dataset.i]) : null);
const pulihFokus = (kunci, akar = document) => { if (!kunci) return; const s = [...akar.querySelectorAll('[data-a],[data-i]')].find((x) => kunciDari(x) === kunci); if (s && !s.disabled) s.focus({ preventScroll: true }); };
const buka = (judul, isi, laci) => { const sudah = dlg.open, kunci = sudah ? kunciDari(document.activeElement) : null; dlg.className = laci ? 'laci' : ''; dlg.innerHTML = `<div class="kpl"><h2 id="dlg-judul">${judul}</h2><button class="kotak-ikon" data-a="tutup" aria-label="Tutup">${i('x')}</button></div>${isi}`; if (!sudah) dlg.showModal(); else pulihFokus(kunci, dlg); Gerak.gulung(dlg); };
const tanya = (judul, ket, ya, aksi) => buka(judul, `<p class="dlg-ket">${ket}</p><div class="baris"><button class="tb gelap" data-a="${aksi}">${ya}</button><button class="tb garis" data-a="tutup">Batal</button></div>`);
const barisMenu = (m, attr, kanan = '', on) => `<button class="dm" ${attr} ${tekan(on)}>${kecilnya(m)}<span><b>${m.nama}</b><span>${m.kkal} kkal, ${m.p} g protein</span>${m.alergen.some((a) => S.alergi.has(a)) ? `<strong class="peringatan">Mengandung ${m.alergen.filter((a) => S.alergi.has(a)).map((a) => ALERGEN[a].toLowerCase()).join(', ')}</strong>` : ''}</span><span>${kanan}</span></button>`;
/* atur ukuran, tambahan, dan jumlah sebelum masuk keranjang; dipakai juga untuk mengubah isi keranjang */
const drafTas = () => { const d = S.draf, m = menu(d.id), g = nilai(m, d.besar, d.extra), kena = menuKena(m), ubahan = d.idx !== undefined;
  buka(ubahan ? 'Ubah pesanan' : 'Pesan satuan', `<div class="atur-tas"><div class="dm">${kecilnya(m)}<span><b>${m.nama}</b><span>${g.kkal} kkal, ${g.p} g protein</span>${kena.length ? `<strong class="peringatan">Mengandung ${kena.map((a) => ALERGEN[a].toLowerCase()).join(', ')}, ada di catatan alergimu</strong>` : ''}</span><span></span></div>
    <div class="isian"><span>Ukuran porsi</span><div class="pilah besar" role="group" aria-label="Ukuran porsi"><button data-a="draf" data-k="besar" data-v="0" ${tekan(!d.besar)}>Reguler</button><button data-a="draf" data-k="besar" data-v="1" ${tekan(d.besar)}>Besar <small>+${rb(HARGA.besar)}</small></button></div></div>
    <button class="keping tebal" data-a="draf" data-k="extra" data-v="${d.extra ? 0 : 1}" ${tekan(d.extra)}>${i(d.extra ? 'cek' : 'plus')}Extra protein <small>+${rb(HARGA.extra)}</small></button>
    <div class="baris sela"><b>Jumlah</b><span class="jml"><button data-a="draf" data-k="n" data-v="-1" aria-label="Kurangi" ${d.n < 2 ? 'disabled' : ''}>${i('minus')}</button><span class="angka">${d.n}</span><button data-a="draf" data-k="n" data-v="1" aria-label="Tambah">${i('plus')}</button></span></div></div>
    <div class="laci-kaki"><div class="total"><span>Total</span><b>${ang('draf', d.n * harga(m, d.besar, d.extra), 1)}</b></div><button class="tb penuh gelap" data-a="simpanDraf">${i('tas')}${ubahan ? 'Simpan perubahan' : 'Masukkan ke keranjang'}</button></div>`); };
const masukTas = (t, idx) => { const sama = (x) => x.id === t.id && x.besar === t.besar && x.extra === t.extra; if (idx !== undefined) S.tas.splice(idx, 1); const z = S.tas.find(sama); if (z) z.n += t.n; else S.tas.splice(idx === undefined ? S.tas.length : idx, 0, { ...t }); };
const TAG_NILAI = ['Porsinya pas', 'Masih hangat', 'Bumbunya enak', 'Kurang asin', 'Datang terlambat'];
const dialogNilai = () => { const z = S.drafNilai, d = S.jadwal[S.pekan][z.hari], m = menu(d.m);
  buka(`Nilai ${m.pendek}`, `<p class="dlg-ket">${tglHari(d.tgl, true)}. Penilaianmu dibaca langsung oleh dapur.</p><div class="atur-tas">
    <div class="bintang" role="group" aria-label="Nilai">${peta([1, 2, 3, 4, 5], (k) => `<button data-a="bintang" data-v="${k}" ${tekan(z.n >= k)} aria-label="${k} bintang">${i('bintang')}</button>`)}</div>
    <div class="baris rapat" role="group" aria-label="Yang kamu rasakan">${peta(TAG_NILAI, (t) => `<button class="keping" data-a="tagNilai" data-v="${t}" ${tekan(z.tag.has(t))}>${t}</button>`)}</div>
    <label class="isian">Ceritakan, kalau mau<textarea id="nilai-catat" maxlength="500" placeholder="Sambal matahnya segar">${esc(z.catatan)}</textarea></label></div>
    <div class="laci-kaki"><button class="tb penuh gelap" data-a="kirimNilai" ${z.n ? '' : 'disabled'}>Kirim penilaian</button></div>`); };
const bantuan = (id) => buka('Butuh bantuan?', `<p class="dlg-ket">${id === 'hari-ini' ? 'Rantang hari ini' : `Pesanan ${id}`}. CS kami membalas lewat WhatsApp, pukul 07.00–20.00.</p>
  <form class="atur-tas" data-s="kirimBantuan" data-v="${esc(id)}"><div class="opsi satu" role="group" aria-label="Masalahnya">${peta(['Pesanan belum sampai', 'Menu tidak sesuai', 'Ada yang tumpah atau rusak', 'Lainnya'], (t, n) => opTb('topikBantuan', t, n === 0, `<b>${t}</b>`))}</div>
  <label class="isian">Ceritakan sedikit<textarea id="bantu-isi" maxlength="500" placeholder="Rantangnya belum sampai di lobi"></textarea></label><button class="tb penuh gelap">${i('chat')}Lanjut ke WhatsApp</button></form>`);

let tKabar;
/* kabar singkat di bawah layar; bisa membawa tombol Urungkan atau tombol pindah layar */
const kabar = (t, urung, tombol) => { const k = $('#kabar'); k.innerHTML = `<div><span>${esc(t)}</span>${urung ? '<button data-a="urung">Urungkan</button>' : tombol ? `<button data-a="kabarKe" data-v="${tombol[1]}">${tombol[0]}</button>` : ''}</div>`; kabar.urung = urung; kabar.layar = rute(); clearTimeout(tKabar); tKabar = setTimeout(() => (k.innerHTML = ''), urung || tombol ? 7000 : 4000); };
/* kabar yang baru muncul setelah pindah layar */
const nanti = (t) => { S.kabarNanti = t; };

/* ================= Gambar ulang ================= */
const AUTH = ['masuk', 'daftar', 'lupa', 'sandi-baru'];
const FOKUS = ['bayar', 'qris', 'ewallet', 'va', 'berhasil', 'terdaftar'];
const PERLU = Object.keys(ALASAN);
const rute = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'beranda', a = h.split('/')[0]; return (L[a] && a !== 'detail') || (a.startsWith('menu-') && menu(a.slice(5))) ? h : 'beranda'; };
/* layar yang benar-benar ditampilkan: tamu yang membuka layar khusus akun melihat layar masuk */
const layar = () => { const a = rute().split('/')[0]; return PERLU.includes(a) && !S.masuk ? 'masuk' : a; };
const masukLayar = (v) => { if (v === 'target' || (v === 'kalkulator' && !S.tunda)) S.hitung = { ...S.gizi }; if (v === 'atur-paket') S.drafPaket = { ...S.aktif }; if (v === 'profil') S.edit = null; if (v === 'lupa') S.lupa = false; if (v === 'konsultasi') { S.terisi = {}; S.ulasan = undefined; }
  if (v === 'gerai') DB.muatStok().then(() => { if (layar() === 'gerai' && $('.stok-bagi')) segarAmbil(); }, () => {});
  if (['qris', 'ewallet', 'va'].includes(v)) for (const [k, m] of Object.entries(S.minta)) if (m.galat || m.belum) delete S.minta[k]; };   // permintaan yang gagal dicoba lagi saat layar bayar dibuka
const gambar = (baru) => {
  const r = rute(), v = layar(), prm = r.split('/')[1], kunci = kunciDari(document.activeElement);
  simpanTas();
  if (v === 'masuk' && r.split('/')[0] !== 'masuk' && !S.lanjut) S.lanjut = { r };
  if (baru) masukLayar(v);
  if (AUTH.includes(v)) $('#app').innerHTML = L[v]();
  else $('#app').innerHTML = `${FOKUS.includes(v) ? atasRingkas(v) : atas(v)}<main id="isi" tabindex="-1">${v.startsWith('menu-') ? L.detail(menu(v.slice(5))) : L[v](prm)}</main>${FOKUS.includes(v) || v === 'chat' || v === 'invoice' ? '' : bawah()}${FOKUS.includes(v) ? '' : tabBawah(v)}`;
  document.body.classList.toggle('ada-tab', !AUTH.includes(v) && !FOKUS.includes(v));
  const h1 = $('h1'); document.title = v === 'beranda' ? 'DailyBite, rantangan sehat di Bandung' : `${h1 ? h1.textContent : ''} | DailyBite`;
  if (baru) { scrollTo({ top: 0, behavior: 'instant' }); const p = $('[data-latar]'); if (p) Gerak.warnaAtas(p.dataset.latar, Gerak.gelapkah(p.dataset.latar)); }
  else pulihFokus(kunci);
  if (baru) aturDengar(v);
  if (v === 'beranda') aturCoba();
  if (v === 'chat' && $('#gelembung')) $('#gelembung').scrollTop = 1e5;
  Gerak.pasang();
  if (baru && (v === 'berhasil' || v === 'terdaftar')) setTimeout(() => layar() === v && $('#rayakan') && Gerak.semprot($('#rayakan'), ['tomat', 'brokoli', 'cabai', 'jeruk', 'edamame', 'telur', 'daun', 'tomat', 'timun', 'cabai', 'edamame', 'brokoli', 'jeruk', 'tempe']), 1150);
  if (!baru && S.gulirKe) { const el = $(S.gulirKe); if (el && el.getBoundingClientRect().top < 90) el.scrollIntoView({ block: 'start' }); }
  S.gulirKe = null;
  if (baru && S.kabarNanti) { const t = S.kabarNanti; S.kabarNanti = null; kabar(t); }
  if (baru && S.tunda) { const t = S.tunda; S.tunda = null; if (A[t.a]) A[t.a](t.d || {}); }
};
/* perubahan di layar yang sama dianimasikan; pindah layar membuka lingkaran dari titik klik */
const ubah = (fn) => Gerak.alihkan(() => { if (fn) fn(); gambar(); });
/* layar yang punya gerakan sendiri tidak digambar ulang, cukup bilah atasnya */
const gambarAtas = () => { simpanTas(); const h = $('header.atas'), v = layar(); if (h) h.outerHTML = FOKUS.includes(v) ? atasRingkas(v) : atas(v); };
const segar = () => (['beranda', 'menu'].includes(layar()) || layar().startsWith('menu-') ? gambarAtas() : ubah());

/* Tumpukan rantang di beranda: yang dijeda bergeser keluar, sisanya turun mengisi tempat kosong */
const aturCoba = () => { const j = S.coba.jeda, tk = [...document.querySelectorAll('#coba .tk')], dalam = tk.map((_, k) => k).filter((k) => !j.includes(k));
  tk.forEach((n, k) => { const q = j.indexOf(k), luar = q >= 0; n.classList.toggle('luar', luar); n.style.setProperty('--b', luar ? q : dalam.length - 1 - dalam.indexOf(k)); n.style.zIndex = luar ? 10 + q : tk.length - k; n.setAttribute('aria-pressed', luar); n.setAttribute('aria-label', `${luar ? 'Aktifkan' : 'Jeda'} ${MINGGU[k][0]}`); }); };

/* ================= Kerja dengan server ================= */
/* tombolnya dimatikan selama menunggu; galatnya tampil di formulir, atau di kabar bawah */
const coba = async (b, kerja) => { if (b) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
  try { return await kerja(); }
  catch (e) { const t = e && e.message ? e.message : String(e), f = b && b.closest('form'), g = f && f.querySelector('#galat'); if (g) g.textContent = t; else kabar(t); }
  finally { if (b && b.isConnected) { b.disabled = false; b.removeAttribute('aria-busy'); } } };
/* simpan ke database, muat ulang data akun, gambar ulang, lalu beri kabar (dengan Urungkan kalau ada) */
const jalankan = (b, kerja, pesan, urung, tujuan) => coba(b, async () => { await kerja(); await segarkanAkun();
  if (tujuan) { nanti(pesan); ke(tujuan); return; } if (dlg.open) dlg.close(); ubah(); kabar(pesan, urung ? () => urung().then(segarkanAkun) : null); });
/* satu hari langganan bisa punya dua porsi (pagi dan siang); jeda dan pindah berlaku untuk keduanya */
const barisHari = (d) => [d.id, ...(d.soreId || [])];

/* keranjang disimpan di perangkat ini, per akun */
const simpanTas = () => { if (!S.uid) return; try { localStorage.setItem('db-tas-' + S.uid, JSON.stringify(S.tas)); } catch { /* penyimpanan diblokir */ } };
const muatTas = () => { try { const t = JSON.parse(localStorage.getItem('db-tas-' + S.uid) || '[]');
  S.tas = Array.isArray(t) ? t.filter((x) => x && menu(x.id) && x.n > 0).map((x) => ({ id: x.id, besar: !!x.besar, extra: !!x.extra, n: Math.min(20, Math.round(x.n)) })) : []; } catch { S.tas = []; } };
const pasangSesi = async (user) => { const hitung = S.hitung, a = await DB.muatAkun(user); Object.assign(S, akunKosong(), a, { user, masuk: true });
  S.hitung = S.lanjut && S.lanjut.a === 'simpanTarget' ? hitung : { ...S.gizi }; muatTas(); };
const segarkanAkun = async () => { if (!S.user) return; const { pekan, pilih } = S, a = await DB.muatAkun(S.user); Object.assign(S, a); if (S.jadwal[pekan] && S.jadwal[pekan][pilih]) { S.pekan = pekan; S.pilih = pilih; } };
const hapusAkun = () => { DB.berhentiDengar(kanalChat); kanalChat = null; kanalSesi = ''; Object.assign(S, akunKosong(), { masuk: false, edit: null, tagihan: null, minta: {}, pulih: false }); S.hitung = { ...S.gizi }; };

/* isi pesanan untuk fungsi buat_pesanan di database; harga dihitung ulang di sana */
const alamatDipilih = () => S.kirimKe !== 'lain' && S.alamat.find((x) => x.id === S.kirimKe);
const alamatKirim = () => { const a = alamatDipilih(); return (a ? a.isi : S.diri.alamat).trim(); };
const patokanKirim = () => { const a = alamatDipilih(); return S.catatanKurir.trim() || (a ? a.patokan : ''); };
const catatanDapur = () => [daftarAlergi() && `Hindari: ${daftarAlergi()}`, S.catatanAlergi.trim()].filter(Boolean).join('. ');
const isiPesanan = () => { const k = S.sumber;
  if (k === 'satuan') { const d = kirimDipilih(); return { jenis: 'satuan', item: S.tas.map((t) => ({ menu: t.id, jumlah: t.n, besar: t.besar, extra: t.extra })), tanggal: d ? d.iso : null, slot: S.kirim.slot, alamat: alamatKirim(), patokan: patokanKirim(), catatan_kurir: S.catatanKurir.trim(), catatan_alergi: catatanDapur() }; }
  if (k === 'ambil') return { jenis: 'ambil', titik: S.gerai, jam: S.ambil.jam, item: Object.entries(S.ambil.isi).map(([m, n]) => ({ menu: m, jumlah: n })) };
  if (k === 'konsul') { const c = S.konsul; return { jenis: 'konsul', ahli: c.ahli, mulai: `${c.tgl}T${c.jam.replace('.', ':')}:00+07:00`, cara: c.cara, topik: [c.topik, (c.cerita || '').trim()].filter(Boolean).join('. ').slice(0, 500) }; }
  const p = S.pesan; return { jenis: 'paket', paket: p.paket, opsi: p.opsi, besar: p.besar, extra: p.extra, slot: p.slot, terima: p.terima, titik: p.titik, alamat: p.terima === 'antar' ? alamatKirim() : '', patokan: patokanKirim(), mulai: seninMulai(), catatan_alergi: catatanDapur() }; };
/* nama, WhatsApp, alergi, dan alamat pertama yang diisi saat checkout ikut disimpan ke profil */
const simpanPenerima = async () => { const u = { nama: S.diri.nama.trim(), wa: S.diri.wa.trim() };
  if (S.sumber !== 'konsul') Object.assign(u, { alergi: [...S.alergi], catatan_alergi: S.catatanAlergi.trim() });
  await DB.simpanProfil(S.uid, u).catch(() => {});
  if (ringkasan().terima === 'antar' && !S.alamat.length && S.diri.alamat.trim().length >= 5) await DB.tambahAlamat({ label: 'Alamat utama', isi: S.diri.alamat.trim().slice(0, 300), patokan: S.catatanKurir.trim() }).catch(() => {}); };

/* status pembayaran diperiksa tiap beberapa detik selama layar tagihan terbuka */
let cekJalan = false, cekKe = 0;
const selesaiBayar = (p) => { if (S.tagihan && S.tagihan.id === p.id) { if (p.jenis === 'satuan') S.tas = []; if (p.jenis === 'ambil') S.ambil.isi = {}; S.tagihan = null; } S.minta = {}; S.terakhir = p.id; ke('berhasil/' + p.id); };
const cekBayar = async (manual) => { const [v, id] = rute().split('/'); if (!['qris', 'ewallet', 'va'].includes(v) || !id || !S.masuk || cekJalan || (document.hidden && !manual)) return;
  const p = cariPesanan(id); if (!p || p.st !== 'menunggu_bayar') return;
  cekJalan = true;
  try { const adaKode = Object.values(S.minta).some((m) => m.data && m.k.startsWith(id + '|'));
    const st = (adaKode && (manual || ++cekKe % 3 === 0) && await DB.cekBayar(id)) || await DB.statusPesanan(id);
    if (st && st !== 'menunggu_bayar') { await segarkanAkun(); const q = cariPesanan(id); if (q && q.lunas) selesaiBayar(q); else if (rute().split('/')[1] === id) gambar(); }
    else if (manual) kabar('Pembayarannya belum masuk. Kalau sudah bayar, tunggu sebentar, ya.'); }
  catch (e) { if (manual) kabar(e.message); } finally { cekJalan = false; } };

/* chat konsultasi: pesan baru masuk langsung lewat Supabase Realtime */
let kanalChat = null, kanalSesi = '';
const segarChat = () => { const g = $('#gelembung'); if (g && layar() === 'chat') { g.innerHTML = gelembungChat(); g.scrollTop = 1e5; } };
const tambahChat = (row) => { if (!row || S.chat.some((c) => c.id === row.id)) return; S.chat.push(petaChat(row, S.uid)); segarChat(); };
const aturDengar = (v) => { const mau = v === 'chat' && S.sesi && S.sesi.status === 'terjadwal' ? S.sesi.id : '';
  if (mau === kanalSesi) return; DB.berhentiDengar(kanalChat); kanalChat = null; kanalSesi = mau; if (!mau) return;
  kanalChat = DB.dengarChat(mau, tambahChat);
  DB.muatChat(mau, S.uid).then((l) => { if (kanalSesi === mau) { S.chat = l; segarChat(); } }, () => {}); };

/* ================= Aksi ================= */
const ke = (r) => { if (dlg.open) dlg.close(); if (location.hash === '#' + r) Gerak.alihkan(() => gambar(true), true); else location.hash = r; };
const alih = (set, v) => (set.has(v) ? set.delete(v) : set.add(v));
const selesaiMasuk = () => { S.masuk = true; const l = S.lanjut; S.lanjut = null; S.tunda = l && l.a ? l : null; nanti(`Halo, ${S.diri.nama.split(' ')[0]}! Kamu sudah masuk.`);
  if ([...AUTH, 'terdaftar'].includes(rute().split('/')[0])) ke(l ? l.r : 'beranda'); else Gerak.alihkan(() => gambar(true), true); };
const BALIK = { invoice: 'profil', pesanan: 'profil', target: 'menu', 'atur-paket': 'langganan', 'sesi-selesai': 'konsultasi' };
const segarDetail = (m) => { $('#gizi-d').innerHTML = giziDetail(m); const b = !!S.ukuran[m.id], x = !!S.extra[m.id]; $('.beli .hg').innerHTML = ang('d-hg' + m.id, harga(m, b, x), 1);
  document.querySelectorAll('[data-a=ukuran]').forEach((t) => t.setAttribute('aria-pressed', (t.dataset.v === '1') === b)); const e = $('[data-a=extra]'); e.dataset.v = x ? 0 : 1; e.setAttribute('aria-pressed', x); e.querySelector('svg').outerHTML = i(x ? 'cek' : 'plus'); $('.putar').classList.toggle('besar', b); Gerak.gulung($('.rc-kanan')); };
const tandai = (b, on) => b.setAttribute('aria-pressed', on);
const A = {
  /* setelah daftar (sudah masuk): lanjutkan yang tadi tertunda, atau mulai dari menu */
  lanjutDaftar: () => { const l = S.lanjut; S.lanjut = null; S.calon = null; S.tunda = l && l.a ? l : null; ke(l && l.r && ![...AUTH, 'terdaftar'].includes(l.r.split('/')[0]) ? l.r : 'menu'); },
  keIsi: (_, e) => { e.preventDefault(); $('#isi').focus(); },
  tutup: () => dlg.close(),
  kabar: ({ v }) => kabar(v),
  kabarKe: ({ v }) => { $('#kabar').innerHTML = ''; ke(v); },
  mundur: () => { const d = rute().split('/')[0], a = S.asal[d]; ke(a && a !== rute() ? a : BALIK[d] || 'beranda'); },
  cetak: () => print(),
  cobaJeda: ({ v }) => { const j = S.coba.jeda, n = j.indexOf(+v); n < 0 ? j.push(+v) : j.splice(n, 1); aturCoba(); $('#jc-angka').innerHTML = angkaCoba(); Gerak.gulung($('#jc-angka')); },
  ukuran: ({ id, v }) => { S.ukuran[id] = v === '1'; segarDetail(menu(id)); },
  extra: ({ id, v }) => { S.extra[id] = v === '1'; segarDetail(menu(id)); if (S.extra[id]) { const l = menu(id).nabati ? 'tempe' : 'ayam'; Gerak.semprot($('.putar'), [l, l, l], 'jatuh'); } },

  /* keranjang */
  tambah: ({ id, paksa }) => { if (tamu(`memesan ${menu(id).pendek}`, 'tambah', { id })) return;
    if (layar() === 'menu-' + id && !paksa) { const t = { id, besar: !!S.ukuran[id], extra: !!S.extra[id], n: 1 }; masukTas(t); gambarAtas(); Gerak.keTas(id); kabar(`${menu(id).pendek} masuk keranjang`, null, ['Lihat keranjang', 'keranjang']); return; }
    S.draf = { id, besar: false, extra: false, n: 1 }; drafTas(); },
  draf: ({ k, v }) => { const d = S.draf; if (k === 'n') d.n = Math.max(1, d.n + +v); else d[k] = v === '1'; drafTas(); },
  simpanDraf: () => { const d = S.draf, ubahan = d.idx !== undefined; dlg.close(); masukTas({ id: d.id, besar: d.besar, extra: d.extra, n: d.n }, d.idx);
    if (ubahan) { ubah(); kabar('Pesanan diubah'); } else { gambarAtas(); Gerak.keTas(d.id); kabar(`${d.n} × ${menu(d.id).pendek} masuk keranjang`, null, ['Lihat keranjang', 'keranjang']); } },
  ubahItem: ({ v }) => { S.draf = { ...S.tas[+v], idx: +v }; drafTas(); },
  hapusItem: ({ v }) => { const n = +v, t = S.tas[n]; ubah(() => S.tas.splice(n, 1)); kabar(`${menu(t.id).pendek} dihapus dari keranjang`, () => S.tas.splice(n, 0, t)); },
  jmlTas: ({ n, v }) => { const t = S.tas[+n]; if (t.n + +v < 1) return A.hapusItem({ v: n }); t.n += +v; ubah(); },
  kirim: ({ k, v }) => ubah(() => { S.kirim[k] = v; }),

  /* menu */
  saring: ({ k, v }) => ubah(() => { S.saring[k] = S.saring[k] === v && k === 'kat' ? 'semua' : v; }),
  tanpa: ({ v }) => ubah(() => alih(S.saring.tanpa, v)),
  resetSaring: () => ubah(() => { S.saring = { tujuan: 'semua', kat: 'semua', maks: 520, tanpa: new Set(), urut: 'protein' }; }),

  /* paket dan pembayaran */
  pilihPaket: ({ v, ke: t }) => { const isi = () => { S.pesan.paket = v; rapikan(S.pesan); }; if (t) { isi(); ke(t); } else ubah(isi); },
  pesan: ({ k, v }) => ubah(() => { const p = S.pesan; p[k] = k === 'besar' || k === 'extra' ? v === '1' : v; rapikan(p); }),
  alergi: ({ v }) => { alih(S.alergi, v); gambar(); },
  kirimKe: ({ v }) => { const a = S.alamat.find((x) => x.id === v); S.kirimKe = v; S.diri.alamat = a ? a.isi : ''; gambar(); if (!a) setTimeout(() => $('#b-alamat') && $('#b-alamat').focus(), 50); },
  bayar: ({ v }) => { S.bayar = v; gambar(); },
  keTagihan: (_, e, b) => coba(b, async () => {
    const r = ringkasan();
    if (!S.diri.nama.trim() || !S.diri.wa.trim()) throw new Error('Nama dan nomor WhatsApp penerima wajib diisi.');
    if (r.terima === 'antar' && alamatKirim().length < 5) throw new Error('Alamat pengantarannya belum diisi lengkap.');
    if (S.sumber === 'ambil' && !S.ambil.jam) throw new Error('Jam ambil hari ini sudah lewat. Coba lagi besok, ya.');
    if (S.sumber === 'konsul' && !S.konsul.jam) throw new Error('Pilih jam konsultasinya dulu.');
    const isi = isiPesanan(), tanda = JSON.stringify(isi), lama = S.tagihan && cariPesanan(S.tagihan.id);
    let id = lama && S.tagihan.tanda === tanda && bisaDibayar(lama) ? lama.id : null;   // tagihan yang sama tidak dibuat dua kali
    if (!id) { await simpanPenerima(); id = (await DB.buatPesanan(isi)).id; S.tagihan = { id, tanda }; await segarkanAkun(); }
    S.ew.kirim = false; ke(`${S.bayar}/${id}`); }),
  ew: ({ v }) => { S.ew.dompet = v; gambar(); },
  ewKirim: ({ v }) => { if (S.ew.dompet === 'ovo' || S.ew.dompet === 'dana') { S.bayar = 'qris'; ke('qris/' + v); return; } ubah(() => { S.ew.kirim = true; S.gulirKe = '#isi'; }); },
  ewUlang: () => ubah(() => { S.ew.kirim = false; S.gulirKe = '#isi'; }),
  pilihBank: ({ v }) => { S.va = v; gambar(); },
  salin: ({ v, t }) => { if (navigator.clipboard) navigator.clipboard.writeText(v).catch(() => {}); kabar(t || 'Disalin'); },
  sudahBayar: (_, e, b) => coba(b, () => cekBayar(true)),
  bayarDemo: ({ v }, e, b) => coba(b, async () => { await DB.bayarDemo(v); await segarkanAkun(); const q = cariPesanan(v); if (q && q.lunas) selesaiBayar(q); else gambar(); }),
  mintaUlang: ({ v }) => { delete S.minta[v]; gambar(); },
  gantiCara: ({ v }) => buka('Ganti cara bayar', `<div class="opsi satu">${peta(CARA, ([k, ic, a, b]) => opTb('pakaiCara', k, rute().startsWith(k + '/'), `${i(ic)}<b>${a}</b><span>${b}</span>`, `data-id="${v}"`))}</div>`),
  pakaiCara: ({ v, id }) => { S.bayar = v; S.ew.kirim = false; ke(`${v}/${id}`); },
  bantuan: ({ v }) => bantuan(v),
  topikBantuan: (_, e, b) => b.parentElement.querySelectorAll('.op').forEach((x) => tandai(x, x === b)),

  /* langganan */
  pekan: ({ v }) => ubah(() => { const w = S.jadwal[+v] || [], h = tglWib(); let n = w.findIndex((d) => d.tgl === h); if (n < 0) n = w.findIndex((d) => d.tgl > h); S.pekan = +v; S.pilih = Math.max(0, n); }),
  pilihHari: ({ v }) => ubah(() => { S.pilih = +v; }),
  jedaHari: ({ v }, e, b) => { const d = S.jadwal[S.pekan][v], jeda = d.s !== 'jeda', ids = barisHari(d), t = tglHari(d.tgl, true);
    jalankan(b, () => Promise.all(ids.map((x) => DB.jeda(x, jeda))), jeda ? `${t} dijeda, rantangnya tidak dikirim` : `${t} aktif lagi`, () => Promise.all(ids.map((x) => DB.jeda(x, !jeda)))); },
  gantiMenu: ({ v }) => { const d = S.jadwal[S.pekan][v], mr = merahDi(d.tgl);
    buka(`Menu ${tglHari(d.tgl, true)}`, `<p class="dlg-ket">${mr ? `Tanggal merah (${esc(mr)}): dapur tetap buka, tapi menunya terbatas.` : `Pilihan menu untuk paket ${PAKET[S.aktif.paket].nama}.`}</p><div class="daftar-menu">${peta(menuPaket(S.aktif.paket), (m) => { const boleh = bolehDi(m, d.tgl);
      return barisMenu(m, `data-a="setMenu" data-v="${v}" data-id="${m.id}"${boleh ? '' : ' disabled'}`, m.id === d.m ? `<span class="cap">${i('cek')}Dipilih</span>` : boleh ? '' : '<span class="cap">Tidak tersedia</span>', m.id === d.m); })}</div>`); },
  setMenu: ({ v, id }, e, b) => { const d = S.jadwal[S.pekan][v], lama = d.m; if (id === lama) { dlg.close(); return; } S.pilih = +v;
    jalankan(b, () => DB.gantiMenu(d.id, id), `${tglHari(d.tgl, true)} diganti ke ${menu(id).pendek}`, () => DB.gantiMenu(d.id, lama), layar() === 'langganan' ? null : 'langganan'); },
  pindahHari: ({ v }) => { const d = S.jadwal[S.pekan][v], lain = S.jadwal.flatMap((w, p) => w.map((x, n) => ({ x, p, n }))).filter((z) => z.x !== d && z.x.s === 'siap' && !z.x.kunci);
    const isi = [d.m, ...(d.sore || [])], bisaKe = (t) => isi.every((id) => bolehDi(menu(id), t));
    buka(`Pindahkan ${tglHari(d.tgl, true)}`, lain.length ? `<p class="dlg-ket">Porsinya digabung dengan pengantaran di hari yang kamu pilih.</p><div class="opsi">${peta(lain, (z) => opTb('setPindah', v, false, `<b>${tglHari(z.x.tgl)}</b><span>${bisaKe(z.x.tgl) ? `Bersama ${pendekDari(z.x.m)}` : `Tanggal merah, ${pendekDari(d.m)} tidak tersedia`}</span>`, `data-p="${z.p}" data-n="${z.n}"${bisaKe(z.x.tgl) ? '' : ' disabled'}`))}</div>` : '<p class="dlg-ket">Belum ada hari lain yang masih bisa diubah.</p>'); },
  setPindah: ({ v, p, n }, e, b) => { const d = S.jadwal[S.pekan][v], t = S.jadwal[p][n], ids = barisHari(d);
    jalankan(b, async () => { for (const x of ids) await DB.pindah(x, t.tgl); }, `Dipindah ke ${tglHari(t.tgl, true)}`, async () => { for (const x of ids) await DB.pindah(x, d.tgl); }); },
  batalPindah: ({ v }, e, b) => { const d = S.jadwal[S.pekan][v]; jalankan(b, async () => { for (const x of barisHari(d)) await DB.pindah(x, d.tgl); }, `${tglHari(d.tgl, true)} kembali seperti semula`); },
  keJadwal: ({ id }) => { if (tamu('memasukkan menu ke jadwal', 'keJadwal', { id })) return; const m = menu(id);
    if (!S.langganan) return buka('Belum ada rantang', `<p class="dlg-ket">${m.nama} bisa dimasukkan ke jadwal setelah kamu berlangganan. Mau pesan satu porsi dulu?</p><div class="baris"><button class="tb gelap" data-a="tambah" data-id="${id}" data-paksa="1">${i('tas')}Pesan satuan</button><a class="tb garis" href="#paket">Lihat paket</a></div>`);
    if (!menuPaket(S.aktif.paket).includes(m)) return buka('Belum bisa masuk rantang', `<p class="dlg-ket">${m.nama} tidak termasuk menu paket ${PAKET[S.aktif.paket].nama}. Kamu bisa memesannya satuan.</p><div class="baris"><button class="tb gelap" data-a="tambah" data-id="${id}" data-paksa="1">${i('tas')}Pesan satuan</button></div>`);
    const bisa = S.jadwal.flatMap((w, p) => w.map((x, n) => ({ x, p, n }))).filter((z) => z.x.s === 'siap' && !z.x.kunci);
    buka('Masukkan ke hari apa?', bisa.length ? `<p class="dlg-ket">${m.nama} menggantikan menu di hari itu.</p><div class="opsi">${peta(bisa, (z) => opTb('setJadwal', z.n, false, `<b>${tglHari(z.x.tgl)}</b><span>${bolehDi(m, z.x.tgl) ? `Sekarang ${pendekDari(z.x.m)}` : 'Tanggal merah, menu ini tidak tersedia'}</span>`, `data-p="${z.p}" data-id="${id}"${bolehDi(m, z.x.tgl) ? '' : ' disabled'}`))}</div>` : '<p class="dlg-ket">Belum ada hari yang masih bisa diubah. Batasnya pukul 18.00 sehari sebelumnya.</p>'); },
  setJadwal: ({ v, p, id }, e, b) => { S.pekan = +p; A.setMenu({ v, id }, e, b); },
  nilai: ({ v }) => { const d = S.jadwal[S.pekan][+v]; S.drafNilai = { hari: +v, n: d.nilai || 0, tag: new Set(d.tag || []), catatan: d.ulasan || '' }; dialogNilai(); },
  bintang: ({ v }, e, b) => { const z = b.closest('dialog') ? S.drafNilai : S.nilaiSesi; z.n = +v; b.parentElement.querySelectorAll('button').forEach((x) => tandai(x, +x.dataset.v <= z.n)); const k = (b.closest('dialog') || $('main')).querySelector('[data-a=kirimNilai],[data-a=kirimNilaiSesi]'); if (k) k.disabled = false; },
  tagNilai: ({ v }, e, b) => { alih(S.drafNilai.tag, v); tandai(b, S.drafNilai.tag.has(v)); },
  kirimNilai: (_, e, b) => { const z = S.drafNilai, d = S.jadwal[S.pekan][z.hari], cat = $('#nilai-catat').value.trim();
    jalankan(b, () => DB.nilai(S.uid, d.id, z.n, [...z.tag], cat), 'Terima kasih, penilaianmu sudah diterima dapur'); },
  aturPaket: ({ k, v }) => ubah(() => { const p = S.drafPaket; p[k] = k === 'besar' || k === 'extra' ? v === '1' : v; rapikan(p); if (p.terima === 'antar' && !p.alamat) p.alamat = S.diri.alamat; }),
  simpanPaket: (_, e, b) => { const p = S.drafPaket;
    jalankan(b, () => DB.aturLangganan({ paket: p.paket, opsi: p.opsi, besar: p.besar, extra: p.extra, slot: p.slot, terima: p.terima, titik: p.titik, alamat: p.alamat, patokan: p.patokan }), 'Perubahan paket disimpan', null, 'langganan'); },
  henti: () => buka('Hentikan langganan?', `<p class="dlg-ket">Rantang yang sudah dibayar tetap diantar${S.akhir ? ` sampai ${tglHari(S.akhir, true)}` : ''}. Setelah itu langganannya tidak diperpanjang.</p><p><b>Boleh tahu alasannya?</b></p>
    <div class="baris rapat jarak" role="group" aria-label="Alasan">${peta(['Terlalu mahal', 'Menunya bosan', 'Sedang libur atau pindah kota', 'Lainnya'], (t) => `<button class="keping" data-a="alasanHenti" data-v="${t}" aria-pressed="false">${t}</button>`)}</div>
    <div class="baris"><button class="tb gelap" data-a="hentiYa">Ya, hentikan</button><button class="tb garis" data-a="tutup">Tetap berlangganan</button></div>`),
  alasanHenti: (_, e, b) => tandai(b, b.getAttribute('aria-pressed') !== 'true'),
  hentiYa: (_, e, b) => { const al = [...dlg.querySelectorAll('[data-a=alasanHenti][aria-pressed=true]')].map((x) => x.dataset.v).join(', ');
    jalankan(b, () => DB.henti(al), 'Langganan dihentikan. Rantang yang sudah dibayar tetap diantar.', null, 'langganan'); },
  lanjutLangganan: (_, e, b) => jalankan(b, () => DB.lanjut(), 'Langgananmu berjalan lagi'),

  /* kalkulator dan target */
  gizi: ({ k, v }) => { S.hitung[k] = k === 'akt' ? +v : v; document.querySelectorAll(`[data-a=gizi][data-k=${k}]`).forEach((b) => tandai(b, b.dataset.v === String(v))); segarHasil(); },
  menuCocok: () => { S.saring = { ...S.saring, tujuan: S.hitung.tujuan, kat: 'semua' }; ke('menu'); },
  simpanTarget: (_, e, b) => { if (tamu('menyimpan target gizimu', 'simpanTarget')) return; const dariTarget = layar() === 'target', baru = { ...S.hitung };
    coba(b, async () => { await DB.simpanProfil(S.uid, { gizi: baru }); S.gizi = baru; S.adaGizi = true; const t = targetGizi(), teks = `Target harian disimpan: ${rb(t.kkal)} kkal, ${t.p} g protein`;
      if (dariTarget) { nanti(teks); A.mundur(); } else { segarHasil(); kabar(teks, null, ['Lihat menu', 'menu']); } }); },

  /* konsultasi */
  konsul: ({ k, v }) => ubah(() => { S.konsul[k] = v; }),
  detailAhli: ({ v }) => detailAhli(v),
  pilihAhli: ({ v }) => { dlg.close(); if (S.konsul.ahli !== v) ubah(() => { S.konsul.ahli = v; }); },
  akhiri: () => tanya('Akhiri sesi sekarang?', 'Sisa waktunya tidak bisa dipakai lagi. Catatan dari ahli gizi tetap kamu terima.', 'Ya, akhiri sesi', 'akhiriYa'),
  akhiriYa: (_, e, b) => { S.nilaiSesi = { n: 0 }; jalankan(b, () => DB.akhiriSesi(S.sesi.id), 'Sesi sudah diakhiri', null, 'sesi-selesai'); },
  kirimNilaiSesi: (_, e, b) => { const cat = $('#nilai-catat').value.trim(); jalankan(b, () => DB.nilaiSesi(S.sesi.id, S.nilaiSesi.n, cat), 'Terima kasih atas penilaianmu'); },

  /* gerai */
  gerai: ({ v }) => { if (S.gerai !== v) S.ambil.isi = {}; S.gerai = v; gambar(); },
  ambil: ({ id, v }) => { if (tamu('memesan di gerai', 'ambil', { id, v })) return; const n = (S.ambil.isi[id] || 0) + +v; n > 0 ? (S.ambil.isi[id] = n) : delete S.ambil.isi[id]; segarAmbil(`[data-a=ambil][data-id="${id}"][data-v="${v}"]`); },
  jamAmbil: ({ v }) => { S.ambil.jam = v; segarAmbil(`[data-a=jamAmbil][data-v="${v}"]`); },
  bayarAmbil: () => { S.sumber = 'ambil'; ke('bayar'); },

  /* profil */
  tab: ({ v }) => ubah(() => { S.tab = v; S.edit = null; S.gulirKe = '.akun-isi'; }),
  keTab: ({ v }) => { S.tab = v; S.edit = null; },
  edit: ({ v, id }) => ubah(() => { S.gulirKe = '.akun-isi'; S.edit = v; S.editId = id || null; if (v === 'alergi') S.drafAlergi = new Set(S.alergi); }),
  batalEdit: () => ubah(() => { S.gulirKe = '.akun-isi'; S.edit = null; S.editId = null; }),
  drafAlergi: ({ v }, e, b) => { alih(S.drafAlergi, v); const on = S.drafAlergi.has(v), t = b.textContent; tandai(b, on); b.innerHTML = (on ? i('cek') : '') + esc(t); },
  labelAlamat: (_, e, b) => { b.parentElement.querySelectorAll('[data-a=labelAlamat]').forEach((x) => tandai(x, x === b)); $('#al-label').value = ''; },
  utamakan: ({ v }, e, b) => { const a = S.alamat.find((x) => x.id === v); jalankan(b, () => DB.jadikanUtama(v), `${a.label} jadi alamat utama`); },
  hapusAlamat: ({ v }, e, b) => { const a = S.alamat.find((x) => x.id === v), utama = v === S.utama, lain = S.alamat.find((x) => x.id !== v);
    jalankan(b, async () => { await DB.hapusAlamat(v); if (utama && lain) await DB.jadikanUtama(lain.id); }, `${a.label} dihapus`,
      async () => { const n = await DB.tambahAlamat({ label: a.label, isi: a.isi, patokan: a.patokan }); if (utama) await DB.jadikanUtama(n.id); }); },
  keluar: () => tanya('Keluar dari akun?', 'Kamu bisa masuk lagi kapan saja. Jadwal dan riwayat pesananmu tetap tersimpan.', 'Ya, keluar', 'keluarYa'),
  keluarYa: (_, e, b) => coba(b, async () => { S.keluarSendiri = true; try { await DB.keluar(); } finally { S.keluarSendiri = false; } hapusAkun(); nanti('Kamu sudah keluar. Sampai jumpa lagi!'); ke('beranda'); }),
  kirimUlang: (_, e, b) => coba(b, async () => { await DB.lupa(S.lupa); kabar('Tautan dikirim ulang ke emailmu'); }),
  muatUlang: () => location.reload(),
  lihatSandi: (_, e, b) => { const s = b.parentElement.querySelector('input'), t = s.type === 'password'; s.type = t ? 'text' : 'password'; b.innerHTML = i(t ? 'mataTutup' : 'mata'); b.setAttribute('aria-label', t ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); },
  urung: () => { const f = kabar.urung; if (!f) return; kabar.urung = null; $('#kabar').innerHTML = ''; Promise.resolve(f()).then(() => { segar(); kabar('Dibatalkan'); }, (er) => kabar(er && er.message ? er.message : String(er))); },
};
const segarHasil = () => { const h = $('#hasil'); if (!h) return; h.innerHTML = hasilGizi(); Gerak.gulung(h); };
/* stok gerai digambar ulang tanpa memuat ulang petanya */
const segarAmbil = (fokus) => { const t = document.createElement('div'); t.innerHTML = stokGerai(tempat(S.gerai)); $('.stok-bagi').replaceWith(t.firstElementChild); const s = fokus && ($(fokus) || $(fokus.replace('"-1"', '"1"'))); if (s) s.focus({ preventScroll: true }); Gerak.gulung($('.stok-bagi')); };

/* Kolom isian: simpan tanpa menggambar ulang seluruh halaman, supaya ketikan tidak terputus */
const I = {
  maks: (_, v, el) => { S.saring.maks = +v; el.style.setProperty('--p', (v - 330) / 1.9 + '%'); $('#maks-o').textContent = v + ' kkal'; $('#rak').innerHTML = rakMenu(); },
  urut: (_, v) => Gerak.alihkan(() => { S.saring.urut = v; $('#rak').innerHTML = rakMenu(); }),
  diri: ({ k }, v) => { S.diri[k] = v; if (k === 'alamat') { const a = S.alamat.find((x) => x.isi === v.trim()); S.kirimKe = a ? a.id : 'lain'; } },
  teks: ({ k }, v) => { S[k] = v; },
  titik: ({ k }, v) => { (k === 'aturPaket' ? S.drafPaket : S.pesan).titik = v; },
  konsul: ({ k }, v) => { S.konsul[k] = v; },
  labelLain: (_, v, el) => { if (v) el.parentElement.querySelectorAll('[data-a=labelAlamat]').forEach((x) => tandai(x, false)); },
  gizi: ({ k, s }, v, el) => { S.hitung[k] = +v; $('#o-' + k).innerHTML = `${v}<small>${s}</small>`; el.style.setProperty('--p', (v - el.min) / (el.max - el.min) * 100 + '%'); segarHasil(); },
  notif: ({ k }, v, el) => { const lama = S.notif[k]; S.notif[k] = el.checked; DB.simpanProfil(S.uid, { notif: { ...S.notif } }).then(() => kabar('Pengaturan notifikasi disimpan'), (e) => { S.notif[k] = lama; el.checked = lama; kabar(e.message); }); },
  alamatPaket: (_, v) => { S.drafPaket.alamat = v; const b = $('[data-a=simpanPaket]'); if (b) b.disabled = JSON.stringify(S.drafPaket) === JSON.stringify(S.aktif); },
};
const galat = (t) => { const g = $('#galat'); if (g) g.textContent = t; };
const tbForm = (f) => f && f.querySelector('button:not([type=button])');
const F = {
  masuk: (f) => { const em = $('#m-email').value.trim(), sd = $('#sandi').value, ingat = $('#ingat').checked;
    coba(tbForm(f), async () => { const u = await DB.masuk(em, sd, ingat); await pasangSesi(u); S.baru = false; S.calon = null; selesaiMasuk(); }); },
  daftar: (f) => { const c = { nama: $('#d-nama').value.trim(), email: $('#d-email').value.trim(), wa: $('#d-wa').value.trim() }, sandi = $('#sandi').value;
    if (!c.nama || !c.email || !c.wa) return galat('Nama, email, dan nomor WhatsApp wajib diisi.'); if (sandi.length < 8) return galat('Kata sandi minimal 8 karakter.'); if (!$('#setuju').checked) return galat('Centang persetujuan syarat layanan dulu, ya.');
    coba(tbForm(f), async () => { const r = await DB.daftar({ ...c, sandi });
      if (r.user) { await pasangSesi(r.user); S.masuk = true; S.baru = false; } else S.baru = true;   // langsung masuk kalau tidak perlu konfirmasi email
      S.calon = { ...c, konfirmasi: r.perluKonfirmasi }; ke('terdaftar'); }); },
  lupa: (f) => { const em = $('#l-email').value.trim(); coba(tbForm(f), async () => { await DB.lupa(em); S.lupa = em; gambar(); }); },
  sandiBaru: (f) => { const a = $('#sandi').value, u = $('#sandi-ulang').value; if (a.length < 8) return galat('Kata sandi minimal 8 karakter.'); if (a !== u) return galat('Kata sandi dan ulangannya belum sama.');
    coba(tbForm(f), async () => { await DB.sandiBaru(a); const s = await DB.sesi(); if (s) await pasangSesi(s.user); S.pulih = false; nanti('Kata sandi baru disimpan. Kamu sudah masuk.'); ke('beranda'); }); },
  kirimChat: () => { const el = $('#pesan'), t = el.value.trim(); if (!t || !S.sesi) return; el.value = ''; DB.kirimChat(S.sesi.id, t).then(tambahChat, (e) => { el.value = t; kabar(e.message); }); el.focus(); },
  kirimBantuan: (f) => { const topik = (f.querySelector('.op[aria-pressed=true]') || { textContent: 'Lainnya' }).textContent, isi = $('#bantu-isi').value.trim(), id = f.dataset.v;
    const teks = `Halo DailyBite, saya ${S.diri.nama || 'pelanggan'}. Saya butuh bantuan untuk ${id === 'hari-ini' ? 'rantang hari ini' : `pesanan ${id}`}.\nMasalah: ${topik}${isi ? `\n${isi}` : ''}`;
    open(`https://wa.me/${CS_WA}?text=${encodeURIComponent(teks)}`, '_blank', 'noopener'); dlg.close(); },
  simpanDiri: (f) => { const nama = $('#p-nama').value.trim(), email = $('#p-email').value.trim(), wa = $('#p-wa').value.trim();
    if (!nama || !email || !wa) return galat('Nama, email, dan nomor WhatsApp wajib diisi.'); if (!/^\S+@\S+\.\S+$/.test(email)) return galat('Format emailnya belum benar.');
    coba(tbForm(f), async () => { await DB.simpanProfil(S.uid, { nama, wa }); let t = 'Data diri disimpan';
      if (email !== S.diri.email) { await DB.gantiEmail(email); t = 'Data diri disimpan. Cek emailmu untuk mengonfirmasi email baru.'; }
      await segarkanAkun(); ubah(() => { S.edit = null; S.gulirKe = '.akun-isi'; }); kabar(t); }); },
  simpanSandi: (f) => { const l = $('#s-lama').value, b = $('#s-baru').value, u = $('#s-ulang').value;
    if (!l) return galat('Isi kata sandi yang sekarang dulu.'); if (b.length < 8) return galat('Kata sandi baru minimal 8 karakter.'); if (b !== u) return galat('Kata sandi baru dan ulangannya belum sama.');
    coba(tbForm(f), async () => { await DB.gantiSandi(S.diri.email, l, b); ubah(() => { S.edit = null; S.gulirKe = '.akun-isi'; }); kabar('Kata sandi sudah diganti'); }); },
  simpanAlamat: (f) => { const isi = $('#al-isi').value.trim(); if (isi.length < 5) return galat('Alamat lengkapnya belum diisi.');
    const pilih = $('[data-a=labelAlamat][aria-pressed=true]'), label = ($('#al-label').value.trim() || (pilih ? pilih.dataset.v : 'Alamat')).slice(0, 40), patokan = $('#al-patokan').value.trim(), utama = $('#al-utama').checked, lama = S.alamat.find((x) => x.id === S.editId);
    coba(tbForm(f), async () => { let id = lama && lama.id; if (lama) await DB.ubahAlamat(id, { label, isi, patokan }); else id = (await DB.tambahAlamat({ label, isi, patokan })).id;
      if (utama && id !== S.utama) await DB.jadikanUtama(id);
      await segarkanAkun(); ubah(() => { S.edit = null; S.editId = null; S.gulirKe = '.akun-isi'; }); kabar(lama ? 'Alamat diubah' : 'Alamat baru disimpan'); }); },
  simpanAlergi: (f) => { const alergi = [...S.drafAlergi], lain = $('#a-lain').value.trim(), cat = $('#a-catat').value.trim();
    coba(tbForm(f), async () => { await DB.simpanProfil(S.uid, { alergi, alergi_lain: lain, catatan_alergi: cat }); S.alergi = new Set(alergi); S.alergiLain = lain; S.catatanAlergi = cat; ubah(() => { S.edit = null; S.gulirKe = '.akun-isi'; }); kabar('Catatan alergi disimpan. Menu yang mengandungnya kami tandai.'); }); },
};

document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a] && !b.disabled) A[b.dataset.a](b.dataset, e, b); else if (e.target === dlg) dlg.close(); });
document.addEventListener('input', (e) => { const d = e.target.dataset; if (d && d.i && I[d.i]) I[d.i](d, e.target.value, e.target); });
document.addEventListener('submit', (e) => { e.preventDefault(); const s = e.target.dataset.s; if (F[s]) F[s](e.target); });
addEventListener('hashchange', (e) => { if (!S.siap) return; if (dlg.open) dlg.close(); const lama = decodeURIComponent(e.oldURL.split('#')[1] || 'beranda'), r = rute(), d = r.split('/')[0];
  if (lama !== r && !AUTH.includes(lama.split('/')[0]) && lama !== 'terdaftar') S.asal[d] = lama;
  if (PERLU.includes(d) && !S.masuk) S.lanjut = { r }; else if (![...AUTH, 'terdaftar'].includes(d)) S.lanjut = null;
  if (kabar.layar !== r) $('#kabar').innerHTML = '';
  Gerak.alihkan(() => gambar(true), true); });
setInterval(() => { const m = $('#mundur'); if (!m) return; m.textContent = jam(); if (S.sampai && Date.now() >= S.sampai) { S.sampai = 0; gambar(); } }, 1000);
setInterval(() => cekBayar(false), 4000);

/* ================= Mulai ================= */
const layarMuat = (judul, isi = '') => `<div class="muat"><img src="img/emblem.png" alt="" width="275" height="294">${judul ? `<h1>${judul}</h1>` : ''}<p>${isi || 'Menyiapkan dapur…'}</p>${judul ? '<button class="tb gelap" data-a="muatUlang">Coba lagi</button>' : ''}</div>`;
const siapkanKatalog = () => {
  const cadangan = MENU.filter((m) => !MINGGU_ASAL.some(([, id]) => id === m.id));
  MINGGU = MINGGU_ASAL.map(([h, id, w], k) => [h, menu(id) ? id : (cadangan.shift() || MENU[k % MENU.length]).id, w]);
  if (!PAKET[S.pesan.paket]) S.pesan.paket = PAKET.fit ? 'fit' : Object.keys(PAKET)[0];
  rapikan(S.pesan);
  if (!tempat(S.gerai)) S.gerai = (GERAI.find((g) => g.jenis === 'gerai') || GERAI[0] || { id: '' }).id;
  if (!AHLI.some((a) => a.id === S.konsul.ahli)) S.konsul.ahli = AHLI[0] ? AHLI[0].id : '';
};
/* tautan dari email Supabase membawa #access_token=...&type=recovery|signup, atau #error=... */
const awal = new URLSearchParams(location.hash.slice(1));
DB.pantauAkun((ev) => {
  if (ev === 'PASSWORD_RECOVERY') { S.pulih = true; if (S.siap) setTimeout(() => ke('sandi-baru'), 0); }
  if (ev === 'SIGNED_OUT' && S.masuk && !S.keluarSendiri) setTimeout(() => { hapusAkun(); nanti('Kamu sudah keluar dari akun.'); if (S.siap) ke('beranda'); }, 0);
});
const mulai = async () => {
  if (!$('#app .muat')) $('#app').innerHTML = layarMuat();
  try { await DB.muatKatalog(); } catch (e) { $('#app').innerHTML = layarMuat('Belum bisa memuat', esc(bahasakan(e))); return; }
  siapkanKatalog();
  let tujuan = null;
  if (awal.get('error') || awal.get('error_description')) { nanti(/expired|invalid/i.test(awal.get('error_description') || '') ? 'Tautan di email sudah kedaluwarsa atau sudah dipakai. Minta tautan baru, ya.' : 'Tautan di email tidak bisa dipakai.'); tujuan = 'masuk'; }
  const s = await DB.sesi().catch(() => null);
  if (s) { try { await pasangSesi(s.user); } catch (e) { S.masuk = false; nanti(bahasakan(e)); } }
  if (awal.get('access_token')) { const t = awal.get('type');
    if (t === 'recovery') { S.pulih = true; tujuan = 'sandi-baru'; } else { tujuan = 'beranda'; nanti(t === 'email_change' ? 'Email barumu sudah aktif.' : 'Emailmu sudah dikonfirmasi. Selamat datang!'); } }
  if (tujuan) history.replaceState(null, '', location.pathname + location.search + '#' + tujuan);
  S.siap = true; cekDemo(); gambar(true);
};
mulai();
}
