import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
import { belumDiputuskan, kelompokHari, milikPimpinan, salamWaktu, sisaWaktu, susunBeranda } from "../lib/agendaPimpinan.js";
import { AgendaPimpinan, BerandaPimpinan, KartuPimpinan } from "../components/LayarPimpinan.jsx";

vi.mock("../roomAuth", () => ({ sesiFetch: vi.fn(async () => new Response("{}", { status: 500 })), getPenggunaSesi: () => ({ role: "walikota" }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

// Selasa 6 Oktober 2026 pukul 08.40 WITA
const KINI = Date.parse("2026-10-06T08:40:00+08:00");
const ev = (id: number, tanggal: string, jam: string, x: Record<string, unknown> = {}) => ({
  id, alur: "disetujui", namaAcara: "Acara " + id, tanggal, jam, jamSelesai: "", lokasi: "Ruang Imbaya",
  untukPimpinan: ["walikota"], statusWK: null, statusWWK: null, timeline: [], ...x });
const id = (l: { id: number }[]) => l.map((e) => e.id).join();
const HADIR = { statusWK: "hadir" }, WWK = { untukPimpinan: ["wakilwalikota"] };

describe("susunan Beranda pimpinan", () => {
  const data = [ev(1, "2026-10-06", "09:00", HADIR), ev(2, "2026-10-06", "14:00"), ev(3, "2026-10-07", "10:00", HADIR),
    ev(4, "2026-10-06", "07:00", { ...HADIR, jamSelesai: "08:00" }), ev(5, "2026-10-06", "10:00", WWK), ev(6, "2026-10-08", "09:00", { alur: "draft" })];

  it("tiap acara hanya muncul di satu bagian", () => {
    const s = susunBeranda(data, "wk", [], KINI);
    expect(s.berikut.id).toBe(1);
    expect([id(s.perlu), id(s.selanjutnya), id(s.selesai)]).toEqual(["2", "3", "4"]);
    expect(s.jumlahHariIni).toBe(3);
  });
  it("keterangan pejabat ikut perlu keputusan walau acaranya jauh", () => {
    const jauh = ev(9, "2026-11-20", "09:00", { statusWK: "diwakilkan", perwakilanWK: "Sekretaris Daerah" });
    expect(id(susunBeranda([...data, jauh], "wk", [9], KINI).perlu)).toBe("2,9");
  });
  it("yang jauh diringkas, yang hari ini dan besok tidak pernah", () => {
    const dekat = [1, 2, 3, 4, 5].map((n) => ev(n, "2026-10-07", "0" + (n + 3) + ":00")), jauh = [6, 7].map((n) => ev(n, "2026-10-2" + n, "09:00"));
    const s = susunBeranda([...dekat, ...jauh], "wk", [], KINI);
    expect(s.berikutPerlu).toBe(true);
    expect([id(s.perlu), id(s.perluNanti)]).toEqual(["2,3,4,5", "6,7"]);
  });
  it("disposisi Wali Kota ke Wakil Wali Kota menjadi keputusan Wakil", () => {
    const d = ev(1, "2026-10-06", "09:00", { delegasiKeWWK: true, statusWK: "diwakilkan" });
    expect(milikPimpinan(d, "wwk")).toBe(true);
    expect(belumDiputuskan(d, "wwk", KINI)).toBe(true);
    expect(belumDiputuskan(d, "wk", KINI)).toBe(false);
  });
  it("acara yang sudah mulai tidak lagi menunggu keputusan", () => {
    expect(belumDiputuskan(ev(1, "2026-10-06", "08:30"), "wk", KINI)).toBe(false);
  });
});

describe("keterangan waktu", () => {
  it("salam dan sisa waktu memakai WITA", () => {
    expect(salamWaktu(KINI)).toBe("Selamat pagi");
    expect(salamWaktu(Date.parse("2026-10-06T19:00:00+08:00"))).toBe("Selamat malam");
    expect(sisaWaktu(ev(1, "2026-10-06", "09:00"), KINI)).toBe("20 menit lagi");
    expect(sisaWaktu(ev(1, "2026-10-06", "10:10"), KINI)).toBe("1 jam 30 menit lagi");
    expect(sisaWaktu(ev(1, "2026-10-06", "08:30"), KINI)).toBe("Sedang berlangsung");
    expect(sisaWaktu(ev(1, "2026-10-07", "08:30"), KINI)).toBe("Besok");
    expect(sisaWaktu(ev(1, "2026-10-09", "08:30"), KINI)).toBe("");
  });
  it("kelompok per tanggal", () => {
    expect(kelompokHari([ev(1, "2026-10-06", "09:00"), ev(2, "2026-10-06", "10:00"), ev(3, "2026-10-07", "09:00")]).map((k) => k.isi.length)).toEqual([2, 1]);
  });
});

describe("layar", () => {
  const alat = (x = {}) => ({ role: "walikota", upd: vi.fn(), showT: vi.fn(), bukaId: null, setBuka: vi.fn(), rincian: () => <p>isi rincian</p>,
    hadirOleh: () => "", tujuan: (e: { untukPimpinan: string[] }) => e.untukPimpinan.map((u) => (u === "walikota" ? "Wali Kota" : "Wakil Wali Kota")).join(", "),
    perluNaskah: () => false, terkunci: () => false, ...x });
  const jam = () => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(KINI); };

  it("Hadir di kartu menyimpan sekali dan tidak ikut membuka rincian", () => {
    jam(); const a = alat();
    render(<KartuPimpinan ev={ev(2, "2026-10-06", "14:00")} sisi="wk" alat={a} />);
    fireEvent.click(screen.getByRole("button", { name: /✓\s*Hadir/ }));
    expect(a.upd).toHaveBeenCalledTimes(1);
    expect(a.upd).toHaveBeenCalledWith(2, expect.objectContaining({ statusWK: "hadir" }));
    expect(a.setBuka).not.toHaveBeenCalled();
  });
  it("acara pimpinan lain diberi tanda dan tidak bisa diputuskan", () => {
    jam(); render(<KartuPimpinan ev={ev(5, "2026-10-06", "14:00", WWK)} sisi="wk" alat={alat()} />);
    expect(screen.getByText("Agenda Wakil Wali Kota")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hadir/ })).toBeNull();
  });
  it("rincian terbuka: tombol di kartu tidak tampil dua kali", () => {
    jam(); render(<KartuPimpinan ev={ev(2, "2026-10-06", "14:00")} sisi="wk" alat={alat({ bukaId: 2 })} />);
    expect(screen.getByText("isi rincian")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /✓\s*Hadir/ })).toBeNull();
  });
  it("Beranda menyebut jumlah yang perlu keputusan", () => {
    jam(); render(<BerandaPimpinan events={[ev(1, "2026-10-06", "09:00", HADIR), ev(2, "2026-10-06", "14:00")]} sisi="wk" alat={alat()} isMobile />);
    expect(screen.getByText(/Selamat pagi, Pak Wali/)).toBeTruthy();
    expect(screen.getByText("1 perlu keputusan Bapak")).toBeTruthy();
  });
  it("Agenda membuka hari ini dan besok, besok kosong tetap disebut", () => {
    jam(); render(<AgendaPimpinan daftar={[ev(1, "2026-10-06", "09:00", HADIR), ev(5, "2026-10-06", "10:00", WWK)]} sisi="wk" alat={alat()} isMobile
      saring={{ rentang: "dekat" }} setSaring={vi.fn()} mencari={false} timeline={false} tampilTimeline={() => null} />);
    expect(screen.getByText("Hari ini, Selasa 6 Oktober")).toBeTruthy();
    expect(screen.getByText("Besok, Rabu 7 Oktober")).toBeTruthy();
    expect(screen.getByText("Belum ada agenda.")).toBeTruthy();
  });
});
