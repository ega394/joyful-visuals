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
  basis = buatBasis({ users: [akun("kabag", "kabag"), akun("staf1", "staf"), akun("walikota", "walikota"), akun("wakilwalikota", "wakilwalikota")], jadwal: [], pengaturan_aplikasi: [], survei_pimpinan: [] });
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
