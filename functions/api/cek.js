/* POST /api/cek: tanyakan status bayar ke Midtrans sandbox, lalu catat kalau sudah lunas */
import { aman, cek } from '../../lib/bayar.js';
export const onRequestPost = aman(cek);
