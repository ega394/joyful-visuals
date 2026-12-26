-- 2026-12-26 — Data hanya lewat peladen (tahap 2 dari 2)
--
-- Jalankan 1-2 hari kerja sesudah tahap 1, setelah semua perangkat pernah
-- membuka versi baru. Mulai saat itu sandi disimpan dalam bentuk baru setiap
-- kali pemiliknya masuk, dan cara masuk versi lama ditutup. Perangkat yang
-- belum pernah membuka versi baru diminta memasukkan sandi satu kali.
-- Aman dijalankan berulang. Berlaku paling lama 5 menit kemudian.

insert into public.pengaturan_aplikasi (kunci, nilai, diubah_oleh, diubah_pada)
select 'akses_peladen', '{"tahap": 2}', 'migrasi', now()
 where exists (select 1 from public.pengaturan_aplikasi where kunci = 'akses_peladen_catatan')
on conflict (kunci) do nothing;

-- Hasil yang diharapkan: "sudah berlaku". Bila "belum", jalankan tahap 1 dahulu.
select case when exists (select 1 from public.pengaturan_aplikasi where kunci = 'akses_peladen')
            then 'sudah berlaku' else 'belum' end as tahap_2;
