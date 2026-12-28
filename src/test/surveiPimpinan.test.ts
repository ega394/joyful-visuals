import { describe, it, expect } from "vitest";
import {
  BUTIR, KODE_BUTIR, periodeTerbuka, uraiPeriode, masaIsi, masaBerikutnya, periksaJawaban,
  nilaiResponden, rataNilai, rekapPeriode, kategoriNilai, periodeUntuk, labelPeriode, KATEGORI, TARGET, TARGET_TEKS,
} from "../lib/surveiPimpinan.js";

const isi = (f: (i: number) => number) => Object.fromEntries(KODE_BUTIR.map((k, i) => [k, f(i)]));

describe("survei kepuasan pimpinan — butir", () => {
  it("17 butir, butir 16 menilai kesungguhan perbaikan", () => {
    expect(BUTIR).toHaveLength(17);
    expect(BUTIR[15].teks).toMatch(/kesungguhan perbaikan/i);
    expect(BUTIR[15].unsur).toBe("Penanganan pengaduan, saran, dan masukan");
  });
});

describe("periode dan masa isi", () => {
  it("sekali setahun: formulir pimpinan terbuka 1–15 Januari untuk tahun sebelumnya", () => {
    expect(periodeTerbuka("2027-01-01")).toMatchObject({ kode: "2026-T4", label: "Tahun 2026" });
    expect(periodeTerbuka("2027-01-15")?.kode).toBe("2026-T4");
    for (const t of ["2026-12-28", "2027-01-16", "2027-04-03", "2027-07-01", "2027-10-10"]) expect(periodeTerbuka(t)).toBeNull();
  });
  it("masa isi, kuesioner cetak sejak 1 Desember, dan masa berikutnya", () => {
    expect(masaIsi("2026-T4")).toEqual({ buka: "2027-01-01", tutup: "2027-01-15", cetak: "2026-12-01" });
    expect(masaBerikutnya("2026-12-28")).toMatchObject({ kode: "2026-T4", label: "Tahun 2026", buka: "2027-01-01" });
    expect(masaBerikutnya("2027-02-10")).toMatchObject({ kode: "2027-T4", buka: "2028-01-01" });
  });
  it("kode triwulan lama tidak dipakai lagi", () => {
    expect(uraiPeriode("2026-T3")).toBeNull();
    expect(uraiPeriode("2026-T4")).toEqual({ tahun: 2026 });
    expect(labelPeriode("2026-T4")).toBe("Tahun 2026");
  });
  it("Indikator Kinerja memakai tahun yang memuat tanggal acuan", () => {
    expect(periodeUntuk("2027-05-01")).toBe("2027-T4");
    expect(periodeUntuk("2026-12-28")).toBe("2026-T4");
  });
});

describe("validasi jawaban", () => {
  it("semua butir wajib dijawab, TM (0) boleh", () => {
    expect(periksaJawaban(isi(() => 3), {})).toBeNull();
    expect(periksaJawaban(isi((i) => (i === 0 ? 3 : 0)), null)).toBeNull();
    const kurang = isi(() => 3); delete (kurang as any).b5;
    expect(periksaJawaban(kurang, {})).toMatch(/Butir 5/);
    expect(periksaJawaban(isi(() => 5), {})).toMatch(/Butir 1/);
    expect(periksaJawaban(isi(() => 0), {})).toMatch(/Paling sedikit/);
    expect(periksaJawaban(isi(() => 3), { arahan: "x".repeat(1001) })).toMatch(/1000/);
  });
});

describe("penghitungan nilai (contoh di pedoman)", () => {
  it("WK 60/17 = 88,24; WWK 58/16 (satu TM) = 90,63; IKU 89,44", () => {
    const wk = isi((i) => (i < 9 ? 4 : 3));
    const wwk = isi((i) => (i === 15 ? 0 : i < 10 ? 4 : 3));
    expect(nilaiResponden(wk)).toEqual({ n: 17, jumlah: 60, nilai: 88.24 });
    expect(nilaiResponden(wwk)).toEqual({ n: 16, jumlah: 58, nilai: 90.63 });
    const r = rekapPeriode([{ responden: "walikota", jawaban: wk }, { responden: "wakilwalikota", jawaban: wwk }]);
    expect(r.nilai).toBe(89.44);
    expect(r.mutu?.mutu).toBe("A");
    expect(r.responden).toBe(2);
  });
  it("satu responden saja → nilai dari satu kuesioner; tanpa responden → tidak terukur", () => {
    const r = rekapPeriode([{ responden: "walikota", jawaban: isi(() => 4) }]);
    expect(r.nilai).toBe(100);
    expect(r.per.find((p) => p.responden === "wakilwalikota")?.isi).toBe(false);
    expect(rekapPeriode([]).nilai).toBeNull();
    expect(rataNilai([null, null])).toBeNull();
  });
  it("target = predikat Baik, dari batas bawah sampai batas atasnya", () => {
    const baik = KATEGORI.find((k) => k.kinerja === "Baik")!;
    const dua = (n: number) => n.toFixed(2).replace(".", ",");
    expect(TARGET).toBe(baik.min);
    expect(TARGET_TEKS).toBe(`Baik (${dua(baik.min)}–${dua(baik.maks)})`);
  });
  it("kategori mengikuti pilihan jawaban: semua Baik → Baik", () => {
    const semua = (v: number) => rekapPeriode([{ responden: "walikota", jawaban: isi(() => v) }]).mutu?.kinerja;
    expect([4, 3, 2, 1].map(semua)).toEqual(["Sangat baik", "Baik", "Kurang baik", "Tidak baik"]);
    expect([87.5, 87.49, 62.5, 62.49, 37.5, 37.49].map((n) => kategoriNilai(n)?.mutu)).toEqual(["A", "B", "B", "C", "C", "D"]);
    expect(kategoriNilai(83.82)?.kinerja).toBe("Baik");
    expect(kategoriNilai(null)).toBeNull();
  });
  it("butir bernilai 1–2 ditandai perlu tindak lanjut", () => {
    const r = rekapPeriode([{ responden: "walikota", jawaban: isi((i) => (i === 6 ? 2 : 4)) }]);
    expect(r.per[0].rendah.map((x: any) => x.no)).toEqual([7]);
  });
});
