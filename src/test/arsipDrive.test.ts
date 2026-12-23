import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import vm from "vm";
import { createRequire } from "module";
import { keadaanArsip } from "../components/ArsipDrive.jsx";

// Skrip Google dijalankan sungguhan terhadap peladen sungguhan; yang ditiru
// hanya layanan Google dan Supabase.
const SUPA = "https://contoh.supabase.co", KUNCI = "k".repeat(30);
const asli = globalThis.fetch, env = { ...process.env };
type B = Record<string, any>;
let tabel: Record<string, B[]>, mati: number, permintaan: string[];

function handler() {
  const req = createRequire(import.meta.url);
  const muat = (n: string): any => {
    const m = { exports: {} as any };
    new Function("require", "module", "exports", fs.readFileSync(path.resolve("api", n), "utf8"))((x: string) => (x.startsWith("./") ? muat(x.slice(2)) : req(x)), m, m.exports);
    return m.exports;
  };
  return muat("drive.js");
}
async function panggil(method: string, query: B, headers: B = { "x-kunci-arsip": KUNCI }, body?: B) {
  const r = { kode: 0, isi: null as any, setHeader() {}, status(k: number) { r.kode = k; return r; }, json(d: any) { r.isi = d; return r; } };
  await handler()({ method, query, headers, body }, r);
  return r;
}

beforeEach(() => {
  mati = 0; permintaan = [];
  Object.assign(process.env, { SUPABASE_URL: SUPA, SUPABASE_SERVICE_KEY: "s", KUNCI_ARSIP: KUNCI });
  const url = (n: string) => SUPA + "/storage/v1/object/public/" + n;
  tabel = {
    jadwal: [
      { id: 1, data: { alur: "disetujui", tanggal: "2026-03-05", namaAcara: "=HYPERLINK(1)", undanganFile: url("undangan/1.pdf"), sambutanFile: url("sambutan/1.docx"), sambutanSah: true } },
      { id: 2, data: { alur: "disetujui", tanggal: "2026-04-05", namaAcara: "Apel: Pagi/Sore", undanganFile: url("undangan/2.jpg"), sambutanFile: url("sambutan/2.docx"), sambutanSah: false } },
      { id: 3, data: { alur: "dibatalkan", tanggal: "2026-04-06", namaAcara: "Batal", undanganFile: url("undangan/3.pdf") } },
      { id: 4, data: { alur: "disetujui", tanggal: "2999-01-01", namaAcara: "Nanti", undanganFile: url("undangan/4.pdf") } },
    ],
    users: [{ username: "a", nama: "A", password: "x", session_token: "y", detail: { otp_code: "1", nomor: "2" } }],
    pengaturan_aplikasi: [],
  };
  globalThis.fetch = vi.fn(async (u: any, o: B = {}) => {
    const x = new URL(String(u)), t = x.pathname.split("/").pop()!; permintaan.push(String(u));
    if (mati > 0) { mati--; return new Response("", { status: 503 }); }
    if (o.method === "POST") { const b = JSON.parse(o.body); tabel[t] = [...tabel[t].filter((r) => r.kunci !== b.kunci), b]; return new Response(null, { status: 201 }); }
    if (!tabel[t]) return new Response("{}", { status: 404 });
    const off = +(x.searchParams.get("offset") || 0), lim = +(x.searchParams.get("limit") || 1000);
    let rows: B[] = tabel[t];
    if (x.searchParams.get("select")?.startsWith("id,tanggal")) {
      const kol = /url:data->>(\w+)/.exec(x.search ? decodeURIComponent(x.search) : "")![1];
      const [dari, sebelum] = x.searchParams.getAll("data->>tanggal").map((s) => s.split(".")[1]);
      rows = rows.filter((r) => r.data.alur === "disetujui" && r.data.tanggal >= dari && r.data.tanggal < sebelum && r.data[kol] && (kol !== "sambutanFile" || r.data.sambutanSah))
        .map((r) => ({ id: r.id, tanggal: r.data.tanggal, nama: r.data.namaAcara, url: r.data[kol] }));
    } else if (x.searchParams.get("kunci")) rows = rows.filter((r) => r.kunci === x.searchParams.get("kunci")!.slice(3));
    return new Response(JSON.stringify(rows.slice(off, off + lim)), { status: 200, headers: { "content-range": `0-0/${rows.length}` } });
  }) as never;
});
afterEach(() => { globalThis.fetch = asli; process.env = { ...env }; });
const nilai = (k: string) => (tabel.pengaturan_aplikasi.find((r) => r.kunci === k) || {}).nilai;

