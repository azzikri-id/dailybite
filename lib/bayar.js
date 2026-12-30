/* Dipakai bersama oleh /api/bayar, /api/cek, dan /api/midtrans (Cloudflare Pages Functions).

   Selalu memakai Midtrans SANDBOX: pembayaran simulasi, tidak ada uang sungguhan. Alamatnya dikunci di
   bawah, jadi kunci produksi pun tidak bisa menarik uang dari sini.

   Pengaturan di Cloudflare (Settings > Variables and Secrets):
     SUPABASE_URL         alamat project Supabase (sudah ada di wrangler.toml)
     SUPABASE_SECRET_KEY  secret key / service_role key Supabase   -> simpan sebagai Secret
     MIDTRANS_SERVER_KEY  Server Key SANDBOX dari dashboard Midtrans -> simpan sebagai Secret */

export const MIDTRANS = 'https://api.sandbox.midtrans.com';
export const SIMULATOR = 'https://simulator.sandbox.midtrans.com';

export const jawab = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const tolak = (galat, status = 400, lain = {}) => jawab({ galat, ...lain }, status);
export const siap = (env) => !!(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY && env.MIDTRANS_SERVER_KEY);
const enc = encodeURIComponent;
/* pembungkus route: galat tak terduga jadi jawaban 500 yang rapi, detailnya hanya di log Cloudflare */
export const aman = (kerja) => async ({ request, env }) => {
  try { return await kerja(env, request); }
  catch (e) { console.error(e); return tolak('Ada gangguan di server pembayaran. Coba lagi sebentar.', 500); }
};

