/**
 * src/lib/dataPeladen.js — permintaan data aplikasi ke peladen.
 *
 * Akun, agenda, dan berkas tidak lagi diambil langsung dari basis data; semua
 * lewat /api/room-booking?op=akun_* | data_* | sa_* (lihat api/_data.mjs) dengan
 * token sesi. Galat dilempar sebagai Error berisi kalimat dari peladen dan `status`.
 */
import { sesiFetch, adminFetch, getAdminToken, clearAdminToken, simpanTokenSesi } from "../roomAuth.js";

const ALAMAT = "/api/room-booking?op=";
export const PESAN_SAMBUNGAN = "Tidak dapat menghubungi peladen. Periksa sambungan internet, lalu coba lagi.";
export const batasWaktu = (ms) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);

/**
 * @param op    nama operasi
 * @param opsi  isi (badan JSON → POST), metode, params (kueri), kirim (pengganti sesiFetch)
 */
export async function mintaPeladen(op, { isi, metode, params, kirim = sesiFetch, tunggu = 20000 } = {}) {
  const kueri = params ? "&" + new URLSearchParams(params) : "";
  let r;
  try {
    r = await kirim(ALAMAT + op + kueri, {
      method: metode || (isi ? "POST" : "GET"),
      ...(isi ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(isi) } : {}),
      signal: batasWaktu(tunggu),
    });
  } catch (e) {
    if (e && e.status) throw e;
    throw Object.assign(new Error(PESAN_SAMBUNGAN), { status: 0 });
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "Permintaan gagal (HTTP " + r.status + ")."), { status: r.status });
  return d;
}
/** Permintaan tanpa sesi (masuk, mendaftar). */
export const mintaPublik = (op, opsi = {}) => mintaPeladen(op, { ...opsi, kirim: (u, o) => fetch(u, o) });
/** Permintaan atas nama `user` tertentu (konsol superadmin, pemulihan sesi). */
export const mintaSebagai = (user, op, opsi = {}) => mintaPeladen(op, { ...opsi, kirim: (u, o) => adminFetch(user, u, o) });

/**
 * Pulihkan sesi tersimpan: { pengguna, daftar }. `user` cukup { username };
 * perangkat yang masih memegang simpanan versi lama menyertakan `password`-nya
 * sehingga ditukar sekali dengan sesi baru tanpa masuk ulang.
 */
export async function pulihkanSesi(user) {
  const ambil = async () => {
    const d = await mintaSebagai(user, "akun_sesi", { tunggu: 15000 });
    if (d.token) simpanTokenSesi(user.username, d.token, d.ttl_ms);
    return d;
  };
  try { return await ambil(); }
  catch (e) {
    if (e.status !== 401) throw e;
    clearAdminToken(user.username);
    if (!user.password) throw e;
    await getAdminToken(user);
    return ambil();
  }
}

/** Seluruh halaman agenda untuk kueri `src/lib/simpananJadwal.js`: {ok,rows} atau {ok:false,res}. */
export async function ambilJadwal(kueri, kirim = sesiFetch) {
  const k = new URLSearchParams(kueri);
  const p = { select: k.get("select") || "id,data" };
  const sejak = k.get("updated_at"), mulai = k.get("data->>tanggal");
  if (sejak) p.sejak = sejak.replace(/^gt\./, "");
  if (mulai) p.mulai = mulai.replace(/^gte\./, "");
  const out = [];
  for (let dari = 0; ;) {
    const r = await kirim(ALAMAT + "data_jadwal&" + new URLSearchParams({ ...p, offset: String(dari) }), { signal: batasWaktu(25000) });
    if (r.status === 416) break; // baris berkurang di antara dua halaman
    if (!r.ok) return { ok: false, res: r };
    const rows = await r.json();
    out.push(...rows);
    if (rows.length === 0) break;
    // Peladen boleh memotong halaman (batas ukuran jawaban), jadi maju sebanyak yang diterima.
    dari += rows.length;
    const total = parseInt((r.headers.get("content-range") || "").split("/")[1], 10);
    if (Number.isFinite(total) && dari >= total) break;
    if (dari > 100000) { console.warn("ambilJadwal: berhenti pada 100.000 baris"); break; }
  }
  return { ok: true, rows: out };
}

export const simpanJadwal = (id, data) => mintaPeladen("data_jadwal_simpan", { isi: { id, data } });
/** Kirim hanya bagian yang diubah (lib/ubahAgenda.js); jawabannya { data, sebelum }. */
export const ubahJadwal = (id, isi) => mintaPeladen("data_jadwal_ubah", { isi: { id, ...isi } });
export const hapusJadwal = (id) => mintaPeladen("data_jadwal_hapus", { isi: { id } });
export const ambilPengguna = async (user) => (await (user ? mintaSebagai(user, "data_pengguna") : mintaPeladen("data_pengguna"))).daftar || [];

/** Unggah berkas: peladen memberi tautan untuk satu jalur, berkasnya dikirim langsung ke penyimpanan. */
export async function unggahBerkas(bucket, folder, file, nama, terbatas = false) {
  const d = await mintaPeladen("data_unggah", { isi: { bucket, folder: String(folder), nama, jenis: file.type || "application/octet-stream", ukuran: file.size, ...(terbatas ? { terbatas: true } : {}) } });
  await kirimKeTautan(d.upload_url, file, terbatas ? "berkas" : nama);
  return d.public_url;
}
/** Kirim berkas ke tautan unggah sekali pakai dari peladen. */
export async function kirimKeTautan(tautan, file, nama) {
  const fd = new FormData();
  fd.append("cacheControl", "3600");
  fd.append("", file, nama);
  let r;
  try { r = await fetch(tautan, { method: "PUT", headers: { "x-upsert": "false" }, body: fd }); }
  catch { throw new Error("Berkas belum terkirim. Periksa sambungan internet, lalu coba lagi."); }
  if (!r.ok) throw new Error("Unggah berkas gagal (HTTP " + r.status + ")");
}
export async function hapusBerkas(bucket, url) {
  const m = String(url || "").match(/\/object\/public\/[^/]+\/([^?#]+)/);
  if (m) await mintaPeladen("data_berkas_hapus", { isi: { bucket, jalur: m[1] } });
}
