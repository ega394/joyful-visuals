/**
 * src/lib/beritaInstagram.js — mencocokkan postingan @humas_tarakan dengan agenda
 *
 * Dipakai IKU 3: berita kegiatan selesai saat TERBIT di akun resmi.
 *
 * Urutan bukti, dari yang paling kuat:
 *  1. Pilihan manual Kasubbag Komdokpim/Kabag (`ev.beritaTerbit`) — selalu menang.
 *  2. Teks postingan memuat caption yang disetujui di aplikasi (`captionBerita`):
 *     tim biasanya mengunggah caption itulah.
 *  3. Nama acara (dan lokasi/penyelenggara) muncul di teks postingan. Caption
 *     Humas biasanya menulis tanggal acaranya, mis. "Rabu (30/9/2026)": tanggal
 *     yang sama menguatkan kecocokan, tanggal yang berbeda membatalkan
 *     penautan otomatisnya.
 * Hanya postingan yang terbit sejak 2 jam sebelum acara sampai 7 hari
 * sesudahnya yang dipertimbangkan. Postingan yang pernah ditandai "bukan
 * ini" (`ev.beritaTolak`) dilewati.
 *
 * Keputusan Kabag (23 Desember 2026): postingan yang mirip langsung ditautkan
 * tanpa menunggu dipilih, sekalipun kemiripannya hanya 10 persen. Skor ≥ YAKIN
 * → ditautkan otomatis; di bawah KUAT ditandai beserta persentasenya supaya
 * mudah diperiksa. Yang tetap hanya menjadi kandidat (skor TAHAN): postingan
 * yang menyebut tanggal lain, yang hanya menyebut pimpinan lain, dan yang tidak
 * memuat satu pun kata dari nama acaranya.
 */
import { epochMulai } from "./zona.js";

export const KUAT = 0.6;
export const YAKIN = 0.095;   // 10 persen sesudah dibulatkan, seperti yang ditampilkan
export const KANDIDAT = 0.05;
const TAHAN = 0.09;
// Satu berita untuk dua acara: hampir seluruh nama acara kedua harus tertulis.
const BERSAMA = 0.8;
const SEBELUM_MS = 2 * 3600000;
const SESUDAH_MS = 7 * 86400000;

const KATA_UMUM = new Set((
  "dan yang di ke dari untuk dengan pada dalam ini itu atau juga akan oleh sebagai telah sudah " +
  "para bagi serta tersebut adalah kami kita mereka saat secara agar dapat lebih tahun hari " +
  "kota tarakan pemkot pemerintah wali wakil walikota bapak ibu acara kegiatan dr kes hj " +
  "menghadiri hadiri mengikuti ikuti menerima memberikan menyampaikan melaksanakan dilaksanakan pelaksanaan sekaligus tingkat " +
  "the of and in at sdr selaku bersama dalam rangka kalimantan utara kaltara"
).split(" "));

