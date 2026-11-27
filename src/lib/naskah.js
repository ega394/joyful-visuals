/**
 * src/lib/naskah.js — alur pemeriksaan naskah sambutan.
 *
 * Dulu: penyusun mengunggah, lalu Kabag hanya bisa "Sahkan" atau "Batalkan".
 * Naskah yang baru diunggah langsung terlihat oleh semua orang, termasuk
 * pimpinan, sebelum diperiksa.
 *
 * Kini naskah melewati tahapan:
 *
 *   draf ──Ajukan──▶ diajukan ──Sahkan──▶ sah
 *     ▲                 │
 *     └── perbaikan ◀───┘  (Kabag mengembalikan dengan catatan + poin perbaikan)
 *
 * Bidang pada agenda (tersimpan di JSON agenda; tidak perlu migrasi SQL):
 *   sambutanStatus   "draf" | "diajukan" | "perbaikan"   (kosong = naskah lama)
 *   sambutanRiwayat  [{id, aksi, oleh, at, catatan?, poin?, lampiran?}]
 *   sambutanSah      true setelah disahkan Kabag (sudah ada sejak dulu)
 *
 * Naskah yang diunggah SEBELUM alur ini (tanpa sambutanStatus) disebut "lama":
 * tetap terlihat oleh semua seperti biasa dan Kabag tetap dapat mengesahkannya,
 * jadi tidak ada naskah yang tiba-tiba hilang dari pimpinan sebelum acaranya.
 *
 * Modul murni: tanpa peramban, tanpa jaringan.
 */
import { punyaPeran } from "./plh.js";

export const STATUS = { KOSONG: "kosong", DRAF: "draf", DIAJUKAN: "diajukan", PERBAIKAN: "perbaikan", SAH: "sah", LAMA: "lama" };

export const LABEL_STATUS = {
  draf: "Draf",
  diajukan: "Menunggu pemeriksaan",
  perbaikan: "Perlu perbaikan",
  sah: "Disahkan",
  lama: "Belum disahkan",
};

export const BATAS_LAMPIRAN = 1 * 1024 * 1024;
export const MAKS_POIN = 30;
export const MAKS_CATATAN = 1500;
export const MAKS_TEKS_POIN = 300;

/** Status naskah sebuah agenda. */
export function statusNaskah(ev) {
  if (!ev || !ev.sambutanFile) return STATUS.KOSONG;
  if (ev.sambutanSah) return STATUS.SAH;
  const s = ev.sambutanStatus;
  if (s === "draf" || s === "diajukan" || s === "perbaikan") return s;
  return STATUS.LAMA;
}

// Peran yang mengurus naskah: tim komunikasi, kedua pejabat penyelia, superadmin.
const PERAN_TIM = ["timkom", "kasubbag_komdokpim", "kabag", "superadmin"];

/** Anggota tim naskah: peran di atas (termasuk PLH-nya) atau penyusun yang ditunjuk. */
export function timNaskah(user, ev) {
  if (!user) return false;
  if (PERAN_TIM.includes(user.role)) return true;
  if (user.can_sahkan_naskah === true) return true;
  if (punyaPeran(user, "kabag") || punyaPeran(user, "kasubbag_komdokpim")) return true;
  return !!(ev && ev.sambutanPenyusun && ev.sambutanPenyusun === user.username);
}

// Yang selalu dapat mengakses naskah final (beserta PLH jabatan-jabatan ini).
const PERAN_AKSES_FINAL = ["walikota", "wakilwalikota", "ajudan_walikota", "ajudan_wakilwalikota", "kabag", "kasubbag_protokol", "kasubbag_komdokpim", "admin_rk", "superadmin"];

/**
 * Boleh mengakses naskah FINAL (disahkan, atau naskah lama)? Wali Kota, Wakil
 * Wali Kota, para ajudan, Kabag, para Kasubbag (termasuk PLH), Admin RK, dan
 * staf yang bertugas pada acara itu. Penyusun naskah itu dan pengesah yang ditunjuk
 * Kabag juga tetap dapat membukanya.
 */
