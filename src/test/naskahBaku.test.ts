import { describe, it, expect } from "vitest";
// Modul peladen CommonJS; hanya fungsi murni yang diuji di sini (cetak PDF/DOCX
// memerlukan pustaka peladen dan diuji terpisah dengan contoh berkas).
// @ts-expect-error — modul JS tanpa berkas tipe
import nb from "../../api/_naskahBaku.js";
import {
  keTiptap, dariTiptap, naskahBaru, pecahJudul, waktuNaskah, salamWaktu, penandaTanganBawaan,
  pantunKeTeks, pantunDariTeks, rakitNaskah, masihKerangka, PENANDA_TANGAN,
  // @ts-expect-error — modul JS tanpa berkas tipe
} from "../lib/naskahEditor.js";

const { rapikan, imporHtml, butirHtml, amankan } = nb;

// HTML seperti keluaran mammoth untuk pointer format baku
const HTML = [
  "<p><strong>POINTER SAMBUTAN</strong></p>", "<p><strong>WALI KOTA TARAKAN</strong></p>", "<p>PADA</p>",
  "<p><strong>PERESMIAN TAMAN KOTA BARU</strong></p>", "<p><strong>KELURAHAN KARANG ANYAR</strong></p>",
  "<p>Selasa, 6 Oktober 2026 | Pukul 14.00 WITA</p>", "<p>Taman Kota Baru</p>",
  "<ul><li><em>Assalamu’alaikum Warahmatullahi Wabarakatuh,</em> selamat siang.</li>",
  "<li><strong>Yang terhormat:</strong></li></ul>",
  "<ol><li>Ketua DPRD Kota Tarakan;</li><li>Hadirin yang berbahagia.</li></ol>",
  "<p></p>",
  "<ul><li>Puji syukur &amp; terima kasih kepada <u>panitia</u>.</li>",
  "<li><strong><em>Hadirin yang saya hormati,</em></strong></li>",
  "<li><em>Wassalamu’alaikum Warahmatullahi Wabarakatuh,</em> dan salam sejahtera.</li></ul>",
  "<p><strong>WALI KOTA TARAKAN,</strong></p>", "<p><strong>dr. H. KHAIRUL, M.Kes.</strong></p>",
  "<p><strong>PANTUN</strong></p>",
  "<p><em>Baris satu,</em></p>", "<p><em>Baris dua;</em></p>", "<p><em>Baris tiga,</em></p>", "<p><em>Baris empat.</em></p>",
  "<p></p>",
  "<p><em>Bait dua a,</em></p>", "<p><em>Bait dua b.</em></p>",
].join("");

