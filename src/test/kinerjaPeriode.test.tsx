import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
vi.mock("../roomAuth", () => ({ sesiFetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ tautan: {} }) }) }));
// @ts-expect-error — modul JS tanpa berkas tipe
import { susunKinerjaHarian, susunPeriode, uraiPeriode, periksaRentang, bulanDalam } from "../lib/kinerjaHarian.js";
// @ts-expect-error — modul JS tanpa berkas tipe
import KinerjaHarianGenerator from "../KinerjaHarianGenerator.jsx";

let id = 0;
const ag = (tanggal: string, o = {}) => ({ id: ++id, tanggal, jam: "09:00", jamSelesai: "11:00", namaAcara: "Rapat " + tanggal, alur: "disetujui", personil: ["ksp"],
  timeline: [{ at: tanggal + "T01:00:00Z", actor: "ksp", action: "forward_to_kabag", actor_role: "kasubbag_protokol" }], ...o });
const JADWAL = ["2026-10-05", "2026-10-06", "2026-10-20", "2026-11-03", "2026-11-04", "2026-12-01", "2026-12-30"].map((t) => ag(t));
JADWAL.push(ag("2026-11-10", { personil: [], timeline: [{ at: "2026-11-09T01:00:00Z", actor: "ksp", action: "penugasan_personil", actor_role: "kasubbag_protokol" }] }));
const pegawai = { username: "ksp", nama: "Kasubbag", role: "kasubbag_protokol" };
const tarik = (dari: string, sampai: string, opsi = {}) => susunPeriode({ jadwal: JADWAL, pegawai, dari, sampai, opsi });
const inti = (b: Record<string, unknown>) => [b.tanggal, b.mulai, b.selesai, b.raNama, b.aktivitas, b.kuantitas].join("|");

