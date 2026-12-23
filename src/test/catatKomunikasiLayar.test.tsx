import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import IndikatorKinerja from "../components/IndikatorKinerja.jsx";

const iso = (t: number) => new Date(t).toISOString();
const hari = (n: number) => new Date(Date.now() + 8 * 3600000 - n * 86400000).toISOString().slice(0, 10);
const ev = { id: 7, alur: "disetujui", tanggal: hari(0), jam: "00:01", jamSelesai: "00:02", zona: "WITA", namaAcara: "Rapat Kerja", jenisKegiatan: "Sambutan",
  untukPimpinan: ["walikota"], statusWK: "hadir", timeline: [{ action: "create", at: iso(Date.now() - 40 * 86400000) }] };
const tampil = (role: string, o: Record<string, unknown> = {}) => {
  const upd = vi.fn(), unggah = vi.fn(async () => ({ url: "https://x/naskah.pdf", nama: "naskah.pdf" }));
  render(<IndikatorKinerja events={[{ ...ev, ...o }]} user={{ username: "kb", role }} allUsers={[]} upd={upd} unggahNaskah={unggah} isMobile ambil={undefined} />);
  return { upd, unggah };
};

describe("pencatatan IKU 3 di layar", () => {
  it("naskah selesai di luar aplikasi: waktu dan berkas wajib", async () => {
    const { upd, unggah } = tampil("kabag");
    fireEvent.click(screen.getByText("Catat naskah selesai"));
    fireEvent.change(screen.getByLabelText(/Tanggal dan jam naskah/), { target: { value: hari(3) + "T09:00" } });
    fireEvent.click(screen.getByText("Simpan catatan"));
    expect(screen.getByRole("alert").textContent).toMatch(/berkas/i);
    fireEvent.change(screen.getByLabelText(/Berkas naskah/), { target: { files: [new File(["x"], "naskah.pdf", { type: "application/pdf" })] } });
    fireEvent.click(screen.getByText("Simpan catatan"));
    await waitFor(() => expect(upd).toHaveBeenCalled());
    expect(unggah).toHaveBeenCalledTimes(1);
    expect(upd.mock.calls[0]).toMatchObject([7, { sambutanLuar: { url: "https://x/naskah.pdf", selesai_at: iso(Date.parse(hari(3) + "T09:00:00+08:00")), oleh: "kb" } }]);
  });

  it("pengecualian hanya oleh Kabag, wajib beralasan, dan dapat dibatalkan", () => {
    const { upd } = tampil("kabag");
    fireEvent.click(screen.getAllByText("Kecualikan")[0]);
    fireEvent.click(screen.getByText("Simpan"));
    expect(upd).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Alasan"), { target: { value: "Bahan terlambat diterima" } });
    fireEvent.click(screen.getByText("Simpan"));
    expect(upd.mock.calls[0][1].komunikasiKecuali.sambutan).toMatchObject({ jenis: "luar_kendali", alasan: "Bahan terlambat diterima" });
  });

  it("Kasubbag dapat mencatat, tetapi tidak mengecualikan", () => {
    tampil("kasubbag_komdokpim");
    expect(screen.getByText("Catat naskah selesai")).toBeTruthy();
    expect(screen.queryByText("Kecualikan")).toBeNull();
  });
});
