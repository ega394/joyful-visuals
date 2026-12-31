import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
// @ts-expect-error — modul JS tanpa berkas tipe
import { arahanAgenda, arahanUntuk, arahanBaru } from "../lib/arahanPimpinan.js";
// @ts-expect-error — komponen JSX tanpa berkas tipe
import ArahanPimpinan from "../components/ArahanPimpinan.jsx";

const ev = (id: string, x = {}) => ({ id, alur: "disetujui", tanggal: "2026-12-30", untukPimpinan: ["walikota"], personil: ["rina"], catatanPimpinan: "Siapkan data stunting",
  timeline: [{ action: "arahan_pimpinan", actor_role: "walikota", at: "2026-12-29T02:00:00Z" }], ...x });
const id = (l: { ev: { id: string } }[]) => l.map((a) => a.ev.id).join();
const HARI = "2026-12-30";

describe("Arahan pimpinan untuk tim", () => {
  it("menyebut pemberi arahan; tanpa riwayat cukup 'pimpinan'", () => {
    expect(arahanAgenda(ev("a"))).toMatchObject({ isi: "Siapkan data stunting", dari: "Wali Kota" });
    expect(arahanAgenda(ev("a", { timeline: undefined })).dari).toBe("pimpinan");
    expect(arahanAgenda(ev("a", { catatanPimpinan: "  " }))).toBeNull();
  });
  it("lonceng: Kabag dan Kasubbag semuanya, ajudan sesuai pimpinannya, petugas yang ditugaskan", () => {
    const l = [ev("a")];
    for (const r of ["kabag", "kasubbag_protokol", "kasubbag_komdokpim", "ajudan_walikota"]) expect(id(arahanUntuk(l, r, "x", HARI))).toBe("a");
    expect(id(arahanUntuk(l, "staf", "rina", HARI))).toBe("a");
    for (const r of ["staf", "ajudan_wakilwalikota", "walikota", "wakilwalikota"]) expect(arahanUntuk(l, r, "x", HARI)).toEqual([]);
    expect(id(arahanUntuk([ev("a", { delegasiKeWWK: true })], "ajudan_wakilwalikota", "x", HARI))).toBe("a");
  });
  it("lonceng: terbaru dulu; agenda lewat, belum tayang, dan tanpa arahan tidak ikut", () => {
    const baru = ev("b", { timeline: [{ action: "arahan_pimpinan", actor_role: "wakilwalikota", at: "2026-12-30T01:00:00Z" }] });
    const l = [ev("a"), baru, ev("lewat", { tanggal: "2026-12-29" }), ev("draf", { alur: "draft" }), ev("kosong", { catatanPimpinan: "" })];
    expect(id(arahanUntuk(l, "kabag", "x", HARI))).toBe("b,a");
  });
  it("tanda baru hilang sesudah lonceng ditutup, dan muncul lagi untuk arahan berikutnya", () => {
    const a = arahanUntuk([ev("a")], "kabag", "x", HARI)[0];
    expect(arahanBaru(a, "")).toBe(true);
    expect(arahanBaru(a, "2026-12-29T03:00:00Z")).toBe(false);
    expect(arahanBaru(a, "2026-12-29T01:00:00Z")).toBe(true);
  });
  it("ditulis utuh, dan dipasang di tabel komputer, timeline, dan kartu", () => {
    const html = renderToStaticMarkup(<ArahanPimpinan ev={ev("a")} />);
    expect(html).toContain("Arahan Wali Kota: Siapkan data stunting");
    expect(renderToStaticMarkup(<ArahanPimpinan ev={ev("a", { catatanPimpinan: "" })} />)).toBe("");
    const kode = fs.readFileSync("src/ProkopimApp.jsx", "utf8");
    for (const f of ["TableView", "TimelineView", "EventCardPenuh"]) {
      const mulai = kode.indexOf(`function ${f}(`);
      expect(kode.slice(mulai, kode.indexOf("\n}\n", mulai))).toContain("<ArahanPimpinan ev={ev}");
    }
  });
});
