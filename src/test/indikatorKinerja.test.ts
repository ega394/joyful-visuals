import { describe, it, expect } from "vitest";
import {
  layananKomunikasi, rekapKomunikasi, rentangPeriode, kehadiranPimpinan, persen, BERITA_DICATAT_SEJAK, periksaCatatanTerbit,
  saatNaskahSelesai, periksaCatatanNaskah, periksaTautan, DOKUMENTASI_SEJAK,
} from "../lib/indikatorKinerja.js";

const J = 3600000;
// Acara Senin 2 Nov 2026 pukul 09.00 WITA, selesai 11.00 WITA.
const MULAI = Date.parse("2026-11-02T09:00:00+08:00");
const SELESAI = Date.parse("2026-11-02T11:00:00+08:00");
const iso = (t: number) => new Date(t).toISOString();

const acara = (o: Record<string, unknown> = {}) => ({
  id: 1, alur: "disetujui", tanggal: "2026-11-02", jam: "09:00", jamSelesai: "11:00", zona: "WITA",
  namaAcara: "Rapat", untukPimpinan: ["walikota"], statusWK: "hadir", timeline: [], ...o,
});

describe("IKU 3 — naskah sambutan paling lambat 12 jam kerja sebelum acara", () => {
  const r = (aksi: string, t: number, o = {}) => ({ aksi, at: iso(t), ...o });
  const sambutan = (o = {}) => acara({ jenisKegiatan: "Sambutan", sambutanPenyusun: "tika", ...o });

  // Senin 2 Nov 09.00: 1,5 jam (Senin) + 3,5 jam (Jumat) + 7 jam (Kamis) → Kamis 29 Okt 10.00.
  const TENGGAT = Date.parse("2026-10-29T10:00:00+08:00");

  it("disahkan tepat 12 jam kerja sebelum acara = tepat waktu", () => {
    const [b] = layananKomunikasi(sambutan({ sambutanSah: true, sambutanSelesaiAt: iso(TENGGAT) }), MULAI + 10 * J);
    expect(b).toMatchObject({ jenis: "sambutan", status: "tepat", pj: "tika", tenggat: TENGGAT });
  });
  it("disahkan sesudahnya = terlambat, walau masih lebih dari 24 jam kalender", () => {
    const [b] = layananKomunikasi(sambutan({ sambutanSah: true, sambutanSelesaiAt: iso(MULAI - 48 * J) }), MULAI + 10 * J);
    expect(b.status).toBe("terlambat");
  });
  it("belum tercatat: ditunggu sampai akhir hari kerja ketiga sesudah acara, baru dihitung belum selesai", () => {
    expect(layananKomunikasi(sambutan(), TENGGAT - J)[0].status).toBe("berjalan");
    expect(layananKomunikasi(sambutan(), TENGGAT + J)[0].status).toBe("menunggu_catatan");
    const batas = Date.parse("2026-11-06T00:00:00+08:00");   // Senin → Kamis 24.00
    expect(layananKomunikasi(sambutan(), batas - 1)[0].status).toBe("menunggu_catatan");
    expect(layananKomunikasi(sambutan(), batas)[0].status).toBe("belum");
  });
  it("yang diukur saat diteruskan ke Kabag, bukan lamanya di meja Kabag", () => {
    const riwayat = [r("diajukan", TENGGAT - 9 * J, { ke: "kasubbag" }), r("diteruskan", TENGGAT - J), r("disahkan", MULAI - J)];
    const ev = sambutan({ sambutanFile: "x", sambutanStatus: "sah", sambutanSah: true, sambutanSelesaiAt: iso(MULAI - J), sambutanRiwayat: riwayat });
    expect(layananKomunikasi(ev, MULAI)[0]).toMatchObject({ status: "tepat", selesai: TENGGAT - J });
    // Masih di meja Kabag: sudah terhitung. Dikembalikan: kembali belum selesai.
    expect(saatNaskahSelesai(sambutan({ sambutanFile: "x", sambutanStatus: "diajukan", sambutanRiwayat: riwayat.slice(0, 2) }))).toBe(TENGGAT - J);
    const dikembalikan = [...riwayat.slice(0, 2), r("dikembalikan", TENGGAT)];
    expect(saatNaskahSelesai(sambutan({ sambutanFile: "x", sambutanStatus: "perbaikan", sambutanRiwayat: dikembalikan }))).toBeNull();
    // Versi yang disahkan adalah yang diteruskan sesudah perbaikan.
    const perbaikan = [...dikembalikan, r("diteruskan", TENGGAT + 5 * J), r("disahkan", TENGGAT + 6 * J)];
    expect(saatNaskahSelesai(sambutan({ sambutanFile: "x", sambutanStatus: "sah", sambutanSah: true, sambutanRiwayat: perbaikan }))).toBe(TENGGAT + 5 * J);
  });
  it("naskah yang dibuka kembali tetap memakai pengesahan pertama", () => {
    const riwayat = [r("diteruskan", TENGGAT - 3 * J), r("disahkan", TENGGAT - 2 * J), r("dikembalikan", MULAI - 9 * J, { dibuka: true })];
    expect(saatNaskahSelesai(sambutan({ sambutanFile: "x", sambutanStatus: "perbaikan", sambutanRiwayat: riwayat }))).toBe(TENGGAT - 3 * J);
    const lagi = [...riwayat, r("diteruskan", MULAI - 5 * J), r("disahkan", MULAI - 4 * J)];
    expect(layananKomunikasi(sambutan({ sambutanFile: "x", sambutanStatus: "sah", sambutanSah: true, sambutanSelesaiAt: iso(MULAI - 4 * J), sambutanRiwayat: lagi }), MULAI)[0].status).toBe("tepat");
  });
  it("jadwal baru disetujui menjelang acara: cukup selesai sebelum acara dimulai", () => {
    const timeline = [{ action: "create", at: iso(MULAI - 14 * 24 * J) }, { action: "publish", at: iso(MULAI - 70 * J) }];
    expect(layananKomunikasi(sambutan({ timeline, sambutanSah: true, sambutanSelesaiAt: iso(MULAI - J) }), MULAI)[0]).toMatchObject({ status: "tepat", mepet: true, tenggat: MULAI });
    expect(layananKomunikasi(sambutan({ timeline, sambutanSah: true, sambutanSelesaiAt: iso(MULAI + J) }), MULAI + 2 * J)[0].status).toBe("terlambat");
  });
  it("tidak ditagih bila pimpinan tidak hadir tanpa wakil, tetapi yang sudah selesai tetap dihitung", () => {
    expect(layananKomunikasi(sambutan({ statusWK: "tidak_hadir" }), MULAI + 200 * J)).toEqual([]);
    expect(layananKomunikasi(sambutan({ statusWK: "tidak_hadir", untukPimpinan: ["walikota", "wakilwalikota"], statusWWK: "diwakilkan" }), MULAI + 200 * J)).toHaveLength(1);
    expect(layananKomunikasi(sambutan({ statusWK: "tidak_hadir", sambutanSah: true, sambutanSelesaiAt: iso(TENGGAT) }), MULAI)[0].status).toBe("tepat");
  });
  it("naskah di luar aplikasi dicatat dengan waktu dan berkasnya", () => {
    expect(layananKomunikasi(sambutan({ sambutanLuar: { selesai_at: iso(TENGGAT - J), url: "https://x/y.pdf" } }), MULAI + 300 * J)[0].status).toBe("tepat");
    const p = (lokal: string, adaBerkas: boolean) => periksaCatatanNaskah(sambutan(), { lokal, adaBerkas }, MULAI);
    expect(p("", true).galat).toMatch(/tanggal/);
    expect(p("2026-11-05T09:00", true).galat).toMatch(/belum terjadi/);
    expect(p("2026-10-29T09:00", false).galat).toMatch(/berkas/);
    expect(p("2026-10-29T09:00", true)).toEqual({ selesai_at: iso(TENGGAT - J) });
  });
  it("tetap dihitung walau pimpinan diwakilkan — naskahnya tetap harus siap", () => {
    const ev = sambutan({ statusWK: "diwakilkan", sambutanSah: true, sambutanSelesaiAt: iso(MULAI - 48 * J) });
    expect(layananKomunikasi(ev, MULAI + 48 * J).map((b) => b.jenis)).toEqual(["sambutan"]);
  });
  it("disahkan tanpa catatan waktu = tak terukur, bukan terlambat", () => {
    expect(layananKomunikasi(sambutan({ sambutanSah: true }), MULAI + J)[0].status).toBe("tak_terukur");
  });
  it("acara berzona WIB memakai jam WIB-nya", () => {
    const ev = sambutan({ zona: "WIB", sambutanSah: true, sambutanSelesaiAt: iso(TENGGAT + J) });
    // 09.00 WIB = 10.00 WITA, jadi tenggatnya satu jam lebih lambat.
    expect(layananKomunikasi(ev, MULAI + 48 * J)[0].status).toBe("tepat");
  });
});