/** Kata bermakna dari sebuah teks (huruf kecil, tanpa tanda baca/tautan/tagar). */
export function kataKunci(teks) {
  return new Set(String(teks || "")
    .toLowerCase()
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#@]\w+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((k) => k.length >= 3 && !KATA_UMUM.has(k) && !/^20\d\d$/.test(k)));
}

/** Bentuk dasar kasar: "peresmian", "meresmikan", dan "diresmikan" → "resmi". */
export function akarKata(k) {
  let s = k;
  const akhir = /(nya|kan|an|i)$/.exec(s);
  if (akhir && s.length - akhir[0].length >= 5) s = s.slice(0, -akhir[0].length);
  const a = /^(meng|peng|meny|peny|mem|pem|men|pen|ber|ter|per(?=[^aiueo])|me|pe|di)/.exec(s);
  if (a && s.length - a[0].length >= 4) s = (/ny$/.test(a[0]) ? "s" : "") + s.slice(a[0].length);
  return s.length > 4 ? s.replace(/k$/, "") : s;   // "melantik" = "pelanti(kan)"
}
// Teks yang sama dibandingkan berkali-kali (satu tahun = ribuan pasangan), jadi
// hasilnya diingat.
const ingatan = new Map();
function akar(teks) {
  const t = String(teks || "");
  let s = ingatan.get(t);
  if (!s) {
    if (ingatan.size > 5000) ingatan.clear();
    ingatan.set(t, s = new Set([...kataKunci(t)].map(akarKata)));
  }
  return s;
}

// Berapa kata `a` yang muncul di `b`, dan bagiannya (0–1).
const jumlahSama = (a, b) => { let n = 0; for (const k of a) if (b.has(k)) n++; return n; };
const cakupan = (a, b) => (a.size ? jumlahSama(a, b) / a.size : 0);

/** Tanggal acara (YYYY-MM-DD) yang tertulis di caption: (30/9/2026), 30-9-26, atau (30/9). */
export function tanggalDiCaption(teks, tahun) {
  const out = new Set();
  const catat = (h, b, y) => { if (h >= 1 && h <= 31 && b >= 1 && b <= 12) out.add(`${y}-${String(b).padStart(2, "0")}-${String(h).padStart(2, "0")}`); };
  for (const m of String(teks || "").matchAll(/(?<![\d/])(\d{1,2})\s?[/.-]\s?(\d{1,2})\s?[/.-]\s?(20\d{2}|\d{2})(?![\d/])/g)) catat(+m[1], +m[2], m[3].length === 2 ? "20" + m[3] : m[3]);
  for (const m of String(teks || "").matchAll(/\((\d{1,2})\/(\d{1,2})\)/g)) catat(+m[1], +m[2], tahun);
  return out;
}

/**
 * Caption menyebut Wali Kota atau Wakil Wali Kota sebagai pelaku. Sebutan pada
 * "mewakili Wali Kota", "Wali Kota … diwakili", dan "sambutan Wali Kota …
 * dibacakan" tidak dianggap bukti kehadiran.
 */
export function menyebutPimpinan(teks) {
  const s = String(teks || "").toLowerCase()
    .replace(/(mewakili|atas nama|a\.n\.)\s+((bapak|plt\.?|pj\.?)\s+)?(wakil\s+)?wali\s?kota/g, " ")
    .replace(/(wakil\s+)?wali\s?kota(?:(?!wali\s?kota|gubernur|menteri)[^\n]){0,80}?(diwakili|dibacakan)/g, " ");
  return /wali\s?kota|wawali/.test(s);
}

/** Caption hanya menyebut pimpinan yang tidak menghadiri acara ini. */
function pimpinanBerbeda(ev, teks) {
  const s = String(teks || "").toLowerCase(), wakil = /wakil\s+wali\s?kota|wawali/g;
  const adaWakil = wakil.test(s), adaWali = /wali\s?kota/.test(s.replace(wakil, " "));
  const wk = ev.statusWK === "hadir", wwk = ev.statusWWK === "hadir";
  return (wk && !wwk && adaWakil && !adaWali) || (wwk && !wk && adaWali && !adaWakil);
}

export function skorKecocokan(ev, post) {
  const isi = akar(post.caption);
  if (!isi.size) return 0;
  const cap = cakupan(akar(ev.captionBerita), isi);
  const kataNama = akar(ev.namaAcara), sama = jumlahSama(kataNama, isi);
  const nama = cakupan(kataNama, isi);
  const tambahan = [ev.lokasi, ev.penyelenggara].some((t) => {
    const k = akar(t);
    return k.size && cakupan(k, isi) >= 0.5;
  }) ? 0.1 : 0;
  let skor = Math.min(1, Math.max(cap, nama * 0.9) + tambahan);
  if (cap < 0.9 && pimpinanBerbeda(ev, post.caption)) skor = Math.min(skor, TAHAN);
  if (!sama && cap < YAKIN) skor = Math.min(skor, TAHAN);   // hanya tempatnya yang sama
  const tgl = tanggalDiCaption(post.caption, String(ev.tanggal || "").slice(0, 4));
  if (cap >= 0.9) return skor;
  if (!tgl.size) return skor;
  if (!tgl.has(ev.tanggal)) return Math.min(skor, TAHAN);
  // Tanggal sama saja tidak cukup: perlu separuh nama acara, paling sedikit dua kata.
  return nama >= 0.5 && sama >= 2 && !pimpinanBerbeda(ev, post.caption) ? Math.min(1, skor + 0.15) : skor;
}

/**
 * Pasangkan agenda dengan postingan. Mengembalikan Map id agenda →
 * { post, skor, cara: "manual"|"otomatis"|null, kandidat: [{post, skor}] }.
 * Satu postingan ditautkan ke agenda yang paling cocok. Agenda lain pada HARI
 * YANG SAMA boleh ikut memakainya bila kecocokannya kuat (`bersama`): satu
 * berita sering memuat dua acara.
 */
export function cocokkanBerita(events, postingan) {
  const posts = (postingan || []).map((p) => ({ ...p, _t: Date.parse(p.terbit_at) })).filter((p) => !Number.isNaN(p._t));
  const hasil = new Map();
  const pasangan = [];
  for (const ev of events || []) {
    if (!ev) continue;
    const manual = ev.beritaTerbit && ev.beritaTerbit.terbit_at ? ev.beritaTerbit : null;
    if (manual) {
      hasil.set(ev.id, { post: manual, skor: 1, cara: "manual", kandidat: [] });
      continue;
    }
    const mulai = epochMulai(ev);
    if (Number.isNaN(mulai)) continue;
    const tolak = new Set(ev.beritaTolak || []);
    const kandidat = [];
    for (const p of posts) {
      if (p._t < mulai - SEBELUM_MS || p._t > mulai + SESUDAH_MS || tolak.has(p.id)) continue;
      const skor = skorKecocokan(ev, p);
      if (skor >= KANDIDAT) kandidat.push({ post: p, skor });
    }
    kandidat.sort((a, b) => b.skor - a.skor || a.post._t - b.post._t);
    hasil.set(ev.id, { post: null, skor: 0, cara: null, kandidat: kandidat.slice(0, 5) });
    for (const k of kandidat) if (k.skor >= YAKIN) pasangan.push({ ev, ...k });
  }
  // Rakus: pasangan terkuat lebih dulu; postingan yang sudah terpakai dilewati.
  pasangan.sort((a, b) => b.skor - a.skor);
  const terpakai = new Map();   // id postingan → tanggal agendanya
  for (const { ev, post, skor } of pasangan) {
    const h = hasil.get(ev.id);
    if (h.post || terpakai.has(post.id)) continue;
    h.post = post; h.skor = skor; h.cara = "otomatis";
    terpakai.set(post.id, ev.tanggal);
  }
  for (const { ev, post, skor } of pasangan) {
    const h = hasil.get(ev.id);
    if (h.post || skor < BERSAMA || terpakai.get(post.id) !== ev.tanggal) continue;
    h.post = post; h.skor = skor; h.cara = "otomatis"; h.bersama = true;
  }
  return hasil;
}
