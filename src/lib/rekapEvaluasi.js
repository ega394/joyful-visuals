/**
 * src/lib/rekapEvaluasi.js — CPI tim pada menu Rekap Evaluasi Kinerja.
 *
 * Skor satu kegiatan = rata-rata skor para pengisinya. Tim Komdok mengisi lima
 * angka (s0..s4). Petugas protokol menjawab fakta (lib/standarProtokol.js):
 * "ya" = 100, "tidak" = 0; "di luar kendali" dan "tidak berlaku" tidak ikut
 * dirata-rata. Evaluasi protokol lama diterjemahkan ke fakta yang sama supaya
 * trennya tidak melompat hanya karena formulirnya berganti.
 */
import { faktaEvaluasi } from "./standarProtokol.js";
import { bacaEvaluasi } from "./indikatorKinerja.js";

export const KRITERIA = {
  Protokol: ["Petugas hadir sebelum acara", "Tata tempat", "Susunan acara dan penghormatan"],
  Komdok: ["Tangkapan foto/video", "Koordinasi protokol", "Kesiapan peralatan", "Kecepatan publikasi", "Kelayakan dokumentasi"],
};

const rata = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const ada = (n) => n !== null;

/** Skor per kriteria dari satu evaluasi; null = tidak dinilai. */
export function skorEvaluasi(v) {
  if (v.tipe === "Komdok") return KRITERIA.Komdok.map((_, k) => v["s" + k] ?? 60);
  const f = faktaEvaluasi(v);
  // Formulir lama belum menanyakan kehadiran petugas: faktanya "tb".
  return ["hadir", "tempat", "upacara"].map((k) => (f[k] === "ya" ? 100 : f[k] === "tidak" ? 0 : null));
}

/** CPI kegiatan `events`. `tim`: "Protokol" | "Komdok" | null (semua). null bila belum ada data. */
export function hitungCPI(events, tim, now = new Date()) {
  const records = (events || []).map((e) => {
    const isi = Object.values(bacaEvaluasi(e)).filter((v) => v && v.submitted && (!tim || (v.tipe || "Protokol") === tim));
    const skor = isi.map(skorEvaluasi).filter((s) => s.some(ada));
    if (!skor.length) return null;
    return {
      date: new Date(e.tanggal), eventName: e.namaAcara, eventId: e.id, evalCount: isi.length,
      tipe: [...new Set(isi.map((v) => v.tipe || "Protokol"))].join(" + "),
      skor: rata(skor.map((s) => rata(s.filter(ada)))),
      scores: tim ? KRITERIA[tim].map((_, k) => rata(skor.map((s) => s[k]).filter(ada))) : [],
    };
  }).filter(Boolean).sort((a, b) => a.date - b.date);
  if (!records.length) return null;

  const eventScores = records.map((r) => r.skor);
  const weights = records.map((r) => Math.exp(-0.08 * ((now - r.date) / (1000 * 60 * 60 * 24 * 30.44))));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const WPS = weights.reduce((a, w, i) => a + w * eventScores[i], 0) / wSum;

  const mean = rata(eventScores);
  const stdDev = Math.sqrt(rata(eventScores.map((s) => (s - mean) ** 2)));
  const CS = Math.max(0, 100 * (1 - (mean > 0 ? stdDev / mean : 0)));

  let trendScore = 50;
  if (records.length >= 3) {
    const xMean = (records.length - 1) / 2;
    const num = eventScores.reduce((a, y, x) => a + (x - xMean) * (y - mean), 0);
    const den = eventScores.reduce((a, _, x) => a + (x - xMean) ** 2, 0);
    trendScore = Math.min(100, Math.max(0, 50 + (num / den) * 2.5));
  }

  const CPI = Math.round(0.60 * WPS + 0.25 * CS + 0.15 * trendScore);
  const kriteriaScores = (tim ? KRITERIA[tim] : []).map((_, k) => {
    const isi = records.map((r, i) => [r.scores[k], weights[i]]).filter(([n]) => ada(n));
    return isi.length ? Math.round(isi.reduce((a, [n, w]) => a + n * w, 0) / isi.reduce((a, [, w]) => a + w, 0)) : null;
  });
  const [grade, gradeColor, gradeBg] = CPI >= 85 ? ["A", "#065F46", "#D1FAE5"] : CPI >= 70 ? ["B", "#1D4ED8", "#DBEAFE"]
    : CPI >= 55 ? ["C", "#D97706", "#FEF3C7"] : CPI >= 40 ? ["D", "#B45309", "#FEF9C3"] : ["E", "#991B1B", "#FEE2E2"];
  return {
    records, eventScores, WPS: Math.round(WPS), CS: Math.round(CS), trendScore: Math.round(trendScore), CPI, grade, gradeColor, gradeBg,
    kriteriaScores, stdDev: Math.round(stdDev), trend: trendScore > 60 ? "naik" : trendScore < 40 ? "turun" : "stabil",
  };
}
