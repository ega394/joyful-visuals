import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { perluSusulan, jamWita } from "../lib/susulanCron.js";

const asli = globalThis.fetch;
const env = { ...process.env };
const UTC = (jam: string) => new Date("2027-01-05T" + jam + ":00Z");   // Selasa; WITA = UTC+8
type Baris = Record<string, unknown>;
let agenda: Baris[], akun: Baris[], langganan: Baris[], log: Baris[], wa: { target: string; message: string }[], macet: (u: string, m: string) => boolean, setelan: Baris | null, tertulisTapiHilang: boolean;

const JADWAL = [{ id: 1, alur: "disetujui", tanggal: "2027-01-05", jam: "09:00", namaAcara: "Rapat Koordinasi", lokasi: "Aula", untukPimpinan: ["walikota"], statusWK: "hadir", personil: ["x"] }];
const USERS = [{ username: "wk", nama: "WK", role: "walikota", noWA: "0811000001" }, { username: "ajd", nama: "Ajudan", role: "ajudan_walikota", noWA: "0811000002" }];
const jawab = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });

beforeEach(() => {
  agenda = JADWAL; akun = USERS; langganan = []; log = []; wa = []; macet = () => false; setelan = null; tertulisTapiHilang = false;
  Object.assign(process.env, { SUPABASE_URL: "https://contoh.supabase.co", SUPABASE_SERVICE_KEY: "k", FONNTE_TOKEN: "f", CRON_SECRET: "rahasia", VERCEL_PROJECT_PRODUCTION_URL: "prokopim.tarakankota.go.id" });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.resetModules();
  globalThis.fetch = vi.fn(async (url: unknown, o: { method?: string; body?: string } = {}) => {
    const u = String(url), m = o.method || "GET";
    if (u.includes("api.fonnte.com/send")) { wa.push(JSON.parse(o.body!)); return jawab({ status: true, id: ["1"] }); }
    const p = u.split("/rest/v1/")[1] || "";
    if (macet(p, m)) throw new DOMException("habis", "TimeoutError");
    if (p.startsWith("notif_daily_log")) {
      const jenis = /notif_type=eq\.(\w+)/.exec(p)?.[1];
      if (m === "POST") {
        const b = JSON.parse(o.body!);
        if (log.some((x) => x.notif_type === b.notif_type)) return jawab([]);
        log.push(b);
        if (tertulisTapiHilang) throw new DOMException("habis", "TimeoutError");
        return jawab([b], 201);
      }
      if (m === "DELETE") { log = log.filter((x) => x.notif_type !== jenis); return new Response(null, { status: 204 }); }
      return jawab(jenis ? log.filter((x) => x.notif_type === jenis) : log);
    }
    if (p.startsWith("jadwal")) return jawab(agenda.map((data) => ({ data })));
    if (p.startsWith("users") && !p.includes("disabled=is.true")) return jawab(akun);
    if (p.startsWith("push_subscriptions") && p.includes("username=eq.")) return jawab(langganan.filter((x) => p.includes("username=eq." + x.username)));
    if (p.startsWith("pengaturan_aplikasi?kunci=eq.wa_grup_pagi")) return jawab(setelan ? [{ nilai: setelan }] : []);
    return jawab([]);
  }) as unknown as typeof fetch;
});
afterEach(() => { globalThis.fetch = asli; process.env = { ...env }; vi.useRealTimers(); });

async function cron(query: Baris) {
  const { default: handler } = await import("../../api/notif-cron.mjs");
  const r = { kode: 0, isi: {} as Baris, status(k: number) { r.kode = k; return r; }, json(d: Baris) { r.isi = d; return r; } };
  await handler({ query, headers: { authorization: "Bearer rahasia", host: "prokopim.tarakankota.go.id" } } as never, r as never);
  return r;
}
const jenisLog = () => log.map((x) => x.notif_type);

