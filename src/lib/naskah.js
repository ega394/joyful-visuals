/**
 * src/lib/naskah.js — alur pemeriksaan naskah sambutan.
 *
 * Dulu: penyusun mengunggah, lalu Kabag hanya bisa "Sahkan" atau "Batalkan".
 * Naskah yang baru diunggah langsung terlihat oleh semua orang, termasuk
 * pimpinan, sebelum diperiksa.
 *
 * Kini naskah melewati dua tingkat pemeriksaan, dengan SATU pemegang
 * kewenangan di setiap tahap (keputusan Kabag, Desember 2026):
 *
 *   penugasan   Kasubbag Komdokpim menunjuk penyusun
 *   draf        penyusun mengunggah/mengganti/menghapus draf  ──Ajukan──▶
 *   telaah      Kasubbag Komdokpim menelaah: Teruskan ke Kabag / Kembalikan
 *   diajukan    Kabag (atau PLH / pengesah pengganti dari Kasubbag) memeriksa:
 *               Sahkan / Kembalikan. Kabag boleh mengambil alih tahap telaah.
 *   sah         terkunci; hanya pemeriksa yang dapat "Buka kembali" dengan
 *               alasan, dan naskah turun ke perbaikan.
 *   perbaikan   kembali ke penyusun (catatan + poin perbaikan), lalu diajukan ulang.
 *
 * Sejak diajukan, berkas terkunci: tidak bisa diganti atau dihapus siapa pun.
 * Penyusun yang juga Kasubbag mengajukan langsung ke Kabag (tidak menelaah
 * naskahnya sendiri). Superadmin hanya dapat melihat.
 *
 * Bidang pada agenda (tersimpan di JSON agenda; tidak perlu migrasi SQL):
 *   sambutanStatus   "draf" | "telaah" | "diajukan" | "perbaikan" | "sah"  (kosong = naskah lama)
 *   sambutanRiwayat  [{id, aksi, oleh, at, catatan?, poin?, lampiran?}]
 *   sambutanSah      true setelah disahkan Kabag (sudah ada sejak dulu)
 *
 * Naskah yang diunggah SEBELUM alur ini (tanpa sambutanStatus) disebut "lama":
 * tetap terlihat oleh semua seperti biasa dan Kabag tetap dapat mengesahkannya,
 * jadi tidak ada naskah yang tiba-tiba hilang dari pimpinan sebelum acaranya.
 *
 * Modul murni: tanpa peramban, tanpa jaringan.
 */
import { punyaPeran, hariIniWita } from "./plh.js";

export const STATUS = { KOSONG: "kosong", DRAF: "draf", TELAAH: "telaah", DIAJUKAN: "diajukan", PERBAIKAN: "perbaikan", SAH: "sah", LAMA: "lama" };

export const LABEL_STATUS = {
  draf: "Draf",
  telaah: "Ditelaah Kasubbag",
  diajukan: "Diperiksa Kabag",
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
  if (s === "draf" || s === "telaah" || s === "diajukan" || s === "perbaikan") return s;
  return STATUS.LAMA;
}

// Peran yang mengurus naskah: tim komunikasi, kedua pejabat penyelia, dan
// superadmin (hanya melihat; tidak memegang tahap mana pun).
const PERAN_TIM = ["timkom", "kasubbag_komdokpim", "kabag", "superadmin"];

/** Anggota tim naskah: peran di atas (termasuk PLH-nya) atau penyusun yang ditunjuk. */
export function timNaskah(user, ev) {
  if (!user) return false;
  if (PERAN_TIM.includes(user.role)) return true;
  if (bolehPeriksa(user)) return true;             // pengesah pengganti dari Kasubbag
  if (punyaPeran(user, "kabag") || punyaPeran(user, "kasubbag_komdokpim")) return true;
  return !!(ev && ev.sambutanPenyusun && ev.sambutanPenyusun === user.username);
}

