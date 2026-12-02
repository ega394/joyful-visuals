import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
// @ts-expect-error — modul JS tanpa berkas tipe
import { useTombolKembali } from "../lib/kembali.js";

const kembaliPerangkat = () =>
  act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 30));
  });

const tunggu = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

describe("useTombolKembali — tombol Kembali perangkat menutup layar penuh", () => {
  // jsdom memundurkan riwayat secara asinkron dan satu jendela dipakai bersama:
  // tunggu sampai selesai dan mulai tiap tes dari state kosong.
  beforeEach(async () => { await tunggu(); window.history.replaceState(null, ""); });
  afterEach(tunggu);

  it("membuka layar menambah SATU entri riwayat", () => {
    const awal = window.history.length;
    const tutup = vi.fn();
    const { unmount } = renderHook(() => useTombolKembali(tutup));
    expect(window.history.length).toBe(awal + 1);
    expect(window.history.state?.__overlay).toBeTruthy();
    unmount();
  });

  it("Kembali perangkat memanggil onTutup dan tidak menambah apa pun", async () => {
    const tutup = vi.fn();
    const { unmount } = renderHook(() => useTombolKembali(tutup));
    await kembaliPerangkat();
    expect(tutup).toHaveBeenCalledTimes(1);
    expect(window.history.state?.__overlay).toBeUndefined();
    unmount();
    // dilepas oleh Kembali, jadi pembersihan tidak mundur sekali lagi
    expect(window.history.state?.__overlay).toBeUndefined();
  });

  it("ditutup lewat tombol di layar: entri dilepas, onTutup tidak dipanggil lagi", async () => {
    const tutup = vi.fn();
    const { unmount } = renderHook(() => useTombolKembali(tutup));
    expect(window.history.state?.__overlay).toBeTruthy();
    unmount();                                   // tombol di layar → komponen dicopot
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(window.history.state?.__overlay).toBeUndefined();
    expect(tutup).not.toHaveBeenCalled();
  });

  it("layar bertumpuk: Kembali hanya menutup layar paling atas", async () => {
    const tutupBawah = vi.fn(), tutupAtas = vi.fn();
    const bawah = renderHook(() => useTombolKembali(tutupBawah));
    const atas = renderHook(() => useTombolKembali(tutupAtas));
    await kembaliPerangkat();
    expect(tutupAtas).toHaveBeenCalledTimes(1);
    expect(tutupBawah).not.toHaveBeenCalled();
    atas.unmount();
    await kembaliPerangkat();
    expect(tutupBawah).toHaveBeenCalledTimes(1);
    bawah.unmount();
  });

  it("layar atas ditutup lewat tombol: layar bawah tetap terbuka", async () => {
    const tutupBawah = vi.fn();
    const bawah = renderHook(() => useTombolKembali(tutupBawah));
    const atas = renderHook(() => useTombolKembali(() => {}));
    atas.unmount();
    await tunggu();
    expect(tutupBawah).not.toHaveBeenCalled();
    expect(window.history.state?.__overlay).toBeTruthy();
    bawah.unmount();
  });

  it("aktif=false tidak menyentuh riwayat", () => {
    const awal = window.history.length;
    const { unmount } = renderHook(() => useTombolKembali(() => {}, false));
    expect(window.history.length).toBe(awal);
    unmount();
  });

  it("state yang sudah ada (mis. milik React Router) ikut disalin", () => {
    window.history.replaceState({ idx: 7, key: "abc" }, "");
    const { unmount } = renderHook(() => useTombolKembali(() => {}));
    expect(window.history.state).toMatchObject({ idx: 7, key: "abc" });
    unmount();
  });
});
