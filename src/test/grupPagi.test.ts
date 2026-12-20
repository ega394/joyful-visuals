import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { teksRekapWA, labelHari } from "../lib/rekapWA.js";
import { urutAcara } from "../lib/zona.js";

const require = createRequire(import.meta.url);
const grup = require("../../api/_grupPagi.js");
const { susunPesanGrup, bacaDaftarFonnte, simpanSetelan, catatanRekap } = grup;

const ev = (x: Record<string, unknown>) => ({ alur: "disetujui", tanggal: "2026-12-16", ...x });
const CONTOH = [
  ev({ namaAcara: "Rapat Siang", jam: "13:00", lokasi: "Ruang Rapat", penyelenggara: "Bappeda", untukPimpinan: ["wakilwalikota"], statusWWK: "hadir", besertaIstriWWK: true }),
  ev({ namaAcara: "Upacara", jam: "08:00", jamSelesai: "09:00", lokasi: "Lapangan", untukPimpinan: ["walikota"] }),
  ev({ namaAcara: "Zoom Pusat", jam: "09:00", zona: "WIB", untukPimpinan: ["walikota"], statusWK: "diwakilkan", perwakilanWK: "Sekda" }),
  ev({ namaAcara: "Delegasi", jam: "10:00", untukPimpinan: ["walikota"], delegasiKeWWK: true, statusWWK: "tidak_hadir" }),
  ev({ namaAcara: "Tanpa Pimpinan", jam: "11:00", untukPimpinan: [] }),
  ev({ namaAcara: "Disembunyikan", jam: "12:00", tersembunyi: true }),
  ev({ namaAcara: "Besok", jam: "08:00", tanggal: "2026-12-17" }),
  ev({ namaAcara: "Belum Disetujui", jam: "10:00", alur: "menunggu_kabag" }),
];

const WAKTU = Date.parse("2026-12-15T21:03:00Z");

describe("agenda pagi ke grup WhatsApp = Rekap WA hari ini", () => {
  it("sama persis dengan teks salin menu Rekap WA", () => {
    const pub = CONTOH.filter((e) => e.tanggal === "2026-12-16" && e.alur === "disetujui" && !e.tersembunyi).sort(urutAcara);
    const diApp = teksRekapWA(pub, { label: labelHari("2026-12-16"), bagianSingkat: "Bagian Umum", waktu: WAKTU });
    const kaki = "_Disiapkan oleh Bagian Umum Setda Kota Tarakan_";
    const keGrup = susunPesanGrup(CONTOH, "2026-12-16", { bagianSingkat: "Bagian Umum", waktu: WAKTU })!;
    // Sama persis dengan Rekap WA, termasuk catatan di atas baris penutup.
    expect(keGrup).toBe(diApp);
    expect(diApp).toContain(catatanRekap("Bagian Umum", WAKTU) + "\n\n" + kaki);
    // 2026-12-15T21:03Z = Rabu 16 Desember pukul 05.03 WITA
    expect(diApp).toContain("_Dikirim: Rabu, 16 Desember 2026 pukul 05.03 WITA_");
    // 2026-12-15T21:03Z = Rabu 16 Desember 05.03 WITA
    expect(diApp).toContain("_Dikirim: Rabu, 16 Desember 2026 pukul 05.03 WITA_");
    expect(keGrup).toContain("*acuan penugasan mewakili Pimpinan* dan dimonitor oleh Bagian Umum Setda Kota Tarakan");
    expect(keGrup).toContain("berlaku sesuai keadaan pada saat pesan ini dikirimkan dan *dapat berubah sewaktu-waktu*");
    expect(keGrup).not.toContain("Ajudan");
    expect(diApp).toContain("*AGENDA KEGIATAN PIMPINAN*\n*Rabu, 16 Desember 2026*");
    expect(diApp.indexOf("Upacara")).toBeLessThan(diApp.indexOf("Zoom Pusat"));
    expect(diApp).toContain("✅ Wali Kota _diwakili oleh Sekda_");
    expect(diApp).toContain("✅ Wakil Wali Kota _beserta Istri_");
    expect(diApp).not.toContain("Disembunyikan");
    expect(diApp).not.toContain("Besok");
    expect(diApp).not.toContain("Belum Disetujui");
    expect(diApp.endsWith("_Disiapkan oleh Bagian Umum Setda Kota Tarakan_")).toBe(true);
  });

  it("label tanggal sama dengan format aplikasi (getHari + fmt id-ID)", () => {
    const fmt = new Date("2026-12-16T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    expect(labelHari("2026-12-16")).toBe("Rabu, " + fmt);
  });

  it("salinan peladen sama dengan versi aplikasi untuk rentang tanggal tunggal", () => {
    const pub = CONTOH.slice(0, 5);
    expect(grup.teksRekapWA(pub, { label: "X", bagianSingkat: "B", waktu: WAKTU })).toBe(teksRekapWA(pub, { label: "X", bagianSingkat: "B", waktu: WAKTU }));
  });

  it("hari tanpa agenda: dilewati, kecuali kirim uji", () => {
    expect(susunPesanGrup([], "2026-12-16")).toBeNull();
    const uji = susunPesanGrup([], "2026-12-16", { uji: true });
    expect(uji).toContain("Uji coba");
    expect(uji).toContain("Belum ada agenda pimpinan");
    expect(susunPesanGrup(CONTOH, "2026-12-16", { uji: true })!.startsWith("🧪 _Uji coba kirim otomatis_\n\n*AGENDA KEGIATAN PIMPINAN*")).toBe(true);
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

  it("jam kirim: bawaan 06.30, pilihan lain divalidasi, dan setiap pilihan punya cron", async () => {
    expect(grup.JAM_BAWAAN).toBe("06:30");
    expect(grup.jamSetelan(null)).toBe("06:30");
    expect(grup.jamSetelan({ jam: "07:00" })).toBe("07:00");
    expect(grup.jamSetelan({ jam: "09:00" })).toBe("06:30");
    await expect(simpanSetelan({ aktif: true, id: "120363012345678901@g.us", jam: "09:00" })).rejects.toThrow(/Jam kirim/);
    const vercel = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../vercel.json"), "utf8"));
    for (const j of grup.JAM_PILIHAN) {
      const [h, m] = j.split(":").map(Number);
      const utc = ((h - 8 + 24) % 24);
      const c = vercel.crons.find((x: { path: string }) => x.path === "/api/notif-cron?type=grup&jam=" + j.replace(":", ""));
      expect(c, j).toBeTruthy();
      expect(c.schedule).toBe(m + " " + utc + " * * *");
    }
  });
});
