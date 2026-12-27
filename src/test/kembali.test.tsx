import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState } from "react";
import { renderHook, render, screen, fireEvent, cleanup, act } from "@testing-library/react";
// @ts-expect-error — modul JS tanpa berkas tipe
import { useTombolKembali, useJejakTab, langkahJejak, muatUlangHalaman } from "../lib/kembali.js";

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

describe("langkahJejak", () => {
  it("tab awal tidak dicatat, tab yang diulang memotong jejak, formulir tidak diulang", () => {
    expect(langkahJejak([], "tayang", "dashboard")).toEqual(["tayang"]);
    expect(langkahJejak(["tayang"], "tamu", "dashboard")).toEqual(["tayang", "tamu"]);
    expect(langkahJejak(["tayang", "tamu", "naskah"], "tayang", "dashboard")).toEqual(["tayang"]);
    expect(langkahJejak(["tayang", "form"], "pantau", "dashboard")).toEqual(["tayang", "pantau"]);
    expect(langkahJejak(["tayang"], "dashboard", "dashboard")).toEqual([]);
  });
});

describe("tab dan lembar bersama-sama", () => {
  beforeEach(async () => { await tunggu(); window.history.replaceState(null, ""); });
  afterEach(async () => { cleanup(); await tunggu(); });

  function Layar({ awal = "rumah" }: { awal?: string }) {
    const [tab, setTab] = useState(awal);
    const [menu, setMenu] = useState(false);
    useJejakTab(tab, "rumah", setTab, true);
    useTombolKembali(() => setMenu(false), menu);
    return <>
      <output>{tab + (menu ? "+menu" : "")}</output>
      <button onClick={() => setMenu(true)}>menu</button>
      <button onClick={() => { setMenu(false); setTab("tamu"); }}>tamu</button>
      <button onClick={() => { setMenu(false); setTab("naskah"); }}>naskah</button>
      <button onClick={() => setTab("rumah")}>rumah</button>
    </>;
  }
  const isi = () => screen.getByRole("status").textContent;
  const klik = async (nama: string) => { fireEvent.click(screen.getByRole("button", { name: nama })); await tunggu(); };

  it("Kembali menutup menu dulu, lalu ke tab sebelumnya, lalu ke tab awal", async () => {
    render(<Layar />); await tunggu();
    await klik("menu"); expect(isi()).toBe("rumah+menu");
    await klik("tamu"); expect(isi()).toBe("tamu");       // menu ditutup sambil pindah tab
    await klik("menu"); await klik("naskah"); expect(isi()).toBe("naskah");
    await klik("menu"); expect(isi()).toBe("naskah+menu");
    await kembaliPerangkat(); expect(isi()).toBe("naskah");
    await kembaliPerangkat(); expect(isi()).toBe("tamu");
    await kembaliPerangkat(); expect(isi()).toBe("rumah");
    expect(window.history.state?.__lapis || 0).toBe(0);
  });

  it("muat ulang menunggu riwayat selesai mundur", async () => {
    render(<Layar />); await tunggu();
    await klik("menu");
    let sisa = -1;
    fireEvent.click(screen.getByRole("button", { name: "rumah" }));
    fireEvent.click(screen.getByRole("button", { name: "tamu" }));   // menu ditutup, tab dibuka
    fireEvent.click(screen.getByRole("button", { name: "rumah" }));  // tab ditutup lagi
    muatUlangHalaman(() => { sisa = window.history.state?.__lapis || 0; });
    await tunggu(); await tunggu(); await tunggu();
    expect(sisa).toBe(0);
  });

  it("kembali ke tab awal lewat bilah tidak menyisakan langkah kosong", async () => {
    render(<Layar />); await tunggu();
    await klik("tamu"); await klik("naskah"); await klik("rumah");
    expect(isi()).toBe("rumah");
    expect(window.history.state?.__lapis || 0).toBe(0);
  });
});
