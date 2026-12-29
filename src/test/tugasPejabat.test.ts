import { describe, it, expect } from "vitest";
import { tingkatTemu, tugasLain, perluTimbang } from "../lib/tugasPejabat.js";

const ev = (id: number, jam: string, jamSelesai = "", x: Record<string, unknown> = {}) =>
  ({ id, alur: "disetujui", namaAcara: "Acara " + id, tanggal: "2099-01-12", jam, jamSelesai, untukPimpinan: ["walikota"], ...x });
const wakil = (nama: string) => ({ statusWK: "diwakilkan", perwakilanWK: nama });

describe("tingkat pertemuan dua acara", () => {
  it("bentrok, berdekatan, sehari", () => {
    expect(tingkatTemu(ev(1, "10:00", "12:00"), ev(2, "09:00", "11:00"))).toBe("bentrok");
    expect(tingkatTemu(ev(1, "09:00", "11:00"), ev(2, "10:00", "12:00"))).toBe("bentrok");
    expect(tingkatTemu(ev(1, "11:30", "12:00"), ev(2, "09:00", "11:00"))).toBe("dekat");
    expect(tingkatTemu(ev(1, "12:00", "13:00"), ev(2, "09:00", "11:00"))).toBe("sehari");      // jeda tepat 1 jam
    expect(tingkatTemu(ev(1, "14:00"), ev(2, "09:00", "11:00"))).toBe("sehari");
  });
  it("jam selesai acara yang lebih dulu belum diisi: hanya 'mungkin'; jam mulai sama tetap bentrok", () => {
    expect(tingkatTemu(ev(1, "10:00", "12:00"), ev(2, "09:00"))).toBe("mungkin");
    expect(tingkatTemu(ev(1, "09:00"), ev(2, "09:00"))).toBe("bentrok");
    expect(tingkatTemu(ev(1, "09:00"), ev(2, ""))).toBe("sehari");                              // tanpa jam
  });
  it("zona berbeda dihitung pada saat yang sama; melewati tengah malam ikut terbaca", () => {
    expect(tingkatTemu(ev(1, "10:00", "11:00"), ev(2, "09:00", "10:00", { zona: "WIB" }))).toBe("bentrok");
    expect(tingkatTemu(ev(1, "23:30"), ev(2, "00:30", "01:00", { tanggal: "2099-01-13" }))).toBe("mungkin");
    expect(tingkatTemu(ev(1, "09:00"), ev(2, "09:00", "", { tanggal: "2099-01-13" }))).toBe("");
  });
});

describe("tugas lain seorang pejabat", () => {
  const ini = ev(1, "10:00", "11:00");
  it("menghitung disposisi kedua pimpinan, terberat lebih dulu, tanpa acara itu sendiri", () => {
    const semua = [
      { ...ini, ...wakil("Asisten I") },
      ev(2, "14:00", "15:00", wakil("Asisten I")),
      ev(3, "10:30", "12:00", { untukPimpinan: ["wakilwalikota"], statusWWK: "diwakilkan", perwakilanWWK: "asisten  i" }),
      ev(4, "10:00", "11:00", wakil("Asisten II")),
      ev(5, "10:00", "11:00", { ...wakil("Asisten I"), alur: "menunggu_kabag" }),
      ev(6, "10:00", "11:00", { statusWK: "hadir", perwakilanWK: "Asisten I" }),                // sudah tidak diwakilkan
    ];
    const t = tugasLain(semua, ini, "Asisten I");
    expect(t.map((x) => [x.ev.id, x.tingkat, x.sebagai])).toEqual([[3, "bentrok", "mewakili Wakil Wali Kota"], [2, "sehari", "mewakili Wali Kota"]]);
    expect(perluTimbang(t[0].tingkat)).toBe(true);
    expect(perluTimbang(t[1].tingkat)).toBe(false);
    expect(tugasLain(semua, ini, "Sekretaris Daerah")).toEqual([]);
    expect(tugasLain(semua, ini, "")).toEqual([]);
  });
  it("Wakil Wali Kota: agendanya sendiri dihitung, kecuali tidak hadir atau sudah diwakilkan lagi", () => {
    const w = (id: number, x: Record<string, unknown>) => ev(id, "10:00", "11:00", { untukPimpinan: ["wakilwalikota"], ...x });
    const semua = [w(2, {}), w(3, { statusWWK: "tidak_hadir" }), w(4, { statusWWK: "diwakilkan", perwakilanWWK: "Sekda" }),
      ev(5, "10:00", "11:00", { statusWK: "diwakilkan", delegasiKeWWK: true })];
    expect(tugasLain(semua, ini, "Wakil Wali Kota").map((x) => x.ev.id)).toEqual([2, 5]);
  });
});
