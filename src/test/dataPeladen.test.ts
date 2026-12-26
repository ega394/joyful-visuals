import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
// @ts-expect-error berkas uji JavaScript
import { buatBasis, panggil } from "./bantu/basisTiruan.mjs";

process.env.VITE_SUPABASE_URL = "https://contoh.supabase.co";
process.env.SUPABASE_SERVICE_KEY = "layanan";
process.env.VITE_SUPABASE_ANON_KEY = "umum";
const butuh = createRequire(import.meta.url);
const sidik = (s: string) => createHash("sha256").update(s).digest("hex");
const akun = (username: string, role: string, x = {}) => ({
  username, role, nama: "Nama " + username, jabatan: "J", noWA: "0800", email: username + "@contoh.id", password: "$sha256$" + sidik("rahasia-" + username),
  disabled: false, session_version: 0, session_token: null, session_expires: null, otp_code: "h1:x:0", otp_expires: null,
  can_manage_rooms: false, can_sahkan_naskah: false, plh_untuk: null, plh_mulai: null, plh_selesai: null, plh_dasar: null, ...x });
const agenda = (id: number, x = {}) => ({ id, data: { id, namaAcara: "Acara " + id, tanggal: "2026-12-2" + (id % 10), alur: "disetujui", personil: [], ...x }, updated_at: "2026-12-20T00:00:0" + (id % 10) + "+00:00" });

let basis: any, handler: any, n = 0;
const asli = globalThis.fetch;
beforeEach(async () => {
  n++;
  basis = buatBasis({
    users: [akun("kabag", "kabag"), akun("staf1", "staf"), akun("staf2", "staf"), akun("mitra", "mitra_kerja"), akun("sa", "superadmin"),
      akun("ksb", "kasubbag_protokol"), akun("mati", "staf", { disabled: true }),
      akun("wakilkabag", "kasubbag_komdokpim", { plh_untuk: "kabag", plh_mulai: "2020-01-01", plh_selesai: "2099-01-01" })],
    jadwal: [agenda(1), agenda(2, { alur: "menunggu_kasubbag", submittedBy: "staf2" }), agenda(3, { personil: ["staf1"] })],
    pengaturan_aplikasi: [{ kunci: "struktur_organisasi", nilai: { mode: "bagian_umum", rincian: "x" } }],
    pending_regs: [], audit_log: [], room_bookings: [{ id: 1, pic_name: "A" }], rooms: [],
  });
  globalThis.fetch = basis.fetch;
  for (const k of Object.keys(butuh.cache)) if (k.includes("/api/")) delete butuh.cache[k];
  vi.resetModules();
  handler = (await import("../../api/room-booking.mjs")).default;
});
afterEach(() => { globalThis.fetch = asli; vi.restoreAllMocks(); });

const op = (nama: string, o: any = {}) => panggil(handler, { ...o, kueri: { op: nama, ...(o.kueri || {}) }, ip: "10.1." + n + ".1" });
const masuk = async (u: string, x = {}) => (await op("akun_masuk", { isi: { username: u, password: "rahasia-" + u, ...x } })).d.token;

