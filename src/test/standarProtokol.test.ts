import { describe, it, expect } from "vitest";
import { nilaiStandar, rekapStandar, akhirHariKerjaBerikut, pengisiEvaluasi, daftarPengingatEvaluasi, awalPeriksaEvaluasi } from "../lib/standarProtokol.js";

const J = 3600000;
const w = (s: string) => Date.parse(s + ":00+08:00");
const iso = (t: number) => new Date(t).toISOString();
// Rabu 11 November 2026, 09.00–11.00 WITA.
const MULAI = w("2026-11-11T09:00"), SELESAI = w("2026-11-11T11:00"), KINI = w("2026-11-20T08:00");
const users = [
  { username: "sari", role: "staf" }, { username: "budi", role: "staf" }, { username: "tama", role: "pramu_tamu" }, { username: "tika", role: "timkom" }, { username: "ria", role: "admin_rk" },
];
const tl = (action: string, t: number, o: Record<string, unknown> = {}) => ({ action, at: iso(t), actor: "kasubbag", ...o });
const nilai = (s1: number, s3: number, t: number, o = {}) => ({ s0: 60, s1, s2: 60, s3, s4: 60, submitted: true, tipe: "Protokol", savedAt: iso(t), ...o });
const DASAR = [tl("create", MULAI - 240 * J), tl("upload_undangan", MULAI - 239 * J), tl("penugasan_personil", MULAI - 30 * J, { note: "1 personil", personil: ["sari"] })];
const acara = (o: Record<string, unknown> = {}) => ({
  id: 1, alur: "disetujui", tanggal: "2026-11-11", jam: "09:00", jamSelesai: "11:00", zona: "WITA", namaAcara: "Upacara",
  untukPimpinan: ["walikota"], statusWK: "hadir", undanganFile: "https://x/u.pdf", personil: ["sari"],
  timeline: DASAR, evaluasi: { sari: nilai(80, 100, SELESAI + 3 * J) }, ...o,
});
const peran = (u: string) => users.find((x) => x.username === u)?.role;
const n = (o = {}, sekarang = KINI) => nilaiStandar(acara(o), { sekarang, peran });

