-- =====================================================================
-- DailyBite: revisi dari klien (30 Des 2026)
--
-- Jalankan SEKALI di Supabase > SQL Editor, setelah file-file sebelumnya.
-- Aman dijalankan ulang. Isinya:
--   1. Paket jadi Senin sampai Sabtu: 6, 12, dan 24 porsi, harga baru.
--   2. Jam antar: pagi 06.30-08.30 dan siang 10.30-12.00. Tidak ada lagi
--      kiriman sore. Paket sekali sehari selalu siang; 12 porsi = pagi + siang.
--   3. Pesan satuan juga Senin sampai Sabtu, pilih pagi atau siang.
--   4. Profil ahli gizi lebih lengkap (diisi contoh dulu) dan ulasan dari
--      pelanggan yang sudah selesai konsultasi.
-- Langganan yang sudah ada tetap jalan; jadwal yang sudah dibuat tidak diubah.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Paket Senin sampai Sabtu
-- ---------------------------------------------------------------------

-- kode pilihan porsi ikut berganti (m5 -> m6 dst.); langganan lama ikut diperbarui
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.langganan'::regclass and contype = 'f'
             and confrelid = 'public.paket_opsi'::regclass loop
    execute format('alter table public.langganan drop constraint %I', c);
  end loop;
end $$;
alter table public.langganan add constraint langganan_paket_opsi_fkey
  foreign key (paket_id, opsi_id) references public.paket_opsi (paket_id, id) on update cascade;

update public.paket_opsi set id = 'm6', porsi = 6, harga = 119000, label = 'Mingguan', ket = '6 porsi, Senin sampai Sabtu'
where paket_id = 'hemat' and id = 'm5';
update public.paket_opsi set id = 'm6', porsi = 6, harga = 159000, label = 'Mingguan', ket = '6 porsi, Senin sampai Sabtu'
where paket_id = 'work' and id = 'm5';
update public.paket_opsi set id = 'b24', porsi = 24, harga = 579000, label = 'Bulanan', ket = '24 porsi, Senin sampai Sabtu'
where paket_id = 'work' and id = 'b20';
update public.paket_opsi set id = 'm6', porsi = 6, harga = 189000, label = '6 porsi', ket = 'Makan siang, Senin sampai Sabtu'
where paket_id = 'fit' and id = 'm5';
update public.paket_opsi set id = 'm12', porsi = 12, harga = 359000, label = '12 porsi', ket = 'Sarapan dan makan siang, Senin sampai Sabtu'
where paket_id = 'fit' and id = 'm10';

comment on column public.paket_opsi.sehari is '1 = makan siang saja, 2 = sarapan dan makan siang';
alter table public.langganan alter column slot set default 'siang';

-- pilihan paket: slot selalu siang, dan ikut mengirim "sehari"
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

  select * into v_op from public.paket_opsi where paket_id = v_pk.id and id = coalesce(p ->> 'opsi', 'm6');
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
  -- paket sekali sehari selalu diantar siang; dua kali sehari (sehari = 2) diantar pagi dan siang
  v_slot := 'siang';

  return jsonb_build_object(
    'paket', v_pk.id, 'opsi', v_op.id, 'besar', v_besar, 'extra', v_extra, 'slot', v_slot,
    'terima', v_terima, 'titik', v_titik, 'alamat', v_alamat,
    'patokan', case when v_terima = 'antar' then coalesce(p ->> 'patokan', '') end,
    'nama', v_pk.nama, 'porsi', v_op.porsi, 'harga', v_op.harga, 'sehari', v_op.sehari
  );
end $$;

-- pesan satuan Senin sampai Sabtu (pagi atau siang); paket dua kali sehari mulai dari kiriman pagi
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
    if v_tgl is null or extract(isodow from v_tgl) > 6 then raise exception 'Pilih hari antar Senin sampai Sabtu'; end if;
    if now() >= public.batas_ubah(v_tgl) then
      raise exception 'Pesanan untuk hari itu sudah ditutup pukul 18.00 sehari sebelumnya';
    end if;
    if v_tgl > public.hari_ini() + 14 then raise exception 'Pesan paling jauh 2 minggu ke depan'; end if;
    if v_slot not in ('pagi', 'siang') then raise exception 'Pilih jam antar pagi atau siang'; end if;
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
            v_pilih ->> 'titik', v_tgl, case when (v_pilih ->> 'sehari')::int = 2 then 'pagi' else 'siang' end, coalesce(p ->> 'catatan_alergi', ''), v_lg,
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

