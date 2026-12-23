/**
 * src/lib/standarProtokol.js — IKU 2: kegiatan pimpinan yang dilayani sesuai
 * standar keprotokolan. Penanggung jawab: Kasubbag Protokol.
 *
 * Keputusan Kabag (23 Desember 2026): satu kegiatan "sesuai standar" bila
 * KELIMA syarat terpenuhi.
 *
 *  1 Petugas   petugas protokol ditugaskan paling lambat 12 jam sebelum acara
 *              (kegiatan mendadak, atau jadwal yang baru disetujui kurang dari
 *              24 jam kerja sebelum acara: sebelum acara dimulai)
 *  2 Hadir     petugas hadir di lokasi sebelum acara dimulai
 *  3 Tempat    posisi Pimpinan dan tamu utama sesuai saat acara dimulai
 *  4 Upacara   susunan acara dan penghormatan berjalan sesuai rencana
 *  5 Evaluasi  evaluasi diisi paling lambat akhir hari kerja KEDUA
 *
 * Syarat 2-4 dijawab petugas sebagai FAKTA (`evaluasi[u].fakta`), bukan angka.
 * "Tidak berlaku" dan "di luar kendali protokol" tidak mengurangi nilai; yang
 * kedua wajib berketerangan. Evaluasi lama yang berupa angka tetap terbaca:
 * butir 2 dan 4 bernilai >= NILAI_MINIMAL berarti "ya".
 * Berkas undangan hanya kelengkapan, tidak menentukan nilai: tersedianya
 * bergantung pada penyelenggara.
 *
 * Satu kegiatan cukup dievaluasi SATU petugas protokol. Bila ada dua pengiriman,
 * yang dipakai yang pertama masuk.
 *
 * Uji petik (`ujiPetik`) dilaporkan sebagai angka tersendiri dan tidak mengubah
 * hasil.
 *
 * Yang dihitung: agenda tayang yang dihadiri sendiri oleh WK atau WWK dan sudah
 * selesai. Kasubbag Protokol dan Kabag dapat menandai (`standarProtokol`):
 *  - "tanpa_pendamping"  kegiatan memang tidak didampingi protokol → tidak dihitung;
 *  - "penyimpangan"      di layar "Catatan evaluasi": bahan perbaikan berikutnya; TIDAK
 *                        mengubah hasil (keputusan Kabag, 23 Desember 2026). Kuncinya
 *                        tetap demi data lama.
 * Keduanya wajib beralasan dan tercatat di riwayat agenda.
 *
 * Persentase = sesuai ÷ (sesuai + tidak sesuai). Tahun 2026 adalah data awal;
 * targetnya berlaku mulai TARGET_BERLAKU_SEJAK.
 */
import { epochMulai, epochSelesai } from "./zona.js";
import { JAM_DINAS } from "./jamKerja.js";
import { hariLibur } from "./hariLibur.js";
import { jamKerjaAntara } from "./urgensi.js";
import { kehadiranPimpinan, kegiatanMendadak, bacaEvaluasi, persen, BATAS_MENDADAK_JAM_KERJA } from "./indikatorKinerja.js";

export const BATAS_PENUGASAN_JAM = 12;
export const NILAI_MINIMAL = 80;
export const BATAS_EVALUASI_HARI_KERJA = 2;
export const TARGET_BERLAKU_SEJAK = "2027-01-01";
export const SYARAT = [
  { key: "petugas",  label: "Petugas ditugaskan paling lambat 12 jam sebelum acara", singkat: "Petugas" },
  { key: "hadir",    label: "Petugas hadir di lokasi sebelum acara dimulai",        singkat: "Hadir" },
  { key: "tempat",   label: "Tata tempat sesuai saat acara dimulai",                singkat: "Tata tempat" },
  { key: "upacara",  label: "Susunan acara dan penghormatan sesuai rencana",        singkat: "Susunan acara" },
  { key: "evaluasi", label: "Evaluasi diisi paling lambat 2 hari kerja",            singkat: "Evaluasi" },
];

