import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
vi.mock("../roomAuth", () => ({ sesiFetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ tautan: {} }) }) }));
// @ts-expect-error — modul JS tanpa berkas tipe
import KinerjaHarianGenerator from "../KinerjaHarianGenerator.jsx";

const ag = (id: number, tanggal: string, nama: string) => ({
  id, tanggal, jam: "09:00", jamSelesai: "11:00", namaAcara: nama, alur: "disetujui", personil: ["rina"],
  statusWK: "hadir", timeline: [],
});

function Pembungkus({ upd }: { upd: (id: number, p: object) => void }) {
  const [events, setEvents] = React.useState([ag(1, "2026-12-02", "Rapat Satu"), ag(2, "2026-12-03", "Rapat Dua"), ag(3, "2026-12-04", "Rapat Tiga")]);
  const u = (id: number, p: object) => { upd(id, p); setEvents(e => e.map(x => x.id === id ? { ...x, ...p } : x)); };
  return <KinerjaHarianGenerator events={events} user={{ username: "kabag", role: "kabag", nama: "Kabag" }} role="kabag" allUsers={[]} isMobile={false} upd={u} />;
}

describe("Supervisi lapangan: centang banyak agenda sekaligus", () => {
  beforeEach(() => { sessionStorage.clear(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T04:00:00Z")); });

  it("daftar tetap terbuka, beberapa agenda disimpan sekaligus tanpa mengisi jam", async () => {
    const upd = vi.fn();
    render(<Pembungkus upd={upd} />);
    await act(async () => {});
    fireEvent.click(screen.getByText("Tandai agenda"));
    fireEvent.click(screen.getByText("Rapat Satu"));
    fireEvent.click(screen.getByText("Rapat Tiga"));
    expect(upd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(/Simpan \(2 ditambah\)/));
    expect(upd).toHaveBeenCalledTimes(2);
    expect(upd.mock.calls.map(c => c[0]).sort()).toEqual([1, 3]);
    expect(upd.mock.calls[0][1].supervisi.kabag.jamTiba).toBe("");
    expect(screen.getByText("Tutup daftar")).toBeTruthy();
    expect(screen.getByText(/2 agenda ditandai/)).toBeTruthy();
    expect(screen.getByText("Tersimpan")).toBeTruthy();
  });

  it("centang semua yang tampil lalu simpan", async () => {
    const upd = vi.fn();
    render(<Pembungkus upd={upd} />);
    await act(async () => {});
    fireEvent.click(screen.getByText("Tandai agenda"));
    fireEvent.click(screen.getByText("Centang semua yang tampil"));
    fireEvent.click(screen.getByText(/Simpan \(3 ditambah\)/));
    expect(upd).toHaveBeenCalledTimes(3);
  });
});

describe("Teks untuk bot pengisi", () => {
  beforeEach(() => { sessionStorage.clear(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T04:00:00Z")); });

  it("hanya memuat kegiatan sampai hari ini (Wita)", async () => {
    const events = [ag(1, "2026-12-22", "Rapat Kemarin"), ag(2, "2026-12-23", "Rapat Hari Ini"), ag(3, "2026-12-24", "Rapat Besok")];
    const { container } = render(<KinerjaHarianGenerator events={events} user={{ username: "rina", role: "staf", nama: "Rina" }} role="staf" allUsers={[]} isMobile={false} upd={() => {}} />);
    await act(async () => {});
    const teks = (container.querySelector("textarea[readonly]") as HTMLTextAreaElement).value;
    expect(teks).toContain("Rapat Kemarin");
    expect(teks).toContain("Rapat Hari Ini");
    expect(teks).not.toContain("Rapat Besok");
    expect(screen.getByText(/1 baris yang belum terlaksana tidak dimasukkan/)).toBeTruthy();
  });
});
