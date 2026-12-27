import { describe, it, expect } from "vitest";
// @ts-expect-error — modul JS tanpa berkas tipe
import { alamatNotif, bacaTujuan, tabAgenda } from "../lib/arahNotif.js";

describe("alamat notifikasi", () => {
  it("disusun dari tag yang memuat id agenda", () => {
    const id = "1780000000001";
    for (const t of ["approve-", "approved-", "rejected-", "submit-", "resubmit-", "recall-", "recall-admin-", "arahan-", "batal-", "batal-kabag-", "batal-tolak-", "usulan-", "usulan-ok-ks-", "delegasi-wwk-", "status-wk-", "lapangan-dibatalkan-"])
      expect(alamatNotif("/", t + id), t).toBe("/?agenda=" + id);
    expect(alamatNotif(undefined, "penugasan-" + id + "-rina")).toBe("/?agenda=" + id);
    expect(alamatNotif("/", "cabut-" + id + "-198001012005011001")).toBe("/?agenda=" + id);
    expect(alamatNotif("/", "naskah-diajukan-" + id)).toBe("/?agenda=" + id + "&bagian=naskah");
  });
  it("alamat yang sudah ditentukan tidak diubah, tag lain tetap ke halaman depan", () => {
    expect(alamatNotif("/?tab=penugasan", "approve-17")).toBe("/?tab=penugasan");
    expect(alamatNotif("/", "rekap-pagi")).toBe("/");
    expect(alamatNotif("/", "booking-20261227-1")).toBe("/");
    expect(alamatNotif("/", "")).toBe("/");
  });
});

describe("membaca tujuan", () => {
  it("menerima agenda dan tab, menolak isi yang janggal", () => {
    expect(bacaTujuan("https://contoh.go.id/?agenda=178&bagian=naskah")).toEqual({ agenda: "178", bagian: "naskah" });
    expect(bacaTujuan("/?tab=monitor_wa")).toEqual({ tab: "monitor_wa" });
    expect(bacaTujuan("/")).toBeNull();
    expect(bacaTujuan("/?agenda=<script>")).toBeNull();
    expect(bacaTujuan("/?tab=action:x")).toBeNull();
  });
});

describe("tab tempat agenda dibuka", () => {
  const tayang = { alur: "disetujui" }, proses = { alur: "menunggu_kabag" };
  it("mengikuti menu yang dimiliki pengguna", () => {
    expect(tabAgenda(tayang, { menu: ["tayang", "penugasan"] })).toBe("tayang");
    expect(tabAgenda(tayang, { menu: ["mitra"] })).toBe("mitra");
    expect(tabAgenda(proses, { menu: ["tayang", "pantau"] })).toBe("pantau");
    expect(tabAgenda(proses, { menu: ["tayang"] })).toBeNull();
  });
  it("yang menunggu keputusan dibuka di antreannya, naskah di tab Naskah", () => {
    expect(tabAgenda(proses, { menu: ["jadwal", "tayang"], menunggu: true })).toBe("antrean");
    expect(tabAgenda(tayang, { menu: ["ajudan", "tayang"], konfirmasi: true })).toBe("ajudan");
    expect(tabAgenda(tayang, { menu: ["naskah", "tayang"], bagian: "naskah" })).toBe("naskah");
    expect(tabAgenda(tayang, { menu: ["tayang"], bagian: "naskah" })).toBe("tayang");
  });
});