-- rantang paket diisi Senin sampai Sabtu; dua kali sehari = pagi dan siang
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

    v_slot := case when v_op.sehari = 2 then array['pagi', 'siang'] else array['siang'] end;
    for w in 0 .. greatest(1, v_op.porsi / (6 * v_op.sehari)) - 1 loop
      for d in 0 .. 5 loop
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
-- 2. Profil ahli gizi dan ulasan
-- ---------------------------------------------------------------------

alter table public.ahli_gizi
  add column if not exists pendidikan  text,
  add column if not exists pengalaman  text,
  add column if not exists keahlian    text[] not null default '{}',
  add column if not exists pendekatan  text,
  add column if not exists str         text,                          -- nomor STR asli; kosong = "Dalam proses verifikasi"
  add column if not exists contoh      boolean not null default false; -- true = profil contoh, tampil dengan label

-- profil contoh untuk tiga ahli gizi contoh (ganti dengan data asli, lalu set contoh = false)
update public.ahli_gizi set contoh = true, pendidikan = 'S1 Ilmu Gizi',
  pengalaman = '5 tahun mendampingi pekerja kantoran menurunkan berat badan.',
  keahlian = array['Defisit kalori tanpa rasa lapar', 'Atur porsi makan siang di kantor', 'Mengurangi ngemil sore'],
  pendekatan = 'Mulai dari kebiasaan yang paling mudah diubah, bukan diet ketat. Target turun pelan-pelan supaya tidak naik lagi.'
where id = 'nadia' and pendidikan is null;
update public.ahli_gizi set contoh = true, pendidikan = 'S1 Ilmu Gizi, peminatan gizi olahraga',
  pengalaman = '4 tahun mendampingi anggota gym dan komunitas lari.',
  keahlian = array['Kebutuhan protein harian', 'Makan sebelum dan sesudah latihan', 'Menambah massa otot'],
  pendekatan = 'Menu disusun mengikuti jadwal latihanmu, termasuk hari istirahat.'
where id = 'rizky' and pendidikan is null;
update public.ahli_gizi set contoh = true, pendidikan = 'S1 Ilmu Gizi',
  pengalaman = '3 tahun mendampingi mahasiswa dan pelanggan dengan alergi makanan.',
  keahlian = array['Pengganti protein hewani', 'Menu aman untuk alergi kacang, susu, dan seafood', 'Makan sehat dengan uang saku mahasiswa'],
  pendekatan = 'Mencari pengganti yang gizinya setara dan mudah didapat, supaya pantangan tidak membuat kurang gizi.'
where id = 'aulia' and pendidikan is null;

-- ulasan pelanggan per ahli gizi: rata-rata bintang, jumlah penilaian, dan 20 ulasan terbaru.
-- Nama pelanggan disamarkan ("Pelanggan R."). Boleh dibaca tamu.
create or replace function public.ulasan_ahli()
returns table (ahli_id text, bintang numeric, jumlah int, ulasan jsonb)
language sql stable security definer set search_path = public, pg_temp
as $$
  with dinilai as (
    select s.ahli_id, s.nilai, trim(s.ulasan) as isi, s.selesai,
           case when coalesce(trim(p.nama), '') = '' then 'Pelanggan'
                else 'Pelanggan ' || upper(left(trim(p.nama), 1)) || '.' end as nama,
           row_number() over (partition by s.ahli_id order by s.selesai desc nulls last) as ke
    from public.sesi_konsul s
    left join public.profil p on p.id = s.user_id
    where s.status = 'selesai' and s.nilai is not null
  )
  select d.ahli_id, round(avg(d.nilai), 1), count(*)::int,
         coalesce(jsonb_agg(jsonb_build_object('bintang', d.nilai, 'isi', d.isi, 'nama', d.nama,
                                               'tanggal', (d.selesai at time zone 'Asia/Jakarta')::date)
                            order by d.selesai desc) filter (where d.isi <> '' and d.ke <= 20), '[]'::jsonb)
  from dinilai d
  group by d.ahli_id
$$;
revoke execute on function public.ulasan_ahli() from public;
grant execute on function public.ulasan_ahli() to anon, authenticated, service_role;
