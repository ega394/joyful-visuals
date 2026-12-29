import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
// @ts-expect-error berkas uji JavaScript
import { buatBasis, panggil } from "./bantu/basisTiruan.mjs";
import { adalahSekda, agendaSekda, menungguWA, sisiSekda } from "../lib/sekda.js";
import { rujukanDisposisi } from "../lib/teruskanDisposisi.js";

process.env.VITE_SUPABASE_URL = "https://contoh.supabase.co";
process.env.SUPABASE_SERVICE_KEY = "layanan";
const butuh = createRequire(import.meta.url);
const akun = (username: string, role: string) => ({ username, role, nama: username, jabatan: "J", noWA: "0800", email: null,
  password: "$sha256$" + createHash("sha256").update("rahasia-" + username).digest("hex"), disabled: false, session_version: 0, plh_untuk: null, plh_mulai: null, plh_selesai: null });
const MENIT = 60000;
const lalu = (m: number) => new Date(Date.now() - m * MENIT).toISOString();
const acara = (id: number, x: Record<string, unknown> = {}) => ({ id, updated_at: "2026-12-20T00:00:00+00:00", data: {
  id, namaAcara: "Acara " + id, tanggal: "2099-12-21", jam: "08:00", alur: "disetujui", untukPimpinan: ["walikota"], statusWK: "diwakilkan", perwakilanWK: "Sekretaris Daerah",
  timeline: [{ action: "wk_diwakilkan", at: lalu(60), actor: "wk", note: "Sekretaris Daerah" }], ...x } });
const terkirim = (id: number, menit = 50, berhasil = true) => ({ id: "l" + id + menit, rujukan: rujukanDisposisi(id, "wk", "penunjukan", "Sekretaris Daerah"), berhasil, state: null, waktu: lalu(menit) });

let basis: any, data: any, wa: any, n = 0;
const asli = globalThis.fetch;
async function siapkan(tabel: Record<string, unknown> = {}, opsi = {}) {
  n++;
  basis = buatBasis({
    users: [akun("seksekda", "sekretaris_sekda"), akun("sespri", "sespri_walikota"), akun("staf1", "staf")],
    jadwal: [acara(1), acara(2, { perwakilanWK: "Asisten Administrasi Umum", timeline: [] }), acara(3, { alur: "menunggu_kabag" })],
    pengaturan_aplikasi: [{ kunci: "disposisi_otomatis", nilai: { aktif: true, jeda_menit: 5 } }],
    buku_pejabat: [{ kunci: "sekretaris daerah", sebutan: "Sekretaris Daerah", nama: "Fulan", nomor: "6281100000001", aktif: true, urutan: 0 }],
    wa_log: [terkirim(1)], jawaban_disposisi: [], antrean_disposisi: [], push_subscriptions: [], ...tabel }, opsi);
  globalThis.fetch = basis.fetch;
  for (const k of Object.keys(butuh.cache)) if (k.includes("/api/")) delete butuh.cache[k];
  vi.resetModules();
  data = (await import("../../api/room-booking.mjs")).default;
  wa = (butuh("../../api/_disposisi.js") as any).tanganiDisposisi;
}
beforeEach(() => siapkan());
afterEach(() => { globalThis.fetch = asli; });
const masuk = async (u: string) => (await panggil(data, { kueri: { op: "akun_masuk" }, isi: { username: u, password: "rahasia-" + u }, ip: "10.2." + n + ".1" })).d.token;
const op = (nama: string, o: any = {}) => panggil(o.lewat || wa, { ...o, kueri: { op: nama, ...(o.kueri || {}) }, ip: "10.2." + n + ".1" });
const jawab = async (isi: object, u = "seksekda") => op("konfirmasi_sekretaris", { isi: { id: 1, pim: "wk", ...isi }, token: await masuk(u) });
const tautan = () => butuh("../../api/_disposisi.js").tautanKonfirmasi(1, "wk", "Sekretaris Daerah").split("/k/")[1];
const sekda = (isi: object) => op("konfirmasi_disposisi", { isi: { t: tautan(), ...isi } });
const buka = async () => (await op("konfirmasi_disposisi", { kueri: { t: tautan() } })).d;

