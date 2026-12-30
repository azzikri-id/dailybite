/* POST /api/bayar: buat tagihan simulasi (Midtrans sandbox) untuk pesanan milik pengguna */
import { aman, bayar } from '../../lib/bayar.js';
export const onRequestPost = aman(bayar);
