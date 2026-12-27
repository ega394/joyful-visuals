/**
 * src/lib/versiAplikasi.js — pemasangan service worker dan kabar versi baru.
 *
 * Service worker mengunduh versi baru di latar belakang, tetapi halaman yang
 * sedang terbuka tetap memakai versi lama sampai dimuat ulang. Di ponsel,
 * aplikasi bisa berhari-hari tidak pernah benar-benar ditutup. Modul ini
 * memeriksa pembaruan saat aplikasi dibuka kembali, lalu memberi tahu bahwa
 * versi baru sudah siap dipakai (lihat components/PitaStatus.jsx).
 */
import { useSyncExternalStore } from "react";

const JEDA_PERIKSA_MS = 15 * 60 * 1000;
const TUNGGU_SIAP_MS = 20 * 1000;

let versiBaru = false;
let mulai = false;
const pendengar = new Set();
let tandaSiap = () => {};
const siap = new Promise((ok) => { tandaSiap = ok; });

/** Layar pertama sudah tampil: pengunduhan salinan luring boleh dimulai. */
export const layarSiap = () => tandaSiap();

export function kabarkanVersiBaru() {
  versiBaru = true;
  pendengar.forEach((f) => f());
}

export function useVersiBaru() {
  return useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => versiBaru, () => false);
}

/** Periksa pembaruan saat aplikasi kembali ke layar, paling sering tiap 15 menit. */
export function pantauPembaruan(reg, { dok = document, kini = () => Date.now() } = {}) {
  let terakhir = kini();
  const periksa = () => {
    if (dok.visibilityState !== "visible" || kini() - terakhir < JEDA_PERIKSA_MS) return;
    terakhir = kini();
    Promise.resolve(reg.update()).catch(() => { /* tanpa sinyal: dicoba lagi nanti */ });
  };
  dok.addEventListener("visibilitychange", periksa);
  const t = setInterval(periksa, JEDA_PERIKSA_MS);
  return () => { dok.removeEventListener("visibilitychange", periksa); clearInterval(t); };
}

export function pasangServiceWorker(sw = typeof navigator !== "undefined" ? navigator.serviceWorker : undefined) {
  if (mulai || !sw) return;
  mulai = true;
  // Pemasangan pertama juga mengganti pengendali; itu bukan versi baru.
  let terkendali = !!sw.controller;
  const pertama = !terkendali;
  sw.addEventListener("controllerchange", () => {
    if (!terkendali) { terkendali = true; return; }
    kabarkanVersiBaru();
  });
  const daftar = () => sw.register("/sw.js", { scope: "/" }).then((reg) => { pantauPembaruan(reg); }, () => { /* mode privat: aplikasi tetap berjalan */ });
  // Kunjungan pertama: salinan luring (beberapa MB) diunduh sesudah layar
  // tampil, supaya tidak berebut sinyal dengan aplikasinya sendiri.
  if (pertama) Promise.race([siap, new Promise((ok) => setTimeout(ok, TUNGGU_SIAP_MS))]).then(() => setTimeout(daftar, 1500));
  else if (document.readyState === "complete") daftar();
  else window.addEventListener("load", daftar, { once: true });
}

// ── Isian yang belum dikirim ────────────────────────────────────────
// Dicatat dari ketikan, bukan dari isi kolom, supaya kolom yang memang sudah
// terisi (mis. profil) tidak dianggap isian baru. Formulir yang menyimpan
// drafnya sendiri diberi atribut data-draf; kolom pencarian tidak dihitung.
const diketik = new Set();
export function catatKetikan(dok = document) {
  dok.addEventListener("input", (e) => {
    const t = e.target;
    if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && ["text", "email", "tel", "number", ""].includes(t.type || ""))) && !/cari/i.test(t.placeholder || "")) diketik.add(t);
  }, true);
}
/** "hilang" = ada isian yang akan hilang, "draf" = hanya isian yang tersimpan otomatis, "" = tidak ada. */
export function adaIsianBelumDikirim() {
  let jenis = "";
  for (const t of [...diketik]) {
    if (!t.isConnected) { diketik.delete(t); continue; }
    if (!String(t.value || "").trim()) continue;
    if (!t.closest("[data-draf]")) return "hilang";
    jenis = "draf";
  }
  return jenis;
}
