import { describe, it, expect, vi } from "vitest";
import {
  daftarkanPush, adaLangganan, urlBase64ToUint8Array,
  // @ts-expect-error — modul JS tanpa berkas tipe
} from "../lib/push.js";

const b64 = (bytes: number[]) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const KUNCI_A = [4, 1, 2, 3, 4, 5], KUNCI_B = [4, 9, 9, 9, 9, 9];

type Opsi = {
  izin?: string; subAda?: null | { key: number[] }; kunciServer?: number[];
  statusKunci?: number; statusSimpan?: number; mintaIzin?: string;
};
function dunia(o: Opsi = {}) {
  const { izin = "granted", subAda = null, kunciServer = KUNCI_A, statusKunci = 200, statusSimpan = 200, mintaIzin = "granted" } = o;
  const subBaru = { endpoint: "https://push.example/x", options: { applicationServerKey: new Uint8Array(kunciServer).buffer } };
  const unsubscribe = vi.fn(async () => true);
  const lama = subAda ? { endpoint: "https://push.example/lama", unsubscribe, options: { applicationServerKey: new Uint8Array(subAda.key).buffer } } : null;
  const subscribe = vi.fn(async () => subBaru);
  const pushManager = { getSubscription: vi.fn(async () => lama), subscribe };
  const register = vi.fn(async () => ({}));
  const nav = { serviceWorker: { register, ready: Promise.resolve({ pushManager }) } };
  const requestPermission = vi.fn(async () => mintaIzin);
  const notif = { permission: izin, requestPermission };
  const ambil = vi.fn(async () => ({ ok: statusKunci === 200, status: statusKunci, json: async () => ({ publicKey: b64(KUNCI_A.length ? kunciServer : []) }) }));
  const ambilSesi = vi.fn(async () => ({ ok: statusSimpan === 200, status: statusSimpan }));
  return { nav, notif, ambil, ambilSesi, subscribe, unsubscribe, requestPermission, register };
}
const jalan = (d: ReturnType<typeof dunia>, extra = {}) =>
  daftarkanPush({ username: "kabag", role: "kabag", ambil: d.ambil, ambilSesi: d.ambilSesi, nav: d.nav, notif: d.notif, ...extra });

describe("daftarkanPush — jujur soal hasilnya", () => {
  it("berhasil: membuat langganan dan menyimpannya di peladen", async () => {
    const d = dunia();
    const h = await jalan(d);
    expect(h.ok).toBe(true);
    expect(d.subscribe).toHaveBeenCalledTimes(1);
    expect(d.ambilSesi).toHaveBeenCalledTimes(1);
    const badan = JSON.parse(d.ambilSesi.mock.calls[0][1].body);
    expect(badan).toMatchObject({ action: "subscribe", username: "kabag", role: "kabag" });
  });

  it("peladen menolak penyimpanan (sesi tidak sah): TIDAK dilaporkan berhasil", async () => {
    const d = dunia({ statusSimpan: 403 });
    const h = await jalan(d);
    expect(h.ok).toBe(false);
    expect(h.alasan).toMatch(/Sesi tidak valid/);
  });

  it("peladen kunci tidak menjawab: gagal dengan alasan", async () => {
    const d = dunia({ statusKunci: 500 });
    const h = await jalan(d);
    expect(h.ok).toBe(false);
    expect(h.alasan).toMatch(/500/);
    expect(d.subscribe).not.toHaveBeenCalled();
  });

  it("langganan lama berkunci beda dibuang dan dibuat ulang", async () => {
    const d = dunia({ subAda: { key: KUNCI_B }, kunciServer: KUNCI_A });
    const h = await jalan(d);
    expect(h.ok).toBe(true);
    expect(d.unsubscribe).toHaveBeenCalledTimes(1);
    expect(d.subscribe).toHaveBeenCalledTimes(1);
  });

  it("langganan lama berkunci sama dipakai lagi dan tetap disimpan ulang di peladen", async () => {
    const d = dunia({ subAda: { key: KUNCI_A }, kunciServer: KUNCI_A });
    const h = await jalan(d);
    expect(h.ok).toBe(true);
    expect(d.unsubscribe).not.toHaveBeenCalled();
    expect(d.subscribe).not.toHaveBeenCalled();
    expect(d.ambilSesi).toHaveBeenCalledTimes(1);
  });

  it("izin diblokir: berhenti sebelum menyentuh apa pun", async () => {
    const d = dunia({ izin: "denied" });
    const h = await jalan(d);
    expect(h.ok).toBe(false);
    expect(h.alasan).toMatch(/diblokir/);
    expect(d.register).not.toHaveBeenCalled();
  });

  it("di latar (bolehMinta=false) izin tidak pernah diminta", async () => {
    const d = dunia({ izin: "default" });
    const h = await jalan(d, { bolehMinta: false });
    expect(h.ok).toBe(false);
    expect(d.requestPermission).not.toHaveBeenCalled();
    expect(d.subscribe).not.toHaveBeenCalled();
  });

  it("dari ketukan (bolehMinta=true) izin diminta; ditolak → gagal", async () => {
    const d = dunia({ izin: "default", mintaIzin: "denied" });
    const h = await jalan(d);
    expect(d.requestPermission).toHaveBeenCalledTimes(1);
    expect(h).toMatchObject({ ok: false, alasan: "Izin ditolak." });
  });

  it("kesalahan tak terduga dikembalikan sebagai kegagalan, bukan dilempar", async () => {
    const d = dunia();
    d.subscribe.mockRejectedValueOnce(new Error("push service error"));
    const h = await jalan(d);
    expect(h).toMatchObject({ ok: false, alasan: "push service error" });
  });
});

describe("adaLangganan", () => {
  it("true bila perangkat punya langganan, false bila tidak atau SW tak ada", async () => {
    const pm = (sub: unknown) => ({ serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub } }) } });
    expect(await adaLangganan(pm({ endpoint: "x" }))).toBe(true);
    expect(await adaLangganan(pm(null))).toBe(false);
    expect(await adaLangganan({})).toBe(false);
    expect(await adaLangganan({ serviceWorker: { ready: Promise.reject(new Error("x")) } })).toBe(false);
  });
});

describe("urlBase64ToUint8Array", () => {
  it("mengubah kunci base64url menjadi byte", () => {
    expect(Array.from(urlBase64ToUint8Array(b64(KUNCI_A)))).toEqual(KUNCI_A);
  });
});
