-- Bucket PRIVAT untuk tanda tangan dan stempel Wali Kota (Generator Undangan).
-- Dulu berkasnya di public/ (image.jpeg, stempel.png) sehingga bisa diunduh siapa
-- saja dari alamat aplikasi. Bucket privat tanpa kebijakan storage tidak bisa
-- dibaca kunci publik; hanya peladen (kunci layanan) yang membacanya, itu pun
-- hanya untuk pengguna masuk yang berwenang (api/room-booking?op=aset_ttd).
--
-- Setelah menjalankan SQL ini, unggah DUA berkas lewat Dashboard Supabase:
--   Storage → aset-ttd → Upload file
--     tanda-tangan.jpg   (tanda tangan Wali Kota)
--     stempel.png        (stempel)
-- Nama berkas harus persis seperti di atas.
INSERT INTO storage.buckets (id, name, public)
VALUES ('aset-ttd', 'aset-ttd', false)
ON CONFLICT (id) DO UPDATE SET public = false;