describe("kabar terjadwal ketika basis data macet", () => {
  it("jadwal tidak terbaca: tidak mengirim dan tidak menandai terkirim", async () => {
    vi.setSystemTime(UTC("00:00"));
    macet = (u) => u.startsWith("jadwal");
    const r = await cron({ type: "pimpinan" });
    expect(r.kode).toBe(503);
    expect(wa).toEqual([]);
    expect(log).toEqual([]);
  });

  it("susulan mengirim yang tertinggal sekali saja", async () => {
    vi.setSystemTime(UTC("00:35"));   // 08.35 WITA
    expect((await cron({ type: "susulan" })).kode).toBe(200);
    expect(jenisLog().sort()).toEqual(["pagi", "pimpinan"]);
    expect(wa.map((x) => x.target)).toEqual(["0811000001", "0811000002"]);
    expect(wa[0].message).toContain("Rapat Koordinasi");
    await cron({ type: "susulan" });
    await cron({ type: "pagi" });
    expect(wa).toHaveLength(2);
  });

  it("kunci tertulis tetapi jawabannya hilang: tetap terkirim", async () => {
    vi.setSystemTime(UTC("00:00"));
    tertulisTapiHilang = true;
    expect((await cron({ type: "pimpinan" })).kode).toBe(200);
    expect(wa).toHaveLength(1);
  });

  it("kunci tidak dapat ditulis: tidak mengirim", async () => {
    vi.setSystemTime(UTC("00:00"));
    macet = (u, m) => u.startsWith("notif_daily_log") && m === "POST";
    expect((await cron({ type: "pimpinan" })).kode).toBe(503);
    expect(wa).toEqual([]);
  });

  it("grup: slot sebelum jam pilihan diam; slot sesudahnya mengirim bila belum", async () => {
    vi.setSystemTime(UTC("22:30"));
    const h = (await import("../../api/notif-cron.mjs"));
    expect(h).toBeTruthy();
    setelan = { aktif: true, id: "120363012345678901@g.us", jam: "06:30" };
    vi.setSystemTime(new Date("2027-01-04T22:00:00Z"));
    expect((await cron({ type: "grup", jam: "0600" })).isi.skipped).toBe(true);
    macet = (u) => u.startsWith("jadwal");
    expect((await cron({ type: "grup", jam: "0630" })).kode).toBe(503);
    expect(log).toEqual([]);
    macet = (u) => u.startsWith("pengaturan_aplikasi?kunci=eq.wa_grup_pagi");
    expect((await cron({ type: "grup", jam: "0630" })).kode).toBe(503);
    macet = () => false;
    expect((await cron({ type: "grup", jam: "0700" })).kode).toBe(200);
    expect(wa.map((x) => x.target)).toEqual(["120363012345678901@g.us"]);
    expect((await cron({ type: "grup", jam: "0730" })).isi.skipped).toBe(true);
    expect(wa).toHaveLength(1);
  });

  it("grup: susulan tidak pernah mengirim ke grup", async () => {
    setelan = { aktif: true, id: "120363012345678901@g.us", jam: "05:00" };
    for (const jam of ["00:35", "02:18"]) {   // 08.35 dan 10.18 WITA
      vi.setSystemTime(UTC(jam));
      expect((await cron({ type: "susulan" })).kode).toBe(200);
    }
    expect(wa.map((x) => x.target)).toEqual(["0811000001", "0811000002"]);
    expect(jenisLog()).not.toContain("grup");
  });

  it("kabar pagi tidak disusulkan sesudah tengah hari", () => {
    expect(jamWita(Date.parse("2027-01-05T00:30:00Z"))).toBe("08:30");
    expect(perluSusulan("08:30", ["pagi"])).toEqual(["pimpinan"]);
    expect(perluSusulan("18:10", [])).toEqual(["ajudan", "pending", "survei_ruangan"]);
    expect(perluSusulan("06:00", [])).toEqual([]);
  });

  it("pengingat evaluasi: notifikasi aplikasi; WA hanya pada sore terakhir bagi yang tanpa notifikasi", async () => {
    const kirim = vi.fn(async (_s: unknown, _isi: string) => ({}));
    // Modul yang sama dengan yang dipakai api/ (dipasang di api/node_modules).
    const webpush = createRequire(path.resolve(__dirname, "../../api/notif-cron.mjs"))("web-push");
    vi.spyOn(webpush, "setVapidDetails").mockImplementation(() => {});
    vi.spyOn(webpush, "sendNotification").mockImplementation(kirim);
    Object.assign(process.env, { VAPID_PUBLIC: "p", VAPID_PRIVATE: "r" });
    akun = [{ username: "sari", nama: "Sari", role: "staf", noWA: "0811000003" }, { username: "budi", nama: "Budi", role: "staf", noWA: "0811000004" }];
    langganan = [{ username: "sari", endpoint: "https://e/1", subscription: { endpoint: "https://e/1" } }];
    // Senin 11 Januari 2027; batasnya Rabu 13 Januari.
    agenda = [{ id: 9, alur: "disetujui", tanggal: "2027-01-11", jam: "09:00", jamSelesai: "10:00", namaAcara: "Upacara Senin", untukPimpinan: ["walikota"], statusWK: "hadir", personil: ["sari", "budi"], evaluasi: {} }];
    const evaluasi = () => kirim.mock.calls.map((c) => JSON.parse(c[1])).filter((x) => x.tag === "pengingat-evaluasi");
    vi.setSystemTime(new Date("2027-01-11T08:00:00Z"));
    await cron({ type: "pending" });
    expect(evaluasi()).toHaveLength(1);
    expect(evaluasi()[0].body).toBe("Upacara Senin. Batasnya Rabu, 13 Jan. Cukup satu petugas yang mengisi.");
    expect(wa).toEqual([]);
    log = [];
    vi.setSystemTime(new Date("2027-01-13T08:00:00Z"));
    await cron({ type: "pending" });
    expect(evaluasi()[1].body).toContain("Batasnya malam ini pukul 24.00.");
    expect(wa.map((x) => x.target)).toEqual(["0811000004"]);
    expect(wa[0].message).toContain("Upacara Senin");
    log = [];
    agenda = [{ ...agenda[0], evaluasi: { budi: { submitted: true, tipe: "Protokol", fakta: { hadir: "ya", tempat: "ya", upacara: "tb" }, savedAt: "2027-01-13T00:00:00Z" } } }];
    await cron({ type: "pending" });
    expect(evaluasi()).toHaveLength(2);
    expect(wa).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it("susulan terjadwal tiga kali sehari", () => {
    const v = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../vercel.json"), "utf8"));
    expect(v.crons.filter((c: { path: string }) => c.path.includes("type=susulan")).map((c: { schedule: string }) => c.schedule)).toEqual(["30 0 * * *", "30 1 * * *", "0 10 * * *"]);
  });
});