/** Lingkungan Apps Script tiruan; permintaan ke aplikasi dijawab handler sungguhan. */
async function google(fungsi: string, dunia: B) {
  // UrlFetchApp sinkron, sedangkan handler asinkron: jawaban yang belum ada
  // diambil dulu, lalu skrip diulang dari keadaan awal sampai lengkap.
  const jawaban: B[] = [];
  for (let putaran = 0; putaran < 60; putaran++) {
    const d = structuredClone(dunia.data ?? { files: [], folders: [], props: { KUNCI_ARSIP: KUNCI }, sheet: null, triggers: [] });
    let ke = 0, perlu: B | null = null;
    const file = (nama: string, induk: string) => { const f: B = { nama, induk, buang: false, ke: d.files.length }; d.files.push(f); return berkas(f); };
    const berkas = (f: B) => ({ getName: () => f.nama, getUrl: () => "https://drive.google.com/file/d/F" + f.ke + "/view?usp=drivesdk", getDateCreated: () => f.ke, setTrashed: () => { f.buang = true; }, moveTo() {},
      setSharing: (akses: string, izin: string) => { (d.dibagi ??= []).push(f.ke + ":" + akses + ":" + izin); } });
    const folder = (id: string): B => ({
      getId: () => id, getUrl: () => "drive://" + id, createFile: (b: B) => file(b.nama, id),
      createFolder: (n: string) => { d.folders.push(id + "/" + n); return folder(id + "/" + n); },
      getFoldersByName: (n: string) => { let ada = d.folders.includes(id + "/" + n); return { hasNext: () => ada, next: () => { ada = false; return folder(id + "/" + n); } }; },
      getFiles: () => { const l = d.files.filter((f: B) => f.induk === id && !f.buang); return { hasNext: () => l.length > 0, next: () => berkas(l.shift()) }; },
    });
    const sheet = {
      getLastRow: () => d.sheet.length, getLastColumn: () => Math.max(...d.sheet.map((b: any[]) => b.length)),
      getRange: (r: number, c: number, n = 1, m = 1) => ({
        getValues: () => d.sheet.slice(r - 1, r - 1 + n).map((b: any[]) => Array.from({ length: m }, (_x, i) => b[c - 1 + i] ?? "")),
        setValue: (v: unknown) => { d.sheet[r - 1][c - 1] = v; },
      }),
      appendRow: (b: any[]) => d.sheet.push(b), setFrozenRows() {},
    };
    const pemicu = (nama: string) => { const t: B = new Proxy({}, { get: (_x, k) => (k === "create" ? () => { d.triggers.push(nama); } : () => t) }); return t; };
    const blob = (nama: string, isi?: unknown): B => ({ nama, isi, setName(n: string) { this.nama = n; return this; } });
    const ctx: B = {
      Date, JSON, Math, String, Object, Error, RegExp, parseInt,
      Logger: { log() {} }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
      PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => d.props[k] ?? null, setProperty: (k: string, v: string) => { d.props[k] = v; } }) },
      ScriptApp: { WeekDay: { SUNDAY: 0 }, newTrigger: pemicu, getProjectTriggers: () => d.triggers.map((n: string) => ({ getHandlerFunction: () => n, n })), deleteTrigger: (t: B) => { d.triggers = d.triggers.filter((n: string) => n !== t.n); } },
      DriveApp: { Access: { ANYONE_WITH_LINK: "link" }, Permission: { VIEW: "lihat" }, createFolder: (n: string) => folder(n), getFolderById: (id: string) => folder(id),
        getFileById: (id: string) => { const f = d.files.find((x: B) => "F" + x.ke === id); return berkas(f ?? { nama: "x", ke: id }); } },
      SpreadsheetApp: { create: () => { d.sheet = []; return { getId: () => "s", getSheets: () => [sheet] }; }, openById: () => ({ getSheets: () => [sheet] }) },
      Utilities: { sleep() {}, formatDate: (t: Date) => new Date(+t + 8 * 3600000).toISOString().slice(0, 10), newBlob: (isi: string, _t: string, n: string) => blob(n, isi), zip: (isi: B[], n: string) => { d.zip = Object.fromEntries(isi.map((b) => [b.nama, b.isi])); return blob(n); } },
      UrlFetchApp: { fetch: (u: string, o: B) => {
        if (u.startsWith(SUPA)) return { getResponseCode: () => (u.includes(dunia.rusak ?? "∅") ? 404 : 200), getBlob: () => blob("") };
        if (!perlu && ke < jawaban.length) { const j = jawaban[ke++]; return { getResponseCode: () => j.kode, getContentText: () => JSON.stringify(j.isi) }; }
        perlu ??= { u, o }; throw new Error("__perlu__");
      } },
    };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync("docs/arsip-drive/ArsipProkopim.gs", "utf8"), ctx);
    let galat: Error | null = null;
    try { ctx[fungsi](); } catch (e) { galat = e as Error; }
    if (perlu) {
      const { u, o } = perlu as B;
      jawaban.push(await panggil(o.method.toUpperCase(), Object.fromEntries(new URL(u).searchParams), o.headers, o.payload && JSON.parse(o.payload)));
      continue;
    }
    dunia.data = d; dunia.galat = galat;
    return dunia;
  }
  throw new Error("tidak selesai");
}

