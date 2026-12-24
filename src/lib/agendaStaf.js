/**
 * src/lib/agendaStaf.js — susunan layar Agenda dan menu Lainnya untuk pengguna
 * selain Wali Kota dan Wakil Wali Kota.
 *
 * Agenda terbuka di acara terdekat (hari ini dan besok). Bila besok kosong,
 * acara pada tanggal terdekat berikutnya ikut tampil. Jam dan tanggal: WITA.
 */
import { sudahSelesai, urutAcara } from "./zona.js";

const tglWita = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
export const hariIniWita = (kini = Date.now()) => tglWita(kini);
export const besokWita = (kini = Date.now()) => tglWita(kini + 86400000);

/** Senin sampai Minggu dari pekan yang memuat hari ini. */
export function pekanIni(kini = Date.now()) {
  const h = new Date(kini + 8 * 3600000).getUTCDay();          // 0 = Minggu
  const senin = kini - ((h + 6) % 7) * 86400000;
  return { dari: tglWita(senin), sampai: tglWita(senin + 6 * 86400000) };
}

/** Acara hari ini (yang selesai di bawah), besok, dan bila besok kosong: tanggal terdekat berikutnya. */
export function agendaTerdekat(daftar, kini = Date.now()) {
  const h = hariIniWita(kini), b = besokWita(kini);
  const urut = [...daftar].sort(urutAcara);
  const hariIni = urut.filter((e) => e.tanggal === h);
  const besok = urut.filter((e) => e.tanggal === b);
  const tglBerikut = besok.length ? null : (urut.find((e) => e.tanggal > b)?.tanggal || null);
  return {
    hariIni: [...hariIni.filter((e) => !sudahSelesai(e, kini)), ...hariIni.filter((e) => sudahSelesai(e, kini))],
    besok,
    tglBerikut,
    berikut: tglBerikut ? urut.filter((e) => e.tanggal === tglBerikut) : [],
  };
}

/**
 * Pilihan saringan → daftar. `rentang`: dekat | besok | minggu | semua | tanggal | antara.
 * Saat mencari, "dekat" berarti seluruh agenda supaya hasilnya tidak terlewat.
 */
export function saringRentang(daftar, { rentang = "dekat", tanggal = "", dari = "", sampai = "", mencari = false } = {}, kini = Date.now()) {
  if (rentang === "dekat") {
    if (mencari) return daftar;
    const a = agendaTerdekat(daftar, kini);
    return [...a.hariIni, ...a.besok, ...a.berikut];
  }
  if (rentang === "besok") return daftar.filter((e) => e.tanggal === besokWita(kini));
  if (rentang === "minggu") { const p = pekanIni(kini); return daftar.filter((e) => e.tanggal >= p.dari && e.tanggal <= p.sampai); }
  if (rentang === "tanggal") return tanggal ? daftar.filter((e) => e.tanggal === tanggal) : daftar;
  if (rentang === "antara") return daftar.filter((e) => (!dari || e.tanggal >= dari) && (!sampai || e.tanggal <= sampai));
  return daftar;
}

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export function tanggalPanjang(t) {
  const d = new Date(t + "T00:00:00Z");
  return HARI[d.getUTCDay()] + ", " + d.getUTCDate() + " " + BULAN[d.getUTCMonth()];
}

/** Pilihan Kartu/Timeline diingat di perangkat. */
const KUNCI_TAMPILAN = "prokopim_tampilan_agenda";
export function bacaTampilan() {
  try { return localStorage.getItem(KUNCI_TAMPILAN) === "timeline" ? "timeline" : "cards"; } catch { return "cards"; }
}
export function simpanTampilan(v) {
  try { localStorage.setItem(KUNCI_TAMPILAN, v); } catch { /* penyimpanan terkunci */ }
}

export const KELOMPOK_MENU = ["Pekerjaan", "Laporan", "Kinerja", "Alat", "Pengaturan"];
/** Menu Lainnya: [{ judul, isi }] menurut `kelompok` tiap tombol; yang tanpa kelompok masuk Alat. */
export function kelompokkanMenu(tombol) {
  return KELOMPOK_MENU
    .map((judul) => ({ judul, isi: tombol.filter((t) => (KELOMPOK_MENU.includes(t.kelompok) ? t.kelompok : "Alat") === judul) }))
    .filter((k) => k.isi.length > 0);
}
