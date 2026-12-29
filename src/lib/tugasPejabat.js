/**
 * src/lib/tugasPejabat.js — tugas lain seorang pejabat di sekitar satu acara,
 * supaya pimpinan dan ajudan tahu sebelum menunjuk orang yang sama dua kali.
 *
 * Yang dihitung: disposisi Wali Kota dan Wakil Wali Kota yang tercatat di
 * aplikasi. Untuk pilihan "Wakil Wali Kota", agendanya sendiri ikut dihitung.
 * Agenda dinas pejabat di luar aplikasi tidak diketahui.
 */
import { createContext } from "react";
import { keadaanKehadiran } from "./jejakKehadiran.js";
import { normalSebutan } from "./teruskanDisposisi.js";
import { epochMulai, epochSelesai, fmtJamZona, jamMenurut } from "./zona.js";

/** Seluruh agenda yang dimuat aplikasi, untuk komponen di luar ProkopimApp. */
export const KonteksAgenda = createContext([]);

const JAM = 3600000;
export const JEDA_DEKAT_MS = JAM;
const WAWALI = "wakil wali kota";

// Agenda disetujui pada tanggal yang sama atau sehari di sekitarnya (acara
// larut malam). Disimpan per daftar agenda: dipakai puluhan tombol sekaligus.
const simpanan = new WeakMap();
function agendaSekitar(events, ev) {
  if (!Array.isArray(events) || !ev || !ev.tanggal) return [];
  let per = simpanan.get(events);
  if (!per) simpanan.set(events, (per = new Map()));
  if (!per.has(ev.tanggal)) {
    const t = Date.parse(ev.tanggal + "T00:00:00Z");
    per.set(ev.tanggal, events.filter((e) => e && e.alur === "disetujui" && e.tanggal &&
      Math.abs(Date.parse(e.tanggal + "T00:00:00Z") - t) <= 24 * JAM));
  }
  return per.get(ev.tanggal).filter((e) => String(e.id) !== String(ev.id));
}

/** Mewakili siapa pejabat `n` (sebutan ternormal) di acara `e`; "" bila tidak bertugas. */
function bertugas(e, n) {
  const urusanWawali = (e.untukPimpinan || []).includes("wakilwalikota") || !!e.delegasiKeWWK;
  if (n === WAWALI) return urusanWawali && !["diwakilkan", "tidak_hadir"].includes(e.statusWWK) ? "agenda Wakil Wali Kota" : "";
  if (normalSebutan(keadaanKehadiran(e, "wk").wakil) === n) return "mewakili Wali Kota";
  if (urusanWawali && normalSebutan(keadaanKehadiran(e, "wwk").wakil) === n) return "mewakili Wakil Wali Kota";
  return "";
}

/** "bentrok" | "mungkin" (jam selesai belum diisi) | "dekat" (jeda < 1 jam) | "sehari" | "" */
export function tingkatTemu(a, b) {
  const sehari = a.tanggal === b.tanggal ? "sehari" : "";
  const [dulu, nanti] = epochMulai(a) <= epochMulai(b) ? [a, b] : [b, a];
  const mulai = epochMulai(nanti), selesai = epochSelesai(dulu);
  if (Number.isNaN(epochMulai(dulu)) || Number.isNaN(mulai)) return sehari;
  if (mulai === epochMulai(dulu)) return "bentrok";
  if (mulai < selesai) return jamMenurut(dulu, "WITA").selesai ? "bentrok" : "mungkin";
  return mulai - selesai < JEDA_DEKAT_MS ? "dekat" : sehari;
}

const URUT = ["bentrok", "mungkin", "dekat", "sehari"];
export const LABEL_TEMU = { bentrok: "Bentrok", mungkin: "Mungkin bentrok", dekat: "Berdekatan", sehari: "Hari yang sama" };
/** Perlu "Tetap wakilkan"? */
export const perluTimbang = (tingkat) => ["bentrok", "mungkin", "dekat"].includes(tingkat);

/** Tugas lain `nama` di sekitar `ev`, yang paling berat lebih dulu: [{ ev, tingkat, sebagai, jam }]. */
export function tugasLain(events, ev, nama) {
  const n = normalSebutan(nama);
  if (!n) return [];
  return agendaSekitar(events, ev).flatMap((e) => {
    const sebagai = bertugas(e, n);
    const tingkat = sebagai && tingkatTemu(ev, e);
    return tingkat ? [{ ev: e, tingkat, sebagai, jam: fmtJamZona(e) || "jam menyusul" }] : [];
  }).sort((a, b) => URUT.indexOf(a.tingkat) - URUT.indexOf(b.tingkat) || String(a.ev.jam || "").localeCompare(String(b.ev.jam || "")));
}