// Yang selalu dapat mengakses naskah final (beserta PLH jabatan-jabatan ini).
const PERAN_AKSES_FINAL = ["walikota", "wakilwalikota", "ajudan_walikota", "ajudan_wakilwalikota", "sespri_walikota", "sespri_wakilwalikota", "sekretaris_sekda", "kabag", "kasubbag_protokol", "kasubbag_komdokpim", "admin_rk", "superadmin"];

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
  return bolehPeriksa(user);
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

// ── Kewenangan: satu pemegang per tahap ───────────────────────────────

/** Penyusun yang ditunjuk untuk naskah ini. */
export function adalahPenyusun(user, ev) {
  return !!(user && ev && ev.sambutanPenyusun && ev.sambutanPenyusun === user.username);
}

/**
 * Pemegang tahap penyusunan: penyusun yang ditunjuk. Bila naskah belum punya
 * penyusun (mis. diunggah sebelum penunjukan diwajibkan), Kasubbag Komdokpim
 * yang memegangnya, agar naskah yang dikembalikan tetap bisa diperbaiki.
 */
export function pemegangSusun(user, ev) {
  if (adalahPenyusun(user, ev)) return true;
  return !!(ev && !ev.sambutanPenyusun) && adalahPenyelia(user);
}

/** Kasubbag Komdokpim (termasuk PLH-nya; di mode Bagian Umum: Kasubbag gabungan). */
export function adalahPenyelia(user) {
  return !!user && punyaPeran(user, "kasubbag_komdokpim");
}

/**
 * Pemeriksa dan pengesah: Kabag (termasuk PLH-nya) dan pengesah pengganti
 * yang ditunjuk Kabag (users.can_sahkan_naskah) — hanya dari para Kasubbag.
 * Superadmin tidak ikut memutus.
 */
export function bolehPeriksa(user) {
  if (!user) return false;
  if (punyaPeran(user, "kabag")) return true;
  return user.can_sahkan_naskah === true &&
    (punyaPeran(user, "kasubbag_protokol") || punyaPeran(user, "kasubbag_komdokpim"));
}

/** Boleh memutus naskah ini? Pemeriksa tidak memeriksa naskah yang ia susun sendiri. */
export function bolehPutuskan(user, ev) {
  return bolehPeriksa(user) && !adalahPenyusun(user, ev);
}

/** Menunjuk/mengganti penyusun: penyelia, dan tidak saat naskah sedang diperiksa atau sudah sah. */
export function bolehTunjukPenyusun(user, ev) {
  const st = statusNaskah(ev);
  return adalahPenyelia(user) && [STATUS.KOSONG, STATUS.DRAF, STATUS.PERBAIKAN, STATUS.LAMA].includes(st);
}

/** Mengunggah/mengganti berkas dan menandai poin perbaikan: hanya penyusun, sebelum diajukan. */
export function bolehSusun(user, ev) {
  const st = statusNaskah(ev);
  return pemegangSusun(user, ev) && [STATUS.KOSONG, STATUS.DRAF, STATUS.PERBAIKAN].includes(st);
}

/** Menghapus naskah: hanya penyusun, dan hanya draf/perbaikan (sebelum diajukan). */
export function bolehHapus(user, ev) {
  const st = statusNaskah(ev);
  return pemegangSusun(user, ev) && (st === STATUS.DRAF || st === STATUS.PERBAIKAN);
}

/** Mengajukan: hanya penyusun, dari draf atau perbaikan. */
export function bolehAjukan(user, ev) {
  const st = statusNaskah(ev);
  return pemegangSusun(user, ev) && (st === STATUS.DRAF || st === STATUS.PERBAIKAN);
}

/** Menelaah (teruskan/kembalikan): penyelia, bukan penyusun naskah ini. */
export function bolehTelaah(user, ev) {
  return statusNaskah(ev) === STATUS.TELAAH && adalahPenyelia(user) && !adalahPenyusun(user, ev);
}

/** Membuka kembali naskah yang sudah sah: hanya pemeriksa. */
export function bolehBukaKembali(user, ev) {
  return statusNaskah(ev) === STATUS.SAH && bolehPutuskan(user, ev);
}

