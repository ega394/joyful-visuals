import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
// @ts-expect-error berkas uji JavaScript
import { buatBasis, panggil } from "./bantu/basisTiruan.mjs";
import { KODE_BUTIR } from "../lib/surveiPimpinan.js";

process.env.VITE_SUPABASE_URL = "https://contoh.supabase.co";
process.env.SUPABASE_SERVICE_KEY = "layanan";
process.env.VITE_SUPABASE_ANON_KEY = "umum";
const butuh = createRequire(import.meta.url);
const akun = (username: string, role: string) => ({
  username, role, nama: username, password: "$sha256$" + createHash("sha256").update("rahasia-" + username).digest("hex"),
  disabled: false, session_version: 0, plh_untuk: null, plh_mulai: null, plh_selesai: null });
const isi = (v: number) => Object.fromEntries(KODE_BUTIR.map((k) => [k, v]));

let basis: any, handler: any, n = 0;
const asli = globalThis.fetch;
const pada = (t: string) => vi.setSystemTime(new Date(t));
beforeEach(async () => {
  n++;
  vi.useFakeTimers({ toFake: ["Date"] });
  pada("2026-12-28T10:00:00+08:00");
  basis = buatBasis({ users: [akun("kabag", "kabag"), akun("staf1", "staf"), akun("ksb", "kasubbag_protokol"), akun("walikota", "walikota"), akun("wakilwalikota", "wakilwalikota")], jadwal: [], pengaturan_aplikasi: [], survei_pimpinan: [], audit_log: [] });
  globalThis.fetch = basis.fetch;
  for (const k of Object.keys(butuh.cache)) if (k.includes("/api/")) delete butuh.cache[k];
  vi.resetModules();
  handler = (await import("../../api/room-booking.mjs")).default;
});
afterEach(() => { globalThis.fetch = asli; vi.useRealTimers(); vi.restoreAllMocks(); });

const op = (nama: string, o: any = {}) => panggil(handler, { ...o, kueri: { op: nama, ...(o.kueri || {}) }, ip: "10.2." + n + ".1" });
const masuk = async (u: string) => (await op("akun_masuk", { isi: { username: u, password: "rahasia-" + u } })).d.token;
const cetak = (token: string, responden: string, v: number, periode = "2026-T4") => op("survei_pimpinan", { metode: "POST", token, isi: { periode, responden, jawaban: isi(v), saran: {} } });

describe("survei pimpinan setahun sekali", () => {
  it("Kabag memasukkan kuesioner cetak sejak 1 Desember dan nilainya terbaca di rekap tahun itu", async () => {
    const t = await masuk("kabag");
    expect((await cetak(t, "walikota", 4)).status).toBe(200);
    expect((await cetak(t, "wakilwalikota", 3)).status).toBe(200);
    const r = await op("survei_pimpinan_hasil", { kueri: { tahun: "2026" }, token: t });
    expect(r.status).toBe(200);
    expect(r.d.bolehInput).toBe(true);
    expect(r.d.baris.map((b: any) => [b.periode, b.responden, b.sumber]).sort()).toEqual([["2026-T4", "wakilwalikota", "cetak"], ["2026-T4", "walikota", "cetak"]]);
  });
  it("sebelum 1 Desember, kode triwulan, dan selain Kabag ditolak", async () => {
    const t = await masuk("kabag"), s = await masuk("staf1");
    const awal = await cetak(t, "walikota", 4, "2027-T4");
    expect(awal.status).toBe(409);
    expect(awal.d.error).toMatch(/Tahun 2027 dapat dimasukkan mulai 1 Desember 2027/);
    expect((await cetak(t, "walikota", 4, "2026-T3")).status).toBe(400);
    expect((await cetak(s, "walikota", 4)).status).toBe(403);
  });
  it("formulir pimpinan terbuka 1–15 Januari; isian cetak sudah terbaca di sana dan isian sendiri tidak ditimpa", async () => {
    await cetak(await masuk("kabag"), "walikota", 3);
    let w = await masuk("walikota");
    let f = await op("survei_pimpinan", { token: w });
    expect(f.d).toMatchObject({ periode: null, berikutnya: { label: "Tahun 2026", buka: "2027-01-01" } });
    expect((await op("survei_pimpinan", { metode: "POST", token: w, isi: { jawaban: isi(4), saran: {} } })).status).toBe(409);
    pada("2027-01-02T09:00:00+08:00");
    w = await masuk("walikota");
    f = await op("survei_pimpinan", { token: w });
    expect(f.d.periode).toMatchObject({ kode: "2026-T4", tutup: "2027-01-15" });
    expect(f.d.isian.sumber).toBe("cetak");
    expect((await op("survei_pimpinan", { metode: "POST", token: w, isi: { jawaban: isi(4), saran: {} } })).status).toBe(200);
    const ulang = await cetak(await masuk("kabag"), "walikota", 1);
    expect(ulang.status).toBe(409);
    expect(ulang.d.error).toMatch(/tidak ditimpa/);
  });
});

