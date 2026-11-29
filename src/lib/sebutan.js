/**
 * src/lib/sebutan.js — sebutan unit dan jabatan menurut struktur yang aktif
 * (lihat src/lib/struktur.js). Dibaca saat render, sehingga ikut berganti
 * begitu Superadmin mengganti mode dan aplikasi memuat ulang pengaturannya.
 */
import { kasubbagGabungan } from "./plh.js";

const baru = () => kasubbagGabungan();

/** "Bagian Protokol dan Komunikasi Pimpinan" | "Bagian Umum" */
export const namaBagian = () => (baru() ? "Bagian Umum" : "Bagian Protokol dan Komunikasi Pimpinan");
/** Untuk ruang sempit (kaki gambar, keterangan): "Protokol & Komunikasi Pimpinan" | "Bagian Umum" */
export const namaBagianSingkat = () => (baru() ? "Bagian Umum" : "Protokol & Komunikasi Pimpinan");
/** "Kepala Bagian Protokol dan Komunikasi Pimpinan" | "Kepala Bagian Umum" */
export const jabatanKabag = () => (baru() ? "Kepala Bagian Umum" : "Kepala Bagian Protokol dan Komunikasi Pimpinan");
/** "Kabag Prokopim" | "Kabag Umum" */
export const kabagSingkat = () => (baru() ? "Kabag Umum" : "Kabag Prokopim");
/** Sebutan Kasubbag Protokol: di mode Bagian Umum menjadi Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan (gabungan). */
export const kasubbagProtokolSingkat = () => (baru() ? "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan" : "Kasubbag Protokol");
export const kasubbagProtokolPanjang = () =>
  (baru() ? "Kepala Subbagian Protokol, Komunikasi, dan Dokumentasi Pimpinan" : "Kepala Subbagian Protokol");

/** Pejabat yang lazim mewakili pimpinan (lembar "Diwakilkan" dan daftar pejabat lama). */
export const pejabatPerwakilan = () => (baru()
  ? ["Sekretaris Daerah", "Asisten I", "Asisten II"]
  : ["Sekretaris Daerah", "Asisten Pemerintahan dan Kesra", "Asisten Perekonomian dan Pembangunan", "Asisten Administrasi Umum"]);
/** "Bagian Prokopim" | "Bagian Umum" — sebutan pendek untuk kalimat biasa. */
export const namaBagianPendek = () => (baru() ? "Bagian Umum" : "Bagian Prokopim");
/** Judul halaman publik: "Bagian Protokol & Komunikasi Pimpinan" | "Bagian Umum". */
export const namaBagianJudul = () => (baru() ? "Bagian Umum" : "Bagian Protokol & Komunikasi Pimpinan");

// ── Penandatangan cetakan (diisi Superadmin; pengaturan_aplikasi "penandatangan") ──
// Bawaan dipakai sampai Superadmin mengisinya, agar cetakan tidak kosong.
export const KUNCI_PENANDATANGAN = "penandatangan";
const PENANDATANGAN_BAWAAN = { nama: "Anugrah Yega Pranatha, M.Si.", nip: "198811032007011003" };
let _penandatangan = null;
export function aturPenandatangan(nilai) {
  _penandatangan = nilai && nilai.nama ? { nama: String(nilai.nama), nip: String(nilai.nip || "") } : null;
}
/** { nama, nip, jabatan } untuk blok tanda tangan Kepala Bagian di cetakan. */
export const penandatangan = () => ({ ...(_penandatangan || PENANDATANGAN_BAWAAN), jabatan: jabatanKabag() });
/** Baris kedua kop cetakan, huruf kapital. */
export const kopBagian = () => namaBagian().toUpperCase();

// ── Sebutan dalam kalimat alur kerja ─────────────────────────────────────
// Mode Bagian Umum: satu Kasubbag, disebut "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan".
export const sebutKasubbagProtokol = () => (baru() ? "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan" : "Kasubbag Protokol");
export const sebutKasubbagKomdokpim = () => (baru() ? "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan" : "Kasubbag Komdokpim");
/** Narahubung bawaan surat undangan. */
export const narahubungKasubbag = () => (baru() ? "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan" : "Kasubbag Protokol");
/** "Tim Prokopim" | "Tim Bagian Umum" */
export const timBagian = () => (baru() ? "Tim Bagian Umum" : "Tim Prokopim");
