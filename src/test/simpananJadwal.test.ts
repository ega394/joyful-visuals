import { describe, it, expect } from "vitest";
import { buatPemuatJadwal, UMUR_PENUH_MS } from "../lib/simpananJadwal.js";

type Baris = { id: number; data: Record<string, unknown>; updated_at: string };
const T0 = Date.parse("2026-12-22T00:00:00Z");
const w = (dtk: number) => new Date(T0 + dtk * 1000).toISOString();
const b = (id: number, dtk: number, isi = "a"): Baris => ({ id, data: { id, isi }, updated_at: w(dtk) });

function peladen(awal: Baris[]) {
  const s = { tabel: awal, kueri: [] as string[], status: 200, sela: null as null | (() => void) };
  const ambil = async (k: string) => {
    s.kueri.push(k.startsWith("select=id&") ? "id" : k.includes("updated_at=gt.") ? "berubah" : "penuh");
    if (s.status !== 200) return { ok: false, res: { status: s.status, text: async () => "galat" } };
    const m = /updated_at=gt\.([^&]+)/.exec(k);
    const sejak = m ? Date.parse(decodeURIComponent(m[1])) : -Infinity;
    const rows = s.tabel.filter((x) => Date.parse(x.updated_at) > sejak).map((x) => ({ ...x }));
    if (m && s.sela) { s.sela(); s.sela = null; }
    return { ok: true, rows };
  };
  return { s, ambil };
}
function gudang(isi: unknown = null) {
  const g = { isi, baca: async () => g.isi, tulis: async (x: unknown) => { g.isi = structuredClone(x); }, hapus: async () => { g.isi = null; } };
  return g;
}
const urut = (rows: { id: number; isi: string }[]) => rows.map((r) => r.id + r.isi).sort();

describe("pemuat jadwal hemat", () => {
  it("pembukaan kedua tidak menarik seluruh tabel, tetapi menangkap perubahan, tambahan, dan penghapusan", async () => {
    const { s, ambil } = peladen([b(1, 0), b(2, 1), b(3, 2)]);
    const g = gudang();
    expect(urut(await buatPemuatJadwal({ ambil, gudang: g, kini: () => T0 }).muat())).toEqual(["1a", "2a", "3a"]);
    expect(s.kueri).toEqual(["penuh"]);
    s.kueri.length = 0;
    s.tabel = [b(1, 0), b(2, 900, "ubah"), b(4, 901)];                 // 3 dihapus, 2 berubah, 4 baru
    const p = buatPemuatJadwal({ ambil, gudang: g, kini: () => T0 + 1e6 });
    expect(urut(await p.muat())).toEqual(["1a", "2ubah", "4a"]);
    expect(s.kueri).toEqual(["berubah", "id"]);
    expect(await p.berubah()).toEqual([]);
  });
  it("peran pembaca berganti (mis. mulai menjadi PLH) → semua dimuat ulang", async () => {
    const { s, ambil } = peladen([b(1, 0)]);
    let peran = "staf";
    const p = buatPemuatJadwal({ ambil, gudang: gudang(), kini: () => T0, tanda: () => peran });
    await p.muat(); await p.muat();
    expect(s.kueri.filter((k) => k === "penuh")).toHaveLength(1);
    peran = "kabag,staf";
    expect(await p.berubah()).toBeNull();
    await p.muat();
    expect(s.kueri.filter((k) => k === "penuh")).toHaveLength(2);
  });
  it("agenda yang dibuat di antara dua permintaan tidak dikira terhapus", async () => {
    const { s, ambil } = peladen([b(1, 0)]);
    const p = buatPemuatJadwal({ ambil, gudang: gudang(), kini: () => T0 });
    await p.muat();
    s.sela = () => { s.tabel = [...s.tabel, b(9, 500)]; };
    expect(urut(await p.muat())).toEqual(["1a", "9a"]);
  });
  it("muat penuh lagi setelah sehari atau bila jam perangkat mundur", async () => {
    const { s, ambil } = peladen([b(1, 0)]);
    let kini = T0;
    const p = buatPemuatJadwal({ ambil, gudang: gudang(), kini: () => kini });
    await p.muat(); kini += UMUR_PENUH_MS + 1; await p.muat(); kini -= 5000; await p.muat();
    expect(s.kueri).toEqual(["penuh", "penuh", "penuh"]);
  });
  it("basis data terganggu: galat, tidak disusul muat penuh, salinan tetap ada", async () => {
    const { s, ambil } = peladen([b(1, 0)]);
    const g = gudang();
    await buatPemuatJadwal({ ambil, gudang: g, kini: () => T0 }).muat();
    s.status = 503; s.kueri.length = 0;
    const p = buatPemuatJadwal({ ambil, gudang: g, kini: () => T0 + 1000 });
    await expect(p.muat()).rejects.toThrow("503");
    await expect(p.berubah()).rejects.toThrow("503");
    expect(s.kueri).toEqual(["berubah", "berubah"]);
    expect(urut((await p.tersimpan())!)).toEqual(["1a"]);
  });
  it("sesudah keluar tidak ada yang tersimpan, walau jawaban datang belakangan", async () => {
    const { ambil } = peladen([b(1, 0)]);
    const g = gudang();
    const p = buatPemuatJadwal({ ambil, gudang: g, kini: () => T0 });
    const janji = p.muat(); p.kosongkan(); await janji;
    expect(g.isi).toBeNull();
    expect(await p.tersimpan()).toBeNull();
  });
  it("panggilan bersamaan berbagi satu permintaan; tanpa kolom updated_at tetap jalan", async () => {
    const { s, ambil } = peladen([b(1, 0)]);
    const p = buatPemuatJadwal({ ambil, gudang: gudang(), kini: () => T0 });
    await Promise.all([p.muat(), p.muat(), p.muat()]);
    expect(s.kueri).toEqual(["penuh"]);
    const lama = async (k: string) => k.includes("updated_at") ? { ok: false, res: { status: 400, text: async () => "" } } : { ok: true, rows: [{ data: { id: 1, isi: "a" } }] };
    const q = buatPemuatJadwal({ ambil: lama, gudang: gudang() });
    expect(urut(await q.muat())).toEqual(["1a"]);
    expect(await q.berubah()).toBeNull();
  });
});
