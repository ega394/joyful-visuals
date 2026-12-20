import { describe, it, expect, afterEach, vi } from "vitest";
import { createRequire } from "module";
import * as esm from "../lib/teruskanDisposisi.js";

const require = createRequire(import.meta.url);
const cjs = require("../../api/_disposisi.js");

const t = (action: string, at: string, extra: Record<string, unknown> = {}) => ({ action, at, actor: "wk", ...extra });
const EV = {
  id: 7, alur: "disetujui", namaAcara: "Pembukaan MTQ", tanggal: "2099-12-21", jam: "08:00", lokasi: "Masjid Agung", pakaian: "Batik",
  statusWK: "diwakilkan", perwakilanWK: "Asisten I",
  timeline: [t("wk_diwakilkan", "2026-12-20T01:00:00Z", { note: "Sekda" }), t("wk_ganti_wakil", "2026-12-20T01:30:00Z", { from: "Sekda", to: "Asisten I" })],
};
const WAKTU = Date.parse("2026-12-20T02:15:00Z");

describe("salinan peladen sama dengan aplikasi", () => {
  const kasus = [
    EV,
    { ...EV, statusWK: "hadir", perwakilanWK: "", timeline: [...EV.timeline, t("wk_hadir", "2026-12-20T02:00:00Z")] },
    { ...EV, statusWK: "tidak_hadir", perwakilanWK: "" },
    { ...EV, delegasiKeWWK: true, timeline: [t("delegasi_to_wwk", "2026-12-20T01:00:00Z")] },
    { ...EV, statusWWK: "diwakilkan", perwakilanWWK: "Kadis PUPR", timeline: [...EV.timeline, t("wwk_diwakilkan", "2026-12-20T03:00:00Z", { note: "Kadis PUPR" })] },
  ];
  it("pesan penunjukan dan pembatalan identik (manual maupun otomatis)", () => {
    for (const ev of kasus) for (const pim of ["wk", "wwk"]) for (const o of [{}, { nama: "Dr. H. Fulan, M.Si.", otomatis: true }]) {
      const opsi = { bagianSingkat: "Bagian Umum", waktu: WAKTU, ...o };
      expect(cjs.pesanPenunjukan(ev, pim, opsi)).toBe(esm.pesanPenunjukan(ev, pim, opsi));
      expect(cjs.pesanPencabutan(ev, pim, "Sekda", opsi)).toBe(esm.pesanPencabutan(ev, pim, "Sekda", opsi));
    }
  });
  it("daftar kabar dan rujukannya identik", () => {
    for (const ev of kasus) for (const pim of ["wk", "wwk"]) {
      expect(cjs.tugasTerusan(ev, pim)).toEqual(esm.tugasTerusan(ev, pim));
      expect(cjs.jejakWakil(ev, pim)).toEqual(esm.jejakWakil(ev, pim));
    }
  });
});

const MENIT = 60000;
const pada = (menit: number) => new Date(Date.parse("2026-12-20T01:00:00Z") + menit * MENIT).toISOString();
const ringkas = (ev: unknown, opsi = {}) => esm.tugasTerusan(ev as never, "wk", opsi).map((x) => [x.jenis, x.ke, !!x.selesai]);

