import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { aksesNaskahFinal } from "../lib/naskah.js";

const require = createRequire(import.meta.url);
const { peranPush, saringPeran } = require("../../api/_sespri.js");

describe("Sespri pimpinan", () => {
  it("push ke ajudan ikut ke Sespri pimpinan yang sama", () => {
    expect(peranPush("ajudan_walikota")).toEqual(["ajudan_walikota", "sespri_walikota"]);
    expect(peranPush("ajudan_wakilwalikota")).toEqual(["ajudan_wakilwalikota", "sespri_wakilwalikota"]);
    expect(saringPeran("ajudan_walikota")).toBe("role=in.(ajudan_walikota,sespri_walikota)");
  });
  it("peran lain tidak berubah", () => {
    expect(peranPush("kabag")).toEqual(["kabag"]);
    expect(saringPeran("kasubbag_protokol")).toBe("role=eq.kasubbag_protokol");
  });
  it("Sespri dapat membuka naskah final", () => {
    expect(aksesNaskahFinal({ role: "sespri_walikota", username: "s1" }, {})).toBe(true);
    expect(aksesNaskahFinal({ role: "sespri_wakilwalikota", username: "s2" }, {})).toBe(true);
  });
});