describe("kinerja harian per periode", () => {
  it("satu bulan sama persis dengan susunan bulanan", () => {
    const a = tarik("2026-11-01", "2026-11-30"), b = susunKinerjaHarian({ jadwal: JADWAL, pegawai, bulan: "2026-11" });
    expect(a.baris).toEqual(b.baris);
    expect(a.rencanaAksi).toEqual(b.rencanaAksi);
  });
  it("triwulan memuat ketiga bulan dengan kalimat yang sama, bernomor sambung", () => {
    const tw = tarik("2026-10-01", "2026-12-31");
    const bulanan = ["2026-10", "2026-11", "2026-12"].flatMap((bulan) => susunKinerjaHarian({ jadwal: JADWAL, pegawai, bulan }).baris);
    expect(tw.baris.map(inti)).toEqual(bulanan.map(inti));
    expect(tw.baris.map((b: { no: number }) => b.no)).toEqual(bulanan.map((_, i) => i + 1));
    const lap = tw.rencanaAksi.find((r: { kunci: string }) => r.kunci === "lapangan");
    expect(lap.target).toBe(7);
    expect(lap.perBulan).toEqual({ "2026-10": 3, "2026-11": 2, "2026-12": 2 });
  });
  it("rentang memotong tepat di kedua ujungnya dan boleh melintasi tahun", () => {
    const tgl = (h: { baris: { tanggal: string }[] }) => [...new Set(h.baris.map((b) => b.tanggal))];
    expect(tgl(tarik("2026-10-06", "2026-11-03"))).toEqual(["2026-10-06", "2026-10-20", "2026-11-03"]);
    expect(bulanDalam("2026-11-15", "2027-02-01")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
  it("rentang di dalam satu bulan memakai nomor rencana aksi bulan itu", () => {
    const penuh = tarik("2026-11-01", "2026-11-30"), awal = tarik("2026-11-01", "2026-11-04");
    const no = (h: { rencanaAksi: { kunci: string; no: number }[] }) => Object.fromEntries(h.rencanaAksi.map((r) => [r.kunci, r.no]));
    expect(no(penuh)).toEqual({ verifikasi: 1, penugasan: 2, lapangan: 3 });
    expect(no(awal)).toEqual({ verifikasi: 1, lapangan: 3 });
  });
  it("laporan bulanan menjadi satu rencana aksi tiap bulan", () => {
    const ra = tarik("2026-10-01", "2026-12-31", { laporanBulanan: true }).rencanaAksi.filter((r: { jenis: string }) => r.jenis === "Non-Trajectory");
    expect(ra.map((r: { nama: string }) => r.nama.match(/\w+ 2026$/)![0])).toEqual(["Oktober 2026", "November 2026", "Desember 2026"]);
  });
  it("nama periode dan pemeriksaan rentang", () => {
    expect(uraiPeriode("2026-10-01", "2026-12-31")).toEqual({ label: "Triwulan IV 2026", kode: "TW4-2026" });
    expect(uraiPeriode("2026-12-01", "2026-12-31").label).toBe("Desember 2026");
    expect(uraiPeriode("2026-10-05", "2026-11-10")).toEqual({ label: "5 Oktober s.d. 10 November 2026", kode: "2026-10-05-sd-2026-11-10" });
    expect(uraiPeriode("2026-12-20", "2027-01-05").label).toBe("20 Desember 2026 s.d. 5 Januari 2027");
    expect(periksaRentang("2026-10-05", "2026-10-05")).toBe("");
    expect(periksaRentang("", "2026-10-05")).toMatch(/Isi tanggal/);
    expect(periksaRentang("2026-10-06", "2026-10-05")).toMatch(/lebih awal/);
    expect(periksaRentang("2026-01-01", "2026-12-31")).toBe("");
    expect(periksaRentang("2025-12-31", "2026-12-31")).toMatch(/12 bulan/);
  });
});

describe("layar E-Kinerja", () => {
  beforeEach(() => { sessionStorage.clear(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T04:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("triwulan dan rentang mengubah isi, unduhan, dan teks bot", async () => {
    const nama: string[] = [], isi: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => { isi.push(b); return "blob:x"; }) as never; URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { nama.push(this.download); });
    const { container, unmount } = render(<KinerjaHarianGenerator events={JADWAL} user={{ ...pegawai }} role={pegawai.role} allUsers={[]} isMobile={true} upd={undefined} />);
    await act(async () => {});
    expect(container.querySelector("textarea[readonly]")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Triwulanan" }));
    expect((screen.getByLabelText("Triwulan") as HTMLSelectElement).selectedOptions[0].textContent).toBe("Triwulan IV 2026");
    expect(screen.getAllByText("Okt 3 · Nov 2 · Des 2").length).toBeGreaterThan(0);
    expect(container.querySelector("textarea[readonly]")).toBeNull();
    fireEvent.click(screen.getByText("Unduh CSV bot"));
    fireEvent.click(screen.getByText("Unduh CSV"));
    expect(nama).toEqual(["bot-progres-harian-TW4-2026-kasubbag.csv", "kinerja-harian-TW4-2026-kasubbag.csv"]);
    const csv = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsText(isi[0]); });
    expect(csv).toContain("2026-10-05"); expect(csv).toContain("2026-12-01"); expect(csv).not.toContain("2026-12-30");
    fireEvent.click(screen.getByText("Unduh Excel untuk bot"));
    await vi.waitFor(() => expect(nama).toHaveLength(3));
    expect(nama[2]).toBe("bot-myasn-TW4-2026-kasubbag.xlsx");
    fireEvent.click(screen.getByRole("button", { name: "Rentang tanggal" }));
    fireEvent.change(screen.getByLabelText("Dari tanggal"), { target: { value: "2026-12-24" } });
    expect(screen.getByRole("alert").textContent).toMatch(/lebih awal/);
    fireEvent.change(screen.getByLabelText("Dari tanggal"), { target: { value: "2026-11-04" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByText(/4 November s\.d\. 23 Desember 2026/).length).toBeGreaterThan(0);
    // Digambar ulang: periodenya tetap.
    unmount();
    render(<KinerjaHarianGenerator events={JADWAL} user={{ ...pegawai }} role={pegawai.role} allUsers={[]} isMobile={true} upd={undefined} />);
    await act(async () => {});
    expect((screen.getByLabelText("Dari tanggal") as HTMLInputElement).value).toBe("2026-11-04");
  });
});