describe("kabar disposisi dengan masa tenang", () => {
  const JEDA = 5 * MENIT;
  it("salah pencet yang segera diralat tidak dikabarkan kepada siapa pun", () => {
    // Sekda dipilih, 1 menit kemudian diganti Asisten I (salah pencet), lalu kembali ke Sekda.
    const ev = { ...EV, perwakilanWK: "Sekda", timeline: [
      t("wk_diwakilkan", pada(0), { note: "Sekda" }),
      t("wk_ganti_wakil", pada(1), { from: "Sekda", to: "Asisten I" }),
      t("wk_ganti_wakil", pada(2), { from: "Asisten I", to: "Sekda" })] };
    const tg = esm.tugasTerusan(ev, "wk", { jedaMs: JEDA, kabar: [] });
    expect(tg.map((x) => [x.jenis, x.ke])).toEqual([["penunjukan", "Sekda"]]);   // Asisten I tidak diberi pembatalan
    expect(tg[0].tenangPada).toBe(Date.parse(pada(7)));                        // 5 menit sesudah klik terakhir
  });
  it("pejabat yang sempat bertahan lebih dari jeda tetap diberi pembatalan", () => {
    const ev = { ...EV, perwakilanWK: "Asisten I", timeline: [
      t("wk_diwakilkan", pada(0), { note: "Sekda" }), t("wk_ganti_wakil", pada(30), { from: "Sekda", to: "Asisten I" })] };
    expect(ringkas(ev, { jedaMs: JEDA })).toEqual([["penunjukan", "Asisten I", false], ["pembatalan", "Sekda", false]]);
  });
  it("pejabat yang sudah menerima penunjukan diberi pembatalan walau segera dicabut", () => {
    const ev = { ...EV, perwakilanWK: "Asisten I", timeline: [
      t("wk_diwakilkan", pada(0), { note: "Sekda" }), t("wk_ganti_wakil", pada(1), { from: "Sekda", to: "Asisten I" })] };
    const kabar = esm.kabarDariLog([{ rujukan: esm.rujukanDisposisi(7, "wk", "penunjukan", "Sekda"), berhasil: true, waktu: pada(0.5) }], 7, "wk");
    expect(ringkas(ev, { jedaMs: JEDA, kabar })).toEqual([["penunjukan", "Asisten I", false], ["pembatalan", "Sekda", false]]);
  });
  it("kembali ke pejabat yang sudah dikabari dan belum dibatalkan: tidak dikirim ulang", () => {
    const ev = { ...EV, perwakilanWK: "Sekda", timeline: [
      t("wk_diwakilkan", pada(0), { note: "Sekda" }),
      t("wk_ganti_wakil", pada(20), { from: "Sekda", to: "Asisten I" }),
      t("wk_ganti_wakil", pada(21), { from: "Asisten I", to: "Sekda" })] };
    const kabar = esm.kabarDariLog([{ rujukan: esm.rujukanDisposisi(7, "wk", "penunjukan", "Sekda"), berhasil: true, waktu: pada(6) }], 7, "wk");
    expect(ringkas(ev, { jedaMs: JEDA, kabar })).toEqual([["penunjukan", "Sekda", true]]);
  });
  it("delegasi ke Wakil Wali Kota bukan penunjukan pejabat", () => {
    expect(esm.tugasTerusan({ ...EV, delegasiKeWWK: true, timeline: [] }, "wk")).toEqual([]);
  });
  it("pesan otomatis menyapa nama dan menyatakan tidak perlu dibalas", () => {
    const p = esm.pesanPenunjukan(EV, "wk", { bagianSingkat: "Bagian Umum", waktu: WAKTU, nama: "Dr. H. Fulan", otomatis: true });
    expect(p).toContain("Yth. Dr. H. Fulan\nAsisten I,");
    expect(p).toContain("_Pesan ini dikirim secara otomatis oleh aplikasi Prokopim dan tidak perlu dibalas. Untuk konfirmasi, silakan hubungi Sespri Wali Kota._");
  });
  it("sebutan dicocokkan tanpa peduli huruf besar dan spasi", () => {
    expect(esm.normalSebutan("  Asisten   I ")).toBe("asisten i");
  });
});