describe("masuk dan sesi", () => {
  it("sandi benar → token, profil, daftar rekan; tanpa kolom rahasia", async () => {
    const r = await op("akun_masuk", { isi: { username: "Staf1", password: "rahasia-staf1" } });
    expect(r.status).toBe(200);
    expect(r.d.pengguna.username).toBe("staf1");
    expect(r.d.daftar).toHaveLength(8);
    expect(JSON.stringify(r.d)).not.toMatch(/\$sha256\$|otp_code|session_token|"password"/);
    const rekan = r.d.daftar.find((x: any) => x.username === "kabag");
    expect(rekan).toMatchObject({ nama: "Nama kabag", role: "kabag", noWA: "0800" });
    expect(rekan.email).toBeUndefined();
  });
  it("sandi salah dan akun tak dikenal dijawab sama; akun nonaktif ditolak", async () => {
    const a = await op("akun_masuk", { isi: { username: "staf1", password: "x" } });
    const b = await op("akun_masuk", { isi: { username: "tiada", password: "x" } });
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(a.d).toEqual(b.d);
    expect((await op("akun_masuk", { isi: { username: "mati", password: "rahasia-mati" } })).status).toBe(403);
  });
  it("percobaan beruntun dibatasi", async () => {
    let r; for (let i = 0; i < 11; i++) r = await op("akun_masuk", { isi: { username: "staf1", password: "x" } });
    expect(r!.status).toBe(429);
  });
  it("satu akun di dua perangkat; paksa keluar mematikan keduanya", async () => {
    const a = await masuk("staf1"), b = await masuk("staf1"), sa = await masuk("sa");
    expect((await op("akun_sesi", { token: a })).status).toBe(200);
    expect((await op("akun_sesi", { token: b })).status).toBe(200);
    expect((await op("akun_paksa_keluar", { isi: { username: "staf1" }, token: sa })).status).toBe(200);
    expect((await op("akun_sesi", { token: a })).status).toBe(401);
    expect((await op("data_jadwal", { token: b })).status).toBe(401);
  });
  it("token diubah, dipalsukan, atau kedaluwarsa ditolak", async () => {
    const t = await masuk("staf1"), [, isi, ttd] = t.split(".");
    const palsu = Buffer.from(JSON.stringify({ u: "kabag", v: 0, t: 0, e: Date.now() + 1e9 })).toString("base64url");
    for (const x of ["p1." + palsu + "." + ttd, "p1." + isi + ".x", "p1." + isi, "p1..", "null", "p1." + palsu + "."])
      expect((await op("akun_sesi", { token: x })).status).toBe(401);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31 * 86400000);
    expect((await op("akun_sesi", { token: t })).status).toBe(401);
  });
  it("kunci publik tidak pernah dipakai menandatangani sesi; nama variabel lama dikenali", () => {
    const { tokenSiap } = butuh("../../api/_token.js");
    const jwt = (role: string) => "eyJhbGciOiJIUzI1NiJ9." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".x";
    const coba = (layanan?: string, lama?: string) => {
      vi.stubEnv("SUPABASE_SERVICE_KEY", layanan ?? ""); vi.stubEnv("SUPABASE_KEY", lama ?? "");
      const r = tokenSiap(); vi.unstubAllEnvs(); return r;
    };
    expect([jwt("anon"), "sb_publishable_x", "umum", "", "eyJrusak"].map((k) => coba(k))).toEqual([false, false, false, false, false]);
    expect([coba(jwt("service_role")), coba("sb_secret_x"), coba("", jwt("service_role"))]).toEqual([true, true, true]);
  });
  it("token yang sama diterima modul sesi bersama (api/*.js)", async () => {
    const t = await masuk("staf1");
    const { wajibSesi } = butuh("../../api/_sesi.js");
    const u = await wajibSesi({ headers: { authorization: "Bearer " + t } }, {});
    expect(u.username).toBe("staf1");
  });
  it("gangguan basis data → 503, bukan 401 yang mengeluarkan pengguna", async () => {
    const t = await masuk("staf1"); basis.gangguan = true;
    expect((await op("akun_sesi", { token: t })).status).toBe(503);
    expect((await op("data_jadwal", { token: t })).status).toBe(503);
  });
  it("sesi lama (kolom users.session_token) ditukar dengan token baru", async () => {
    Object.assign(basis.tabel.users[1], { session_token: "lama", session_expires: "2099-01-01T00:00:00Z" });
    const r = await op("akun_sesi", { token: "lama" });
    expect(r.status).toBe(200); expect(r.d.token).toMatch(/^p1\./);
  });
  it("ganti sandi: sandi lama wajib, perangkat lain keluar, perangkat ini tetap", async () => {
    const a = await masuk("staf1"), b = await masuk("staf1");
    expect((await op("akun_sandi", { metode: "PUT", isi: { lama: "salah", baru: "baru123" }, token: a })).status).toBe(400);
    const r = await op("akun_sandi", { metode: "PUT", isi: { lama: "rahasia-staf1", baru: "baru123" }, token: a });
    expect(r.status).toBe(200);
    expect((await op("akun_sesi", { token: b })).status).toBe(401);
    expect((await op("akun_sesi", { token: r.d.token })).status).toBe(200);
  });
});

