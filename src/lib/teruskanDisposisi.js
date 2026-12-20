/**
 * src/lib/teruskanDisposisi.js — Sespri meneruskan disposisi kehadiran
 *
 * Sespri pimpinan tidak mengubah data. Tugasnya meneruskan kabar kepada
 * pejabat yang ditunjuk mewakili pimpinan, dan — karena disposisi sering
 * dicabut lalu dialihkan ke pejabat lain — juga mengabari pejabat yang
 * penunjukannya dicabut. Pesan dikirim dari WhatsApp Sespri sendiri
 * (tautan wa.me), bukan lewat gateway, sehingga tidak memakai kuota.
 */
import { keadaanKehadiran, labelKeadaan, LABEL_PIMPINAN } from "./jejakKehadiran.js";
import { catatanRekap, labelHari } from "./rekapWA.js";
import { fmtJamDuaZona } from "./zona.js";

/** Pimpinan yang diurus Sespri: "wk" | "wwk". */
export const PIM_SESPRI = { sespri_walikota: "wk", sespri_wakilwalikota: "wwk" };

/**
 * Pejabat yang penunjukannya paling akhir dicabut atau dialihkan, menurut
 * riwayat (`timeline`, lihat jejakKehadiran.js). Kosong bila tidak ada, atau
 * bila pejabat itu kini ditunjuk kembali.
 */
export function wakilDicabut(ev, pim) {
  let aktif = "", dicabut = "";
  for (const e of (ev && ev.timeline) || []) {
    const a = String((e && e.action) || "");
    if (!a.startsWith(pim + "_")) continue;
    const jenis = a.slice(pim.length + 1);
    let lanjut = aktif;
    if (jenis === "diwakilkan") lanjut = String(e.note || "").trim();
    else if (jenis === "ganti_wakil") lanjut = String(e.to || "").trim();
    else if (["hadir", "tidak_hadir", "batal"].includes(jenis)) lanjut = "";
    if (aktif && lanjut !== aktif) dicabut = aktif;
    aktif = lanjut;
  }
  const kini = keadaanKehadiran(ev || {}, pim).wakil;
  return dicabut && dicabut !== kini ? dicabut : "";
}

function rincianAcara(ev) {
  return [
    "*" + (ev.namaAcara || "Kegiatan") + "*",
    "📅 " + (ev.tanggal ? labelHari(ev.tanggal) : "-"),
    ev.jam ? "🕐 " + fmtJamDuaZona(ev) : null,
    "📍 " + (ev.lokasi || ev.penyelenggara || "-"),
    ev.pakaian ? "👔 " + ev.pakaian : null,
  ].filter(Boolean).join("\n");
}

/** Pesan penunjukan untuk pejabat yang kini mewakili pimpinan. */
export function pesanPenunjukan(ev, pim, { bagianSingkat, waktu = Date.now() } = {}) {
  const label = LABEL_PIMPINAN[pim];
  const wakil = keadaanKehadiran(ev, pim).wakil;
  return [
    "📨 *PENUNJUKAN MEWAKILI " + label.toUpperCase() + "*",
    "",
    "Yth. " + (wakil || "Bapak/Ibu") + ",",
    "Bapak/Ibu ditunjuk untuk mewakili *" + label + "* pada kegiatan berikut:",
    "",
    rincianAcara(ev),
    "",
    catatanRekap(bagianSingkat, waktu),
    "",
    "_Disampaikan oleh Sespri " + label + "_",
  ].join("\n");
}

