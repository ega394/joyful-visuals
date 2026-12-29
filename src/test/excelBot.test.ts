import { describe, it, expect } from "vitest";
import JSZip from "jszip";
// @ts-expect-error — modul JS tanpa berkas tipe
import { susunPeriode, sudahTerlaksana } from "../lib/kinerjaHarian.js";
// @ts-expect-error — modul JS tanpa berkas tipe
import { berkasExcelBot, isiExcelBot, KOLOM_RA, KOLOM_KEGIATAN } from "../lib/excelBot.js";

const ag = (id: number, tanggal: string, namaAcara: string) => ({ id, tanggal, jam: "09:00", jamSelesai: "11:00", namaAcara, alur: "disetujui", personil: ["s1"], timeline: [], undanganFile: "u" + id });
const JADWAL = [ag(1, "2026-10-05", 'Rapat "A" & <B>'), ag(2, "2026-11-04", "Upacara"), ag(3, "2026-12-30", "Apel")];
const hasil = susunPeriode({ jadwal: JADWAL, pegawai: { username: "s1", nama: "Staf", role: "staf" }, dari: "2026-10-01", sampai: "2026-12-31",
  opsi: { laporanBulanan: true, arsip: { u1: { d: "https://drive.google.com/file/d/x/view?a=1&b=2" } } } });
const kini = Date.parse("2026-12-15T04:00:00Z");
const data = { rencanaAksi: hasil.rencanaAksi, baris: hasil.baris.filter((b: unknown) => sudahTerlaksana(b, kini)) };

describe("Excel untuk Bot e-Kinerja myASN", () => {
  it("kolom sama dengan berkas contoh bot", () => {
    expect(KOLOM_RA).toEqual(["no_hasil_kerja", "rencana_hasil_kerja", "indikator", "rencana_aksi", "target", "satuan", "jenis"]);
    expect(KOLOM_KEGIATAN).toEqual(["tanggal", "jam_mulai", "jam_selesai", "rencana_aksi", "kegiatan", "kuantitas", "link_bukti"]);
  });
  it("tiap kegiatan menunjuk rencana aksi yang ada di lembar pertama, tanpa nama ganda", () => {
    const { rencanaAksi, kegiatan } = isiExcelBot(data);
    const nama = rencanaAksi.map((r: unknown[]) => r[3]);
    expect(new Set(nama).size).toBe(nama.length);
    expect(kegiatan.length).toBeGreaterThan(0);
    for (const k of kegiatan) expect(nama).toContain(k[3]);
    const lapangan = kegiatan.filter((k: string[]) => /Rapat|Upacara|Apel/.test(k[4]));
    expect(lapangan.map((k: string[]) => k[0])).toEqual(["05/10/2026", "04/11/2026"]);
    expect(lapangan[0].slice(1, 3)).toEqual(["09:00", "11:00"]);
    expect(lapangan[0][6]).toBe("https://drive.google.com/file/d/x/view?a=1&b=2");
    expect(lapangan[1][6]).toBe("");
  });
  it("berkasnya xlsx sah dengan dua lembar dan teks yang aman", async () => {
    const zip = await JSZip.loadAsync(await berkasExcelBot(data));
    const baca = async (f: string) => new DOMParser().parseFromString(await zip.file(f)!.async("string"), "application/xml");
    expect([...(await baca("xl/workbook.xml")).getElementsByTagName("sheet")].map((s) => s.getAttribute("name"))).toEqual(["Rencana Aksi", "Kegiatan Harian"]);
    const x = await baca("xl/worksheets/sheet2.xml");
    expect(x.getElementsByTagName("parsererror").length).toBe(0);
    expect(x.getElementsByTagName("row").length).toBe(data.baris.length + 1);
    expect(x.documentElement.textContent).toContain('Rapat "A" & <B>');
  });
});