/* ---------- Supabase dengan kunci rahasia (melewati RLS). Hanya di server. ---------- */
const kunciSb = (env) => ({ apikey: env.SUPABASE_SECRET_KEY, ...(env.SUPABASE_SECRET_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}` }) });
export const sb = async (env, jalur, { method = 'GET', body, prefer } = {}) => {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${jalur}`, { method, headers: { ...kunciSb(env), 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { d = t; }
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(d && d.message) || t}`);
  return d;
};
/* pemilik token dari browser (Authorization: Bearer <access token Supabase>) */
export const pengguna = async (env, req) => {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!t) return null;
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${t}` } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u && u.id ? u : null;
};

/* ---------- Midtrans ---------- */
const mt = async (env, jalur, body) => {
  const r = await fetch(MIDTRANS + jalur, { method: body ? 'POST' : 'GET', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(env.MIDTRANS_SERVER_KEY + ':') }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  return { http: r.status, ...d };
};
/* waktu Midtrans selalu WIB: "2026-12-25 14:05:00" */
const keWib = (d) => { const s = new Date(d.getTime() + 7 * 36e5).toISOString(); return `${s.slice(0, 10)} ${s.slice(11, 19)} +0700`; };
const dariWib = (t) => { const d = new Date(String(t).trim().replace(' ', 'T').slice(0, 19) + '+07:00'); return isNaN(d) ? null : d.toISOString(); };

const BANK = { bca: 'BCA', bni: 'BNI', bri: 'BRI', mandiri: 'Mandiri' };
const DOMPET = { gopay: 'GoPay', shopeepay: 'ShopeePay' };
/* metode dari browser: qris | gopay | shopeepay | va (+ kanal bank) -> baris tabel pembayaran */
const bentuk = (metode, kanal) => (metode === 'qris' ? { metode: 'qris', kanal: null } : DOMPET[metode] ? { metode: 'ewallet', kanal: metode } : metode === 'va' && BANK[kanal] ? { metode: 'va', kanal } : null);
/* teks cara bayar untuk invoice */
export const caraBayar = (row) => (row.metode === 'qris' ? 'QRIS' : row.metode === 'ewallet' ? DOMPET[row.kanal] || 'E-wallet' : row.kanal === 'mandiri' ? 'Mandiri Bill Payment' : `${BANK[row.kanal] || ''} Virtual Account`.trim());
/* halaman simulator Midtrans untuk membayar tagihan sandbox */
const simulatorUntuk = (row) => (row.metode === 'qris' || row.kanal === 'gopay' ? `${SIMULATOR}/v2/qris/index` : row.kanal === 'shopeepay' ? `${SIMULATOR}/v2/deeplink/index`
  : row.kanal === 'bca' ? `${SIMULATOR}/bca/va/index` : row.kanal === 'bni' ? `${SIMULATOR}/bni/va/index` : row.kanal === 'mandiri' ? `${SIMULATOR}/openapi/va/index?bank=mandiri` : `${SIMULATOR}/openapi/va/index`);

const isiCharge = (row, total, menit, kembali) => {
  const dasar = { transaction_details: { order_id: row.id, gross_amount: total }, custom_expiry: { order_time: keWib(new Date()), expiry_duration: menit, unit: 'minute' } };
  if (row.metode === 'qris') return { ...dasar, payment_type: 'qris', qris: { acquirer: 'gopay' } };
  if (row.kanal === 'gopay') return { ...dasar, payment_type: 'gopay', gopay: { enable_callback: true, callback_url: kembali } };
  if (row.kanal === 'shopeepay') return { ...dasar, payment_type: 'shopeepay', shopeepay: { callback_url: kembali } };
  if (row.kanal === 'mandiri') return { ...dasar, payment_type: 'echannel', echannel: { bill_info1: 'Pembayaran', bill_info2: `DailyBite ${row.pesanan_id}`.slice(0, 30) } };
  return { ...dasar, payment_type: 'bank_transfer', bank_transfer: { bank: row.kanal } };
};
const tautanAksi = (d, nama) => ((d.actions || []).find((a) => a.name === nama) || {}).url || null;
/* yang dikirim ke browser */
const keBrowser = (row) => { const d = row.respon || {};
  return { order_id: row.id, qr_url: row.qr_url, tautan: row.tautan, nomor_va: row.nomor_va, kode_perusahaan: d.biller_code || null, kedaluwarsa: row.kedaluwarsa, simulator: simulatorUntuk(row), simulasi: true }; };

const ambilPesanan = async (env, id, uid) => {
  const [p] = await sb(env, `pesanan?id=eq.${enc(id)}&select=id,user_id,total,status,bayar_sebelum`);
  return p && p.user_id === uid ? p : null;
};

/* ---------- POST /api/bayar  { pesanan, metode, kanal } ---------- */
export const bayar = async (env, req) => {
  if (!siap(env)) return tolak('Pembayaran simulasi belum disetel di server.', 503, { belum: true });
  const u = await pengguna(env, req); if (!u) return tolak('Sesimu sudah habis. Masuk lagi, ya.', 401);
  const isi = await req.json().catch(() => null), b = isi && bentuk(isi.metode, isi.kanal);
  if (!isi || typeof isi.pesanan !== 'string' || !b) return tolak('Cara bayar tidak dikenali.');
  const p = await ambilPesanan(env, isi.pesanan, u.id);
  if (!p) return tolak('Pesanan tidak ditemukan.', 404);
  if (p.status !== 'menunggu_bayar') return tolak('Pesanan ini sudah tidak menunggu pembayaran.', 409);
  const sisa = new Date(p.bayar_sebelum).getTime() - Date.now();
  if (sisa < 60e3) return tolak('Batas bayar pesanan ini sudah lewat.', 409);
  if (!(p.total > 0)) return tolak('Total pesanan tidak valid.', 409);

  /* tagihan yang masih berlaku untuk cara bayar yang sama dipakai lagi, tidak dibuat dua kali */
  const lama = await sb(env, `pembayaran?pesanan_id=eq.${enc(p.id)}&select=*&order=dibuat.asc`);
  const pakai = lama.find((x) => x.status === 'menunggu' && x.metode === b.metode && (x.kanal || null) === b.kanal && x.jumlah === p.total && x.kedaluwarsa && new Date(x.kedaluwarsa).getTime() > Date.now() + 60e3);
  if (pakai) return jawab(keBrowser(pakai));

  /* order_id harus unik selamanya di Midtrans: urutan + akhiran acak, supaya percobaan yang gagal tercatat tidak membuat buntu */
  const row = { id: `${p.id}-${lama.length + 1}-${Math.random().toString(36).slice(2, 6)}`, pesanan_id: p.id, ...b, jumlah: p.total };
  const menit = Math.max(1, Math.min(Math.floor(sisa / 60e3), b.metode === 'va' ? 24 * 60 : 30));   // kode QR dan e-wallet berlaku paling lama 30 menit
  const asal = new URL(req.url).origin, kembali = `${asal}/#${b.metode === 'ewallet' ? 'ewallet' : 'qris'}/${p.id}`;
  const d = await mt(env, '/v2/charge', isiCharge(row, p.total, menit, kembali));
  if (d.http === 401 || String(d.status_code) === '401') return tolak('Server Key Midtrans sandbox belum benar.', 502);
  if (String(d.status_code) !== '201') return tolak(`Midtrans belum bisa membuat tagihan: ${d.status_message || 'coba lagi sebentar'}.`, 502);

  Object.assign(row, {
    nomor_va: (d.va_numbers && d.va_numbers[0] && d.va_numbers[0].va_number) || d.bill_key || d.permata_va_number || null,
    qr_url: tautanAksi(d, 'generate-qr-code'), tautan: tautanAksi(d, 'deeplink-redirect'),
    kedaluwarsa: (d.expiry_time && dariWib(d.expiry_time)) || new Date(Date.now() + menit * 60e3).toISOString(), respon: d,
  });
  await sb(env, 'pembayaran', { method: 'POST', body: row, prefer: 'return=minimal' });
  return jawab(keBrowser(row));
};

/* ---------- periksa satu percobaan bayar ke Midtrans, lalu catat hasilnya ---------- */
export const periksa = async (env, row) => {
  const s = await mt(env, `/v2/${enc(row.id)}/status`);
  if (String(s.status_code) === '404') return row.status;   // belum pernah sampai ke Midtrans
  const ts = s.transaction_status, lunas = ts === 'settlement' || (ts === 'capture' && (!s.fraud_status || s.fraud_status === 'accept'));
  if (lunas && Math.round(Number(s.gross_amount)) !== row.jumlah) throw new Error(`Jumlah bayar ${s.gross_amount} tidak sama dengan tagihan ${row.jumlah} (${row.id})`);
  const baru = lunas ? 'lunas' : ts === 'expire' ? 'kedaluwarsa' : ts === 'cancel' ? 'batal' : ts === 'deny' || ts === 'failure' ? 'gagal' : 'menunggu';
  if (baru !== row.status) await sb(env, `pembayaran?id=eq.${enc(row.id)}`, { method: 'PATCH', body: { status: baru, diubah: new Date().toISOString(), respon: s }, prefer: 'return=minimal' });
  if (lunas) await sb(env, 'rpc/tandai_dibayar', { method: 'POST', body: { p_pesanan: row.pesanan_id, p_cara: caraBayar(row) } });   // aman dipanggil dua kali
  return baru;
};

/* ---------- POST /api/cek  { pesanan }: dipanggil browser selama layar bayar terbuka ---------- */
export const cek = async (env, req) => {
  if (!siap(env)) return tolak('Pembayaran simulasi belum disetel di server.', 503, { belum: true });
  const u = await pengguna(env, req); if (!u) return tolak('Sesimu sudah habis. Masuk lagi, ya.', 401);
  const isi = await req.json().catch(() => null);
  if (!isi || typeof isi.pesanan !== 'string') return tolak('Pesanan tidak dikenali.');
  const p = await ambilPesanan(env, isi.pesanan, u.id);
  if (!p) return tolak('Pesanan tidak ditemukan.', 404);
  if (p.status === 'menunggu_bayar') {
    const rows = await sb(env, `pembayaran?pesanan_id=eq.${enc(p.id)}&status=eq.menunggu&select=*&order=dibuat.desc&limit=5`);
    for (const row of rows) if ((await periksa(env, row)) === 'lunas') break;
  }
  const [q] = await sb(env, `pesanan?id=eq.${enc(p.id)}&select=status`);
  return jawab({ status: q ? q.status : p.status });
};

/* ---------- POST /api/midtrans: notifikasi dari Midtrans ----------
   Isi notifikasi tidak dipercaya begitu saja: statusnya selalu ditanyakan ulang ke Midtrans dengan Server Key,
   jadi notifikasi palsu tidak bisa menandai pesanan lunas. */
export const notifikasi = async (env, req) => {
  if (!siap(env)) return tolak('Belum disetel.', 503);
  const n = await req.json().catch(() => null);
  if (!n || typeof n.order_id !== 'string') return tolak('order_id kosong.');
  const [row] = await sb(env, `pembayaran?id=eq.${enc(n.order_id)}&select=*`);
  if (!row) return jawab({ ok: true, diabaikan: true });   // misalnya notifikasi uji dari dashboard Midtrans
  return jawab({ ok: true, status: await periksa(env, row) });
};

/* ---------- Bayar demo: tandai lunas tanpa uang, untuk mencoba web sebelum Midtrans disetel ----------
   Hanya aktif kalau DEMO_BAYAR = "1" (di wrangler.toml). Siapa pun yang punya akun bisa "membayar" pesanannya
   sendiri tanpa uang, jadi matikan (ganti jadi "0", lalu deploy ulang) sebelum web dipakai sungguhan. */
const demoNyala = (env) => env.DEMO_BAYAR === '1' && !!(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY);
export const infoDemo = async (env) => jawab({ aktif: demoNyala(env) });
export const bayarDemo = async (env, req) => {
  if (!demoNyala(env)) return tolak('Bayar demo tidak aktif.', 403);
  const u = await pengguna(env, req); if (!u) return tolak('Sesimu sudah habis. Masuk lagi, ya.', 401);
  const isi = await req.json().catch(() => null);
  if (!isi || typeof isi.pesanan !== 'string') return tolak('Pesanan tidak dikenali.');
  const p = await ambilPesanan(env, isi.pesanan, u.id);
  if (!p) return tolak('Pesanan tidak ditemukan.', 404);
  if (p.status !== 'menunggu_bayar') return tolak('Pesanan ini sudah tidak menunggu pembayaran.', 409);
  if (new Date(p.bayar_sebelum).getTime() <= Date.now()) return tolak('Batas bayar pesanan ini sudah lewat.', 409);
  await sb(env, 'rpc/tandai_dibayar', { method: 'POST', body: { p_pesanan: p.id, p_cara: 'Pembayaran demo' } });
  return jawab({ status: 'dibayar' });
};
