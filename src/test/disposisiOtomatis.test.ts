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
      expect(cjs.pesanAcaraBatal(ev, pim, "Sekda", opsi)).toBe(esm.pesanAcaraBatal(ev, pim, "Sekda", opsi));
      const bt = { ...opsi, tautan: "https://prokopim.tarakankota.go.id/k/7.wk.abc.0123456789abcdef" };
      expect(cjs.pesanPenunjukan(ev, pim, bt)).toBe(esm.pesanPenunjukan(ev, pim, bt));
    }
  });
  it("daftar kabar dan rujukannya identik", () => {
    for (const ev of kasus) for (const pim of ["wk", "wwk"]) {
      expect(cjs.tugasTerusan(ev, pim)).toEqual(esm.tugasTerusan(ev, pim));
      expect(cjs.jejakWakil(ev, pim)).toEqual(esm.jejakWakil(ev, pim));
      expect(cjs.penerimaAcaraBatal(ev, pim)).toEqual(esm.penerimaAcaraBatal(ev, pim));
      const jw = [{ agenda_id: "7", pim, sidik: esm.sidikPejabat("Asisten I"), jawaban: "hadir", keterangan: null, waktu: pada(50) }];
      expect(cjs.jawabanPejabat(jw, 7, pim, "Asisten I")).toEqual(esm.jawabanPejabat(jw, 7, pim, "Asisten I"));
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
    expect(p).toContain("_Pesan otomatis aplikasi Prokopim, tidak perlu dibalas. Berlaku sesuai keadaan saat dikirim (Minggu, 20 Desember 2026 pukul 10.15 WITA)._\n_Konfirmasi: Protokol Pemerintah Kota Tarakan +62 811-5961-116_");
    expect(p).not.toContain("PERHATIAN");
    const manual = esm.pesanPenunjukan(EV, "wk", { waktu: WAKTU });
    expect(manual).toContain("_Disampaikan oleh Sespri Wali Kota. Berlaku sesuai keadaan saat dikirim");
  });
  it("kegiatan dibatalkan: hanya pejabat yang kabar terakhirnya penunjukan", () => {
    const kabar = esm.kabarDariLog([
      { rujukan: esm.rujukanDisposisi(7, "wk", "penunjukan", "Sekda"), berhasil: true, waktu: pada(1) },
      { rujukan: esm.rujukanDisposisi(7, "wk", "pembatalan", "Sekda"), berhasil: true, waktu: pada(40) },
      { rujukan: esm.rujukanDisposisi(7, "wk", "penunjukan", "Asisten I"), berhasil: true, waktu: pada(41) },
    ], 7, "wk");
    expect(esm.penerimaAcaraBatal(EV, "wk", { kabar }).map((x) => x.ke)).toEqual(["Asisten I"]);
    expect(esm.penerimaAcaraBatal(EV, "wk", { kabar: [] })).toEqual([]);   // belum ada yang dikabari
    // diteruskan manual oleh Sespri juga dihitung
    const manual = { ...EV, timeline: [...EV.timeline, t("wk_diteruskan", pada(45), { to: "Asisten I" })] };
    expect(esm.penerimaAcaraBatal(manual, "wk").map((x) => x.ke)).toEqual(["Asisten I"]);
    expect(esm.pesanAcaraBatal(EV, "wk", "Asisten I", { bagianSingkat: "Bagian Umum", waktu: WAKTU, otomatis: true })).toContain("*KEGIATAN DIBATALKAN*");
  });
  it("sebutan dicocokkan tanpa peduli huruf besar dan spasi", () => {
    expect(esm.normalSebutan("  Asisten   I ")).toBe("asisten i");
  });
});

