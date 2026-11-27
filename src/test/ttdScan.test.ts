import { describe, it, expect } from "vitest";
// @ts-expect-error — modul JS tanpa berkas tipe
import { bolehTtdScan } from "../lib/ttdScan.js";

describe("tanda tangan scan Wali Kota di Generator Undangan", () => {
  it("Kabag, kedua Kasubbag, staf protokol, Admin RK, Admin Undangan, superadmin: boleh", () => {
    for (const role of ["kabag", "kasubbag_protokol", "kasubbag_komdokpim", "staf", "admin_rk", "admin_undangan", "superadmin"])
      expect(bolehTtdScan({ role, username: role })).toBe(true);
  });
  it("pramu tamu dan peran lain: tidak", () => {
    for (const role of ["pramu_tamu", "timkom", "walikota", "ajudan_walikota", "walpri", "mitra_kerja"])
      expect(bolehTtdScan({ role, username: role })).toBe(false);
    expect(bolehTtdScan(null)).toBe(false);
  });
  it("pramu tamu yang menjadi PLH Kasubbag Protokol: boleh selama berlaku", () => {
    expect(bolehTtdScan({ role: "pramu_tamu", username: "sri", plh_untuk: "kasubbag_protokol", plh_mulai: "2000-01-01", plh_selesai: "2999-12-31" })).toBe(true);
  });
});