describe("mengenali Sekda", () => {
  it("semua sebutan Sekda, bukan jabatan yang mirip; peladen sama dengan aplikasi", () => {
    const cjs = butuh("../../api/_disposisi.js").adalahSekda;
    for (const s of ["Sekda", "Sekretaris Daerah", "sekretaris  daerah", "Plt. Sekda", "Plh Sekretaris Daerah", "Pj. Sekretaris Daerah Kota Tarakan", "Sekretaris Kota"]) expect([s, adalahSekda(s), cjs(s)]).toEqual([s, true, true]);
    for (const s of ["", "Asisten Sekda", "Sekretaris DPRD", "Sekretaris Daerah Provinsi", "Sekretaris Dewan Perwakilan Rakyat Daerah", "Wakil Wali Kota", "Sekretaris Dinas PUPR"]) expect([s, adalahSekda(s), cjs(s)]).toEqual([s, false, false]);
  });
  it("disposisi yang dialihkan ke Wakil Wali Kota bukan lagi acara Sekda", () => {
    expect(sisiSekda(acara(1).data)).toEqual(["wk"]);
    expect(sisiSekda({ ...acara(1).data, delegasiKeWWK: true })).toEqual([]);
    expect(sisiSekda({ ...acara(1).data, delegasiKeWWK: true, statusWWK: "diwakilkan", perwakilanWWK: "Sekda" })).toEqual(["wwk"]);
    expect(agendaSekda({ ...acara(1).data, alur: "menunggu_kabag" })).toBe(false);
  });
  it("tombol menunggu WA paling lama 15 menit", () => {
    const t = Date.now();
    expect(menungguWA({ kode: "tenang", tenangPada: t + 1000 }, t)).toBe(true);
    expect(menungguWA({ kode: "menunggu", tenangPada: t - 5 * MENIT }, t)).toBe(true);
    expect(menungguWA({ kode: "menunggu", tenangPada: t - 16 * MENIT }, t)).toBe(false);
    for (const kode of ["gagal", "tanpa_nomor", "mati", "manual", "dibaca"]) expect(menungguWA({ kode, tenangPada: t + 1000 }, t)).toBe(false);
  });
});

describe("yang dapat dilihat dan diubah akun Sekretaris Sekda", () => {
  it("seluruh agenda yang sudah tayang, bukan usulan; tidak dapat menyimpan agenda atau berkas", async () => {
    const token = await masuk("seksekda");
    expect((await op("data_jadwal", { lewat: data, token })).d.map((x: any) => x.id)).toEqual([1, 2]);
    expect((await op("data_jadwal", { lewat: data, token, kueri: { select: "id" } })).d).toEqual([{ id: 1 }, { id: 2 }]);
    expect((await op("data_jadwal", { lewat: data, token: await masuk("staf1") })).d).toHaveLength(3);
    expect((await op("data_jadwal_simpan", { lewat: data, token, isi: { id: 1, data: { id: 1 } } })).status).toBe(403);
    expect((await op("data_unggah", { lewat: data, token, isi: { bucket: "undangan", ukuran: 10, jenis: "application/pdf", nama: "a.pdf" } })).status).toBe(403);
    expect((await op("disposisi_kirim", { token, isi: { id: 1 } })).status).toBe(403);
    expect((await op("disposisi_tautan", { token, kueri: { id: 1, pim: "wk", ke: "Sekretaris Daerah" } })).status).toBe(403);
  });
  it("status: hanya jawaban atas nama Sekda; peran lain tidak menerima jawaban", async () => {
    const b = (kunci: string, sebutan: string) => ({ kunci, agenda_id: "1", pim: "wk", sidik: "x", sebutan, jawaban: "lain", keterangan: "k", waktu: lalu(5), oleh: "sekretaris", akun: "seksekda" });
    await siapkan({ jawaban_disposisi: [b("a", "Sekretaris Daerah"), b("b", "Asisten Administrasi Umum")] });
    const j = async (u: string) => (await op("disposisi_status", { token: await masuk(u) })).d.jawaban;
    expect(await j("seksekda")).toEqual([{ agenda_id: "1", pim: "wk", sidik: "x", jawaban: "lain", keterangan: "k", waktu: expect.any(String), oleh: "sekretaris" }]);
    expect(await j("sespri")).toHaveLength(2);
    expect(await j("staf1")).toEqual([]);
  });
  it("menjawab hanya untuk Sekda dan hanya dengan akun ini", async () => {
    expect((await jawab({ id: 2, jawaban: "hadir" })).status).toBe(409);
    expect((await jawab({ pim: "wwk", jawaban: "hadir" })).status).toBe(409);
    expect((await jawab({ jawaban: "hadir" }, "sespri")).status).toBe(403);
    expect((await op("konfirmasi_sekretaris", { isi: { id: 1, pim: "wk", jawaban: "hadir" } })).status).toBe(401);
    expect((await jawab({ jawaban: "lain", keterangan: "" })).status).toBe(400);
    expect(basis.tabel.jawaban_disposisi).toEqual([]);
  });
});

