import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
// @ts-expect-error berkas uji JavaScript
import { buatBasis, panggil } from "./bantu/basisTiruan.mjs";
import { susunUbahan, susunSelisih, terapkanUbahan, ubahanSah, yangBerbeda, berurutan, masihAntre } from "../lib/ubahAgenda.js";
import { bedaWaktu, perubahanKehadiran, entriJejakKehadiran, sebabKosong, labelDikosongkan, isiKabarKehadiran } from "../lib/jejakKehadiran.js";
import { batalkan, pulihkan } from "../lib/jadwalBatal.js";

const AT = "2026-12-30T02:49:00.000Z";
const oleh = (action: string, x = {}) => ({ actor: "kabag", actor_role: "kabag", at: AT, action, ...x });
const dasar = { id: 1, namaAcara: "Rapat", tanggal: "2026-12-31", jam: "14:00", zona: "WIB", lokasi: "Hotel A", alur: "disetujui",
  statusWK: null as string | null, statusWWK: null, perwakilanWK: "", perwakilanWWK: "", delegasiKeWWK: false, timeline: [oleh("publish", { at: "2026-12-29T01:00:00.000Z" })] };
const hadir = { ...dasar, statusWK: "hadir", timeline: [...dasar.timeline, { actor: "walikota", actor_role: "walikota", at: "2026-12-30T02:00:00.000Z", action: "wk_hadir", to: "hadir" }] };
const aksi = (e: any) => e.timeline.map((t: any) => t.action);
const kosongkan = { statusWK: null, statusWWK: null, perwakilanWK: "", perwakilanWWK: "", delegasiKeWWK: false };
const pelaku = { actor: "x", actor_role: "staf", at: AT };

describe("bagian waktu yang berubah", () => {
  it("lokasi saja bukan perubahan waktu; usulan tanpa zona tidak mengubah zona", () => {
    expect(bedaWaktu(dasar, { ...dasar, lokasi: "Hotel B" })).toBe("");
    expect(bedaWaktu(dasar, { tanggal: "2026-12-31", jam: "14:00", lokasi: "Hotel B" })).toBe("");
    expect(bedaWaktu({ ...dasar, zona: undefined }, { ...dasar, zona: "WITA" })).toBe("");
  });
  it("menyebut bagian yang berubah", () => {
    expect(bedaWaktu(dasar, { ...dasar, jam: "15:00" })).toBe("jam");
    expect(bedaWaktu(dasar, { ...dasar, jam: "15:00", tanggal: "2027-01-01" })).toBe("tanggal dan jam");
    expect(bedaWaktu(dasar, { ...dasar, zona: "WITA" })).toBe("zona waktu");
  });
  it("riwayat dan kabar menyebut sebabnya, bukan pembatalan", () => {
    const [d] = perubahanKehadiran(hadir, { ...hadir, ...kosongkan, jam: "15:00" });
    expect(d).toMatchObject({ pim: "wk", jenis: "batal", sebab: "jam" });
    expect(isiKabarKehadiran(dasar, d)).toEqual({ judul: "🕒 Kehadiran Wali Kota perlu ditegaskan ulang",
      isi: "Kehadiran Wali Kota dikosongkan karena jam acara berubah (sebelumnya: Hadir)" });
    const e = entriJejakKehadiran([d], { actor: "kabag", at: AT });
    expect(sebabKosong(e, 0)).toBe("jam");
    expect(labelDikosongkan("wk", "jam")).toBe("Kehadiran Wali Kota dikosongkan karena jam acara berubah");
  });
  it("pembatalan oleh orang tetap pembatalan; riwayat lama dikenali dari persetujuan pada saat yang sama", () => {
    const [d] = perubahanKehadiran(hadir, { ...hadir, ...kosongkan });
    expect(d.sebab).toBeUndefined();
    expect(sebabKosong([oleh("wk_batal")], 0)).toBe("");
    expect(sebabKosong([oleh("wk_batal"), oleh("usulan_edit_disetujui")], 0)).toBe("waktu");
    expect(sebabKosong([oleh("wk_batal"), oleh("usulan_edit_disetujui", { at: "2026-12-30T03:00:00.000Z" })], 0)).toBe("");
  });
});

