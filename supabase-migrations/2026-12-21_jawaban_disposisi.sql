-- 2026-12-21 — Konfirmasi kehadiran pejabat yang ditunjuk mewakili pimpinan.
-- WA penunjukan memuat tautan /k/…; pejabat menekan "Ya, saya hadir" atau
-- menulis keterangan lain, dan jawabannya tercatat di sini (api/_disposisi.js,
-- op=konfirmasi_disposisi). Aman dijalankan berulang kali.
--
-- Tertutup bagi kunci publik (anon): hanya peladen yang membaca/menulis.
-- Jawaban sengaja tidak ditulis ke data agenda (jadwal.data), karena data
-- agenda disimpan ulang utuh dari perangkat pengguna dan dapat menimpanya.

CREATE TABLE IF NOT EXISTS jawaban_disposisi (
  kunci       TEXT PRIMARY KEY,           -- "<id agenda>:<wk|wwk>:<sidik pejabat>"
  agenda_id   TEXT NOT NULL,
  pim         TEXT NOT NULL,              -- wk | wwk
  sidik       TEXT NOT NULL,              -- sidik sebutan pejabat (lihat rujukanDisposisi)
  sebutan     TEXT,                       -- mis. "Sekda", untuk dibaca manusia
  jawaban     TEXT NOT NULL CHECK (jawaban IN ('hadir', 'lain')),
  keterangan  TEXT,
  waktu       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jawaban_disposisi_waktu_idx ON jawaban_disposisi (waktu);

ALTER TABLE jawaban_disposisi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON jawaban_disposisi FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
