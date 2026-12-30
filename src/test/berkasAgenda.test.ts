import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error modul JavaScript
import { undanganDitinggalkan, berkasTersimpan } from "../lib/berkasAgenda.js";

const u = (n: string) => "https://contoh.supabase.co/storage/v1/object/public/undangan/" + n;

describe("undangan yang boleh dibuang", () => {
  it("diganti atau dilepas: hanya yang lama", () => {
    expect(undanganDitinggalkan({ undanganFile: u("1/a.pdf") }, { undanganFile: u("1/b.pdf") })).toEqual([u("1/a.pdf")]);
    expect(undanganDitinggalkan({ undanganFile: u("1/a.pdf") }, { undanganFile: null })).toEqual([u("1/a.pdf")]);
    expect(undanganDitinggalkan({ undanganFile: u("1/a.pdf") }, null)).toEqual([u("1/a.pdf")]);
  });
  it("tidak berubah: tidak ada yang dibuang", () => {
    const ev = { undanganFile: u("1/a.pdf"), usulanEdit: { undanganFile: u("1/b.pdf") } };
    expect(undanganDitinggalkan(ev, { ...ev, statusWK: "hadir" })).toEqual([]);
    expect(undanganDitinggalkan(undefined, ev)).toEqual([]);
  });
  it("usulan perubahan: disetujui membuang yang lama, ditolak membuang yang diusulkan", () => {
    const ev = { undanganFile: u("1/a.pdf"), usulanEdit: { undanganFile: u("1/b.pdf") } };
    expect(undanganDitinggalkan(ev, { undanganFile: u("1/b.pdf"), usulanEdit: null })).toEqual([u("1/a.pdf")]);
    expect(undanganDitinggalkan(ev, { undanganFile: u("1/a.pdf"), usulanEdit: null })).toEqual([u("1/b.pdf")]);
    const sama = { undanganFile: u("1/a.pdf"), usulanEdit: { undanganFile: u("1/a.pdf") } };
    expect(undanganDitinggalkan(sama, { undanganFile: u("1/a.pdf"), usulanEdit: null })).toEqual([]);
  });
  it("base64, blob, dan tautan luar tidak pernah dibuang", () => {
    for (const x of ["data:application/pdf;base64,AA", "blob:https://x/1", "https://contoh.go.id/a.pdf", "", null, 5]) expect(berkasTersimpan(x)).toBe(false);
    expect(undanganDitinggalkan({ undanganFile: "data:application/pdf;base64,AA" }, { undanganFile: null })).toEqual([]);
  });
  it("aplikasi membuang undangan hanya sesudah agenda tersimpan atau terhapus", () => {
    const s = readFileSync("src/ProkopimApp.jsx", "utf8");
    // Setiap panggilan berada di dalam .then() milik simpanan atau penghapusan.
    const potong = s.split("buangUndanganLama(").slice(0, -1).filter((b) => !b.endsWith("function "));
    expect(potong).toHaveLength(3);
    potong.forEach((b) => expect(b.slice(-420)).toMatch(/(dbUbah|dbDelete)\([^\n]*\.then\([^]*$/));
    expect(s.match(/storageDelete\("undangan"/g)).toHaveLength(1);
  });
});
