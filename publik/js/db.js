/* Sambungan ke Supabase: memuat katalog dan data akun, lalu semua aksi yang menyimpan ke database.
   Kunci di bawah adalah kunci publik (publishable): memang boleh ada di browser. Siapa boleh membaca
   dan mengubah apa diatur oleh Row Level Security di database. */
const SB_URL = 'https://ojskiafazxkmimtfepdq.supabase.co';
const SB_KEY = 'sb_publishable__KDK5KPwGQvKcyhLD6QTpg_nl0b96mc';

/* "Ingat saya": sesi disimpan di localStorage. Kalau tidak dicentang, di sessionStorage (hilang saat browser ditutup). */
const tempatSesi = {
  getItem: (k) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k, v) => {
    if (localStorage.getItem('db-ingat') === '0') { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
    else { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
  },
  removeItem: (k) => { sessionStorage.removeItem(k); localStorage.removeItem(k); },
};
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { storage: tempatSesi, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

/* ================= Waktu (semua dalam WIB) ================= */
const ZONA = 'Asia/Jakarta';
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI_P = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HARI_L = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const tglWib = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(d);   // 'YYYY-MM-DD'
const keTgl = (iso) => new Date(iso + 'T00:00:00Z');
const tambahHari = (iso, n) => { const d = keTgl(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const hariKe = (iso) => keTgl(iso).getUTCDay();                       // 0 = Minggu
const seninDari = (iso) => tambahHari(iso, -((hariKe(iso) + 6) % 7));
const batasUbah = (iso) => new Date(tambahHari(iso, -1) + 'T18:00:00+07:00');   // 18.00 WIB sehari sebelumnya
const masihBisa = (iso) => Date.now() < batasUbah(iso).getTime();
const tglPendek = (iso) => { const d = keTgl(iso); return `${d.getUTCDate()} ${BLN[d.getUTCMonth()]}`; };            // 16 Des
const tglHari = (iso, panjang) => `${(panjang ? HARI_L : HARI_P)[hariKe(iso)]}, ${tglPendek(iso)}`;                // Rab, 16 Des
const tglTahun = (ts) => { const iso = tglWib(new Date(ts)); return `${tglPendek(iso)} ${iso.slice(0, 4)}`; };       // 16 Des 2026
const jamWib = (ts) => new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts)).replace(':', '.');
const tglJam = (ts) => `${tglTahun(ts)}, ${jamWib(ts)}`;
const rentang = (sen) => { const z = tambahHari(sen, 5), a = keTgl(sen), b = keTgl(z); return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${tglPendek(z)}` : `${tglPendek(sen)}–${tglPendek(z)}`; };
/* teks batas ubah untuk tanggal iso: "hari ini pukul 18.00" atau "Minggu pukul 18.00" */
const teksBatas = (iso) => { const s = tambahHari(iso, -1); return s === tglWib() ? 'hari ini pukul 18.00' : `${HARI_L[hariKe(s)]} pukul 18.00`; };
/* hari antar terdekat, Senin sampai Sabtu, yang masih bisa dipesan (sebelum 18.00 sehari sebelumnya) */
const hariKirim = (n = 6) => { const out = []; for (let k = 1; out.length < n && k < 21; k++) { const iso = tambahHari(tglWib(), k), h = hariKe(iso); if (h >= 1 && h <= 6 && masihBisa(iso)) out.push({ iso, h: HARI_P[h], t: keTgl(iso).getUTCDate(), label: tglHari(iso), merah: MERAH.get(iso) || '' }); } return out; };
/* Senin terdekat yang masih bisa jadi awal langganan (dipesan paling lambat Minggu 18.00) */
const seninMulai = () => { let s = tambahHari(tglWib(), 1); while (hariKe(s) !== 1) s = tambahHari(s, 1); return masihBisa(s) ? s : tambahHari(s, 7); };
const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');

/* ================= Pesan galat dalam bahasa sehari-hari ================= */
const GALAT = [
  [/Invalid login credentials/i, 'Email atau kata sandi salah.'],
  [/Email not confirmed/i, 'Emailmu belum dikonfirmasi. Buka tautan di email dari DailyBite dulu.'],
  [/already registered|already been registered|already exists/i, 'Email ini sudah terdaftar. Silakan masuk.'],
  [/Password should be at least|weak.?password/i, 'Kata sandi terlalu lemah. Pakai minimal 8 karakter.'],
  [/same.?password|different from the old/i, 'Kata sandi baru harus beda dengan yang lama.'],
  [/rate.?limit|too many|security purposes/i, 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.'],
  [/Unable to validate email|invalid format|email address .* is invalid/i, 'Format emailnya belum benar.'],
  [/Failed to fetch|NetworkError|Load failed|fetch failed/i, 'Tidak tersambung ke server. Periksa internetmu, lalu coba lagi.'],
  [/JWT expired|Auth session missing|not authenticated/i, 'Sesimu sudah habis. Masuk lagi, ya.'],
  [/permission denied|row-level security/i, 'Kamu tidak punya akses untuk itu.'],
];
const bahasakan = (e) => { const t = (e && (e.message || e.error_description || e.msg)) || String(e); const c = GALAT.find(([r]) => r.test(t)); return c ? c[1] : t; };
const hasil = ({ data, error }) => { if (error) throw new Error(bahasakan(error)); return data; };
const tunggu = (q) => Promise.resolve(q).then(hasil);

/* ================= Katalog ================= */
const jamTeks = (t) => t.slice(0, 5).replace(':', '.');
const muatKatalog = async () => {
  // tanggal merah dimuat terpisah: kalau tabelnya belum ada, web tetap jalan tanpa tanggal merah
  const merah = sb.from('tanggal_merah').select('tanggal,nama').gte('tanggal', tambahHari(tglWib(), -14)).order('tanggal').then((r) => (r.error ? [] : r.data || []), () => []);
  const [m, h, p, o, t, s, a, j] = await Promise.all([
    sb.from('menu').select('*').eq('dijual', true).order('urutan'),
    sb.from('harga').select('kunci,nilai'),
    sb.from('paket').select('*').order('urutan'),
    sb.from('paket_opsi').select('*').order('porsi'),
    sb.from('titik').select('*').eq('buka', true).order('urutan'),
    sb.from('stok_gerai').select('titik_id,menu_id,sisa').eq('tanggal', tglWib()).gt('sisa', 0),
    sb.from('ahli_gizi').select('*').eq('aktif', true).order('id'),
    sb.from('jadwal_ahli').select('ahli_id,hari,jam').order('jam'),
  ].map(tunggu));
  MENU.splice(0, MENU.length, ...m.map((x) => ({ id: x.id, nama: x.nama, pendek: x.pendek, bahan: x.bahan, kkal: x.kkal, p: x.protein, k: x.karbo, l: x.lemak,
    kat: x.kategori, tujuan: x.tujuan, alergen: x.alergen, nabati: x.nabati, warna: x.warna, lepas: x.lepas || 'daun', isi: x.isi, cerita: x.cerita || '', libur: !!x.libur })));
  MERAH.clear(); (await merah).forEach((x) => MERAH.set(x.tanggal, x.nama));
  Object.keys(HARGA).forEach((k) => delete HARGA[k]); h.forEach((x) => (HARGA[x.kunci] = x.nilai));
  Object.keys(PAKET).forEach((k) => delete PAKET[k]);
  p.forEach((x) => { const opsi = o.filter((z) => z.paket_id === x.id).map((z) => ({ id: z.id, porsi: z.porsi, harga: z.harga, label: z.label, ket: z.ket || '', per: z.per, sehari: z.sehari }));
    if (opsi.length) PAKET[x.id] = { nama: x.nama, untuk: x.untuk || '', ringkas: x.ringkas || '', isi: x.isi, terima: x.terima, kategori_menu: x.kategori_menu, boleh_tambah: x.boleh_tambah, opsi }; });
  const ada = new Set(MENU.map((x) => x.id));
  GERAI.splice(0, GERAI.length, ...t.map((x) => ({ id: x.id, jenis: x.jenis, nama: x.nama, alamat: x.alamat, jam: x.jam, lat: x.lat, lon: x.lon,
    ...(x.jenis === 'gerai' ? { stok: Object.fromEntries(s.filter((z) => z.titik_id === x.id && ada.has(z.menu_id)).map((z) => [z.menu_id, z.sisa])) } : {}) })));
  AHLI.splice(0, AHLI.length, ...a.map((x) => ({ ...x, jam: j.filter((z) => z.ahli_id === x.id).map((z) => ({ hari: z.hari, jam: jamTeks(z.jam) })) })));
  if (!MENU.length || !Object.keys(PAKET).length) throw new Error('Data menu atau paket di database masih kosong.');
};

/* stok gerai hari ini saja, untuk dimuat ulang saat layar gerai dibuka */
const muatStok = async () => {
  const s = await tunggu(sb.from('stok_gerai').select('titik_id,menu_id,sisa').eq('tanggal', tglWib()).gt('sisa', 0)), ada = new Set(MENU.map((x) => x.id));
  GERAI.forEach((g) => { if (g.jenis === 'gerai') g.stok = Object.fromEntries(s.filter((z) => z.titik_id === g.id && ada.has(z.menu_id)).map((z) => [z.menu_id, z.sisa])); });
};

/* ================= Data akun: dari baris database ke bentuk yang dipakai tampilan ================= */
const ST_JADWAL = { siap: 'siap', jeda: 'jeda', dimasak: 'kini', diantar: 'kini', beres: 'beres', batal: 'batal' };
const petaHari = (iso, r, semua) => {
  const pindah = r.tanggal !== r.tanggal_asal, pn = Array.isArray(r.penilaian) ? r.penilaian[0] : r.penilaian;
  const s = pindah && r.status === 'siap' ? 'pindah' : ST_JADWAL[r.status] || 'siap';
  const masuk = semua.filter((x) => x.tanggal === iso && x.tanggal_asal !== iso && x.status === 'siap');
  const lain = semua.filter((x) => x.tanggal_asal === iso && x.id !== r.id), sore = lain.filter((x) => x.tanggal === iso && x.status !== 'batal');
  return { id: r.id, tgl: iso, h: HARI_P[hariKe(iso)], t: keTgl(iso).getUTCDate(), m: r.menu_id, s, antar: r.status === 'diantar', slot: r.slot,
    kunci: (s === 'siap' || s === 'jeda' || s === 'pindah') && !masihBisa(r.tanggal), ke: pindah ? tglHari(r.tanggal, true) : '', tuju: pindah ? r.tanggal : '',
    ekstra: masuk.map((x) => x.menu_id), sore: sore.map((x) => x.menu_id), soreId: lain.map((x) => x.id), slotKedua: sore.length ? sore[0].slot : 'siang',
    ket: r.ket || (s === 'beres' ? 'Sudah diterima' : s === 'kini' ? (r.status === 'diantar' ? 'Kurir sedang mengantar' : 'Sedang dimasak dapur mitra') : ''),
    batas: masihBisa(r.tanggal) ? `Bisa diubah sampai ${teksBatas(r.tanggal)}` : 'Sudah lewat batas ubah, menu dikunci',
    nilai: pn ? pn.bintang : 0, tag: pn ? pn.tag : [], ulasan: pn ? pn.catatan : '' };
};
const petaLangganan = (l, rows) => {
  if (!l) return { langganan: false, berhenti: false, aktif: null, lgId: null, jadwal: [], labelPekan: [], seninPekan: [], pekan: 0, pilih: 0, akhir: '' };
  const minggu = new Map();
  rows.forEach((r) => { const sen = seninDari(r.tanggal_asal); if (!minggu.has(sen)) minggu.set(sen, []); minggu.get(sen).push(r); });
  const jadwal = [], labelPekan = [], seninPekan = [];
  [...minggu.keys()].sort().forEach((sen) => {
    const isi = minggu.get(sen), w = [];
    for (let k = 0; k < 6; k++) { const iso = tambahHari(sen, k), porsi = isi.filter((x) => x.tanggal_asal === iso).sort((a, b) => ['pagi', 'siang', 'sore'].indexOf(a.slot) - ['pagi', 'siang', 'sore'].indexOf(b.slot));
      if (porsi.length) w.push(petaHari(iso, porsi[0], rows)); }
    if (w.length) { jadwal.push(w); labelPekan.push(rentang(sen)); seninPekan.push(sen); }
  });
  const hari = tglWib(); let pekan = seninPekan.findIndex((s) => tambahHari(s, 5) >= hari); if (pekan < 0) pekan = Math.max(0, jadwal.length - 1);
  const w = jadwal[pekan] || []; let pilih = w.findIndex((d) => d.tgl === hari); if (pilih < 0) pilih = w.findIndex((d) => d.tgl > hari); if (pilih < 0) pilih = 0;
  const akhir = rows.filter((r) => r.status !== 'batal').reduce((a, r) => (r.tanggal > a ? r.tanggal : a), '');
  return { langganan: true, berhenti: l.status === 'berhenti', lgId: l.id, jadwal, labelPekan, seninPekan, pekan, pilih, akhir,
    aktif: { paket: l.paket_id, opsi: l.opsi_id, besar: l.besar, extra: l.extra, slot: l.slot, terima: l.terima, titik: l.titik_id || ((GERAI.find((g) => g.jenis === 'kampus') || GERAI[0] || {}).id), alamat: l.alamat || '', patokan: l.patokan || '' } };
};
const STATUS_PESANAN = { menunggu_bayar: 'Menunggu pembayaran', dibayar: 'Diproses', dimasak: 'Dimasak', diantar: 'Diantar', siap_diambil: 'Siap diambil', selesai: 'Selesai', batal: 'Dibatalkan', kedaluwarsa: 'Kedaluwarsa' };
const TINGKAT = { satuan: { dibayar: 1, dimasak: 2, diantar: 3, selesai: 4 }, ambil: { dibayar: 1, dimasak: 2, siap_diambil: 3, selesai: 4 }, paket: { dibayar: 2, dimasak: 2, diantar: 2, selesai: 3 }, konsul: { dibayar: 1, selesai: 3 } };
const petaPesanan = (p) => {
  const k = p.jenis, ahli = p.sesi_konsul && AHLI.find((a) => a.id === p.sesi_konsul.ahli_id), tt = p.titik;
  const waktu = !p.tanggal ? '' : k === 'ambil' ? `${tglHari(p.tanggal, true)}, pukul ${p.jam}` : k === 'konsul' ? `${tglHari(p.tanggal)}, pukul ${p.jam}`
    : `${tglHari(p.tanggal, true)}, ${p.slot ? slotDari(p.slot)[1] : ''}`;
  const baris = (p.pesanan_item || []).sort((a, b) => a.id - b.id).map((x) => [k === 'paket' || k === 'konsul' ? (x.jumlah > 1 ? `${x.nama} × ${x.jumlah}` : x.nama)
    : `${x.jumlah} × ${x.nama}${x.besar ? ', besar' : ''}${x.extra ? ', extra protein' : ''}`, rp(x.subtotal)]);
  let tk = (TINGKAT[k] || {})[p.status] || 0; if (k === 'konsul' && p.sesi_konsul && p.sesi_konsul.status === 'selesai') tk = 3;
  const tahap = { satuan: [['Dibayar'], ['Dimasak', p.tanggal ? `${tglHari(p.tanggal, true)}, ${p.slot === 'pagi' ? 'subuh' : 'pagi'}` : ''], ['Diantar', `Kurir berangkat sekitar ${BERANGKAT[p.slot] || BERANGKAT.siang}`], ['Sampai', p.slot ? `${slotDari(p.slot)[1]}. ${CATAT_4JAM}` : '']],
    ambil: [['Dibayar'], ['Disiapkan', 'Dapur gerai menyiapkan pesananmu'], ['Siap diambil', waktu], ['Diambil', 'Tunjukkan kode ambil di kasir']],
    paket: [['Dibayar'], ['Menu minggu pertama diisi', 'Bisa kamu ganti sampai pukul 18.00 sehari sebelumnya'], ['Pengiriman pertama', waktu]],
    konsul: [['Dibayar'], ['Sesi konsultasi', `${waktu}${p.sesi_konsul ? `, lewat ${p.sesi_konsul.cara.toLowerCase()}` : ''}`], ['Ringkasan sesi', 'Catatan ahli gizi muncul setelah sesi']] }[k] || [['Dibayar']];
  const langkah = p.status === 'menunggu_bayar' ? [['Menunggu pembayaran', `Bayar sebelum ${tglJam(p.bayar_sebelum)}`, 'kini'], ...tahap.slice(1).map(([a, b]) => [a, b || '', ''])]
    : p.status === 'kedaluwarsa' || p.status === 'batal' ? [[STATUS_PESANAN[p.status], p.status === 'kedaluwarsa' ? 'Tidak dibayar sampai batas waktu' : 'Pesanan dibatalkan', '']]
    : tahap.map(([a, b], n) => [a, n === 0 ? (p.dibayar ? tglJam(p.dibayar) : '') : b || '', n + 1 <= tk ? 'ok' : n === tk ? 'kini' : '']);
  return { id: p.id, jenis: k, judul: p.judul, baris, total: p.total, st: p.status, lunas: !!p.dibayar,
    status: p.status === 'dibayar' ? { paket: 'Berjalan', konsul: 'Terjadwal' }[k] || 'Diproses' : STATUS_PESANAN[p.status] || p.status,
    tgl: tglTahun(p.dibayar || p.dibuat), terima: k === 'konsul' ? 'daring' : p.terima,
    alamat: k === 'konsul' ? `${ahli ? ahli.nama : 'Ahli gizi'}, lewat ${p.sesi_konsul ? p.sesi_konsul.cara.toLowerCase() : 'chat'}` : p.terima === 'antar' ? p.alamat || '' : tt ? `${tt.nama}, ${tt.alamat}` : '',
    bayar: p.cara_bayar || 'Belum dibayar', mulai: waktu, jam: p.jam || '', kode: p.kode_ambil || '', bayarSebelum: p.bayar_sebelum, langkah };
};
const petaSesi = (s) => s && { id: s.id, ahli: s.ahli_id, mulai: s.mulai, tgl: tglWib(new Date(s.mulai)), jam: jamWib(s.mulai), cara: s.cara, topik: s.topik, status: s.status,
  catatan: s.catatan_ahli || [], saran: (s.saran_menu || []).filter((id) => MENU.some((m) => m.id === id)), nilai: s.nilai || 0, ulasan: s.ulasan || '' };
const petaChat = (c, uid) => ({ id: c.id, d: c.dari === uid ? 'aku' : 'ahli', j: jamWib(c.dibuat), t: c.isi, m: c.menu_id && MENU.some((x) => x.id === c.menu_id) ? c.menu_id : null });

const muatAkun = async (user) => {
  const uid = user.id;
  const [prof, alm, lg, ps, ss] = await Promise.all([
    sb.from('profil').select('*').eq('id', uid).maybeSingle(),
    sb.from('alamat').select('*').eq('user_id', uid).order('dibuat'),
    sb.from('langganan').select('*').eq('user_id', uid).in('status', ['aktif', 'berhenti']).order('dibuat', { ascending: false }).limit(1),
    sb.from('pesanan').select('*, pesanan_item(*), titik(nama,alamat), sesi_konsul(ahli_id,cara,status)').eq('user_id', uid).order('dibuat', { ascending: false }).limit(50),
    sb.from('sesi_konsul').select('*').eq('user_id', uid).in('status', ['terjadwal', 'selesai']).order('mulai', { ascending: false }).limit(1),
  ].map(tunggu));
  const l = lg[0], sesi = ss[0];
  const [jd, chat] = await Promise.all([
    l ? tunggu(sb.from('jadwal').select('*, penilaian(*)').eq('langganan_id', l.id).gte('tanggal_asal', seninDari(tglWib())).order('tanggal_asal')) : [],
    sesi ? tunggu(sb.from('pesan_chat').select('*').eq('sesi_id', sesi.id).order('dibuat')) : [],
  ]);
  const pr = prof || { nama: user.user_metadata?.nama || '', wa: user.user_metadata?.wa || '', gizi: null, alergi: [], alergi_lain: '', catatan_alergi: '', notif: { batas: true, kurir: true, menu: false } };
  const ut = alm.find((a) => a.utama) || alm[0];
  return {
    uid, diri: { nama: pr.nama, email: user.email, wa: pr.wa, alamat: ut ? ut.isi : '' },
    alamat: alm.map((a) => ({ id: a.id, label: a.label, isi: a.isi, patokan: a.patokan })), utama: ut ? ut.id : '', kirimKe: ut ? ut.id : 'lain',
    ...(pr.gizi ? { gizi: pr.gizi, adaGizi: true } : { adaGizi: false }),
    alergi: new Set(pr.alergi), alergiLain: pr.alergi_lain, catatanAlergi: pr.catatan_alergi, notif: { batas: true, kurir: true, menu: false, ...pr.notif },
    ...petaLangganan(l, jd), pesanan: ps.map(petaPesanan), sesi: petaSesi(sesi), chat: chat.map((c) => petaChat(c, uid)),
  };
};

/* ================= Aksi ================= */
const DB = {
  muatKatalog, muatAkun, muatStok,
  sesi: async () => (await sb.auth.getSession()).data.session,
  pantauAkun: (fn) => sb.auth.onAuthStateChange(fn),
  /* akun */
  /* kalau konfirmasi email dimatikan di Supabase, pendaftar langsung masuk (sesi diingat di browser ini) */
  daftar: async ({ nama, email, wa, sandi }) => {
    localStorage.setItem('db-ingat', '1');
    const d = hasil(await sb.auth.signUp({ email, password: sandi, options: { data: { nama, wa }, emailRedirectTo: location.origin + location.pathname } }));
    if (d.user && Array.isArray(d.user.identities) && !d.user.identities.length) throw new Error('Email ini sudah terdaftar. Silakan masuk.');
    return { perluKonfirmasi: !d.session, user: d.session ? d.user : null };
  },
  masuk: async (email, sandi, ingat) => { localStorage.setItem('db-ingat', ingat ? '1' : '0'); return hasil(await sb.auth.signInWithPassword({ email, password: sandi })).user; },
  keluar: async () => { await sb.auth.signOut(); },
  lupa: async (email) => hasil(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })),
  sandiBaru: async (sandi) => hasil(await sb.auth.updateUser({ password: sandi })),
  gantiSandi: async (email, lama, baru) => {
    const c = await sb.auth.signInWithPassword({ email, password: lama });
    if (c.error) throw new Error(/Invalid login/i.test(c.error.message) ? 'Kata sandi yang sekarang salah.' : bahasakan(c.error));
    return hasil(await sb.auth.updateUser({ password: baru }));
  },
  gantiEmail: async (email) => hasil(await sb.auth.updateUser({ email }, { emailRedirectTo: location.origin + location.pathname })),
  /* profil dan alamat */
  simpanProfil: async (uid, ubahan) => tunggu(sb.from('profil').update(ubahan).eq('id', uid)),
  tambahAlamat: async (a) => tunggu(sb.from('alamat').insert(a).select().single()),
  ubahAlamat: async (id, a) => tunggu(sb.from('alamat').update(a).eq('id', id)),
  hapusAlamat: async (id) => tunggu(sb.from('alamat').delete().eq('id', id)),
  jadikanUtama: async (id) => tunggu(sb.rpc('jadikan_alamat_utama', { p_id: id })),
  /* pesanan dan pembayaran */
  buatPesanan: async (p) => tunggu(sb.rpc('buat_pesanan', { p })),
  statusPesanan: async (id) => (await tunggu(sb.from('pesanan').select('status').eq('id', id).maybeSingle()) || {}).status,
  /* minta tagihan ke server pembayaran (Cloudflare Function yang memanggil Midtrans) */
  mintaBayar: async (pesanan, metode, kanal) => {
    const s = await DB.sesi(); let r;
    try { r = await fetch('/api/bayar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s ? s.access_token : ''}` }, body: JSON.stringify({ pesanan, metode, kanal }) }); }
    catch { throw Object.assign(new Error('Pembayaran online belum tersambung.'), { belum: true }); }
    const d = await r.json().catch(() => null);
    if (r.status === 404 && d && d.galat) throw new Error(d.galat);
    if (r.status === 404 || r.status === 405 || !d || d.belum) throw Object.assign(new Error('Pembayaran online belum tersambung.'), { belum: true });
    if (!r.ok) throw new Error(d.galat || 'Tagihan belum bisa dibuat. Coba lagi sebentar.');
    return d;
  },
  /* minta server menanyakan status bayar ke Midtrans (dan mencatatnya kalau sudah lunas); galat diabaikan */
  cekBayar: async (pesanan) => {
    try {
      const s = await DB.sesi(); if (!s) return null;
      const r = await fetch('/api/cek', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.access_token}` }, body: JSON.stringify({ pesanan }) });
      const d = r.ok ? await r.json().catch(() => null) : null;
      return d && d.status || null;
    } catch { return null; }
  },
  /* mode demo: tombol "Bayar (demo)" menandai pesanan lunas tanpa uang (aktif kalau DEMO_BAYAR = "1" di Cloudflare) */
  demoAktif: async () => { try { const r = await fetch('/api/demo', { cache: 'no-store' }); const d = r.ok ? await r.json().catch(() => null) : null; return !!(d && d.aktif === true); } catch { return false; } },
  bayarDemo: async (pesanan) => {
    const s = await DB.sesi(); let r;
    try { r = await fetch('/api/demo', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s ? s.access_token : ''}` }, body: JSON.stringify({ pesanan }) }); }
    catch { throw new Error('Tidak tersambung ke server. Periksa internetmu, lalu coba lagi.'); }
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error((d && d.galat) || 'Bayar demo belum bisa. Coba lagi sebentar.');
    return d;
  },
  /* langganan */
  gantiMenu: async (id, menu) => tunggu(sb.rpc('ganti_menu_jadwal', { p_id: id, p_menu: menu })),
  jeda: async (id, jeda) => tunggu(sb.rpc('jeda_jadwal', { p_id: id, p_jeda: jeda })),
  pindah: async (id, tanggal) => tunggu(sb.rpc('pindah_jadwal', { p_id: id, p_tanggal: tanggal })),
  aturLangganan: async (p) => tunggu(sb.rpc('atur_langganan', { p })),
  henti: async (alasan) => tunggu(sb.rpc('hentikan_langganan', { p_alasan: alasan })),
  lanjut: async () => tunggu(sb.rpc('lanjutkan_langganan')),
  nilai: async (uid, jadwal, bintang, tag, catatan) => tunggu(sb.from('penilaian').upsert({ jadwal_id: jadwal, user_id: uid, bintang, tag, catatan }, { onConflict: 'jadwal_id' })),
  /* konsultasi */
  /* rata-rata bintang dan ulasan sesi yang sudah selesai, per ahli gizi. Kosong kalau migrasi revisi belum dijalankan */
  ulasanAhli: async () => { try { const r = await sb.rpc('ulasan_ahli'); return r.error ? [] : (r.data || []).map((x) => ({ id: x.ahli_id, bintang: Number(x.bintang) || 0, jumlah: x.jumlah || 0, ulasan: x.ulasan || [] })); } catch { return []; } },
  slotTerisi: async (ahli, dari, sampai) => (await tunggu(sb.rpc('slot_terisi', { p_ahli: ahli, p_dari: dari, p_sampai: sampai }))).map((x) => `${tglWib(new Date(x.mulai))}|${jamWib(x.mulai)}`),
  kirimChat: async (sesi, isi) => tunggu(sb.from('pesan_chat').insert({ sesi_id: sesi, isi }).select().single()),
  muatChat: async (sesi, uid) => (await tunggu(sb.from('pesan_chat').select('*').eq('sesi_id', sesi).order('dibuat'))).map((c) => petaChat(c, uid)),
  dengarChat: (sesi, fn) => sb.channel('chat-' + sesi).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pesan_chat', filter: `sesi_id=eq.${sesi}` }, (e) => fn(e.new)).subscribe(),
  berhentiDengar: (kanal) => kanal && sb.removeChannel(kanal),
  akhiriSesi: async (id) => tunggu(sb.rpc('akhiri_sesi', { p_id: id })),
  nilaiSesi: async (id, bintang, ulasan) => tunggu(sb.rpc('nilai_sesi', { p_id: id, p_bintang: bintang, p_ulasan: ulasan })),
};
