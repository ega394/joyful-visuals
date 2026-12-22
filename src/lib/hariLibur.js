/**
 * src/lib/hariLibur.js — hari libur nasional dan cuti bersama ASN.
 *
 * Sumber: Keputusan Bersama Menteri Agama, Menteri Ketenagakerjaan, dan
 * Menteri PANRB Nomor 1205 Tahun 2026, Nomor 3 Tahun 2026, dan Nomor 2 Tahun
 * 2026 (18 hari libur nasional dan 8 hari cuti bersama 2027).
 *
 * PERBARUI SETIAP TAHUN setelah keputusan bersama tahun berikutnya terbit.
 * Tahun yang belum diisi dihitung dengan akhir pekan saja.
 */
export const LIBUR = new Set([
  // 2026 (sisa tahun berjalan)
  "2026-12-24", "2026-12-25",
  // 2027 — libur nasional
  "2027-01-01", "2027-01-05", "2027-02-06", "2027-03-08", "2027-03-10", "2027-03-11",
  "2027-03-26", "2027-03-28", "2027-05-01", "2027-05-06", "2027-05-17", "2027-05-20",
  "2027-06-01", "2027-06-06", "2027-08-15", "2027-08-17", "2027-12-25", "2027-12-26",
  // 2027 — cuti bersama
  "2027-02-05", "2027-03-09", "2027-03-12", "2027-03-15", "2027-03-25", "2027-05-18", "2027-05-19", "2027-12-24",
]);

export const hariLibur = (tgl) => LIBUR.has(tgl);