describe("impor Word (HTML mammoth) ke naskah format baku", () => {
  const n = imporHtml(HTML);
  it("kepala naskah: judul, waktu, tempat; label baku dibuang", () => {
    expect(n.judul).toEqual(["PERESMIAN TAMAN KOTA BARU", "KELURAHAN KARANG ANYAR"]);
    expect(n.waktu).toBe("Selasa, 6 Oktober 2026 | Pukul 14.00 WITA");
    expect(n.tempat).toBe("Taman Kota Baru");
  });
  it("isi: poin, daftar bernomor, gaya huruf dan entitas", () => {
    expect(n.blok.map((b: any) => b.j)).toEqual(["p", "p", "daftar", "p", "p", "p"]);
    expect(n.blok[2].butir).toHaveLength(2);
    expect(n.blok[0].r[0]).toEqual({ t: "Assalamu’alaikum Warahmatullahi Wabarakatuh,", i: 1 });
    expect(n.blok[3].r.map((r: any) => r.t).join("")).toBe("Puji syukur & terima kasih kepada panitia.");
    expect(n.blok[3].r.find((r: any) => r.t === "panitia")).toMatchObject({ u: 1 });
    expect(n.blok[4].r[0]).toMatchObject({ b: 1, i: 1 });
  });
  it("tanda tangan dan pantun terpisah dari isi", () => {
    expect(n.ttd).toEqual({ jabatan: "WALI KOTA TARAKAN,", nama: "dr. H. KHAIRUL, M.Kes." });
    expect(n.pantun).toEqual([["Baris satu,", "Baris dua;", "Baris tiga,", "Baris empat."], ["Bait dua a,", "Bait dua b."]]);
  });
  it("Word tanpa kepala: semua menjadi isi, peluru ketikan dibuang", () => {
    const m = imporHtml("<p>• Paragraf pertama.</p><p>- Paragraf kedua.</p>");
    expect(m.judul).toEqual([]);
    expect(m.blok.map((b: any) => b.r[0].t)).toEqual(["Paragraf pertama.", "Paragraf kedua."]);
  });
  it("nomor yang diketik manual menjadi daftar bernomor", () => {
    const m = imporHtml("<p>Yang terhormat:</p><p>1. Ketua DPRD;</p><p>2) Kapolres;</p><p>3 tahun lalu kita mulai.</p>");
    expect(m.blok.map((b: any) => b.j)).toEqual(["p", "daftar", "p"]);
    expect(m.blok[1].butir.map((r: any) => r[0].t)).toEqual(["Ketua DPRD;", "Kapolres;"]);
  });
    it("tag tak dikenal & skrip tidak ikut sebagai markup", () => {
    const m = imporHtml('<p>Aman <img src=x onerror="alert(1)"> teks</p><script>alert(2)</script>');
    expect(JSON.stringify(m)).not.toMatch(/onerror|<img|<script/);
  });
  it("butirHtml mengenali <p> di dalam <li>", () => {
    expect(butirHtml("<ol><li><p>Satu</p></li><li><p>Dua</p></li></ol>").map((b: any) => b.jenis)).toEqual(["ol", "ol"]);
  });
});

describe("rapikan: isian klien dibatasi dan dibersihkan", () => {
  it("membuang blok kosong, menggabungkan run bergaya sama, membatasi jumlah", () => {
    const n = rapikan({ judul: ["A", "", "B"], blok: [{ j: "p", r: [{ t: "  Halo " }, { t: "dunia  " }] }, { j: "p", r: [{ t: "   " }] }, { j: "daftar", butir: [[], [{ t: "x" }]] }, { j: "aneh" }] });
    expect(n.judul).toEqual(["A", "B"]);
    expect(n.blok).toEqual([{ j: "p", r: [{ t: "Halo dunia" }] }, { j: "daftar", butir: [[{ t: "x" }]] }]);
    expect(rapikan({ blok: Array.from({ length: 900 }, () => ({ j: "p", r: [{ t: "x" }] })) }).blok).toHaveLength(400);
    expect(rapikan(null)).toMatchObject({ v: 1, blok: [], pantun: [] });
  });
  it("panjang seluruh isi dibatasi", () => {
    const n = rapikan({ blok: Array.from({ length: 300 }, () => ({ j: "p", r: [{ t: "x".repeat(1000) }] })) });
    expect(n.blok.length).toBeLessThanOrEqual(61);
  });
    it("karakter kendali dibuang", () => {
    expect(rapikan({ blok: [{ j: "p", r: [{ t: "a\u0000b\u0007c" }] }] }).blok[0].r[0].t).toBe("abc");
  });
});

describe("amankan: teks untuk huruf standar PDF", () => {
  it("mempertahankan ejaan Indonesia & tanda baca tipografis, mengganti sisanya", () => {
    expect(amankan("Assalamu’alaikum “Bapak” – café …")).toBe("Assalamu’alaikum “Bapak” – café …");
    expect(amankan("ẞ ő ā")).toBe("ẞ o a".replace("ẞ", ""));
    expect(amankan("😀ok")).toBe("ok");
  });
});