describe("bentuk sandi sesudah migrasi", () => {
  it("sebelum migrasi op=auth jalan dan sandi tetap bentuk lama; sesudahnya ditutup dan ditingkatkan", async () => {
    const lama = basis.tabel.users[1].password;
    expect((await op("auth", { isi: { username: "staf1", pass: lama } })).d.token).toMatch(/^p1\./);
    await masuk("staf1"); expect(basis.tabel.users[1].password).toBe(lama);
    basis.tabel.pengaturan_aplikasi.push({ kunci: "akses_peladen", nilai: {} });
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 6 * 60000);
    await masuk("staf1");
    expect(basis.tabel.users[1].password).toMatch(/^\$scrypt\$/);
    expect(await masuk("staf1")).toMatch(/^p1\./);
    expect((await op("auth", { isi: { username: "staf1", pass: basis.tabel.users[1].password } })).status).toBe(401);
  });
});

describe("agenda", () => {
  it("tanpa sesi ditolak; staf mendapat semua beserta jumlahnya", async () => {
    expect((await op("data_jadwal")).status).toBe(401);
    const r = await op("data_jadwal", { token: await masuk("staf1") });
    expect(r.d.map((x: any) => x.id)).toEqual([1, 2, 3]);
    expect(r.headers["content-range"]).toBe("0-2/3");
  });
  it("hanya yang berubah; mitra kerja hanya yang disetujui", async () => {
    const t = await masuk("staf1");
    expect((await op("data_jadwal", { kueri: { sejak: "2026-12-20T00:00:02+00:00" }, token: t })).d.map((x: any) => x.id)).toEqual([3]);
    expect((await op("data_jadwal", { token: await masuk("mitra") })).d.map((x: any) => x.id)).toEqual([1, 3]);
  });
  it("kueri di luar yang dikenal ditolak", async () => {
    const t = await masuk("staf1");
    for (const k of [{ select: "*" }, { select: "id,users(password)" }, { sejak: "x&select=*" }, { mulai: "2026" }])
      expect((await op("data_jadwal", { kueri: k, token: t })).status).toBe(400);
  });
  it("menyimpan: staf boleh, mitra tidak; menghapus: pengusul atau pengelola, dan tercatat", async () => {
    const s = await masuk("staf1"), m = await masuk("mitra");
    expect((await op("data_jadwal_simpan", { isi: { id: 9, data: { id: 9 } }, token: s })).status).toBe(200);
    expect(basis.tabel.jadwal).toHaveLength(4);
    expect((await op("data_jadwal_simpan", { isi: { id: 9, data: {} }, token: m })).status).toBe(403);
    expect((await op("data_jadwal_hapus", { isi: { id: 2 }, token: s })).status).toBe(403);
    expect((await op("data_jadwal_hapus", { isi: { id: 2 }, token: await masuk("staf2") })).status).toBe(200);
    expect(basis.tabel.audit_log.some((a: any) => a.action === "jadwal.hapus" && a.actor === "staf2")).toBe(true);
  });
  it("jawaban besar dipotong utuh per baris", async () => {
    const { muatkan } = await import("../../api/_data.mjs");
    const isi = JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ id: i, t: "é".repeat(50) })));
    const d = JSON.parse(muatkan(isi, 400));
    expect(d.length).toBeGreaterThan(0); expect(d.length).toBeLessThan(10); expect(d[0].id).toBe(0);
    expect(JSON.parse(muatkan(isi, 10))).toHaveLength(1);
  });
});

