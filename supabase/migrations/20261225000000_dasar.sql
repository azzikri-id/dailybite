-- =====================================================================
-- DailyBite: struktur database (Supabase / PostgreSQL)
--
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh file ini > Run.
-- Setelah itu jalankan supabase/seed.sql untuk mengisi menu, paket, dan gerai.
--
-- Prinsipnya:
-- * Katalog (menu, harga, paket, gerai, ahli gizi) boleh dibaca siapa saja.
-- * Data pelanggan hanya bisa dibaca pemiliknya (Row Level Security).
-- * Harga dihitung di database, bukan di browser, supaya tidak bisa diakali.
-- * Pesanan dibuat lewat fungsi buat_pesanan(), dan hanya server (webhook
--   Midtrans dengan service role) yang bisa menandai pesanan sudah dibayar.
-- * Semua jam memakai WIB (Asia/Jakarta).
-- =====================================================================


-- ---------------------------------------------------------------------
-- Bantuan waktu
-- ---------------------------------------------------------------------

create or replace function public.hari_ini() returns date
language sql stable set search_path = public, pg_temp
as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- Batas ubah atau pesan untuk tanggal t: pukul 18.00 WIB sehari sebelumnya.
-- Untuk Senin, batasnya Minggu 18.00.
create or replace function public.batas_ubah(t date) returns timestamptz
language sql stable set search_path = public, pg_temp
as $$ select ((t - 1)::timestamp + time '18:00') at time zone 'Asia/Jakarta' $$;


-- ---------------------------------------------------------------------
-- Katalog
-- ---------------------------------------------------------------------

create table public.menu (
  id        text primary key,                 -- juga nama file gambar: img/atas/<id>.webp
  nama      text not null,
  pendek    text not null,
  bahan     text not null,
  kkal      int  not null check (kkal > 0),
  protein   int  not null check (protein >= 0),
  karbo     int  not null check (karbo >= 0),
  lemak     int  not null check (lemak >= 0),
  kategori  text[] not null,                  -- tinggi / seimbang / rendah
  tujuan    text[] not null default '{}',     -- turun / otot / jaga
  alergen   text[] not null default '{}',     -- kacang / ikan / telur / kedelai
  nabati    boolean not null default false,
  warna     text not null,
  lepas     text,
  isi       text[] not null default '{}',
  cerita    text,
  dijual    boolean not null default true,    -- false = disembunyikan dari menu
  urutan    int not null default 0
);

create table public.harga (
  kunci  text primary key,                    -- reguler, tinggi, besar, extra, konsul
  nilai  int  not null check (nilai >= 0),
  ket    text
);

create table public.paket (
  id             text primary key,
  nama           text not null,
  untuk          text,
  ringkas        text,
  isi            text[] not null default '{}',
  terima         text[] not null,             -- cara terima yang boleh: antar / gerai / kampus
  kategori_menu  text[] not null,             -- menu yang boleh masuk rantang paket ini
  boleh_tambah   boolean not null default true, -- false: tanpa porsi besar dan tambah protein, slot siang saja
  urutan         int not null default 0
);

create table public.paket_opsi (
  paket_id  text not null references public.paket on delete cascade,
  id        text not null,
  porsi     int  not null check (porsi > 0),
  harga     int  not null check (harga >= 0),
  label     text not null,
  ket       text,
  per       text not null check (per in ('minggu', 'bulan')),
  sehari    int  not null default 1 check (sehari in (1, 2)), -- 2 = makan siang dan malam
  primary key (paket_id, id)
);

create table public.titik (                   -- gerai dan titik kumpul kampus
  id      text primary key,
  jenis   text not null check (jenis in ('gerai', 'kampus')),
  nama    text not null,
  alamat  text not null,
  jam     text not null,
  lat     double precision,
  lon     double precision,
  buka    boolean not null default true,
  urutan  int not null default 0
);

create table public.stok_gerai (              -- sisa porsi siap ambil, diisi admin tiap pagi
  titik_id  text not null references public.titik on delete cascade,
  menu_id   text not null references public.menu on delete cascade,
  tanggal   date not null default public.hari_ini(),
  sisa      int  not null check (sisa >= 0),
  primary key (titik_id, menu_id, tanggal)
);

create table public.ahli_gizi (
  id       text primary key,
  nama     text not null,
  fokus    text,
  ket      text,
  aktif    boolean not null default true,
  user_id  uuid unique references auth.users on delete set null  -- akun login ahli gizi ini
);

create table public.jadwal_ahli (             -- jam praktik mingguan
  ahli_id  text not null references public.ahli_gizi on delete cascade,
  hari     int  not null check (hari between 1 and 7),   -- 1 = Senin
  jam      time not null,
  primary key (ahli_id, hari, jam)
);

create table public.admin (                   -- isi lewat SQL Editor: insert into public.admin values ('<uuid akun>');
  user_id  uuid primary key references auth.users on delete cascade
);


-- ---------------------------------------------------------------------
-- Data pelanggan
-- ---------------------------------------------------------------------

create table public.profil (
  id              uuid primary key references auth.users on delete cascade,
  nama            text not null default '',
  wa              text not null default '',
  gizi            jsonb,                      -- {"tujuan":"otot","jk":"L","bb":68,"tb":170,"usia":24,"akt":1.375}
  alergi          text[] not null default '{}',
  alergi_lain     text not null default '',
  catatan_alergi  text not null default '',
  notif           jsonb not null default '{"batas": true, "kurir": true, "menu": false}',
  dibuat          timestamptz not null default now()
);

create table public.alamat (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null default auth.uid() references auth.users on delete cascade,
  label    text not null check (length(label) between 1 and 40),
  isi      text not null check (length(isi) between 5 and 300),
  patokan  text not null default '',
  utama    boolean not null default false,
  dibuat   timestamptz not null default now()
);
create index on public.alamat (user_id);
create unique index alamat_satu_utama on public.alamat (user_id) where utama;

