-- 2026-12-20 — Buku Pejabat: nomor WA pejabat yang dapat ditunjuk mewakili
-- pimpinan, untuk WA otomatis penunjukan/pembatalan disposisi kehadiran
-- (api/_disposisi.js). Aman dijalankan berulang kali.
--
-- Nomor WA pejabat adalah data pribadi: tabel ini TERTUTUP bagi kunci publik
-- (anon). Tidak ada kebijakan RLS sama sekali, sehingga hanya peladen dengan
-- kunci layanan yang dapat membaca dan menulis. Aplikasi mengubahnya lewat
-- /api/whatsapp?op=buku_pejabat_simpan (Kabag, Kasubbag Protokol, superadmin).

CREATE TABLE IF NOT EXISTS buku_pejabat (
  kunci        TEXT PRIMARY KEY,          -- sebutan huruf kecil, untuk pencocokan
  sebutan      TEXT NOT NULL,             -- persis seperti pilihan perwakilan, mis. "Asisten I"
  nama         TEXT,                      -- nama pejabat (opsional), untuk sapaan
  nomor        TEXT,                      -- 62xxxxxxxxxx
  aktif        BOOLEAN NOT NULL DEFAULT TRUE,
  urutan       INT NOT NULL DEFAULT 0,
  diubah_oleh  TEXT,
  diubah_pada  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE buku_pejabat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON buku_pejabat FROM anon, authenticated;

-- Pencarian status kiriman disposisi di wa_log (rujukan "dsp:…").
CREATE INDEX IF NOT EXISTS wa_log_rujukan_idx ON wa_log (rujukan);

-- Antrean masa tenang: satu baris per agenda yang kabar disposisinya
-- menunggu (perubahan terakhir + jeda). Disapu peladen; tertutup bagi anon.
CREATE TABLE IF NOT EXISTS antrean_disposisi (
  id           TEXT PRIMARY KEY,          -- id agenda (jadwal.id)
  jatuh_tempo  TIMESTAMPTZ NOT NULL
);
ALTER TABLE antrean_disposisi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON antrean_disposisi FROM anon, authenticated;
