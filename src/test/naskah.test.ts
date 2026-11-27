import { describe, it, expect } from "vitest";
import {
  statusNaskah, naskahTerlihat, timNaskah, bolehPeriksa, bolehPutuskan, bolehKelola, bolehUnduhNaskah, catatanAktif, poinBelumSelesai,
  periksaLampiran, bersihkanPoin, patchNaskahBaru, patchAjukan, patchKembalikan, patchSahkan, patchBatalSah,
  patchTandaiPoin, ringkasCatatan,
  // @ts-expect-error — modul JS tanpa berkas tipe
} from "../lib/naskah.js";

const U = (role: string, username = role, extra = {}) => ({ role, username, ...extra });
const kabag = U("kabag"), komdok = U("kasubbag_komdokpim"), timkom = U("timkom", "nanda"), wk = U("walikota"), ajudan = U("ajudan_walikota");
const staf = U("staf", "fajar"), protokol = U("kasubbag_protokol");
const ev = (o = {}) => ({ id: 1, sambutanFile: "https://x/naskah.pdf", sambutanNama: "naskah.pdf", ...o });
const T0 = "2026-11-28T02:00:00.000Z";

describe("status naskah", () => {
  it("tanpa berkas = kosong; disahkan = sah; status eksplisit dihormati", () => {
    expect(statusNaskah({})).toBe("kosong");
    expect(statusNaskah(ev({ sambutanSah: true, sambutanStatus: "diajukan" }))).toBe("sah");
    expect(statusNaskah(ev({ sambutanStatus: "draf" }))).toBe("draf");
    expect(statusNaskah(ev({ sambutanStatus: "diajukan" }))).toBe("diajukan");
    expect(statusNaskah(ev({ sambutanStatus: "perbaikan" }))).toBe("perbaikan");
  });
  it("naskah lama (diunggah sebelum alur ini, belum disahkan) = lama", () => {
    expect(statusNaskah(ev())).toBe("lama");
  });
});

describe("siapa boleh melihat berkas naskah", () => {
  it("draf, diajukan, perbaikan: hanya tim naskah (Kabag, Kasubbag Komdokpim, timkom, penyusun)", () => {
    for (const st of ["draf", "diajukan", "perbaikan"]) {
      const e = ev({ sambutanStatus: st, sambutanPenyusun: "rina" });
      expect(naskahTerlihat(e, kabag)).toBe(true);
      expect(naskahTerlihat(e, komdok)).toBe(true);
      expect(naskahTerlihat(e, timkom)).toBe(true);
      expect(naskahTerlihat(e, U("staf", "rina"))).toBe(true);   // penyusun yang ditunjuk
      expect(naskahTerlihat(e, wk)).toBe(false);
      expect(naskahTerlihat(e, ajudan)).toBe(false);
      expect(naskahTerlihat(e, staf)).toBe(false);
      expect(naskahTerlihat(e, protokol)).toBe(false);
      expect(naskahTerlihat(e, null)).toBe(false);
    }
  });
  it("disahkan: terlihat oleh semua", () => {
    const e = ev({ sambutanSah: true, sambutanStatus: "sah" });
    for (const u of [wk, ajudan, staf, protokol, kabag]) expect(naskahTerlihat(e, u)).toBe(true);
  });
  it("naskah lama tetap terlihat oleh semua (tidak hilang dari pimpinan)", () => {
    for (const u of [wk, ajudan, staf]) expect(naskahTerlihat(ev(), u)).toBe(true);
  });
  it("tanpa berkas: tidak terlihat siapa pun", () => {
    expect(naskahTerlihat({}, kabag)).toBe(false);
  });
  it("PLH Kabag ikut tim naskah dan boleh memeriksa", () => {
    const hari = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    const plh = U("staf", "dewi", { plh_untuk: "kabag", plh_mulai: "2000-01-01", plh_selesai: "2999-12-31" });
    expect(hari).toBeTruthy();
    expect(bolehPeriksa(plh)).toBe(true);
    expect(timNaskah(plh, ev())).toBe(true);
  });
});

