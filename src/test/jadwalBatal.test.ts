import { describe, it, expect } from "vitest";
import { batalkan, pulihkan, tanpaBatal, arsipBatal, bolehPulih } from "../lib/jadwalBatal.js";
import { perluAda } from "../lib/kalender.js";
import { rencanaPengalihanTugas } from "../lib/struktur.js";

const EV = { id: 7, tanggal: "2027-01-10", namaAcara: "Rakor", alur: "disetujui", alurHapus: "menunggu_kabag", alurHapusOleh: "rk", alasanHapus: " Ditunda ",
  statusWK: "diwakilkan", perwakilanWK: "Sekda", undanganFile: "undangan/7.pdf", timeline: [{ at: "x", action: "publish" }] };
const JEJAK = { at: "2027-01-05T01:00:00.000Z", actor: "kabag1", actor_role: "kabag" };

describe("arsip jadwal dibatalkan", () => {
  it("menyimpan siapa, kapan, dan alasan; berkas dan riwayat lama tetap ada", () => {
    const b = batalkan(EV, JEJAK);
    expect(b).toMatchObject({ alur: "dibatalkan", alurHapus: null, undanganFile: "undangan/7.pdf", perwakilanWK: "Sekda",
      dibatalkan: { pada: JEJAK.at, oleh: "kabag1", diajukan: "rk", alasan: "Ditunda" } });
    expect(b.timeline).toHaveLength(2);
    expect(b.timeline[1]).toMatchObject({ action: "dibatalkan", from: "disetujui", note: "Ditunda" });
  });
  it("tidak tampil di layar, kalender, atau pengalihan tugas", () => {
    const b = batalkan(EV, JEJAK);
    expect(tanpaBatal([EV, b])).toEqual([EV]);
    expect(tanpaBatal(null)).toBeNull();
    expect(perluAda(b, "2027-01-05")).toBe(false);
    const ubah = [{ gabungan: true, username: "g", nama: "G", dari: { role: "kasubbag_protokol" }, ke: {} }, { username: "k", nama: "K", dari: { role: "kasubbag_komdokpim" }, ke: { disabled: true } }];
    expect(rencanaPengalihanTugas([{ ...EV, sambutanKasubbag: "k" }], ubah, "2027-01-05")).toHaveLength(1);
    expect(rencanaPengalihanTugas([{ ...b, sambutanKasubbag: "k" }], ubah, "2027-01-05")).toEqual([]);
  });
  it("dipulihkan ke antrian Kabag dengan kehadiran dikosongkan", () => {
    const p = pulihkan(batalkan(EV, JEJAK), JEJAK);
    expect(p).toMatchObject({ alur: "menunggu_kabag", statusWK: null, perwakilanWK: "", alasanHapus: "", alurHapusOleh: null });
    expect(p).not.toHaveProperty("dibatalkan");
    expect(p.timeline.map((t: { action: string }) => t.action)).toEqual(["publish", "dibatalkan", "dipulihkan"]);
  });
  it("arsip: terbaru dulu, dapat dicari; hanya acara mendatang yang dapat dipulihkan", () => {
    const a = batalkan(EV, JEJAK), b = batalkan({ ...EV, id: 8, namaAcara: "Apel", alasanHapus: "" }, { ...JEJAK, at: "2027-01-06T01:00:00.000Z" });
    expect(arsipBatal([EV, a, b]).map((x: { id: number }) => x.id)).toEqual([8, 7]);
    expect(arsipBatal([a, b], "ditunda").map((x: { id: number }) => x.id)).toEqual([7]);
    expect(bolehPulih(a, "2027-01-10")).toBe(true);
    expect(bolehPulih(a, "2027-01-11")).toBe(false);
    expect(bolehPulih(EV, "2027-01-01")).toBe(false);
  });
});
