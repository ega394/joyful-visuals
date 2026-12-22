/**
 * src/lib/susulanCron.js — kabar terjadwal mana yang perlu disusulkan.
 *
 * Bila basis data macet tepat pada jam kirim, cron menjawab gagal tanpa
 * mengirim apa pun dan tanpa menandai hari itu. Cron `type=susulan`
 * (08.30, 09.30, dan 18.00 WITA) lalu mengirim yang sudah lewat jamnya dan
 * belum tercatat di notif_daily_log. Kabar pagi hanya disusulkan sampai
 * tengah hari: sesudah itu isinya sudah basi.
 *
 * Rekap ke grup WA sengaja TIDAK disusulkan di sini. Pengulangnya adalah slot
 * grup berikutnya (05.00 s.d. 07.30), supaya grup tidak pernah menerima agenda
 * pagi pada jam kerja (22 Desember 2026: susulan mengirimnya pukul 10.18).
 */
export const JENIS_SUSULAN = [
  { type: "pimpinan",       mulai: "06:30", sampai: "12:00" },
  { type: "pagi",           mulai: "07:30", sampai: "12:00" },
  { type: "ajudan",         mulai: "16:00", sampai: "24:00" },
  { type: "pending",        mulai: "16:00", sampai: "24:00" },
  { type: "survei_ruangan", mulai: "17:00", sampai: "24:00" },
];

/** Jam WITA "HH:MM" untuk epoch ms. */
export const jamWita = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(11, 16);

/** Jenis yang perlu disusulkan pada `jam`, menurut daftar yang sudah tercatat hari ini. */
export function perluSusulan(jam, tercatat) {
  const sudah = new Set(tercatat || []);
  return JENIS_SUSULAN.filter((j) => jam >= j.mulai && jam < j.sampai && !sudah.has(j.type)).map((j) => j.type);
}
