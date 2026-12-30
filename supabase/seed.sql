-- DailyBite: data awal (dibuat dari desain/js/data.js).
-- Jalankan sekali setelah migrations/20261225000000_dasar.sql.
-- Semua isi ini bisa diubah nanti lewat Table Editor di Supabase.

insert into public.menu (id, nama, pendek, bahan, kkal, protein, karbo, lemak, kategori, tujuan, alergen, nabati, warna, lepas, isi, cerita, urutan) values
  ('ayam-madu', 'Ayam Panggang Madu & Nasi Merah', 'Ayam Panggang Madu', 'Dada ayam panggang herba, nasi merah, buncis, tomat ceri', 420, 36, 44, 10, array['tinggi'], array['otot', 'turun'], '{}'::text[], false, '#ffdcc4', 'ayam', array['Dada ayam tanpa kulit, 150 g', 'Nasi merah, 130 g', 'Buncis tumis bawang putih', 'Tomat ceri dan saus madu herba'], 'Dada ayam dipanggang dengan sedikit minyak, lalu diolesi madu di menit terakhir supaya manisnya pas dan tidak gosong.', 1),
  ('bowl-sambal-matah', 'Chicken Breast Sambal Matah Bowl', 'Sambal Matah Bowl', 'Dada ayam bakar, sambal matah, edamame, brokoli, nasi merah', 435, 36, 39, 15, array['tinggi', 'seimbang'], array['otot', 'jaga'], array['kedelai'], false, '#ffbe55', 'ayam', array['Dada ayam bakar, 140 g', 'Nasi merah, 110 g', 'Edamame dan brokoli kukus', 'Sambal matah segar'], 'Sambal matah diiris pagi hari dan ditaruh terakhir, jadi serai dan bawangnya masih renyah saat sampai di mejamu.', 2),
  ('beef-blackpepper', 'Beef Blackpepper & Brokoli', 'Beef Blackpepper', 'Has dalam sapi lada hitam, paprika, brokoli, nasi', 490, 38, 48, 16, array['tinggi'], array['otot'], array['kedelai'], false, '#201a17', 'brokoli', array['Has dalam sapi, 130 g', 'Nasi, 130 g', 'Paprika dan bawang bombai', 'Brokoli kukus'], 'Protein tertinggi di daftar menu. Cocok untuk hari latihan beban.', 3),
  ('ayam-bakar-tempe', 'Ayam Bakar, Tempe & Nasi Merah', 'Ayam Bakar Tempe', 'Ayam bakar kecap, tempe, tahu kuning, lalapan, sambal', 510, 37, 50, 18, array['tinggi'], array['otot'], array['kedelai'], false, '#ff7a14', 'ayam', array['Ayam bakar, 130 g', 'Nasi merah, 130 g', 'Tempe dan tahu kuning', 'Lalapan dan sambal terasi terpisah'], 'Rasa warung yang akrab, dengan takaran yang sudah ditimbang.', 4),
  ('dori-sambal-matah', 'Ikan Dori Sambal Matah', 'Dori Sambal Matah', 'Fillet dori, sambal matah, nasi, selada, jeruk nipis', 445, 32, 43, 16, array['tinggi', 'seimbang'], array['otot', 'jaga'], array['ikan'], false, '#cfe6b8', 'jeruk', array['Fillet dori, 150 g', 'Nasi, 120 g', 'Selada segar', 'Sambal matah dan jeruk nipis'], 'Dori berbalut tepung tipis, disiram sambal matah segar dan perasan jeruk nipis.', 5),
  ('tempe-teriyaki', 'Tempe Teriyaki Power Bowl', 'Tempe Teriyaki Bowl', 'Tempe panggang, alpukat, kale, acar timun, nasi merah', 390, 24, 42, 14, array['seimbang'], array['jaga', 'turun'], array['kedelai', 'kacang'], true, '#ffd08a', 'tempe', array['Tempe panggang teriyaki, 120 g', 'Nasi merah, 100 g', 'Alpukat setengah buah', 'Kale, brokoli, acar timun, wijen'], 'Tempe dipotong dadu dan dipanggang sampai pinggirnya renyah, lalu dibalut teriyaki rendah gula.', 6),
  ('salad-ayam-wijen', 'Salad Ayam Panggang Wijen', 'Salad Ayam Wijen', 'Ayam suwir panggang, romaine, tomat, telur, saus wijen', 340, 29, 20, 16, array['rendah'], array['turun'], array['telur', 'kacang'], false, '#e4f0cc', 'telur', array['Ayam suwir panggang, 120 g', 'Romaine dan bayam', 'Telur rebus dan tomat ceri', 'Saus wijen dalam cup terpisah'], 'Sausnya dipisah supaya daunnya tetap renyah sampai waktu makan.', 7),
  ('tofu-edamame', 'Tofu & Edamame Quinoa Bowl', 'Tofu Edamame Bowl', 'Tahu panggang rempah, edamame, quinoa, bayam, saus labu', 330, 21, 30, 14, array['rendah'], array['turun'], array['kedelai', 'kacang'], true, '#ffb083', 'edamame', array['Tahu panggang rempah, 130 g', 'Quinoa, 80 g', 'Edamame dan bayam', 'Saus labu dan biji labu'], 'Menu paling ringan, tetapi tetap mengenyangkan karena serat dan protein nabatinya tinggi.', 8)
on conflict (id) do nothing;

-- menu yang tetap dijual saat tanggal merah (kolom libur dibuat oleh migrasi 20261231000000_tanggal_merah.sql)
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'menu' and column_name = 'libur') then
    update public.menu set libur = true
    where id in ('ayam-madu', 'dori-sambal-matah', 'tempe-teriyaki', 'salad-ayam-wijen')
      and not exists (select 1 from public.menu where libur);
  end if;
