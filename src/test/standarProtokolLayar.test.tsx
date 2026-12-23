import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import RincianStandar from "../components/StandarProtokol.jsx";
import { rekapStandar } from "../lib/standarProtokol.js";

describe("rincian IKU 2 di layar", () => {
  const ev = { id: 1, alur: "disetujui", tanggal: "2026-11-11", jam: "09:00", jamSelesai: "11:00", namaAcara: "Rapat Daring", untukPimpinan: ["walikota"], statusWK: "hadir", personil: [], timeline: [] };
  const rekap = rekapStandar([ev], { sekarang: Date.parse("2026-11-20T00:00:00Z") });

  it("tanda wajib beralasan, dan hanya yang mengubah hasil yang ditawarkan", () => {
    const onTandai = vi.fn();
    render(<RincianStandar rekap={rekap} bolehAtur onTandai={onTandai} isMobile={false} />);
    expect(screen.queryByText("Catat penyimpangan")).toBeNull();
    fireEvent.click(screen.getByText("Tanpa pendampingan protokol"));
    fireEvent.click(screen.getByText("Simpan"));
    expect(onTandai).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Alasan"), { target: { value: "Rapat dari ruang kerja" } });
    fireEvent.click(screen.getByText("Simpan"));
    expect(onTandai).toHaveBeenCalledWith(ev, { jenis: "tanpa_pendamping", alasan: "Rapat dari ruang kerja" });
  });

  it("yang tidak berwenang tidak melihat tombolnya", () => {
    render(<RincianStandar rekap={rekap} bolehAtur={false} onTandai={() => {}} isMobile />);
    expect(screen.queryByText("Tanpa pendampingan protokol")).toBeNull();
  });
});
