import { describe, it, expect } from "vitest";
import { JENJANG, jenjangJabatan, urutJenjang, kelompokPejabat, gabungKontak, isiBaris, kelompokBuku } from "../lib/jenjangPejabat.js";
import { bacaVCard } from "../lib/kontakHP.js";

const ke = (s: string) => JENJANG[jenjangJabatan(s)];
const baru = (sebutan = "") => ({ sebutan, nama: "", nomor: "", aktif: true });

describe("jenjang pejabat", () => {
  it("jabatan masuk kelompok yang benar, termasuk singkatan dan Plt.", () => {
    expect(["Sekda", "Asisten I", "Staf Ahli Bidang Ekonomi", "Inspektur", "Sekretaris DPRD", "Kepala Badan Kepegawaian", "Kepala Pelaksana Badan Penanggulangan Bencana Daerah",
      "Kepala Dinas Kesehatan", "Kadispen", "Ka DKISP", "Kepala Satuan Polisi Pamong Praja", "Direktur RSU", "Camat Tarakan Barat", "Kepala Bagian Hukum", "Plt. Kepala Dinas Sosial", "Lurah"].map(ke))
      .toEqual(["Sekretaris Daerah", "Asisten", "Staf Ahli", JENJANG[3], JENJANG[3], "Kepala Badan", "Kepala Badan",
        JENJANG[5], JENJANG[5], JENJANG[5], JENJANG[5], "Direktur Rumah Sakit", "Camat", "Kepala Bagian", JENJANG[5], "Lainnya"]);
  });
  it("urut dari jenjang tertinggi; urutan asal dipertahankan di dalam kelompok", () => {
    expect(urutJenjang(["Kepala Bagian Hukum", "Camat B", "Kepala Dinas Z", "Kepala Dinas A", "Asisten II", "Sekretaris Daerah", ""]))
      .toEqual(["Sekretaris Daerah", "Asisten II", "Kepala Dinas Z", "Kepala Dinas A", "Camat B", "Kepala Bagian Hukum", ""]);
  });
  it("pencarian menyaring kata demi kata", () => {
    expect(kelompokPejabat(["Kepala Dinas Kesehatan", "Kepala Dinas Sosial", "Asisten I"], "dinas sos")).toEqual([{ jenjang: 5, judul: JENJANG[5], isi: ["Kepala Dinas Sosial"] }]);
  });
});

describe("daftar Buku Pejabat", () => {
  const d = [baru("Asisten I"), { ...baru(), nama: "Fulan" }, { ...baru("Kepala Dinas Sosial"), nama: "Budi" }, baru("Sekretaris Daerah")];
  it("berkelompok menurut jenjang, yang tanpa jabatan di atas, letak asalnya diingat", () => {
    expect(kelompokBuku(d).map((k) => [k.judul, k.isi.map((x: any) => x.i)])).toEqual([["Belum ada jabatan", [1]], ["Sekretaris Daerah", [3]], ["Asisten", [0]], [JENJANG[5], [2]]]);
  });
  it("pencarian mencakup jabatan dan nama", () => {
    expect(kelompokBuku(d, "budi sosial").flatMap((k) => k.isi.map((x: any) => x.i))).toEqual([2]);
  });
});

describe("impor kontak ke Buku Pejabat", () => {
  it("jabatan dibaca dari berkas .vcf", () => {
    expect(bacaVCard("BEGIN:VCARD\nFN:Fulan\nTITLE:Kepala Badan A\\, B\nTEL:+628120000001\nEND:VCARD")).toEqual([{ nama: "Fulan", nomor: "08120000001", lain: [], jabatan: "Kepala Badan A, B" }]);
  });
  it("jabatan yang sama tidak digandakan, sebutan dan nomor tersimpan tidak ditimpa", () => {
    const lama = [{ ...baru("Asisten Pemerintahan dan Kesra"), nomor: "08120000009" }, baru("Asisten Perekonomian dan Pembangunan")];
    const h = gabungKontak(lama, [
      { nama: "A", nomor: "08120000001", jabatan: "Asisten Pemerintahan dan Kesejahteraan Rakyat" },
      { nama: "B", nomor: "08120000002", jabatan: "Asisten Perekonomian dan Administrasi Pembangunan" },
      { nama: "C", nomor: "08120000003", jabatan: "Sekretaris Daerah" }], baru);
    expect(h.daftar.map((x: any) => [x.sebutan, x.nama, x.nomor])).toEqual([["Sekretaris Daerah", "C", "08120000003"],
      ["Asisten Pemerintahan dan Kesra", "A", "08120000009"], ["Asisten Perekonomian dan Pembangunan", "B", "08120000002"]]);
    expect([h.tambah, h.lengkap, h.beda]).toEqual([1, 2, ["Asisten Pemerintahan dan Kesra"]]);
  });
  it("satu baris: jabatan terisi bila kosong, tidak menimpa yang sudah ada", () => {
    const k = { nama: "C", nomor: "08120000003", jabatan: "Kepala Dinas A" };
    expect(isiBaris(baru(), k)).toMatchObject({ sebutan: "Kepala Dinas A", nama: "C", nomor: "08120000003" });
    expect(isiBaris(baru("Sekda"), k).sebutan).toBe("Sekda");
  });
  it("mengimpor ulang berkas yang sama tidak mengubah apa pun", () => {
    const k = [{ nama: "C", nomor: "08120000003", jabatan: "Sekretaris Daerah" }];
    const satu = gabungKontak([], k, baru), dua = gabungKontak(satu.daftar, k, baru);
    expect([dua.tambah, dua.lengkap, dua.beda.length, dua.daftar.length]).toEqual([0, 0, 0, 1]);
  });
});
