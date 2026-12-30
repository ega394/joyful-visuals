/**
 * src/lib/ubahAgenda.js — menyimpan hanya bagian agenda yang diubah.
 *
 * Dulu setiap simpanan menulis ulang seluruh isi agenda dari layar pengirim.
 * Bila layar itu belum memuat jawaban terbaru, jawaban pimpinan beserta
 * riwayatnya ikut tertimpa tanpa jejak. Kini peramban mengirim perubahannya
 * saja (`susunUbahan`), dan peladen menerapkannya pada isi terbaru di basis
 * data (`terapkanUbahan`, dipakai api/_data.mjs). Modul murni tanpa DOM.
 */
import { perubahanKehadiran, entriJejakKehadiran, gabungkanJejak } from "./jejakKehadiran.js";

// Objek yang tiap kuncinya milik orang berbeda: digabung per kunci.
const BERLAPIS = ["evaluasi", "supervisi"];
const TERLARANG = ["id", "timeline", "__proto__", "constructor", "prototype"];
const AKSI_KEHADIRAN = /^(wk|wwk)_(hadir|tidak_hadir|diwakilkan|update|ganti_wakil|batal)$/;

const objek = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const sama = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);

/** Bagian `isian` yang nilainya memang berbeda dari `ev`. */
export const yangBerbeda = (ev, isian) =>
  Object.fromEntries(Object.entries(isian || {}).filter(([k, v]) => !sama((ev || {})[k], v)));

/**
 * Perubahan untuk dikirim: { ubah, hapus, lapis }. Semua kunci `patch` dikirim,
 * juga yang di layar ini tampak sama: "kosongkan kehadiran" harus tetap berlaku
 * walau layar pengirim belum tahu bahwa kehadirannya sudah dijawab.
 */
export function susunUbahan(lama, patch) {
  const ubah = {}, hapus = [], lapis = {};
  for (const [k, v] of Object.entries(patch || {})) {
    if (TERLARANG.includes(k)) continue;
    const dulu = (lama || {})[k];
    if (v === undefined) { if (dulu !== undefined) hapus.push(k); }
    else if (BERLAPIS.includes(k) && objek(v) && objek(dulu)) {
      lapis[k] = { ubah: yangBerbeda(dulu, v), hapus: Object.keys(dulu).filter((x) => !(x in v)) };
    } else ubah[k] = v;
  }
  return { ubah, hapus, lapis };
}

/** Perubahan antara dua keadaan utuh, beserta catatan riwayat yang ditambahkan. */
export function susunSelisih(lama, baru) {
  const patch = yangBerbeda(lama, baru);
  for (const k of Object.keys(lama || {})) if (!(k in baru)) patch[k] = undefined;
  return { ...susunUbahan(lama, patch), catatan: (baru.timeline || []).slice((lama.timeline || []).length) };
}

/** Periksa bentuk permintaan; mengembalikan false bila tidak sah. */
export function ubahanSah({ ubah, hapus, lapis, catatan }) {
  const kunci = (k) => typeof k === "string" && k.length <= 60 && !TERLARANG.includes(k);
  return objek(ubah) && Object.keys(ubah).every(kunci)
    && Array.isArray(hapus) && hapus.every(kunci)
    && objek(lapis) && Object.entries(lapis).every(([k, v]) => BERLAPIS.includes(k) && objek(v) && objek(v.ubah) && Array.isArray(v.hapus)
      && [...Object.keys(v.ubah), ...v.hapus].every((x) => typeof x === "string" && !["__proto__", "constructor", "prototype"].includes(x)))
    && Array.isArray(catatan) && catatan.length <= 30 && catatan.every((c) => objek(c) && typeof c.action === "string");
}

/**
 * Terapkan perubahan pada isi terbaru `kini`. Catatan kehadiran disusun ulang
 * dari keadaan sebenarnya, supaya jawaban yang baru masuk dan ikut dikosongkan
 * tetap tercatat. `pelaku` = { actor, actor_role, at } bila pengirim tidak
 * menyertakan catatan apa pun.
 */
export function terapkanUbahan(kini, { ubah, hapus, lapis, catatan }, pelaku) {
  const baru = { ...kini, ...ubah };
  for (const k of hapus) delete baru[k];
  for (const [k, v] of Object.entries(lapis)) {
    const isi = { ...(objek(kini[k]) ? kini[k] : {}), ...v.ubah };
    for (const x of v.hapus) delete isi[x];
    baru[k] = isi;
  }
  const riwayat = Array.isArray(kini.timeline) ? kini.timeline : [];
  const c0 = catatan[0];
  const dasar = c0
    ? { actor: c0.actor, actor_role: c0.actor_role, at: c0.at, ...(c0.atas_nama ? { atas_nama: c0.atas_nama, plh_dasar: c0.plh_dasar || null } : {}) }
    : pelaku;
  // Jadwal yang dipulihkan dari arsip memang mulai tanpa konfirmasi: bukan pembatalan.
  const hadir = catatan.some((c) => c.action === "dipulihkan") ? [] : entriJejakKehadiran(perubahanKehadiran(kini, baru), dasar);
  const tempat = catatan.findIndex((c) => AKSI_KEHADIRAN.test(c.action));
  const lain = catatan.filter((c) => !AKSI_KEHADIRAN.test(c.action));
  const sisip = tempat >= 0 ? tempat : lain.findIndex((c) => /^usulan_edit_/.test(c.action));
  const semua = sisip >= 0 ? [...lain.slice(0, sisip), ...hadir, ...lain.slice(sisip)] : [...lain, ...hadir];
  const belumAda = semua.filter((c) => !riwayat.some((t) => t && t.at === c.at && t.action === c.action && t.actor === c.actor));
  if (belumAda.length) baru.timeline = gabungkanJejak(riwayat, belumAda);
  return baru;
}

/** Bagian keadaan lama yang diperlukan pengirim untuk menyusun kabar. */
export const keadaanLama = (kini) => Object.fromEntries(
  ["statusWK", "statusWWK", "perwakilanWK", "perwakilanWWK", "delegasiKeWWK", "tanggal", "jam", "zona", "catatanPimpinan"].map((k) => [k, kini[k] === undefined ? null : kini[k]]));

// ── Antrean per agenda ───────────────────────────────────────
// Dua simpanan untuk agenda yang sama dikirim berurutan, supaya yang ditekan
// belakangan tidak mendahului.
const antrean = new Map();
export function berurutan(id, kerja) {
  const k = String(id);
  const janji = (antrean.get(k) || Promise.resolve()).then(kerja, kerja);
  antrean.set(k, janji);
  const selesai = () => { if (antrean.get(k) === janji) antrean.delete(k); };
  janji.then(selesai, selesai);
  return janji;
}
export const masihAntre = (id) => antrean.has(String(id));
