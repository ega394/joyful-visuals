/**
 * jamKerja.js — jam kerja nyata tim dari penugasan agenda.
 *
 *   jam penugasan     = durasi acara + 1 jam sebelum + 1 jam sesudah
 *                       (acara tanpa jam selesai dianggap 1 jam; acara malam
 *                       yang selesai lewat tengah malam dihitung sampai selesai)
 *   jam hadir dinas   = Senin–Kamis 07.30–17.00 (istirahat ½ jam),
 *                       Jumat 07.30–11.00 Wita → 39,5 jam per minggu
 *   di luar jam dinas = bagian jam penugasan di luar jam hadir dinas
 *                       (malam, Jumat siang/sore, akhir pekan, hari libur, sebelum 07.30)
 *   kerja nyata       = 39,5 jam per minggu + jam di luar jam dinas per minggu
 *
 * Semua waktu dihitung dalam Wita; acara di zona lain dikonversi lewat zona.js.
 * Hari libur nasional dan cuti bersama (hariLibur.js) diperlakukan seperti akhir
 * pekan: tidak dihitung sebagai hari kerja, dan tugas pada hari itu seluruhnya
 * di luar jam dinas.
 */
import { epochMulai } from "./zona.js";
import { hariLibur } from "./hariLibur.js";

export const STANDAR_MINGGU = 37.5;
export const HADIR_MINGGU = 39.5;
export const PERSIAPAN_MENIT = 60;
// Jam hadir dinas per hari ISO (1 = Senin … 7 = Minggu), dalam menit sejak 00.00 Wita.
export const JAM_DINAS = { 1: [450, 1020], 2: [450, 1020], 3: [450, 1020], 4: [450, 1020], 5: [450, 660] };
// Admin RK dihitung sebagai bagian dari Staf Protokol.
export const PERAN_DIHITUNG = ["staf", "admin_rk", "pramu_tamu", "timkom"];
export const UNIT = { staf: "staf", admin_rk: "staf", pramu_tamu: "pramu_tamu", timkom: "timkom" };
export const unitPeran = (role) => UNIT[role] || role;

// Penanda menurut jam kerja nyata per minggu, ketat pada standar 37,5 jam:
// Wajar sampai 37,5 jam, Perlu perhatian di atas 37,5 s.d. di bawah 45,
// Berlebih 45 ke atas (120%).
export const BATAS = { perhatian: 37.5, berlebih: 45 };
export const LABEL_PENANDA = {
  wajar: "Wajar",
  perhatian: "Perlu perhatian",
  berlebih: "Berlebih",
};

const menit = (j) => {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(String(j || ""));
  return m ? +m[1] * 60 + +m[2] : null;
};
const JAM = 3600000;
const WITA = 8 * JAM;

/** Jendela kerja satu penugasan: { awal, akhir } dalam epoch ms, atau null. */
export function jendelaPenugasan(ev) {
  const a = epochMulai(ev);
  if (Number.isNaN(a)) return null;
  const m1 = menit(ev.jam), m2 = menit(ev.jamSelesai);
  let durasi = 60;
  if (m2 != null && m2 > m1) durasi = m2 - m1;
  else if (m2 != null && m2 < m1 && m1 >= 18 * 60) durasi = m2 + 1440 - m1;   // lewat tengah malam
  return { awal: a - PERSIAPAN_MENIT * 60000, akhir: a + durasi * 60000 + PERSIAPAN_MENIT * 60000 };
}