describe("IKU 3 — berita paling lambat 24 jam sesudah acara", () => {
  const tl = (action: string, t: number, actor = "rina") => ({ action, at: iso(t), actor });

  it("caption disetujui 20 jam sesudah acara selesai = tepat", () => {
    const ev = acara({ captionStatus: "disetujui", timeline: [tl("caption_diajukan", SELESAI + 5 * J), tl("caption_disetujui", SELESAI + 20 * J, "kasubbag")] });
    const [b] = layananKomunikasi(ev, SELESAI + 30 * J);
    expect(b).toMatchObject({ jenis: "berita", status: "tepat", pj: "rina" });
  });
  it("yang dipakai adalah persetujuan terakhir (dikembalikan Kabag lalu disetujui lagi)", () => {
    const ev = acara({ captionStatus: "disetujui", timeline: [tl("caption_disetujui", SELESAI + 2 * J), tl("caption_revisi", SELESAI + 3 * J), tl("caption_disetujui", SELESAI + 30 * J)] });
    expect(layananKomunikasi(ev, SELESAI + 40 * J)[0].status).toBe("terlambat");
  });
  it("rilis yang disetujui lebih dulu dari caption ikut dihitung", () => {
    const ev = acara({
      captionStatus: "disetujui", evaluasi: { news_status: "approved" },
      timeline: [tl("rilis_disetujui", SELESAI + 3 * J), tl("caption_disetujui", SELESAI + 40 * J)],
    });
    expect(layananKomunikasi(ev, SELESAI + 50 * J)[0]).toMatchObject({ status: "tepat", selesai: SELESAI + 3 * J });
  });
  it("tanpa jam selesai, acara dianggap berlangsung dua jam", () => {
    const ev = acara({ jamSelesai: "", captionStatus: "disetujui", timeline: [tl("caption_disetujui", MULAI + 2 * J + 24 * J)] });
    expect(layananKomunikasi(ev, MULAI + 60 * J)[0].status).toBe("tepat");
  });
  it("hanya untuk acara yang dihadiri sendiri oleh WK/WWK", () => {
    expect(layananKomunikasi(acara({ statusWK: "diwakilkan" }), SELESAI + 48 * J)).toEqual([]);
    expect(layananKomunikasi(acara({ statusWK: "tidak_hadir" }), SELESAI + 48 * J)).toEqual([]);
    const wwk = acara({ untukPimpinan: ["walikota"], delegasiKeWWK: true, statusWK: null, statusWWK: "hadir" });
    expect(layananKomunikasi(wwk, SELESAI + 48 * J)).toHaveLength(1);
  });
  it("kehadiran belum dikonfirmasi setelah acara lewat: ditampilkan, tidak dihitung", () => {
    const [b] = layananKomunikasi(acara({ statusWK: null }), SELESAI + 2 * J);
    expect(b.status).toBe("tanpa_kehadiran");
    expect(layananKomunikasi(acara({ statusWK: null }), MULAI - J)).toEqual([]);
  });
  it("acara sebelum pencatatan dimulai tidak dihitung", () => {
    expect(BERITA_DICATAT_SEJAK).toBe("2026-10-23");
    expect(layananKomunikasi(acara({ tanggal: "2026-10-20" }), SELESAI)).toEqual([]);
  });
  it("agenda yang belum tayang tidak dihitung", () => {
    expect(layananKomunikasi(acara({ alur: "menunggu_kabag", jenisKegiatan: "Sambutan" }), SELESAI)).toEqual([]);
  });
});