const LUAR = ["luar", "Di luar kendali protokol"], TB = ["tb", "Tidak berlaku"];
/** Pertanyaan fakta pada formulir evaluasi petugas protokol. */
export const FAKTA = [
  { key: "hadir", tanya: "Apakah petugas hadir di lokasi sebelum acara dimulai?",
    ket: "Dihitung dari petugas protokol yang ditugaskan.", pilihan: [["ya", "Ya"], ["tidak", "Tidak"], LUAR] },
  { key: "tempat", tanya: "Apakah posisi Pimpinan dan tamu utama sesuai saat acara dimulai?",
    ket: "Koreksi yang selesai sebelum acara dimulai tetap dijawab Sesuai.", pilihan: [["ya", "Sesuai"], ["tidak", "Tidak sesuai"], LUAR, TB] },
  { key: "upacara", tanya: "Apakah susunan acara dan penghormatan berjalan sesuai rencana?",
    ket: "Pilih Tidak berlaku bila kegiatan tidak memakai susunan acara, misalnya kunjungan atau rapat internal.", pilihan: [["ya", "Sesuai"], ["tidak", "Tidak sesuai"], LUAR, TB] },
];

/** Alasan isian fakta belum dapat dikirim, atau null. */
export function galatFakta(jawab, catatan) {
  if (FAKTA.some((f) => !f.pilihan.some(([k]) => k === jawab?.[f.key]))) return "Jawab ketiga pertanyaan lebih dulu.";
  if (FAKTA.some((f) => jawab[f.key] === "luar") && String(catatan || "").trim().length < 5) return "Tuliskan apa yang di luar kendali protokol pada kolom catatan.";
  return null;
}

/** Jawaban fakta satu evaluasi protokol; evaluasi lama diterjemahkan dari angkanya. */
export function faktaEvaluasi(v) {
  if (v?.fakta && typeof v.fakta === "object") return v.fakta;
  const dari = (n) => (n == null || !Number.isFinite(Number(n)) ? undefined : Number(n) >= NILAI_MINIMAL ? "ya" : "tidak");
  // Kehadiran petugas belum ditanyakan pada formulir lama.
  return { hadir: "tb", tempat: dari(v?.s1), upacara: dari(v?.s3) };
}

const JAM = 3600000, HARI = 24 * JAM, WITA = 8 * JAM;
// Admin RK dan Pramu Tamu yang ditugaskan dihitung sebagai petugas protokol
// (keputusan Kabag, 23 Desember 2026). Petugas komunikasi mengisi formulir lain.
const BUKAN_PROTOKOL = ["timkom", "kasubbag_komdokpim"];

/** Batas evaluasi: akhir (24.00 WITA) hari kerja kedua sesudah hari yang memuat `t`. */
export function batasEvaluasi(t) {
  let hari = Math.floor((t + WITA) / HARI) * HARI;
  for (let i = 0, n = 0; i < 40 && n < BATAS_EVALUASI_HARI_KERJA; i++) {
    hari += HARI;
    const d = new Date(hari);
    if (JAM_DINAS[d.getUTCDay()] && !hariLibur(d.toISOString().slice(0, 10))) n++;
  }
  return hari + HARI - WITA;
}

const riwayat = (ev, aksi) => (Array.isArray(ev.timeline) ? ev.timeline : [])
  .filter((e) => e && e.action === aksi).map((e) => ({ ...e, t: Date.parse(e.at) }))
  .filter((e) => !Number.isNaN(e.t)).sort((a, b) => a.t - b.t);

/** Saat petugas protokol pertama kali ditugaskan: ms, null (tidak ada), undefined (tak tercatat). */
function saatDitugaskan(ev, protokol) {
  if (!(ev.personil || []).some(protokol)) return null;
  // Entri lama hanya mencatat jumlah personil, tanpa nama.
  const e = riwayat(ev, "penugasan_personil")
    .find((x) => (Array.isArray(x.personil) ? x.personil.some(protokol) : !/^0 /.test(x.note || "")));
  return e ? e.t : undefined;
}

/** Saat berkas undangan pertama kali ada. Tanpa entri unggah = ikut sejak agenda dibuat. */
function saatUndangan(ev) {
  if (!ev.undanganFile) return null;
  const e = riwayat(ev, "upload_undangan")[0];
  return !e || e.mengganti ? -Infinity : e.t;
}

