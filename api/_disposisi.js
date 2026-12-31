// api/_disposisi.js — Buku Pejabat dan WA otomatis disposisi kehadiran.
//
// Berawalan garis bawah sehingga tidak dihitung sebagai fungsi Vercel; dimuat
// api/whatsapp.js (?op=buku_pejabat …). CommonJS seperti api/_sesi.js.
//
// Begitu pimpinan diwakilkan, wakilnya diganti, atau penunjukannya dicabut,
// aplikasi memanggil op=disposisi_kirim. Peladen membaca ulang agenda dari
// basis data (bukan dari isi permintaan), lalu mengirim pesan penunjukan /
// pembatalan ke nomor pejabat di Buku Pejabat lewat Fonnte. Setiap kiriman
// tercatat di wa_log dengan rujukan "dsp:…", sehingga:
//   • kabar yang sama tidak terkirim dua kali,
//   • Sespri, Kabag, dan Kasubbag melihat statusnya di kartu agenda,
//   • Sespri menjadi cadangan bila gagal atau nomor belum ada.
//
// Nomor pejabat disimpan di tabel buku_pejabat yang tertutup bagi kunci
// publik (supabase-migrations/2026-12-20_buku_pejabat.sql). Saklar kirim
// otomatis di pengaturan_aplikasi "disposisi_otomatis" (bawaan: mati).
//
// Nomor WA kedua khusus disposisi: isi FONNTE_TOKEN_DISPOSISI dengan token
// perangkat Fonnte kedua. Bila kosong, dipakai FONNTE_TOKEN yang biasa.
//
// Teks pesan dan perhitungan kabar = salinan src/lib/teruskanDisposisi.js;
// kesamaannya dijaga src/test/teruskanDisposisi.test.ts. Ubah keduanya bersamaan.

const crypto = require("crypto");
const { wajibSesi, normalNomor, peranDipegang } = require("./_sesi.js");
const { rateLimit, getIP } = require("./_middleware.js");
const { catatWA, hasilFonnte } = require("./_walog.js");
const { fmtJamDuaZona } = require("./_zona.js");
const { modeBaru } = require("./_struktur.js");
const { waktuKirim } = require("./_grupPagi.js");
const { pushKePeran } = require("./_dorong.js");
const { fetchDB } = require("./_basis.js");

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || "";
const H = (prefer) => ({
  "Content-Type": "application/json", apikey: SUPA_KEY,
  Authorization: "Bearer " + SUPA_KEY, ...(prefer ? { Prefer: prefer } : {}),
});
async function sbGet(path) {
  const r = await fetchDB(SUPA_URL + "/rest/v1/" + path, { headers: H() });
  if (!r.ok) throw Object.assign(new Error("Basis data: " + r.status + " " + (await r.text()).slice(0, 160)), { status: 502 });
  return r.json();
}

// ── Salinan src/lib/teruskanDisposisi.js (+ jejakKehadiran, rekapWA) ─────
const PIM = {
  wk:  { status: "statusWK",  wakil: "perwakilanWK",  label: "Wali Kota" },
  wwk: { status: "statusWWK", wakil: "perwakilanWWK", label: "Wakil Wali Kota" },
};
const LABEL_PIMPINAN = { wk: PIM.wk.label, wwk: PIM.wwk.label };
function keadaanKehadiran(ev, pim) {
  const k = PIM[pim];
  const status = (ev && ev[k.status]) || "";
  let wakil = "";
  if (status === "diwakilkan") {
    wakil = pim === "wk" && ev.delegasiKeWWK ? "Wakil Wali Kota" : String(ev[k.wakil] || "").trim();
  }
  return { status, wakil };
}
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
  "Agustus", "September", "Oktober", "November", "Desember"];
