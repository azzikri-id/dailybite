-- =====================================================================
-- DailyBite: tanggal merah dan paket 12 porsi (31 Des 2026)
--
-- Jalankan SEKALI di Supabase > SQL Editor, setelah 20261230000000_revisi_klien.sql
-- (dan setelah seed.sql). Aman dijalankan ulang. Isinya:
--   1. Tanggal merah: dapur tetap buka, tapi menunya dikurangi jadi menu
--      yang ditandai menu.libur = true (4 dari 8 menu).
--      - pesan satuan di tanggal merah hanya boleh menu itu;
--      - rantang langganan di tanggal merah otomatis memakai menu itu
--        (dipilih yang cocok dengan paket dan aman dari alergi pelanggan);
--      - ganti menu atau pindah porsi ke tanggal merah dicek juga.
--      Daftar tanggal 2027 dari SKB 3 Menteri (libur nasional, tanpa cuti
--      bersama). Tambah atau hapus tanggal langsung di tabel tanggal_merah;
--      rantang yang sudah terjadwal di tanggal itu ikut dirapikan.
--   2. Paket 12 porsi (sarapan dan makan siang) hanya diantar kurir,
--      tidak bisa diambil di kampus atau gerai.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tanggal merah
-- ---------------------------------------------------------------------

alter table public.menu add column if not exists libur boolean not null default false;
comment on column public.menu.libur is 'true = tetap dijual saat tanggal merah';

-- menu tanggal merah: 2 tinggi protein, 1 seimbang, 1 rendah kalori; satu tanpa alergen dan satu nabati.
-- Hanya diisi kalau belum ada yang ditandai, supaya pilihan admin tidak tertimpa saat file ini dijalankan ulang.
update public.menu set libur = true
where id in ('ayam-madu', 'dori-sambal-matah', 'tempe-teriyaki', 'salad-ayam-wijen')
  and not exists (select 1 from public.menu where libur);

create table if not exists public.tanggal_merah (
  tanggal date primary key,
  nama    text not null
);
alter table public.tanggal_merah enable row level security;
drop policy if exists "tanggal merah dibaca semua" on public.tanggal_merah;
create policy "tanggal merah dibaca semua" on public.tanggal_merah for select to anon, authenticated using (true);
drop policy if exists "tanggal merah diubah admin" on public.tanggal_merah;
create policy "tanggal merah diubah admin" on public.tanggal_merah for all to authenticated
  using (public.apakah_admin()) with check (public.apakah_admin());
grant select on public.tanggal_merah to anon;
grant select, insert, update, delete on public.tanggal_merah to authenticated;
grant all on public.tanggal_merah to service_role;

-- menu tanggal merah untuk satu rantang: utamakan yang aman dari alergi pelanggan, lalu yang cocok
-- dengan paketnya. p_geser membuat porsi pagi dan siang di hari yang sama tidak sama menunya.
create or replace function public.menu_tanggal_merah(p_langganan uuid, p_tgl date, p_geser int default 0) returns text
language sql stable security definer set search_path = public, pg_temp
as $$
  with pk as (
    select pk.kategori_menu, coalesce(pr.alergi, '{}') as alergi
    from public.langganan l
    join public.paket pk on pk.id = l.paket_id
    left join public.profil pr on pr.id = l.user_id
    where l.id = p_langganan
  ), calon as (
    select m.id, m.urutan,
           (case when m.alergen && coalesce((select alergi from pk), '{}') then 2 else 0 end)
         + (case when m.kategori && coalesce((select kategori_menu from pk), m.kategori) then 0 else 1 end) as mutu
    from public.menu m
    where m.dijual and m.libur
  ), terbaik as (
    select id, row_number() over (order by urutan) - 1 as ke, count(*) over () as n
    from calon where mutu = (select min(mutu) from calon)
  )
  select id from terbaik
  where ke = (extract(doy from p_tgl)::int + p_geser) % n
$$;

-- rantang di tanggal merah: saat dibuat, menunya diganti otomatis ke menu tanggal merah;
-- saat pelanggan mengganti menu atau memindahkan porsi ke tanggal merah, menu lain ditolak.
create or replace function public.jaga_menu_tanggal_merah() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_nama text; v_ganti text; v_daftar text;
begin
  if tg_op = 'UPDATE' and new.tanggal is not distinct from old.tanggal and new.menu_id is not distinct from old.menu_id then
    return new;
  end if;
  select nama into v_nama from public.tanggal_merah where tanggal = new.tanggal;
  if v_nama is null or exists (select 1 from public.menu where id = new.menu_id and libur) then return new; end if;
  if tg_op = 'INSERT' then
    v_ganti := public.menu_tanggal_merah(new.langganan_id, new.tanggal, case when new.slot = 'pagi' then 1 else 0 end);
    if v_ganti is not null then new.menu_id := v_ganti; end if;
    return new;
  end if;
  select string_agg(pendek, ', ' order by urutan) into v_daftar from public.menu where dijual and libur;
  raise exception 'Hari itu tanggal merah (%), menunya terbatas: %. Pilih salah satu menu itu dulu.', v_nama, coalesce(v_daftar, '-');