/** Evaluasi yang dikirim petugas protokol, terurut dari yang pertama masuk. */
function evaluasiProtokol(ev, protokol) {
  const isi = riwayat(ev, "evaluasi_diisi");
  return Object.entries(bacaEvaluasi(ev))
    .filter(([u, v]) => v && typeof v === "object" && v.submitted && v.tipe !== "Komdok" && protokol(u))
    .map(([u, v]) => {
      const saat = [Date.parse(v.savedAt || ""), ...isi.filter((e) => e.actor === u).map((e) => e.t)].filter((t) => !Number.isNaN(t));
      return { oleh: u, fakta: faktaEvaluasi(v), catatan: v.catatan || "", t: saat.length ? Math.min(...saat) : undefined };
    })
    .sort((a, b) => (a.t ?? Number.MAX_VALUE) - (b.t ?? Number.MAX_VALUE));
}

/**
 * Siapa yang sudah mengevaluasi untuk petugas `username`: dirinya sendiri, atau
 * rekan petugas protokol yang lebih dulu mengisi. null = masih perlu diisi.
 * Timkom tetap mengisi formulirnya sendiri.
 */
export function pengisiEvaluasi(ev, username, users = []) {
  if (bacaEvaluasi(ev)[username]?.submitted) return username;
  const daftar = new Map((users || []).map((u) => [u.username, u.role]));
  const protokol = (u) => !BUKAN_PROTOKOL.includes(daftar.get(u));
  return protokol(username) ? evaluasiProtokol(ev, protokol)[0]?.oleh || null : null;
}

const tglWita = (t) => new Date(t + WITA).toISOString().slice(0, 10);

/** Tanggal acara paling lama yang batas evaluasinya mungkin belum lewat pada `sekarang`. */
export function awalPeriksaEvaluasi(sekarang = Date.now()) {
  let t = sekarang;
  for (let i = 0; i < 40; i++) {
    t -= HARI;
    if (batasEvaluasi(t) <= sekarang) break;
  }
  return tglWita(t);
}

/**
 * Pengingat evaluasi untuk petugas protokol: kegiatan yang sudah selesai, belum
 * dievaluasi siapa pun, dan batasnya belum lewat. Hanya diingatkan pada hari
 * acaranya dan pada hari batasnya, supaya akhir pekan di antaranya tenang.
 * Kegiatan yang tidak dihitung dalam IKU 2 tidak ditagih.
 * Hasil: [{ user, butir: [{ ev, tenggat, terakhir, berdua }] }].
 */
export function daftarPengingatEvaluasi(events, users, sekarang = Date.now()) {
  const akun = new Map((users || []).map((u) => [u.username, u]));
  const hariIni = tglWita(sekarang);
  const per = new Map();
  for (const ev of events || []) {
    if (!ev || ev.alur !== "disetujui" || ev.standarProtokol?.jenis === "tanpa_pendamping" || kehadiranPimpinan(ev) === "tidak") continue;
    const selesai = epochSelesai(ev);
    if (Number.isNaN(epochMulai(ev)) || sekarang < selesai) continue;
    const tenggat = batasEvaluasi(selesai);
    const terakhir = tglWita(tenggat - 1) === hariIni;
    if (sekarang >= tenggat || !(terakhir || tglWita(selesai) === hariIni)) continue;
    const petugas = [...new Set(ev.personil || [])].filter((u) => akun.has(u) && !BUKAN_PROTOKOL.includes(akun.get(u).role));
    for (const u of petugas) {
      if (pengisiEvaluasi(ev, u, users)) continue;
      if (!per.has(u)) per.set(u, { user: akun.get(u), butir: [] });
      per.get(u).butir.push({ ev, tenggat, terakhir, berdua: petugas.length > 1 });
    }
  }
  for (const x of per.values()) x.butir.sort((a, b) => a.tenggat - b.tenggat || epochMulai(a.ev) - epochMulai(b.ev));
  return [...per.values()];
}

/**
 * Penilaian satu agenda, atau null bila belum waktunya dinilai.
 * syarat[key] = true | false | null (belum ada jawaban) | undefined (tak tercatat)
 *             | "luar" | "tb" (tidak mengurangi nilai).
 */