end $$;

insert into public.harga (kunci, nilai, ket) values
  ('reguler', 25000, 'Menu satuan biasa'),
  ('tinggi', 32000, 'Menu satuan tinggi protein'),
  ('besar', 6000, 'Tambahan porsi besar, per porsi'),
  ('extra', 7000, 'Tambah protein, per porsi'),
  ('konsul', 49000, 'Konsultasi 30 menit')
on conflict (kunci) do nothing;

insert into public.paket (id, nama, untuk, ringkas, isi, terima, kategori_menu, boleh_tambah, urutan) values
  ('hemat', 'Hemat Kampus', 'Untuk mahasiswa', 'Makan siang seimbang, diambil bareng di titik kumpul kampus.', array['Menu seimbang, porsi reguler', 'Diambil di drop-point kampus', 'Daftar sekali dengan foto KTM'], array['kampus'], array['seimbang', 'rendah'], false, 1),
  ('work', 'Work Fit', 'Untuk pekerja', 'Makan siang sampai di kantor sebelum jam istirahat.', array['Menu seimbang dan rendah kalori', 'Diantar ke kantor atau rumah', 'Rotasi menu tiap minggu'], array['antar', 'gerai', 'kampus'], array['seimbang', 'rendah'], true, 2),
  ('fit', 'Fit Goal', 'Untuk yang rutin latihan', 'Protein 30 sampai 40 g di setiap porsi.', array['Menu tinggi protein', 'Bisa tambah porsi besar dan protein', 'Menu mengikuti target gizimu'], array['antar', 'gerai', 'kampus'], array['tinggi'], true, 3)
on conflict (id) do nothing;

insert into public.paket_opsi (paket_id, id, porsi, harga, label, ket, per, sehari) values
  ('hemat', 'm6', 6, 119000, 'Mingguan', '6 porsi, Senin sampai Sabtu', 'minggu', 1),
  ('work', 'm6', 6, 159000, 'Mingguan', '6 porsi, Senin sampai Sabtu', 'minggu', 1),
  ('work', 'b24', 24, 579000, 'Bulanan', '24 porsi, Senin sampai Sabtu', 'bulan', 1),
  ('fit', 'm6', 6, 189000, '6 porsi', 'Makan siang, Senin sampai Sabtu', 'minggu', 1),
  ('fit', 'm12', 12, 359000, '12 porsi', 'Sarapan dan makan siang, Senin sampai Sabtu', 'minggu', 2)
on conflict do nothing;

insert into public.titik (id, jenis, nama, alamat, jam, lat, lon, urutan) values
  ('dago', 'gerai', 'Gerai Dago', 'Jl. Ir. H. Juanda No. 112, Coblong', '07.00–20.00', -6.896, 107.613, 1),
  ('dipatiukur', 'gerai', 'Gerai Dipatiukur', 'Jl. Dipatiukur No. 48, Lebakgede', '07.00–20.00', -6.8915, 107.6165, 2),
  ('buahbatu', 'gerai', 'Gerai Buah Batu', 'Jl. Buah Batu No. 204, Turangga', '07.00–20.00', -6.9345, 107.6215, 3),
  ('itb', 'kampus', 'ITB', 'Gerbang Ganesha', '11.30–12.15', -6.8929, 107.6104, 4),
  ('unpad', 'kampus', 'Unpad Dipatiukur', 'Gerbang utama', '11.30–12.15', -6.8926, 107.6172, 5),
  ('telkom', 'kampus', 'Telkom University', 'Gerbang utama, Bojongsoang', '11.45–12.30', -6.974, 107.6303, 6)
on conflict (id) do nothing;

-- stok contoh untuk hari ini; admin mengisi ulang tiap pagi
insert into public.stok_gerai (titik_id, menu_id, sisa) values
  ('dago', 'ayam-madu', 5),
  ('dago', 'tempe-teriyaki', 4),
  ('dago', 'dori-sambal-matah', 2),
  ('dago', 'salad-ayam-wijen', 3),
  ('dipatiukur', 'bowl-sambal-matah', 3),
  ('dipatiukur', 'tofu-edamame', 2),
  ('dipatiukur', 'ayam-bakar-tempe', 4),
  ('buahbatu', 'beef-blackpepper', 4),
  ('buahbatu', 'ayam-madu', 3),
  ('buahbatu', 'salad-ayam-wijen', 2),
  ('buahbatu', 'bowl-sambal-matah', 2)
on conflict do nothing;

insert into public.ahli_gizi (id, nama, fokus, ket) values
  ('nadia', 'Nadia Larasati, S.Gz', 'Menurunkan berat badan', 'Pola makan pekerja aktif dan porsi seimbang tanpa rasa lapar.'),
  ('rizky', 'Rizky Mahendra, S.Gz', 'Nutrisi olahraga', 'Strategi protein dan pemulihan untuk latihan beban dan lari.'),
  ('aulia', 'Aulia Rahmadani, S.Gz', 'Pola makan nabati dan alergi', 'Menu pengganti yang aman dan tetap hemat untuk mahasiswa.')
on conflict (id) do nothing;

-- jam praktik: Senin sampai Jumat, 09.00, 11.00, 14.00, 16.30, 19.00
insert into public.jadwal_ahli (ahli_id, hari, jam)
select a.id, h, j::time
from public.ahli_gizi a, generate_series(1, 5) h, unnest(array['09:00', '11:00', '14:00', '16:30', '19:00']) j
on conflict do nothing;