/** Pesan pembatalan untuk pejabat yang penunjukannya dicabut. */
export function pesanPencabutan(ev, pim, dicabut, { bagianSingkat, waktu = Date.now() } = {}) {
  const label = LABEL_PIMPINAN[pim];
  const kini = keadaanKehadiran(ev, pim);
  const lanjut =
    kini.status === "diwakilkan" && kini.wakil ? label + " selanjutnya diwakili oleh *" + kini.wakil + "*." :
    kini.status === "hadir" ? label + " akan *hadir langsung*." :
    kini.status === "tidak_hadir" ? label + " *tidak hadir* pada kegiatan ini." :
    "Informasi kehadiran selanjutnya akan disampaikan kemudian.";
  return [
    "⛔ *PEMBATALAN PENUNJUKAN MEWAKILI " + label.toUpperCase() + "*",
    "",
    "Yth. " + (dicabut || "Bapak/Ibu") + ",",
    "Dengan hormat, penunjukan Bapak/Ibu untuk mewakili *" + label + "* pada kegiatan berikut *dibatalkan*:",
    "",
    rincianAcara(ev),
    "",
    lanjut,
    "Mohon maaf atas perubahan ini dan terima kasih atas perhatian Bapak/Ibu.",
    "",
    catatanRekap(bagianSingkat, waktu),
    "",
    "_Disampaikan oleh Sespri " + label + "_",
  ].join("\n");
}

/** Tautan WhatsApp: membuka aplikasi WA, Sespri memilih kontak pejabatnya. */
export const tautanWA = (teks) => "https://wa.me/?text=" + encodeURIComponent(teks);

/**
 * Kabar khusus Sespri untuk satu perubahan kehadiran (perubahanKehadiran),
 * atau null bila tidak menyangkut penunjukan pejabat.
 */
export function kabarSespri({ pim, dari, ke }) {
  const label = LABEL_PIMPINAN[pim];
  const lama = dari.status === "diwakilkan" ? dari.wakil : "";
  const baru = ke.status === "diwakilkan" ? ke.wakil : "";
  if (lama === baru) return null;
  if (!lama && baru) return { judul: "📨 Disposisi perlu diteruskan", isi: label + " diwakili " + baru + ". Teruskan penunjukan kepada pejabat tersebut." };
  if (lama && baru) return { judul: "🔄 Disposisi dialihkan — kabari keduanya", isi: label + ": " + lama + " → " + baru + ". Kabari pembatalan ke " + lama + " dan penunjukan ke " + baru + "." };
  return { judul: "⛔ Disposisi dicabut — kabari " + lama, isi: label + " kini " + labelKeadaan(ke).toLowerCase() + ". Kabari pembatalan ke " + lama + "." };
}

// ── Penanda "sudah diteruskan" (jejak di `timeline`) ─────────────────────
// Dicatat sebagai entri riwayat `wk_diteruskan` / `wk_pembatalan_diteruskan`
// (to = nama pejabat). Penanda hanya berlaku bila dibuat SESUDAH perubahan
// kehadiran terakhir: disposisi yang berubah lagi harus diteruskan lagi.
const UBAH = ["diwakilkan", "ganti_wakil", "hadir", "tidak_hadir", "batal", "update"];
export const aksiTerusan = (pim, jenis) => pim + (jenis === "pembatalan" ? "_pembatalan_diteruskan" : "_diteruskan");

/** Entri penanda yang masih berlaku, atau null. */
export function tandaDiteruskan(ev, pim, jenis, ke) {
  const tl = (ev && ev.timeline) || [];
  let akhirUbah = -1;
  tl.forEach((e, i) => {
    const a = String((e && e.action) || "");
    if (a.startsWith(pim + "_") && UBAH.includes(a.slice(pim.length + 1))) akhirUbah = i;
  });
  const aksi = aksiTerusan(pim, jenis);
  for (let i = tl.length - 1; i > akhirUbah; i--) if (tl[i] && tl[i].action === aksi && tl[i].to === ke) return tl[i];
  return null;
}

/**
 * Kabar disposisi yang wajib diteruskan Sespri untuk satu pimpinan:
 * [{ jenis: "penunjukan"|"pembatalan", ke, tanda }] — tanda null = belum.
 */
export function tugasTerusan(ev, pim) {
  const out = [];
  const wakil = keadaanKehadiran(ev || {}, pim).wakil;
  if (wakil) out.push({ jenis: "penunjukan", ke: wakil, tanda: tandaDiteruskan(ev, pim, "penunjukan", wakil) });
  const dicabut = wakilDicabut(ev, pim);
  if (dicabut) out.push({ jenis: "pembatalan", ke: dicabut, tanda: tandaDiteruskan(ev, pim, "pembatalan", dicabut) });
  return out;
}