describe("kirim otomatis (peladen)", () => {
  const asal = globalThis.fetch;
  afterEach(() => { globalThis.fetch = asal; delete process.env.FONNTE_TOKEN; vi.restoreAllMocks(); });

  function tiru({ aktif = true, jeda = 0, ev = EV as Record<string, unknown>, buku = [] as unknown[], log = [] as unknown[], antrean = [] as unknown[] }) {
    const kirim: { target: string; message: string }[] = [];
    const antre: unknown[] = [];
    globalThis.fetch = vi.fn(async (url: string, opsi: { body?: string; method?: string } = {}) => {
      const u = String(url);
      const jawab = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { "Content-Type": "application/json" } });
      if (u.includes("pengaturan_aplikasi")) return jawab(u.includes("disposisi_otomatis") ? [{ nilai: { aktif, jeda_menit: jeda } }] : []);
      if (u.includes("antrean_disposisi")) {
        if (opsi.method === "DELETE") return jawab(antrean);
        antre.push(JSON.parse(opsi.body || "{}")); return jawab([]);
      }
      if (u.includes("/jadwal?")) return jawab([{ data: ev }]);
      if (u.includes("buku_pejabat")) return jawab(buku);
      if (u.includes("wa_log")) return jawab(log);
      if (u.includes("api.fonnte.com/send")) { kirim.push(JSON.parse(opsi.body || "{}")); return jawab({ status: true, id: ["1"] }); }
      return jawab([]);
    }) as unknown as typeof fetch;
    return { kirim, antre };
  }
  const BUKU = [{ kunci: "asisten i", sebutan: "Asisten I", nama: "Dr. Fulan", nomor: "6281100000001", aktif: true, urutan: 0 }];

  it("mati → tidak mengirim apa pun", async () => {
    const { kirim } = tiru({ aktif: false });
    expect(await cjs.kirimDisposisi("7")).toEqual({ otomatis: false, hasil: [] });
    expect(kirim).toHaveLength(0);
  });
  it("tanpa jeda: mengirim ke nomor di buku, menandai yang tanpa nomor", async () => {
    process.env.FONNTE_TOKEN = "uji";
    const r1 = esm.tugasTerusan(EV, "wk");
    const { kirim } = tiru({ buku: BUKU });
    const h = await cjs.kirimDisposisi("7");
    expect(h.hasil).toEqual([{ rujukan: r1[0].rujukan, status: "terkirim" }, { rujukan: r1[1].rujukan, status: "tanpa_nomor" }]);
    expect(kirim).toHaveLength(1);
    expect(kirim[0].target).toBe("6281100000001");
    expect(kirim[0].message).toContain("Yth. Dr. Fulan\nAsisten I,");
  });
  it("yang sudah sampai tidak dikirim lagi", async () => {
    process.env.FONNTE_TOKEN = "uji";
    const r1 = esm.tugasTerusan(EV, "wk");
    const { kirim } = tiru({ buku: BUKU, log: [{ rujukan: r1[0].rujukan, berhasil: true, waktu: pada(40) }] });
    const h = await cjs.kirimDisposisi("7");
    expect(h.hasil.map((x: { status: string }) => x.status)).toEqual(["tanpa_nomor"]);
    expect(kirim).toHaveLength(0);
  });
  it("dalam masa tenang: diantrekan, belum dikirim", async () => {
    process.env.FONNTE_TOKEN = "uji";
    const baru = { ...EV, timeline: [t("wk_diwakilkan", new Date(Date.now() - MENIT).toISOString(), { note: "Asisten I" })] };
    const { kirim, antre } = tiru({ jeda: 5, ev: baru, buku: BUKU });
    const h = await cjs.kirimDisposisi("7");
    expect(h.tunda).toBeGreaterThan(Date.now());
    expect(antre).toHaveLength(1);
    expect(kirim).toHaveLength(0);
  });
  it("penyapu mengirim agenda yang masa tenangnya lewat", async () => {
    process.env.FONNTE_TOKEN = "uji";
    const lama = { ...EV, timeline: [t("wk_diwakilkan", new Date(Date.now() - 10 * MENIT).toISOString(), { note: "Asisten I" })] };
    const { kirim } = tiru({ jeda: 5, ev: lama, buku: BUKU, antrean: [{ id: "7" }] });
    expect(await cjs.sapuAntrean()).toBe(1);
    expect(kirim).toHaveLength(1);
  });
});

describe("Buku Pejabat", () => {
  const asal = globalThis.fetch;
  afterEach(() => { globalThis.fetch = asal; });
  it("menolak jabatan ganda dan nomor tidak sah", async () => {
    globalThis.fetch = vi.fn(async () => new Response("[]", { status: 200 })) as unknown as typeof fetch;
    await expect(cjs.simpanBuku([{ sebutan: "Sekda" }, { sebutan: " sekda " }], "kabag")).rejects.toThrow(/dua kali/);
    await expect(cjs.simpanBuku([{ sebutan: "Sekda", nomor: "12" }], "kabag")).rejects.toThrow(/tidak sah/);
  });
});