describe("editor ↔ naskah", () => {
  const ev = { namaAcara: "Pembukaan Musrenbang Kecamatan Tarakan Barat Tahun 2027", tanggal: "2026-10-08", jam: "09:00", lokasi: "Aula Kecamatan", untukPimpinan: ["walikota"] };
  it("kerangka baru diisi dari agenda", () => {
    const n = naskahBaru(ev);
    expect(n.judul.every((b: string) => b.length <= 40)).toBe(true);
    expect(n.judul.join(" ")).toBe("PEMBUKAAN MUSRENBANG KECAMATAN TARAKAN BARAT TAHUN 2027");
    expect(n.waktu).toBe("Kamis, 8 Oktober 2026  |  Pukul 09.00 WITA");
    expect(n.tempat).toBe("Aula Kecamatan");
    expect(n.blok[0].r[1].t).toContain("selamat pagi");
    expect(n.ttd).toEqual(PENANDA_TANGAN.walikota);
    expect(masihKerangka(n)).toBe(true);
  });
  it("pulang-pergi TipTap mempertahankan isi dan gaya", () => {
    const n = imporHtml(HTML);
    expect(dariTiptap(keTiptap(n))).toEqual(n.blok);
  });
  it("paragraf kosong dibuang; daftar berpoin menjadi poin", () => {
    const doc = { type: "doc", content: [
      { type: "paragraph" },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "satu" }] }] }] },
      { type: "paragraph", content: [{ type: "text", text: "dua" }, { type: "hardBreak" }, { type: "text", text: "tiga", marks: [{ type: "bold" }] }] },
    ] };
    expect(dariTiptap(doc)).toEqual([{ j: "p", r: [{ t: "satu" }] }, { j: "p", r: [{ t: "dua" }, { t: " " }, { t: "tiga", b: 1 }] }]);
  });
  it("rakit naskah dari kolom editor", () => {
    const n = rakitNaskah({ judulTeks: "acara a\n\nacara b", waktu: " w ", tempat: "t", doc: keTiptap({ blok: [{ j: "p", r: [{ t: "isi" }] }] }), ttd: { jabatan: "J", nama: "N" }, pantunTeks: "a\nb\n\nc" });
    expect(n).toMatchObject({ judul: ["ACARA A", "ACARA B"], waktu: "w", blok: [{ j: "p", r: [{ t: "isi" }] }], pantun: [["a", "b"], ["c"]] });
    expect(masihKerangka(n)).toBe(false);
  });
});

describe("pembantu kepala naskah", () => {
  it("pecahJudul tidak menyisakan kata yatim", () => {
    const b = pecahJudul("Rapat Koordinasi Percepatan Infrastruktur Kota");
    expect(b[b.length - 1].includes(" ")).toBe(true);
  });
  it("salam menurut jam", () => {
    expect([salamWaktu("08:00"), salamWaktu("13:30"), salamWaktu("16:00"), salamWaktu("19:30")]).toEqual(["selamat pagi", "selamat siang", "selamat sore", "selamat malam"]);
  });
  it("waktu kosong bila tanggal tidak sah", () => { expect(waktuNaskah("x", "09:00")).toBe(""); });
  it("penanda tangan mengikuti pimpinan yang hadir", () => {
    expect(penandaTanganBawaan({ untukPimpinan: ["walikota"] })).toEqual(PENANDA_TANGAN.walikota);
    expect(penandaTanganBawaan({ untukPimpinan: ["walikota"], delegasiKeWWK: true })).toEqual(PENANDA_TANGAN.wakilwalikota);
    expect(penandaTanganBawaan({ untukPimpinan: ["wakilwalikota"] })).toEqual(PENANDA_TANGAN.wakilwalikota);
  });
  it("pantun ↔ teks", () => {
    const p = [["a", "b"], ["c"]];
    expect(pantunDariTeks(pantunKeTeks(p))).toEqual(p);
  });
});
