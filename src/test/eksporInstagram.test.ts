import { describe, it, expect, vi, afterEach } from "vitest";
import { uraiCSV, bacaTeks, bacaEkspor, batasCakupan, gabungCakupan, kodePostingan, waktuDariKode } from "../lib/eksporInstagram.js";
import { rekapKomunikasi, rincianPerBulan, periodePemuat } from "../lib/indikatorKinerja.js";
import { simpanUnggahan, bacaPostingan } from "../../api/_instagram.mjs";

const HURUF = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
/** Kode postingan yang dibuat pada waktu tertentu (kebalikan waktuDariKode). */
function kodeUntuk(t: number, acak = 5) {
  let n = (BigInt(t - 1314220021721) << 23n) + BigInt(acak), s = "";
  while (n > 0n) { s = HURUF[Number(n % 64n)] + s; n /= 64n; }
  return s;
}
const w = (s: string) => Date.parse(s + "+08:00");
const dua = (n: number) => String(n).padStart(2, "0");
/** Jam dinding di zona `jam` (selisih UTC), format bulan/tanggal atau tanggal/bulan. */
const tulis = (t: number, jam: number, dmy = false) => {
  const d = new Date(t + jam * 3600000), a = dua(d.getUTCMonth() + 1), b = dua(d.getUTCDate());
  return `${dmy ? b + "/" + a : a + "/" + b}/${d.getUTCFullYear()} ${dua(d.getUTCHours())}:${dua(d.getUTCMinutes())}`;
};
const POS = [w("2026-10-05T12:10:00"), w("2026-11-02T14:30:00"), w("2026-12-20T09:05:00")];
const csv = (jam: (t: number) => number, dmy = false) => "Post ID,Account username,Description,Duration (sec),Publish time,Permalink,Post type\n"
  + POS.map((t, i) => `1${i},humas_tarakan,"Peresmian ""Jembatan"", baris\nkedua ${i}",0,${tulis(t, jam(t), dmy)},https://www.instagram.com/p/${kodeUntuk(t - 60000, i)}/,IG image`).join("\n");
const sekarang = w("2026-12-23T09:00:00");

describe("membaca ekspor Meta Business Suite", () => {
  it("kode postingan memuat waktu pembuatannya", () => {
    expect(kodePostingan("https://www.instagram.com/humas_tarakan/reel/ABC_d-1/?x=1")).toBe("ABC_d-1");
    expect(kodePostingan("https://www.instagram.com/stories/humas_tarakan/123")).toBeNull();
    expect(waktuDariKode(kodeUntuk(POS[0]))).toBe(POS[0]);
  });

  it("CSV: kutipan, baris baru di dalam sel, pemisah titik koma, dan UTF-16", () => {
    expect(uraiCSV('a;b\n"x; ""y""\nz";2\r\n')).toEqual([["a", "b"], ['x; "y"\nz', "2"]]);
    const s = "\uFEFFa,b", b = new Uint8Array(s.length * 2);
    for (let i = 0; i < s.length; i++) { b[i * 2] = s.charCodeAt(i) & 255; b[i * 2 + 1] = s.charCodeAt(i) >> 8; }
    expect(bacaTeks(b.buffer)).toBe("a,b");
  });

  it("jam Pasifik (termasuk peralihan jam musim panas) dikenali sendiri", () => {
    const r = bacaEkspor(csv((t) => (t < Date.UTC(2026, 10, 1, 9) ? -7 : -8)), { sekarang });
    expect(r.zona).toContain("Pasifik");
    expect(r.postingan.map((p: { terbit_at: string }) => Date.parse(p.terbit_at))).toEqual(POS);
    expect(r.postingan[0].caption).toBe('Peresmian "Jembatan", baris\nkedua 0');
    // Tanggal rentang menurut Pasifik: satu hari di belakang WITA untuk jam pagi.
    expect(r).toMatchObject({ dari: "2026-10-04", sampai: "2026-12-19", dilewati: 0 });
    expect(batasCakupan({ dari: "2026-10-04", sampai: "2026-12-19", awalHari: r.awalHari, sekarang }))
      .toEqual({ dari: w("2026-10-04T15:00:00"), sampai: w("2026-12-20T16:00:00") });
  });

  it("jam WITA dan urutan tanggal/bulan dikenali sendiri", () => {
    const r = bacaEkspor(csv(() => 8, true), { sekarang });
    expect(r.zona).toBe("WITA");
    expect(r.postingan.map((p: { terbit_at: string }) => Date.parse(p.terbit_at))).toEqual(POS);
  });

  it("judul kolom bahasa lain tetap terbaca dari isinya", () => {
    const r = bacaEkspor(csv(() => 8).replace(/^.*\n/, "A,B,C,D,E,F,G\n"), { sekarang });
    expect(r.postingan).toHaveLength(3);
    expect(r.postingan[1].caption).toContain("Jembatan");
  });

  it("rentang diusulkan dari nama berkas, tidak melewati hari ini", () => {
    const r = bacaEkspor(csv(() => 8), { sekarang, nama: "Oct-01-2026_Dec-31-2026_123.csv" });
    expect(r).toMatchObject({ dari: "2026-10-01", sampai: "2026-12-23" });
  });

  it("menolak jam yang tidak bisa dipastikan, akun lain, dan berkas yang salah", () => {
    expect(bacaEkspor(csv(() => 8.5), { sekarang }).galat).toContain("tidak dapat dipastikan");
    expect(bacaEkspor(csv(() => 8).replaceAll(",humas_tarakan,", ",akun_lain,"), { sekarang }).galat).toContain("akun lain");
    expect(bacaEkspor("Date,Primary\n2026-12-01T00:00:00,5", { sekarang }).galat).toContain("tautan postingan");
    expect(bacaEkspor("PK\u0003\u0004xx", { sekarang }).galat).toContain("CSV asli");
  });

  it("cakupan tidak melewati saat berkas diunduh; rentang yang bersambung digabung", () => {
    const { awalHari } = bacaEkspor(csv(() => 8), { sekarang });
    const c = batasCakupan({ dari: "2026-12-01", sampai: "2026-12-23", awalHari, diunduh: w("2026-12-23T08:00:00"), sekarang });
    expect(c).toEqual({ dari: w("2026-12-01T00:00:00"), sampai: w("2026-12-23T08:00:00") });
    expect(gabungCakupan([{ dari: 5, sampai: 9 }, { dari: 1, sampai: 5 }, { dari: 20, sampai: 30 }])).toEqual([{ dari: 1, sampai: 9 }, { dari: 20, sampai: 30 }]);
  });
});

