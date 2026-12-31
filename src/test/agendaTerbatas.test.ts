import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
// @ts-expect-error berkas uji JavaScript
import { buatBasis, panggil } from "./bantu/basisTiruan.mjs";
import { bolehLihatAgenda, samarkan, untukPesan, galatAkses, daftarBawaan, susunAkses, catatanAkses, samarkanWA, NAMA_SAMARAN } from "../lib/agendaTerbatas.js";
import { perluAda } from "../lib/kalender.js";
import { rekapKomunikasi } from "../lib/indikatorKinerja.js";
import { rekapStandar, daftarPengingatEvaluasi } from "../lib/standarProtokol.js";
import { susunKinerjaHarian } from "../lib/kinerjaHarian.js";

const plh = { plh_untuk: "kabag", plh_mulai: "2020-01-01", plh_selesai: "2099-01-01" };
const o = (username: string, role: string, x = {}) => ({ username, role, nama: "Nama " + username, ...x });
const RAHASIA = "Pertemuan Tertentu";
const ev = { id: 7, namaAcara: RAHASIA, lokasi: "Tempat Tertentu", penyelenggara: "Pihak Tertentu", catatan: "Isi Tertentu", undanganFile: "https://x/Tertentu.pdf",
  tanggal: "2026-12-22", jam: "09:00", jamSelesai: "10:00", zona: "WITA", alur: "disetujui", untukPimpinan: ["walikota"], submittedBy: "rk1",
  personil: ["petugas"], terbatas: true, bolehLihat: ["adc1"], timeline: [{ action: "create", note: "Tertentu" }] };

describe("siapa yang boleh melihat", () => {
  it.each([
    [o("kb", "kabag"), true], [o("kp", "kasubbag_protokol"), true], [o("kk", "kasubbag_komdokpim"), false], [o("kk", "kasubbag_komdokpim", plh), true],
    [o("rk1", "admin_rk"), true], [o("rk2", "admin_rk"), false], [o("petugas", "staf"), true], [o("lain", "staf"), false],
    [o("adc1", "ajudan_walikota"), true], [o("adc2", "ajudan_walikota"), false], [o("sp", "sespri_walikota"), false],
    [o("wk", "walikota"), true], [o("wwk", "wakilwalikota"), false], [o("sa", "superadmin"), true], [null, false],
  ])("%j → %s", (u: any, boleh) => { expect(bolehLihatAgenda(u, ev)).toBe(boleh); });
  it("Wakil Wali Kota ikut bila acara didisposisikan kepadanya; agenda biasa terbuka", () => {
    expect(bolehLihatAgenda(o("wwk", "wakilwalikota"), { ...ev, delegasiKeWWK: true })).toBe(true);
    expect(bolehLihatAgenda(o("lain", "staf"), { ...ev, terbatas: false })).toBe(true);
  });
  it("samaran hanya memuat waktu dan pimpinan; yang belum tayang tidak tampil", () => {
    expect(JSON.stringify(samarkan(ev))).not.toMatch(/Tertentu|rk1|petugas|adc1/);
    expect(samarkan(ev)).toMatchObject({ id: 7, tertutup: true, namaAcara: NAMA_SAMARAN, tanggal: "2026-12-22", jam: "09:00", alur: "disetujui" });
    expect(samarkan({ ...ev, alur: "menunggu_kabag" }).alur).toBe("tertutup");
  });
});

describe("siapa yang boleh mengatur", () => {
  const biasa = { ...ev, terbatas: undefined, bolehLihat: undefined };
  it("menandai, mengubah daftar, membuka kembali", () => {
    expect(galatAkses(o("rk2", "admin_rk"), biasa, ev)).toBe("");
    expect(galatAkses(o("lain", "staf"), biasa, ev)).not.toBe("");
    expect(galatAkses(o("rk1", "admin_rk"), ev, { ...ev, bolehLihat: [] })).toBe("");
    expect(galatAkses(o("kp", "kasubbag_protokol"), ev, { ...ev, bolehLihat: [] })).not.toBe("");
    expect(galatAkses(o("rk1", "admin_rk"), ev, biasa)).not.toBe("");
    expect(galatAkses(o("kb", "kabag"), ev, biasa)).toBe("");
    expect(galatAkses(o("lain", "staf"), ev, { ...ev, lokasi: "B" })).toBe("");
    expect(galatAkses(o("kb", "kabag"), ev, { ...ev, bolehLihat: "x" })).not.toBe("");
  });
  it("ajudan dan sespri pimpinan terkait terpilih sejak awal; penanda tidak kehilangan akses", () => {
    const users = [o("a1", "ajudan_walikota"), o("a2", "ajudan_wakilwalikota"), o("s1", "sespri_walikota"), o("x", "ajudan_walikota", { disabled: true })];
    expect(daftarBawaan(users, ["walikota"])).toEqual(["a1", "s1"]);
    expect(susunAkses(o("rk2", "admin_rk"), biasa, ["a1"])).toEqual({ terbatas: true, bolehLihat: ["a1", "rk2"] });
    expect(susunAkses(o("kb", "kabag"), biasa, ["a1"]).bolehLihat).toEqual(["a1"]);
  });
  it("tiap perubahan tercatat di riwayat", () => {
    const d = { actor: "kb" }, aksi = (a: any, b: any) => catatanAkses(a, b, d).map((x: any) => x.action);
    expect(aksi(biasa, ev)).toEqual(["akses_terbatas"]);
    expect(aksi(ev, { ...ev, bolehLihat: ["adc2"] })).toEqual(["akses_daftar"]);
    expect(aksi(ev, biasa)).toEqual(["akses_dibuka"]);
    expect(aksi(ev, { ...ev })).toEqual([]);
  });
});