create table public.langganan (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users on delete cascade,
  paket_id         text not null,
  opsi_id          text not null,
  besar            boolean not null default false,
  extra            boolean not null default false,
  slot             text not null check (slot in ('pagi', 'siang', 'sore')),
  terima           text not null check (terima in ('antar', 'gerai', 'kampus')),
  titik_id         text references public.titik,
  alamat           text,
  patokan          text,
  status           text not null default 'menunggu_bayar'
                   check (status in ('menunggu_bayar', 'aktif', 'berhenti', 'selesai', 'batal')),
  mulai            date not null,
  alasan_berhenti  text,
  dibuat           timestamptz not null default now(),
  foreign key (paket_id, opsi_id) references public.paket_opsi (paket_id, id)
);
create index on public.langganan (user_id);

create table public.jadwal (                  -- satu baris = satu porsi di rantang
  id            uuid primary key default gen_random_uuid(),
  langganan_id  uuid not null references public.langganan on delete cascade,
  user_id       uuid not null references auth.users on delete cascade,
  tanggal_asal  date not null,
  tanggal       date not null,                -- beda dari tanggal_asal kalau porsinya dipindah
  slot          text not null check (slot in ('pagi', 'siang', 'sore')),
  menu_id       text not null references public.menu,
  status        text not null default 'siap'
                check (status in ('siap', 'jeda', 'dimasak', 'diantar', 'beres', 'batal')),
  ket           text,
  diubah        timestamptz not null default now()
);
create index on public.jadwal (user_id, tanggal);
create index on public.jadwal (langganan_id, tanggal);

create table public.penilaian (               -- nilai untuk rantang yang sudah diterima
  jadwal_id  uuid primary key references public.jadwal on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  bintang    int  not null check (bintang between 1 and 5),
  tag        text[] not null default '{}',
  catatan    text not null default '' check (length(catatan) <= 500),
  dibuat     timestamptz not null default now()
);

create table public.sesi_konsul (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  ahli_id       text not null references public.ahli_gizi,
  mulai         timestamptz not null,
  cara          text not null default 'Chat',
  topik         text not null default '',
  status        text not null default 'menunggu_bayar'
                check (status in ('menunggu_bayar', 'terjadwal', 'selesai', 'batal', 'kedaluwarsa')),
  catatan_ahli  text[] not null default '{}',
  saran_menu    text[] not null default '{}',
  nilai         int check (nilai between 1 and 5),
  ulasan        text not null default '',
  selesai       timestamptz,
  dibuat        timestamptz not null default now()
);
create index on public.sesi_konsul (user_id);
-- satu ahli tidak bisa dipesan dua orang di jam yang sama
create unique index sesi_slot_unik on public.sesi_konsul (ahli_id, mulai)
  where status in ('menunggu_bayar', 'terjadwal', 'selesai');

create table public.pesan_chat (
  id       bigint generated always as identity primary key,
  sesi_id  uuid not null references public.sesi_konsul on delete cascade,
  dari     uuid not null default auth.uid() references auth.users on delete cascade,
  isi      text not null check (length(isi) between 1 and 2000),
  menu_id  text references public.menu,
  dibuat   timestamptz not null default now()
);
create index on public.pesan_chat (sesi_id, dibuat);

create sequence public.nomor_pesanan;

create table public.pesanan (
  id              text primary key,           -- DB-20261215-0842
  user_id         uuid not null references auth.users on delete cascade,
  jenis           text not null check (jenis in ('paket', 'satuan', 'ambil', 'konsul')),
  judul           text not null,
  total           int  not null check (total >= 0),
  terima          text check (terima in ('antar', 'gerai', 'kampus')),
  alamat          text,
  patokan         text,
  titik_id        text references public.titik,
  tanggal         date,                       -- tanggal antar, ambil, atau konsultasi
  slot            text,
  jam             text,                       -- jam ambil atau jam konsultasi, misalnya 11.30
  catatan_kurir   text not null default '',
  catatan_alergi  text not null default '',
  status          text not null default 'menunggu_bayar'
                  check (status in ('menunggu_bayar', 'dibayar', 'dimasak', 'diantar', 'siap_diambil',
                                    'selesai', 'batal', 'kedaluwarsa')),
  cara_bayar      text,                       -- teks untuk invoice: QRIS, GoPay, BCA Virtual Account
  kode_ambil      text,
  langganan_id    uuid references public.langganan on delete set null,
  sesi_id         uuid references public.sesi_konsul on delete set null,
  dibuat          timestamptz not null default now(),
  dibayar         timestamptz,
  bayar_sebelum   timestamptz not null
);
create index on public.pesanan (user_id, dibuat desc);

create table public.pesanan_item (
  id          bigint generated always as identity primary key,
  pesanan_id  text not null references public.pesanan on delete cascade,
  menu_id     text references public.menu,
  nama        text not null,
  jumlah      int  not null check (jumlah > 0),
  besar       boolean not null default false,
  extra       boolean not null default false,
  harga       int  not null,
  subtotal    int  not null
);
create index on public.pesanan_item (pesanan_id);

create table public.jejak (                   -- isi layar "Lacak pesanan"
  id          bigint generated always as identity primary key,
  pesanan_id  text not null references public.pesanan on delete cascade,
  judul       text not null,
  ket         text not null default '',
  waktu       timestamptz not null default now()
);
create index on public.jejak (pesanan_id, waktu);