describe("arsip berkas ke Drive kantor", () => {
  it("menyalin undangan dan sambutan SAH dari acara yang sudah lewat, sekali saja", async () => {
    const g = await google("arsipkanBerkas", {});
    expect(g.galat).toBeNull();
    expect(g.data.files.map((f: B) => f.nama + " @ " + f.induk)).toEqual([
      "2026-03-05 - Undangan - =HYPERLINK(1).pdf @ Arsip Prokopim Hibot/2026/03 Maret/Undangan",
      "2026-04-05 - Undangan - Apel Pagi Sore.jpg @ Arsip Prokopim Hibot/2026/04 April/Undangan",
      "2026-03-05 - Sambutan - =HYPERLINK(1).docx @ Arsip Prokopim Hibot/2026/03 Maret/Sambutan",
    ]);
    expect(g.data.sheet[1][2]).toBe("'=HYPERLINK(1)");
    expect(nilai("arsip_drive").berkas).toMatchObject({ jumlah: 3, total: 3, gagal: 0, galat: null });
    expect(g.data.props.PUTARAN_PENUH).toBeTruthy();
    await google("arsipkanBerkas", g);
    expect(g.data.files).toHaveLength(3);
    expect(nilai("arsip_drive").berkas).toMatchObject({ jumlah: 0, total: 3 });
  });
  it("satu berkas gagal tidak menghentikan yang lain dan dicoba lagi berikutnya", async () => {
    const g = await google("arsipkanBerkas", { rusak: "undangan/1.pdf" });
    expect(g.data.files).toHaveLength(2);
    expect(nilai("arsip_drive").berkas.gagal).toBe(1);
    expect(g.data.props.PUTARAN_PENUH).toBeUndefined();
    g.rusak = undefined;
    await google("arsipkanBerkas", g);
    expect(g.data.files).toHaveLength(3);
  });
});