describe("pengesah yang diberi wewenang Kabag", () => {
  const delegasi = U("kasubbag_komdokpim", "kdp", { can_sahkan_naskah: true });
  const stafDelegasi = U("staf", "rina", { can_sahkan_naskah: true });
  it("boleh memeriksa dan mengesahkan, serta melihat draf", () => {
    expect(bolehPeriksa(delegasi)).toBe(true);
    expect(bolehPeriksa(stafDelegasi)).toBe(true);
    expect(naskahTerlihat(ev({ sambutanStatus: "diajukan" }), stafDelegasi)).toBe(true);
  });
  it("tanpa wewenang (false/kosong) tidak boleh", () => {
    expect(bolehPeriksa(U("kasubbag_komdokpim", "kdp", { can_sahkan_naskah: false }))).toBe(false);
    expect(bolehPeriksa(U("staf", "rina"))).toBe(false);
  });
  it("tidak boleh memutus naskah yang ia susun sendiri; Kabag tetap boleh untuk naskah orang lain", () => {
    expect(bolehPutuskan(delegasi, ev({ sambutanPenyusun: "kdp" }))).toBe(false);
    expect(bolehPutuskan(delegasi, ev({ sambutanPenyusun: "nanda" }))).toBe(true);
    expect(bolehPutuskan(kabag, ev({ sambutanPenyusun: "nanda" }))).toBe(true);
    expect(bolehPutuskan(kabag, ev({ sambutanPenyusun: "kabag" }))).toBe(false);
    expect(bolehPutuskan(staf, ev({ sambutanPenyusun: "nanda" }))).toBe(false);
  });
});

describe("unduh & bagikan naskah: hanya tim protokol yang bertugas", () => {
  const e = ev({ sambutanSah: true, personil: ["fajar", "nanda", "ajudan_wk"] });
  it("personil protokol yang ditugaskan, Kasubbag Protokol, dan Kabag boleh", () => {
    expect(bolehUnduhNaskah(staf, e)).toBe(true);                 // fajar, staf bertugas
    expect(bolehUnduhNaskah(protokol, e)).toBe(true);             // Kasubbag Protokol
    expect(bolehUnduhNaskah(kabag, e)).toBe(true);
  });
  it("staf yang tidak ditugaskan, timkom, pimpinan, dan ajudan tidak boleh", () => {
    expect(bolehUnduhNaskah(U("staf", "rina"), e)).toBe(false);
    expect(bolehUnduhNaskah(timkom, e)).toBe(false);              // nanda: bertugas tapi bukan tim protokol
    expect(bolehUnduhNaskah(wk, e)).toBe(false);
    expect(bolehUnduhNaskah(U("ajudan_walikota", "ajudan_wk"), e)).toBe(false);
    expect(bolehUnduhNaskah(komdok, e)).toBe(false);
    expect(bolehUnduhNaskah(null, e)).toBe(false);
  });
  it("PLH Kasubbag Protokol ikut boleh", () => {
    const plh = U("staf", "dewi", { plh_untuk: "kasubbag_protokol", plh_mulai: "2000-01-01", plh_selesai: "2999-12-31" });
    expect(bolehUnduhNaskah(plh, e)).toBe(true);
  });
});

describe("hak tindakan", () => {
  it("tanpa wewenang tambahan, hanya Kabag yang memeriksa dan mengesahkan", () => {
    expect(bolehPeriksa(kabag)).toBe(true);
    for (const u of [komdok, timkom, wk, ajudan, staf, protokol, null]) expect(bolehPeriksa(u)).toBe(false);
  });
  it("mengunggah, mengajukan, dan menandai poin: timkom, Kasubbag Komdokpim, penyusun", () => {
    const e = ev({ sambutanPenyusun: "rina" });
    expect(bolehKelola(timkom, e)).toBe(true);
    expect(bolehKelola(komdok, e)).toBe(true);
    expect(bolehKelola(U("staf", "rina"), e)).toBe(true);
    expect(bolehKelola(kabag, e)).toBe(false);
    expect(bolehKelola(wk, e)).toBe(false);
    expect(bolehKelola(staf, e)).toBe(false);
  });
});

