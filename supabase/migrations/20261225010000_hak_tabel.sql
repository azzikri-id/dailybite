-- =====================================================================
-- DailyBite: hak akses tabel untuk API Supabase
--
-- Jalankan setelah 20261225000000_dasar.sql (dan boleh sebelum atau
-- sesudah seed.sql). Supabase versi baru tidak lagi memberi akses tabel
-- secara otomatis ke browser, jadi aksesnya diberikan di sini.
-- Baris mana yang boleh dilihat atau diubah tetap diatur oleh Row Level
-- Security di file dasar: pelanggan hanya barisnya sendiri, admin semua.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Tamu (belum masuk): hanya katalog.
grant select on public.menu, public.harga, public.paket, public.paket_opsi, public.titik,
  public.stok_gerai, public.ahli_gizi, public.jadwal_ahli
  to anon;

-- Akun yang sudah masuk: semua tabel, tetapi dibatasi RLS.
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Server (webhook pembayaran di Cloudflare, memakai service role key).
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