describe("tautan Drive untuk bukti dukung e-Kinerja", () => {
  it("dikirim sesudah arsip, berkunci alamat berkas sumber, dan tidak dibagikan tanpa izin", async () => {
    const g = await google("arsipkanBerkas", {});
    expect(g.galat).toBeNull();
    const t = nilai("arsip_drive_tautan").tautan;
    const u1 = SUPA + "/storage/v1/object/public/undangan/1.pdf";
    expect(Object.keys(t)).toHaveLength(3);
    expect(t[u1]).toEqual({ d: "https://drive.google.com/file/d/F0/view?usp=drivesdk", j: "undangan" });
    expect(t[SUPA + "/storage/v1/object/public/sambutan/1.docx"].j).toBe("sambutan");
    expect(g.data.dibagi).toBeUndefined();
  });
  it("BAGIKAN_BUKTI = ya membuka berkas untuk pemegang link, sekali saja", async () => {
    const g = await google("arsipkanBerkas", { data: { files: [], folders: [], props: { KUNCI_ARSIP: KUNCI, BAGIKAN_BUKTI: "ya" }, sheet: null, triggers: [] } });
    expect(g.data.dibagi).toEqual(["0:link:lihat", "1:link:lihat", "2:link:lihat"]);
    expect(g.data.sheet.slice(1).map((b: any[]) => b[6])).toEqual(["ya", "ya", "ya"]);
    expect(Object.values(nilai("arsip_drive_tautan").tautan).every((x: any) => x.bagi === true)).toBe(true);
    await google("kirimTautanSekarang", g);
    expect(g.data.dibagi).toHaveLength(3);
  });
  it("membuka berkas berhenti sebelum batas waktu, tautan tetap terkirim, sisanya dilanjutkan", async () => {
    const g = await google("arsipkanBerkas", {});
    g.data.props.BAGIKAN_BUKTI = "ya";
    const asliNow = Date.now;
    let t = 0;
    Date.now = () => (t += 100000);   // setiap panggilan seolah 100 detik berlalu
    try { await google("kirimTautanSekarang", g); } finally { Date.now = asliNow; }
    expect(g.galat).toBeNull();
    expect((g.data.dibagi || []).length).toBeLessThan(3);
    expect(Object.keys(nilai("arsip_drive_tautan").tautan)).toHaveLength(3);
    await google("kirimTautanSekarang", g);
    expect(g.data.dibagi).toHaveLength(3);
  });
  it("peladen menolak tautan yang bukan Drive atau sumber di luar penyimpanan aplikasi", async () => {
    const r = await panggil("POST", { action: "tautan" }, undefined, { tautan: [
      { s: SUPA + "/storage/v1/object/public/undangan/9.pdf", d: "https://drive.google.com/file/d/A/view", j: "undangan" },
      { s: SUPA + "/storage/x", d: "https://jahat.test/x", j: "undangan" },
      { s: "https://lain.test/storage/x", d: "https://drive.google.com/file/d/B/view", j: "undangan" },
    ] });
    expect(r.isi).toEqual({ ok: true, jumlah: 1, ditolak: 2 });
    expect((await panggil("POST", { action: "tautan" }, {}, { tautan: [] })).kode).toBe(401);
    expect((await panggil("GET", { action: "daftar_tautan" }, {})).kode).toBe(401);
  });
});

