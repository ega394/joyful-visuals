import { describe, it, expect } from "vitest";
import { wakilDicabut, pesanPenunjukan, pesanPencabutan, kabarSespri, tautanWA } from "../lib/teruskanDisposisi.js";

const t = (action: string, extra: Record<string, unknown> = {}) => ({ action, at: "2026-12-20T01:00:00Z", actor: "wk", ...extra });
const EV = {
  id: 1, namaAcara: "Pembukaan MTQ", tanggal: "2026-12-21", jam: "08:00", lokasi: "Masjid Agung", pakaian: "Batik",
  statusWK: "diwakilkan", perwakilanWK: "Asisten I", timeline: [t("wk_diwakilkan", { note: "Sekda" }), t("wk_ganti_wakil", { from: "Sekda", to: "Asisten I" })],
};
const WAKTU = Date.parse("2026-12-20T02:15:00Z"); // Minggu 20 Des 10.15 WITA

describe("teruskan disposisi oleh Sespri", () => {
  it("menemukan pejabat yang disposisinya dialihkan", () => {
    expect(wakilDicabut(EV, "wk")).toBe("Sekda");
  });
  it("disposisi dicabut, WK hadir langsung", () => {
    const ev = { ...EV, statusWK: "hadir", perwakilanWK: "", timeline: [t("wk_diwakilkan", { note: "Sekda" }), t("wk_hadir")] };
    expect(wakilDicabut(ev, "wk")).toBe("Sekda");
    expect(pesanPencabutan(ev, "wk", "Sekda", { bagianSingkat: "Bagian Umum", waktu: WAKTU })).toContain("Wali Kota akan *hadir langsung*.");
  });
  it("tidak ada pencabutan bila pejabat ditunjuk kembali atau belum pernah diwakilkan", () => {
    const balik = { ...EV, perwakilanWK: "Sekda", timeline: [...EV.timeline, t("wk_ganti_wakil", { from: "Asisten I", to: "Sekda" })] };
    expect(wakilDicabut(balik, "wk")).toBe("Asisten I");
    expect(wakilDicabut({ ...EV, timeline: [t("wk_diwakilkan", { note: "Asisten I" })] }, "wk")).toBe("");
    expect(wakilDicabut({ statusWK: "hadir", timeline: [t("wk_hadir")] }, "wk")).toBe("");
  });
  it("pesan penunjukan memuat rincian, penutup singkat, dan waktu kirim", () => {
    const p = pesanPenunjukan(EV, "wk", { waktu: WAKTU });
    expect(p).toContain("Yth. Asisten I,");
    expect(p).toContain("mewakili *Wali Kota*");
    expect(p).toContain("*Pembukaan MTQ*\n📅 Senin, 21 Desember 2026\n🕐 08:00 WITA\n📍 Masjid Agung\n👔 Batik");
    expect(p).toContain("Berlaku sesuai keadaan saat dikirim (Minggu, 20 Desember 2026 pukul 10.15 WITA).");
    expect(p).toContain("_Konfirmasi: Protokol Pemerintah Kota Tarakan +62 811-5961-116_");
  });
  it("pesan pembatalan menyebut pengganti", () => {
    const p = pesanPencabutan(EV, "wk", "Sekda", { bagianSingkat: "Bagian Umum", waktu: WAKTU });
    expect(p).toContain("Yth. Sekda,");
    expect(p).toContain("*dibatalkan*");
    expect(p).toContain("Wali Kota selanjutnya diwakili oleh *Asisten I*.");
  });
  it("kabar push khusus Sespri", () => {
    const k = (dari: object, ke: object) => kabarSespri({ pim: "wk", dari, ke } as never);
    expect(k({ status: "" , wakil: "" }, { status: "diwakilkan", wakil: "Sekda" })!.judul).toBe("📨 Disposisi perlu diteruskan");
    expect(k({ status: "diwakilkan", wakil: "Sekda" }, { status: "diwakilkan", wakil: "Asisten I" })!.isi).toContain("Sekda → Asisten I");
    expect(k({ status: "diwakilkan", wakil: "Sekda" }, { status: "hadir", wakil: "" })!.judul).toBe("⛔ Disposisi dicabut — kabari Sekda");
    expect(k({ status: "", wakil: "" }, { status: "hadir", wakil: "" })).toBeNull();
  });
  it("tautan WA tanpa nomor (Sespri memilih kontak)", () => {
    expect(tautanWA("a b")).toBe("https://wa.me/?text=a%20b");
  });
});

import { tugasTerusan } from "../lib/teruskanDisposisi.js";
const ringkas = (ev: unknown, opsi = {}) => tugasTerusan(ev as never, "wk", opsi).map((x) => [x.jenis, x.ke, !!x.selesai]);
describe("penanda sudah diteruskan (manual Sespri)", () => {
  it("penunjukan yang sudah diteruskan selesai; pembatalan tetap menunggu", () => {
    const ev = { ...EV, timeline: [...EV.timeline, t("wk_diteruskan", { to: "Asisten I", at: "2026-12-20T01:10:00Z" })] };
    expect(ringkas(ev)).toEqual([["penunjukan", "Asisten I", true], ["pembatalan", "Sekda", false]]);
  });
  it("dialihkan lagi: pejabat baru perlu penunjukan, yang sudah dikabari perlu pembatalan", () => {
    const tl = [...EV.timeline, t("wk_diteruskan", { to: "Asisten I", at: "2026-12-20T01:10:00Z" }),
      t("wk_ganti_wakil", { from: "Asisten I", to: "Asisten II", at: "2026-12-20T02:00:00Z" })];
    expect(ringkas({ ...EV, perwakilanWK: "Asisten II", timeline: tl })).toEqual([
      ["penunjukan", "Asisten II", false], ["pembatalan", "Sekda", false], ["pembatalan", "Asisten I", false]]);
  });
  it("pembatalan yang sudah diteruskan selesai", () => {
    const ev = { ...EV, timeline: [...EV.timeline, t("wk_pembatalan_diteruskan", { to: "Sekda", at: "2026-12-20T01:10:00Z" })] };
    expect(ringkas(ev)[1]).toEqual(["pembatalan", "Sekda", true]);
  });
});