describe("rekap & periode", () => {
  it("persentase hanya dari yang sudah jatuh tempo", () => {
    expect(persen(9, 1)).toBe(90);
    expect(persen(2, 1)).toBe(66.7);
    expect(persen(0, 0)).toBeNull();
  });
  it("rekap menyaring tanggal acara dan memisahkan jenis", () => {
    const evs = [
      acara({ id: 1, captionStatus: "disetujui", timeline: [{ action: "caption_disetujui", at: iso(SELESAI + J) }] }),
      acara({ id: 2, tanggal: "2026-11-03", jenisKegiatan: "Sambutan", sambutanSah: true, sambutanSelesaiAt: iso(MULAI - 4 * 24 * J) }),
      acara({ id: 3, tanggal: "2026-12-01" }),
    ];
    const r = rekapKomunikasi(evs, { dari: "2026-11-01", sampai: "2026-11-30", sekarang: Date.parse("2026-11-10T00:00:00+08:00") });
    expect(r.sambutan).toMatchObject({ tepat: 1, terlambat: 0, persen: 100 });
    expect(r.berita).toMatchObject({ tepat: 1, terlambat: 0, belum: 1, persen: 50, persenSelesai: 50 });
    expect(r.semua).toMatchObject({ persen: 66.7, diselesaikan: 2, dihitung: 3 });
  });
  it("rentang bulan, triwulan, tahun", () => {
    expect(rentangPeriode("bulan", "2026-02-10")).toEqual({ dari: "2026-02-01", sampai: "2026-02-28" });
    expect(rentangPeriode("triwulan", "2026-11-05")).toEqual({ dari: "2026-10-01", sampai: "2026-12-31" });
    expect(rentangPeriode("tahun", "2026-11-05")).toEqual({ dari: "2026-01-01", sampai: "2026-12-31" });
  });
  it("kehadiran pimpinan", () => {
    expect(kehadiranPimpinan(acara())).toBe("hadir");
    expect(kehadiranPimpinan(acara({ statusWK: null }))).toBe("belum");
    expect(kehadiranPimpinan(acara({ statusWK: "diwakilkan" }))).toBe("tidak");
  });
});