describe("alur: unggah → ajukan → kembalikan → perbaiki → ajukan → sahkan", () => {
  it("menjalankan seluruh putaran dan merekam riwayat", () => {
    let e: any = ev({ sambutanPenyusun: "nanda" });
    // unggah naskah baru
    e = { ...e, ...patchNaskahBaru(e) };
    expect(statusNaskah(e)).toBe("draf");
    // ajukan
    e = { ...e, ...patchAjukan(e, timkom, T0) };
    expect(statusNaskah(e)).toBe("diajukan");
    // Kabag mengembalikan
    e = { ...e, ...patchKembalikan(e, kabag, { catatan: "Perbaiki sapaan.", poin: ["Sapaan  pembuka ", "", "Data anggaran"], lampiran: { url: "u", nama: "cat.pdf" } }, T0) };
    expect(statusNaskah(e)).toBe("perbaikan");
    expect(naskahTerlihat(e, wk)).toBe(false);
    const c = catatanAktif(e);
    expect(c.poin.map((p: any) => p.teks)).toEqual(["Sapaan pembuka", "Data anggaran"]);
    expect(c.lampiran.nama).toBe("cat.pdf");
    expect(poinBelumSelesai(e)).toBe(2);
    // penyusun menandai poin
    e = { ...e, ...patchTandaiPoin(e, c.id, c.poin[0].id, true) };
    expect(poinBelumSelesai(e)).toBe(1);
    // unggah perbaikan: tetap perbaikan sampai diajukan ulang
    e = { ...e, ...patchNaskahBaru(e) };
    expect(statusNaskah(e)).toBe("perbaikan");
    e = { ...e, ...patchAjukan(e, timkom, T0) };
    expect(statusNaskah(e)).toBe("diajukan");
    // sahkan
    e = { ...e, ...patchSahkan(e, kabag, T0, "Sudah baik.") };
    expect(statusNaskah(e)).toBe("sah");
    expect(e.sambutanKabag).toBe("kabag");
    expect(e.sambutanSelesaiAt).toBe(T0);
    expect(naskahTerlihat(e, wk)).toBe(true);
    expect(e.sambutanRiwayat.map((r: any) => r.aksi)).toEqual(["diajukan", "dikembalikan", "diajukan", "disahkan"]);
    // id putaran unik
    expect(new Set(e.sambutanRiwayat.map((r: any) => r.id)).size).toBe(4);
  });

  it("mengganti naskah yang sudah disahkan mencabut pengesahan dan kembali ke draf", () => {
    const sah = ev({ sambutanSah: true, sambutanStatus: "sah", sambutanKabag: "kabag" });
    const e = { ...sah, ...patchNaskahBaru(sah) };
    expect(statusNaskah(e)).toBe("draf");
    expect(e.sambutanKabag).toBeNull();
  });

  it("mengganti naskah yang sedang diajukan mengembalikannya ke draf (keluar dari antrean Kabag)", () => {
    const e = { ...ev({ sambutanStatus: "diajukan" }), ...patchNaskahBaru(ev({ sambutanStatus: "diajukan" })) };
    expect(statusNaskah(e)).toBe("draf");
  });

  it("batal pengesahan: menunggu pemeriksaan lagi dan tercatat", () => {
    let e: any = ev({ sambutanSah: true, sambutanStatus: "sah", sambutanKabag: "kabag" });
    e = { ...e, ...patchBatalSah(e, kabag, T0) };
    expect(statusNaskah(e)).toBe("diajukan");
    expect(e.sambutanRiwayat.at(-1).aksi).toBe("pengesahan_dibatalkan");
  });

  it("naskah lama bisa dikembalikan: lalu tersembunyi dari pimpinan sampai disahkan", () => {
    const lama = ev();
    expect(naskahTerlihat(lama, wk)).toBe(true);
    const e = { ...lama, ...patchKembalikan(lama, kabag, { catatan: "Revisi.", poin: [] }, T0) };
    expect(naskahTerlihat(e, wk)).toBe(false);
  });
});

describe("lampiran catatan", () => {
  const f = (name: string, size: number, type = "") => ({ name, size, type });
  it("menerima PDF, Word, dan gambar di bawah 1 MB", () => {
    for (const n of ["a.pdf", "a.docx", "a.doc", "a.png", "a.jpg", "a.JPEG", "a.webp", "a.heic"]) expect(periksaLampiran(f(n, 1000))).toBeNull();
    expect(periksaLampiran(null)).toBeNull();
  });
  it("menolak format lain dan berkas di atas 1 MB", () => {
    expect(periksaLampiran(f("a.exe", 10))).toMatch(/PDF, Word, atau gambar/);
    expect(periksaLampiran(f("a.xlsx", 10))).toMatch(/PDF, Word, atau gambar/);
    expect(periksaLampiran(f("a.pdf", 1024 * 1024 + 1))).toMatch(/maksimal 1 MB/);
    expect(periksaLampiran(f("a.pdf", 1024 * 1024))).toBeNull();
  });
});

describe("poin dan ringkasan", () => {
  it("membersihkan spasi, membuang yang kosong, dan membatasi jumlah/panjang", () => {
    expect(bersihkanPoin([" a  b ", "", "  ", "c"])).toEqual(["a b", "c"]);
    expect(bersihkanPoin(Array.from({ length: 50 }, (_, i) => "p" + i))).toHaveLength(30);
    expect(bersihkanPoin(["x".repeat(500)])[0]).toHaveLength(300);
    expect(bersihkanPoin(null)).toEqual([]);
  });
  it("ringkasan memuat catatan dan poin, dipotong bila panjang", () => {
    const r = { catatan: "Perbaiki sapaan.", poin: [{ teks: "Sapaan" }, { teks: "Anggaran" }] };
    expect(ringkasCatatan(r)).toBe("Perbaiki sapaan. — 2 poin: Sapaan; Anggaran");
    expect(ringkasCatatan({ catatan: "x".repeat(400) }, 50)).toHaveLength(50);
    expect(ringkasCatatan(null)).toBe("");
  });
});