describe("tidak ikut keluar lewat jalur lain", () => {
  const lampau = { ...ev, tanggal: "2026-12-21", statusWK: "hadir" };
  const kini = Date.parse("2026-12-28T04:00:00Z");
  it("kalender, IKU 2, IKU 3, pengingat evaluasi", () => {
    expect(perluAda({ ...ev, terbatas: false }, "2026-12-01")).toBe(true);
    expect(perluAda(ev, "2026-12-01")).toBe(false);
    const jml = (x: any) => [rekapKomunikasi([x], { sekarang: kini }).butir.length, rekapStandar([x], { sekarang: kini }).butir.length];
    expect(jml({ ...lampau, terbatas: false })).toEqual([1, 1]);
    expect(jml(lampau)).toEqual([0, 0]);
    const users = [o("petugas", "staf")], sore = Date.parse("2026-12-22T08:00:00Z");
    expect(daftarPengingatEvaluasi([{ ...ev, terbatas: false }], users, sore)).toHaveLength(1);
    expect(daftarPengingatEvaluasi([ev], users, sore)).toHaveLength(0);
  });
  it("agenda publik dan rekap grup", () => {
    const butuh = createRequire(import.meta.url);
    const { agendaPublik } = butuh("../../api/_agendapublik.js");
    expect(JSON.stringify(agendaPublik([{ ...ev, terbatas: false }], ev.tanggal))).toContain(RAHASIA);
    expect(JSON.stringify(agendaPublik([ev], ev.tanggal))).not.toMatch(/Tertentu|terbatas/);
  });
  it("e-Kinerja memakai sebutan umum dan tanpa tautan bukti", () => {
    const h = JSON.stringify(susunKinerjaHarian({ jadwal: [ev], pegawai: o("petugas", "staf"), bulan: "2026-12", opsi: { arsip: { [ev.undanganFile]: { d: "https://drive/1" } } } } as any));
    expect(h).toContain("kegiatan terbatas pimpinan");
    expect(h).not.toMatch(/Tertentu|drive/);
  });
  it("pesan WA dan notifikasi netral", () => {
    expect(JSON.stringify([untukPesan(ev).namaAcara, untukPesan(ev).lokasi, untukPesan(ev).penyelenggara, untukPesan(ev).catatan])).not.toContain("Tertentu");
    const p = samarkanWA({ event: "x", namaAcara: RAHASIA, lokasi: "Tempat Tertentu", penyelenggara: "Pihak Tertentu", arahan: "Isi Tertentu", jam: "09:00" });
    expect(JSON.stringify(p)).not.toContain("Tertentu");
    expect(p.jam).toBe("09:00");
  });
});