describe("IKU 3 — berita tidak harus disusun di AI Newsroom", () => {
  const terbit = (t: number) => ({ terbit_at: iso(t), permalink: "https://contoh.go.id/berita/1", dicatat: true });
  it("berita dari luar aplikasi terhitung dari jam terbit yang dicatat", () => {
    const [b] = layananKomunikasi(acara({ beritaTerbit: terbit(SELESAI + 6 * J) }), SELESAI + 48 * J);
    expect(b).toMatchObject({ jenis: "berita", status: "tepat", selesai: SELESAI + 6 * J, cara: "manual" });
    expect(layananKomunikasi(acara({ beritaTerbit: terbit(SELESAI + 25 * J) }), SELESAI + 48 * J)[0].status).toBe("terlambat");
  });
  it("yang dipakai mana yang lebih dulu; jam terbit dilaporkan tersendiri", () => {
    const ev = acara({ captionStatus: "disetujui", beritaTerbit: terbit(SELESAI + 30 * J),
      timeline: [{ action: "caption_disetujui", at: iso(SELESAI + J), actor: "x" }] });
    expect(layananKomunikasi(ev, SELESAI + 48 * J)[0]).toMatchObject({ status: "tepat", selesai: SELESAI + J, terbitAt: SELESAI + 30 * J });
    expect(rekapKomunikasi([ev], { sekarang: SELESAI + 48 * J }).terbit).toEqual({ dari: 1, dalam24: 0 });
  });
  it("tetap dihitung saat Instagram tersambung tanpa postingan yang cocok", () => {
    const r = rekapKomunikasi([acara({ beritaTerbit: terbit(SELESAI + J) })], { sekarang: SELESAI + 48 * J, postingan: [] });
    expect(r.berita).toMatchObject({ tepat: 1, terlambat: 0 });
  });
  it("catatan rusak diabaikan, bukan dianggap terbit", () => {
    expect(layananKomunikasi(acara({ beritaTerbit: { terbit_at: "kemarin" } }), SELESAI + 48 * J)[0].status).toBe("menunggu_catatan");
  });
  it("isian diperiksa: tautan, waktu, masa depan, sebelum acara", () => {
    const kini = SELESAI + 5 * J, https = "https://instagram.com/p/abc";
    const p = (tautan: string, lokal: string) => periksaCatatanTerbit(acara(), { tautan, lokal }, kini);
    expect(p("javascript:alert(1)", "2026-11-02T12:00").galat).toMatch(/tautan/);
    expect(p("", "2026-11-02T12:00").galat).toMatch(/tautan/);
    expect(p(https, "").galat).toMatch(/jam terbit/);
    expect(p(https, "2026-11-03T12:00").galat).toMatch(/belum terjadi/);
    expect(p(https, "2026-11-01T12:00").galat).toMatch(/lebih awal/);
    expect(p(https, "2026-11-02T12:00")).toEqual({ terbit_at: iso(SELESAI + J), permalink: https });
  });
});

