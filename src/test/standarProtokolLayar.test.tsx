import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FaktaKegiatan from "../components/FaktaKegiatan.jsx";
import RincianStandar from "../components/StandarProtokol.jsx";
import { rekapStandar } from "../lib/standarProtokol.js";

describe("rincian IKU 2 di layar", () => {
  const ev = { id: 1, alur: "disetujui", tanggal: "2026-11-11", jam: "09:00", jamSelesai: "11:00", namaAcara: "Rapat Daring", untukPimpinan: ["walikota"], statusWK: "hadir", personil: [], timeline: [] };
  const rekap = rekapStandar([ev], { sekarang: Date.parse("2026-11-20T00:00:00Z") });

  it("tanda wajib beralasan, dan hanya yang mengubah hasil yang ditawarkan", () => {
    const onTandai = vi.fn();
    render(<RincianStandar rekap={rekap} bolehAtur onTandai={onTandai} isMobile={false} />);
    expect(screen.getByText("Beri catatan evaluasi")).toBeTruthy();
    fireEvent.click(screen.getByText("Tanpa pendampingan protokol"));
    fireEvent.click(screen.getByText("Simpan"));
    expect(onTandai).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Alasan"), { target: { value: "Rapat dari ruang kerja" } });
    fireEvent.click(screen.getByText("Simpan"));
    expect(onTandai).toHaveBeenCalledWith(ev, { jenis: "tanpa_pendamping", alasan: "Rapat dari ruang kerja" });
  });

  it("catatan evaluasi pada kegiatan yang sudah sesuai standar", () => {
    const w = (t: string) => new Date(t + ":00+08:00").toISOString();
    const baik = { ...ev, personil: ["sari"], undanganFile: "https://contoh/undangan.pdf",
      timeline: [{ action: "create", at: w("2026-11-09T08:00") }, { action: "penugasan_personil", at: w("2026-11-10T09:00"), note: "1 personil", personil: ["sari"] }],
      evaluasi: { sari: { submitted: true, tipe: "Protokol", s1: 80, s3: 80, savedAt: w("2026-11-11T12:00") } } };
    const r = rekapStandar([baik], { sekarang: Date.parse("2026-11-20T00:00:00Z") });
    expect(r.butir[0].status).toBe("sesuai");
    const onTandai = vi.fn();
    render(<RincianStandar rekap={r} bolehAtur onTandai={onTandai} isMobile />);
    fireEvent.click(screen.getByText(/^Semua/));
    fireEvent.click(screen.getByText("Beri catatan evaluasi"));
    fireEvent.change(screen.getByLabelText("Catatan"), { target: { value: "Cek kursi tamu lebih awal" } });
    fireEvent.click(screen.getByText("Simpan"));
    expect(onTandai).toHaveBeenCalledWith(baik, { jenis: "penyimpangan", alasan: "Cek kursi tamu lebih awal" });
  });

  it("uji petik: hasilnya dicatat tersendiri, dan pengisi tidak memeriksa jawabannya sendiri", () => {
    const w = (t: string) => new Date(t + ":00+08:00").toISOString();
    const e = { ...ev, personil: ["sari"], timeline: [{ action: "create", at: w("2026-11-02T08:00") }],
      evaluasi: { sari: { submitted: true, tipe: "Protokol", fakta: { hadir: "ya", tempat: "ya", upacara: "tidak" }, savedAt: w("2026-11-11T12:00") } } };
    const r = rekapStandar([e], { sekarang: Date.parse("2026-11-20T00:00:00Z") });
    const onPetik = vi.fn();
    const { rerender } = render(<RincianStandar rekap={r} bolehAtur onTandai={() => {}} onPetik={onPetik} saya="sari" isMobile />);
    const tombol = () => screen.queryAllByText("Uji petik").filter((x) => x.tagName === "BUTTON");
    expect(tombol()).toHaveLength(0);
    rerender(<RincianStandar rekap={r} bolehAtur onTandai={() => {}} onPetik={onPetik} saya="kabag" isMobile />);
    fireEvent.click(tombol()[0]);
    fireEvent.click(screen.getByText("Tidak cocok"));
    fireEvent.click(screen.getByText("Simpan"));
    expect(onPetik).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Keterangan"), { target: { value: "Posisi di foto berbeda" } });
    fireEvent.click(screen.getByText("Simpan"));
    expect(onPetik).toHaveBeenCalledWith(e, { cocok: false, alasan: "Posisi di foto berbeda" });
  });

  it("formulir fakta: tiga pertanyaan tanpa jawaban bawaan", () => {
    const onJawab = vi.fn();
    render(<FaktaKegiatan jawab={{}} onJawab={onJawab} />);
    expect(screen.getAllByRole("group")).toHaveLength(3);
    expect(screen.getAllByRole("radio").some((x) => (x as HTMLInputElement).checked)).toBe(false);
    fireEvent.click(screen.getAllByLabelText("Sesuai")[0]);
    expect(onJawab).toHaveBeenCalledWith("tempat", "ya");
  });

  it("yang tidak berwenang tidak melihat tombolnya", () => {
    render(<RincianStandar rekap={rekap} bolehAtur={false} onTandai={() => {}} isMobile />);
    expect(screen.queryByText("Tanpa pendampingan protokol")).toBeNull();
  });
});
