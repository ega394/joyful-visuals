import { describe, it, expect } from "vitest";
import { rapikanNomor, ringkasKontak, bacaVCard } from "../lib/kontakHP.js";

describe("kontak HP", () => {
  it("nomor dirapikan ke 08…", () => {
    expect(rapikanNomor("+62 812-3456-7890")).toBe("081234567890");
    expect(rapikanNomor("62812345678")).toBe("0812345678");
    expect(rapikanNomor("0812 3456 789")).toBe("08123456789");
    expect(rapikanNomor("812345678")).toBe("0812345678");
  });
  it("nomor HP didahulukan dari telepon kantor", () => {
    expect(ringkasKontak("Pak Sekda", ["(0551) 21111", "+62 811-555-111"])).toEqual({ nama: "Pak Sekda", nomor: "0811555111", lain: ["055121111"] });
  });
  it("berkas .vcf dari iPhone/Google dibaca, termasuk baris terlipat dan banyak kontak", () => {
    const vcf = "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Fulan;H.;;Dr.;M.Si\r\nFN:Dr. H. Fulan\\, M.Si\r\nitem1.TEL;type=CELL;type=pref:+62 812-1111-\r\n 2222\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:3.0\r\nN:Asisten;;;;\r\nTEL;TYPE=WORK:0551-2222\r\nEND:VCARD\r\n";
    expect(bacaVCard(vcf)).toEqual([
      { nama: "Dr. H. Fulan, M.Si", nomor: "081211112222", lain: [] },
      { nama: "Asisten", nomor: "05512222", lain: [] },
    ]);
  });
});
