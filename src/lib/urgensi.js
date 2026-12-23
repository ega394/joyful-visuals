/**
 * src/lib/urgensi.js — tingkat urgensi dan batas waktu keputusan (JT-02).
 *
 *  Tingkat    jarak pengajuan → jam mulai     Kasubbag      Kabag
 *  Biasa      lebih dari 48 jam               4 jam kerja   4 jam kerja
 *  Mendesak   12–48 jam, atau sisa jam        2 jam         2 jam
 *             kerja sebelum acara < 8 jam
 *  Segera     kurang dari 12 jam              boleh dilewati  1 jam
 *
 * Batas Biasa dihitung dalam jam kerja, sisanya jam kalender. Waktu tiap meja
 * dihitung sejak permintaan sampai di meja itu; pada tingkat segera, satu jam
 * dihitung sejak pengajuan karena telaah Kasubbag boleh dilewati.
 */
import { epochMulai } from "./zona.js";
import { JAM_DINAS } from "./jamKerja.js";
import { hariLibur } from "./hariLibur.js";

const JAM = 3600000, MENIT = 60000, WITA = 8 * JAM, HARI = 24 * JAM;
export const AMBIL_ALIH_JAM = 1;

/** Jendela jam kerja pada hari (WITA) yang memuat `t`, atau null bila libur. */
function jendela(t) {
  const awalHari = Math.floor((t + WITA) / HARI) * HARI - WITA;
  const d = new Date(awalHari + WITA);
  const j = JAM_DINAS[d.getUTCDay()];
  if (!j || hariLibur(d.toISOString().slice(0, 10))) return { awalHari };
  return { awalHari, buka: awalHari + j[0] * MENIT, tutup: awalHari + j[1] * MENIT };
}

/** Jumlah jam kerja di antara dua saat (epoch ms). */
export function jamKerjaAntara(a, b) {
  let n = 0;
  for (let t = a; t < b;) {
    const w = jendela(t);
    if (w.buka) n += Math.max(0, Math.min(b, w.tutup) - Math.max(a, w.buka));
    t = w.awalHari + HARI;
  }
  return n / JAM;
}

/** Saat setelah `jam` jam kerja berlalu sejak `a`. */
export function tambahJamKerja(a, jam) {
  let sisa = jam * JAM;
  for (let t = a, i = 0; i < 60; i++) {
    const w = jendela(t);
    if (w.buka) {
      const mulai = Math.max(t, w.buka);
      if (w.tutup - mulai >= sisa) return mulai + sisa;
      sisa -= Math.max(0, w.tutup - mulai);
    }
    t = w.awalHari + HARI;
  }
  return a + jam * JAM;
}

/** Saat paling lambat yang masih menyisakan `jam` jam kerja sebelum `b`. */
export function kurangiJamKerja(b, jam) {
  let sisa = jam * JAM;
  for (let t = b, i = 0; i < 60; i++) {
    const w = jendela(t);
    if (w.buka) {
      const akhir = Math.min(t, w.tutup);
      if (akhir - w.buka >= sisa) return akhir - sisa;
      sisa -= Math.max(0, akhir - w.buka);
    }
    t = w.awalHari - 1;
  }
  return b - jam * JAM;
}

/** Akhir (24.00 WITA) hari kerja ke-`n` sesudah hari yang memuat `t`. */
export function akhirHariKerjaKe(t, n) {
  let akhir = t;
  for (let i = 0, ke = -1; i < 60 && ke < n; i++) {
    const w = jendela(akhir);
    // Hari acaranya sendiri tidak dihitung, hari kerja maupun libur.
    if (ke < 0) ke = 0; else if (w.buka) ke++;
    akhir = w.awalHari + HARI;
  }
  return akhir;
}

export function tingkatUrgensi(diajukan, mulai) {
  const jarak = (mulai - diajukan) / JAM;
  if (jarak < 12) return "segera";
  if (jarak <= 48 || jamKerjaAntara(diajukan, mulai) < 8) return "mendesak";
  return "biasa";
}

function terakhir(ev, aksi) {
  let t = NaN;
  for (const e of Array.isArray(ev.timeline) ? ev.timeline : []) {
    if (e && aksi.includes(e.action)) { const at = Date.parse(e.at); if (!Number.isNaN(at)) t = at; }
  }
  return t;
}

const JALUR = {
  jadwal: { kolom: "alur", ajukan: ["submit", "resubmit", "recall_published"], keKasubbag: ["submit", "resubmit", "recall_by_kabag", "recall_published"], keKabag: ["forward_to_kabag", "dipulihkan"] },
  usulan: { kolom: "alurEdit", ajukan: ["usulan_edit_diajukan"], keKasubbag: ["usulan_edit_diajukan"], keKabag: ["usulan_edit_ke_kabag"] },
  batal: { kolom: "alurHapus", ajukan: ["batal_diajukan"], keKasubbag: ["batal_diajukan"], keKabag: ["batal_diteruskan"] },
};

/**
 * Urgensi permintaan yang sedang menunggu pada `ev`. `jenis`: jadwal | usulan
 * | batal. null bila tidak sedang menunggu, jamnya belum diisi, atau waktu
 * pengajuannya tidak tercatat (data lama).
 */
export function urgensi(ev, jenis = "jadwal", sekarang = Date.now()) {
  const j = JALUR[jenis];
  const meja = ev && ev[j.kolom];
  if (meja !== "menunggu_kasubbag" && meja !== "menunggu_kabag") return null;
  const mulai = epochMulai(ev);
  let diajukan = terakhir(ev, j.ajukan);
  const diMeja = terakhir(ev, meja === "menunggu_kabag" ? j.keKabag : j.keKasubbag);
  if (Number.isNaN(diajukan)) diajukan = diMeja;
  if (Number.isNaN(mulai) || Number.isNaN(diajukan)) return null;
  const sejak = Number.isNaN(diMeja) ? diajukan : diMeja;
  const tingkat = tingkatUrgensi(diajukan, mulai);
  const tenggat = tingkat === "biasa" ? tambahJamKerja(sejak, 4) : tingkat === "mendesak" ? sejak + 2 * JAM : diajukan + JAM;
  return {
    tingkat, meja, tenggat, lewat: sekarang > tenggat,
    // Kabag boleh mengambil alih telaah Kasubbag.
    ambilAlih: meja === "menunggu_kasubbag" && (tingkat === "segera" || (tingkat === "mendesak" && sekarang - sejak >= AMBIL_ALIH_JAM * JAM)),
  };
}

/** Tingkat tertinggi dari semua permintaan yang sedang menunggu di meja Kasubbag. */
export const bolehDiambilAlih = (ev, sekarang) => Object.keys(JALUR).some((j) => urgensi(ev, j, sekarang)?.ambilAlih);