describe("IKU 2: standar keprotokolan", () => {
  it("kelima syarat terpenuhi = sesuai", () => {
    expect(n()).toMatchObject({ status: "sesuai", syarat: { petugas: true, undangan: true, tempat: true, upacara: true, evaluasi: true }, nilai: { tempat: 80, upacara: 100 } });
  });

  it("satu syarat gagal = belum sesuai", () => {
    const tugas = (jam: number, o = {}) => [DASAR[0], DASAR[1], tl("penugasan_personil", MULAI - jam * J, { note: "1 personil", personil: ["sari"], ...o })];
    expect(n({ timeline: tugas(12) }).status).toBe("sesuai");
    expect(n({ timeline: tugas(11) })).toMatchObject({ status: "tidak", syarat: { petugas: false } });
    expect(n({ undanganFile: null })).toMatchObject({ status: "tidak", syarat: { undangan: false } });
    expect(n({ timeline: [DASAR[0], DASAR[2], tl("upload_undangan", SELESAI)] }).syarat.undangan).toBe(false);
    expect(n({ evaluasi: { sari: nilai(60, 100, SELESAI + J) } }).syarat).toMatchObject({ tempat: false, upacara: true });
    expect(n({ evaluasi: { sari: nilai(100, 60, SELESAI + J) } }).syarat).toMatchObject({ tempat: true, upacara: false });
  });

  it("undangan yang ikut sejak agenda dibuat, atau hanya diganti sesudah acara, tetap tersedia", () => {
    expect(n({ timeline: [DASAR[0], DASAR[2]] }).syarat.undangan).toBe(true);
    expect(n({ timeline: [DASAR[0], DASAR[2], tl("upload_undangan", SELESAI, { mengganti: true })] }).syarat.undangan).toBe(true);
  });

  it("hanya petugas protokol yang dihitung", () => {
    expect(n({ personil: ["tika"] })).toMatchObject({ adaPetugas: false, syarat: { petugas: false } });
    // Timkom lebih dulu, petugas protokol baru menyusul 5 jam sebelum acara.
    const susul = [DASAR[0], tl("penugasan_personil", MULAI - 40 * J, { personil: ["tika"] }), tl("penugasan_personil", MULAI - 5 * J, { personil: ["tika", "sari"] })];
    expect(n({ personil: ["tika", "sari"], timeline: susul }).syarat.petugas).toBe(false);
    expect(n({ evaluasi: { tika: nilai(100, 100, SELESAI + J, { tipe: "Komdok" }) } }).syarat.evaluasi).toBe(false);
  });

  it("Admin RK dan Pramu Tamu dihitung sebagai petugas protokol", () => {
    for (const u of ["ria", "tama"]) {
      const o = { personil: [u], timeline: [DASAR[0], DASAR[1], tl("penugasan_personil", MULAI - 30 * J, { personil: [u] })], evaluasi: { [u]: nilai(80, 80, SELESAI + J) } };
      expect(n(o).status).toBe("sesuai");
      expect(pengisiEvaluasi(acara({ personil: ["sari", u], evaluasi: o.evaluasi }), "sari", users)).toBe(u);
    }
  });

  it("dua petugas: cukup satu yang mengisi, dan yang dipakai yang pertama masuk", () => {
    const dua = (o: Record<string, unknown>) => ({ personil: ["sari", "budi"], evaluasi: { news_status: "approved", ...o } });
    expect(n(dua({ budi: nilai(80, 80, SELESAI + J) })).status).toBe("sesuai");
    // Urutan kunci tidak menentukan; waktunya yang menentukan.
    expect(n(dua({ sari: nilai(60, 60, SELESAI + 2 * J), budi: nilai(100, 80, SELESAI + J) }))).toMatchObject({ status: "sesuai", nilai: { tempat: 100, upacara: 80 } });
    expect(n(dua({ sari: nilai(60, 80, SELESAI + J), budi: nilai(100, 100, SELESAI + 2 * J) })).status).toBe("tidak");
  });

  it("rekan yang belum mengisi tidak lagi ditagih; Timkom tetap mengisi", () => {
    const ev = acara({ personil: ["sari", "budi", "tama", "tika"], evaluasi: { sari: nilai(80, 80, SELESAI + J) } });
    expect(["sari", "budi", "tama", "tika"].map((u) => pengisiEvaluasi(ev, u, users))).toEqual(["sari", "sari", "sari", null]);
  });

  it("riwayat lama tanpa nama personil tetap terbaca; tanpa riwayat = tak terukur", () => {
    expect(n({ timeline: [DASAR[0], tl("penugasan_personil", MULAI - 30 * J, { note: "2 personil" })] }).status).toBe("sesuai");
    expect(n({ timeline: [] })).toMatchObject({ status: "tak_terukur" });
    expect(n({ timeline: [] }).syarat.petugas).toBeUndefined();
  });

  it("kegiatan mendadak: petugas cukup ditugaskan sebelum acara", () => {
    const t = (jam: number) => [tl("create", MULAI - 5 * J), tl("penugasan_personil", MULAI - jam * J, { personil: ["sari"] })];
    expect(n({ timeline: t(1) })).toMatchObject({ mendadak: true, status: "sesuai" });
    expect(n({ timeline: t(-1) }).syarat.petugas).toBe(false);
  });

  it("pengingat evaluasi: hari acara dan hari batas, berhenti begitu satu petugas mengisi", () => {
    const ingat = (o: Record<string, unknown>, s: string) =>
      daftarPengingatEvaluasi([acara({ evaluasi: {}, personil: ["sari", "budi", "tama", "tika", "hilang"], ...o })], users, w(s))
        .map((x: { user: { username: string }; butir: { terakhir: boolean }[] }) => [x.user.username, x.butir[0].terakhir]);
    expect(ingat({}, "2026-11-11T10:00")).toEqual([]);   // belum selesai
    expect(ingat({}, "2026-11-11T16:00")).toEqual([["sari", false], ["budi", false], ["tama", false]]);
    expect(ingat({}, "2026-11-12T07:30")).toEqual([["sari", true], ["budi", true], ["tama", true]]);
    expect(ingat({}, "2026-11-13T07:30")).toEqual([]);   // batas lewat
    expect(ingat({ evaluasi: { sari: nilai(80, 80, SELESAI + J) } }, "2026-11-12T07:30")).toEqual([]);
    expect(ingat({ statusWK: "diwakilkan" }, "2026-11-12T07:30")).toEqual([]);
    expect(ingat({ standarProtokol: { jenis: "tanpa_pendamping", alasan: "Rapat daring" } }, "2026-11-12T07:30")).toEqual([]);
    // Jumat: diingatkan Jumat dan Senin, akhir pekan tidak.
    const jumat = { tanggal: "2026-11-13", personil: ["sari"] };
    expect(["2026-11-13T16:00", "2026-11-14T16:00", "2026-11-15T16:00", "2026-11-16T07:30"].map((s) => ingat(jumat, s).length)).toEqual([1, 0, 0, 1]);
    // Rentang yang dibaca selalu mencakup hari kerja sebelumnya.
    expect(awalPeriksaEvaluasi(w("2026-11-16T07:30")) <= "2026-11-13").toBe(true);
    expect(awalPeriksaEvaluasi(w("2026-11-12T07:30")) <= "2026-11-11").toBe(true);
  });

  it("evaluasi ditunggu sampai akhir hari kerja berikutnya", () => {
    expect(akhirHariKerjaBerikut(SELESAI)).toBe(w("2026-11-13T00:00"));
    expect(akhirHariKerjaBerikut(w("2026-11-13T15:00"))).toBe(w("2026-11-17T00:00"));   // Jumat → Senin
    expect(n({ evaluasi: {} }, w("2026-11-12T20:00")).status).toBe("berjalan");
    expect(n({ evaluasi: {} }, w("2026-11-13T00:01")).status).toBe("tidak");
    expect(n({ evaluasi: { sari: nilai(100, 100, w("2026-11-13T09:00")) } }).syarat).toMatchObject({ tempat: true, evaluasi: false });
    // Dikirim ulang belakangan: yang dipakai pengiriman pertama.
    expect(n({ evaluasi: { sari: nilai(100, 100, KINI - J) }, timeline: [...DASAR, tl("evaluasi_diisi", SELESAI + J, { actor: "sari" })] }).status).toBe("sesuai");
  });

  it("hanya kegiatan selesai yang dihadiri sendiri oleh pimpinan", () => {
    expect(n({}, MULAI + J)).toBeNull();
    expect(n({ statusWK: "diwakilkan" })).toBeNull();
    expect(n({ alur: "draft" })).toBeNull();
    expect(n({ statusWK: null }).status).toBe("tanpa_kehadiran");
    expect(nilaiStandar(acara({ statusWK: null }), { sekarang: KINI, peran, hadirMenurutBerita: new Set([1]) })).toMatchObject({ status: "sesuai", hadirDariBerita: true });
  });

  it("tanda Kasubbag dan rekap", () => {
    const evs = [
      acara({ id: 1 }), acara({ id: 2 }), acara({ id: 3, undanganFile: null }),
      acara({ id: 4, standarProtokol: { jenis: "penyimpangan", alasan: "Kursi tamu keliru" } }),
      acara({ id: 5, undanganFile: null, standarProtokol: { jenis: "tanpa_pendamping", alasan: "Rapat daring" } }),
      acara({ id: 6, statusWK: null }), acara({ id: 7, tanggal: "2026-10-01" }),
    ];
    const r = rekapStandar(evs, { dari: "2026-11-01", sampai: "2026-11-30", sekarang: KINI, users });
    expect(r).toMatchObject({ sesuai: 3, tidak: 1, dikecualikan: 1, tanpa_kehadiran: 1, persen: 75, mendadak: { sesuai: 0, tidak: 0 } });
    expect(r.perSyarat.map((s: { persen: number }) => s.persen)).toEqual([100, 75, 100, 100, 100]);
    expect(rekapStandar([], {}).persen).toBeNull();
    // Kegiatan mendadak ikut dihitung dan disebutkan tersendiri.
    const dadak = acara({ timeline: [tl("create", MULAI - 5 * J), tl("penugasan_personil", MULAI - 2 * J, { personil: ["sari"] })] });
    expect(rekapStandar([dadak], { sekarang: KINI, users })).toMatchObject({ sesuai: 1, persen: 100, mendadak: { sesuai: 1, tidak: 0 } });
    // Catatan evaluasi tidak mengubah hasil, baik yang sesuai maupun yang belum.
    const catatan = { standarProtokol: { jenis: "penyimpangan", alasan: "Cek kursi tamu" } };
    expect(n(catatan).status).toBe("sesuai");
    expect(n({ ...catatan, undanganFile: null }).status).toBe("tidak");
  });
});
