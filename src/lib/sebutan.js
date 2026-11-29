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
/** Sebutan Kasubbag Protokol: di mode Bagian Umum menjadi Kasubbag gabungan. */
export const kasubbagProtokolSingkat = () => (baru() ? "Kasubbag Protokol & Komdokpim" : "Kasubbag Protokol");
export const kasubbagProtokolPanjang = () =>
  (baru() ? "Kepala Subbagian Protokol, Komunikasi dan Dokumentasi Pimpinan" : "Kepala Subbagian Protokol");

/** Pejabat yang lazim mewakili pimpinan (lembar "Diwakilkan" dan daftar pejabat lama). */
export const pejabatPerwakilan = () => (baru()
  ? ["Sekretaris Daerah", "Asisten I", "Asisten II"]
  : ["Sekretaris Daerah", "Asisten Pemerintahan dan Kesra", "Asisten Perekonomian dan Pembangunan", "Asisten Administrasi Umum"]);
/** "Bagian Prokopim" | "Bagian Umum" — sebutan pendek untuk kalimat biasa. */
export const namaBagianPendek = () => (baru() ? "Bagian Umum" : "Bagian Prokopim");
/** Judul halaman publik: "Bagian Protokol & Komunikasi Pimpinan" | "Bagian Umum". */
export const namaBagianJudul = () => (baru() ? "Bagian Umum" : "Bagian Protokol & Komunikasi Pimpinan");