describe("susun dan terapkan ubahan", () => {
  it("jawaban yang belum dimuat layar pengirim tidak tertimpa", () => {
    const u = { ...susunUbahan(dasar, { lokasi: "Hotel B", alurEdit: null }), catatan: [oleh("usulan_edit_disetujui")] };
    const h = terapkanUbahan(hadir, u, pelaku);
    expect(h).toMatchObject({ statusWK: "hadir", lokasi: "Hotel B" });
    expect(aksi(h)).toEqual(["publish", "wk_hadir", "usulan_edit_disetujui"]);
  });
  it("jam berubah: jawaban yang belum tampak di layar pengirim tetap dikosongkan DAN tercatat", () => {
    const u = { ...susunUbahan(dasar, { jam: "15:00", ...kosongkan }), catatan: [oleh("usulan_edit_disetujui")] };
    const h: any = terapkanUbahan(hadir, u, pelaku);
    expect(h.statusWK).toBeNull();
    expect(aksi(h)).toEqual(["publish", "wk_hadir", "wk_batal", "usulan_edit_disetujui"]);
    expect(h.timeline[2]).toMatchObject({ actor: "kabag", from: "hadir", sebab: "jam" });
  });
  it("catatan kehadiran tidak ganda, dan permintaan yang terulang tidak menambah riwayat", () => {
    const u = { ...susunUbahan(dasar, { statusWK: "hadir" }), catatan: [oleh("wk_hadir", { to: "hadir" })] };
    const satu = terapkanUbahan(dasar, u, pelaku);
    expect(aksi(satu)).toEqual(["publish", "wk_hadir"]);
    expect(aksi(terapkanUbahan(satu, u, pelaku))).toEqual(["publish", "wk_hadir"]);
  });
  it("evaluasi dua petugas digabung per nama", () => {
    const a = { ...dasar, evaluasi: { ani: { skor: 1 } } };
    const u = { ...susunUbahan(a, { evaluasi: { ani: { skor: 1 }, budi: { skor: 2 } } }), catatan: [] };
    expect(terapkanUbahan({ ...a, evaluasi: { ani: { skor: 1 }, citra: { skor: 3 } } }, u, pelaku).evaluasi)
      .toEqual({ ani: { skor: 1 }, citra: { skor: 3 }, budi: { skor: 2 } });
  });
  it("pembatalan dan pemulihan memakai selisih dua keadaan", () => {
    const jejak = { at: AT, actor: "kabag", actor_role: "kabag" };
    const b: any = batalkan(hadir, jejak);
    const s = susunSelisih(hadir, b);
    expect(s.ubah).not.toHaveProperty("statusWK");
    const batal: any = terapkanUbahan(hadir, s, pelaku);
    expect(batal.alur).toBe("dibatalkan");
    expect(aksi(batal)).toEqual(["publish", "wk_hadir", "dibatalkan"]);
    const pulih: any = terapkanUbahan(batal, susunSelisih(batal, pulihkan(batal, { ...jejak, at: "2026-12-30T03:00:00.000Z" })), pelaku);
    expect(pulih).toMatchObject({ alur: "menunggu_kabag", statusWK: null });
    expect(pulih).not.toHaveProperty("dibatalkan");
    expect(aksi(pulih)).toEqual(["publish", "wk_hadir", "dibatalkan", "dipulihkan"]);
  });
  it("hanya isian yang berbeda; id, riwayat, dan kunci berbahaya ditolak", () => {
    expect(yangBerbeda(dasar, { lokasi: "Hotel A", jam: "15:00" })).toEqual({ jam: "15:00" });
    const k = { ubah: {}, hapus: [], lapis: {}, catatan: [] };
    expect(ubahanSah(k)).toBe(true);
    expect(ubahanSah({ ...k, ubah: { id: 2 } })).toBe(false);
    expect(ubahanSah({ ...k, ubah: { timeline: [] } })).toBe(false);
    expect(ubahanSah({ ...k, ubah: JSON.parse('{"__proto__":{}}') })).toBe(false);
    expect(ubahanSah({ ...k, lapis: { personil: { ubah: {}, hapus: [] } } })).toBe(false);
    expect(ubahanSah({ ...k, catatan: ["x"] as never })).toBe(false);
  });
  it("simpanan satu agenda dikirim berurutan, juga sesudah yang pertama gagal", async () => {
    const urut: number[] = [];
    const a = berurutan(7, async () => { await new Promise((r) => setTimeout(r, 15)); urut.push(1); throw new Error("x"); }).catch(() => {});
    const b = berurutan(7, async () => { urut.push(2); });
    expect(masihAntre(7)).toBe(true);
    await Promise.all([a, b]);
    expect(urut).toEqual([1, 2]);
    expect(masihAntre(7)).toBe(false);
  });
});

