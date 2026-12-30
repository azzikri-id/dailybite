/* POST /api/midtrans: alamat notifikasi pembayaran (Payment Notification URL) di dashboard Midtrans sandbox */
import { aman, notifikasi } from '../../lib/bayar.js';
export const onRequestPost = aman(notifikasi);
