import { describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
// @ts-expect-error — modul JS tanpa berkas tipe
import { bacaDraf, tulisDraf, hapusSemuaDraf, ringkasJadwal, waktuDraf, useDrafJadwal, kunciDrafJadwal, UMUR_DRAF_MS } from "../lib/drafIsian.js";

const KOSONG = { namaAcara: "", tanggal: "", undanganFile: null, undanganNama: "" };
const kunciBaru = kunciDrafJadwal("rk");

function Layar({ buka = true, kunci = kunciBaru, awal = KOSONG as Record<string, unknown> }) {
  const [form, setForm] = React.useState<Record<string, unknown>>(awal);
  const { pulih, kosongkan } = useDrafJadwal({ aktif: buka, kunci, putaran: 0, form, setForm });
  return <>
    <input aria-label="nama" value={String(form.namaAcara)} onChange={(e) => setForm((p) => ({ ...p, namaAcara: e.target.value }))} />
    {pulih && <button onClick={kosongkan}>Mulai ulang</button>}
    {pulih?.berkas && <i>pilih berkas lagi</i>}
  </>;
}
const nilai = () => (screen.getByLabelText("nama") as HTMLInputElement).value;

describe("Draf isian", () => {
  beforeEach(() => localStorage.clear());

  it("kedaluwarsa sesudah 3 hari, dan tidak dipakai bila data aslinya berubah", () => {
    tulisDraf("a", { x: 1 }, "v1", false, 1000);
    expect(bacaDraf("a", "v1", 1000 + UMUR_DRAF_MS).isi).toEqual({ x: 1 });
    expect(bacaDraf("a", "v1", 1001 + UMUR_DRAF_MS)).toBeNull();
    tulisDraf("a", { x: 1 }, "v1");
    expect(bacaDraf("a", "v2")).toBeNull();
    expect(bacaDraf("a")).toBeNull();
  });

  it("berkas yang belum terunggah tidak disimpan, yang sudah berupa alamat ikut", () => {
    expect(ringkasJadwal({ namaAcara: "A", undanganFile: "data:xx", undanganNama: "u.pdf", _undanganFromAI: true }))
      .toEqual({ isi: { namaAcara: "A" }, berkas: true });
    expect(ringkasJadwal({ undanganFile: "https://x/u.pdf", _alasanEdit: "maju" }))
      .toEqual({ isi: { undanganFile: "https://x/u.pdf", _alasanEdit: "maju" }, berkas: false });
  });

  it("keluar menghapus semua draf, bukan data lain", () => {
    tulisDraf("a", { x: 1 }); localStorage.setItem("lain", "1");
    hapusSemuaDraf();
    expect(bacaDraf("a")).toBeNull();
    expect(localStorage.getItem("lain")).toBe("1");
  });

  it("waktu ditulis dalam WITA", () => {
    const t = Date.parse("2026-12-23T17:05:00Z");
    expect(waktuDraf(t, t)).toBe("hari ini 01.05");
    expect(waktuDraf(t, t + 86400000)).toBe("24 Des 01.05");
  });

  it("isian pulih saat layar dibuka lagi, dan bisa dikosongkan", () => {
    const a = render(<Layar />);
    expect(screen.queryByText("Mulai ulang")).toBeNull();
    fireEvent.change(screen.getByLabelText("nama"), { target: { value: "Rapat" } });
    a.unmount();
    render(<Layar />);
    expect(nilai()).toBe("Rapat");
    act(() => screen.getByText("Mulai ulang").click());
    expect(nilai()).toBe("");
    expect(bacaDraf(kunciBaru)).toBeNull();
  });

  it("draf jadwal baru tidak masuk ke form ubah, dan draf ubah gugur bila jadwalnya sudah berganti", () => {
    tulisDraf(kunciBaru, { namaAcara: "Baru" });
    const k = kunciDrafJadwal("rk", 7);
    const a = render(<Layar kunci={k} awal={{ ...KOSONG, namaAcara: "Asli" }} />);
    expect(nilai()).toBe("Asli");
    fireEvent.change(screen.getByLabelText("nama"), { target: { value: "Diubah" } });
    a.unmount();
    const b = render(<Layar kunci={k} awal={{ ...KOSONG, namaAcara: "Asli" }} />);
    expect(nilai()).toBe("Diubah");
    b.unmount();
    render(<Layar kunci={k} awal={{ ...KOSONG, namaAcara: "Diganti orang lain" }} />);
    expect(nilai()).toBe("Diganti orang lain");
  });

  it("layar yang tertutup tidak menyimpan apa pun", () => {
    render(<Layar buka={false} />);
    fireEvent.change(screen.getByLabelText("nama"), { target: { value: "X" } });
    expect(bacaDraf(kunciBaru)).toBeNull();
  });
});