describe("satu jawaban bersama: yang lebih dulu tercatat, Sekda yang terakhir berlaku", () => {
  it("sekretaris lebih dulu: halaman Sekda memberi tahu, Sekda dapat mengubah, lalu sekretaris tidak lagi", async () => {
    expect((await jawab({ jawaban: "hadir" })).status).toBe(200);
    expect(basis.tabel.jawaban_disposisi).toMatchObject([{ jawaban: "hadir", oleh: "sekretaris", akun: "seksekda", sebutan: "Sekretaris Daerah" }]);
    const h = await buka();
    expect(h.jawaban).toMatchObject({ jawaban: "hadir", oleh: "sekretaris" });
    expect(JSON.stringify(h)).not.toMatch(/seksekda|"dalam"|"ev"|wa_log|62811/);
    expect((await jawab({ jawaban: "lain", keterangan: "Dinas luar" })).status).toBe(200);          // sekretaris meralat miliknya
    expect((await sekda({ jawaban: "hadir" })).status).toBe(200);
    expect(basis.tabel.jawaban_disposisi).toMatchObject([{ jawaban: "hadir", keterangan: null, oleh: "pejabat", akun: null }]);
    expect((await buka()).jawaban.oleh).toBeNull();
    const tolak = await jawab({ jawaban: "lain", keterangan: "Dinas luar" });
    expect([tolak.status, tolak.d.error]).toEqual([409, "Sekda sudah menjawab sendiri. Jawaban beliau yang berlaku."]);
    expect(basis.tabel.jawaban_disposisi[0].jawaban).toBe("hadir");
  });
  it("Sekda lebih dulu: sekretaris hanya melihat", async () => {
    await sekda({ jawaban: "lain", keterangan: "Sakit" });
    expect((await jawab({ jawaban: "hadir" })).status).toBe(409);
    expect(basis.tabel.jawaban_disposisi).toMatchObject([{ jawaban: "lain", keterangan: "Sakit" }]);
  });
  it("jawaban lama sebelum kolom `oleh` ada dianggap jawaban Sekda", async () => {
    await sekda({ jawaban: "hadir" });
    delete basis.tabel.jawaban_disposisi[0].oleh;
    expect((await jawab({ jawaban: "lain", keterangan: "xyz" })).status).toBe(409);
  });
  it.each([["belum ada jawaban", false], ["sekretaris sudah menjawab", true]])("menekan bersamaan (%s): jawaban Sekda tidak tertimpa", async (_n, ada) => {
    if (ada) await jawab({ jawaban: "lain", keterangan: "Dinas luar" });
    const token = await masuk("seksekda"), dasar = basis.fetch;
    let sekali = false;
    globalThis.fetch = (async (u: string, o: any = {}) => {
      if (!sekali && String(u).includes("jawaban_disposisi") && ["POST", "PATCH"].includes(o.method)) { sekali = true; await new Promise((s) => setTimeout(s, 5)); await sekda({ jawaban: "hadir" }); }
      return dasar(u, o);
    }) as never;
    const r = await op("konfirmasi_sekretaris", { token, isi: { id: 1, pim: "wk", jawaban: "lain", keterangan: "Rapat" } });
    expect(r.status).toBe(409);
    expect(basis.tabel.jawaban_disposisi).toMatchObject([{ jawaban: "hadir", oleh: "pejabat" }]);
  });
  it("menunggu WA ke Sekda terkirim; bila WA gagal atau nomornya tidak ada, tetap dapat dijawab", async () => {
    const baru = acara(1, { timeline: [{ action: "wk_diwakilkan", at: lalu(10), actor: "wk", note: "Sekretaris Daerah" }] });
    await siapkan({ jadwal: [baru], wa_log: [] });
    const r = await jawab({ jawaban: "hadir" });
    expect([r.status, r.d.error]).toEqual([409, "WA ke Sekda sedang dikirim. Coba lagi beberapa menit lagi."]);
    const tenang = acara(1, { timeline: [{ action: "wk_diwakilkan", at: lalu(1), actor: "wk", note: "Sekretaris Daerah" }] });
    await siapkan({ jadwal: [tenang], wa_log: [terkirim(1, 30, false)] });                        // kegagalan lama; WA barunya belum waktunya
    expect((await jawab({ jawaban: "hadir" })).status).toBe(409);
    await siapkan({ jadwal: [baru], wa_log: [terkirim(1, 0.2, false)] });
    expect((await jawab({ jawaban: "hadir" })).status).toBe(200);
    await siapkan({ jadwal: [baru], wa_log: [], buku_pejabat: [] });
    expect((await jawab({ jawaban: "hadir" })).status).toBe(200);
  });
  it("sebelum migrasi: Sekda tetap dapat menjawab, akun sekretaris diberi tahu belum aktif", async () => {
    await siapkan({}, { tanpaKolom: { jawaban_disposisi: ["oleh", "akun"] } });
    const r = await jawab({ jawaban: "hadir" });
    expect([r.status, r.d.error]).toEqual([503, "Jawaban dari akun ini belum diaktifkan. Hubungi Kabag."]);
    expect((await sekda({ jawaban: "hadir" })).status).toBe(200);
    expect(basis.tabel.jawaban_disposisi).toHaveLength(1);
  });
});

