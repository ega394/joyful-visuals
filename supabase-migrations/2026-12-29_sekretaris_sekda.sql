-- 2026-12-29 — Akun Sekretaris Sekda: mencatat siapa yang menjawab konfirmasi
-- kehadiran pejabat. Aman dijalankan berulang kali.
--
-- Sebelum dijalankan, aplikasi tetap berjalan seperti biasa; hanya tombol
-- jawaban di akun Sekretaris Sekda yang belum dapat menyimpan.

ALTER TABLE jawaban_disposisi ADD COLUMN IF NOT EXISTS oleh TEXT;   -- 'pejabat' | 'sekretaris'; kosong = pejabat
ALTER TABLE jawaban_disposisi ADD COLUMN IF NOT EXISTS akun TEXT;   -- username bila dijawab lewat akun aplikasi

NOTIFY pgrst, 'reload schema';