describe("IKU 3 dengan berkas unggahan", () => {
  const acara = (o: Record<string, unknown>) => ({ alur: "disetujui", jam: "09:00", jamSelesai: "11:00", zona: "WITA", namaAcara: "Peresmian Jembatan Gunung Lingkas",
    untukPimpinan: ["walikota"], statusWK: "hadir", timeline: [], ...o });
  const cakupan = [{ dari: w("2026-11-01T00:00:00"), sampai: w("2026-12-01T00:00:00") }];
  const postingan = [{ id: "A", caption: "Peresmian Jembatan Gunung Lingkas", permalink: "x", terbit_at: new Date(w("2026-11-02T13:00:00")).toISOString() }];
  const hitung = (evs: unknown[]) => rekapKomunikasi(evs, { sekarang, postingan, cakupan }).berita;

  it("di dalam rentang: cocok = tepat, tanpa postingan = belum selesai", () => {
    expect(hitung([acara({ id: 1, tanggal: "2026-11-02" }), acara({ id: 2, tanggal: "2026-11-10", namaAcara: "Panen Raya Juata" })])).toMatchObject({ tepat: 1, belum: 1 });
  });
  it("di luar rentang: memakai jam persetujuan caption, bukan dianggap belum terbit", () => {
    const luar = acara({ id: 3, tanggal: "2026-12-10", captionStatus: "disetujui", timeline: [{ action: "caption_disetujui", at: new Date(w("2026-12-10T15:00:00")).toISOString() }] });
    const r = rekapKomunikasi([luar], { sekarang, postingan, cakupan });
    expect(r.berita).toMatchObject({ tepat: 1, terlambat: 0 });
    expect(r.butir[0].belumTercakup).toBe(true);
  });
  it("tenggat melewati ujung rentang, atau sebelum pencatatan dimulai: tidak dihitung terlambat", () => {
    expect(hitung([acara({ id: 4, tanggal: "2026-10-05" })]).jumlah).toBe(0);
    const ujung = rekapKomunikasi([acara({ id: 5, tanggal: "2026-11-30", namaAcara: "Panen Raya Juata" })], { sekarang, postingan, cakupan });
    expect(ujung.butir[0].belumTercakup).toBe(true);
  });
});