/** Hari ISO (1–7) untuk tanggal "YYYY-MM-DD". */
const hariIso = (tgl) => { const d = new Date(tgl + "T00:00:00Z").getUTCDay(); return d === 0 ? 7 : d; };
const tglWita = (epoch) => new Date(epoch + WITA).toISOString().slice(0, 10);
const tambahHari = (tgl, n) => new Date(Date.parse(tgl + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

/** Jam (desimal) di dalam jam dinas pada rentang [awal, akhir). */
export function jamDalamDinas(awal, akhir) {
  let total = 0;
  for (let t = tglWita(awal), batas = tglWita(akhir); t <= batas; t = tambahHari(t, 1)) {
    const dinas = JAM_DINAS[hariIso(t)];
    if (!dinas || hariLibur(t)) continue;
    const nol = Date.parse(t + "T00:00:00+08:00");
    const lo = Math.max(awal, nol + dinas[0] * 60000), hi = Math.min(akhir, nol + dinas[1] * 60000);
    if (hi > lo) total += (hi - lo) / JAM;
  }
  return total;
}

/** Rincian satu penugasan: { jam, luar } dalam jam desimal, atau null. */
export function hitungPenugasan(ev) {
  const w = jendelaPenugasan(ev);
  if (!w) return null;
  const jam = (w.akhir - w.awal) / JAM;
  return { jam, luar: Math.max(0, jam - jamDalamDinas(w.awal, w.akhir)), awal: w.awal, akhir: w.akhir };
}

/** Jumlah minggu kerja (hari Senin–Jumat yang bukan hari libur ÷ 5) dari tanggal `dari` sampai `sampai` (inklusif). */
export function mingguKerjaRentang(dari, sampai) {
  let n = 0;
  for (let t = dari; t <= sampai; t = tambahHari(t, 1)) if (hariIso(t) <= 5 && !hariLibur(t)) n++;
  return n / 5;
}

/** { dari, sampai } satu bulan "YYYY-MM". */
export const rentangBulan = (bulan) => ({ dari: bulan + "-01", sampai: tambahHari(tambahHari(bulan + "-28", 4).slice(0, 7) + "-01", -1) });
const lebihAwal = (a, b) => (b && b < a ? b : a);

/** Minggu kerja dalam bulan "YYYY-MM", dipotong sampai `hariIni`. */
export function mingguKerja(bulan, hariIni) {
  const { dari, sampai } = rentangBulan(bulan);
  return mingguKerjaRentang(dari, lebihAwal(sampai, hariIni));
}

/** Penanda menurut jam kerja nyata per minggu. */
export function penanda(kerjaPerMinggu) {
  if (kerjaPerMinggu >= BATAS.berlebih) return "berlebih";
  if (kerjaPerMinggu > BATAS.perhatian) return "perhatian";
  return "wajar";
}

/** Personel yang jam kerjanya dihitung: peran pelaksana yang akunnya aktif. */
const personel = (users) => (users || []).filter((u) => u && !u.disabled && PERAN_DIHITUNG.includes(u.role));

/**
 * Bulan pertama yang memuat penugasan personel terhitung ("YYYY-MM"), atau null.
 * Bulan-bulan sebelumnya tidak ikut dihitung: penugasannya belum dicatat di
 * aplikasi, sehingga rata-rata per minggu akan tampak lebih ringan dari nyatanya.
 */
export function bulanAwalData(events, users) {
  const kenal = new Set(personel(users).map((u) => u.username));
  let awal = null;
  for (const ev of events || []) {
    if (!ev || ev.alur !== "disetujui" || !ev.tanggal || (awal && ev.tanggal.slice(0, 7) >= awal)) continue;
    if ((ev.personil || []).some((un) => kenal.has(un)) && hitungPenugasan(ev)) awal = ev.tanggal.slice(0, 7);
  }
  return awal;
}

/**
 * Rekap satu periode { dari, sampai } ("YYYY-MM-DD", inklusif) per orang.
 * Hanya agenda disetujui yang sudah lewat sampai `hariIni` (Wita).
 * Mengembalikan { dari, sampai, minggu, orang: [...], tim } — `dari`/`sampai`
 * adalah rentang yang benar-benar dihitung; orang diurutkan dari jam di luar
 * jam dinas terbanyak. Tanpa hari kerja (minggu 0) angka per minggu dan
 * penandanya null, karena tidak ada pembaginya.
 */
export function rekapPeriode(events, users, periode, hariIni) {
  const awal = bulanAwalData(events, users);
  const dari = awal && periode.dari < awal + "-01" ? awal + "-01" : periode.dari;
  const sampai = lebihAwal(periode.sampai, hariIni);
  const minggu = awal ? mingguKerjaRentang(dari, sampai) : 0;
  const per = new Map(personel(users).map((u) => [u.username, { user: u, penugasan: [], jam: 0, luar: 0 }]));
  for (const ev of events || []) {
    if (!ev || ev.alur !== "disetujui" || !ev.tanggal || ev.tanggal < dari || ev.tanggal > sampai) continue;
    const h = hitungPenugasan(ev);
    if (!h) continue;
    for (const un of new Set(ev.personil || [])) {
      const o = per.get(un);
      if (!o) continue;
      o.penugasan.push({ ev, ...h });
      o.jam += h.jam; o.luar += h.luar;
    }
  }
  const orang = [...per.values()].map((o) => {
    const luarMinggu = minggu ? o.luar / minggu : null;
    const kerjaMinggu = minggu ? HADIR_MINGGU + luarMinggu : null;
    return {
      ...o,
      jumlah: o.penugasan.length,
      luarMinggu,
      kerjaMinggu,
      lebihMinggu: minggu ? kerjaMinggu - STANDAR_MINGGU : null,
      kerjaTotal: HADIR_MINGGU * minggu + o.luar,
      penanda: minggu ? penanda(kerjaMinggu) : null,
      penugasan: o.penugasan.sort((a, b) => a.awal - b.awal),
    };
  }).sort((a, b) => b.luar - a.luar || b.jam - a.jam);
  return { dari, sampai, minggu, orang, tim: rataTim(orang) };
}

/** Rata-rata dan jumlah penanda sekelompok orang hasil rekapPeriode. */
export function rataTim(orang) {
  const n = orang.length || 1;
  const rata = (f) => orang.reduce((s, o) => s + f(o), 0) / n;
  const adaMinggu = orang.length > 0 && orang[0].kerjaMinggu != null;
  return {
    rataJumlah: rata((o) => o.jumlah),
    rataJam: rata((o) => o.jam),
    rataLuar: rata((o) => o.luar),
    rataKerjaTotal: rata((o) => o.kerjaTotal),
    rataKerjaMinggu: adaMinggu ? rata((o) => o.kerjaMinggu) : null,
    berlebih: orang.filter((o) => o.penanda === "berlebih").length,
    perhatian: orang.filter((o) => o.penanda === "perhatian").length,
    wajar: orang.filter((o) => o.penanda === "wajar").length,
  };
}

/** Rekap satu bulan "YYYY-MM". */
export const rekapBulan = (events, users, bulan, hariIni) => ({ bulan, ...rekapPeriode(events, users, rentangBulan(bulan), hariIni) });

/** Rekap tiap bulan di dalam rentang terhitung sebuah rekapPeriode (bulan tepi dipotong). */
export function rekapPerBulan(events, users, { dari, sampai }, hariIni) {
  if (dari > sampai) return [];
  return daftarBulan(dari.slice(0, 7), sampai.slice(0, 7)).map((bulan) => {
    const b = rentangBulan(bulan);
    return { bulan, ...rekapPeriode(events, users, { dari: b.dari < dari ? dari : b.dari, sampai: lebihAwal(b.sampai, sampai) }, hariIni) };
  });
}

/** Daftar "YYYY-MM" dari `dari` sampai `sampai` (inklusif). */
export function daftarBulan(dari, sampai) {
  const out = [];
  let [y, m] = dari.split("-").map(Number);
  const [y2, m2] = sampai.split("-").map(Number);
  while (y < y2 || (y === y2 && m <= m2)) { out.push(y + "-" + String(m).padStart(2, "0")); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