create table public.pembayaran (              -- satu baris = satu percobaan bayar di Midtrans
  id          text primary key,               -- order_id Midtrans: <nomor pesanan>-<urutan>
  pesanan_id  text not null references public.pesanan on delete cascade,
  metode      text not null check (metode in ('qris', 'ewallet', 'va')),
  kanal       text,                           -- gopay / shopeepay / bca / bni / bri / mandiri
  jumlah      int  not null,
  status      text not null default 'menunggu'
              check (status in ('menunggu', 'lunas', 'gagal', 'kedaluwarsa', 'batal')),
  nomor_va    text,
  qr_url      text,
  tautan      text,                           -- tautan buka aplikasi e-wallet
  kedaluwarsa timestamptz,
  respon      jsonb,                          -- jawaban mentah Midtrans, untuk dicek kalau ada masalah
  dibuat      timestamptz not null default now(),
  diubah      timestamptz not null default now()
);
create index on public.pembayaran (pesanan_id);


-- ---------------------------------------------------------------------
-- Fungsi bantu
-- ---------------------------------------------------------------------

create or replace function public.apakah_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from public.admin where user_id = auth.uid()) $$;

create or replace function public.ahli_saya() returns text
language sql stable security definer set search_path = public, pg_temp
as $$ select id from public.ahli_gizi where user_id = auth.uid() $$;

create or replace function public.ikut_sesi(p_sesi uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.sesi_konsul s
                 where s.id = p_sesi and (s.user_id = auth.uid() or s.ahli_id = public.ahli_saya()))
$$;

create or replace function public.boleh_chat(p_sesi uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.sesi_konsul s
                 where s.id = p_sesi and s.status = 'terjadwal'
                   and (s.user_id = auth.uid() or s.ahli_id = public.ahli_saya()))
$$;

create or replace function public.klien_ahli(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.sesi_konsul s
                 where s.user_id = p_user and s.ahli_id = public.ahli_saya())
$$;

create or replace function public.harga_dari(p_kunci text) returns int
language sql stable set search_path = public, pg_temp
as $$ select nilai from public.harga where kunci = p_kunci $$;

create or replace function public.harga_menu(m public.menu, p_besar boolean, p_extra boolean) returns int
language sql stable set search_path = public, pg_temp
as $$
  select public.harga_dari(case when 'tinggi' = any (m.kategori) then 'tinggi' else 'reguler' end)
       + case when p_besar then public.harga_dari('besar') else 0 end
       + case when p_extra then public.harga_dari('extra') else 0 end
$$;

create or replace function public.nomor_baru() returns text
language sql volatile set search_path = public, pg_temp
as $$
  select 'DB-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || '-'
         || lpad(n::text, greatest(4, length(n::text)), '0')
  from (select nextval('public.nomor_pesanan') as n) x
$$;

create or replace function public.kode_acak(p_panjang int) returns text
language sql volatile set search_path = public, pg_temp
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, p_panjang)
$$;


-- ---------------------------------------------------------------------
-- Akun baru: profil dibuat otomatis dari data pendaftaran
-- (supabase.auth.signUp({ email, password, options: { data: { nama, wa } } }))
-- ---------------------------------------------------------------------

create or replace function public.buat_profil() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  insert into public.profil (id, nama, wa)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nama', ''), coalesce(new.raw_user_meta_data ->> 'wa', ''));
  return new;
end $$;

create trigger profil_baru after insert on auth.users
  for each row execute function public.buat_profil();

-- Alamat pertama otomatis jadi alamat utama.
create or replace function public.alamat_pertama() returns trigger
language plpgsql set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from public.alamat where user_id = new.user_id) then
    new.utama := true;
  end if;
  return new;
end $$;

create trigger alamat_pertama before insert on public.alamat
  for each row execute function public.alamat_pertama();


-- ---------------------------------------------------------------------
-- Pembersihan: pesanan yang tidak dibayar sampai batas waktunya
-- ---------------------------------------------------------------------

create or replace function public.tutup_kedaluwarsa() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  with habis as (
    update public.pesanan set status = 'kedaluwarsa'
    where status = 'menunggu_bayar' and bayar_sebelum < now()
    returning id, langganan_id, sesi_id
  ), lg as (
    update public.langganan set status = 'batal'
    where id in (select langganan_id from habis) and status = 'menunggu_bayar'
  ), byr as (
    update public.pembayaran set status = 'kedaluwarsa', diubah = now()
    where pesanan_id in (select id from habis) and status = 'menunggu'
  )
  update public.sesi_konsul set status = 'kedaluwarsa'
  where id in (select sesi_id from habis) and status = 'menunggu_bayar';
end $$;


-- ---------------------------------------------------------------------
-- Pilihan paket: dicek sekali di sini, dipakai saat pesan dan saat atur paket
-- ---------------------------------------------------------------------

