import { describe, it, expect } from "vitest";
import {
  BUTIR, KODE_BUTIR, periodeTerbuka, periodeSebelum, masaIsi, masaBerikutnya, periksaJawaban,
  nilaiResponden, rataNilai, rekapPeriode, periodeUntuk, labelPeriode,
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
  it("terbuka tanggal 1–15 bulan pertama triwulan berikutnya", () => {
    expect(periodeTerbuka("2027-01-01")?.kode).toBe("2026-T4");
    expect(periodeTerbuka("2027-01-15")?.kode).toBe("2026-T4");
    expect(periodeTerbuka("2027-01-16")).toBeNull();
    expect(periodeTerbuka("2027-04-03")?.kode).toBe("2027-T1");
    expect(periodeTerbuka("2027-02-01")).toBeNull();
    expect(periodeTerbuka("2026-12-21")).toBeNull();
  });
  it("periode sebelumnya, masa isi, dan masa berikutnya", () => {
    expect(periodeSebelum("2027-02-10")).toBe("2026-T4");
    expect(periodeSebelum("2027-10-01")).toBe("2027-T3");
    expect(masaIsi("2027-T2")).toEqual({ buka: "2027-07-01", tutup: "2027-07-15" });
    expect(masaBerikutnya("2026-12-21")).toMatchObject({ kode: "2026-T4", buka: "2027-01-01" });
    expect(labelPeriode("2026-T4")).toBe("Triwulan IV 2026");
  });
  it("periode untuk tampilan Indikator Kinerja", () => {
    expect(periodeUntuk("bulan", "2027-05-01")).toEqual(["2027-T2"]);
    expect(periodeUntuk("triwulan", "2027-11-01")).toEqual(["2027-T4"]);
    expect(periodeUntuk("tahun", "2027-03-01")).toHaveLength(4);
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
  it("butir bernilai 1–2 ditandai perlu tindak lanjut", () => {
    const r = rekapPeriode([{ responden: "walikota", jawaban: isi((i) => (i === 6 ? 2 : 4)) }]);
    expect(r.per[0].rendah.map((x: any) => x.no)).toEqual([7]);
  });
});