describe("lembar asli survei pimpinan", () => {
  const kueri = { periode: "2026-T4", responden: "walikota" };
  const lembar = (token: string, o: any = {}) => op("survei_pimpinan_lembar", { token, ...o, kueri: { ...kueri, ...(o.kueri || {}) } });
  const minta = (token: string, x = {}) => lembar(token, { metode: "POST", isi: { ...kueri, nama: "Lembar Wali Kota (1).PDF", jenis: "application/pdf", ukuran: 5000, ...x } });
  const kirim = (d: any) => fetch(d.upload_url, { method: "PUT", body: "x" });

  it("Kabag mengunggah, Kasubbag hanya melihat, dan berkasnya tersimpan privat", async () => {
    const t = await masuk("kabag"), k = await masuk("ksb");
    expect((await minta(t)).status).toBe(409);                    // jawabannya belum dimasukkan
    await cetak(t, "walikota", 3);
    const d = await minta(t);
    expect(d.status).toBe(200);
    expect(d.d.upload_url).toMatch(/\/upload\/sign\/aset-ttd\/survei-pimpinan\/2026\/walikota\/\d{13}-[0-9a-f]{6}_Lembar_Wali_Kota_1\.pdf\?token=/);
    await kirim(d.d);
    const r = await lembar(k);
    expect(r.d.bolehUbah).toBe(false);
    expect(r.d.berkas).toHaveLength(1);
    expect(r.d.berkas[0]).toMatchObject({ judul: "Lembar_Wali_Kota_1.pdf", ukuran: 1000 });
    expect(r.d.berkas[0].url).toContain("/object/sign/aset-ttd/");
    expect((await minta(k)).status).toBe(403);
    expect((await lembar(k, { metode: "DELETE", kueri: { nama: d.d.nama } })).status).toBe(403);
    expect((await lembar(t, { metode: "DELETE", kueri: { nama: d.d.nama } })).status).toBe(200);
    expect((await lembar(t)).d.berkas).toHaveLength(0);
    expect(basis.tabel.audit_log.map((a: any) => a.action)).toEqual(expect.arrayContaining(["survei_pimpinan.lembar_unggah", "survei_pimpinan.lembar_hapus"]));
  });
  it("staf, pimpinan, dan tanpa sesi ditolak", async () => {
    for (const u of ["staf1", "walikota"]) expect((await lembar(await masuk(u))).status).toBe(403);
    expect((await lembar("")).status).toBe(403);
  });
  it("jenis, ukuran, jumlah, dan nama berkas dibatasi", async () => {
    const t = await masuk("kabag");
    await cetak(t, "walikota", 3);
    expect((await minta(t, { jenis: "text/html" })).status).toBe(400);
    expect((await minta(t, { ukuran: 11 * 1024 * 1024 })).status).toBe(400);
    expect((await minta(t, { responden: "../x" })).status).toBe(400);
    for (const nama of ["../../tanda-tangan.png", "tanda-tangan.png", ""]) expect((await lembar(t, { metode: "DELETE", kueri: { nama } })).status).toBe(400);
    for (let i = 0; i < 6; i++) await kirim((await minta(t)).d);
    const lebih = await minta(t);
    expect(lebih.status).toBe(409);
    expect(lebih.d.error).toMatch(/Paling banyak 6/);
  });
});