export function nilaiStandar(ev, { sekarang = Date.now(), peran = () => undefined, hadirMenurutBerita = null } = {}) {
  if (!ev || ev.alur !== "disetujui") return null;
  const mulai = epochMulai(ev), selesai = epochSelesai(ev);
  if (Number.isNaN(mulai) || sekarang < selesai) return null;
  const hadir = kehadiranPimpinan(ev);
  if (hadir === "tidak") return null;

  const protokol = (u) => !BUKAN_PROTOKOL.includes(peran(u));
  const mendadak = kegiatanMendadak(ev);
  const setuju = riwayat(ev, "publish")[0]?.t;
  const disetujuiMepet = !mendadak && setuju !== undefined && jamKerjaAntara(setuju, mulai) < BATAS_MENDADAK_JAM_KERJA;
  const batasTugas = mendadak || disetujuiMepet ? mulai : mulai - BATAS_PENUGASAN_JAM * JAM;
  const tenggat = batasEvaluasi(selesai);
  const tugas = saatDitugaskan(ev, protokol);
  const undangan = saatUndangan(ev);
  const isian = evaluasiProtokol(ev, protokol)[0];
  const lewat = sekarang > tenggat;
  // Yang belum dilaporkan tidak dituduh salah; yang gagal hanya syarat evaluasinya.
  const jawaban = (key) => {
    const j = isian?.fakta[key];
    return j === "ya" ? true : j === "tidak" ? false : j === "luar" || j === "tb" ? j : isian ? undefined : null;
  };

  const syarat = {
    petugas: tugas === undefined ? undefined : tugas !== null && tugas <= batasTugas,
    hadir: jawaban("hadir"),
    tempat: jawaban("tempat"),
    upacara: jawaban("upacara"),
    evaluasi: !isian ? (lewat ? false : null) : isian.t === undefined ? undefined : isian.t <= tenggat,
  };
  const semua = Object.values(syarat);
  const tanda = ev.standarProtokol || null;
  const hadirDariBerita = hadir === "belum" && !!hadirMenurutBerita?.has(ev.id);
  const status = tanda?.jenis === "tanpa_pendamping" ? "dikecualikan"
    : hadir === "belum" && !hadirDariBerita ? "tanpa_kehadiran"
    : semua.includes(false) ? "tidak"
    : semua.includes(null) ? "berjalan"
    : semua.includes(undefined) ? "tak_terukur"
    : "sesuai";
  return {
    ev, status, syarat, tenggat, mendadak, disetujuiMepet, tanda, hadirDariBerita, adaPetugas: tugas !== null,
    undangan: undangan !== null && undangan <= mulai, ujiPetik: ev.ujiPetik || null,
    pengisi: isian?.oleh || null, catatan: isian?.catatan || "",
  };
}

/** Rekap IKU 2 untuk agenda bertanggal [dari, sampai] (YYYY-MM-DD, inklusif). */
export function rekapStandar(events, { dari, sampai, sekarang = Date.now(), users = [], hadirMenurutBerita = null } = {}) {
  const daftarPeran = new Map((users || []).map((u) => [u.username, u.role]));
  const opsi = { sekarang, peran: (u) => daftarPeran.get(u), hadirMenurutBerita };
  const butir = (events || [])
    .filter((ev) => ev && ev.tanggal && !(dari && ev.tanggal < dari) && !(sampai && ev.tanggal > sampai))
    .map((ev) => nilaiStandar(ev, opsi)).filter(Boolean)
    .sort((a, b) => epochMulai(b.ev) - epochMulai(a.ev));
  const c = { sesuai: 0, tidak: 0, berjalan: 0, tak_terukur: 0, tanpa_kehadiran: 0, dikecualikan: 0 };
  for (const b of butir) c[b.status]++;
  // Pemenuhan per syarat, supaya terlihat syarat mana yang paling lemah.
  const dinilai = butir.filter((b) => b.status !== "tanpa_kehadiran" && b.status !== "dikecualikan");
  const perSyarat = SYARAT.map((s) => {
    const ya = dinilai.filter((b) => b.syarat[s.key] === true).length;
    const tidak = dinilai.filter((b) => b.syarat[s.key] === false).length;
    return { ...s, ya, tidak, persen: persen(ya, tidak) };
  });
  // Kegiatan mendadak ikut dihitung; hasilnya juga disebutkan tersendiri.
  const jumlah = (status) => butir.filter((b) => b.mendadak && b.status === status).length;
  const petik = dinilai.filter((b) => b.ujiPetik);
  return {
    butir, ...c, persen: persen(c.sesuai, c.tidak), perSyarat, mendadak: { sesuai: jumlah("sesuai"), tidak: jumlah("tidak") },
    luar: dinilai.filter((b) => Object.values(b.syarat).includes("luar")).length,
    undangan: { ada: dinilai.filter((b) => b.undangan).length, dari: dinilai.length },
    ujiPetik: { diperiksa: petik.length, cocok: petik.filter((b) => b.ujiPetik.cocok).length },
  };
}
