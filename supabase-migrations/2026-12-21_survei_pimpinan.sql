-- Survei Kepuasan Pimpinan atas Layanan Keprotokolan dan Komunikasi Pimpinan
-- (alat ukur IKU 1). Satu baris per triwulan per pimpinan.
--
--   periode    : "2027-T1" … (triwulan yang dinilai)
--   responden  : walikota | wakilwalikota
--   jawaban    : { "b1": 0–4, … "b17": 0–4 }  — 0 = TM (tidak menilai)
--   saran      : { "membantu": "…", "perbaiki": "…", "arahan": "…" }
--   sumber     : aplikasi (diisi pimpinan sendiri) | cetak (dimasukkan Kabag dari kuesioner kertas)
--
-- Formulir terbuka tanggal 1–15 bulan pertama triwulan berikutnya
-- (src/lib/surveiPimpinan.js). Dibaca dan ditulis hanya oleh peladen
-- (api/_surveiPimpinan.mjs) dengan kunci layanan; RLS aktif tanpa kebijakan
-- sehingga tertutup bagi kunci publik.
--
-- Aman dijalankan berulang.

create table if not exists public.survei_pimpinan (
  periode       text not null check (periode ~ '^[0-9]{4}-T[1-4]$'),
  responden     text not null check (responden in ('walikota', 'wakilwalikota')),
  jawaban       jsonb not null,
  saran         jsonb,
  sumber        text not null default 'aplikasi' check (sumber in ('aplikasi', 'cetak')),
  username      text,
  diinput_oleh  text,
  dikirim_at    timestamptz not null default now(),
  diubah_at     timestamptz,
  primary key (periode, responden)
);

alter table public.survei_pimpinan enable row level security;

notify pgrst, 'reload schema';

-- Pemeriksaan sesudah dijalankan (harus 1 baris, rowsecurity = true):
-- select tablename, rowsecurity from pg_tables
--  where schemaname = 'public' and tablename = 'survei_pimpinan';
