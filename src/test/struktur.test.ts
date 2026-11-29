import { describe, it, expect, afterEach } from "vitest";
import { aturKasubbagGabungan, samaPeran, punyaPeran } from "../lib/plh.js";
import { pejabatPerwakilan, jabatanKabag, namaBagianSingkat } from "../lib/sebutan.js";
import {
  modeDari, calonKasubbag, rencanaPeralihan, rencanaPemulihan, rencanaPengalihanTugas, MODE_BARU, MODE_LAMA,
} from "../lib/struktur.js";

const U = [
  { username: "ksb_pro", nama: "Saiful", role: "kasubbag_protokol", disabled: false },
  { username: "ksb_kom", nama: "Juli", role: "kasubbag_komdokpim", disabled: false },
  { username: "agus", nama: "Agus", role: "timkom", disabled: false, plh_untuk: "kasubbag_komdokpim", plh_mulai: "2026-11-01", plh_selesai: "2026-12-05" },
  { username: "lama", nama: "Lama", role: "kasubbag_komdokpim", disabled: true },
];

describe("modeDari", () => {
  it("bawaan mode lama", () => {
    expect(modeDari(null)).toBe(MODE_LAMA);
    expect(modeDari({ mode: "aneh" })).toBe(MODE_LAMA);
    expect(modeDari({ mode: MODE_BARU })).toBe(MODE_BARU);
  });
});

describe("calonKasubbag", () => {
  it("hanya akun aktif, Kasubbag Protokol didahulukan", () => {
    expect(calonKasubbag(U).map((u) => u.username)).toEqual(["ksb_pro", "ksb_kom"]);
  });
});

describe("rencanaPeralihan", () => {
  it("Kasubbag Protokol dipilih, Komdokpim dinonaktifkan", () => {
    const r = rencanaPeralihan(U, { kasubbag: "ksb_pro", lainnya: "nonaktif" }, "2026-11-29");
    expect(r.perubahan).toEqual([
      expect.objectContaining({ username: "ksb_pro", dari: { role: "kasubbag_protokol", disabled: false }, ke: { role: "kasubbag_protokol", disabled: false } }),
      expect.objectContaining({ username: "ksb_kom", ke: { role: "kasubbag_komdokpim", disabled: true } }),
    ]);
    expect(r.peringatan).toHaveLength(1); // PLH Komdokpim milik Agus
  });
  it("Kasubbag Komdokpim dipilih → peran gabungan; Protokol dijadikan staf", () => {
    const r = rencanaPeralihan(U, { kasubbag: "ksb_kom", lainnya: "staf" });
    expect(r.perubahan[0]).toMatchObject({ username: "ksb_kom", ke: { role: "kasubbag_protokol", disabled: false } });
    expect(r.perubahan[1]).toMatchObject({ username: "ksb_pro", ke: { role: "staf", disabled: false } });
  });
  it("menolak pilihan yang bukan Kasubbag aktif", () => {
    expect(rencanaPeralihan(U, { kasubbag: "agus" }).galat).toBeTruthy();
    expect(rencanaPeralihan(U, { kasubbag: "lama" }).galat).toBeTruthy();
    expect(rencanaPeralihan([], { kasubbag: "x" }).galat).toBeTruthy();
  });
  it("PLH yang sudah lewat tidak diperingatkan", () => {
    expect(rencanaPeralihan(U, { kasubbag: "ksb_pro" }, "2026-12-10").peringatan).toHaveLength(0);
  });
});

describe("rencanaPemulihan", () => {
  it("memulihkan keadaan sebelum peralihan", () => {
    const { perubahan: catatan } = rencanaPeralihan(U, { kasubbag: "ksb_kom", lainnya: "nonaktif" });
    const sesudah = U.map((u) => {
      const c = catatan.find((x) => x.username === u.username);
      return c ? { ...u, ...c.ke, ...(c.jabatan ? { jabatan: c.jabatan.ke } : {}) } : u;
    });
    const p = rencanaPemulihan(sesudah, catatan);
    expect(p.perubahan).toEqual([
      expect.objectContaining({ username: "ksb_kom", ke: { role: "kasubbag_komdokpim", disabled: false } }),
      expect.objectContaining({ username: "ksb_pro", ke: { role: "kasubbag_protokol", disabled: false } }),
    ]);
  });
  it("tidak menimpa akun yang diubah sesudah peralihan", () => {
    const { perubahan: catatan } = rencanaPeralihan(U, { kasubbag: "ksb_pro", lainnya: "nonaktif" });
    const sesudah = U.map((u) => (u.username === "ksb_kom" ? { ...u, role: "timkom", disabled: false }
      : u.username === "ksb_pro" ? { ...u, jabatan: "Kepala Subbagian Protokol, Komunikasi, dan Dokumentasi Pimpinan" } : u));
    const p = rencanaPemulihan(sesudah, catatan);
    // ksb_kom tidak ditimpa; ksb_pro hanya jabatan profilnya yang dikembalikan
    expect(p.perubahan.map((c) => c.username)).toEqual(["ksb_pro"]);
    expect(p.perubahan[0].jabatan).toEqual({ dari: "Kepala Subbagian Protokol, Komunikasi, dan Dokumentasi Pimpinan", ke: "" });
    expect(p.peringatan[0]).toMatch(/sudah diubah/);
  });
});


