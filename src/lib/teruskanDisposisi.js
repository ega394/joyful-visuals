/**
 * src/lib/teruskanDisposisi.js — Sespri meneruskan disposisi kehadiran
 *
 * Pejabat yang ditunjuk mewakili pimpinan perlu dikabari, dan — karena
 * disposisi sering dicabut lalu dialihkan — pejabat yang penunjukannya
 * dicabut juga. Jalur utamanya WA otomatis dari peladen ke nomor di Buku
 * Pejabat (api/_disposisi.js, salinan CommonJS berkas ini; kesamaannya
 * dijaga src/test/teruskanDisposisi.test.ts — ubah keduanya bersamaan).
 * Sespri menjadi cadangan: meneruskan dari WhatsApp-nya sendiri (wa.me)
 * bila pengiriman otomatis mati, gagal, atau nomor pejabat belum ada.
 */
import { keadaanKehadiran, labelKeadaan, LABEL_PIMPINAN } from "./jejakKehadiran.js";
import { labelHari, waktuKirim } from "./rekapWA.js";
import { fmtJamDuaZona } from "./zona.js";

/** Pimpinan yang diurus Sespri: "wk" | "wwk". */
export const PIM_SESPRI = { sespri_walikota: "wk", sespri_wakilwalikota: "wwk" };

// Delegasi ke Wakil Wali Kota dikabarkan lewat ajudan/Sespri WWK, bukan
// sebagai penunjukan pejabat.
const BUKAN_PEJABAT = /^wakil wali ?kota\b/i;
const AKSI_WAKIL = ["diwakilkan", "ganti_wakil", "hadir", "tidak_hadir", "batal"];

/**
 * Riwayat pejabat yang mewakili satu pimpinan (`timeline`, jejakKehadiran.js):
 *   wakil       — pejabat yang kini mewakili
 *   sejak       — waktu (ISO) ia ditunjuk; "" bila tidak tercatat di riwayat
 *   dicabut     — pejabat yang penunjukannya paling akhir dicabut/dialihkan
 *                 ("" bila tidak ada, atau ia kini ditunjuk kembali)
 *   dicabutPada — waktu pencabutan itu
 */
export function jejakWakil(ev, pim) {
  let aktif = "", sejak = "", dicabut = "", dicabutPada = "";
  for (const e of (ev && ev.timeline) || []) {
    const a = String((e && e.action) || "");
    if (!a.startsWith(pim + "_")) continue;
    const jenis = a.slice(pim.length + 1);
    if (!AKSI_WAKIL.includes(jenis)) continue;
    const lanjut = jenis === "diwakilkan" ? String(e.note || "").trim()
      : jenis === "ganti_wakil" ? String(e.to || "").trim() : "";
    if (lanjut === aktif) continue;
    if (aktif) { dicabut = aktif; dicabutPada = String(e.at || ""); }
    if (lanjut) sejak = String(e.at || "");
    aktif = lanjut;
  }
  const wakil = keadaanKehadiran(ev || {}, pim).wakil;
  if (dicabut === wakil) { dicabut = ""; dicabutPada = ""; }
  return { wakil, sejak: wakil && wakil === aktif ? sejak : "", dicabut, dicabutPada };
}

/** Pejabat yang penunjukannya paling akhir dicabut (lihat jejakWakil). */
export const wakilDicabut = (ev, pim) => jejakWakil(ev, pim).dicabut;

/** Sebutan pejabat untuk dicocokkan dengan Buku Pejabat. */
export const normalSebutan = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

