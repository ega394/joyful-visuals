import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
// @ts-expect-error — modul JS tanpa berkas tipe
import { pantauPembaruan, kabarkanVersiBaru, catatKetikan, adaIsianBelumDikirim } from "../lib/versiAplikasi.js";
// @ts-expect-error — modul JS tanpa berkas tipe
import { catatSinkron } from "../lib/simpananJadwal.js";
// @ts-expect-error — modul JS tanpa berkas tipe
import PitaStatus, { umurData } from "../components/PitaStatus.jsx";

afterEach(() => { cleanup(); localStorage.clear(); });
catatKetikan();

describe("pemeriksaan versi", () => {
  it("dilakukan saat aplikasi kembali ke layar, paling sering 15 menit sekali", () => {
    let jam = 0;
    const dok = Object.assign(new EventTarget(), { visibilityState: "visible" }) as unknown as Document;
    const reg = { update: vi.fn(() => Promise.resolve()) };
    const berhenti = pantauPembaruan(reg as never, { dok, kini: () => jam });
    dok.dispatchEvent(new Event("visibilitychange"));
    expect(reg.update).not.toHaveBeenCalled();
    jam = 16 * 60000;
    dok.dispatchEvent(new Event("visibilitychange"));
    dok.dispatchEvent(new Event("visibilitychange"));
    expect(reg.update).toHaveBeenCalledTimes(1);
    berhenti();
  });
});

describe("isian yang belum dikirim", () => {
  it("dibedakan antara yang hilang, yang tersimpan otomatis, dan kolom cari", () => {
    const { unmount } = render(<><input aria-label="cari" placeholder="Cari agenda" /><div data-draf=""><input aria-label="acara" /></div><textarea aria-label="pesan" /></>);
    const isi = (nama: string, value: string) => fireEvent.input(screen.getByLabelText(nama), { target: { value } });
    isi("cari", "rapat"); expect(adaIsianBelumDikirim()).toBe("");
    isi("acara", "Rapat"); expect(adaIsianBelumDikirim()).toBe("draf");
    isi("pesan", "Mohon hadir"); expect(adaIsianBelumDikirim()).toBe("hilang");
    isi("pesan", ""); expect(adaIsianBelumDikirim()).toBe("draf");
    unmount(); expect(adaIsianBelumDikirim()).toBe("");
  });
});

describe("pita status", () => {
  const kini = Date.parse("2026-12-27T19:00:00+08:00");
  it("menyebut waktu data terakhir menurut WITA", () => {
    expect(umurData(Date.parse("2026-12-27T14:20:00+08:00"), kini)).toBe("data pukul 14.20");
    expect(umurData(Date.parse("2026-12-26T14:20:00+08:00"), kini)).toMatch(/^data 26 Des\S* .*14\.20$/);
    expect(umurData(0, kini)).toBe("");
  });
  it("tanpa sinyal mengalahkan pesan lain; versi baru muncul setelah ada sinyal", () => {
    catatSinkron();
    const { rerender } = render(<PitaStatus luring galat="tersimpan" />);
    expect(screen.getByRole("status").textContent).toMatch(/^Tanpa sinyal, data /);
    act(() => kabarkanVersiBaru());
    expect(screen.queryByText(/Versi baru/)).toBeNull();
    rerender(<PitaStatus />);
    expect(screen.getByRole("button", { name: /Versi baru tersedia/ })).toBeTruthy();
  });
});