describe("cadangan data mingguan", () => {
  it("lengkap berhalaman, tanpa rahasia, dan menyimpan 26 terakhir", async () => {
    tabel.audit_log = Array.from({ length: 450 }, (_, id) => ({ id }));
    const lama = Array.from({ length: 27 }, (_, i) => ({ nama: `cadangan-2026-01-${String(i + 1).padStart(2, "0")}.zip`, induk: "Arsip Prokopim Hibot/Cadangan Data", buang: false, ke: i }));
    const g = await google("cadangkanData", { data: { files: [...lama, { nama: "catatan saya.zip", induk: "Arsip Prokopim Hibot/Cadangan Data", buang: false, ke: -1 }], folders: ["Arsip Prokopim Hibot/Cadangan Data"], props: { KUNCI_ARSIP: KUNCI, FOLDER_ARSIP: "Arsip Prokopim Hibot" }, sheet: null, triggers: [] } });
    expect(g.galat).toBeNull();
    expect(JSON.parse(g.data.zip["audit_log.json"])).toHaveLength(450);
    expect(JSON.parse(g.data.zip["users.json"])).toEqual([{ username: "a", nama: "A", detail: { nomor: "2" } }]);
    expect(Object.keys(g.data.zip)).not.toContain("sesi.json");
    expect(g.data.files.filter((f: B) => f.buang).map((f: B) => f.nama)).toEqual(["cadangan-2026-01-01.zip", "cadangan-2026-01-02.zip"]);
    expect(nilai("arsip_drive").cadangan).toMatchObject({ jumlah: 455, total: 26 });
  });
  it("gangguan sebentar dicoba lagi; gangguan lama dilaporkan tanpa menghapus catatan berhasil", async () => {
    tabel.pengaturan_aplikasi = [{ kunci: "arsip_drive", nilai: { cadangan: { berhasil: "2027-01-03T00:00:00Z", jumlah: 9 } } }];
    mati = 1;
    expect((await google("cadangkanData", {})).galat).toBeNull();
    tabel.pengaturan_aplikasi = [{ kunci: "arsip_drive", nilai: { cadangan: { berhasil: "2027-01-03T00:00:00Z", jumlah: 9 } } }];
    mati = 3;
    const g = await google("cadangkanData", {});
    expect(g.galat.message).toBe("Aplikasi menjawab 503");
    expect(nilai("arsip_drive").cadangan).toMatchObject({ berhasil: "2027-01-03T00:00:00Z", galat: { pesan: "Aplikasi menjawab 503" } });
  });
  it("halaman yang terlalu besar diperkecil, tidak terpotong diam-diam", async () => {
    tabel.jadwal = Array.from({ length: 6 }, (_, id) => ({ id, data: { f: "x".repeat(1500000) } }));
    const a = await panggil("GET", { action: "cadangan", tabel: "jadwal" });
    expect(a.isi.baris.length).toBeLessThan(6);
    expect(a.isi.lanjut).toBe(a.isi.baris.length);
  });
});

describe("penjagaan", () => {
  it("tanpa kunci, kunci salah, atau kunci pendek ditolak sebelum basis data disentuh", async () => {
    expect((await panggil("GET", { action: "cadangan", tabel: "users" }, {})).kode).toBe(401);
    expect((await panggil("GET", { action: "cadangan", tabel: "users" }, { "x-kunci-arsip": "salah" })).kode).toBe(401);
    process.env.KUNCI_ARSIP = "pendek";
    expect((await panggil("GET", { action: "tabel" }, { "x-kunci-arsip": "pendek" })).kode).toBe(401);
    expect((await panggil("GET", { action: "status" }, {})).kode).toBe(401);
    expect(permintaan).toEqual([]);
  });
  it("tabel di luar daftar ditolak", async () => {
    for (const t of ["sesi", "survei_pimpinan", "constructor", "users?select=password"]) expect((await panggil("GET", { action: "cadangan", tabel: t })).kode).toBe(400);
  });
  it("pemasangan membuat dua jadwal tetap dan satu lanjutan", async () => {
    expect((await google("pasang", {})).data.triggers).toEqual(["arsipkanBerkas", "cadangkanData", "lanjutkanArsip"]);
  });
  it("tanda di aplikasi", () => {
    const s = Date.parse("2027-01-20T00:00:00Z");
    expect(keadaanArsip(undefined, "berkas", s)).toBe("belum");
    expect(keadaanArsip({ berhasil: "2027-01-19T00:00:00Z", gagal: 0 }, "berkas", s)).toBe("baik");
    expect(keadaanArsip({ berhasil: "2027-01-15T00:00:00Z", gagal: 0 }, "berkas", s)).toBe("telat");
    expect(keadaanArsip({ berhasil: "2027-01-15T00:00:00Z", gagal: 0 }, "cadangan", s)).toBe("baik");
  });
});