describe("mode Bagian Umum di gerbang kewenangan", () => {
  afterEach(() => aturKasubbagGabungan(false));
  it("mode lama: Kasubbag Protokol bukan Komdokpim", () => {
    expect(samaPeran("kasubbag_protokol", "kasubbag_komdokpim")).toBe(false);
    expect(punyaPeran({ role: "kasubbag_protokol" }, "kasubbag_komdokpim")).toBe(false);
    expect(pejabatPerwakilan()).toHaveLength(4);
    expect(jabatanKabag()).toBe("Kepala Bagian Protokol dan Komunikasi Pimpinan");
  });
  it("mode baru: Kasubbag gabungan juga Kasubbag Komdokpim, sebutan berganti", () => {
    aturKasubbagGabungan(true);
    expect(samaPeran("kasubbag_protokol", "kasubbag_komdokpim")).toBe(true);
    expect(samaPeran("timkom", "kasubbag_komdokpim")).toBe(false);
    expect(punyaPeran({ role: "kasubbag_protokol" }, "kasubbag_komdokpim")).toBe(true);
    // PLH Kasubbag gabungan ikut memegang kedua jabatan
    expect(punyaPeran({ role: "staf", plh_untuk: "kasubbag_protokol", plh_mulai: "2026-01-01", plh_selesai: "2026-01-31" }, "kasubbag_komdokpim", "2026-01-15")).toBe(true);
    expect(pejabatPerwakilan()).toEqual(["Sekretaris Daerah", "Asisten I", "Asisten II"]);
    expect(jabatanKabag()).toBe("Kepala Bagian Umum");
    expect(namaBagianSingkat()).toBe("Bagian Umum");
  });
});

describe("jabatan profil & pengalihan tugas", () => {
  const KB = [...U, { username: "kabag", nama: "Kabag", role: "kabag", disabled: false, jabatan: "Kepala Bagian Protokol dan Komunikasi Pimpinan" }];
  it("jabatan Kabag dan Kasubbag gabungan ikut berganti, lalu dipulihkan", () => {
    const r = rencanaPeralihan(KB, { kasubbag: "ksb_pro", lainnya: "nonaktif" });
    const kb = r.perubahan.find((c) => c.username === "kabag");
    expect(kb.jabatan).toEqual({ dari: "Kepala Bagian Protokol dan Komunikasi Pimpinan", ke: "Kepala Bagian Umum" });
    expect(kb.ke).toEqual(kb.dari);
    const sesudah = KB.map((u) => { const c = r.perubahan.find((x) => x.username === u.username); return c ? { ...u, ...c.ke, ...(c.jabatan ? { jabatan: c.jabatan.ke } : {}) } : u; });
    const p = rencanaPemulihan(sesudah, r.perubahan);
    expect(p.perubahan.find((c) => c.username === "kabag").jabatan.ke).toBe("Kepala Bagian Protokol dan Komunikasi Pimpinan");
  });
  it("naskah dan personil akun yang dinonaktifkan dialihkan", () => {
    const { perubahan } = rencanaPeralihan(U, { kasubbag: "ksb_pro", lainnya: "nonaktif" });
    const ev = [
      { id: 1, tanggal: "2027-01-05", alur: "disetujui", sambutanKasubbag: "ksb_kom", sambutanPenyusun: "ksb_kom", personil: ["ksb_kom", "agus"] },
      { id: 2, tanggal: "2027-01-06", alur: "disetujui", sambutanKasubbag: "ksb_kom", sambutanPenyusun: "agus", sambutanSah: true },
      { id: 3, tanggal: "2026-12-01", alur: "disetujui", sambutanKasubbag: "ksb_kom" },   // lampau
      { id: 4, tanggal: "2027-01-07", alur: "ditolak", personil: ["ksb_kom"] },
    ];
    const t = rencanaPengalihanTugas(ev, perubahan, "2027-01-01");
    expect(t.map((x) => x.id)).toEqual([1, 2]);
    expect(t[0].ubah).toEqual({ sambutanKasubbag: "ksb_pro", sambutanPenyusun: "ksb_pro", personil: ["agus"] });
    expect(t[1].ubah).toEqual({ sambutanKasubbag: "ksb_pro" });
  });
});