create or replace function public.rapikan_paket(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  v_pk public.paket;
  v_op public.paket_opsi;
  v_terima text := coalesce(p ->> 'terima', 'antar');
  v_titik text;
  v_alamat text := nullif(trim(coalesce(p ->> 'alamat', '')), '');
  v_besar boolean;
  v_extra boolean;
  v_slot text;
begin
  select * into v_pk from public.paket where id = p ->> 'paket';
  if not found then raise exception 'Paket tidak ditemukan'; end if;

  select * into v_op from public.paket_opsi where paket_id = v_pk.id and id = coalesce(p ->> 'opsi', 'm5');
  if not found then raise exception 'Pilihan porsi tidak ada di paket %', v_pk.nama; end if;

  if not (v_terima = any (v_pk.terima)) then
    raise exception 'Paket % tidak bisa dengan cara terima itu', v_pk.nama;
  end if;

  if v_terima = 'antar' then
    if v_alamat is null then raise exception 'Alamat antar belum diisi'; end if;
  else
    select id into v_titik from public.titik where id = p ->> 'titik' and jenis = v_terima and buka;
    if v_titik is null then raise exception 'Pilih tempat ambil'; end if;
    v_alamat := null;
  end if;

  v_besar := v_pk.boleh_tambah and coalesce((p ->> 'besar')::boolean, false);
  v_extra := v_pk.boleh_tambah and coalesce((p ->> 'extra')::boolean, false);
  v_slot := case when v_pk.boleh_tambah then coalesce(p ->> 'slot', 'siang') else 'siang' end;
  if v_slot not in ('pagi', 'siang', 'sore') then raise exception 'Waktu antar tidak dikenal'; end if;

  return jsonb_build_object(
    'paket', v_pk.id, 'opsi', v_op.id, 'besar', v_besar, 'extra', v_extra, 'slot', v_slot,
    'terima', v_terima, 'titik', v_titik, 'alamat', v_alamat,
    'patokan', case when v_terima = 'antar' then coalesce(p ->> 'patokan', '') end,
    'nama', v_pk.nama, 'porsi', v_op.porsi, 'harga', v_op.harga
  );
end $$;


-- ---------------------------------------------------------------------
-- Membuat pesanan. Dipanggil dari browser:
--   supabase.rpc('buat_pesanan', { p: {...} })  ->  { id, total }
--
-- p.jenis = 'satuan' : item [{menu, jumlah, besar, extra}], tanggal, slot, alamat, patokan, catatan_kurir, catatan_alergi
-- p.jenis = 'ambil'  : titik, jam ('11.30'), item [{menu, jumlah}]
-- p.jenis = 'paket'  : paket, opsi, besar, extra, slot, terima, titik, alamat, patokan, mulai (hari Senin), catatan_alergi
-- p.jenis = 'konsul' : ahli, mulai ('2026-12-28T16:30:00+07:00'), cara, topik
-- ---------------------------------------------------------------------

create or replace function public.buat_pesanan(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_jenis  text := p ->> 'jenis';
  v_no     text;
  v_total  int := 0;
  v_porsi  int := 0;
  v_it     jsonb;
  v_m      public.menu;
  v_n      int;
  v_hrg    int;
  v_tgl    date;
  v_slot   text;
  v_titik  public.titik;
  v_sisa   int;
  v_pilih  jsonb;
  v_lg     uuid;
  v_ss     uuid;
  v_ahli   public.ahli_gizi;
  v_mulai  timestamptz;
  v_judul  text;
begin
  if v_uid is null then raise exception 'Masuk dulu untuk memesan'; end if;
  perform public.tutup_kedaluwarsa();
  v_no := public.nomor_baru();

  if v_jenis in ('satuan', 'ambil') then
    if jsonb_typeof(p -> 'item') is distinct from 'array' or jsonb_array_length(p -> 'item') = 0 then
      raise exception 'Keranjang masih kosong';
    end if;
  end if;

  if v_jenis = 'satuan' then
    v_tgl := (p ->> 'tanggal')::date;
    v_slot := coalesce(p ->> 'slot', 'siang');
    if v_tgl is null or extract(isodow from v_tgl) > 5 then raise exception 'Pilih hari antar Senin sampai Jumat'; end if;
    if now() >= public.batas_ubah(v_tgl) then
      raise exception 'Pesanan untuk hari itu sudah ditutup pukul 18.00 sehari sebelumnya';
    end if;
    if v_tgl > public.hari_ini() + 14 then raise exception 'Pesan paling jauh 2 minggu ke depan'; end if;
    if v_slot not in ('pagi', 'siang', 'sore') then raise exception 'Waktu antar tidak dikenal'; end if;
    if nullif(trim(coalesce(p ->> 'alamat', '')), '') is null then raise exception 'Alamat antar belum diisi'; end if;

    insert into public.pesanan (id, user_id, jenis, judul, total, terima, alamat, patokan, tanggal, slot,
                                catatan_kurir, catatan_alergi, bayar_sebelum)
    values (v_no, v_uid, 'satuan', '', 0, 'antar', trim(p ->> 'alamat'), coalesce(p ->> 'patokan', ''), v_tgl, v_slot,
            coalesce(p ->> 'catatan_kurir', ''), coalesce(p ->> 'catatan_alergi', ''),
            least(now() + interval '24 hours', public.batas_ubah(v_tgl)));

    for v_it in select * from jsonb_array_elements(p -> 'item') loop
      select * into v_m from public.menu where id = v_it ->> 'menu' and dijual;
      if not found then raise exception 'Menu % tidak tersedia', v_it ->> 'menu'; end if;
      v_n := coalesce((v_it ->> 'jumlah')::int, 1);
      if v_n < 1 or v_n > 20 then raise exception 'Jumlah porsi harus 1 sampai 20'; end if;
      v_hrg := public.harga_menu(v_m, coalesce((v_it ->> 'besar')::boolean, false), coalesce((v_it ->> 'extra')::boolean, false));
      insert into public.pesanan_item (pesanan_id, menu_id, nama, jumlah, besar, extra, harga, subtotal)
      values (v_no, v_m.id, v_m.pendek, v_n, coalesce((v_it ->> 'besar')::boolean, false),
              coalesce((v_it ->> 'extra')::boolean, false), v_hrg, v_hrg * v_n);
      v_total := v_total + v_hrg * v_n;
      v_porsi := v_porsi + v_n;
    end loop;
    v_judul := 'Satuan, ' || v_porsi || ' porsi';

  elsif v_jenis = 'ambil' then
    select * into v_titik from public.titik where id = p ->> 'titik' and jenis = 'gerai' and buka;
    if not found then raise exception 'Gerai tidak ditemukan'; end if;
    if coalesce(p ->> 'jam', '') !~ '^\d{2}\.\d{2}$' then raise exception 'Pilih jam ambil'; end if;

    insert into public.pesanan (id, user_id, jenis, judul, total, terima, titik_id, tanggal, jam, bayar_sebelum)
    values (v_no, v_uid, 'ambil', '', 0, 'gerai', v_titik.id, public.hari_ini(), p ->> 'jam', now() + interval '30 minutes');

    for v_it in select * from jsonb_array_elements(p -> 'item') loop
      select * into v_m from public.menu where id = v_it ->> 'menu' and dijual;
      if not found then raise exception 'Menu % tidak tersedia', v_it ->> 'menu'; end if;
      v_n := coalesce((v_it ->> 'jumlah')::int, 1);
      if v_n < 1 or v_n > 20 then raise exception 'Jumlah porsi harus 1 sampai 20'; end if;
      select s.sisa into v_sisa from public.stok_gerai s
      where s.titik_id = v_titik.id and s.menu_id = v_m.id and s.tanggal = public.hari_ini();
      if coalesce(v_sisa, 0) < v_n then
        raise exception 'Stok % di % tinggal %', v_m.pendek, v_titik.nama, coalesce(v_sisa, 0);
      end if;
      v_hrg := public.harga_menu(v_m, false, false);
      insert into public.pesanan_item (pesanan_id, menu_id, nama, jumlah, harga, subtotal)
      values (v_no, v_m.id, v_m.pendek, v_n, v_hrg, v_hrg * v_n);
      v_total := v_total + v_hrg * v_n;
      v_porsi := v_porsi + v_n;
    end loop;
    v_judul := 'Ambil di ' || v_titik.nama || ', ' || v_porsi || ' porsi';

  elsif v_jenis = 'paket' then
    v_pilih := public.rapikan_paket(p);
    v_tgl := (p ->> 'mulai')::date;
    if v_tgl is null or extract(isodow from v_tgl) <> 1 then raise exception 'Langganan dimulai hari Senin'; end if;
    if now() >= public.batas_ubah(v_tgl) then
      raise exception 'Untuk mulai Senin itu, pesan paling lambat Minggu pukul 18.00';
    end if;
    if v_tgl > public.hari_ini() + 28 then raise exception 'Tanggal mulai paling jauh 4 minggu ke depan'; end if;
    if exists (select 1 from public.langganan where user_id = v_uid and status in ('aktif', 'berhenti')) then
      raise exception 'Kamu sudah punya langganan. Ubah lewat Atur paket.';
    end if;

    insert into public.langganan (user_id, paket_id, opsi_id, besar, extra, slot, terima, titik_id, alamat, patokan, mulai)
    values (v_uid, v_pilih ->> 'paket', v_pilih ->> 'opsi', (v_pilih ->> 'besar')::boolean, (v_pilih ->> 'extra')::boolean,
            v_pilih ->> 'slot', v_pilih ->> 'terima', v_pilih ->> 'titik', v_pilih ->> 'alamat', v_pilih ->> 'patokan', v_tgl)
    returning id into v_lg;

    v_judul := (v_pilih ->> 'nama') || ', ' || (v_pilih ->> 'porsi') || ' porsi';
    v_porsi := (v_pilih ->> 'porsi')::int;
    insert into public.pesanan (id, user_id, jenis, judul, total, terima, alamat, patokan, titik_id, tanggal, slot,
                                catatan_alergi, langganan_id, bayar_sebelum)
    values (v_no, v_uid, 'paket', v_judul, 0, v_pilih ->> 'terima', v_pilih ->> 'alamat', v_pilih ->> 'patokan',
            v_pilih ->> 'titik', v_tgl, v_pilih ->> 'slot', coalesce(p ->> 'catatan_alergi', ''), v_lg,
            least(now() + interval '24 hours', public.batas_ubah(v_tgl)));

    v_total := (v_pilih ->> 'harga')::int;
    insert into public.pesanan_item (pesanan_id, nama, jumlah, harga, subtotal)
    values (v_no, v_judul, 1, v_total, v_total);
    if (v_pilih ->> 'besar')::boolean then
      v_hrg := public.harga_dari('besar');
      insert into public.pesanan_item (pesanan_id, nama, jumlah, besar, harga, subtotal)
      values (v_no, 'Porsi besar', v_porsi, true, v_hrg, v_hrg * v_porsi);
      v_total := v_total + v_hrg * v_porsi;
    end if;
    if (v_pilih ->> 'extra')::boolean then
      v_hrg := public.harga_dari('extra');
      insert into public.pesanan_item (pesanan_id, nama, jumlah, extra, harga, subtotal)
      values (v_no, 'Tambah protein', v_porsi, true, v_hrg, v_hrg * v_porsi);
      v_total := v_total + v_hrg * v_porsi;
    end if;

  elsif v_jenis = 'konsul' then
    select * into v_ahli from public.ahli_gizi where id = p ->> 'ahli' and aktif;
    if not found then raise exception 'Ahli gizi tidak ditemukan'; end if;
    v_mulai := (p ->> 'mulai')::timestamptz;
    if v_mulai is null or v_mulai < now() + interval '1 hour' then
      raise exception 'Pilih jadwal paling cepat 1 jam dari sekarang';
    end if;
    if not exists (select 1 from public.jadwal_ahli j
                   where j.ahli_id = v_ahli.id
                     and j.hari = extract(isodow from v_mulai at time zone 'Asia/Jakarta')
                     and j.jam = (v_mulai at time zone 'Asia/Jakarta')::time) then
      raise exception '% tidak praktik di jam itu', v_ahli.nama;
    end if;

    begin
      insert into public.sesi_konsul (user_id, ahli_id, mulai, cara, topik)
      values (v_uid, v_ahli.id, v_mulai, coalesce(p ->> 'cara', 'Chat'), coalesce(p ->> 'topik', ''))
      returning id into v_ss;
    exception when unique_violation then
      raise exception 'Jam itu baru saja dipesan orang lain. Pilih jam lain, ya.';
    end;

    v_total := public.harga_dari('konsul');
    v_judul := 'Konsultasi 30 menit, ' || v_ahli.nama;
    insert into public.pesanan (id, user_id, jenis, judul, total, tanggal, jam, sesi_id, bayar_sebelum)
    values (v_no, v_uid, 'konsul', v_judul, v_total, (v_mulai at time zone 'Asia/Jakarta')::date,
            to_char(v_mulai at time zone 'Asia/Jakarta', 'HH24.MI'), v_ss,
            least(now() + interval '1 hour', v_mulai));
    insert into public.pesanan_item (pesanan_id, nama, jumlah, harga, subtotal)
    values (v_no, v_judul, 1, v_total, v_total);

  else
    raise exception 'Jenis pesanan tidak dikenal';
  end if;

  update public.pesanan set total = v_total, judul = v_judul where id = v_no;
  insert into public.jejak (pesanan_id, judul, ket) values (v_no, 'Pesanan dibuat', 'Menunggu pembayaran');
  return jsonb_build_object('id', v_no, 'total', v_total);
end $$;


-- ---------------------------------------------------------------------
-- Menandai pesanan sudah dibayar. Hanya untuk server (webhook Midtrans
-- memanggilnya dengan service role key). Aman dipanggil berulang kali.
-- ---------------------------------------------------------------------

create or replace function public.tandai_dibayar(p_pesanan text, p_cara text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_ps     public.pesanan;
  v_lg     public.langganan;
  v_pk     public.paket;
  v_op     public.paket_opsi;
  v_alergi text[];
  v_menu   text[];
  v_slot   text[];
  v_mulai  date;
  v_k      int := 0;
  w        int;
  d        int;
  s        text;
  v_it     record;
begin
  select * into v_ps from public.pesanan where id = p_pesanan for update;
  if not found then raise exception 'Pesanan % tidak ada', p_pesanan; end if;
  if v_ps.status not in ('menunggu_bayar', 'kedaluwarsa') then return; end if;  -- sudah diproses

  update public.pesanan set status = 'dibayar', dibayar = now(), cara_bayar = p_cara where id = p_pesanan;
  insert into public.jejak (pesanan_id, judul, ket) values (p_pesanan, 'Dibayar', 'Lewat ' || p_cara);
  if v_ps.status = 'kedaluwarsa' then
    insert into public.jejak (pesanan_id, judul, ket)
    values (p_pesanan, 'Perlu dicek admin', 'Pembayaran masuk setelah batas waktu bayar');
  end if;

  if v_ps.jenis = 'ambil' then
    update public.pesanan set kode_ambil = public.kode_acak(6) where id = p_pesanan;
    for v_it in select menu_id, jumlah from public.pesanan_item where pesanan_id = p_pesanan loop
      update public.stok_gerai set sisa = greatest(sisa - v_it.jumlah, 0)
      where titik_id = v_ps.titik_id and menu_id = v_it.menu_id and tanggal = v_ps.tanggal;
    end loop;

  elsif v_ps.jenis = 'konsul' then
    begin
      update public.sesi_konsul set status = 'terjadwal' where id = v_ps.sesi_id;
    exception when unique_violation then
      insert into public.jejak (pesanan_id, judul, ket)
      values (p_pesanan, 'Perlu dicek admin', 'Jam konsultasi sudah terisi, hubungi pelanggan untuk pindah jam');
    end;

  elsif v_ps.jenis = 'paket' then
    select * into v_lg from public.langganan where id = v_ps.langganan_id for update;
    select * into v_pk from public.paket where id = v_lg.paket_id;
    select * into v_op from public.paket_opsi where paket_id = v_lg.paket_id and id = v_lg.opsi_id;

    -- kalau bayarnya terlambat, mulai di Senin berikutnya yang masih sempat
    v_mulai := v_lg.mulai;
    while now() >= public.batas_ubah(v_mulai) loop v_mulai := v_mulai + 7; end loop;
    update public.langganan set status = 'aktif', mulai = v_mulai where id = v_lg.id;

    -- isi rantang: menu yang cocok dengan paket, hindari alergen pelanggan kalau bisa
    select alergi into v_alergi from public.profil where id = v_lg.user_id;
    select array_agg(id order by urutan) into v_menu from public.menu
    where dijual and kategori && v_pk.kategori_menu and not (alergen && coalesce(v_alergi, '{}'));
    if v_menu is null then
      select array_agg(id order by urutan) into v_menu from public.menu
      where dijual and kategori && v_pk.kategori_menu;
    end if;

    v_slot := case when v_op.sehari = 2 then array['siang', 'sore'] else array[v_lg.slot] end;
    for w in 0 .. greatest(1, v_op.porsi / (5 * v_op.sehari)) - 1 loop
      for d in 0 .. 4 loop
        foreach s in array v_slot loop
          insert into public.jadwal (langganan_id, user_id, tanggal_asal, tanggal, slot, menu_id)
          values (v_lg.id, v_lg.user_id, v_mulai + w * 7 + d, v_mulai + w * 7 + d, s,
                  v_menu[1 + v_k % array_length(v_menu, 1)]);
          v_k := v_k + 1;
        end loop;
      end loop;
    end loop;
  end if;
end $$;


-- ---------------------------------------------------------------------
-- Aksi pelanggan
-- ---------------------------------------------------------------------

create or replace function public.jadikan_alamat_utama(p_id uuid) returns void
language plpgsql security invoker set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from public.alamat where id = p_id and user_id = auth.uid()) then
    raise exception 'Alamat tidak ditemukan';
  end if;
  update public.alamat set utama = false where user_id = auth.uid() and utama and id <> p_id;
  update public.alamat set utama = true where id = p_id;
end $$;

create or replace function public.ganti_menu_jadwal(p_id uuid, p_menu text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_j public.jadwal; v_kat text[];
begin
  select * into v_j from public.jadwal where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if v_j.status <> 'siap' then raise exception 'Menu hari ini sudah tidak bisa diganti'; end if;
  if now() >= public.batas_ubah(v_j.tanggal) then
    raise exception 'Sudah lewat batas ubah, pukul 18.00 sehari sebelumnya';
  end if;
  select pk.kategori_menu into v_kat
  from public.langganan l join public.paket pk on pk.id = l.paket_id where l.id = v_j.langganan_id;
  if not exists (select 1 from public.menu where id = p_menu and dijual and kategori && v_kat) then
    raise exception 'Menu itu tidak termasuk paketmu';
  end if;
  update public.jadwal set menu_id = p_menu, diubah = now() where id = p_id;
end $$;

-- p_jeda true = jeda hari itu (porsinya disimpan), false = aktifkan lagi
create or replace function public.jeda_jadwal(p_id uuid, p_jeda boolean) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_j public.jadwal;
begin
  select * into v_j from public.jadwal where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if v_j.status <> (case when p_jeda then 'siap' else 'jeda' end) then
    raise exception 'Hari ini tidak bisa diubah lagi';
  end if;
  if now() >= public.batas_ubah(v_j.tanggal) then
    raise exception 'Sudah lewat batas ubah, pukul 18.00 sehari sebelumnya';
  end if;
  update public.jadwal set status = case when p_jeda then 'jeda' else 'siap' end, diubah = now() where id = p_id;
end $$;

-- Pindahkan satu porsi ke hari lain yang masih ada kirimannya (diantar bersamaan),
-- atau kembalikan ke hari asalnya.
create or replace function public.pindah_jadwal(p_id uuid, p_tanggal date) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_j public.jadwal;
begin
  select * into v_j from public.jadwal where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if v_j.status <> 'siap' then raise exception 'Porsi ini tidak bisa dipindah'; end if;
  if p_tanggal = v_j.tanggal then return; end if;
  if now() >= public.batas_ubah(v_j.tanggal) or now() >= public.batas_ubah(p_tanggal) then
    raise exception 'Sudah lewat batas ubah, pukul 18.00 sehari sebelumnya';
  end if;
  if p_tanggal <> v_j.tanggal_asal and not exists (
       select 1 from public.jadwal
       where langganan_id = v_j.langganan_id and tanggal = p_tanggal and status = 'siap' and id <> p_id) then
    raise exception 'Pindahkan ke hari yang masih ada kirimannya';
  end if;
  update public.jadwal set tanggal = p_tanggal, diubah = now() where id = p_id;
end $$;

-- Atur paket: berlaku untuk tagihan berikutnya; jam antar langsung ikut berubah
-- untuk hari yang belum lewat batas ubah.
create or replace function public.atur_langganan(p jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_lg public.langganan; v_pilih jsonb; v_sehari int;
begin
  select * into v_lg from public.langganan
  where user_id = auth.uid() and status in ('aktif', 'berhenti') for update;
  if not found then raise exception 'Kamu belum punya langganan'; end if;
  v_pilih := public.rapikan_paket(p);

  update public.langganan set
    paket_id = v_pilih ->> 'paket', opsi_id = v_pilih ->> 'opsi',
    besar = (v_pilih ->> 'besar')::boolean, extra = (v_pilih ->> 'extra')::boolean,
    slot = v_pilih ->> 'slot', terima = v_pilih ->> 'terima', titik_id = v_pilih ->> 'titik',
    alamat = v_pilih ->> 'alamat', patokan = v_pilih ->> 'patokan'
  where id = v_lg.id;

  select sehari into v_sehari from public.paket_opsi where paket_id = v_lg.paket_id and id = v_lg.opsi_id;
  if v_sehari = 1 then
    update public.jadwal set slot = v_pilih ->> 'slot', diubah = now()
    where langganan_id = v_lg.id and status in ('siap', 'jeda') and now() < public.batas_ubah(tanggal);
  end if;
end $$;

create or replace function public.hentikan_langganan(p_alasan text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.langganan set status = 'berhenti', alasan_berhenti = left(coalesce(p_alasan, ''), 300)
  where user_id = auth.uid() and status = 'aktif';
  if not found then raise exception 'Tidak ada langganan aktif'; end if;
end $$;

create or replace function public.lanjutkan_langganan() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.langganan set status = 'aktif', alasan_berhenti = null
  where user_id = auth.uid() and status = 'berhenti';
  if not found then raise exception 'Tidak ada langganan yang dihentikan'; end if;
end $$;


-- ---------------------------------------------------------------------
-- Konsultasi
-- ---------------------------------------------------------------------

-- Jam yang sudah dipesan (tanpa nama pemesan), untuk mematikan tombol jam.
create or replace function public.slot_terisi(p_ahli text, p_dari date, p_sampai date)
returns table (mulai timestamptz)
language sql stable security definer set search_path = public, pg_temp
as $$
  select s.mulai from public.sesi_konsul s
  where s.ahli_id = p_ahli
    and s.mulai >= (p_dari::timestamp at time zone 'Asia/Jakarta')
    and s.mulai < ((p_sampai + 1)::timestamp at time zone 'Asia/Jakarta')
    and (s.status in ('terjadwal', 'selesai')
         or (s.status = 'menunggu_bayar'
             and exists (select 1 from public.pesanan ps where ps.sesi_id = s.id and ps.bayar_sebelum > now())))
$$;

create or replace function public.akhiri_sesi(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.sesi_konsul set status = 'selesai', selesai = now()
  where id = p_id and status = 'terjadwal' and (user_id = auth.uid() or ahli_id = public.ahli_saya());
  if not found then raise exception 'Sesi tidak ditemukan atau sudah selesai'; end if;
end $$;

create or replace function public.tulis_catatan_sesi(p_id uuid, p_catatan text[], p_saran text[]) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.sesi_konsul set catatan_ahli = coalesce(p_catatan, '{}'), saran_menu = coalesce(p_saran, '{}')
  where id = p_id and ahli_id = public.ahli_saya();
  if not found then raise exception 'Hanya ahli gizi sesi ini yang bisa menulis catatan'; end if;
end $$;

create or replace function public.nilai_sesi(p_id uuid, p_bintang int, p_ulasan text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if p_bintang not between 1 and 5 then raise exception 'Nilai 1 sampai 5 bintang'; end if;
  update public.sesi_konsul set nilai = p_bintang, ulasan = left(coalesce(p_ulasan, ''), 500)
  where id = p_id and user_id = auth.uid() and status = 'selesai';
  if not found then raise exception 'Sesi belum selesai'; end if;
end $$;


-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.menu         enable row level security;
alter table public.harga        enable row level security;
alter table public.paket        enable row level security;
alter table public.paket_opsi   enable row level security;
alter table public.titik        enable row level security;
alter table public.stok_gerai   enable row level security;
alter table public.ahli_gizi    enable row level security;
alter table public.jadwal_ahli  enable row level security;
alter table public.admin        enable row level security;
alter table public.profil       enable row level security;
alter table public.alamat       enable row level security;
alter table public.langganan    enable row level security;
alter table public.jadwal       enable row level security;
alter table public.penilaian    enable row level security;
alter table public.sesi_konsul  enable row level security;
alter table public.pesan_chat   enable row level security;
alter table public.pesanan      enable row level security;
alter table public.pesanan_item enable row level security;
alter table public.jejak        enable row level security;
alter table public.pembayaran   enable row level security;

-- Katalog: dibaca siapa saja, diubah admin.
do $$
declare t text;
begin
  foreach t in array array['menu', 'harga', 'paket', 'paket_opsi', 'titik', 'stok_gerai', 'ahli_gizi', 'jadwal_ahli'] loop
    execute format('create policy "katalog dibaca semua" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "katalog diubah admin" on public.%I for all to authenticated
                    using (public.apakah_admin()) with check (public.apakah_admin())', t);
  end loop;
end $$;

create policy "lihat status admin sendiri" on public.admin for select to authenticated
  using (user_id = (select auth.uid()));

create policy "profil dibaca pemilik, ahli gizinya, admin" on public.profil for select to authenticated
  using (id = (select auth.uid()) or public.klien_ahli(id) or public.apakah_admin());
create policy "profil diubah pemilik" on public.profil for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "alamat milik sendiri" on public.alamat for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "langganan dibaca pemilik" on public.langganan for select to authenticated
  using (user_id = (select auth.uid()));
create policy "jadwal dibaca pemilik" on public.jadwal for select to authenticated
  using (user_id = (select auth.uid()));

create policy "penilaian dibaca pemilik" on public.penilaian for select to authenticated
  using (user_id = (select auth.uid()));
create policy "menilai rantang yang sudah diterima" on public.penilaian for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.jadwal j where j.id = jadwal_id and j.user_id = (select auth.uid()) and j.status = 'beres'));
create policy "mengubah penilaian sendiri" on public.penilaian for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "sesi dibaca peserta" on public.sesi_konsul for select to authenticated
  using (user_id = (select auth.uid()) or ahli_id = public.ahli_saya());

create policy "chat dibaca peserta" on public.pesan_chat for select to authenticated
  using (public.ikut_sesi(sesi_id));
create policy "chat dikirim peserta saat sesi berjalan" on public.pesan_chat for insert to authenticated
  with check (dari = (select auth.uid()) and public.boleh_chat(sesi_id));

create policy "pesanan dibaca pemilik" on public.pesanan for select to authenticated
  using (user_id = (select auth.uid()));
create policy "item dibaca pemilik" on public.pesanan_item for select to authenticated
  using (exists (select 1 from public.pesanan p where p.id = pesanan_id and p.user_id = (select auth.uid())));
create policy "jejak dibaca pemilik" on public.jejak for select to authenticated
  using (exists (select 1 from public.pesanan p where p.id = pesanan_id and p.user_id = (select auth.uid())));
create policy "pembayaran dibaca pemilik" on public.pembayaran for select to authenticated
  using (exists (select 1 from public.pesanan p where p.id = pesanan_id and p.user_id = (select auth.uid())));

-- Admin boleh melihat dan mengubah semua data operasional (dapur, kurir, CS).
do $$
declare t text;
begin
  foreach t in array array['profil', 'langganan', 'jadwal', 'penilaian', 'sesi_konsul', 'pesan_chat',
                           'pesanan', 'pesanan_item', 'jejak', 'pembayaran'] loop
    execute format('create policy "admin mengelola" on public.%I for all to authenticated
                    using (public.apakah_admin()) with check (public.apakah_admin())', t);
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- Hak menjalankan fungsi
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.hari_ini(), public.batas_ubah(date), public.harga_dari(text),
  public.harga_menu(public.menu, boolean, boolean), public.slot_terisi(text, date, date)
  to anon, authenticated;

grant execute on function public.apakah_admin(), public.ahli_saya(), public.ikut_sesi(uuid),
  public.boleh_chat(uuid), public.klien_ahli(uuid), public.rapikan_paket(jsonb),
  public.buat_pesanan(jsonb), public.jadikan_alamat_utama(uuid),
  public.ganti_menu_jadwal(uuid, text), public.jeda_jadwal(uuid, boolean), public.pindah_jadwal(uuid, date),
  public.atur_langganan(jsonb), public.hentikan_langganan(text), public.lanjutkan_langganan(),
  public.akhiri_sesi(uuid), public.tulis_catatan_sesi(uuid, text[], text[]), public.nilai_sesi(uuid, int, text)
  to authenticated;

grant execute on function public.tandai_dibayar(text, text), public.tutup_kedaluwarsa() to service_role;


-- ---------------------------------------------------------------------
-- Chat langsung (Realtime)
-- ---------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pesan_chat;
  end if;
end $$;

-- (Pilihan) bersihkan pesanan kedaluwarsa tiap 10 menit. Aktifkan dulu ekstensi
-- pg_cron di Database > Extensions, lalu jalankan:
--   select cron.schedule('tutup-kedaluwarsa', '*/10 * * * *', 'select public.tutup_kedaluwarsa()');
