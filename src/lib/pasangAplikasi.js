/**
 * src/lib/pasangAplikasi.js — ajakan memasang aplikasi ke layar utama.
 *
 * Android/Chrome memberi peristiwa `beforeinstallprompt` yang harus ditangkap
 * sedini mungkin (dipanggil dari main.tsx). iPhone tidak punya; penggunanya
 * ditunjukkan langkah lewat tombol Bagikan.
 */
import { useSyncExternalStore } from "react";

let ajakan = null;
let terpasang = false;
const pendengar = new Set();
const kabari = () => pendengar.forEach((f) => f());

export function tangkapAjakanPasang(win = window) {
  win.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ajakan = e; kabari(); });
  win.addEventListener("appinstalled", () => { ajakan = null; terpasang = true; kabari(); });
}

export function sudahTerpasang(win = window) {
  return terpasang || win.navigator.standalone === true ||
    ["standalone", "fullscreen"].some((m) => win.matchMedia?.("(display-mode: " + m + ")").matches);
}

const iPhoneIPad = (nav = navigator) => /iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

/** "langsung" (Android/Chrome siap memasang) | "iphone" (perlu langkah) | "" (sudah terpasang / tidak didukung). */
export function caraPasang(win = window) {
  if (sudahTerpasang(win)) return "";
  if (ajakan) return "langsung";
  return iPhoneIPad(win.navigator) ? "iphone" : "";
}

export function useCaraPasang() {
  return useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => caraPasang(), () => "");
}

/** Tampilkan ajakan bawaan peramban. true bila pengguna memasang. */
export async function pasangSekarang() {
  const e = ajakan;
  if (!e) return false;
  ajakan = null;               // hanya boleh dipakai sekali
  await e.prompt();
  const pilihan = await e.userChoice.catch(() => null);
  kabari();
  return pilihan?.outcome === "accepted";
}
