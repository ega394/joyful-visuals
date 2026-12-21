import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const asli = globalThis.fetch;
const env = { ...process.env };
let minta: string[] = [];
const muat = (nama: string) => {
  for (const k of Object.keys(require.cache)) if (/\/api\/_[a-zA-Z]+\.js$/.test(k)) delete require.cache[k];
  return require("../../api/" + nama);
};
const jawab = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });
const pasang = (f: (u: string) => Response | Promise<Response>) => {
  globalThis.fetch = vi.fn(async (u: unknown) => { const s = String(u).split("/rest/v1/")[1] || String(u); minta.push(s); return f(s); }) as unknown as typeof fetch;
};
const res = () => { const r = { kode: 0, isi: {} as Record<string, unknown>, status(k: number) { r.kode = k; return r; }, json(d: Record<string, unknown>) { r.isi = d; return r; }, setHeader() {} }; return r; };
const req = (query = {}) => ({ method: "GET", query, headers: { authorization: "Bearer tok" } });
const U = { username: "a", nama: "A", role: "kabag", disabled: false, session_expires: "2099-01-01T00:00:00Z" };

beforeEach(() => { minta = []; process.env.SUPABASE_URL = "https://contoh.supabase.co"; process.env.SUPABASE_SERVICE_KEY = "k"; });
afterEach(() => { globalThis.fetch = asli; process.env = { ...env }; });

describe("sesi tanpa kueri sia-sia", () => {
  it("tabel sesi yang belum ada hanya dicoba sekali, lalu satu kueri per pemeriksaan", async () => {
    pasang((u) => u.startsWith("sesi?") ? jawab({ code: "PGRST205", message: "Could not find the table" }, 404) : jawab([U]));
    const { verifikasiSesi } = muat("_sesi.js");
    const u = await verifikasiSesi(req());
    expect(u).toMatchObject({ username: "a", role: "kabag" });
    expect(u).not.toHaveProperty("session_expires");
    expect(minta.map((m) => m.split("?")[0])).toEqual(["sesi", "users"]);
    minta = []; await verifikasiSesi(req());
    expect(minta.map((m) => m.split("?")[0])).toEqual(["users"]);
  });
  it("migrasi sesi dijalankan belakangan: token baru tetap dikenali", async () => {
    let ada = false;
    pasang((u) => u.startsWith("sesi?") ? (ada ? jawab([{ username: "a", kedaluwarsa: "2099-01-01T00:00:00Z" }]) : jawab({ code: "PGRST205" }, 404))
      : u.includes("session_token=eq.") ? jawab(ada ? [] : [U]) : jawab([U]));
    const { verifikasiSesi } = muat("_sesi.js");
    await verifikasiSesi(req()); ada = true;
    expect(await verifikasiSesi(req())).toMatchObject({ username: "a" });
  });
  it("sesi kedaluwarsa dan akun nonaktif ditolak", async () => {
    for (const u of [{ ...U, session_expires: "2020-01-01T00:00:00Z" }, { ...U, disabled: true }]) {
      pasang((s) => s.startsWith("sesi?") ? jawab({ code: "PGRST205" }, 404) : jawab([u]));
      const { wajibSesi } = muat("_sesi.js");
      const r = res();
      expect(await wajibSesi(req(), r)).toBeNull();
      expect(r.kode).toBe(401);
    }
  });
  it("basis data macet → 503, bukan 401 yang membuang token", async () => {
    for (const f of [() => jawab({}, 522), () => { throw new DOMException("habis", "TimeoutError"); }]) {
      pasang(f);
      const { wajibSesi } = muat("_sesi.js");
      const r = res();
      expect(await wajibSesi(req(), r)).toBeNull();
      expect(r.kode).toBe(503);
      expect(String(r.isi.error)).toContain("Basis data sedang terganggu");
    }
  });
});

describe("status disposisi", () => {
  it("setelan, buku, dan sapuan tidak diulang untuk setiap perangkat; sapu=1 memaksa sapuan", async () => {
    pasang((u) => u.startsWith("sesi?") ? jawab({ code: "PGRST205" }, 404) : u.startsWith("users?") ? jawab([U])
      : u.startsWith("pengaturan_aplikasi?") ? jawab([{ nilai: { aktif: true, jeda_menit: 5 } }])
      : u.startsWith("buku_pejabat?") ? jawab([{ kunci: "sekda", sebutan: "Sekda", nomor: "628", aktif: true }]) : jawab([]));
    const { tanganiDisposisi } = muat("_disposisi.js");
    const panggil = async (q = {}) => { minta = []; const r = res(); await tanganiDisposisi(req({ op: "disposisi_status", ...q }), r);
      expect(r.kode).toBe(200); expect(r.isi).toMatchObject({ otomatis: true, buku: [{ sebutan: "Sekda", ada_nomor: true }] });
      return minta.map((m) => m.split("?")[0]).sort(); };
    expect(await panggil()).toContain("antrean_disposisi");
    expect(await panggil()).toEqual(["jawaban_disposisi", "users", "wa_log"]);
    expect(await panggil({ sapu: "1" })).toContain("antrean_disposisi");
  });
  it("setelan gagal dibaca → galat, bukan \"otomatis mati\"", async () => {
    pasang((u) => u.startsWith("sesi?") ? jawab({ code: "PGRST205" }, 404) : u.startsWith("users?") ? jawab([U])
      : u.startsWith("pengaturan_aplikasi?") ? jawab({}, 504) : jawab([]));
    const { tanganiDisposisi } = muat("_disposisi.js");
    const r = res(); await tanganiDisposisi(req({ op: "disposisi_status" }), r);
    expect(r.kode).toBe(503);
  });
});
