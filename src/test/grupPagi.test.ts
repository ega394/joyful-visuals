import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { teksPimpinanKartu } from "../lib/disposisi.js";

const require = createRequire(import.meta.url);
const { susunPesanGrup, teksPimpinan, bacaDaftarFonnte, simpanSetelan } = require("../../api/_grupPagi.js");

const ev = (x: Record<string, unknown>) => ({ alur: "disetujui", tanggal: "2026-12-16", ...x });

describe("agenda pagi ke grup WhatsApp", () => {
  it("menyusun agenda hari ini berurutan jam, tanpa agenda hari lain atau yang belum disetujui", () => {
    const p = susunPesanGrup([
      ev({ namaAcara: "Rapat Siang", jam: "13:00", lokasi: "Ruang Rapat", untukPimpinan: ["wakilwalikota"] }),
      ev({ namaAcara: "Upacara", jam: "08:00", jamSelesai: "09:00", lokasi: "Lapangan", untukPimpinan: ["walikota"], pakaian: "PDU" }),
      ev({ namaAcara: "Besok", jam: "08:00", tanggal: "2026-12-17" }),
      ev({ namaAcara: "Belum Disetujui", jam: "10:00", alur: "menunggu_kabag" }),
    ], "2026-12-16", { bagian: "Bagian Umum" });
    expect(p).toContain("*AGENDA PIMPINAN HARI INI*\nRabu, 16 Desember 2026 | 2 kegiatan");
    expect(p.indexOf("*1. Upacara*")).toBeLessThan(p.indexOf("*2. Rapat Siang*"));
    expect(p).toContain("🕐 08:00 – 09:00 WITA\n📍 Lapangan\n👤 Wali Kota\n👔 PDU");
    expect(p).not.toContain("Besok");
    expect(p).not.toContain("Belum Disetujui");
    expect(p).toContain("_Bagian Umum_\n_Setda Kota Tarakan_");
    expect(p).not.toContain("Uji coba");
  });

  it("hari tanpa agenda: dilewati, kecuali kirim uji", () => {
    expect(susunPesanGrup([], "2026-12-16")).toBeNull();
    const uji = susunPesanGrup([], "2026-12-16", { uji: true });
    expect(uji).toContain("Uji coba");
    expect(uji).toContain("Belum ada agenda pimpinan");
  });

  it("baris pimpinan sama dengan kartu agenda (src/lib/disposisi.js)", () => {
    const kasus = [
      { untukPimpinan: ["walikota"] },
      { untukPimpinan: ["walikota"], statusWK: "diwakilkan", perwakilanWK: "Sekda" },
      { untukPimpinan: ["walikota", "wakilwalikota"], statusWWK: "tidak_hadir" },
      { untukPimpinan: ["walikota"], delegasiKeWWK: true, besertaIstriWWK: true },
      { untukPimpinan: ["walikota"], delegasiKeWWK: true, statusWWK: "diwakilkan", perwakilanWWK: "Asisten I" },
      { untukPimpinan: ["wakilwalikota"], statusWWK: "diwakilkan", perwakilanWWK: "Perwakilan WWK" },
      { untukPimpinan: [] },
    ];
    for (const k of kasus) expect(teksPimpinan(k)).toBe(teksPimpinanKartu(k));
  });

  it("membaca daftar grup Fonnte dan membuang ID yang bukan grup", () => {
    expect(bacaDaftarFonnte({ status: true, data: [
      { id: "120363012345678901@g.us", name: "Prokopim" },
      { id: "6281234567890@s.whatsapp.net", name: "Bukan grup" },
      { id: "1234567890-1600000000@g.us", subject: "Grup Lama" },
    ] })).toEqual([
      { id: "120363012345678901@g.us", nama: "Prokopim" },
      { id: "1234567890-1600000000@g.us", nama: "Grup Lama" },
    ]);
    expect(bacaDaftarFonnte({ status: false })).toEqual([]);
  });

  it("menolak setelan yang tidak sah sebelum menyimpan", async () => {
    await expect(simpanSetelan({ aktif: true, id: "" })).rejects.toThrow(/Pilih grup/);
    await expect(simpanSetelan({ aktif: true, id: "6281234567890" })).rejects.toThrow(/tidak sah/);
  });
});
