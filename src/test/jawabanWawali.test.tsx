import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
import { jawabanWawali, kabarUntukWaliKota, perubahanKehadiran } from "../lib/jejakKehadiran.js";
import { jawabanDisposisi } from "../lib/statusDisposisi.js";
import { jawabanWakil } from "../components/PilihPerwakilan.jsx";
import { BerandaPimpinan, KartuPimpinan } from "../components/LayarPimpinan.jsx";
import { alamatNotif } from "../lib/arahNotif.js";
import { sidikPejabat } from "../lib/teruskanDisposisi.js";

vi.mock("../roomAuth", () => ({ sesiFetch: vi.fn(async () => new Response("{}", { status: 500 })), getPenggunaSesi: () => ({ role: "walikota" }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

const KINI = Date.parse("2026-10-06T08:40:00+08:00");
const jam = () => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(KINI); };
const ev = (id: number, x: Record<string, unknown> = {}) => ({
  id, alur: "disetujui", namaAcara: "Acara " + id, tanggal: "2026-10-07", jam: "10:00", jamSelesai: "", lokasi: "Ruang Imbaya",
  untukPimpinan: ["walikota"], statusWK: "diwakilkan", delegasiKeWWK: true, perwakilanWK: "", statusWWK: null as string | null, perwakilanWWK: "", timeline: [] as unknown[], ...x });
const jawab = (action: string, at: string) => [{ action: "wwk_batal", at: "2026-10-05T01:00:00Z" }, { action, at }, { action: "assign_personil", at: "2026-10-06T00:30:00Z" }];
const HADIR = { statusWWK: "hadir", timeline: jawab("wwk_hadir", "2026-10-06T00:15:00Z") };
const TIDAK = { statusWWK: "tidak_hadir", timeline: jawab("wwk_tidak_hadir", "2026-10-06T00:20:00Z") };
const LAIN = { statusWWK: "diwakilkan", perwakilanWWK: "Sekretaris Daerah", timeline: jawab("wwk_diwakilkan", "2026-10-06T00:25:00Z") };
const kosong = { dimuat: false, jawaban: [], kiriman: [], buku: [], otomatis: false, jeda: 5 };
const alat = () => ({ role: "walikota", upd: vi.fn(), showT: vi.fn(), bukaId: null, setBuka: vi.fn(), rincian: () => null, hadirOleh: () => "", tujuan: () => "Wali Kota", perluNaskah: () => false, terkunci: () => false });

describe("jawaban Wakil Wali Kota atas disposisi Wali Kota", () => {
  it("lonceng Wali Kota memuat ketiga jawaban, terbaru dulu, walau status WA belum termuat", () => {
    const j = jawabanDisposisi([ev(1, HADIR), ev(2, TIDAK), ev(3, LAIN), ev(4)], "wk", kosong as never, KINI);
    expect(j.map((x) => [x.ev.id, x.jawaban, x.judul || x.ke])).toEqual([
      [3, "wakil", "Wakil Wali Kota menunjuk Sekretaris Daerah"], [2, "lain", "Wakil Wali Kota tidak bisa hadir"], [1, "hadir", "Wakil Wali Kota"]]);
    expect(jawabanDisposisi([ev(1, HADIR)], "wwk", kosong as never, KINI)).toEqual([]);
  });
  it("tanpa riwayat tidak dianggap jawaban baru terus-menerus", () => {
    const [j] = jawabanDisposisi([ev(1, { statusWWK: "hadir" })], "wk", kosong as never, KINI);
    expect(Date.parse(j.waktu)).toBe(0);
  });
  it("bukan disposisi ke beliau: tidak ada jawaban", () => {
    expect(jawabanWawali(ev(1, { ...HADIR, delegasiKeWWK: false, statusWK: "hadir" }))).toBeNull();
    expect(jawabanDisposisi([ev(1, { ...HADIR, delegasiKeWWK: false, statusWK: null })], "wk", kosong as never, KINI)).toEqual([]);
  });
  it("tulisan di kartu", () => {
    jam();
    expect(jawabanWakil(ev(1), "wk", kosong as never)?.teks).toBe("⏳ Belum menjawab");
    expect(jawabanWakil(ev(1, HADIR), "wk", kosong as never)?.teks).toBe("✅ Siap hadir, dijawab pukul 08.15");
    expect(jawabanWakil(ev(1, TIDAK), "wk", kosong as never)?.lain).toBe(true);
    render(<KartuPimpinan ev={ev(1, HADIR)} sisi="wk" alat={alat()} />);
    expect(screen.getByText("Mewakili Bapak: Wakil Wali Kota, ✅ siap hadir")).toBeTruthy();
  });
  it("tidak bisa hadir masuk bagian perlu keputusan; menunjuk pejabat cukup diketahui", () => {
    jam();
    const dulu = ev(9, { ...HADIR, tanggal: "2026-10-06", jam: "09:00" });
    const { unmount } = render(<BerandaPimpinan events={[dulu, ev(2, TIDAK)]} sisi="wk" alat={alat()} isMobile />);
    expect(screen.getByText("1 perlu keputusan Bapak")).toBeTruthy(); unmount();
    render(<BerandaPimpinan events={[dulu, ev(3, LAIN)]} sisi="wk" alat={alat()} isMobile />);
    expect(screen.queryByText(/perlu keputusan Bapak/)).toBeNull();
  });
  it("acara untuk keduanya: hanya di kartu Wali Kota", () => {
    jam();
    const dua = ev(5, { ...HADIR, untukPimpinan: ["walikota", "wakilwalikota"], delegasiKeWWK: false, statusWK: "hadir" });
    const { unmount } = render(<KartuPimpinan ev={dua} sisi="wk" alat={alat()} />);
    expect(screen.getByText("Wakil Wali Kota juga diundang: hadir")).toBeTruthy(); unmount();
    render(<KartuPimpinan ev={dua} sisi="wwk" alat={alat()} />);
    expect(screen.queryByText(/juga diundang/)).toBeNull();
  });
});

describe("pejabat yang ditunjuk Wakil Wali Kota", () => {
  const st = (jawaban: string | null, keterangan: string | null = null) => ({ ...kosong, dimuat: true, otomatis: true,
    buku: [{ sebutan: "Sekretaris Daerah", ada_nomor: true }],
    kiriman: [{ rujukan: "dsp:3:wwk:p:" + sidikPejabat("Sekretaris Daerah"), berhasil: true, state: "sent", waktu: "2026-10-06T00:26:00Z" }],
    jawaban: jawaban ? [{ agenda_id: "3", pim: "wwk", sidik: sidikPejabat("Sekretaris Daerah"), jawaban, keterangan, waktu: "2026-10-06T00:30:00Z" }] : [] }) as never;
  it("jawabannya tertulis di kartu Wali Kota", () => {
    jam();
    expect(jawabanWakil(ev(3, LAIN), "wk", st(null))?.singkat).toBe("↪ Menunjuk Sekretaris Daerah, ⏳ belum menjawab");
    expect(jawabanWakil(ev(3, LAIN), "wk", st("hadir"))).toMatchObject({ singkat: "↪ Menunjuk Sekretaris Daerah, ✅ siap hadir", teks: "↪ Menunjuk Sekretaris Daerah. ✅ Siap hadir, dijawab pukul 08.30" });
    expect(jawabanWakil(ev(3, LAIN), "wk", kosong as never)?.singkat).toBe("↪ Menunjuk Sekretaris Daerah");
  });
  it("keterangan pejabat cukup diketahui Wali Kota; yang memutuskan Wakil Wali Kota", () => {
    jam();
    const j = jawabanWakil(ev(3, LAIN), "wk", st("lain", "Dinas luar"));
    expect(j?.lain).toBe(false);
    expect(j?.teks).toContain("“Dinas luar”. Penggantinya diputuskan Wakil Wali Kota.");
    expect(jawabanWakil(ev(3, LAIN), "wwk", st("lain", "Dinas luar"))?.lain).toBe(true);
    expect(jawabanDisposisi([ev(3, LAIN)], "wk", st("lain", "Dinas luar"), KINI)).toMatchObject([{ jawaban: "wakil", judul: "Sekretaris Daerah memberi keterangan", keterangan: "Dinas luar" }]);
  });
  it("lonceng: satu acara satu kabar, yang terbaru", () => {
    expect(jawabanDisposisi([ev(3, LAIN)], "wk", st("hadir"), KINI)).toMatchObject([{ jawaban: "hadir", judul: "Sekretaris Daerah siap hadir", waktu: "2026-10-06T00:30:00Z" }]);
    expect(jawabanDisposisi([ev(3, LAIN)], "wk", st(null), KINI)).toMatchObject([{ judul: "Wakil Wali Kota menunjuk Sekretaris Daerah" }]);
  });
});

describe("notifikasi HP Wali Kota", () => {
  const kabar = (lama: object, baru: object, peran: string) => perubahanKehadiran(lama as never, baru as never).map((d) => kabarUntukWaliKota(lama as never, baru as never, d, peran)).filter(Boolean);
  it("dikirim saat Wakil Wali Kota menjawab atau mengubah jawabannya", () => {
    expect(kabar(ev(1), ev(1, HADIR), "wakilwalikota")).toEqual([{ judul: "✅ Kehadiran Wakil Wali Kota", isi: "Wakil Wali Kota: Hadir" }]);
    expect(kabar(ev(1, HADIR), ev(1, TIDAK), "ajudan_wakilwalikota")).toHaveLength(1);
  });
  it("disposisi yang dikembalikan ikut dikabarkan", () => {
    const [k] = kabar(ev(1), ev(1, { statusWK: null, delegasiKeWWK: false }), "wakilwalikota");
    expect(k?.judul).toBe("↩️ Disposisi dikembalikan");
    expect(kabar(ev(1), ev(1, { statusWK: null, delegasiKeWWK: false }), "admin_rk")).toEqual([]);
  });
  it("tidak dikirim atas tindakan Wali Kota sendiri, saat disposisi baru dibuat, atau untuk acara bersama", () => {
    expect(kabar(ev(1), ev(1, HADIR), "walikota")).toEqual([]);
    expect(kabar(ev(1, { statusWK: null, delegasiKeWWK: false }), ev(1), "ajudan_walikota")).toEqual([]);
    const dua = { untukPimpinan: ["walikota", "wakilwalikota"], delegasiKeWWK: false, statusWK: "hadir" };
    expect(kabar(ev(1, dua), ev(1, { ...HADIR, ...dua }), "wakilwalikota")).toEqual([]);
  });
  it("ketukan membuka agendanya", () => {
    expect(alamatNotif("/", "status-wwk-1780000000001-hadir")).toBe("/?agenda=1780000000001");
  });
});