describe("di peladen", () => {
  process.env.VITE_SUPABASE_URL = "https://contoh.supabase.co"; process.env.SUPABASE_SERVICE_KEY = "layanan"; process.env.VITE_SUPABASE_ANON_KEY = "umum";
  const butuh = createRequire(import.meta.url);
  const akun = (u: string, role: string, x = {}) => ({ ...o(u, role), jabatan: "J", noWA: "0800", email: u + "@contoh.id", password: "$sha256$" + createHash("sha256").update("rahasia-" + u).digest("hex"),
    disabled: false, session_version: 0, session_token: null, session_expires: null, otp_code: null, otp_expires: null, can_manage_rooms: false, can_sahkan_naskah: false,
    plh_untuk: null, plh_mulai: null, plh_selesai: null, plh_dasar: null, ...x });
  const biasa = { id: 8, namaAcara: "Acara Umum", tanggal: "2026-12-23", jam: "08:00", alur: "disetujui", untukPimpinan: ["walikota"], personil: [], submittedBy: "rk1" };
  const asli = globalThis.fetch; let basis: any, handler: any, n = 0;
  beforeEach(async () => {
    n++;
    basis = buatBasis({ users: [akun("kb", "kabag"), akun("kp", "kasubbag_protokol"), akun("rk1", "admin_rk"), akun("lain", "staf"), akun("adc1", "ajudan_walikota"), akun("mitra", "mitra_kerja")],
      jadwal: [ev, biasa].map((d) => ({ id: d.id, data: structuredClone(d), updated_at: "2026-12-20T00:00:00+00:00" })), pengaturan_aplikasi: [], pending_regs: [], audit_log: [], rooms: [], room_bookings: [] });
    globalThis.fetch = basis.fetch;
    for (const k of Object.keys(butuh.cache)) if (k.includes("/api/")) delete butuh.cache[k];
    vi.resetModules();
    handler = (await import("../../api/room-booking.mjs")).default;
  });
  afterEach(() => { globalThis.fetch = asli; vi.restoreAllMocks(); });
  const op = (nama: string, x: any = {}) => panggil(handler, { ...x, kueri: { op: nama, ...(x.kueri || {}) }, ip: "10.9." + n + ".1" });
  const masuk = async (u: string) => (await op("akun_masuk", { isi: { username: u, password: "rahasia-" + u } })).d.token;
  const daftar = async (u: string) => { const r = await op("data_jadwal", { token: await masuk(u) }); expect(r.status).toBe(200); return (typeof r.d === "string" ? JSON.parse(r.d) : r.d); };
  const simpan = () => basis.tabel.jadwal.find((b: any) => b.id === 7).data;

  it("yang berhak menerima isi utuh, yang lain samaran, mitra kerja tidak sama sekali", async () => {
    for (const u of ["kb", "kp", "rk1", "adc1"]) expect(JSON.stringify(await daftar(u))).toContain(RAHASIA);
    const s = JSON.stringify(await daftar("lain"));
    expect(s).toContain(NAMA_SAMARAN); expect(s).toContain("Acara Umum"); expect(s).not.toContain("Tertentu");
    const m = JSON.stringify(await daftar("mitra"));
    expect(m).toContain("Acara Umum"); expect(m).not.toMatch(/Tertentu|terbatas/);
  });
  it("yang tidak berhak tidak dapat mengubah, menimpa, atau menghapus", async () => {
    const token = await masuk("lain");
    expect((await op("data_jadwal_ubah", { token, isi: { id: 7, ubah: { terbatas: false } } })).status).toBe(403);
    expect((await op("data_jadwal_simpan", { token, isi: { id: 7, data: { ...ev, terbatas: false } } })).status).toBe(403);
    expect((await op("data_jadwal_hapus", { token, isi: { id: 7 } })).status).toBe(403);
    expect(simpan()).toMatchObject({ terbatas: true, namaAcara: RAHASIA });
  });
  it("pembuat mengatur daftar tetapi tidak membuka; Kabag dapat membuka", async () => {
    const rk = await masuk("rk1");
    expect((await op("data_jadwal_ubah", { token: rk, isi: { id: 7, ubah: { bolehLihat: ["lain"] } } })).status).toBe(200);
    expect(JSON.stringify(await daftar("lain"))).toContain(RAHASIA);
    expect((await op("data_jadwal_ubah", { token: rk, isi: { id: 7, ubah: { terbatas: false } } })).status).toBe(403);
    expect((await op("data_jadwal_ubah", { token: await masuk("kp"), isi: { id: 7, ubah: { bolehLihat: [] } } })).status).toBe(403);
    expect((await op("data_jadwal_ubah", { token: await masuk("kb"), isi: { id: 7, ubah: { terbatas: false } } })).status).toBe(200);
    expect(simpan().terbatas).toBe(false);
  });
  it("Kasubbag Protokol tetap dapat memproses agendanya", async () => {
    expect((await op("data_jadwal_ubah", { token: await masuk("kp"), isi: { id: 7, ubah: { personil: ["petugas", "lain"] } } })).status).toBe(200);
    expect(JSON.stringify(await daftar("lain"))).toContain(RAHASIA);
  });
  it("berkasnya bernama acak", async () => {
    const r = await op("data_unggah", { token: await masuk("rk1"), isi: { bucket: "undangan", folder: "7", nama: "Surat Tertentu.pdf", jenis: "application/pdf", ukuran: 10, terbatas: true } });
    expect(r.status).toBe(200);
    expect(r.d.public_url).toMatch(/\/7\/[0-9a-f]{32}\.pdf$/);
  });
});
