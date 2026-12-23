/**
 * src/lib/standarProtokol.js — IKU 2: kegiatan pimpinan yang dilayani sesuai
 * standar keprotokolan. Penanggung jawab: Kasubbag Protokol.
 *
 * Keputusan Kabag (23 Desember 2026): satu kegiatan "sesuai standar" bila
 * KELIMA syarat terpenuhi. Semuanya dibaca dari data yang sudah ada; tidak ada
 * formulir baru.
 *
 *  1 Petugas   petugas protokol ditugaskan paling lambat 12 jam sebelum acara
 *              (kegiatan mendadak: sebelum acara dimulai)
 *  2 Undangan  berkas undangan ada di aplikasi sebelum acara dimulai
 *  3 Tempat    tata tempat: butir 2 evaluasi petugas protokol ≥ 80
 *  4 Upacara   tata upacara dan penghormatan: butir 4 evaluasi ≥ 80
 *  5 Evaluasi  evaluasi diisi paling lambat akhir hari kerja berikutnya
 *
 * Satu kegiatan cukup dievaluasi SATU petugas protokol. Bila ada dua pengiriman,
 * yang dipakai yang pertama masuk. Nilai awal formulirnya NILAI_AWAL.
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
import { kehadiranPimpinan, kegiatanMendadak, bacaEvaluasi, persen } from "./indikatorKinerja.js";

export const BATAS_PENUGASAN_JAM = 12;
export const NILAI_MINIMAL = 80;
export const NILAI_AWAL = 80;
export const TARGET_BERLAKU_SEJAK = "2027-01-01";
export const SYARAT = [
  { key: "petugas",  label: "Petugas ditugaskan paling lambat 12 jam sebelum acara", singkat: "Petugas" },
  { key: "undangan", label: "Berkas undangan tersedia sebelum acara",    singkat: "Undangan" },
  { key: "tempat",   label: "Tata tempat bernilai minimal 80",           singkat: "Tata tempat" },
  { key: "upacara",  label: "Tata upacara dan penghormatan minimal 80",  singkat: "Tata upacara" },
  { key: "evaluasi", label: "Evaluasi diisi ≤ 1 hari kerja",             singkat: "Evaluasi" },
];

const JAM = 3600000, HARI = 24 * JAM, WITA = 8 * JAM;
// Admin RK dan Pramu Tamu yang ditugaskan dihitung sebagai petugas protokol
// (keputusan Kabag, 23 Desember 2026). Petugas komunikasi mengisi formulir lain.
const BUKAN_PROTOKOL = ["timkom", "kasubbag_komdokpim"];

/** Akhir (24.00 WITA) hari kerja pertama sesudah hari yang memuat `t`. */
export function akhirHariKerjaBerikut(t) {
  let hari = Math.floor((t + WITA) / HARI) * HARI;
  for (let i = 0; i < 30; i++) {
    hari += HARI;
    const d = new Date(hari);
    if (JAM_DINAS[d.getUTCDay()] && !hariLibur(d.toISOString().slice(0, 10))) break;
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
      return { oleh: u, tempat: Number(v.s1), upacara: Number(v.s3), t: saat.length ? Math.min(...saat) : undefined };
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
  for (let i = 0; i < 30; i++) {
    t -= HARI;
    if (akhirHariKerjaBerikut(t) <= sekarang) break;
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
    const tenggat = akhirHariKerjaBerikut(selesai);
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
 * syarat[key] = true | false | null (menunggu) | undefined (tak tercatat).
 */
export function nilaiStandar(ev, { sekarang = Date.now(), peran = () => undefined, hadirMenurutBerita = null } = {}) {
  if (!ev || ev.alur !== "disetujui") return null;
  const mulai = epochMulai(ev), selesai = epochSelesai(ev);
  if (Number.isNaN(mulai) || sekarang < selesai) return null;
  const hadir = kehadiranPimpinan(ev);
  if (hadir === "tidak") return null;

  const protokol = (u) => !BUKAN_PROTOKOL.includes(peran(u));
  const mendadak = kegiatanMendadak(ev);
  const batasTugas = mendadak ? mulai : mulai - BATAS_PENUGASAN_JAM * JAM;
  const tenggat = akhirHariKerjaBerikut(selesai);
  const tugas = saatDitugaskan(ev, protokol);
  const undangan = saatUndangan(ev);
  const isian = evaluasiProtokol(ev, protokol)[0];
  const lewat = sekarang > tenggat;
  const angka = (n) => (Number.isFinite(n) ? n : null);
  const nilai = { tempat: angka(isian?.tempat), upacara: angka(isian?.upacara) };
  const cukup = (n) => (n === null ? (lewat ? false : null) : n >= NILAI_MINIMAL);

  const syarat = {
    petugas: tugas === undefined ? undefined : tugas !== null && tugas <= batasTugas,
    undangan: undangan !== null && undangan <= mulai,
    tempat: cukup(nilai.tempat),
    upacara: cukup(nilai.upacara),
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
  return { ev, status, syarat, nilai, tenggat, mendadak, tanda, hadirDariBerita, adaPetugas: tugas !== null };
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
  return { butir, ...c, persen: persen(c.sesuai, c.tidak), perSyarat, mendadak: { sesuai: jumlah("sesuai"), tidak: jumlah("tidak") } };
}