describe("pengelolaan akun", () => {
  it("staf tidak boleh; Kabag boleh kecuali superadmin; PLH Kabag tidak dapat mengubah akun Kabag", async () => {
    const isi = { username: "staf2", role: "timkom" };
    expect((await op("akun_simpan", { isi, token: await masuk("staf1") })).status).toBe(403);
    const k = await masuk("kabag"), p = await masuk("wakilkabag");
    expect((await op("akun_simpan", { isi, token: k })).status).toBe(200);
    expect(basis.tabel.users[2].role).toBe("timkom");
    expect((await op("akun_simpan", { isi: { username: "staf2", role: "superadmin" }, token: k })).status).toBe(403);
    expect((await op("akun_simpan", { isi: { username: "sa", sandi: "ambil123" }, token: k })).status).toBe(403);
    expect((await op("akun_hapus", { isi: { username: "sa" }, token: k })).status).toBe(403);
    expect((await op("akun_simpan", { isi: { username: "staf2", nama: "Baru" }, token: p })).status).toBe(200);
    expect((await op("akun_simpan", { isi: { username: "kabag", sandi: "ambil123" }, token: p })).status).toBe(403);
  });
  it("profil sendiri: peran dan status tidak ikut berubah walau dikirim", async () => {
    const r = await op("akun_profil", { metode: "PUT", isi: { nama: "Baru", role: "kabag", can_manage_rooms: true }, token: await masuk("staf1") });
    expect(r.d.pengguna).toMatchObject({ nama: "Baru", role: "staf", can_manage_rooms: false });
  });
  it("mendaftar → menunggu → disetujui → bisa masuk", async () => {
    const d = { username: "calon", nama: "Calon", jabatan: "Staf", password: "rahasia-calon", role: "superadmin" };
    expect((await op("akun_daftar", { isi: d })).status).toBe(200);
    expect((await op("akun_daftar", { isi: d })).status).toBe(409);
    expect((await op("akun_masuk", { isi: d })).status).toBe(401);
    const k = await masuk("kabag"), antre = (await op("akun_pendaftaran", { token: k })).d.daftar;
    expect(antre).toHaveLength(1); expect(antre[0].password).toBeUndefined();
    expect((await op("akun_pendaftaran", { token: await masuk("staf1") })).status).toBe(403);
    expect((await op("akun_setujui", { isi: { id: antre[0].id, role: "timkom" }, token: k })).status).toBe(200);
    expect(basis.tabel.pending_regs).toHaveLength(0);
    expect(await masuk("calon")).toMatch(/^p1\./);
  });
  it("pendaftaran versi lama (sidik tanpa penanda) tetap dapat disetujui", async () => {
    basis.tabel.pending_regs.push({ id: 7, data: { id: 7, username: "lama", nama: "Lama", jabatan: "", password: sidik("rahasia-lama") } });
    await op("akun_setujui", { isi: { id: 7 }, token: await masuk("kabag") });
    expect(await masuk("lama")).toMatch(/^p1\./);
  });
  it("impor memberi sandi awal berbeda dan wajib diganti", async () => {
    const r = await op("akun_impor", { isi: { baris: [{ username: "111", nama: "A", role: "timkom" }, { username: "222", nama: "B", role: "superadmin" }, { username: "staf1", nama: "C" }] }, token: await masuk("kabag") });
    expect(r.d.dibuat).toHaveLength(2); expect(r.d.dilewati).toEqual(["staf1"]);
    expect(r.d.dibuat[0].sandi).not.toBe(r.d.dibuat[1].sandi);
    expect(basis.tabel.users.find((u: any) => u.username === "111")).toMatchObject({ role: "timkom", must_change_pw: true });
    expect(basis.tabel.users.find((u: any) => u.username === "222").role).toBe("staf");
    expect((await op("akun_masuk", { isi: { username: "111", password: r.d.dibuat[0].sandi } })).status).toBe(200);
  });
  it("username yang tercatat di agenda tidak dapat diganti, supaya data kinerja tidak terputus", async () => {
    const isi = (u: string) => ({ username: u + "x", password: "rahasia-" + u });
    expect((await op("akun_username", { metode: "PUT", isi: isi("staf1"), token: await masuk("staf1") })).status).toBe(409);
    expect((await op("akun_username", { metode: "PUT", isi: isi("staf2"), token: await masuk("staf2") })).status).toBe(409);
    expect((await op("akun_username", { metode: "PUT", isi: isi("ksb"), token: await masuk("ksb") })).status).toBe(200);
    expect(basis.tabel.users.some((u: any) => u.username === "ksbx")).toBe(true);
  });
});