export function aksesNaskahFinal(user, ev) {
  if (!user) return false;
  if (PERAN_AKSES_FINAL.includes(user.role)) return true;
  if (["kabag", "kasubbag_protokol", "kasubbag_komdokpim"].some((r) => punyaPeran(user, r))) return true;
  if (ev && (ev.personil || []).includes(user.username)) return true;          // staf yang bertugas
  if (ev && ev.sambutanPenyusun && ev.sambutanPenyusun === user.username) return true;
  return user.can_sahkan_naskah === true;
}

/**
 * Boleh melihat berkas naskah?
 *   - final (disahkan / naskah lama): lihat aksesNaskahFinal
 *   - draf, sedang diperiksa, perlu perbaikan: hanya tim naskah
 * Ini pembatasan tampilan, bukan pengamanan berkas: peladen belum menyaring isi
 * agenda per peran.
 */
export function naskahTerlihat(ev, user) {
  const s = statusNaskah(ev);
  if (s === STATUS.KOSONG) return false;
  if (s === STATUS.SAH || s === STATUS.LAMA) return aksesNaskahFinal(user, ev);
  return timNaskah(user, ev);
}

/**
 * Pemeriksa dan pengesah: Kabag (termasuk PLH-nya), superadmin, dan siapa pun
 * yang diberi wewenang oleh Kabag (users.can_sahkan_naskah — mis. Kasubbag
 * Komdokpim saat Kabag berhalangan). Polanya sama dengan peninjau ruangan.
 */
export function bolehPeriksa(user) {
  return !!user && (user.role === "superadmin" || punyaPeran(user, "kabag") || user.can_sahkan_naskah === true);
}

/** Boleh memutus naskah ini? Pemeriksa tidak memeriksa naskah yang ia susun sendiri. */
export function bolehPutuskan(user, ev) {
  return bolehPeriksa(user) && !(ev && ev.sambutanPenyusun && ev.sambutanPenyusun === user.username);
}

/** Yang mengunggah, mengajukan, dan menandai poin perbaikan. */
export function bolehKelola(user, ev) {
  if (!user) return false;
  if (user.role === "timkom" || user.role === "superadmin") return true;
  if (punyaPeran(user, "kasubbag_komdokpim")) return true;
  return !!(ev && ev.sambutanPenyusun && ev.sambutanPenyusun === user.username);
}

/** Unduh & bagikan: siapa pun yang boleh mengakses naskahnya. */
export function bolehUnduhNaskah(user, ev) {
  return naskahTerlihat(ev, user);
}

/** Catatan pemeriksaan yang sedang berlaku (putaran "dikembalikan" terakhir). */
export function catatanAktif(ev) {
  const r = (ev && ev.sambutanRiwayat) || [];
  for (let i = r.length - 1; i >= 0; i--) if (r[i].aksi === "dikembalikan") return r[i];
  return null;
}

export const poinBelumSelesai = (ev) => {
  const c = catatanAktif(ev);
  return c ? (c.poin || []).filter((p) => !p.selesai).length : 0;
};

/** Pesan kesalahan untuk lampiran catatan, atau null bila sah. */
export function periksaLampiran(file) {
  if (!file) return null;
  const nama = String(file.name || "").toLowerCase();
  const sah = /\.(pdf|docx?|png|jpe?g|webp|heic)$/.test(nama) ||
    /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|image\/)/.test(file.type || "");
  if (!sah) return "Lampiran harus berupa PDF, Word, atau gambar.";
  if (file.size > BATAS_LAMPIRAN) return "Lampiran maksimal 1 MB (berkas Anda " + (file.size / 1048576).toFixed(1) + " MB).";
  return null;
}

/** Bersihkan isian poin dari pengguna. */
export function bersihkanPoin(daftar) {
  return (daftar || [])
    .map((p) => String(typeof p === "string" ? p : p && p.teks || "").replace(/\s+/g, " ").trim().slice(0, MAKS_TEKS_POIN))
    .filter(Boolean)
    .slice(0, MAKS_POIN);
}

