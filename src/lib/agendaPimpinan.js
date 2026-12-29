/**
 * src/lib/agendaPimpinan.js — susunan layar Beranda dan Agenda untuk Wali Kota
 * dan Wakil Wali Kota. Satu acara muncul satu kali di tiap layar.
 */
import { epochMulai, sudahSelesai, urutAcara } from "./zona.js";
import { besokWita, hariIniWita } from "./agendaStaf.js";

export const sisiPimpinan = (role) => (role === "walikota" ? "wk" : role === "wakilwalikota" ? "wwk" : "");

/** Acara yang ditujukan (atau didisposisikan) kepada pimpinan ini. */
export const milikPimpinan = (ev, sisi) =>
  sisi === "wk" ? (ev.untukPimpinan || []).includes("walikota")
    : sisi === "wwk" ? (ev.untukPimpinan || []).includes("wakilwalikota") || !!ev.delegasiKeWWK : false;

export const statusPimpinan = (ev, sisi) => (sisi === "wk" ? ev.statusWK : ev.statusWWK) || "";

/** Kehadirannya belum ditetapkan dan acaranya belum mulai (tanpa jam: dianggap 08.00). */
export function belumDiputuskan(ev, sisi, kini = Date.now()) {
  return ev.alur === "disetujui" && milikPimpinan(ev, sisi) && !statusPimpinan(ev, sisi)
    && epochMulai(ev.jam ? ev : { ...ev, jam: "08:00" }) >= kini;
}

/** Banyaknya acara yang tampil terbuka di bagian "perlu keputusan" sebelum diringkas. */
export const BATAS_PERLU = 3;

/**
 * Isi Beranda. `perluGanti`: id acara yang pejabat penggantinya memberi keterangan.
 *   berikut     acara terdekat yang belum selesai (kartu besar)
 *   perlu       menunggu keputusan, selain `berikut`; `perluNanti` = sisanya yang diringkas
 *   selanjutnya acara lain yang akan datang; selesai = tiga acara terakhir
 */
export function susunBeranda(events, sisi, perluGanti = [], kini = Date.now()) {
  const h = hariIniWita(kini), b = besokWita(kini);
  const urut = (events || []).filter((e) => e.alur === "disetujui" && e.tanggal && milikPimpinan(e, sisi)).sort(urutAcara);
  const akan = urut.filter((e) => !sudahSelesai(e, kini));
  const ganti = new Set(perluGanti);
  const menunggu = (e) => ganti.has(e.id) || belumDiputuskan(e, sisi, kini);
  const [berikut = null, ...sisa] = akan;
  const semuaPerlu = sisa.filter(menunggu);
  // Hari ini, besok, dan keterangan pejabat selalu terbuka; yang lebih jauh diringkas bila banyak.
  const dekat = semuaPerlu.filter((e) => e.tanggal <= b || ganti.has(e.id));
  const jauh = semuaPerlu.filter((e) => !dekat.includes(e));
  const muat = Math.max(0, BATAS_PERLU - dekat.length);
  return {
    berikut,
    berikutPerlu: !!berikut && menunggu(berikut),
    perlu: [...dekat, ...jauh.slice(0, muat)].sort(urutAcara),
    perluNanti: jauh.slice(muat),
    selanjutnya: sisa.filter((e) => !menunggu(e)).slice(0, 6),
    selesai: urut.filter((e) => sudahSelesai(e, kini)).reverse().slice(0, 3),
    jumlahHariIni: urut.filter((e) => e.tanggal === h).length,
  };
}

/** [acara…] terurut → [{ tanggal, isi }]. */
export function kelompokHari(daftar) {
  const k = [];
  for (const e of daftar) {
    if (k.length && k[k.length - 1].tanggal === e.tanggal) k[k.length - 1].isi.push(e);
    else k.push({ tanggal: e.tanggal, isi: [e] });
  }
  return k;
}

/** "Selamat pagi" menurut jam WITA. */
export function salamWaktu(kini = Date.now()) {
  const j = new Date(kini + 8 * 3600000).getUTCHours();
  return "Selamat " + (j < 11 ? "pagi" : j < 15 ? "siang" : j < 18 ? "sore" : "malam");
}

/** "20 menit lagi", "3 jam lagi", "Besok", atau "" bila lebih jauh. */
export function sisaWaktu(ev, kini = Date.now()) {
  const m = epochMulai(ev);
  if (Number.isNaN(m)) return ev.tanggal === hariIniWita(kini) ? "Hari ini" : ev.tanggal === besokWita(kini) ? "Besok" : "";
  if (m <= kini) return "Sedang berlangsung";
  const menit = Math.ceil((m - kini) / 60000);
  if (menit < 60) return menit + " menit lagi";
  if (ev.tanggal === hariIniWita(kini)) {
    const j = Math.floor(menit / 60), s = menit % 60;
    return j + " jam " + (j < 3 && s ? s + " menit " : "") + "lagi";
  }
  return ev.tanggal === besokWita(kini) ? "Besok" : "";
}