/**
 * Menyunting naskah di editor aplikasi:
 *   - penyusun, selama boleh menyusun (sebelum diajukan) → versi baru biasa;
 *   - pemeriksa (Kabag/PLH/pengganti), saat naskah di mejanya (diajukan/lama)
 *     → "disunting", tercatat di riwayat, penyusun diberi kabar, versi lama disimpan.
 */
export function bolehSunting(user, ev) {
  if (bolehSusun(user, ev)) return true;
  const st = statusNaskah(ev);
  return (st === STATUS.DIAJUKAN || st === STATUS.LAMA) && bolehPutuskan(user, ev);
}

/** Suntingan pemeriksa sebagai pengecualian yang tercatat (bukan pengganti penyusun). */
export const suntingPemeriksa = (user, ev) => bolehSunting(user, ev) && !bolehSusun(user, ev);

/** @deprecated nama lama — sama dengan bolehSusun. */
export const bolehKelola = bolehSusun;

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

/**
 * Penyusun mengajukan naskah: ke Kasubbag untuk ditelaah, atau langsung ke
 * Kabag bila penyusunnya sendiri Kasubbag (tidak menelaah naskahnya sendiri).
 */
export function patchAjukan(ev, user, at) {
  const langsung = adalahPenyelia(user);
  return {
    sambutanStatus: langsung ? "diajukan" : "telaah",
    sambutanRiwayat: tambah(ev, {
      id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "diajukan", oleh: user.username, at,
      ke: langsung ? "kabag" : "kasubbag",
    }),
  };
}

