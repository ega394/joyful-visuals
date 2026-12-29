/**
 * src/lib/statusDisposisi.js — status WA otomatis disposisi kehadiran.
 *
 * Satu salinan bersama untuk seluruh kartu agenda: saklar kirim otomatis,
 * daftar sebutan di Buku Pejabat (tanpa nomor), dan kiriman 14 hari
 * terakhir menurut rujukan wa_log (api/_disposisi.js, op=disposisi_status).
 */
import { useSyncExternalStore } from "react";
import { sesiFetch } from "../roomAuth";
import { pejabatPerwakilan } from "./sebutan.js";
import { epochAkhir } from "./zona.js";
import { jawabanWawali, keadaanKehadiran } from "./jejakKehadiran.js";
import { normalSebutan, tugasTerusan, kabarDariLog, kabarDariJejak, jawabanPejabat, JEDA_BAWAAN_MENIT } from "./teruskanDisposisi.js";

let keadaan = { dimuat: false, otomatis: false, jeda: JEDA_BAWAAN_MENIT, buku: [], kiriman: [], jawaban: [] };
const pendengar = new Set();
const kabari = () => pendengar.forEach((f) => f());

export const bacaStatus = () => keadaan;

// Aplikasi sering dibuka-tutup; status yang baru dimuat tidak diminta ulang.
let terakhir = 0;
export const segarkanBilaBasi = (umurMs = 90000) => (Date.now() - terakhir >= umurMs ? segarkanStatus() : Promise.resolve());

/** `sapu`: minta peladen pasti menyapu antrean (dipakai tepat sesudah masa tenang). */
export async function segarkanStatus({ sapu = false } = {}) {
  terakhir = Date.now();
  try {
    const r = await sesiFetch("/api/whatsapp?op=disposisi_status" + (sapu ? "&sapu=1" : ""));
    if (!r.ok) return;
    const d = await r.json();
    keadaan = { dimuat: true, otomatis: !!d.otomatis, jeda: Number.isFinite(d.jeda_menit) ? d.jeda_menit : JEDA_BAWAAN_MENIT,
      buku: Array.isArray(d.buku) ? d.buku : [], kiriman: Array.isArray(d.kiriman) ? d.kiriman : [],
      jawaban: Array.isArray(d.jawaban) ? d.jawaban : [] };
    kabari();
  } catch { /* luring: status lama tetap dipakai */ }
}

/**
 * Kegiatan `ev` akan dihapus: bila pernah diwakilkan, minta peladen
 * mengabari pejabat yang sudah menerima penunjukan SEBELUM barisnya hilang.
 * Selalu selesai (paling lama 12 detik) supaya penghapusan tetap berjalan.
 */
export function kabarAcaraBatal(ev) {
  const pernahDiwakilkan = !!ev && ev.alur === "disetujui" &&
    (ev.timeline || []).some((t) => /^(wk|wwk)_(diwakilkan|ganti_wakil|diteruskan)$/.test(String((t && t.action) || "")));
  if (!pernahDiwakilkan) return Promise.resolve();
  return sesiFetch("/api/whatsapp?op=disposisi_kirim", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: ev.id, batal: true }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
  }).then(() => segarkanStatus()).catch(() => {});
}

/**
 * Minta peladen mengabari pejabat untuk agenda `id`. Biasanya peladen
 * menunda sampai masa tenang lewat (jawaban `tunda`); perangkat ini lalu
 * menyegarkan status — yang sekaligus menyapu antrean — sesudah waktunya.
 * `segera` melewati masa tenang (tombol "Coba lagi" Sespri).
 */
export async function kirimOtomatis(id, { segera = false } = {}) {
  try {
    const r = await sesiFetch("/api/whatsapp?op=disposisi_kirim", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, segera }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.tunda) setTimeout(() => segarkanStatus({ sapu: true }), Math.max(0, d.tunda - Date.now()) + 4000);
    await segarkanStatus();
    return r.ok ? d : { error: d.error || "HTTP " + r.status };
  } catch (e) {
    return { error: (e && e.message) || "Jaringan bermasalah" };
  }
}

export function useStatusDisposisi() {
  return useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, bacaStatus, bacaStatus);
}

/** Sebutan pejabat aktif di Buku Pejabat (untuk pilihan perwakilan). */
export const sebutanBuku = () => keadaan.buku.map((b) => b.sebutan);
/** Pilihan perwakilan: isi Buku Pejabat, atau daftar bawaan bila buku kosong/belum termuat. */
export const pilihanPerwakilan = () => { const b = sebutanBuku(); return b.length ? b : pejabatPerwakilan(); };

const KODE_SAMPAI = ["dibaca", "sampai", "terkirim"];
const kodeKiriman = (state) => {
  const s = String(state || "").toLowerCase();
  return ["read", "dibaca"].includes(s) ? "dibaca" : ["delivered", "received", "diterima"].includes(s) ? "sampai" : "terkirim";
};

/**
 * Kabar disposisi satu agenda untuk satu pimpinan (tugasTerusan), masing-
 * masing dengan `kode`:
 *   "dibaca" | "sampai" | "terkirim" — WA otomatis sampai;  "manual" — diteruskan Sespri
 *   "tenang"      — menunggu masa tenang (sampai `tenangPada`)
 *   "gagal"       — WA otomatis terakhir gagal
 *   "menunggu"    — masa tenang lewat, nomor ada, menunggu disapu peladen
 *   "tanpa_nomor" — pejabat belum bernomor di Buku Pejabat
 *   "mati"        — kirim otomatis dimatikan
 * `otomatisOk` / `selesai` seperti namanya. Penunjukan juga membawa
 * `jawaban` konfirmasi pejabat ({ jawaban: "hadir"|"lain", keterangan, waktu }) atau null.
 */
