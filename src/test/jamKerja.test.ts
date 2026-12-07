import { describe, it, expect } from "vitest";
import {
  hitungPenugasan, mingguKerja, penanda, rekapBulan, daftarBulan, HADIR_MINGGU,
  // @ts-expect-error — modul JS tanpa berkas tipe
} from "../lib/jamKerja.js";

// 2026-08-03 Senin, 2026-08-07 Jumat, 2026-08-08 Sabtu, 2026-08-09 Minggu
const ev = (o: object) => ({ alur: "disetujui", tanggal: "2026-08-03", jam: "09:00", jamSelesai: "11:00", personil: ["rina"], ...o });
const h = (o: object) => { const r = hitungPenugasan(ev(o)); return [Math.round(r.jam * 100) / 100, Math.round(r.luar * 100) / 100]; };

describe("jam satu penugasan (durasi + 1 jam sebelum + 1 jam sesudah)", () => {
  it("acara pagi di hari kerja: seluruhnya di dalam jam dinas", () => { expect(h({})).toEqual([4, 0]); });
  it("acara malam: seluruhnya di luar jam dinas", () => { expect(h({ jam: "19:30", jamSelesai: "22:00" })).toEqual([4.5, 4.5]); });
  it("Senin–Kamis sampai 17.00: lewat 17.00 dihitung di luar", () => { expect(h({ jam: "16:00", jamSelesai: "" })).toEqual([3, 1]); });
  it("Jumat dinas sampai 11.00", () => {
    expect(h({ tanggal: "2026-08-07", jam: "14:00", jamSelesai: "15:00" })).toEqual([3, 3]);
    expect(h({ tanggal: "2026-08-07", jam: "10:00", jamSelesai: "11:00" })).toEqual([3, 1]);
  });
  it("akhir pekan seluruhnya di luar jam dinas", () => { expect(h({ tanggal: "2026-08-08" })).toEqual([4, 4]); });
  it("sebelum 07.30 dihitung di luar", () => { expect(h({ jam: "07:00", jamSelesai: "08:00" })).toEqual([3, 1.5]); });
  it("acara malam yang selesai lewat tengah malam", () => { expect(h({ tanggal: "2026-08-16", jam: "23:00", jamSelesai: "00:30" })).toEqual([3.5, 3.5]); });
  it("acara di zona WIB dikonversi ke Wita", () => {
    // 15.00–16.00 WIB = 16.00–17.00 Wita → jendela 15.00–18.00 Wita → 1 jam di luar
    expect(h({ zona: "WIB", jam: "15:00", jamSelesai: "16:00" })).toEqual([3, 1]);
  });
  it("tanpa jam: tidak dihitung", () => { expect(hitungPenugasan(ev({ jam: "" }))).toBeNull(); });
});

describe("minggu kerja dan penanda", () => {
  it("hari Senin–Jumat ÷ 5, dipotong sampai hari ini", () => {
    expect(mingguKerja("2026-08")).toBe(4.2);
    expect(mingguKerja("2026-08", "2026-08-07")).toBe(1);
  });
  it("jam hadir dinas 39,5 jam per minggu", () => { expect(HADIR_MINGGU).toBe(39.5); });
  it("penanda menurut jam kerja nyata per minggu", () => {
    expect(penanda(37.5)).toBe("wajar");
    expect(penanda(37.6)).toBe("perhatian");
    expect(penanda(39.5)).toBe("perhatian");
    expect(penanda(44.9)).toBe("perhatian");
    expect(penanda(45)).toBe("berlebih");
  });
  it("daftar bulan lintas tahun", () => { expect(daftarBulan("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]); });
});

describe("rekap satu bulan", () => {
  const users = [
    { username: "rina", nama: "Rina", role: "staf" },
    { username: "agus", nama: "Agus", role: "timkom" },
    { username: "kabag", nama: "Kabag", role: "kabag" },
    { username: "rk", nama: "Admin RK", role: "admin_rk" },
    { username: "lama", nama: "Lama", role: "staf", disabled: true },
  ];
  const events = [
    ev({ personil: ["rina", "rina", "kabag"] }),                              // pagi: 4 jam, 0 luar
    ev({ tanggal: "2026-08-08", personil: ["rina", "agus"] }),               // Sabtu: 4 jam luar
    ev({ tanggal: "2026-08-10", jam: "19:00", jamSelesai: "21:00", personil: ["rina"] }),  // malam: 4 jam luar
    ev({ tanggal: "2026-08-11", alur: "menunggu_kabag", personil: ["rina"] }),             // belum disetujui
    ev({ tanggal: "2026-08-20", personil: ["rina"] }),                       // belum terjadi
    ev({ tanggal: "2026-07-31", personil: ["rina"] }),                       // bulan lain
    ev({ tanggal: "2026-08-04", personil: ["rk"] }),                         // Admin RK: dihitung sebagai staf
  ];
  const r = rekapBulan(events, users, "2026-08", "2026-08-14");
  it("hanya staf, pramu tamu, timkom yang aktif; agenda disetujui yang sudah lewat", () => {
    expect(r.orang.map((o: any) => o.user.username)).toEqual(["rina", "agus", "rk"]);
    const rina = r.orang[0];
    expect(rina.jumlah).toBe(3);
    expect(rina.jam).toBe(12);
    expect(rina.luar).toBe(8);
  });
  it("kerja nyata per minggu = 39,5 + luar ÷ minggu kerja, beserta penanda", () => {
    expect(r.minggu).toBe(2);                    // 3–14 Agustus: 10 hari kerja
    const rina = r.orang[0];
    expect(rina.luarMinggu).toBe(4);
    expect(rina.kerjaMinggu).toBe(43.5);
    expect(rina.lebihMinggu).toBe(6);
    expect(rina.penanda).toBe("perhatian");     // 43,5 jam/minggu
    expect(r.orang.find((o: any) => o.user.username === "rk").penanda).toBe("perhatian");   // 39,5: di atas 37,5
  });
});