end $$;
drop trigger if exists jadwal_tanggal_merah on public.jadwal;
create trigger jadwal_tanggal_merah before insert or update of tanggal, menu_id on public.jadwal
  for each row execute function public.jaga_menu_tanggal_merah();

-- pesan satuan di tanggal merah: hanya menu tanggal merah
create or replace function public.jaga_satuan_tanggal_merah() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_ps public.pesanan; v_nama text; v_daftar text;
begin
  if new.menu_id is null then return new; end if;
  select * into v_ps from public.pesanan where id = new.pesanan_id;
  if v_ps.jenis is distinct from 'satuan' or v_ps.tanggal is null then return new; end if;
  select nama into v_nama from public.tanggal_merah where tanggal = v_ps.tanggal;
  if v_nama is null or exists (select 1 from public.menu where id = new.menu_id and libur) then return new; end if;
  select string_agg(pendek, ', ' order by urutan) into v_daftar from public.menu where dijual and libur;
  raise exception 'Hari itu tanggal merah (%), menunya terbatas: %. % tidak tersedia, ganti menu atau hari antarnya.', v_nama, coalesce(v_daftar, '-'), new.nama;
end $$;
drop trigger if exists pesanan_item_tanggal_merah on public.pesanan_item;
create trigger pesanan_item_tanggal_merah before insert on public.pesanan_item
  for each row execute function public.jaga_satuan_tanggal_merah();

-- tanggal merah ditambah atau diubah: rantang yang sudah terjadwal di tanggal itu ikut dirapikan
create or replace function public.rapikan_jadwal_tanggal_merah() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.jadwal j set menu_id = x.ganti, diubah = now()
  from (
    select j2.id, public.menu_tanggal_merah(j2.langganan_id, j2.tanggal, case when j2.slot = 'pagi' then 1 else 0 end) as ganti
    from public.jadwal j2
    join public.tanggal_merah t on t.tanggal = j2.tanggal
    join public.menu m on m.id = j2.menu_id
    where j2.status in ('siap', 'jeda') and j2.tanggal >= public.hari_ini() and not m.libur
  ) x
  where j.id = x.id and x.ganti is not null;
  return null;
end $$;
drop trigger if exists tanggal_merah_rapikan on public.tanggal_merah;
create trigger tanggal_merah_rapikan after insert or update on public.tanggal_merah
  for each statement execute function public.rapikan_jadwal_tanggal_merah();

revoke execute on function public.menu_tanggal_merah(uuid, date, int), public.jaga_menu_tanggal_merah(),
  public.jaga_satuan_tanggal_merah(), public.rapikan_jadwal_tanggal_merah() from public, anon, authenticated;

-- libur nasional 2027 (SKB 3 Menteri, 15 September 2026). Tanggal Idulfitri dan Iduladha
-- mengikuti keputusan Menteri Agama; kalau bergeser, ubah di sini atau langsung di tabelnya.
insert into public.tanggal_merah (tanggal, nama) values
  ('2027-01-01', 'Tahun Baru 2027 Masehi'),
  ('2027-01-05', 'Isra Mikraj Nabi Muhammad SAW'),
  ('2027-02-06', 'Tahun Baru Imlek 2578 Kongzili'),
  ('2027-03-08', 'Hari Suci Nyepi, Tahun Baru Saka 1949'),
  ('2027-03-10', 'Idulfitri 1448 Hijriah'),
  ('2027-03-11', 'Idulfitri 1448 Hijriah'),
  ('2027-03-26', 'Wafat Yesus Kristus'),
  ('2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)'),
  ('2027-05-01', 'Hari Buruh Internasional'),
  ('2027-05-06', 'Kenaikan Yesus Kristus'),
  ('2027-05-17', 'Iduladha 1448 Hijriah'),
  ('2027-05-20', 'Hari Raya Waisak 2571 BE'),
  ('2027-06-01', 'Hari Lahir Pancasila'),
  ('2027-06-06', 'Tahun Baru Islam 1449 Hijriah'),
  ('2027-08-15', 'Maulid Nabi Muhammad SAW'),
  ('2027-08-17', 'Proklamasi Kemerdekaan'),
  ('2027-12-25', 'Kelahiran Yesus Kristus (Natal)'),
  ('2027-12-26', 'Isra Mikraj Nabi Muhammad SAW')
on conflict (tanggal) do update set nama = excluded.nama;


-- ---------------------------------------------------------------------
-- 2. Paket 12 porsi hanya diantar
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

  select * into v_op from public.paket_opsi where paket_id = v_pk.id and id = coalesce(p ->> 'opsi', 'm6');
  if not found then raise exception 'Pilihan porsi tidak ada di paket %', v_pk.nama; end if;

  if not (v_terima = any (v_pk.terima)) then
    raise exception 'Paket % tidak bisa dengan cara terima itu', v_pk.nama;
  end if;
  -- paket dua kali sehari (sarapan dan makan siang) hanya diantar kurir
  if v_op.sehari = 2 and v_terima <> 'antar' then
    raise exception 'Paket % porsi (sarapan dan makan siang) hanya bisa diantar kurir ke alamatmu', v_op.porsi;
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
