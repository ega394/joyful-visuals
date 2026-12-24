import { describe, it, expect, beforeEach } from "vitest";
// @ts-expect-error — modul JS tanpa berkas tipe
import { agendaTerdekat, saringRentang, pekanIni, tanggalPanjang, kelompokkanMenu, bacaTampilan, simpanTampilan } from "../lib/agendaStaf.js";

const ev = (id: string, tanggal: string, jam: string, jamSelesai = "") => ({ id, tanggal, jam, jamSelesai });
const id = (l: { id: string }[]) => l.map((e) => e.id).join();
// Rabu 23 Des 2026 pukul 12.00 WITA
const KINI = Date.parse("2026-12-23T04:00:00Z");

describe("Agenda terdekat", () => {
  const pagi = ev("pagi", "2026-12-23", "08:00", "09:00"), sore = ev("sore", "2026-12-23", "15:00", "16:00");
  const esok = ev("esok", "2026-12-24", "09:00"), jumat = ev("jumat", "2026-12-25", "09:00"), lalu = ev("lalu", "2026-12-20", "09:00");

  it("hari ini dan besok saja; yang sudah selesai di bawah", () => {
    const a = agendaTerdekat([jumat, esok, pagi, sore, lalu], KINI);
    expect(id(a.hariIni)).toBe("sore,pagi");
    expect(id(a.besok)).toBe("esok");
    expect(a.berikut).toEqual([]);
  });
  it("besok kosong: tanggal terdekat berikutnya ikut tampil", () => {
    const a = agendaTerdekat([ev("sabtu", "2026-12-26", "08:00"), jumat, sore], KINI);
    expect(a.tglBerikut).toBe("2026-12-25");
    expect(id(a.berikut)).toBe("jumat");
  });
  it("pergantian hari memakai WITA", () => {
    expect(id(agendaTerdekat([esok], Date.parse("2026-12-23T16:30:00Z")).hariIni)).toBe("esok");
  });
  it("mencari dari layar awal menjangkau seluruh agenda", () => {
    const semua = [lalu, sore, jumat];
    expect(id(saringRentang(semua, { rentang: "dekat", mencari: true }, KINI))).toBe("lalu,sore,jumat");
    expect(id(saringRentang(semua, { rentang: "dekat" }, KINI))).toBe("sore,jumat");
  });
  it("saringan lain", () => {
    const semua = [lalu, pagi, sore, esok, jumat];
    expect(id(saringRentang(semua, { rentang: "besok" }, KINI))).toBe("esok");
    expect(id(saringRentang(semua, { rentang: "minggu" }, KINI))).toBe("pagi,sore,esok,jumat");
    expect(id(saringRentang(semua, { rentang: "tanggal", tanggal: "2026-12-20" }, KINI))).toBe("lalu");
    expect(id(saringRentang(semua, { rentang: "antara", dari: "2026-12-24" }, KINI))).toBe("esok,jumat");
    expect(saringRentang(semua, { rentang: "semua" }, KINI)).toHaveLength(5);
  });
  it("hari Minggu masih termasuk pekan yang sedang berjalan", () => {
    expect(pekanIni(Date.parse("2026-12-27T04:00:00Z"))).toEqual({ dari: "2026-12-21", sampai: "2026-12-27" });
    expect(tanggalPanjang("2026-12-24")).toBe("Kamis, 24 Desember");
  });
});

describe("Menu dan pilihan tampilan", () => {
  beforeEach(() => localStorage.clear());
  it("dikelompokkan tanpa ada tombol yang hilang", () => {
    const k = kelompokkanMenu([{ label: "a", kelompok: "Kinerja" }, { label: "b" }, { label: "c", kelompok: "Laporan" }, { label: "d", kelompok: "Lain" }, { label: "e", kelompok: "Pekerjaan" }]);
    expect(k.map((x: { judul: string; isi: { label: string }[] }) => x.judul + ":" + x.isi.map((i) => i.label).join())).toEqual(["Pekerjaan:e", "Laporan:c", "Kinerja:a", "Alat:b,d"]);
  });
  it("pilihan timeline diingat, bawaannya kartu", () => {
    expect(bacaTampilan()).toBe("cards");
    simpanTampilan("timeline");
    expect(bacaTampilan()).toBe("timeline");
  });
});
