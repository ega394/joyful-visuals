/**
 * src/lib/berkasAgenda.js — berkas undangan mana yang boleh dibuang
 *
 * Berkas lama dibuang SESUDAH agendanya tersimpan. Bila urutannya terbalik dan
 * penyimpanannya gagal, agenda menunjuk ke berkas yang sudah tidak ada. Peladen
 * memeriksa sekali lagi (data_berkas_hapus): berkas yang masih dirujuk agenda
 * mana pun tidak dihapus.
 */

/** Tautan ke berkas di penyimpanan; bukan base64, blob, atau tautan luar. */
export const berkasTersimpan = (url) => typeof url === "string" && /^https:\/\/[^/]+\/storage\/v1\/object\/public\/./.test(url);

const undanganDirujuk = (ev) => [ev?.undanganFile, ev?.usulanEdit?.undanganFile].filter(berkasTersimpan);

/** Undangan yang dirujuk `lama` (termasuk usulan perubahannya) tetapi tidak lagi oleh `baru`. */
export function undanganDitinggalkan(lama, baru) {
  const masih = new Set(undanganDirujuk(baru));
  return [...new Set(undanganDirujuk(lama))].filter((u) => !masih.has(u));
}