const idBaru = (at, n = 0) => "r" + at.replace(/\D/g, "").slice(0, 14) + n;
const tambah = (ev, entri) => [...((ev && ev.sambutanRiwayat) || []), entri];

// ── Perubahan data (patch) untuk updAndSync ────────────────────────────

/** Naskah baru/pengganti diunggah dan disimpan oleh pengunggah. */
export function patchNaskahBaru(ev) {
  return {
    // Selama masih dalam perbaikan, tetap perbaikan sampai diajukan ulang.
    sambutanStatus: ev && ev.sambutanStatus === "perbaikan" ? "perbaikan" : "draf",
    // Isi berganti, jadi pengesahan lama tidak berlaku lagi.
    sambutanSah: false, sambutanKabag: null, sambutanSelesaiAt: null,
  };
}

/** Penyusun mengajukan naskah untuk diperiksa. */
export function patchAjukan(ev, user, at) {
  return {
    sambutanStatus: "diajukan",
    sambutanRiwayat: tambah(ev, { id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "diajukan", oleh: user.username, at }),
  };
}

/** Kabag mengembalikan naskah dengan catatan dan poin perbaikan. */
export function patchKembalikan(ev, user, { catatan, poin, lampiran }, at) {
  const daftar = bersihkanPoin(poin);
  const teks = String(catatan || "").trim().slice(0, MAKS_CATATAN);
  const n = (ev.sambutanRiwayat || []).length;
  return {
    sambutanStatus: "perbaikan",
    sambutanSah: false, sambutanKabag: null, sambutanSelesaiAt: null,
    sambutanRiwayat: tambah(ev, {
      id: idBaru(at, n), aksi: "dikembalikan", oleh: user.username, at,
      catatan: teks,
      poin: daftar.map((t, i) => ({ id: "p" + i, teks: t, selesai: false })),
      ...(lampiran ? { lampiran } : {}),
    }),
  };
}

/** Kabag mengesahkan naskah final. */
export function patchSahkan(ev, user, at, catatan) {
  const teks = String(catatan || "").trim().slice(0, MAKS_CATATAN);
  return {
    sambutanStatus: "sah", sambutanSah: true, sambutanKabag: user.username, sambutanSelesaiAt: at,
    sambutanRiwayat: tambah(ev, { id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "disahkan", oleh: user.username, at, ...(teks ? { catatan: teks } : {}) }),
  };
}

/** Pengesahan dibatalkan: naskah kembali menunggu pemeriksaan Kabag. */
export function patchBatalSah(ev, user, at) {
  return {
    sambutanStatus: "diajukan", sambutanSah: false, sambutanKabag: null, sambutanSelesaiAt: null,
    sambutanRiwayat: tambah(ev, { id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "pengesahan_dibatalkan", oleh: user.username, at }),
  };
}

/** Menandai satu poin perbaikan selesai/belum. Mengembalikan riwayat baru. */
export function patchTandaiPoin(ev, idPutaran, idPoin, selesai) {
  return {
    sambutanRiwayat: (ev.sambutanRiwayat || []).map((r) =>
      r.id !== idPutaran ? r : { ...r, poin: (r.poin || []).map((p) => (p.id === idPoin ? { ...p, selesai: !!selesai } : p)) }),
  };
}

/** Ringkasan satu baris untuk notifikasi dan jejak audit. */
export function ringkasCatatan(entri, maks = 220) {
  if (!entri) return "";
  const bagian = [];
  if (entri.catatan) bagian.push(entri.catatan.replace(/\s+/g, " "));
  const poin = entri.poin || [];
  if (poin.length) bagian.push(poin.length + " poin: " + poin.map((p) => p.teks).join("; "));
  const s = bagian.join(" — ");
  return s.length > maks ? s.slice(0, maks - 1).trimEnd() + "…" : s;
}