// FNV-1a 32-bit, basis 36 — sidik pendek untuk rujukan wa_log.
function sidik(teks) {
  let h = 0x811c9dc5;
  for (const c of String(teks)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
/**
 * Rujukan wa_log satu kabar disposisi: agenda, pimpinan, jenis (p/b), dan
 * sidik pejabat. Urutan waktu kiriman berujukan sama menunjukkan kabar
 * terakhir yang diterima pejabat itu (lihat tugasTerusan).
 */
export const sidikPejabat = (ke) => sidik(normalSebutan(ke));
export const rujukanDisposisi = (id, pim, jenis, ke) =>
  "dsp:" + id + ":" + pim + ":" + (jenis === "pembatalan" ? "b" : "p") + ":" + sidikPejabat(ke);

function rincianAcara(ev) {
  return [
    "*" + (ev.namaAcara || "Kegiatan") + "*",
    "📅 " + (ev.tanggal ? labelHari(ev.tanggal) : "-"),
    ev.jam ? "🕐 " + fmtJamDuaZona(ev) : null,
    "📍 " + (ev.lokasi || ev.penyelenggara || "-"),
    ev.pakaian ? "👔 " + ev.pakaian : null,
  ].filter(Boolean).join("\n");
}

/** Pesan penunjukan untuk pejabat yang kini mewakili pimpinan. */
// Penutup pesan: dari Sespri (manual) atau dari aplikasi (otomatis).
// Dua baris: asal pesan + berlaku per saat dikirim, lalu kontak konfirmasi.
const KONTAK_PROTOKOL = "+62 811-5961-116";
// Pesan otomatis yang meminta konfirmasi (`minta`) diawali peringatan: jawab lewat tautan, bukan balasan WA.
const PERINGATAN_OTOMATIS = "⚠️ *Pesan ini dikirim otomatis dan tidak perlu dibalas.* Silakan klik tautan di atas untuk konfirmasi kehadiran dan memperoleh informasi selengkapnya.";
const penutupPesan = (label, otomatis, waktu, minta = false) => [
  ...(otomatis && minta ? [PERINGATAN_OTOMATIS, ""] : []),
  "_" + (otomatis ? (minta ? "Aplikasi Prokopim" : "Pesan otomatis aplikasi Prokopim, tidak perlu dibalas") : "Disampaikan oleh Sespri " + label) +
    ". Berlaku sesuai keadaan saat dikirim (" + waktuKirim(waktu) + ")._",
  "_" + (otomatis && minta ? "Pertanyaan" : "Konfirmasi") + ": Protokol Pemerintah Kota Tarakan " + KONTAK_PROTOKOL + "_",
].join("\n");


// Baris kecil di bawah tautan: berkas apa yang dapat dibuka di halaman itu.
const ADA_SAMBUTAN = (ev) => ["Sambutan", "Sambutan membuka acara"].includes(ev.jenisKegiatan) || !!ev.sambutanStatus || !!ev.sambutanPenyusun;
function catatanBerkas(ev) {
  const und = /^https:\/\//i.test(String(ev.undanganFile || ""));
  const smb = ADA_SAMBUTAN(ev);
  if (!und && !smb) return null;
  return "_(" + [und && "undangan", smb && "naskah sambutan final"].filter(Boolean).join(" dan ") + " tersedia di tautan tersebut)_";
}

/**
 * Pesan penunjukan untuk pejabat yang kini mewakili pimpinan.
 * `nama` (opsional, dari Buku Pejabat) ditulis di bawah sebutan jabatannya.
 * `tautan` (opsional) = halaman konfirmasi kehadiran untuk pejabat ini.
 */
export function pesanPenunjukan(ev, pim, { waktu = Date.now(), nama = "", otomatis = false, tautan = "" } = {}) {
  const label = LABEL_PIMPINAN[pim];
  const wakil = keadaanKehadiran(ev, pim).wakil;
  return [
    "📨 *PENUNJUKAN MEWAKILI " + label.toUpperCase() + "*",
    "",
    "Yth. " + (nama ? nama + "\n" : "") + (wakil || "Bapak/Ibu") + ",",
    "Bapak/Ibu ditunjuk untuk mewakili *" + label + "* pada kegiatan berikut:",
    "",
    rincianAcara(ev),
    "",
    ...(tautan ? ["*Mohon konfirmasi kehadiran:*", "👉 " + tautan, catatanBerkas(ev), ""].filter((x) => x !== null) : []),
    penutupPesan(label, otomatis, waktu, !!tautan),
  ].join("\n");
}

/** Pesan pembatalan untuk pejabat yang penunjukannya dicabut. */
export function pesanPencabutan(ev, pim, dicabut, { waktu = Date.now(), nama = "", otomatis = false } = {}) {
  const label = LABEL_PIMPINAN[pim];
  const kini = keadaanKehadiran(ev, pim);
  const lanjut =
    kini.status === "diwakilkan" && kini.wakil ? label + " selanjutnya diwakili oleh *" + kini.wakil + "*." :
    kini.status === "hadir" ? label + " akan *hadir langsung*." :
    kini.status === "tidak_hadir" ? label + " *tidak hadir* pada kegiatan ini." :
    "Informasi kehadiran selanjutnya akan disampaikan kemudian.";
  return [
    "⛔ *PEMBATALAN PENUNJUKAN MEWAKILI " + label.toUpperCase() + "*",
    "",
    "Yth. " + (nama ? nama + "\n" : "") + (dicabut || "Bapak/Ibu") + ",",
    "Dengan hormat, penunjukan Bapak/Ibu untuk mewakili *" + label + "* pada kegiatan berikut *dibatalkan*:",
    "",
    rincianAcara(ev),
    "",
    lanjut,
    "Terima kasih atas perhatian Bapak/Ibu.",
    "",
    penutupPesan(label, otomatis, waktu),
  ].join("\n");
}

/**
 * Pesan untuk pejabat yang sudah menerima penunjukan, bila kegiatannya
 * sendiri dibatalkan/dihapus.
 */
export function pesanAcaraBatal(ev, pim, ke, { waktu = Date.now(), nama = "", otomatis = false } = {}) {
  const label = LABEL_PIMPINAN[pim];
  return [
    "⛔ *KEGIATAN DIBATALKAN*",
    "",
    "Yth. " + (nama ? nama + "\n" : "") + (ke || "Bapak/Ibu") + ",",
    "Dengan hormat, kegiatan berikut yang sedianya Bapak/Ibu hadiri mewakili *" + label + "* *dibatalkan*, sehingga penunjukan tersebut tidak berlaku lagi:",
    "",
    rincianAcara(ev),
    "",
    "Terima kasih atas perhatian Bapak/Ibu.",
    "",
    penutupPesan(label, otomatis, waktu),
  ].join("\n");
}

/** Tautan WhatsApp: membuka aplikasi WA, Sespri memilih kontak pejabatnya. */
export const tautanWA = (teks) => "https://wa.me/?text=" + encodeURIComponent(teks);

/**
 * Kabar khusus Sespri untuk satu perubahan kehadiran (perubahanKehadiran),
 * atau null bila tidak menyangkut penunjukan pejabat.
 */
export function kabarSespri({ pim, dari, ke }) {
  const label = LABEL_PIMPINAN[pim];
  const lama = dari.status === "diwakilkan" ? dari.wakil : "";
  const baru = ke.status === "diwakilkan" ? ke.wakil : "";
  if (lama === baru) return null;
  if (!lama && baru) return { judul: "📨 Disposisi perlu diteruskan", isi: label + " diwakili " + baru + ". Teruskan penunjukan kepada pejabat tersebut." };
  if (lama && baru) return { judul: "🔄 Disposisi dialihkan — kabari keduanya", isi: label + ": " + lama + " → " + baru + ". Kabari pembatalan ke " + lama + " dan penunjukan ke " + baru + "." };
  return { judul: "⛔ Disposisi dicabut — kabari " + lama, isi: label + " kini " + labelKeadaan(ke).toLowerCase() + ". Kabari pembatalan ke " + lama + "." };
}

// ── Kabar yang wajib sampai, dengan masa tenang ──────────────────────
// Penanda manual Sespri dicatat sebagai entri riwayat `wk_diteruskan` /
// `wk_pembatalan_diteruskan` (to = nama pejabat).
export const aksiTerusan = (pim, jenis) => pim + (jenis === "pembatalan" ? "_pembatalan_diteruskan" : "_diteruskan");
export const JEDA_BAWAAN_MENIT = 5;
const ms = (iso) => { const t = Date.parse(iso || ""); return Number.isFinite(t) ? t : 0; };

/**
 * Masa-masa penunjukan satu pimpinan menurut riwayat:
 * [{ ke, dari, sampai }] (ms; sampai 0 = masih berlaku, dari 0 = tak tercatat),
 * dan `ubahTerakhir` = waktu perubahan kehadiran terakhir.
 */
export function masaPenunjukan(ev, pim) {
  const masa = [];
  let aktif = "", mulai = 0, ubahTerakhir = 0;
  for (const e of (ev && ev.timeline) || []) {
    const a = String((e && e.action) || "");
    if (!a.startsWith(pim + "_")) continue;
    const jenis = a.slice(pim.length + 1);
    if (!AKSI_WAKIL.includes(jenis)) continue;
    const at = ms(e.at);
    ubahTerakhir = Math.max(ubahTerakhir, at);
    const lanjut = jenis === "diwakilkan" ? String(e.note || "").trim()
      : jenis === "ganti_wakil" ? String(e.to || "").trim() : "";
    if (lanjut === aktif) continue;
    if (aktif) masa.push({ ke: aktif, dari: mulai, sampai: at || 1 });
    aktif = lanjut; mulai = at;
  }
  const wakil = keadaanKehadiran(ev || {}, pim).wakil;
  if (aktif && aktif !== wakil) masa.push({ ke: aktif, dari: mulai, sampai: ubahTerakhir || 1 });
  if (wakil) masa.push({ ke: wakil, dari: aktif === wakil ? mulai : 0, sampai: 0 });
  return { masa, ubahTerakhir };
}

/** Kabar yang sudah sampai menurut wa_log (baris berhasil) untuk agenda `id`. */
export function kabarDariLog(rows, id, pim) {
  const awal = "dsp:" + id + ":" + pim + ":";
  return (rows || []).filter((r) => r && r.berhasil && String(r.rujukan || "").startsWith(awal)).map((r) => {
    const [, , , j, s] = String(r.rujukan).split(":");
    return { sidik: s, jenis: j === "b" ? "pembatalan" : "penunjukan", at: ms(r.waktu), sumber: "otomatis", state: r.state || null };
  });
}
/** Kabar yang diteruskan manual oleh Sespri (riwayat agenda). */
export function kabarDariJejak(ev, pim) {
  return ((ev && ev.timeline) || []).filter((e) => e && (e.action === aksiTerusan(pim, "penunjukan") || e.action === aksiTerusan(pim, "pembatalan")))
    .map((e) => ({ sidik: sidikPejabat(e.to), jenis: e.action === aksiTerusan(pim, "pembatalan") ? "pembatalan" : "penunjukan", at: ms(e.at), sumber: "manual" }));
}

/**
 * Kabar disposisi untuk satu pimpinan:
 * [{ jenis: "penunjukan"|"pembatalan", ke, rujukan, selesai, tenangPada }].
 *
 * Masa tenang (`jedaMs`): kabar baru boleh dikirim bila kehadiran tidak
 * berubah lagi selama jeda itu sejak perubahan terakhir (`tenangPada`).
 * Yang dikabarkan hanya keadaan akhir:
 *   • penunjukan → pejabat yang kini mewakili, bila kabar terakhir yang
 *     diterimanya bukan penunjukan;
 *   • pembatalan → pejabat lain yang sempat tahu: kabar terakhirnya
 *     penunjukan, atau penunjukannya sempat bertahan ≥ jeda (salah pencet
 *     yang segera diralat tidak dikabarkan).
 * `kabar` = kabar yang sudah sampai (kabarDariLog + kabarDariJejak);
 * `selesai` = kabar penutup tugas itu, atau null bila belum.
 */
export function tugasTerusan(ev, pim, { kabar = kabarDariJejak(ev, pim), jedaMs = 0 } = {}) {
  const id = ev && ev.id;
  const { masa, ubahTerakhir } = masaPenunjukan(ev, pim);
  const tenangPada = ubahTerakhir ? ubahTerakhir + jedaMs : 0;
  const terakhir = new Map();
  for (const k of [...kabar].sort((a, b) => a.at - b.at)) terakhir.set(k.sidik, k);
  const out = [];
  const kini = masa.find((m) => !m.sampai);
  const wakil = kini && !BUKAN_PEJABAT.test(kini.ke) ? kini.ke : "";
  if (wakil) {
    const k = terakhir.get(sidikPejabat(wakil));
    out.push({ jenis: "penunjukan", ke: wakil, selesai: k && k.jenis === "penunjukan" ? k : null });
  }
  const akhirPer = new Map();
  for (const m of masa) if (m.sampai && !BUKAN_PEJABAT.test(m.ke) && normalSebutan(m.ke) !== normalSebutan(wakil)) akhirPer.set(normalSebutan(m.ke), m);
  for (const m of akhirPer.values()) {
    const k = terakhir.get(sidikPejabat(m.ke));
    const sempatBertahan = !m.dari || m.sampai - m.dari >= jedaMs;
    if (k && k.jenis === "pembatalan" && k.at >= m.sampai) out.push({ jenis: "pembatalan", ke: m.ke, selesai: k });
    else if ((k && k.jenis === "penunjukan") || sempatBertahan) out.push({ jenis: "pembatalan", ke: m.ke, selesai: null });
  }
  return out.map((t) => ({ ...t, rujukan: rujukanDisposisi(id, pim, t.jenis, t.ke), tenangPada }));
}

/**
 * Pejabat yang perlu dikabari bila seluruh kegiatan dibatalkan/dihapus:
 * yang kabar terakhirnya (otomatis maupun manual) adalah penunjukan.
 * [{ ke, rujukan }]
 */
export function penerimaAcaraBatal(ev, pim, { kabar = kabarDariJejak(ev, pim) } = {}) {
  const nama = new Map();
  for (const m of masaPenunjukan(ev, pim).masa) if (!BUKAN_PEJABAT.test(m.ke)) nama.set(sidikPejabat(m.ke), m.ke);
  for (const e of (ev && ev.timeline) || []) if (e && e.action === aksiTerusan(pim, "penunjukan") && e.to) nama.set(sidikPejabat(e.to), String(e.to));
  const terakhir = new Map();
  for (const k of [...kabar].sort((a, b) => a.at - b.at)) terakhir.set(k.sidik, k);
  const out = [];
  for (const [s, k] of terakhir) {
    if (k.jenis === "penunjukan" && nama.has(s)) out.push({ ke: nama.get(s), rujukan: rujukanDisposisi(ev && ev.id, pim, "pembatalan", nama.get(s)) });
  }
  return out;
}

/**
 * Jawaban konfirmasi kehadiran pejabat `ke` untuk agenda `id` (tabel
 * jawaban_disposisi), atau null. Jawaban yang lebih tua dari kabar
 * pembatalan terakhir kepadanya tidak berlaku lagi (penunjukan baru).
 * `jawaban` = [{ agenda_id, pim, sidik, jawaban: "hadir"|"lain", keterangan, waktu }]
 */
export function jawabanPejabat(jawaban, id, pim, ke, kabar = []) {
  const s = sidikPejabat(ke);
  const batalAkhir = Math.max(0, ...kabar.filter((k) => k.sidik === s && k.jenis === "pembatalan").map((k) => k.at));
  const cocok = (jawaban || []).filter((r) => r && String(r.agenda_id) === String(id) && r.pim === pim && r.sidik === s && ms(r.waktu) > batalAkhir);
  return cocok.sort((a, b) => ms(a.waktu) - ms(b.waktu)).pop() || null;
}
