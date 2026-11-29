import { describe, it, expect } from "vitest";
import { teksPimpinanKartu } from "../lib/disposisi.js";

const ev = (x: Record<string, unknown>) => ({ untukPimpinan: ["walikota"], ...x });

describe("teksPimpinanKartu", () => {
  it("WK → Wawali → pejabat lain: menampilkan pejabat terakhir", () => {
    expect(teksPimpinanKartu(ev({ statusWK: "diwakilkan", delegasiKeWWK: true, statusWWK: "diwakilkan", perwakilanWWK: "Sekretaris Daerah" })))
      .toBe("Wali Kota · diwakilkan: Sekretaris Daerah");
  });
  it("WK → Wawali, Wawali hadir", () => {
    expect(teksPimpinanKartu(ev({ statusWK: "diwakilkan", delegasiKeWWK: true, statusWWK: "hadir" })))
      .toBe("Wali Kota · didelegasikan ke Wakil Wali Kota");
  });
  it("WK → Wawali yang berhalangan", () => {
    expect(teksPimpinanKartu(ev({ delegasiKeWWK: true, statusWWK: "tidak_hadir" })))
      .toBe("Wali Kota · didelegasikan ke Wakil Wali Kota (berhalangan hadir)");
  });
  it("WK diwakilkan langsung ke pejabat lain", () => {
    expect(teksPimpinanKartu(ev({ statusWK: "diwakilkan", perwakilanWK: "Asisten Administrasi Umum" })))
      .toBe("Wali Kota · diwakilkan: Asisten Administrasi Umum");
  });
  it("WK dan WWK diundang, masing-masing dengan keputusan sendiri", () => {
    expect(teksPimpinanKartu({ untukPimpinan: ["walikota", "wakilwalikota"], statusWK: "hadir", besertaIstriWK: true, statusWWK: "diwakilkan", perwakilanWWK: "Sekretaris Daerah" }))
      .toBe("Wali Kota (beserta Istri) dan Wakil Wali Kota · diwakilkan: Sekretaris Daerah");
  });
  it("tidak hadir tidak lagi tampil seolah hadir", () => {
    expect(teksPimpinanKartu(ev({ statusWK: "tidak_hadir" }))).toBe("Wali Kota · berhalangan hadir");
  });
});