describe("konsol superadmin dan berkas", () => {
  it("tabel hanya untuk superadmin, tanpa rahasia; otorisasi dua orang diperiksa peladen", async () => {
    expect((await op("sa_tabel", { kueri: { t: "users" }, token: await masuk("kabag") })).status).toBe(403);
    expect((await op("akun_masuk", { isi: { username: "kabag", password: "rahasia-kabag", konsol: true } })).status).toBe(403);
    const t = await masuk("sa", { konsol: true });
    const r = await op("sa_tabel", { kueri: { t: "users" }, token: t });
    expect(r.d.total).toBe(8); expect(JSON.stringify(r.d)).not.toMatch(/\$sha256\$|otp_code/);
    expect((await op("sa_tabel", { kueri: { t: "room_bookings" }, token: t })).d.baris).toHaveLength(1);
    expect((await op("sa_tabel", { kueri: { t: "survei_pimpinan" }, token: t })).status).toBe(400);
    const ya = { kabag: { username: "kabag", password: "rahasia-kabag" }, kasubbag: { username: "ksb", password: "rahasia-ksb" } };
    expect((await op("sa_otorisasi", { isi: ya, token: t })).status).toBe(200);
    expect((await op("sa_otorisasi", { isi: { ...ya, kasubbag: { username: "staf1", password: "rahasia-staf1" } }, token: t })).status).toBe(400);
  });
  it("unggah: tautan satu jalur; tempat, jenis, dan jalur aneh ditolak", async () => {
    const t = await masuk("staf1"), isi = { bucket: "undangan", folder: "12/../pdf", nama: "surat a.pdf", jenis: "application/pdf", ukuran: 100 };
    const r = await op("data_unggah", { isi, token: t });
    expect(r.d.public_url).toMatch(/\/object\/public\/undangan\/12\/pdf\/\d+_surat_a\.pdf$/);
    expect((await op("data_unggah", { isi })).status).toBe(401);
    expect((await op("data_unggah", { isi: { ...isi, bucket: "aset-privat" }, token: t })).status).toBe(400);
    expect((await op("data_unggah", { isi: { ...isi, jenis: "text/html" }, token: t })).status).toBe(400);
    for (const jalur of ["../users", "a/%2e%2e/b", "", "a//b"])
      expect((await op("data_berkas_hapus", { isi: { bucket: "undangan", jalur }, token: t })).status).toBe(400);
  });
  it("berkas yang masih dirujuk agenda mana pun tidak dihapus", async () => {
    const t = await masuk("staf1"), alamat = (b: string, j: string) => "https://contoh.supabase.co/storage/v1/object/public/" + b + "/" + j;
    const hapus = async (bucket: string, jalur: string) => {
      const r = await op("data_berkas_hapus", { isi: { bucket, jalur }, token: t });
      return [r.status, !!r.d.masih_dipakai, basis.berkas.get("/storage/v1/object/" + bucket + "/" + jalur) === "DELETE"];
    };
    basis.tabel.jadwal.push(
      { id: 901, data: { undanganFile: alamat("undangan", "901/1_a(1).pdf") } },
      { id: 902, data: { undanganFile: null, usulanEdit: { undanganFile: alamat("undangan", "902/2_b.pdf") } } },
      { id: 903, data: { sambutanFile: alamat("sambutan", "903/pdf/3.pdf"), sambutanDocx: alamat("sambutan", "903/docx/3.docx") } });
    for (const [b, j] of [["undangan", "901/1_a(1).pdf"], ["undangan", "902/2_b.pdf"], ["sambutan", "903/pdf/3.pdf"], ["sambutan", "903/docx/3.docx"]])
      expect(await hapus(b, j)).toEqual([200, true, false]);
    expect(await hapus("undangan", "901/1_lama.pdf")).toEqual([200, false, true]);
    basis.tabel.jadwal = basis.tabel.jadwal.filter((x: any) => x.id !== 901);
    expect(await hapus("undangan", "901/1_a(1).pdf")).toEqual([200, false, true]);
  });
  it("mode struktur terbuka untuk halaman publik, tanpa rinciannya", async () => {
    expect((await op("data_mode")).d).toEqual({ mode: "bagian_umum" });
    expect((await op("data_setelan")).status).toBe(401);
  });
  it("operasi yang tidak dikenal ditolak", async () => {
    for (const x of ["data_x", "akun_constructor", "sa___proto__"]) expect((await op(x)).status).toBe(400);
  });
});