describe("kirim otomatis (peladen)", () => {
  const asal = globalThis.fetch;
  afterEach(() => { globalThis.fetch = asal; delete process.env.FONNTE_TOKEN; vi.restoreAllMocks(); });

  function tiru({ aktif = true, jeda = 0, ev = EV as Record<string, unknown>, buku = [] as unknown[], log = [] as unknown[], antrean = [] as unknown[], disewa = false, jawaban = [] as Record<string, unknown>[] }) {
    const kirim: { target: string; message: string }[] = [];
    const ditulis: Record<string, unknown>[] = [];
    const antre: unknown[] = [];
    const dihapus: string[] = [];
    globalThis.fetch = vi.fn(async (url: string, opsi: { body?: string; method?: string } = {}) => {
      const u = String(url);
      const jawab = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { "Content-Type": "application/json" } });
      if (u.includes("pengaturan_aplikasi")) return jawab(u.includes("disposisi_otomatis") ? [{ nilai: { aktif, jeda_menit: jeda } }] : []);
      if (u.includes("antrean_disposisi")) {
        if (opsi.method === "DELETE") { dihapus.push(u); return jawab([]); }
        if (opsi.method === "PATCH") {
          const b = JSON.parse(opsi.body || "{}");
          if (!b.diproses_sampai || disewa) return jawab([]);   // lepas sewa / sudah disewa pemroses lain
          const m = /[?&]id=eq\.([^&]+)/.exec(u);
          return jawab(m ? [{ id: decodeURIComponent(m[1]), jatuh_tempo: new Date().toISOString() }] : antrean);
        }
        if (disewa && !u.includes("on_conflict")) return new Response("{}", { status: 409 });
        antre.push(JSON.parse(opsi.body || "{}")); return jawab([]);
      }
      if (u.includes("/jadwal?")) return jawab([{ data: ev }]);
      if (u.includes("jawaban_disposisi")) {
        if (opsi.method === "POST") { ditulis.push(JSON.parse(opsi.body || "{}")); return jawab([]); }
        return jawab(jawaban);
      }
      if (u.includes("buku_pejabat")) return jawab(buku);
      if (u.includes("wa_log")) return jawab(log);
      if (u.includes("api.fonnte.com/send")) { kirim.push(JSON.parse(opsi.body || "{}")); return jawab({ status: true, id: ["1"] }); }
      return jawab([]);
    }) as unknown as typeof fetch;
    return { kirim, antre, dihapus, ditulis };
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
    const { kirim, dihapus } = tiru({ jeda: 5, ev: lama, buku: BUKU, antrean: [{ id: "7", jatuh_tempo: "2026-12-20T01:00:00+00:00" }] });
    expect(await cjs.sapuAntrean()).toBe(1);
    expect(kirim).toHaveLength(1);
    expect(dihapus.some((u) => u.includes("id=eq.7"))).toBe(true);   // baris antrean dibuang sesudah selesai
  });
  it("sedang dikirim pemroses lain: tidak mengirim dua kali", async () => {
    process.env.FONNTE_TOKEN = "uji";
    const { kirim } = tiru({ buku: BUKU, disewa: true });
    const h = await cjs.kirimDisposisi("7", { segera: true });
    expect(h.sedang).toBe(true);
    expect(kirim).toHaveLength(0);
  });
  it("kegiatan dihapus: pejabat yang sudah ditunjuk diberi kabar pembatalan kegiatan", async () => {
    process.env.FONNTE_TOKEN = "uji";
    const log = [{ rujukan: esm.rujukanDisposisi(7, "wk", "penunjukan", "Asisten I"), berhasil: true, waktu: pada(40) }];
    const { kirim } = tiru({ buku: BUKU, log });
    const h = await cjs.kabarAcaraBatal("7");
    expect(h.hasil.map((x: { status: string }) => x.status)).toEqual(["terkirim"]);
    expect(kirim[0].message).toContain("*KEGIATAN DIBATALKAN*");
    const dua = tiru({ buku: BUKU, log, disewa: true });              // pemanggil kedua bersamaan
    expect((await cjs.kabarAcaraBatal("7")).sedang).toBe(true);
    expect(dua.kirim).toHaveLength(0);
  });
});

