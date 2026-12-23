import { describe, it, expect } from "vitest";
import {
  susunKinerjaHarian, teksBot, rapikanAcara, hariKerja,
  // @ts-expect-error — modul JS tanpa berkas tipe
} from "../lib/kinerjaHarian.js";

// 2026-12-01 Selasa. Waktu riwayat alur dalam UTC; Wita = UTC+8.
const agenda = (o: object) => ({
  id: 1, tanggal: "2026-12-02", jam: "09:00", jamSelesai: "11.00", zona: "WITA",
  namaAcara: "Rapat Koordinasi Persiapan Hari Jadi", alur: "disetujui", personil: ["rina"],
  timeline: [
    { at: "2026-12-01T00:10:00Z", actor: "rk", action: "create", actor_role: "admin_rk" },
    { at: "2026-12-01T00:12:00Z", actor: "rk", action: "submit", actor_role: "admin_rk" },
    { at: "2026-12-01T01:05:00Z", actor: "ksp", action: "penugasan_personil", actor_role: "kasubbag_protokol" },
    { at: "2026-12-01T01:20:00Z", actor: "ksp", action: "forward_to_kabag", actor_role: "kasubbag_protokol" },
    { at: "2026-12-01T02:15:00Z", actor: "kabag", action: "publish", actor_role: "kabag" },
  ],
  ...o,
});
const susun = (jadwal: object[], username: string, role: string, opsi = {}) =>
  susunKinerjaHarian({ jadwal, pegawai: { username, nama: username, role }, bulan: "2026-12", opsi });

describe("aksi di aplikasi dari riwayat alur", () => {
  it("persetujuan Kabag memakai jam tombol ditekan (Wita)", () => {
    const { baris, rencanaAksi } = susun([agenda({})], "kabag", "kabag");
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({ tanggal: "2026-12-01", mulai: "10:15", selesai: "10:45", kuantitas: 1, ra: "persetujuan" });
    expect(rencanaAksi[0]).toMatchObject({ jenis: "Trajectory", target: 1, satuan: "Agenda", targetWaktu: 1 });
  });
  it("create dan submit agenda yang sama pada hari yang sama menjadi satu baris", () => {
    const { baris } = susun([agenda({})], "rk", "admin_rk");
    expect(baris).toHaveLength(1);
    expect(baris[0].aktivitas).toMatch(/mengajukan/);
  });
  it("Kasubbag mendapat dua rencana aksi: penugasan dan verifikasi", () => {
    const { rencanaAksi } = susun([agenda({ personil: [] })], "ksp", "kasubbag_protokol");
    expect(rencanaAksi.map((r: { kunci: string }) => r.kunci)).toEqual(["verifikasi", "penugasan"]);
  });
  it("aksi di luar bulan terpilih tidak dihitung", () => {
    const tl = [{ at: "2026-11-30T15:59:00Z", actor: "kabag", action: "publish", actor_role: "kabag" }];
    expect(susun([agenda({ timeline: tl })], "kabag", "kabag").baris).toHaveLength(0);
    const tl2 = [{ at: "2026-11-30T16:00:00Z", actor: "kabag", action: "publish", actor_role: "kabag" }];
    expect(susun([agenda({ timeline: tl2 })], "kabag", "kabag").baris[0].tanggal).toBe("2026-12-01");
  });
});

describe("penugasan lapangan", () => {
  it("memakai jam acara dan jam selesai", () => {
    const { baris } = susun([agenda({})], "rina", "staf");
    expect(baris[0]).toMatchObject({ tanggal: "2026-12-02", mulai: "09:00", selesai: "11:00", ra: "lapangan", satuan: "Kegiatan" });
  });
  it("tanpa jam selesai memakai durasi bawaan; zona WIB digeser ke Wita", () => {
    const { baris } = susun([agenda({ jamSelesai: "", zona: "WIB" })], "rina", "staf", { durasiLapangan: 90 });
    expect(baris[0]).toMatchObject({ mulai: "10:00", selesai: "11:30" });
  });
  it("agenda yang belum disetujui tidak dihitung", () => {
    expect(susun([agenda({ alur: "menunggu_kabag" })], "rina", "staf").baris).toHaveLength(0);
  });
});

describe("mode ringkas", () => {
  it("menggabungkan aktivitas sejenis dalam satu hari dengan kuantitas = jumlah agenda", () => {
    const dua = [agenda({ id: 1 }), agenda({ id: 2, namaAcara: "Upacara Hari Ibu", timeline: [{ at: "2026-12-01T05:00:00Z", actor: "kabag", action: "publish", actor_role: "kabag" }] })];
    const r1 = susun(dua, "kabag", "kabag");
    expect(r1.baris).toHaveLength(1);
    expect(r1.baris[0]).toMatchObject({ kuantitas: 2, mulai: "10:15", selesai: "11:15" });
    expect(r1.rencanaAksi[0].target).toBe(2);
    expect(susun(dua, "kabag", "kabag", { ringkas: false }).baris).toHaveLength(2);
  });
});

describe("lain-lain", () => {
  it("laporan bulanan non-trajectory di tiga hari kerja terakhir", () => {
    const { baris, rencanaAksi } = susun([], "kabag", "kabag", { laporanBulanan: true });
    expect(baris.map((b: { tanggal: string }) => b.tanggal)).toEqual(hariKerja("2026-12").slice(-3));
    expect(rencanaAksi[0]).toMatchObject({ jenis: "Non-Trajectory", target: 1, satuan: "Kegiatan" });
  });
  it("nama acara huruf besar dirapikan, singkatan tetap", () => {
    expect(rapikanAcara("RAPAT PARIPURNA XXI DPRD KOTA TARAKAN")).toBe("Rapat Paripurna XXI DPRD Kota Tarakan");
    expect(rapikanAcara("Rapat Koordinasi TPID")).toBe("Rapat Koordinasi TPID");
  });
  it("teks bot satu baris per progres", () => {
    const { baris } = susun([agenda({})], "kabag", "kabag");
    expect(teksBot(baris)).toBe("2026-12-01 | 10:15-10:45 | 1 | Menelaah dan menyetujui jadwal pimpinan pada kegiatan Rapat Koordinasi Persiapan Hari Jadi | 1");
  });
});
