import { describe, it, expect } from "vitest";
import { jamKerjaAntara, tambahJamKerja, kurangiJamKerja, tingkatUrgensi, urgensi, bolehDiambilAlih } from "../lib/urgensi.js";
import { LIBUR } from "../lib/hariLibur.js";
import { teksTenggat } from "../components/TandaUrgensi.jsx";
import { kegiatanMendadak, rekapKomunikasi } from "../lib/indikatorKinerja.js";

const w = (s: string) => Date.parse(s + ":00+08:00");
const iso = (s: string) => new Date(w(s)).toISOString();

describe("jam kerja dan hari libur", () => {
  it("17 libur nasional dan 8 cuti bersama 2026", () => {
    expect([...LIBUR].filter((d) => d.startsWith("2026"))).toHaveLength(25);
  });
  it("18 libur nasional dan 8 cuti bersama 2027", () => {
    expect([...LIBUR].filter((d) => d.startsWith("2027"))).toHaveLength(26);
  });
  it("melewati malam, Jumat siang, akhir pekan, dan hari libur", () => {
    expect(jamKerjaAntara(w("2027-01-15T20:00"), w("2027-01-18T09:00"))).toBe(1.5);
    expect(jamKerjaAntara(w("2027-01-04T16:00"), w("2027-01-06T08:30"))).toBe(2); // 5 Jan libur
    expect(tambahJamKerja(w("2027-01-15T10:00"), 4)).toBe(w("2027-01-18T10:30"));
    expect(tambahJamKerja(w("2027-01-11T09:00"), 4)).toBe(w("2027-01-11T13:00"));
    expect(tambahJamKerja(w("2027-01-16T09:00"), 4)).toBe(w("2027-01-18T11:30"));
  });
});

describe("mundur dalam jam kerja", () => {
  it.each([
    ["2027-01-13T10:00", "2027-01-12T07:30", 12],   // Rabu 2,5 + Selasa 9,5
    ["2027-01-13T19:30", "2027-01-12T14:30", 12],   // acara malam: Rabu penuh 9,5
    ["2027-01-18T09:00", "2027-01-14T10:00", 12],   // Senin 1,5 + Jumat 3,5 + Kamis 7
    ["2027-01-16T10:00", "2027-01-13T16:00", 14],   // Sabtu 0 + Jumat 3,5 + Kamis 9,5 + Rabu 1
    ["2027-01-06T08:30", "2027-01-04T16:00", 2],    // 5 Januari libur
  ])("%s → %s", (b, a, jam) => {
    expect(kurangiJamKerja(w(b), jam)).toBe(w(a));
    expect(jamKerjaAntara(w(a), w(b))).toBe(jam);
  });
});

describe("tingkat urgensi JT-02 — contoh dalam juknis", () => {
  it.each([
    ["2027-01-11T10:00", "2027-01-14T09:00", "biasa"],
    ["2027-01-12T14:00", "2027-01-13T10:00", "mendesak"],
    ["2027-01-13T07:30", "2027-01-13T13:00", "segera"],
    ["2027-01-15T20:00", "2027-01-18T09:00", "mendesak"],
  ])("%s → %s = %s", (a, b, t) => expect(tingkatUrgensi(w(a), w(b))).toBe(t));
});