describe("konfirmasi kehadiran lewat tautan", () => {
  const asal = globalThis.fetch;
  afterEach(() => { globalThis.fetch = asal; delete process.env.SUPABASE_SERVICE_KEY; delete process.env.FONNTE_TOKEN; });
  const BUKU = [{ kunci: "asisten i", sebutan: "Asisten I", nama: "Dr. Fulan", nomor: "6281100000001", aktif: true, urutan: 0 }];
  function tiruDB(ev: Record<string, unknown>, jawaban: Record<string, unknown>[] = [], log: unknown[] = []) {
    const ditulis: Record<string, unknown>[] = [], kirim: { message: string }[] = [];
    globalThis.fetch = vi.fn(async (url: string, o: { method?: string; body?: string } = {}) => {
      const u = String(url);
      const j = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { "Content-Type": "application/json" } });
      if (u.includes("api.fonnte.com")) { kirim.push(JSON.parse(o.body || "{}")); return j({ status: true }); }
      if (u.includes("pengaturan_aplikasi")) return j(u.includes("disposisi_otomatis") ? [{ nilai: { aktif: true, jeda_menit: 0 } }] : []);
      if (u.includes("/jadwal?")) return j([{ data: ev }]);
      if (u.includes("buku_pejabat")) return j(BUKU);
      if (u.includes("wa_log")) return j(o.method === "POST" ? [] : log);
      if (u.includes("antrean_disposisi") && o.method === "PATCH") { const m = /id=eq\.([^&]+)/.exec(u); return j(m ? [{ id: m[1], jatuh_tempo: new Date().toISOString() }] : []); }
      if (u.includes("jawaban_disposisi")) { if (o.method === "POST") { ditulis.push(JSON.parse(o.body || "{}")); return j([]); } return j(jawaban); }
      return j([]);
    }) as unknown as typeof fetch;
    return { ditulis, kirim };
  }
  const res = () => { const r: { kode?: number; isi?: Record<string, unknown>; status: (k: number) => typeof r; json: (d: Record<string, unknown>) => typeof r; setHeader: () => void } =
    { status(k) { r.kode = k; return r; }, json(d) { r.isi = d; return r; }, setHeader() {} }; return r; };
  const tokenDari = (url: string) => url.split("/k/")[1];

  it("tautan bertanda tangan; diubah sedikit saja ditolak", () => {
    process.env.SUPABASE_SERVICE_KEY = "kunci-uji";
    const url = cjs.tautanKonfirmasi(7, "wk", "Asisten I");
    expect(url).toMatch(/^https:\/\/prokopim\.tarakankota\.go\.id\/k\/7\.wk\.[0-9a-z]+\.[\w-]{16}$/);
    expect(cjs.bacaTokenKonfirmasi(tokenDari(url))).toEqual({ id: "7", pim: "wk", sidik: esm.sidikPejabat("Asisten I") });
    expect(cjs.bacaTokenKonfirmasi(tokenDari(url).replace(".wk.", ".wwk."))).toBeNull();
    expect(cjs.bacaTokenKonfirmasi(tokenDari(url).replace(/^7\./, "8."))).toBeNull();
    delete process.env.SUPABASE_SERVICE_KEY;
    expect(cjs.tautanKonfirmasi(7, "wk", "Asisten I")).toBe("");   // tanpa rahasia peladen: tanpa tautan
  });
  it("WA penunjukan otomatis memuat tautan, lalu peringatan agar menjawab lewat tautan, bukan balasan", async () => {
    process.env.SUPABASE_SERVICE_KEY = "kunci-uji"; process.env.FONNTE_TOKEN = "uji";
    const ev = { ...EV, statusWK: "diwakilkan", perwakilanWK: "Asisten I", timeline: [t("wk_diwakilkan", pada(0), { note: "Asisten I" })] };
    const { kirim } = tiruDB(ev);
    await cjs.kirimDisposisi("7");
    expect(kirim[0].message).toContain("*Mohon konfirmasi kehadiran:*\n👉 https://prokopim.tarakankota.go.id/k/7.wk.");
    expect(kirim[0].message).toMatch(/\/k\/7\.wk\.[\s\S]*⚠️ \*Pesan ini dikirim otomatis dan tidak perlu dibalas\.\* Silakan klik tautan di atas/);
    expect(kirim[0].message).toContain("_Pertanyaan: Protokol Pemerintah Kota Tarakan");
    expect(kirim[0].message).not.toContain("tersedia di tautan");          // tanpa undangan daring dan bukan acara sambutan
  });
  it("baris berkas di bawah tautan menyesuaikan acara; salinan peladen sama persis", () => {
    const ev = { ...EV, statusWK: "diwakilkan", perwakilanWK: "Asisten I", timeline: [t("wk_diwakilkan", pada(0), { note: "Asisten I" })] };
    const opsi = { waktu: Date.parse("2026-05-04T01:00:00Z"), tautan: "https://x/k/1" };
    const k = (e: Record<string, unknown>) => esm.pesanPenunjukan(e, "wk", opsi);
    expect(k({ ...ev, undanganFile: "https://u/1.pdf", jenisKegiatan: "Sambutan" })).toContain("_(undangan dan naskah sambutan final tersedia di tautan tersebut)_");
    expect(k({ ...ev, undanganFile: "https://u/1.pdf" })).toContain("_(undangan tersedia di tautan tersebut)_");
    expect(k({ ...ev, sambutanPenyusun: "admin_rk" })).toContain("_(naskah sambutan final tersedia di tautan tersebut)_");
    for (const e of [ev, { ...ev, undanganFile: "https://u/1.pdf", jenisKegiatan: "Sambutan" }]) expect(cjs.pesanPenunjukan(e, "wk", opsi)).toBe(k(e));
  });
  it("membuka tautan (GET, juga pratinjau WhatsApp) tidak mencatat apa pun; tombol (POST) mencatat", async () => {
    process.env.SUPABASE_SERVICE_KEY = "kunci-uji";
    const ev = { ...EV, statusWK: "diwakilkan", perwakilanWK: "Asisten I", timeline: [t("wk_diwakilkan", pada(0), { note: "Asisten I" })] };
    const { ditulis } = tiruDB(ev);
    const tk = tokenDari(cjs.tautanKonfirmasi(7, "wk", "Asisten I"));
    const r1 = res();
    await cjs.tanganiDisposisi({ method: "GET", query: { op: "konfirmasi_disposisi", t: tk }, headers: {} }, r1);
    expect(r1.kode).toBe(200);
    expect(r1.isi).toMatchObject({ berlaku: true, sebutan: "Asisten I", nama: "Dr. Fulan", mewakili: "Wali Kota", dipantau: "Wali Kota", jawaban: null });
    expect(r1.isi).not.toHaveProperty("ev");
    expect(ditulis).toHaveLength(0);
    const r2 = res();
    await cjs.tanganiDisposisi({ method: "POST", query: { op: "konfirmasi_disposisi" }, body: { t: tk, jawaban: "lain", keterangan: "Berhalangan, mohon dialihkan" }, headers: {} }, r2);
    expect(r2.kode).toBe(200);
    expect(ditulis[0]).toMatchObject({ agenda_id: "7", pim: "wk", sebutan: "Asisten I", jawaban: "lain", keterangan: "Berhalangan, mohon dialihkan" });
  });
  it("pimpinan dikabari jawaban pejabatnya; kesediaan hadir pada malam hari tidak dibunyikan", () => {
    const k = { sebutan: "Asisten I", acara: { namaAcara: "Pembukaan MTQ", hari: "Senin, 21 Desember 2026", jam: "08:00 WITA" } };
    const tk = { id: "7", pim: "wk" };
    const siang = Date.parse("2026-12-20T10:00:00+08:00"), malam = Date.parse("2026-12-20T21:00:00+08:00"), pagi = Date.parse("2026-12-20T06:00:00+08:00");
    expect(cjs.kabarPimpinan(k, tk, "hadir", "", siang)).toEqual({ title: "✅ Asisten I siap hadir", body: "Pembukaan MTQ · Senin, 21 Desember 2026, 08:00 WITA", url: "/?agenda=7", tag: "konfirmasi-7-wk" });
    expect(cjs.kabarPimpinan(k, tk, "hadir", "", malam)).toBeNull();
    expect(cjs.kabarPimpinan(k, tk, "hadir", "", pagi)).not.toBeNull();
    expect(cjs.kabarPimpinan(k, tk, "lain", "Berhalangan", malam)).toMatchObject({ title: "⚠️ Asisten I memberi keterangan", body: expect.stringContaining("“Berhalangan”") });
  });
  it("pejabat yang ditunjuk Wakil Wali Kota atas disposisi Wali Kota: kedua pimpinan dikabari", () => {
    const acara = { namaAcara: "Pembukaan MTQ", hari: "Senin, 21 Desember 2026", jam: "" };
    const siang = Date.parse("2026-12-20T10:00:00+08:00"), malam = Date.parse("2026-12-20T22:00:00+08:00");
    const kabar = (ev: object, jawaban: string, ket = "", kini = siang, pim = "wwk") => cjs.kabarParaPimpinan({ sebutan: "Asisten I", acara, ev }, { id: "7", pim }, jawaban, ket, kini);
    const dariWali = { statusWK: "diwakilkan", delegasiKeWWK: true };
    const hadir = kabar(dariWali, "hadir");
    expect(hadir.map((x) => x[0])).toEqual(["wakilwalikota", "walikota"]);
    expect(hadir[1][1]).toMatchObject({ title: "✅ Asisten I siap hadir", body: "Pembukaan MTQ · Senin, 21 Desember 2026. Ditunjuk Wakil Wali Kota.", url: "/?agenda=7" });
    const lain = kabar(dariWali, "lain", "Sakit");
    expect(lain[0][1].body).toContain("Ketuk untuk memilih pejabat lain");
    expect(lain[1][1].body).toContain("Penggantinya diputuskan Wakil Wali Kota");
    expect(kabar(dariWali, "hadir", "", malam)).toEqual([]);
    expect(kabar({ statusWK: null, delegasiKeWWK: false }, "hadir").map((x) => x[0])).toEqual(["wakilwalikota"]);
    expect(kabar({ statusWK: "diwakilkan" }, "hadir", "", siang, "wk").map((x) => x[0])).toEqual(["walikota"]);
  });
  it("halaman menyebut akun pimpinan yang memang melihat jawabannya", async () => {
    process.env.SUPABASE_SERVICE_KEY = "kunci-uji";
    const buka = async (x: Record<string, unknown>) => {
      tiruDB({ ...EV, statusWWK: "diwakilkan", perwakilanWWK: "Asisten I", timeline: [t("wwk_diwakilkan", pada(0), { note: "Asisten I" })], ...x });
      const r = res();
      await cjs.tanganiDisposisi({ method: "GET", query: { op: "konfirmasi_disposisi", t: tokenDari(cjs.tautanKonfirmasi(7, "wwk", "Asisten I")) }, headers: {} }, r);
      return r.isi!.dipantau;
    };
    expect(await buka({ statusWK: "diwakilkan", delegasiKeWWK: true })).toBe("Wali Kota dan Wakil Wali Kota");
    expect(await buka({ statusWK: null, delegasiKeWWK: false, untukPimpinan: ["wakilwalikota"] })).toBe("Wakil Wali Kota");
  });
  it("penunjukan yang sudah dialihkan: tautan lama tidak berlaku dan tidak dapat dijawab", async () => {
    process.env.SUPABASE_SERVICE_KEY = "kunci-uji";
    const ev = { ...EV, statusWK: "diwakilkan", perwakilanWK: "Sekda", timeline: [t("wk_diwakilkan", pada(0), { note: "Asisten I" }), t("wk_ganti_wakil", pada(9), { from: "Asisten I", to: "Sekda" })] };
    const { ditulis } = tiruDB(ev);
    const tk = tokenDari(cjs.tautanKonfirmasi(7, "wk", "Asisten I"));
    const r1 = res();
    await cjs.tanganiDisposisi({ method: "GET", query: { op: "konfirmasi_disposisi", t: tk }, headers: {} }, r1);
    expect(r1.isi).toMatchObject({ berlaku: false, sebutan: "Asisten I" });
    const r2 = res();
    await cjs.tanganiDisposisi({ method: "POST", query: { op: "konfirmasi_disposisi" }, body: { t: tk, jawaban: "hadir" }, headers: {} }, r2);
    expect(r2.kode).toBe(409);
    expect(ditulis).toHaveLength(0);
  });
  it("halaman memuat undangan; naskah sambutan hanya bila sudah disahkan (final)", async () => {
    process.env.SUPABASE_SERVICE_KEY = "kunci-uji";
    const dasar = { ...EV, statusWK: "diwakilkan", perwakilanWK: "Asisten I", timeline: [t("wk_diwakilkan", pada(0), { note: "Asisten I" })],
      jenisKegiatan: "Sambutan", undanganFile: "https://contoh.supabase.co/storage/v1/object/public/undangan/7/u.pdf", undanganNama: "Undangan.pdf",
      sambutanFile: "https://contoh.supabase.co/storage/v1/object/public/sambutan/7/s.pdf", sambutanNama: "Sambutan.pdf" };
    const tk = tokenDari(cjs.tautanKonfirmasi(7, "wk", "Asisten I"));
    const buka = async (ev: Record<string, unknown>) => { tiruDB(ev); const r = res(); await cjs.tanganiDisposisi({ method: "GET", query: { op: "konfirmasi_disposisi", t: tk }, headers: {} }, r); return r.isi as Record<string, any>; };
    const draf = await buka({ ...dasar, sambutanSah: false, sambutanStatus: "telaah" });
    expect(draf.berkas.undangan).toEqual({ url: dasar.undanganFile, nama: "Undangan.pdf" });
    expect(draf.berkas.sambutan).toEqual({ siap: false });                 // draf tidak pernah dibagikan
    const final = await buka({ ...dasar, sambutanSah: true });
    expect(final.berkas.sambutan).toEqual({ url: dasar.sambutanFile, nama: "Sambutan.pdf" });
    const lokal = await buka({ ...dasar, jenisKegiatan: "Pengarahan", undanganFile: "data:application/pdf;base64,AAA", sambutanFile: null });
    expect(lokal.berkas).toEqual({});                                      // sisa data: tidak dikirim; bukan acara sambutan
    const dialihkan = await buka({ ...dasar, sambutanSah: true, perwakilanWK: "Sekda", timeline: [...dasar.timeline, t("wk_ganti_wakil", pada(9), { from: "Asisten I", to: "Sekda" })] });
    expect(dialihkan).not.toHaveProperty("berkas");                        // tautan lama tidak lagi membuka berkas
  });
  it("jawaban sebelum pembatalan tidak berlaku untuk penunjukan berikutnya", () => {
    const s = esm.sidikPejabat("Sekda");
    const kabar = esm.kabarDariLog([{ rujukan: esm.rujukanDisposisi(7, "wk", "pembatalan", "Sekda"), berhasil: true, waktu: pada(20) }], 7, "wk");
    const jw = [{ agenda_id: "7", pim: "wk", sidik: s, jawaban: "hadir", keterangan: null, waktu: pada(10) }];
    expect(esm.jawabanPejabat(jw, 7, "wk", "Sekda", kabar)).toBeNull();
    expect(esm.jawabanPejabat([{ ...jw[0], waktu: pada(30) }], 7, "wk", "Sekda", kabar)).toMatchObject({ jawaban: "hadir" });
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