const hariDari = (t) => (t ? HARI[new Date(t + "T00:00:00Z").getUTCDay()] : "");
const tglDari = (t) => {
  if (!t) return "--";
  const d = new Date(t + "T00:00:00Z");
  return d.getUTCDate() + " " + BULAN[d.getUTCMonth()] + " " + d.getUTCFullYear();
};
const labelHari = (t) => hariDari(t) + ", " + tglDari(t);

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
function jejakWakil(ev, pim) {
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
const wakilDicabut = (ev, pim) => jejakWakil(ev, pim).dicabut;

/** Sebutan pejabat untuk dicocokkan dengan Buku Pejabat. */
const normalSebutan = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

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
const sidikPejabat = (ke) => sidik(normalSebutan(ke));
const rujukanDisposisi = (id, pim, jenis, ke) =>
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

/**
 * Pesan penunjukan untuk pejabat yang kini mewakili pimpinan.
 * `nama` (opsional, dari Buku Pejabat) ditulis di bawah sebutan jabatannya.
 * `tautan` (opsional) = halaman konfirmasi kehadiran untuk pejabat ini.
 */

// Baris kecil di bawah tautan: berkas apa yang dapat dibuka di halaman itu.
const ADA_SAMBUTAN = (ev) => ["Sambutan", "Sambutan membuka acara"].includes(ev.jenisKegiatan) || !!ev.sambutanStatus || !!ev.sambutanPenyusun;
function catatanBerkas(ev) {
  const und = /^https:\/\//i.test(String(ev.undanganFile || ""));
  const smb = ADA_SAMBUTAN(ev);
  if (!und && !smb) return null;
  return "_(" + [und && "undangan", smb && "naskah sambutan final"].filter(Boolean).join(" dan ") + " tersedia di tautan tersebut)_";
}

function pesanPenunjukan(ev, pim, { waktu = Date.now(), nama = "", otomatis = false, tautan = "" } = {}) {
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
function pesanPencabutan(ev, pim, dicabut, { waktu = Date.now(), nama = "", otomatis = false } = {}) {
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
function pesanAcaraBatal(ev, pim, ke, { waktu = Date.now(), nama = "", otomatis = false } = {}) {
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

// ── Kabar yang wajib sampai, dengan masa tenang ──────────────────────
// Penanda manual Sespri dicatat sebagai entri riwayat `wk_diteruskan` /
// `wk_pembatalan_diteruskan` (to = nama pejabat).
const aksiTerusan = (pim, jenis) => pim + (jenis === "pembatalan" ? "_pembatalan_diteruskan" : "_diteruskan");
const JEDA_BAWAAN_MENIT = 5;
const ms = (iso) => { const t = Date.parse(iso || ""); return Number.isFinite(t) ? t : 0; };

/**
 * Masa-masa penunjukan satu pimpinan menurut riwayat:
 * [{ ke, dari, sampai }] (ms; sampai 0 = masih berlaku, dari 0 = tak tercatat),
 * dan `ubahTerakhir` = waktu perubahan kehadiran terakhir.
 */
function masaPenunjukan(ev, pim) {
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
function kabarDariLog(rows, id, pim) {
  const awal = "dsp:" + id + ":" + pim + ":";
  return (rows || []).filter((r) => r && r.berhasil && String(r.rujukan || "").startsWith(awal)).map((r) => {
    const [, , , j, s] = String(r.rujukan).split(":");
    return { sidik: s, jenis: j === "b" ? "pembatalan" : "penunjukan", at: ms(r.waktu), sumber: "otomatis", state: r.state || null };
  });
}
/** Kabar yang diteruskan manual oleh Sespri (riwayat agenda). */
function kabarDariJejak(ev, pim) {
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
function tugasTerusan(ev, pim, { kabar = kabarDariJejak(ev, pim), jedaMs = 0 } = {}) {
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
function penerimaAcaraBatal(ev, pim, { kabar = kabarDariJejak(ev, pim) } = {}) {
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
function jawabanPejabat(jawaban, id, pim, ke, kabar = []) {
  const s = sidikPejabat(ke);
  const batalAkhir = Math.max(0, ...kabar.filter((k) => k.sidik === s && k.jenis === "pembatalan").map((k) => k.at));
  const cocok = (jawaban || []).filter((r) => r && String(r.agenda_id) === String(id) && r.pim === pim && r.sidik === s && ms(r.waktu) > batalAkhir);
  return cocok.sort((a, b) => ms(a.waktu) - ms(b.waktu)).pop() || null;
}

// ── akhir salinan ─────────────────────────────────────────────────────

const PERAN_KELOLA = ["kabag", "kasubbag_protokol", "superadmin"];
// Saklar kirim otomatis dan masa tenang (tanpa nomor pejabat): juga Admin RK.
const PERAN_SETELAN = [...PERAN_KELOLA, "admin_rk"];
// Peran yang dapat mengubah kehadiran pimpinan (pemicu), plus Sespri (kirim ulang).
const PERAN_PICU = ["walikota", "wakilwalikota", "ajudan_walikota", "ajudan_wakilwalikota",
  "sespri_walikota", "sespri_wakilwalikota", "kabag", "kasubbag_protokol", "kasubbag_komdokpim", "admin_rk", "superadmin"];
const SESPRI = { wk: "sespri_walikota", wwk: "sespri_wakilwalikota" };
// Sekretaris Sekda menjawab untuk Sekda lewat akunnya (aturan: src/lib/sekda.js).
const SEKRETARIS = "sekretaris_sekda";
const adalahSekda = (s) =>
  /^(?:(?:plt|plh|pjs?)\.? ?)?(?:sekretaris (?:daerah|kota)|sekda|sekkot)(?: kota)?(?: tarakan)?$/.test(normalSebutan(s));
const TUNGGU_WA_MS = 15 * 60000;
const KUNCI_SETELAN = "disposisi_otomatis";
const MAKS_PEJABAT = 60;

const tokenDisposisi = () => process.env.FONNTE_TOKEN_DISPOSISI || process.env.FONNTE_TOKEN || "";
const hariIniWita = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const bagianSingkat = async () => ((await modeBaru()) ? "Bagian Umum" : "Protokol & Komunikasi Pimpinan");

// Setelan: { aktif, jeda_menit } — jeda = masa tenang sebelum WA dikirim.
const JEDA_PILIHAN = [0, 2, 5, 10, 15];
const jedaSah = (v) => (JEDA_PILIHAN.includes(Number(v)) ? Number(v) : JEDA_BAWAAN_MENIT);
async function bacaSetelan({ ketat = false } = {}) {
  try {
    const r = await sbGet("pengaturan_aplikasi?kunci=eq." + KUNCI_SETELAN + "&select=nilai");
    const n = (r && r[0] && r[0].nilai) || {};
    return { aktif: !!n.aktif, jeda_menit: jedaSah(n.jeda_menit) };
  } catch (e) {
    if (ketat) throw e;
    return { aktif: false, jeda_menit: JEDA_BAWAAN_MENIT };
  }
}
async function simpanSetelan({ aktif, jeda_menit }, oleh) {
  const nilai = { aktif: !!aktif, jeda_menit: jedaSah(jeda_menit), diubah_oleh: oleh, diubah_pada: new Date().toISOString() };
  const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?on_conflict=kunci", {
    method: "POST", headers: H("resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify({ kunci: KUNCI_SETELAN, nilai, diubah_oleh: oleh, diubah_pada: nilai.diubah_pada }),
  });
  if (!r.ok) throw Object.assign(new Error("Setelan tidak tersimpan (" + r.status + ")."), { status: 502 });
  lupakanTampilan();
  return { aktif: nilai.aktif, jeda_menit: nilai.jeda_menit };
}

/** Isi Buku Pejabat, urut. Tabel belum dibuat → galat yang menjelaskan. */
async function bacaBuku() {
  try {
    return await sbGet("buku_pejabat?select=kunci,sebutan,nama,nomor,aktif,urutan&order=urutan.asc,sebutan.asc&limit=" + MAKS_PEJABAT);
  } catch (e) {
    if (/buku_pejabat|42P01|PGRST205/.test(e.message)) {
      throw Object.assign(new Error("Tabel buku_pejabat belum dibuat. Jalankan supabase-migrations/2026-12-20_buku_pejabat.sql di Supabase."), { status: 503 });
    }
    throw e;
  }
}

/** Ganti seluruh isi Buku Pejabat dengan `daftar` (urutan = urutan daftar). */
async function simpanBuku(daftar, oleh) {
  if (!Array.isArray(daftar)) throw Object.assign(new Error("Daftar pejabat tidak sah."), { status: 400 });
  lupakanTampilan();
  if (daftar.length > MAKS_PEJABAT) throw Object.assign(new Error("Paling banyak " + MAKS_PEJABAT + " pejabat."), { status: 400 });
  const kini = new Date().toISOString();
  const baris = [], terpakai = new Set();
  daftar.forEach((p, i) => {
    const sebutan = String((p && p.sebutan) || "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!sebutan) return;
    const kunci = normalSebutan(sebutan);
    if (terpakai.has(kunci)) throw Object.assign(new Error("Jabatan \"" + sebutan + "\" tertulis dua kali."), { status: 400 });
    terpakai.add(kunci);
    const nomor = normalNomor(p.nomor || "");
    if (nomor && !/^62\d{8,13}$/.test(nomor)) throw Object.assign(new Error("Nomor WA untuk " + sebutan + " tidak sah."), { status: 400 });
    baris.push({ kunci, sebutan, nama: String(p.nama || "").trim().slice(0, 120) || null, nomor: nomor || null,
      aktif: p.aktif !== false, urutan: i, diubah_oleh: oleh, diubah_pada: kini });
  });
  const lama = await bacaBuku();
  if (baris.length) {
    const r = await fetchDB(SUPA_URL + "/rest/v1/buku_pejabat?on_conflict=kunci", {
      method: "POST", headers: H("resolution=merge-duplicates,return=minimal"), body: JSON.stringify(baris),
    });
    if (!r.ok) throw Object.assign(new Error("Buku Pejabat tidak tersimpan (" + r.status + ")."), { status: 502 });
  }
  for (const l of lama) {
    if (terpakai.has(l.kunci)) continue;
    await fetchDB(SUPA_URL + "/rest/v1/buku_pejabat?kunci=eq." + encodeURIComponent(l.kunci), { method: "DELETE", headers: H("return=minimal") });
  }
  return bacaBuku();
}

const tampilNomor = (n) => {
  const d = String(n || "");
  return d.startsWith("62") ? "0" + d.slice(2) : d;
};

// ── Antrean masa tenang ─────────────────────────────────────────────
// Setiap perubahan kehadiran menulis (atau menggeser) satu baris antrean
// per agenda dengan jatuh_tempo = perubahan terakhir + jeda. Antrean
// disapu ketika aplikasi meminta status (Sespri, Kabag, Kasubbag, Admin RK
// menyegarkan tiap 5 menit; semua pengguna saat membuka aplikasi), paling
// sering sekali tiap SELA_SAPU_MS per proses, dan di setiap cron. Perangkat
// yang mengubah kehadiran meminta sapuan tepat sesudah masa tenang (sapu=1).
//
// Pengiriman satu agenda selalu lewat "sewa" baris antreannya: UPDATE
// bersyarat (jatuh tempo, belum disewa) yang hanya dimenangkan satu
// pemroses, sehingga penyapu, tombol "Kirim sekarang", dan perangkat lain
// yang bersamaan tidak mengirim dua kali. Baris dihapus sesudah selesai;
// bila fungsi terhenti di tengah jalan, sewa kedaluwarsa dan agenda
// dicoba lagi (kabar yang sudah sampai tidak terkirim ulang).
const SEWA_MS = 3 * 60000;
const MAKS_PER_SAPU = 3;
const iso = (t) => new Date(t).toISOString();
const batasWaktu = (ms) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);

/** Tulis/geser jatuh tempo; sewa yang sedang berjalan tidak disentuh. */
async function antrekan(id, jatuhTempo) {
  const r = await fetchDB(SUPA_URL + "/rest/v1/antrean_disposisi?on_conflict=id", {
    method: "POST", headers: H("resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify({ id: String(id), jatuh_tempo: iso(jatuhTempo) }),
  });
  if (!r.ok) throw Object.assign(new Error("Antrean disposisi belum tersedia (" + r.status + "). Jalankan supabase-migrations/2026-12-20_buku_pejabat.sql."), { status: 503 });
}
/** Sewa baris yang jatuh tempo (satu agenda bila `id` diisi). */
async function sewa(id) {
  const kini = iso(Date.now());
  const sampai = iso(Date.now() + SEWA_MS);
  const r = await fetchDB(SUPA_URL + "/rest/v1/antrean_disposisi?jatuh_tempo=lte." + encodeURIComponent(kini) +
    "&or=(diproses_sampai.is.null,diproses_sampai.lt." + encodeURIComponent(kini) + ")" +
    (id !== undefined ? "&id=eq." + encodeURIComponent(String(id)) : "") + "&order=jatuh_tempo.asc", {
    method: "PATCH", headers: H("return=representation"), body: JSON.stringify({ diproses_sampai: sampai }),
  });
  if (!r.ok) return [];
  return ((await r.json().catch(() => [])) || []).map((b) => ({ ...b, sewa: sampai }));
}
/** Selesai: hapus baris, kecuali agenda berubah lagi selama diproses. */
async function lepas(b, { selesai = true } = {}) {
  const syarat = "id=eq." + encodeURIComponent(b.id) + "&diproses_sampai=eq." + encodeURIComponent(b.sewa) +
    (selesai ? "&jatuh_tempo=eq." + encodeURIComponent(b.jatuh_tempo) : "");
  await fetchDB(SUPA_URL + "/rest/v1/antrean_disposisi?" + syarat, selesai
    ? { method: "DELETE", headers: H("return=minimal") }
    : { method: "PATCH", headers: H("return=minimal"), body: JSON.stringify({ diproses_sampai: null }) }).catch(() => {});
}
/** Proses agenda yang sudah disewa. Galat → sewa dilepas, dicoba di sapuan berikutnya. */
async function prosesSewaan(b, opsi) {
  let h;
  try { h = await prosesDisposisi(b.id, opsi); }
  catch (e) { await lepas(b, { selesai: false }); throw e; }
  await lepas(b);
  return h;
}
async function sapuAntrean() {
  const baris = await sewa();
  for (const b of baris.slice(0, MAKS_PER_SAPU)) {
    if (String(b.id).startsWith("batal:")) { await lepas(b); continue; }   // kunci kabarAcaraBatal yang tertinggal
    try { await prosesSewaan(b); } catch (e) { console.warn("[disposisi] sapu", b.id, e.message); }
  }
  for (const b of baris.slice(MAKS_PER_SAPU)) await lepas(b, { selesai: false });
  return baris.length;
}

// Notifikasi aplikasi tidak menyebut nama agenda terbatas; WA ke pejabat yang ditunjuk tetap lengkap.
const namaNotif = (ev) => (ev.terbatas === true ? "Kegiatan terbatas" : ev.namaAcara || "Agenda");
async function bacaAgenda(id) {
  const rows = await sbGet("jadwal?id=eq." + encodeURIComponent(id) + "&select=data");
  const ev = rows && rows[0] && rows[0].data;
  if (ev && ev.id === undefined) ev.id = id;
  return ev || null;
}
const agendaBerlaku = (ev) => !!ev && ev.alur === "disetujui" && !(ev.tanggal && ev.tanggal < hariIniWita());
async function rencana(ev, jedaMs) {
  const log = await sbGet("wa_log?select=rujukan,berhasil,state,waktu&rujukan=like." + encodeURIComponent("dsp:" + ev.id + ":*") + "&order=waktu.asc&limit=300");
  const tugas = ["wk", "wwk"].flatMap((pim) =>
    tugasTerusan(ev, pim, { kabar: [...kabarDariLog(log, ev.id, pim), ...kabarDariJejak(ev, pim)], jedaMs }).map((t) => ({ ...t, pim })));
  return tugas;
}

/**
 * Dipanggil aplikasi sesudah kehadiran berubah. Tidak langsung mengirim:
 * agenda masuk antrean sampai masa tenang lewat. `segera` (tombol "Coba
 * lagi" Sespri) melewati masa tenang.
 */
async function kirimDisposisi(id, { segera = false } = {}) {
  const setelan = await bacaSetelan();
  if (!setelan.aktif) return { otomatis: false, hasil: [] };
  const ev = await bacaAgenda(id);
  if (!agendaBerlaku(ev)) return { otomatis: true, hasil: [] };
  const jedaMs = setelan.jeda_menit * 60000;
  const tugas = await rencana(ev, jedaMs);
  if (!tugas.some((t) => !t.selesai)) return { otomatis: true, hasil: [] };
  const tenang = Math.max(0, ...tugas.map((t) => t.tenangPada || 0));
  if (!segera && tenang > Date.now()) {
    await antrekan(id, tenang);
    return { otomatis: true, tunda: tenang, hasil: [] };
  }
  // Kirim sekarang, tetapi lewat sewa antrean (lihat di atas).
  await antrekan(id, Date.now());
  const [b] = await sewa(id);
  if (!b) return { otomatis: true, sedang: true, hasil: [] };
  return prosesSewaan(b, { segera, setelan });
}

/** Kirim kabar yang belum sampai untuk agenda `id` (masa tenang sudah lewat). */
async function prosesDisposisi(id, { segera = false, setelan, ev } = {}) {
  setelan = setelan || (await bacaSetelan());
  if (!setelan.aktif) return { otomatis: false, hasil: [] };
  ev = ev || (await bacaAgenda(id));
  if (!agendaBerlaku(ev)) return { otomatis: true, hasil: [] };
  const token = tokenDisposisi();
  if (!token) throw Object.assign(new Error("Token Fonnte belum diatur."), { status: 503 });
  const jedaMs = setelan.jeda_menit * 60000;
  const tugas = (await rencana(ev, jedaMs)).filter((t) => !t.selesai);
  if (!tugas.length) return { otomatis: true, hasil: [] };
  const tenang = Math.max(0, ...tugas.map((t) => t.tenangPada || 0));
  if (!segera && tenang > Date.now()) {               // berubah lagi sejak diantrekan
    await antrekan(id, tenang);
    return { otomatis: true, tunda: tenang, hasil: [] };
  }

  const [buku, bagian] = await Promise.all([bacaBuku(), bagianSingkat()]);
  const nomorDari = new Map(buku.filter((b) => b.aktif && b.nomor).map((b) => [b.kunci, b]));
  const hasil = [];
  for (const t of tugas) {
    const b = nomorDari.get(normalSebutan(t.ke));
    if (!b) { hasil.push({ rujukan: t.rujukan, status: "tanpa_nomor", t }); continue; }
    const opsi = { bagianSingkat: bagian, nama: b.nama || "", otomatis: true };
    const isi = t.jenis === "pembatalan" ? pesanPencabutan(ev, t.pim, t.ke, opsi)
      : pesanPenunjukan(ev, t.pim, { ...opsi, tautan: tautanKonfirmasi(ev.id, t.pim, t.ke) });
    let h = { ok: false, detail: null };
    try {
      const r = await fetch("https://api.fonnte.com/send", {
        method: "POST", headers: { Authorization: token, "Content-Type": "application/json" },
        body: JSON.stringify({ target: b.nomor, message: isi, countryCode: "62" }),
        signal: batasWaktu(8000),
      });
      h = await hasilFonnte(r);
    } catch (e) { h = { ok: false, detail: { reason: e && e.message } }; }
    await catatWA({ jenis: "disposisi_" + t.jenis, sumber: "disposisi", peran: "pejabat", berhasil: h.ok,
      nomor: b.nomor, nama: b.nama ? b.nama + " (" + b.sebutan + ")" : b.sebutan, isi, rujukan: t.rujukan, detail: h.detail });
    hasil.push({ rujukan: t.rujukan, status: h.ok ? "terkirim" : "gagal", t });
  }
  await kabariSespri(ev, hasil);
  return { otomatis: true, hasil: hasil.map(({ rujukan, status }) => ({ rujukan, status })) };
}

/**
 * Kegiatan yang sudah disetujui akan dihapus/dibatalkan (dipanggil aplikasi
 * SEBELUM barisnya dihapus): pejabat yang sudah menerima penunjukan diberi
 * kabar pembatalan kegiatan. Bila kirim otomatis mati atau nomor belum ada,
 * Sespri diberi notifikasi untuk meneruskannya manual.
 */
async function kabarAcaraBatal(id) {
  const ev = await bacaAgenda(id);
  if (!ev || ev.alur !== "disetujui" || (ev.tanggal && ev.tanggal < hariIniWita())) return { hasil: [] };
  await fetchDB(SUPA_URL + "/rest/v1/antrean_disposisi?id=eq." + encodeURIComponent(String(id)), { method: "DELETE", headers: H("return=minimal") }).catch(() => {});
  // Kunci sekali jalan (baris "batal:<id>"; bentrok = sedang dikirim pemanggil
  // lain). Bila tertinggal, penyapu membuangnya sesudah 10 menit.
  const kunci = "batal:" + id;
  const k = await fetchDB(SUPA_URL + "/rest/v1/antrean_disposisi", {
    method: "POST", headers: H("return=minimal"), body: JSON.stringify({ id: kunci, jatuh_tempo: iso(Date.now() + 10 * 60000) }),
  });
  if (!k.ok) return { sedang: true, hasil: [] };
  try {
    const [setelan, log] = await Promise.all([
      bacaSetelan(),
      sbGet("wa_log?select=rujukan,berhasil,state,waktu&rujukan=like." + encodeURIComponent("dsp:" + ev.id + ":*") + "&order=waktu.asc&limit=300").catch(() => []),
    ]);
    const tugas = ["wk", "wwk"].flatMap((pim) =>
      penerimaAcaraBatal(ev, pim, { kabar: [...kabarDariLog(log, ev.id, pim), ...kabarDariJejak(ev, pim)] })
        .map((t) => ({ ...t, pim, jenis: "pembatalan" })));
    if (!tugas.length) return { hasil: [] };
    return await kirimAcaraBatal(ev, tugas, setelan);
  } finally {
    await fetchDB(SUPA_URL + "/rest/v1/antrean_disposisi?id=eq." + encodeURIComponent(kunci), { method: "DELETE", headers: H("return=minimal") }).catch(() => {});
  }
}
async function kirimAcaraBatal(ev, tugas, setelan) {
  const token = tokenDisposisi();
  const kirim = setelan.aktif && !!token;
  const [buku, bagian] = kirim ? await Promise.all([bacaBuku(), bagianSingkat()]) : [[], ""];
  const nomorDari = new Map(buku.filter((b) => b.aktif && b.nomor).map((b) => [b.kunci, b]));
  const hasil = [];
  for (const t of tugas) {
    const b = nomorDari.get(normalSebutan(t.ke));
    if (!b) { hasil.push({ rujukan: t.rujukan, status: kirim ? "tanpa_nomor" : "manual", t }); continue; }
    const isi = pesanAcaraBatal(ev, t.pim, t.ke, { bagianSingkat: bagian, nama: b.nama || "", otomatis: true });
    let h = { ok: false, detail: null };
    try {
      const r = await fetch("https://api.fonnte.com/send", {
        method: "POST", headers: { Authorization: token, "Content-Type": "application/json" },
        body: JSON.stringify({ target: b.nomor, message: isi, countryCode: "62" }),
        signal: batasWaktu(8000),
      });
      h = await hasilFonnte(r);
    } catch (e) { h = { ok: false, detail: { reason: e && e.message } }; }
    await catatWA({ jenis: "disposisi_acara_batal", sumber: "disposisi", peran: "pejabat", berhasil: h.ok,
      nomor: b.nomor, nama: b.nama ? b.nama + " (" + b.sebutan + ")" : b.sebutan, isi, rujukan: t.rujukan, detail: h.detail });
    hasil.push({ rujukan: t.rujukan, status: h.ok ? "terkirim" : "gagal", t });
  }
  await kabariSespri(ev, hasil, { acaraBatal: true });
  return { hasil: hasil.map(({ rujukan, status }) => ({ rujukan, status })) };
}

/** Notifikasi aplikasi ke Sespri: terkirim (informasi) atau perlu manual. */
async function kabariSespri(ev, hasil, { acaraBatal = false } = {}) {
  for (const pim of ["wk", "wwk"]) {
    const baru = hasil.filter((h) => h.t && h.t.pim === pim);
    if (!baru.length) continue;
    const perluManual = baru.filter((h) => h.status !== "terkirim");
    const baris = baru.map((h) => (h.status === "terkirim" ? "✓ " : "✗ ") + (h.t.jenis === "pembatalan" ? "pembatalan ke " : "penunjukan ke ") + h.t.ke +
      (h.status === "tanpa_nomor" ? " (nomor belum ada)" : h.status === "gagal" ? " (gagal)" : ""));
    try {
      await pushKePeran([SESPRI[pim]], {
        title: acaraBatal
          ? (perluManual.length ? "⛔ Kegiatan dibatalkan — kabari pejabat yang mewakili" : "⛔ Kegiatan dibatalkan — pejabat sudah dikabari otomatis")
          : perluManual.length ? "⚠️ Disposisi perlu diteruskan manual" : "📨 Disposisi terkirim otomatis",
        body: namaNotif(ev) + " · " + (ev.tanggal || "") + ": " + baris.join("; "),
        url: "/?agenda=" + encodeURIComponent(ev.id), tag: "disposisi-" + ev.id + "-" + pim,
      });
    } catch (e) { console.warn("[disposisi] push Sespri:", e && e.message); }
  }
  for (const n of kabarSekretaris(ev, hasil, { acaraBatal })) {
    try { await pushKePeran([SEKRETARIS], n); }
    catch (e) { console.warn("[disposisi] push Sekretaris Sekda:", e && e.message); }
  }
}

/** Notifikasi aplikasi ke Sekretaris Sekda, sesudah WA ke Sekda diproses. */
function kabarSekretaris(ev, hasil, { acaraBatal = false } = {}) {
  const acara = namaNotif(ev) + " · " + (ev.tanggal ? labelHari(ev.tanggal) : "-") + (ev.jam ? ", " + fmtJamDuaZona(ev) : "");
  return hasil.filter((h) => h.t && adalahSekda(h.t.ke)).map(({ t }) => {
    const batal = acaraBatal || t.jenis === "pembatalan";
    return {
      title: acaraBatal ? "⛔ Kegiatan yang diwakili Sekda dibatalkan"
        : batal ? "⛔ Penunjukan Sekda dibatalkan" : "📨 Sekda ditunjuk mewakili " + LABEL_PIMPINAN[t.pim],
      body: acara + (batal ? "" : ". Mohon konfirmasi kehadirannya."),
      url: batal ? "/?tab=sekda" : "/?agenda=" + encodeURIComponent(ev.id), tag: "disposisi-" + ev.id + "-" + t.pim,
    };
  });
}

// ── Susulan ─────────────────────────────────────────────────────────
// Agenda mendatang yang sudah diwakilkan kepada pejabat bernomor tetapi
// belum pernah dikabari — misalnya disposisinya ditetapkan sebelum kirim
// otomatis dinyalakan, atau permintaan kirim dari perangkat pengubah tidak
// sampai — dimasukkan ke antrean. Yang dilewati: acara hari ini yang sudah
// mulai, pejabat tanpa nomor, dan kabar yang kiriman terakhirnya gagal
// (itu dikirim ulang Sespri lewat "Coba lagi"), supaya penyapu terjadwal
// tidak mengulang kiriman atau notifikasi yang sama setiap kali berjalan.
const MAKS_SUSULAN = 30;
function sudahMulai(ev) {
  if (!ev.tanggal || ev.tanggal !== hariIniWita()) return false;
  const m = /^(\d{1,2})[.:](\d{2})/.exec(String(ev.jam || "").trim());
  if (!m) return false;
  const kini = new Date(Date.now() + 8 * 3600000);
  return kini.getUTCHours() * 60 + kini.getUTCMinutes() >= Number(m[1]) * 60 + Number(m[2]);
}
async function susulkan() {
  const setelan = await bacaSetelan();
  if (!setelan.aktif) return 0;
  const [rows, buku] = await Promise.all([
    // Hanya agenda yang diwakilkan: berjalan berkala, jadi jangan menarik
    // seluruh jadwal mendatang (hemat egress Supabase).
    sbGet("jadwal?select=id,data&data->>alur=eq.disetujui&data->>tanggal=gte." + hariIniWita() +
      "&or=(data->>statusWK.eq.diwakilkan,data->>statusWWK.eq.diwakilkan)&limit=300"),
    bacaBuku(),
  ]);
  const bernomor = new Set(buku.filter((b) => b.aktif && b.nomor).map((b) => b.kunci));
  const jedaMs = setelan.jeda_menit * 60000;
  let n = 0;
  for (const r of rows || []) {
    const ev = r && r.data;
    if (!ev || (ev.statusWK !== "diwakilkan" && ev.statusWWK !== "diwakilkan")) continue;
    if (ev.id === undefined) ev.id = r.id;
    if (!agendaBerlaku(ev) || sudahMulai(ev)) continue;
    const log = await sbGet("wa_log?select=rujukan,berhasil,state,waktu&rujukan=like." + encodeURIComponent("dsp:" + ev.id + ":*") + "&order=waktu.asc&limit=300");
    const akhir = new Map((log || []).map((x) => [x.rujukan, x]));
    const tugas = ["wk", "wwk"].flatMap((pim) =>
      tugasTerusan(ev, pim, { kabar: [...kabarDariLog(log, ev.id, pim), ...kabarDariJejak(ev, pim)], jedaMs }))
      .filter((t) => !t.selesai && bernomor.has(normalSebutan(t.ke)) && !(akhir.get(t.rujukan) && akhir.get(t.rujukan).berhasil === false));
    if (!tugas.length) continue;
    await antrekan(ev.id, Math.max(Date.now(), ...tugas.map((t) => t.tenangPada || 0)));
    if (++n >= MAKS_SUSULAN) break;
  }
  return n;
}

// Penyapu terjadwal: cron Vercel paket Hobby hanya harian, jadi antrean
// juga disapu dari penjadwal Supabase (pg_cron + pg_net) setiap 15 menit
// lewat GET /api/whatsapp?op=disposisi_sapu&k=KUNCI. KUNCI dipilih Kabag
// sendiri dan disimpan di env Vercel KUNCI_SAPU_DISPOSISI (min. 24 karakter);
// SQL penjadwal diatur manual, tidak ditampilkan di aplikasi. Tanpa env
// itu (atau terlalu pendek) titik sapu menolak semua panggilan.
function kunciSapuCocok(k) {
  const kunci = String(process.env.KUNCI_SAPU_DISPOSISI || "").trim();
  if (kunci.length < 24) return false;
  const a = crypto.createHash("sha256").update(String(k || "")).digest();
  const b = crypto.createHash("sha256").update(kunci).digest();
  return crypto.timingSafeEqual(a, b);
}

// Setelan dan Buku Pejabat jarang berubah tetapi diminta setiap perangkat yang
// menyegarkan status. Salinan 60 detik ini HANYA untuk tampilan; pengiriman
// selalu membaca langsung.
const UMUR_TAMPILAN_MS = 60000, SELA_SAPU_MS = 45000;
let tampilan = null, sapuTerakhir = 0;
const lupakanTampilan = () => { tampilan = null; };
async function bacaTampilan() {
  if (tampilan && Date.now() - tampilan.pada < UMUR_TAMPILAN_MS) return tampilan;
  // Setelan gagal dibaca → galat (aplikasi mempertahankan status terakhirnya),
  // bukan "kirim otomatis mati" yang keliru.
  const [setelan, buku] = await Promise.all([bacaSetelan({ ketat: true }), bacaBuku().catch(() => null)]);
  const baru = { pada: Date.now(), setelan, buku: buku || [] };
  tampilan = buku ? baru : null;   // pembacaan gagal tidak disimpan
  return baru;
}

/**
 * Status untuk kartu agenda: setelan, sebutan di buku, kiriman 14 hari.
 * Menyapu antrean dulu (dibatasi SELA_SAPU_MS; `sapu` = pasti menyapu).
 */
async function statusDisposisi({ lengkap = false, sekretaris = false, sapu = false } = {}) {
  if (sapu || Date.now() - sapuTerakhir >= SELA_SAPU_MS) {
    sapuTerakhir = Date.now();
    await sapuAntrean().catch((e) => console.warn("[disposisi] sapu:", e.message));
  }
  const sejak = encodeURIComponent(new Date(Date.now() - 14 * 86400000).toISOString());
  const [{ setelan, buku }, log] = await Promise.all([
    bacaTampilan(),
    sbGet("wa_log?select=rujukan,berhasil,state,waktu&rujukan=like.dsp:*&waktu=gte." + sejak + "&order=waktu.asc&limit=2000").catch(() => []),
  ]);
  // Jawaban konfirmasi pejabat (keterangan bebas): hanya untuk peran yang mengurus disposisi;
  // Sekretaris Sekda hanya menerima jawaban atas nama Sekda. select=*: kolom `oleh` baru ada sesudah migrasi 2026-12-29.
  const jawaban = lengkap || sekretaris
    ? (await sbGet("jawaban_disposisi?select=*&waktu=gte." + sejak + "&order=waktu.asc&limit=1000").catch(() => []) || [])
      .filter((r) => lengkap || adalahSekda(r.sebutan))
      .map((r) => ({ agenda_id: r.agenda_id, pim: r.pim, sidik: r.sidik, jawaban: r.jawaban, keterangan: r.keterangan, waktu: r.waktu, oleh: r.oleh || null }))
    : [];
  return {
    otomatis: setelan.aktif, jeda_menit: setelan.jeda_menit,
    buku: buku.filter((b) => b.aktif).map((b) => ({ sebutan: b.sebutan, ada_nomor: !!b.nomor })),
    kiriman: (log || []).map((r) => ({ rujukan: r.rujukan, berhasil: !!r.berhasil, state: r.state || null, waktu: r.waktu })),
    jawaban,
  };
}

// ── Konfirmasi kehadiran oleh pejabat (tautan di WA penunjukan) ─────────
// Tautan /k/<id>.<pim>.<sidik>.<tanda>: tanda = HMAC 16 karakter, sehingga
// tidak dapat ditebak atau diubah ke agenda/pejabat lain. Tanpa login.
// Membuka halaman (GET, juga pratinjau tautan WhatsApp) tidak mencatat apa
// pun; jawaban tercatat hanya lewat POST dari tombol di halaman.
const BASIS_URL = (process.env.APP_URL || "https://prokopim.tarakankota.go.id").replace(/\/+$/, "");
function rahasiaKonfirmasi() {
  if (process.env.DISPOSISI_SECRET) return process.env.DISPOSISI_SECRET;
  const k = process.env.SUPABASE_SERVICE_KEY;
  return k ? crypto.createHash("sha256").update("prokopim-konfirmasi-disposisi:" + k).digest("hex") : "";
}
const tandaKonfirmasi = (isi, r) => crypto.createHmac("sha256", r).update(isi).digest("base64url").slice(0, 16);
function tokenKonfirmasi(id, pim, ke) {
  const r = rahasiaKonfirmasi();
  if (!r || !/^[\w-]{1,40}$/.test(String(id))) return "";
  const isi = id + "." + pim + "." + sidikPejabat(ke);
  return isi + "." + tandaKonfirmasi(isi, r);
}
const tautanKonfirmasi = (id, pim, ke) => { const t = tokenKonfirmasi(id, pim, ke); return t ? BASIS_URL + "/k/" + t : ""; };
function bacaTokenKonfirmasi(t) {
  const m = /^([\w-]{1,40})\.(wk|wwk)\.([0-9a-z]{1,10})\.([\w-]{16})$/.exec(String(t || ""));
  const r = rahasiaKonfirmasi();
  if (!m || !r) return null;
  const harus = Buffer.from(tandaKonfirmasi(m[1] + "." + m[2] + "." + m[3], r));
  const diberi = Buffer.from(m[4]);
  if (harus.length !== diberi.length || !crypto.timingSafeEqual(harus, diberi)) return null;
  return { id: m[1], pim: m[2], sidik: m[3] };
}

/** Keadaan satu tautan konfirmasi: agenda, pejabat, masih berlaku?, jawaban terakhir. */
// Berkas yang menyertai penunjukan: undangan dan naskah sambutan. Naskah hanya
// diberikan bila SUDAH DISAHKAN (final); selama masih disusun/ditelaah, halaman
// cukup menyebut bahwa naskah sedang disiapkan — pejabat membuka ulang tautan
// yang sama nanti. Hanya alamat https (bukan data:/blob: sisa unggahan lokal).
function berkasKonfirmasi(ev) {
  const https = (u) => (typeof u === "string" && /^https:\/\//i.test(u) ? u : "");
  const out = {};
  const und = https(ev.undanganFile);
  if (und) out.undangan = { url: und, nama: ev.undanganNama || "Undangan" };
  const naskah = ev.sambutanSah ? https(ev.sambutanFile) : "";
  if (naskah) out.sambutan = { url: naskah, nama: ev.sambutanNama || "Naskah sambutan" };
  else if (ADA_SAMBUTAN(ev)) out.sambutan = { siap: false };
  return out;
}

async function keadaanKonfirmasi(tk) {
  const ev = await bacaAgenda(tk.id);
  if (!ev || ev.alur !== "disetujui") return { berlaku: false, alasan: "Kegiatan ini tidak ditemukan atau sudah dibatalkan." };
  const nama = new Map();
  for (const m of masaPenunjukan(ev, tk.pim).masa) nama.set(sidikPejabat(m.ke), m.ke);
  const wakil = keadaanKehadiran(ev, tk.pim).wakil;
  const sebutan = nama.get(tk.sidik) || "";
  const acara = { namaAcara: ev.namaAcara || "Kegiatan", hari: ev.tanggal ? labelHari(ev.tanggal) : "-", jam: ev.jam ? fmtJamDuaZona(ev) : "",
    lokasi: ev.lokasi || ev.penyelenggara || "-", pakaian: ev.pakaian || "" };
  const dasar = { acara, mewakili: LABEL_PIMPINAN[tk.pim], sebutan, ev };
  if (ev.tanggal && ev.tanggal < hariIniWita()) return { ...dasar, berlaku: false, alasan: "Kegiatan ini sudah lewat." };
  if (!wakil || sidikPejabat(wakil) !== tk.sidik || BUKAN_PEJABAT.test(wakil)) {
    return { ...dasar, berlaku: false, alasan: "Penunjukan ini sudah tidak berlaku. Informasi terbaru disampaikan melalui pesan terpisah." };
  }
  const [log, jaw, buku] = await Promise.all([
    sbGet("wa_log?select=rujukan,berhasil,state,waktu&rujukan=like." + encodeURIComponent("dsp:" + ev.id + ":" + tk.pim + ":*") + "&order=waktu.asc&limit=300").catch(() => []),
    sbGet("jawaban_disposisi?select=*&kunci=eq." + encodeURIComponent(ev.id + ":" + tk.pim + ":" + tk.sidik)).catch(() => []),
    bacaBuku().catch(() => []),
  ]);
  const kabar = [...kabarDariLog(log, ev.id, tk.pim), ...kabarDariJejak(ev, tk.pim)];
  const b = buku.find((x) => x.kunci === normalSebutan(wakil));
  return { ...dasar, sebutan: wakil, nama: (b && b.nama) || "", berlaku: true, berkas: berkasKonfirmasi(ev),
    jawaban: jawabanPejabat(jaw, ev.id, tk.pim, wakil, kabar), dalam: { baris: (jaw && jaw[0]) || null, kabar, log: log || [], adaNomor: !!(b && b.aktif && b.nomor) } };
}

/** WA penunjukan masih akan dikirim ke pejabatnya (masa tenang atau antrean), paling lama 15 menit sesudah waktunya. */
function menungguWA(k, tk, setelan, sekarang = Date.now()) {
  if (!setelan.aktif || !k.dalam.adaNomor) return false;
  const t = tugasTerusan(k.ev, tk.pim, { kabar: k.dalam.kabar, jedaMs: setelan.jeda_menit * 60000 }).find((x) => x.jenis === "penunjukan");
  if (!t || t.selesai) return false;
  if (sekarang < (t.tenangPada || 0)) return true;
  const akhir = k.dalam.log.filter((r) => r.rujukan === t.rujukan).pop();
  return !(akhir && !akhir.berhasil) && sekarang < (t.tenangPada || 0) + TUNGGU_WA_MS;
}

const PIMPINAN = { wk: "walikota", wwk: "wakilwalikota" };
/** Acara Wali Kota yang didisposisikan ke Wakil Wali Kota, lalu diwakilkan lagi ke pejabat. */
const dariWaliKota = (ev, pim) => pim === "wwk" && !!ev.delegasiKeWWK && ev.statusWK === "diwakilkan";
/**
 * Notifikasi jawaban pejabat bagi pimpinan. Kesediaan hadir yang masuk pukul
 * 21.00-06.00 WITA tidak dibunyikan (null); tetap tampil di lonceng dan kartu.
 * `untukWaliKota`: pejabatnya ditunjuk Wakil Wali Kota atas disposisi Wali Kota.
 */
function kabarPimpinan(k, tk, jawaban, ket, sekarang = Date.now(), untukWaliKota = false) {
  const jam = new Date(sekarang + 8 * 3600000).getUTCHours();
  if (jawaban === "hadir" && (jam >= 21 || jam < 6)) return null;
  const acara = k.acara.namaAcara + " · " + k.acara.hari + (k.acara.jam ? ", " + k.acara.jam : "");
  return {
    title: jawaban === "hadir" ? "✅ " + k.sebutan + " siap hadir" : "⚠️ " + k.sebutan + " memberi keterangan",
    body: jawaban === "hadir" ? acara + (untukWaliKota ? ". Ditunjuk Wakil Wali Kota." : "")
      : "“" + ket + "” — " + acara + (untukWaliKota ? ". Penggantinya diputuskan Wakil Wali Kota." : ". Ketuk untuk memilih pejabat lain."),
    url: "/?agenda=" + encodeURIComponent(tk.id), tag: "konfirmasi-" + tk.id + "-" + tk.pim,
  };
}

/**
 * Siapa dikabari apa: [[peran, notifikasi]]. Acara Wali Kota yang didisposisikan ke
 * Wakil Wali Kota lalu diwakilkan lagi ke pejabat dikabarkan kepada keduanya.
 */
function kabarParaPimpinan(k, tk, jawaban, ket, sekarang = Date.now()) {
  return [[PIMPINAN[tk.pim], kabarPimpinan(k, tk, jawaban, ket, sekarang)],
    ...(dariWaliKota(k.ev, tk.pim) ? [[PIMPINAN.wk, kabarPimpinan(k, tk, jawaban, ket, sekarang, true)]] : [])].filter(([, n]) => n);
}

const tolak = (status, pesan) => Object.assign(new Error(pesan), { status });
const tanpaKolomOleh = (r, isi) => r.status === 400 && /PGRST204|'(oleh|akun)'/.test(isi);

/**
 * Simpan jawaban. Sekda dan sekretarisnya mengisi baris yang sama: pejabat
 * selalu dapat mengganti jawaban; sekretaris hanya bila pejabatnya belum
 * menjawab sendiri, dan hanya bila barisnya belum berubah sejak dibaca.
 */
async function tulisJawaban(baris, k, sekretaris) {
  const alamat = SUPA_URL + "/rest/v1/jawaban_disposisi", GAGAL = "Jawaban belum dapat disimpan. Silakan coba lagi atau hubungi Protokol.";
  const isi = { ...baris, oleh: sekretaris ? "sekretaris" : "pejabat", akun: sekretaris || null };
  if (!sekretaris) {
    const kirim = (b) => fetchDB(alamat + "?on_conflict=kunci", { method: "POST", headers: H("resolution=merge-duplicates,return=minimal"), body: JSON.stringify(b) });
    let r = await kirim(isi);
    if (!r.ok && tanpaKolomOleh(r, await r.text())) r = await kirim(baris);   // migrasi 2026-12-29 belum dijalankan
    if (!r.ok) throw tolak(503, GAGAL);
    return;
  }
  const lama = k.dalam.baris;
  const r = lama
    ? await fetchDB(alamat + "?kunci=eq." + encodeURIComponent(baris.kunci) + "&waktu=eq." + encodeURIComponent(lama.waktu), { method: "PATCH", headers: H("return=representation"), body: JSON.stringify(isi) })
    : await fetchDB(alamat, { method: "POST", headers: H("return=minimal"), body: JSON.stringify(isi) });
  const teks = await r.text();
  if (r.status === 409 || (r.ok && lama && teks.trim() === "[]")) throw tolak(409, "Jawabannya baru saja berubah. Muat ulang untuk melihat yang terbaru.");
  if (tanpaKolomOleh(r, teks)) throw tolak(503, "Jawaban dari akun ini belum diaktifkan. Hubungi Kabag.");
  if (!r.ok) throw tolak(503, GAGAL);
}

/** `sekretaris`: username Sekretaris Sekda bila dijawab lewat akunnya; kosong = pejabat sendiri lewat tautan. */
async function simpanKonfirmasi(tk, { jawaban, keterangan }, sekretaris = "") {
  if (!["hadir", "lain"].includes(jawaban)) throw Object.assign(new Error("Pilihan jawaban tidak sah."), { status: 400 });
  const ket = String(keterangan || "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (jawaban === "lain" && ket.length < 3) throw Object.assign(new Error("Mohon tuliskan keterangannya."), { status: 400 });
  const k = await keadaanKonfirmasi(tk);
  if (!k.berlaku) throw Object.assign(new Error(k.alasan), { status: 409 });
  if (sekretaris) {
    if (k.jawaban && k.jawaban.oleh !== "sekretaris") throw tolak(409, "Sekda sudah menjawab sendiri. Jawaban beliau yang berlaku.");
    if (menungguWA(k, tk, await bacaSetelan())) throw tolak(409, "WA ke Sekda sedang dikirim. Coba lagi beberapa menit lagi.");
  }
  const baris = { kunci: tk.id + ":" + tk.pim + ":" + tk.sidik, agenda_id: String(tk.id), pim: tk.pim, sidik: tk.sidik, sebutan: k.sebutan,
    jawaban, keterangan: jawaban === "lain" ? ket : null, waktu: new Date().toISOString() };
  await tulisJawaban(baris, k, sekretaris);
  try {
    await pushKePeran([SESPRI[tk.pim]], {
      title: jawaban === "hadir" ? "✅ " + k.sebutan + " konfirmasi hadir" : "⚠️ " + k.sebutan + " memberi keterangan",
      body: namaNotif(k.ev) + " · " + (k.ev.tanggal || "") + (jawaban === "lain" ? ": " + ket : " — mewakili " + k.mewakili) +
        (sekretaris ? " (dijawab Sekretaris Sekda)" : ""),
      url: "/?agenda=" + encodeURIComponent(tk.id), tag: "konfirmasi-" + tk.id + "-" + tk.pim,
    });
  } catch (e) { console.warn("[disposisi] push konfirmasi:", e && e.message); }
  // Pimpinan yang mendisposisi ikut tahu, kecuali jawabannya sama dengan sebelumnya.
  if (!(k.jawaban && k.jawaban.jawaban === jawaban && (k.jawaban.keterangan || "") === (baris.keterangan || ""))) {
    for (const [peran, kabar] of kabarParaPimpinan(k, tk, jawaban, ket)) {
      try { await pushKePeran([peran], kabar); }
      catch (e) { console.warn("[disposisi] push " + peran + ":", e && e.message); }
    }
  }
  if (!sekretaris && adalahSekda(k.sebutan)) {
    try {
      await pushKePeran([SEKRETARIS], { title: jawaban === "hadir" ? "✅ Sekda menjawab sendiri: hadir" : "📝 Sekda menjawab sendiri",
        body: (jawaban === "lain" ? "“" + ket + "” — " : "") + k.acara.namaAcara + " · " + k.acara.hari,
        url: "/?agenda=" + encodeURIComponent(tk.id), tag: "konfirmasi-" + tk.id + "-" + tk.pim });
    } catch (e) { console.warn("[disposisi] push Sekretaris Sekda:", e && e.message); }
  }
  return { jawaban: { jawaban, keterangan: baris.keterangan, waktu: baris.waktu, oleh: sekretaris ? "sekretaris" : null } };
}

/** Jawaban dari akun Sekretaris Sekda untuk agenda `id`; tidak berlaku untuk pejabat lain. */
async function konfirmasiSekretaris(u, { id, pim, jawaban, keterangan }) {
  if (!/^[\w-]{1,40}$/.test(String(id ?? "")) || !["wk", "wwk"].includes(pim)) throw tolak(400, "Permintaan tidak sah.");
  const ev = await bacaAgenda(String(id));
  const wakil = ev ? keadaanKehadiran(ev, pim).wakil : "";
  if (!adalahSekda(wakil)) throw tolak(409, "Sekda tidak lagi ditunjuk untuk acara ini.");
  return simpanKonfirmasi({ id: String(id), pim, sidik: sidikPejabat(wakil) }, { jawaban, keterangan }, u.username);
}

/** Tampilan publik halaman konfirmasi (tanpa data agenda mentah). */
const tampilKonfirmasi = ({ ev, dalam, ...k }) => ({ ...k, jawaban: k.jawaban ? { jawaban: k.jawaban.jawaban, keterangan: k.jawaban.keterangan, waktu: k.jawaban.waktu,
  oleh: k.jawaban.oleh === "sekretaris" ? "sekretaris" : null } : null });

const OPS = ["buku_pejabat", "buku_pejabat_simpan", "disposisi_kirim", "disposisi_status", "disposisi_tautan", "konfirmasi_disposisi", "konfirmasi_sekretaris", "disposisi_setelan", "disposisi_sapu"];

async function tanganiDisposisi(req, res) {
  const op = String((req.query || {}).op || "");
  const body = typeof req.body === "object" && req.body ? req.body : {};
  try {
    // Penyapu terjadwal (penjadwal Supabase): tanpa sesi, dijaga kunci.
    if (op === "disposisi_sapu") {
      res.setHeader("Cache-Control", "no-store");
      if (!kunciSapuCocok((req.query || {}).k)) return res.status(403).json({ error: "Kunci tidak sah." });
      // Susulan memeriksa seluruh agenda mendatang yang diwakilkan, jadi cukup
      // pada seperempat jam pertama; antreannya disapu setiap panggilan.
      const susul = new Date().getUTCMinutes() >= 15 ? 0
        : await susulkan().catch((e) => { console.warn("[disposisi] susul:", e.message); return 0; });
      const disapu = await sapuAntrean().catch((e) => { console.warn("[disposisi] sapu:", e.message); return 0; });
      return res.status(200).json({ ok: true, susul, disapu });
    }
    // Saklar kirim otomatis dan masa tenang saja (tanpa nomor), untuk Admin RK juga.
    if (op === "disposisi_setelan") {
      const u = await wajibSesi(req, res, { peran: PERAN_SETELAN });
      if (!u) return;
      if (req.method === "GET") return res.status(200).json({ ...(await bacaSetelan()), nomorKhusus: !!process.env.FONNTE_TOKEN_DISPOSISI });
      if (req.method === "POST") {
        const lama = await bacaSetelan();
        const setelan = await simpanSetelan({ aktif: body.otomatis === undefined ? lama.aktif : body.otomatis === true,
          jeda_menit: body.jeda_menit === undefined ? lama.jeda_menit : body.jeda_menit }, u.username);
        const susul = !lama.aktif && setelan.aktif ? await susulkan().catch(() => 0) : 0;
        return res.status(200).json({ ...setelan, susul, nomorKhusus: !!process.env.FONNTE_TOKEN_DISPOSISI });
      }
    }
    if (op === "disposisi_status" && req.method === "GET") {
      const u = await wajibSesi(req, res);
      if (!u) return;
      return res.status(200).json(await statusDisposisi({
        lengkap: peranDipegang(u).some((p) => PERAN_PICU.includes(p)), sekretaris: u.role === SEKRETARIS, sapu: String((req.query || {}).sapu || "") === "1",
      }));
    }
    // Halaman konfirmasi pejabat: publik, dijaga tanda HMAC pada tautan.
    if (op === "konfirmasi_disposisi" && (req.method === "GET" || req.method === "POST")) {
      res.setHeader("Cache-Control", "no-store");
      if (!rateLimit("konfirmasi:" + getIP(req), 30, 60000).allowed) return res.status(429).json({ error: "Terlalu sering. Coba lagi sebentar." });
      const tk = bacaTokenKonfirmasi(req.method === "GET" ? (req.query || {}).t : body.t);
      if (!tk) return res.status(404).json({ error: "Tautan konfirmasi tidak dikenal." });
      if (req.method === "GET") return res.status(200).json(tampilKonfirmasi(await keadaanKonfirmasi(tk)));
      return res.status(200).json(await simpanKonfirmasi(tk, { jawaban: body.jawaban, keterangan: body.keterangan }));
    }
    if (op === "konfirmasi_sekretaris" && req.method === "POST") {
      const u = await wajibSesi(req, res, { peran: [SEKRETARIS] });
      if (!u) return;
      return res.status(200).json(await konfirmasiSekretaris(u, body));
    }
    // Tautan konfirmasi untuk WA yang diteruskan manual oleh Sespri.
    if (op === "disposisi_tautan" && req.method === "GET") {
      if (!(await wajibSesi(req, res, { peran: PERAN_PICU }))) return;
      const q = req.query || {};
      const id = String(q.id || "").slice(0, 40);
      if (!/^[\w-]+$/.test(id) || !["wk", "wwk"].includes(q.pim) || !String(q.ke || "").trim()) return res.status(400).json({ error: "Permintaan tidak sah." });
      return res.status(200).json({ tautan: tautanKonfirmasi(id, q.pim, String(q.ke).slice(0, 120)) });
    }
    if (op === "disposisi_kirim" && req.method === "POST") {
      if (!(await wajibSesi(req, res, { peran: PERAN_PICU }))) return;
      const id = String(body.id || "").slice(0, 40);
      if (!/^[\w-]+$/.test(id)) return res.status(400).json({ error: "ID agenda tidak sah." });
      if (body.batal === true) return res.status(200).json(await kabarAcaraBatal(id));
      return res.status(200).json(await kirimDisposisi(id, { segera: body.segera === true }));
    }
    if (op === "buku_pejabat" && req.method === "GET") {
      if (!(await wajibSesi(req, res, { peran: PERAN_KELOLA }))) return;
      const [daftar, setelan] = await Promise.all([bacaBuku(), bacaSetelan()]);
      return res.status(200).json({
        daftar: daftar.map((b) => ({ sebutan: b.sebutan, nama: b.nama || "", nomor: tampilNomor(b.nomor), aktif: b.aktif })),
        otomatis: setelan.aktif, jeda_menit: setelan.jeda_menit, nomorKhusus: !!process.env.FONNTE_TOKEN_DISPOSISI,
      });
    }
    if (op === "buku_pejabat_simpan" && req.method === "POST") {
      const u = await wajibSesi(req, res, { peran: PERAN_KELOLA });
      if (!u) return;
      const daftar = await simpanBuku(body.daftar, u.username);
      const lama = await bacaSetelan();
      const setelan = typeof body.otomatis === "boolean"
        ? await simpanSetelan({ aktif: body.otomatis, jeda_menit: body.jeda_menit === undefined ? lama.jeda_menit : body.jeda_menit }, u.username) : lama;
      const susul = !lama.aktif && setelan.aktif ? await susulkan().catch(() => 0) : 0;
      return res.status(200).json({ susul,
        daftar: daftar.map((b) => ({ sebutan: b.sebutan, nama: b.nama || "", nomor: tampilNomor(b.nomor), aktif: b.aktif })),
        otomatis: setelan.aktif, jeda_menit: setelan.jeda_menit, nomorKhusus: !!process.env.FONNTE_TOKEN_DISPOSISI,
      });
    }
    return res.status(404).json({ error: "Operasi tidak dikenal." });
  } catch (e) {
    console.error("[disposisi]", op, e.message);
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Terjadi kesalahan pada peladen." });
  }
}

module.exports = {
  OPS, tanganiDisposisi, kirimDisposisi, prosesDisposisi, sapuAntrean, susulkan, statusDisposisi, simpanBuku, kabarAcaraBatal,
  // untuk uji kesamaan dengan src/lib/teruskanDisposisi.js
  pesanPenunjukan, pesanPencabutan, pesanAcaraBatal, penerimaAcaraBatal, jawabanPejabat,
  tautanKonfirmasi, bacaTokenKonfirmasi, keadaanKonfirmasi, simpanKonfirmasi, kabarPimpinan, kabarParaPimpinan, kabarSekretaris, adalahSekda, tugasTerusan, jejakWakil, masaPenunjukan, kabarDariLog, kabarDariJejak, rujukanDisposisi, normalSebutan,
};