export function kabarAgenda(ev, pim, st = keadaan, sekarang = Date.now()) {
  const rows = st.kiriman.filter((r) => String(r.rujukan || "").startsWith("dsp:" + ev.id + ":" + pim + ":"));
  const kabar = [...kabarDariLog(rows, ev.id, pim), ...kabarDariJejak(ev, pim)];
  const tugas = tugasTerusan(ev, pim, { kabar, jedaMs: (st.jeda || 0) * 60000 });
  return tugas.map((t) => {
    let kode;
    if (t.selesai) kode = t.selesai.sumber === "manual" ? "manual" : kodeKiriman(t.selesai.state);
    else if (!st.otomatis) kode = "mati";
    else if (t.tenangPada > sekarang) kode = "tenang";
    else {
      const akhir = rows.filter((r) => r.rujukan === t.rujukan).pop();
      const n = normalSebutan(t.ke);
      kode = akhir && !akhir.berhasil ? "gagal"
        : st.buku.some((b) => normalSebutan(b.sebutan) === n && b.ada_nomor) ? "menunggu" : "tanpa_nomor";
    }
    const jawaban = t.jenis === "penunjukan" ? jawabanPejabat(st.jawaban || [], ev.id, pim, t.ke, kabar) : null;
    return { ...t, pim, kode, otomatisOk: KODE_SAMPAI.includes(kode), selesai: t.selesai, waktu: t.selesai ? t.selesai.at : null, jawaban };
  });
}

/** Kabar penunjukan yang sedang berlaku (butir kabarAgenda) untuk pejabat yang mewakili `pim`; undefined bila tidak ada. */
export const kabarPenunjukan = (ev, pim, st = keadaan, sekarang = Date.now()) => kabarAgenda(ev, pim, st, sekarang).find((t) => t.jenis === "penunjukan");

// Jawaban Wakil Wali Kota atas disposisi Wali Kota, dalam bentuk yang sama dengan jawaban pejabat.
// Bila beliau menunjuk pejabat dan pejabat itu sudah menjawab, jawaban pejabatnya yang dikabarkan.
function barisWawali(ev, st, sekarang) {
  const w = jawabanWawali(ev);
  if (!w || !w.status || (w.status === "diwakilkan" && !w.wakil)) return [];
  const ke = "Wakil Wali Kota", dasar = { ev, ke, keterangan: "", waktu: w.waktu || new Date(0).toISOString() };
  if (w.status === "hadir") return [{ ...dasar, jawaban: "hadir" }];
  if (w.status === "tidak_hadir") return [{ ...dasar, jawaban: "lain", judul: ke + " tidak bisa hadir" }];
  const jp = kabarPenunjukan(ev, "wwk", st, sekarang)?.jawaban;
  if (jp) return [{ ev, ke: w.wakil, ...jp, jawaban: jp.jawaban === "hadir" ? "hadir" : "wakil", judul: w.wakil + (jp.jawaban === "hadir" ? " siap hadir" : " memberi keterangan") }];
  return [{ ...dasar, jawaban: "wakil", judul: ke + " menunjuk " + w.wakil }];
}

/**
 * Jawaban atas disposisi `pim` untuk agenda yang belum lewat, terbaru dulu:
 * [{ ev, ke, jawaban, keterangan, waktu, judul? }].
 * jawaban: "hadir" | "lain" (perlu keputusan lagi) | "wakil" (urusan pejabat yang ditunjuk Wakil Wali Kota; cukup diketahui).
 */
export function jawabanDisposisi(events, pim, st = keadaan, sekarang = Date.now()) {
  if (!pim) return [];
  return (events || [])
    .filter((ev) => ev.alur === "disetujui" && keadaanKehadiran(ev, pim).wakil && !(epochAkhir(ev) < sekarang))
    .flatMap((ev) => pim === "wk" && ev.delegasiKeWWK ? barisWawali(ev, st, sekarang) : !st.jawaban.length ? [] : kabarAgenda(ev, pim, st, sekarang).filter((t) => t.jawaban).map((t) => ({ ev, ke: t.ke, ...t.jawaban })))
    .sort((a, b) => Date.parse(b.waktu) - Date.parse(a.waktu));
}

/** Banyaknya jawaban sesudah `sejak` (ISO). Hanya memicu gambar ulang bila angkanya berubah. */
export function useJawabanBaru(events, pim, sejak) {
  const hitung = () => (pim ? jawabanDisposisi(events, pim).filter((j) => !(Date.parse(j.waktu) <= Date.parse(sejak || ""))).length : 0);
  return useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, hitung, hitung);
}

/** Banyaknya acara yang perlu keputusan lagi: pejabatnya memberi keterangan, atau Wakil Wali Kota tidak bisa hadir. */
export function useJumlahKeterangan(events, pim) {
  const hitung = () => (pim ? jawabanDisposisi(events, pim).filter((j) => j.jawaban === "lain").length : 0);
  return useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, hitung, hitung);
}

/** Tautan konfirmasi untuk WA yang diteruskan manual oleh Sespri ("" bila belum tersedia). */
export async function ambilTautanKonfirmasi(id, pim, ke) {
  try {
    const r = await sesiFetch("/api/whatsapp?op=disposisi_tautan&id=" + encodeURIComponent(id) + "&pim=" + pim + "&ke=" + encodeURIComponent(ke));
    const d = await r.json().catch(() => ({}));
    return r.ok && d.tautan ? d.tautan : "";
  } catch { return ""; }
}
