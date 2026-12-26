import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
// @ts-expect-error berkas uji JavaScript
import { buatBasis, panggil } from "./bantu/basisTiruan.mjs";

process.env.VITE_SUPABASE_URL = "https://contoh.supabase.co";
process.env.SUPABASE_SERVICE_KEY = "layanan";
const hash = (s: string) => "$sha256$" + createHash("sha256").update(s).digest("hex");
const asli = globalThis.fetch;
let basis: any, k: any, sesi: any, unggahan: any[];

/** Peramban (src/) berbicara dengan peladen sungguhan (api/) di atas basis data tiruan. */
beforeEach(async () => {
  localStorage.clear(); vi.resetModules(); unggahan = [];
  basis = buatBasis({
    users: ["a", "b"].map((u) => ({ username: u, role: "staf", nama: u, password: hash("sandi-" + u), disabled: false, session_version: 0, plh_untuk: null })),
    jadwal: Array.from({ length: 950 }, (_, i) => ({ id: i + 1, data: { id: i + 1, tanggal: "2026-12-01" }, updated_at: "2026-12-01T00:00:00+00:00" })),
    pengaturan_aplikasi: [], audit_log: [],
  });
  globalThis.fetch = basis.fetch;
  const handler = (await import("../../api/room-booking.mjs")).default;
  globalThis.fetch = (async (u: string, o: any = {}) => {
    if (String(u).startsWith("https://")) { if (o.method === "PUT") unggahan.push({ u, o }); return basis.fetch(u, o); }
    const url = new URL(u, "http://x"), h = new Headers(o.headers || {});
    const r = await panggil(handler, { kueri: Object.fromEntries(url.searchParams), metode: o.method, isi: o.body ? JSON.parse(o.body) : undefined, token: (h.get("authorization") || "").slice(7) });
    return new Response(JSON.stringify(r.d), { status: r.status, headers: r.headers["content-range"] ? { "content-range": r.headers["content-range"] } : {} });
  }) as any;
  k = await import("../lib/dataPeladen.js"); sesi = await import("../roomAuth.js");
});
afterEach(() => { globalThis.fetch = asli; vi.restoreAllMocks(); });
const masuk = async (u: string) => {
  const d = await k.mintaPublik("akun_masuk", { isi: { username: u, password: "sandi-" + u } });
  sesi.simpanTokenSesi(u, d.token, d.ttl_ms); sesi.setPenggunaSesi(d.pengguna); return d;
};

describe("peramban ke peladen", () => {
  it("seluruh halaman agenda terambil tanpa ganda", async () => {
    await masuk("a");
    const h = await k.ambilJadwal("select=id,data,updated_at&order=id");
    expect(h.ok).toBe(true); expect(h.rows).toHaveLength(950); expect(new Set(h.rows.map((x: any) => x.id)).size).toBe(950);
    expect((await k.ambilJadwal("select=id,data,updated_at&updated_at=gt." + encodeURIComponent("2026-12-02T00:00:00+00:00") + "&order=updated_at.asc")).rows).toEqual([]);
  });
  it("simpan, hapus, unggah, dan hapus berkas", async () => {
    await masuk("a");
    await k.simpanJadwal(5000, { id: 5000, submittedBy: "a" });
    expect(basis.tabel.jadwal.find((x: any) => x.id === 5000).data.submittedBy).toBe("a");
    await k.hapusJadwal(5000);
    expect(basis.tabel.jadwal.some((x: any) => x.id === 5000)).toBe(false);
    const url = await k.unggahBerkas("undangan", 12, new File(["%PDF"], "u.pdf", { type: "application/pdf" }), "Undangan Rapat.pdf");
    expect(url).toMatch(/\/public\/undangan\/12\/\d+_Undangan_Rapat\.pdf$/);
    expect(unggahan).toHaveLength(1); expect(unggahan[0].o.body).toBeInstanceOf(FormData);
    await k.hapusBerkas("undangan", url);
    expect([...basis.berkas.entries()].some(([j, m]: any) => m === "DELETE" && j.endsWith("Undangan_Rapat.pdf"))).toBe(true);
    await expect(k.simpanJadwal("x y", {})).rejects.toThrow("tidak sah");
  });
  it("perangkat versi lama ditukar sekali tanpa masuk ulang; sesudah ditutup harus masuk", async () => {
    localStorage.setItem("rb_admin_token", JSON.stringify({ username: "a", token: "basi", exp: Date.now() + 9e6 }));
    const d = await k.pulihkanSesi({ username: "a", password: hash("sandi-a") });
    expect(d.pengguna.username).toBe("a"); expect(localStorage.getItem("rb_admin_token")).toBeNull();
    await expect(k.pulihkanSesi({ username: "b" })).rejects.toMatchObject({ status: 401 });
  });
  it("dua akun di satu peramban tidak saling menimpa token", async () => {
    await masuk("a"); await masuk("b"); sesi.clearAdminToken("b");
    expect((await k.mintaSebagai({ username: "a" }, "akun_sesi")).pengguna.username).toBe("a");
  });
  it("sesi dicabut → aplikasi diberi tahu; gangguan basis data tidak", async () => {
    await masuk("a"); const kabar = vi.fn(); window.addEventListener("prokopim:sesi-habis", kabar as any);
    basis.gangguan = true; await expect(k.ambilPengguna()).rejects.toMatchObject({ status: 503 });
    expect(kabar).not.toHaveBeenCalled();
    basis.gangguan = false; basis.tabel.users[0].session_version = 1;
    await expect(k.ambilPengguna()).rejects.toMatchObject({ status: 401 });
    expect(kabar.mock.calls[0][0].detail.sebab).toBe("kredensial");
  });
});
