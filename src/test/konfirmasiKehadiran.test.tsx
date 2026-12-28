import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
import { KonfirmasiKehadiran } from "../components/PilihPerwakilan.jsx";
import { KonteksAgenda } from "../lib/tugasPejabat.js";

vi.mock("../roomAuth", () => ({ sesiFetch: vi.fn(async () => new Response("{}", { status: 500 })) }));
afterEach(cleanup);

const EV = { id: 1, alur: "disetujui", namaAcara: "Peresmian Taman", tanggal: "2099-01-12", jam: "10:00", jamSelesai: "11:00",
  untukPimpinan: ["walikota"], statusWK: "diwakilkan", perwakilanWK: "Sekretaris Daerah", timeline: [] };
const LAIN = { ...EV, id: 2, namaAcara: "Musrenbang", jam: "09:30", jamSelesai: "12:00", perwakilanWK: "Asisten Administrasi Umum" };
const pasang = (ev: Record<string, unknown> = EV) => {
  const upd = vi.fn();
  render(<KonteksAgenda.Provider value={[ev, LAIN] as never}><KonfirmasiKehadiran ev={ev} sisi="wk" oleh="walikota" saya upd={upd} showT={vi.fn()} /></KonteksAgenda.Provider>);
  return upd;
};
const tekan = (nama: RegExp) => fireEvent.click(screen.getByRole("button", { name: nama }));

describe("tombol Ubah", () => {
  it("hanya membuka pilihan; 'Batal mengubah' membiarkan jawaban lama", () => {
    const upd = pasang();
    tekan(/^Ubah$/); tekan(/Batal mengubah/);
    expect(upd).not.toHaveBeenCalled();
    expect(screen.getByText("oleh Sekretaris Daerah")).toBeTruthy();
  });
  it("jawaban baru langsung menggantikan yang lama, dalam satu simpanan", () => {
    const upd = pasang();
    tekan(/^Ubah$/); tekan(/✓\s*Hadir/);
    expect(upd).toHaveBeenCalledTimes(1);
    expect(upd).toHaveBeenCalledWith(1, expect.objectContaining({ statusWK: "hadir", perwakilanWK: "" }));
  });
  it("memilih jawaban yang sama tidak menyimpan apa pun", () => {
    const upd = pasang({ ...EV, statusWK: "hadir", perwakilanWK: "" });
    tekan(/^Ubah$/); tekan(/✓\s*Hadir/);
    expect(upd).not.toHaveBeenCalled();
  });
  it("menarik keputusan perlu dipastikan dan menyebut akibatnya", () => {
    const upd = pasang();
    tekan(/^Ubah$/); tekan(/^Tarik keputusan$/);
    expect(upd).not.toHaveBeenCalled();
    expect(screen.getByText(/Penunjukan Sekretaris Daerah dicabut/)).toBeTruthy();
    tekan(/Ya, tarik keputusan/);
    expect(upd).toHaveBeenCalledWith(1, expect.objectContaining({ statusWK: null }));
  });
});

describe("peringatan tugas ganda di lembar pilihan", () => {
  it("tampil di bawah nama, lalu dirinci sesudah dipilih; tetap dapat dikirim", () => {
    const upd = pasang({ ...EV, statusWK: null as never, perwakilanWK: "" });
    tekan(/Diwakilkan/);
    const asisten = screen.getByRole("button", { name: /^🏛️\s*Asisten Administrasi Umum/ });
    expect(asisten.textContent).toContain("Bentrok");
    expect(asisten.textContent).toContain("Musrenbang");
    expect(screen.getByRole("button", { name: /^🏛️\s*Sekretaris Daerah/ }).textContent).toContain("Belum ada tugas");
    fireEvent.click(asisten);
    expect(screen.getByRole("status").textContent).toContain("mewakili Wali Kota");
    tekan(/Tetap wakilkan kepada Asisten Administrasi Umum/);
    expect(upd).toHaveBeenCalledWith(1, expect.objectContaining({ perwakilanWK: "Asisten Administrasi Umum" }));
  });
});