describe("batas keputusan tiap meja", () => {
  const ev = (extra: object) => ({ id: 1, tanggal: "2027-01-13", jam: "10:00", zona: "WITA", ...extra });
  it("mendesak: 2 jam per meja; Kabag boleh mengambil alih sesudah 1 jam", () => {
    const e = ev({ alur: "menunggu_kasubbag", timeline: [{ action: "submit", at: iso("2027-01-12T14:00") }] });
    expect(urgensi(e, "jadwal", w("2027-01-12T14:30"))).toMatchObject({ tingkat: "mendesak", tenggat: w("2027-01-12T16:00"), lewat: false, ambilAlih: false });
    expect(bolehDiambilAlih(e, w("2027-01-12T15:00"))).toBe(true);
    const k = ev({ alur: "menunggu_kabag", timeline: [...e.timeline, { action: "forward_to_kabag", at: iso("2027-01-12T15:30") }] });
    expect(urgensi(k, "jadwal", w("2027-01-12T18:00"))).toMatchObject({ tenggat: w("2027-01-12T17:30"), lewat: true, ambilAlih: false });
  });
  it("segera: satu jam sejak diajukan dan langsung boleh diambil alih", () => {
    const e = ev({ alur: "menunggu_kasubbag", timeline: [{ action: "submit", at: iso("2027-01-13T07:30") }] });
    expect(urgensi(e, "jadwal", w("2027-01-13T07:31"))).toMatchObject({ tingkat: "segera", tenggat: w("2027-01-13T08:30"), ambilAlih: true });
  });
  it("pembatalan dan usulan dihitung dari saat diajukan, bukan dari pengajuan awal", () => {
    const e = ev({ alur: "disetujui", alurHapus: "menunggu_kabag", timeline: [
      { action: "submit", at: iso("2027-01-01T09:00") },
      { action: "batal_diajukan", at: iso("2027-01-12T09:00") }, { action: "batal_diteruskan", at: iso("2027-01-12T10:00") }] });
    expect(urgensi(e, "jadwal")).toBeNull();
    expect(urgensi(e, "batal", w("2027-01-12T11:00"))).toMatchObject({ tingkat: "mendesak", tenggat: w("2027-01-12T12:00") });
  });
  it("data lama tanpa catatan waktu atau tanpa jam tidak diberi tanda", () => {
    expect(urgensi(ev({ alur: "menunggu_kabag" }))).toBeNull();
    expect(urgensi({ ...ev({ alur: "menunggu_kabag", timeline: [{ action: "forward_to_kabag", at: iso("2027-01-12T09:00") }] }), jam: "" })).toBeNull();
  });
  it("teks tenggat ringkas", () => {
    expect(teksTenggat(w("2027-01-12T14:30"), w("2027-01-12T09:00"))).toBe("14.30 WITA");
    expect(teksTenggat(w("2027-01-18T10:30"), w("2027-01-15T10:00"))).toBe("Sen 18 Jan, 10.30 WITA");
  });
});

describe("kegiatan mendadak: agenda masuk kurang dari 24 jam kerja", () => {
  // Rabu 13 Jan 2027 10.00: 2,5 (Rabu) + 9,5 (Selasa) + 9,5 (Senin) + 2,5 (Jumat) → Jumat 8 Jan 08.30.
  const ev = (id: number, masuk: string, sah: string | null, tanggal = "2027-01-13") => ({
    id, alur: "disetujui", tanggal, jam: "10:00", zona: "WITA", jenisKegiatan: "Sambutan", untukPimpinan: ["walikota"], statusWK: "diwakilkan",
    timeline: [{ action: "create", at: iso(masuk) }], sambutanSah: !!sah, sambutanSelesaiAt: sah ? iso(sah) : null });
  it("dihitung dari saat pertama masuk, untuk semua periode", () => {
    expect(kegiatanMendadak(ev(1, "2027-01-08T08:31", null))).toBe(true);
    expect(kegiatanMendadak(ev(1, "2027-01-08T08:30", null))).toBe(false);
    expect(kegiatanMendadak(ev(1, "2026-10-13T10:00", null, "2026-10-14"))).toBe(true);
    expect(kegiatanMendadak({ ...ev(1, "2027-01-12T10:00", null), timeline: [] } as never)).toBe(false);
    expect(kegiatanMendadak({ ...ev(1, "2027-01-12T10:00", null), jam: "" })).toBe(false);
    const lambatDisetujui = ev(1, "2027-01-05T10:00", null); lambatDisetujui.timeline.push({ action: "publish", at: iso("2027-01-12T10:00") });
    expect(kegiatanMendadak(lambatDisetujui)).toBe(false);
  });
  it("naskahnya di luar rumus, dan nilai dengan pengecualian maupun tanpa dilaporkan", () => {
    const r = rekapKomunikasi([ev(1, "2027-01-04T10:00", "2027-01-12T07:30"), ev(2, "2027-01-12T10:00", null), ev(3, "2027-01-11T12:00", "2027-01-11T15:00")],
      { dari: "2027-01-01", sampai: "2027-01-31", sekarang: w("2027-01-20T10:00") });
    expect(r.sambutan).toMatchObject({ tepat: 1, terlambat: 0, mendadak: 2, persen: 100 });
    expect(r.mendadak).toMatchObject({ kegiatan: 2, dari: 3, porsi: 66.7, naskah: 2, tepat: 1, terlambat: 1, persenTermasuk: 66.7 });
  });
});