it("notifikasi ke Sekretaris Sekda hanya untuk penunjukan dan pembatalan Sekda", () => {
  const { kabarSekretaris } = butuh("../../api/_disposisi.js");
  const h = (jenis: string, ke: string) => ({ status: "terkirim", t: { jenis, ke, pim: "wk" } });
  const ev = acara(1).data;
  expect(kabarSekretaris(ev, [h("penunjukan", "Asisten I"), h("pembatalan", "Kadis PUPR")])).toEqual([]);
  expect(kabarSekretaris(ev, [h("penunjukan", "Sekretaris Daerah")])).toEqual([{ title: "📨 Sekda ditunjuk mewakili Wali Kota",
    body: "Acara 1 · Senin, 21 Desember 2099, 08:00 WITA. Mohon konfirmasi kehadirannya.", url: "/?agenda=1", tag: "disposisi-1-wk" }]);
  expect(kabarSekretaris(ev, [h("pembatalan", "Sekda")])[0]).toMatchObject({ title: "⛔ Penunjukan Sekda dibatalkan", url: "/?tab=sekda" });
  expect(kabarSekretaris(ev, [h("pembatalan", "Sekda")], { acaraBatal: true })[0].title).toBe("⛔ Kegiatan yang diwakili Sekda dibatalkan");
});