/** Kasubbag meneruskan naskah hasil telaah ke Kabag. */
export function patchTeruskan(ev, user, at, catatan) {
  const teks = String(catatan || "").trim().slice(0, MAKS_CATATAN);
  return {
    sambutanStatus: "diajukan",
    sambutanPenelaah: user.username,
    sambutanRiwayat: tambah(ev, { id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "diteruskan", oleh: user.username, at, ...(teks ? { catatan: teks } : {}) }),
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

/**
 * Naskah yang sudah sah dibuka kembali oleh pemeriksa, dengan alasan wajib.
 * Naskah turun ke perbaikan; alasannya menjadi catatan bagi penyusun.
 * Mengembalikan null bila alasan kosong.
 */
export function patchBukaKembali(ev, user, alasan, at) {
  const teks = String(alasan || "").trim().slice(0, MAKS_CATATAN);
  if (!teks) return null;
  return {
    sambutanStatus: "perbaikan", sambutanSah: false, sambutanKabag: null, sambutanSelesaiAt: null,
    sambutanRiwayat: tambah(ev, {
      id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "dikembalikan", dibuka: true,
      oleh: user.username, at, catatan: teks, poin: [],
    }),
  };
}

/**
 * Pemeriksa menyunting langsung naskah yang ada di mejanya. Berkas lama
 * dicatat di riwayat (versi sebelum disunting tetap dapat dibuka). Naskah
 * lama (sebelum ada alur) masuk ke "diajukan" agar disahkan dulu.
 */
export function patchSunting(ev, user, at, berkasBaru) {
  return {
    ...berkasBaru,
    sambutanStatus: statusNaskah(ev) === STATUS.LAMA ? "diajukan" : ev.sambutanStatus,
    sambutanSah: false,
    sambutanRiwayat: tambah(ev, {
      id: idBaru(at, (ev.sambutanRiwayat || []).length), aksi: "disunting", oleh: user.username, at,
      sebelumnya: { url: ev.sambutanFile || null, nama: ev.sambutanNama || "naskah.pdf", docx: ev.sambutanDocx || null },
    }),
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

// ── Tenggat & pengingat ───────────────────────────────────────────────

/** Jenis kegiatan yang memerlukan naskah sambutan (sama dengan needsSambutan di aplikasi). */
export const JENIS_SAMBUTAN = ["Sambutan", "Sambutan membuka acara"];
export const perluNaskah = (ev) => !!ev && JENIS_SAMBUTAN.includes(ev.jenisKegiatan);

/** Selisih hari kalender (WITA) dari hari ini ke tanggal acara. */
export function sisaHari(ev, hariIni = hariIniWita()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/;
  if (!ev || !m.test(ev.tanggal || "") || !m.test(hariIni)) return null;
  return Math.round((Date.parse(ev.tanggal + "T00:00:00Z") - Date.parse(hariIni + "T00:00:00Z")) / 86400000);
}

/**
 * Penanda tenggat untuk daftar naskah: { teks, nada } atau null bila masih jauh.
 * nada: "merah" (hari ini/lewat), "jingga" (besok), "kuning" (H-2, H-3).
 */
export function tenggatNaskah(ev, hariIni) {
  const n = sisaHari(ev, hariIni);
  if (n == null || n > 3) return null;
  if (n <= 0) return { teks: "Acara hari ini", nada: "merah" };
  if (n === 1) return { teks: "Acara besok", nada: "jingga" };
  return { teks: "H-" + n, nada: "kuning" };
}

/**
 * Pengingat naskah yang tertahan menjelang acara (dipakai cron peladen).
 * Untuk agenda bersambutan yang disetujui dengan acara hari ini s.d. H-`batas`
 * dan belum disahkan, menentukan siapa pemegang tahapnya:
 *   telaah          → Kasubbag Komdokpim (termasuk PLH / Kasubbag gabungan)
 *   diajukan        → Kabag (termasuk PLH) dan pengesah pengganti
 *   kosong/draf/perbaikan → penyusun; bila belum ada penyusun, Kasubbag Komdokpim
 * Penyusun naskah tidak diingatkan untuk memeriksa naskahnya sendiri.
 * Mengembalikan [{ user, butir: [{ ev, tugas }] }], tugas: telaah|periksa|susun|tunjuk.
 */
export function daftarPengingatNaskah(jadwal, users, hariIni = hariIniWita(), batas = 2) {
  const aktif = (users || []).filter((u) => u && !u.disabled);
  const per = new Map();
  const tambah = (u, ev, tugas) => {
    if (!per.has(u.username)) per.set(u.username, { user: u, butir: [] });
    per.get(u.username).butir.push({ ev, tugas });
  };
  const penyelia = aktif.filter((u) => adalahPenyelia(u));
  for (const ev of jadwal || []) {
    if (!ev || ev.alur !== "disetujui" || !perluNaskah(ev)) continue;
    const n = sisaHari(ev, hariIni);
    if (n == null || n < 0 || n > batas) continue;
    const st = statusNaskah(ev);
    if (st === STATUS.SAH) continue;
    const bukanPenyusun = (u) => u.username !== ev.sambutanPenyusun;
    if (st === STATUS.TELAAH) penyelia.filter(bukanPenyusun).forEach((u) => tambah(u, ev, "telaah"));
    else if (st === STATUS.LAMA) continue;   // naskah lama (sebelum ada alur) tidak diingatkan
    else if (st === STATUS.DIAJUKAN) aktif.filter((u) => bolehPeriksa(u) && bukanPenyusun(u)).forEach((u) => tambah(u, ev, "periksa"));
    else if (ev.sambutanPenyusun) {
      const u = aktif.find((x) => x.username === ev.sambutanPenyusun);
      if (u) tambah(u, ev, "susun");
    } else penyelia.forEach((u) => tambah(u, ev, "tunjuk"));
  }
  return [...per.values()].map((x) => ({ ...x, butir: x.butir.sort((a, b) => (a.ev.tanggal + (a.ev.jam || "")).localeCompare(b.ev.tanggal + (b.ev.jam || ""))) }));
}

export const LABEL_TUGAS_PENGINGAT = {
  telaah: "menunggu telaah Anda",
  periksa: "menunggu pemeriksaan Anda",
  susun: "perlu Anda unggah/perbaiki lalu ajukan",
  tunjuk: "belum ada penyusun — mohon tunjuk penyusun",
};