describe("periode dideteksi dari berkas", () => {
  it("dirinci per bulan; bulan sebelum Oktober ikut dihitung", () => {
    const acara = (id: number, tanggal: string, namaAcara: string) => ({ id, tanggal, namaAcara, alur: "disetujui", jam: "09:00", jamSelesai: "11:00", zona: "WITA", untukPimpinan: ["walikota"], statusWK: "hadir", timeline: [] });
    const pos = (id: string, caption: string, t: string) => ({ id, caption, permalink: id, terbit_at: new Date(w(t)).toISOString() });
    const r = rincianPerBulan([acara(1, "2026-09-25", "Panen Raya Juata"), acara(2, "2026-10-31", "Peresmian Jembatan Gunung Lingkas"), acara(3, "2026-12-03", "Pelantikan Pengurus Karang Taruna"), { ...acara(4, "2026-12-05", "Rapat Kerja"), statusWK: null }], {
      sekarang, cakupan: [{ dari: w("2026-09-23T15:00:00"), sampai: w("2026-12-22T16:00:00") }],
      postingan: [pos("A", "Panen Raya Juata", "2026-09-25T13:00:00"), pos("B", "Peresmian Jembatan Gunung Lingkas", "2026-11-01T07:00:00")],
    });
    expect(r.map((b) => [b.bulan, b.postingan, b.ketemu, b.acara, b.belumHadir])).toEqual([
      ["2026-09", 1, 1, 1, 0], ["2026-10", 0, 1, 1, 0], ["2026-11", 1, 0, 0, 0], ["2026-12", 0, 0, 1, 1]]);
  });
  it("halaman dibuka di periode terkecil yang memuat semua bulannya", () => {
    expect(periodePemuat(["2026-11"])).toEqual({ jenis: "bulan", acuan: "2026-11-01" });
    expect(periodePemuat(["2026-10", "2026-11", "2026-12"])).toEqual({ jenis: "triwulan", acuan: "2026-12-01" });
    expect(periodePemuat(["2027-03", "2027-04"])).toEqual({ jenis: "tahun", acuan: "2027-04-01" });
    expect(periodePemuat([])).toBeNull();
  });
});

describe("penyimpanan unggahan (tanpa token)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  function pasang() {
    const isi = new Map<string, Record<string, string>>();
    vi.stubEnv("IG_TOKEN", ""); vi.stubEnv("SUPABASE_SERVICE_KEY", "k"); vi.stubEnv("SUPABASE_URL", "https://sb.contoh");
    vi.stubGlobal("fetch", async (url: string, init: { method?: string; body?: string } = {}) => {
      if (init.method === "POST") { for (const r of JSON.parse(init.body!)) isi.set(r.id, r); return new Response(null, { status: 201 }); }
      const id = new URL(url).searchParams.get("id"), semua = [...isi.values()];
      return new Response(JSON.stringify(semua.filter((r) => r.id.startsWith("cakupan:") === (id === "like.cakupan:*"))), { status: 200 });
    });
    return isi;
  }
  const p = { permalink: "https://www.instagram.com/reel/ABCDE12/", caption: "a", terbit_at: "2026-11-02T05:00:00Z" };
  const cakupan = { dari: w("2026-11-01T00:00:00"), sampai: w("2026-12-01T00:00:00") };

  it("belum ada unggahan → belum tersambung; sesudah unggahan lengkap → aktif dengan rentangnya", async () => {
    const isi = pasang();
    expect((await bacaPostingan({ sejak: "2026-10-01" })).status).toMatchObject({ tersambung: false });
    await simpanUnggahan({ postingan: [p], oleh: "kabag", sekarang });
    expect((await bacaPostingan({ sejak: "2026-10-01" })).status.tersambung).toBe(false);   // kiriman terakhir belum tiba
    await simpanUnggahan({ postingan: [p], cakupan, oleh: "kabag", sekarang });
    const r = await bacaPostingan({ sejak: "2026-10-01" });
    expect(r.status).toMatchObject({ tersambung: true, sumber: "unggahan", cakupan: [cakupan], oleh: "kabag" });
    expect(r.postingan.map((x: { id: string }) => x.id)).toEqual(["kode:ABCDE12"]);
    expect(isi.size).toBe(2);   // unggah ulang tidak menggandakan
  });

  it("menolak isi yang tidak sah", async () => {
    pasang();
    for (const buruk of [{ ...p, permalink: "https://contoh.id/p/ABCDE12/" }, { ...p, terbit_at: "2027-06-01T00:00:00Z" }, null])
      await expect(simpanUnggahan({ postingan: [buruk], oleh: "x", sekarang })).rejects.toMatchObject({ salahIsi: true });
    await expect(simpanUnggahan({ postingan: [p], cakupan: { dari: 5, sampai: 3 }, oleh: "x", sekarang })).rejects.toMatchObject({ salahIsi: true });
  });
});