describe("op data_jadwal_ubah", () => {
  process.env.VITE_SUPABASE_URL = "https://contoh.supabase.co";
  process.env.SUPABASE_SERVICE_KEY = "layanan";
  const butuh = createRequire(import.meta.url);
  const akun = (username: string, role: string) => ({ username, role, nama: username, password: "$sha256$" + createHash("sha256").update("rahasia-" + username).digest("hex"), disabled: false, session_version: 0 });
  let basis: any, handler: any, n = 0;
  const asli = globalThis.fetch;
  beforeEach(async () => {
    n++;
    basis = buatBasis({ users: [akun("kabag", "kabag"), akun("mitra", "mitra_kerja")], pengaturan_aplikasi: [], audit_log: [],
      jadwal: [{ id: 1, data: structuredClone(hadir), updated_at: "2026-12-30T02:00:00+00:00" }] });
    globalThis.fetch = basis.fetch;
    for (const k of Object.keys(butuh.cache)) if (k.includes("/api/")) delete butuh.cache[k];
    vi.resetModules();
    handler = (await import("../../api/room-booking.mjs")).default;
  });
  afterEach(() => { globalThis.fetch = asli; });
  const op = (nama: string, o: any = {}) => panggil(handler, { ...o, kueri: { op: nama }, ip: "10.7." + n + ".1" });
  const masuk = async (u: string) => (await op("akun_masuk", { isi: { username: u, password: "rahasia-" + u } })).d.token;
  const lokasi = { id: 1, ubah: { lokasi: "Hotel B" }, hapus: [], lapis: {}, catatan: [oleh("usulan_edit_disetujui")] };

  it("menggabungkan pada isi terbaru dan mengembalikan hasilnya", async () => {
    const r = await op("data_jadwal_ubah", { token: await masuk("kabag"), isi: lokasi });
    expect(r.status).toBe(200);
    expect(r.d.data).toMatchObject({ statusWK: "hadir", lokasi: "Hotel B" });
    expect(r.d.sebelum.statusWK).toBe("hadir");
    expect(basis.tabel.jadwal[0].data).toEqual(r.d.data);
  });
  it("isi yang berubah di antara baca dan tulis dibaca ulang", async () => {
    const token = await masuk("kabag");
    let sela = false;
    globalThis.fetch = async (a: any, o: any = {}) => {
      if (!sela && o.method === "PATCH" && String(a).includes("/jadwal?")) {
        sela = true;
        const b = basis.tabel.jadwal[0]; b.data = { ...b.data, statusWWK: "hadir" }; b.updated_at = "2026-12-30T02:30:00+00:00";
      }
      return basis.fetch(a, o);
    };
    const r = await op("data_jadwal_ubah", { token, isi: lokasi });
    expect(r.status).toBe(200);
    expect(sela).toBe(true);
    expect(basis.tabel.jadwal[0].data).toMatchObject({ statusWK: "hadir", statusWWK: "hadir", lokasi: "Hotel B" });
  });
  it("menolak tanpa sesi, akun hanya lihat, bentuk salah, dan agenda yang sudah dihapus", async () => {
    const k = await masuk("kabag");
    expect((await op("data_jadwal_ubah", { isi: lokasi })).status).toBe(401);
    expect((await op("data_jadwal_ubah", { token: await masuk("mitra"), isi: lokasi })).status).toBe(403);
    expect((await op("data_jadwal_ubah", { token: k, isi: { ...lokasi, ubah: { id: 5 } } })).status).toBe(400);
    expect((await op("data_jadwal_ubah", { token: k, isi: { ...lokasi, id: 99 } })).status).toBe(404);
    expect(basis.tabel.jadwal).toHaveLength(1);
  });
});