describe("IKU 3 — dokumentasi dan pengecualian", () => {
  // Acara Senin 11 Jan 2027, 09.00–11.00 WITA; batas catatan Kamis 14 Jan 24.00.
  const AKHIR = Date.parse("2027-01-11T11:00:00+08:00"), BATAS = Date.parse("2027-01-15T00:00:00+08:00");
  const ev = (o: Record<string, unknown> = {}) => acara({ tanggal: "2027-01-11", ...o });
  const dok = (o: Record<string, unknown>, t = BATAS + J) => layananKomunikasi(ev(o), t).find((b) => b.jenis === "dokumentasi");

  it("terpenuhi dari beritanya, walaupun beritanya terlambat", () => {
    const terbit = { terbit_at: iso(AKHIR + 40 * J), permalink: "https://x/y", dicatat: true };
    expect(dok({ beritaTerbit: terbit })).toMatchObject({ status: "tepat", dariBerita: true });
  });
  it("tanpa berita: tautan foto dicatat sampai batasnya", () => {
    expect(dok({}, AKHIR + 5 * J)!.status).toBe("berjalan");
    expect(dok({})!.status).toBe("belum");
    expect(dok({ dokumentasi: { tautan: "https://drive/x", pada: iso(BATAS - J) } })!.status).toBe("tepat");
    expect(dok({ dokumentasi: { tautan: "https://drive/x", pada: iso(BATAS + J) } })!.status).toBe("terlambat");
    expect(periksaTautan("javascript:alert(1)").galat).toBeTruthy();
    expect(periksaTautan(" https://drive.google.com/x ")).toEqual({ tautan: "https://drive.google.com/x" });
  });
  it("hanya sejak tautannya dapat dicatat, dan tidak bila kehadiran belum pasti", () => {
    expect(DOKUMENTASI_SEJAK).toBe("2026-12-24");
    expect(layananKomunikasi(acara(), SELESAI + J).map((b) => b.jenis)).toEqual(["berita"]);
    expect(dok({ statusWK: null })).toBeUndefined();
  });
  it("pengecualian per layanan: tidak dihitung, tetap dilaporkan", () => {
    const evs = [ev({ id: 1, komunikasiKecuali: { berita: { jenis: "tidak_publikasi", alasan: "Pertemuan tertutup" } }, dokumentasi: { tautan: "https://x/y", pada: iso(AKHIR + J) } })];
    const r = rekapKomunikasi(evs, { sekarang: BATAS + J });
    expect(r.berita).toMatchObject({ dikecualikan: 1, dihitung: 0, persen: null });
    expect(r.semua).toMatchObject({ tepat: 1, dihitung: 1, persen: 100, dikecualikan: 1 });
  });
});
