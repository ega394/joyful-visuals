import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import React from "react";
import LayarSekretarisSekda from "../components/LayarSekretarisSekda.jsx";
import { segarkanStatus } from "../lib/statusDisposisi.js";
import { rujukanDisposisi, sidikPejabat } from "../lib/teruskanDisposisi.js";

let status: Record<string, unknown>, kirim: Record<string, unknown>[];
vi.mock("../roomAuth", () => ({ getPenggunaSesi: () => ({ username: "s", role: "sekretaris_sekda" }), sesiFetch: vi.fn(async (u: string, o?: { body: string }) => {
  if (u.includes("konfirmasi_sekretaris")) { kirim.push(JSON.parse(o!.body)); return new Response("{}"); }
  return new Response(JSON.stringify(status));
}) }));
const lalu = (m: number) => new Date(Date.now() - m * 60000).toISOString();
const EV = { id: 1, alur: "disetujui", namaAcara: "Peresmian Taman", tanggal: "2099-01-12", jam: "10:00", lokasi: "Taman", untukPimpinan: ["walikota"],
  statusWK: "diwakilkan", perwakilanWK: "Sekretaris Daerah", timeline: [{ action: "wk_diwakilkan", at: lalu(60), note: "Sekretaris Daerah" }] };
const LAIN = { ...EV, id: 2, namaAcara: "Musrenbang", perwakilanWK: "Asisten I" };
const jw = (x: object) => [{ agenda_id: "1", pim: "wk", sidik: sidikPejabat("Sekretaris Daerah"), jawaban: "hadir", keterangan: null, waktu: lalu(10), ...x }];
beforeEach(() => { kirim = []; localStorage.clear(); status = { otomatis: true, jeda_menit: 5, buku: [{ sebutan: "Sekretaris Daerah", ada_nomor: true }],
  kiriman: [{ rujukan: rujukanDisposisi(1, "wk", "penunjukan", "Sekretaris Daerah"), berhasil: true, waktu: lalu(50) }], jawaban: [] }; });
afterEach(cleanup);
const pasang = async (events: object[] = [EV, LAIN]) => { await segarkanStatus(); render(<LayarSekretarisSekda events={events} username="s" showT={vi.fn()} />); };
const tombol = (nama: RegExp) => screen.queryByRole("button", { name: nama });

describe("layar Sekretaris Sekda", () => {
  it("hanya acara Sekda; satu ketukan mengonfirmasi hadir", async () => {
    await pasang();
    expect(screen.getByText("Perlu dikonfirmasi (1)")).toBeTruthy();
    expect(screen.queryByText("Musrenbang")).toBeNull();
    fireEvent.click(tombol(/Ya, Sekda hadir/)!);
    await waitFor(() => expect(kirim).toEqual([{ id: 1, pim: "wk", jawaban: "hadir", keterangan: "" }]));
  });
  it("jawaban Sekda sendiri tidak dapat diubah; jawaban dari akun ini dapat", async () => {
    status.jawaban = jw({ oleh: null });
    await pasang();
    expect(screen.getByText(/Dijawab Sekda sendiri.*Jawaban beliau yang berlaku/)).toBeTruthy();
    expect(tombol(/Ubah jawaban|Sekda hadir/)).toBeNull();
    cleanup(); status.jawaban = jw({ oleh: "sekretaris" });
    await pasang();
    fireEvent.click(tombol(/Ubah jawaban/)!);
    expect(tombol(/Ya, Sekda hadir/)).toBeTruthy();
    expect(tombol(/Tidak jadi mengubah/)).toBeTruthy();
  });
  it("dalam masa tenang tombolnya belum ada; bila WA gagal tombolnya ada", async () => {
    const baru = { ...EV, timeline: [{ ...EV.timeline[0], at: lalu(1) }] };
    status.kiriman = [];
    await pasang([baru]);
    expect(screen.getByText(/Tombol konfirmasi terbuka sesudahnya/)).toBeTruthy();
    expect(tombol(/Sekda hadir/)).toBeNull();
    cleanup(); status.kiriman = [{ rujukan: rujukanDisposisi(1, "wk", "penunjukan", "Sekretaris Daerah"), berhasil: false, waktu: lalu(0.1) }];
    await pasang([{ ...EV, timeline: [{ ...EV.timeline[0], at: lalu(10) }] }]);
    expect(tombol(/Sekda hadir/)).toBeTruthy();
    expect(screen.getByText(/WA ke Sekda belum terkirim/)).toBeTruthy();
  });
  it("keterangan yang belum terkirim tetap ada sesudah layar dibuka ulang", async () => {
    await pasang();
    fireEvent.click(tombol(/Keterangan lain/)!);
    fireEvent.change(screen.getByLabelText("Keterangan"), { target: { value: "Dinas luar" } });
    cleanup(); await pasang();
    expect((screen.getByLabelText("Keterangan") as HTMLTextAreaElement).value).toBe("Dinas luar");
    fireEvent.click(tombol(/Kirim keterangan/)!);
    await waitFor(() => expect(kirim[0]).toMatchObject({ jawaban: "lain", keterangan: "Dinas luar" }));
    await waitFor(() => expect(Object.keys(localStorage).filter((k) => k.includes("sekda:"))).toEqual([]));
  });
  it("tanpa acara: keterangan yang jelas", async () => { await pasang([LAIN]); expect(screen.getByText("Belum ada acara yang diwakilkan ke Sekda.")).toBeTruthy(); });
});
