import { describe, it, expect } from "vitest";
import { patchKehadiran, namaPerwakilan } from "../components/PilihPerwakilan.jsx";

describe("patchKehadiran", () => {
  it("WK hadir mengosongkan delegasi", () => {
    expect(patchKehadiran("wk", "hadir", "ajudan")).toEqual({ statusWK: "hadir", delegasiKeWWK: false, perwakilanWK: "", statusWK_by: "ajudan" });
  });
  it("WK diwakilkan Wakil Wali Kota memakai alur delegasi", () => {
    expect(patchKehadiran("wk", "diwakilkan", "walikota", "Wakil Wali Kota", true)).toEqual({ statusWK: "diwakilkan", delegasiKeWWK: true, perwakilanWK: "", statusWK_by: "walikota" });
  });
  it("WK diwakilkan pejabat lain menyimpan nama", () => {
    expect(patchKehadiran("wk", "diwakilkan", "walikota", "Sekretaris Daerah")).toMatchObject({ delegasiKeWWK: false, perwakilanWK: "Sekretaris Daerah" });
  });
  it("WWK diwakilkan dan Ubah", () => {
    expect(patchKehadiran("wwk", "diwakilkan", "ajudan", "Asisten Administrasi Umum")).toEqual({ statusWWK: "diwakilkan", perwakilanWWK: "Asisten Administrasi Umum", delegasiWWKJajaran: true, statusWWK_by: "ajudan" });
    expect(patchKehadiran("wwk", null, "ajudan")).toEqual({ statusWWK: null, statusWWK_by: null, perwakilanWWK: "", delegasiWWKJajaran: false });
  });
});

describe("namaPerwakilan", () => {
  it("delegasi ke Wawali dibaca sebagai Wakil Wali Kota", () => {
    expect(namaPerwakilan({ delegasiKeWWK: true }, "wk")).toBe("Wakil Wali Kota");
    expect(namaPerwakilan({ perwakilanWK: "Sekretaris Daerah" }, "wk")).toBe("Sekretaris Daerah");
    expect(namaPerwakilan({}, "wwk")).toBe("");
  });
});
