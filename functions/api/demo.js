/* GET /api/demo: apakah tombol bayar demo aktif.  POST /api/demo { pesanan }: tandai lunas tanpa uang (hanya kalau DEMO_BAYAR = "1") */
import { aman, infoDemo, bayarDemo } from '../../lib/bayar.js';
export const onRequestGet = aman(infoDemo);
export const onRequestPost = aman(bayarDemo);
