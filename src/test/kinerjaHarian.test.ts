import { describe, it, expect } from "vitest";
import {
  susunKinerjaHarian, teksBot, rapikanAcara, hariKerja, csvBot, sudahTerlaksana,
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

describe("supervisi lapangan yang dicatat sendiri", () => {
  it("Kabag yang menandai agenda mendapat baris lapangan dengan jam catatannya", () => {
    const ev = agenda({ supervisi: { kabag: { jamTiba: "08:45", jamSelesai: "10:30", catatan: "" } },
      undanganFile: "https://supa.test/storage/undangan.pdf" });
    const arsip = { "https://supa.test/storage/undangan.pdf": { d: "https://drive.google.com/file/d/ABC/view", j: "undangan" } };
    const { baris, rencanaAksi } = susun([ev], "kabag", "kabag", { arsip });
    const lap = baris.find((b: { ra: string }) => b.ra === "lapangan");
    expect(lap).toMatchObject({ tanggal: "2026-12-02", mulai: "08:45", selesai: "10:30", kuantitas: 1, sumber: "Catatan supervisi lapangan", bukti: "https://drive.google.com/file/d/ABC/view" });
    expect(lap.aktivitas).toMatch(/supervisi|Mengawasi|Memantau/);
    expect(rencanaAksi.some((r: { kunci: string }) => r.kunci === "lapangan")).toBe(true);
  });
  it("tanpa jam memakai jam acara; tanpa tanda tidak ada baris lapangan", () => {
    const ada = susun([agenda({ supervisi: { kabag: {} } })], "kabag", "kabag").baris.find((b: { ra: string }) => b.ra === "lapangan");
    expect(ada).toMatchObject({ mulai: "09:00", selesai: "11:00" });
    expect(susun([agenda({})], "kabag", "kabag").baris.some((b: { ra: string }) => b.ra === "lapangan")).toBe(false);
  });
  it("tanda milik orang lain tidak dihitung", () => {
    const b = susun([agenda({ supervisi: { ksp: {} } })], "kabag", "kabag").baris;
    expect(b.some((x: { ra: string }) => x.ra === "lapangan")).toBe(false);
  });
  it("teks bot menambahkan link Drive sebagai kolom keenam, tidak pernah alamat penyimpanan aplikasi", () => {
    const u = "https://supa.test/storage/u.pdf";
    const ev = agenda({ supervisi: { kabag: {} }, undanganFile: u });
    const tanpa = teksBot(susun([ev], "kabag", "kabag").baris);
    expect(tanpa).not.toContain("supa.test");
    const arsip = { [u]: { d: "https://drive.google.com/file/d/XYZ/view", j: "undangan" } };
    const baris = teksBot(susun([ev], "kabag", "kabag", { arsip }).baris).split("\n");
    expect(baris.every((l: string) => l.split(" | ").length === 6 && l.endsWith("https://drive.google.com/file/d/XYZ/view"))).toBe(true);
  });
  it("baris naskah memakai salinan naskah sambutan di Drive", () => {
    const tl = [{ at: "2026-12-01T03:00:00Z", actor: "kabag", action: "sambutan_disahkan", actor_role: "kabag" }];
    const ev = agenda({ timeline: tl, undanganFile: "https://s/u", sambutanFile: "https://s/n" });
    const arsip = { "https://s/u": { d: "https://drive.google.com/file/d/U/view", j: "undangan" }, "https://s/n": { d: "https://drive.google.com/file/d/N/view", j: "sambutan" } };
    const b = susun([ev], "kabag", "kabag", { arsip }).baris.find((x: { ra: string }) => x.ra === "naskahSah");
    expect(b.bukti).toBe("https://drive.google.com/file/d/N/view");
  });
});

describe("batas 255 karakter nama kegiatan e-Kinerja", () => {
  it("baris gabungan dan baris tunggal tidak pernah melewati 255 karakter", () => {
    const panjang = "Rapat Koordinasi Lintas Sektor Penanganan dan Pengendalian Inflasi Daerah serta Ketahanan Pangan Tahun 2026";
    const jadwal = Array.from({ length: 8 }, (_, i) => agenda({ id: i + 1, namaAcara: panjang + " Sesi " + (i + 1) }));
    const b = susun(jadwal, "kabag", "kabag").baris;
    expect(b.length).toBeGreaterThan(0);
    for (const x of b) expect(x.aktivitas.length).toBeLessThanOrEqual(255);
    expect(b[0].aktivitas).toMatch(/kegiatan lainnya$/);
    const satu = susun([agenda({ namaAcara: "X".repeat(400) })], "rina", "staf").baris[0];
    expect(satu.aktivitas.length).toBeLessThanOrEqual(255);
  });
});

describe("CSV untuk bot", () => {
  it("berisi nama rencana aksi, kegiatan, kuantitas, dan link, dengan tanda kutip bila perlu", () => {
    const u = "https://supa.test/storage/u.pdf";
    const ev = agenda({ namaAcara: 'Rapat "Inflasi"; Sesi 1', undanganFile: u });
    const { baris } = susun([ev], "kabag", "kabag", { arsip: { [u]: { d: "https://drive.google.com/file/d/Z/view", j: "undangan" } } });
    const csv = csvBot(baris).replace(/^\ufeff/, "").trim().split("\r\n");
    expect(csv[0]).toBe("tanggal;jam_mulai;jam_selesai;rencana_aksi;kegiatan;kuantitas;satuan;link_bukti");
    expect(csv[1]).toMatch(/^2026-12-01;10:15;10:45;Menelaah dan menyetujui jadwal kegiatan pimpinan;"[^"]*""Inflasi""; Sesi 1";1;Agenda;https:\/\/drive\.google\.com\/file\/d\/Z\/view$/);
  });
});

describe("kegiatan yang sudah terlaksana", () => {
  const kini = Date.parse("2026-12-23T04:00:00Z"); // 12.00 Wita
  const b = (ra: string, tanggal: string, mulai: string, selesai: string) => sudahTerlaksana({ ra, tanggal, mulai, selesai }, kini);
  it("lapangan dihitung sesudah selesai, aksi aplikasi sejak tombol ditekan", () => {
    expect(b("lapangan", "2026-12-23", "10:00", "12:00")).toBe(true);
    expect(b("lapangan", "2026-12-23", "11:00", "13:00")).toBe(false);
    expect(b("persetujuan", "2026-12-23", "11:55", "12:25")).toBe(true);
    expect(b("lapangan", "2026-12-24", "08:00", "09:00")).toBe(false);
    expect(b("lapangan", "2026-12-22", "22:00", "23:59")).toBe(true);
  });
  it("hari kerja melewati libur nasional dan cuti bersama", () => {
    expect(hariKerja("2026-12")).not.toContain("2026-12-24");
    expect(hariKerja("2026-05").slice(-3)).toEqual(["2026-05-25", "2026-05-26", "2026-05-29"]);
  });
});
