// ============================================================
//  kinerjaHarian.js — Mesin penyusun isian Kinerja Harian sesuai juknis
//  e-Kinerja harian BKPSDM Kota Tarakan (Oktober 2026), dari data agenda
//  Prokopim Hibot: riwayat alur (ev.timeline) dan penugasan personel.
//
//  Dipakai KinerjaHarianGenerator.jsx (menu Laporan & Tools > E-Kinerja).
//
//  Masukan:
//    jadwal  : [{ id, tanggal, jam, jamSelesai, zona, namaAcara, alur,
//                 personil:[username], timeline:[{at, actor, action, actor_role}],
//                 supervisi:{ [username]: { jamTiba, jamSelesai, catatan, at } } }]
//              `supervisi` = catatan pegawai sendiri bahwa ia turun ke lapangan
//              (mis. Kabag mengawasi kegiatan) walau tidak tercantum sebagai personel.
//    pegawai : { username, nama, jabatan, role }
//    bulan   : "YYYY-MM"
//    opsi    : { durasiLapangan:120, durasiAdmin:30, laporanBulanan:false, ringkas:true,
//                namaRA:{kunci:"nama"}, rhk:{kunci:"nomor RHK"},
//                arsip:{ [alamat berkas sumber]: { d: tautan Drive, j } } }
//              `arsip` = tautan berkas di folder Arsip Prokopim Hibot (Google Drive
//              kantor), dari /api/drive?action=daftar_tautan. Bukti dukung HANYA
//              diambil dari sini; alamat penyimpanan aplikasi tidak pernah dipakai.
//
//  Keluaran:
//    { baris:[...], rencanaAksi:[...] }
//    baris  : { tanggal, mulai, selesai, aktivitas, kuantitas, satuan,
//               ra, raNama, jenis, acara, sumber, bukti }
// ============================================================

import { hariLibur } from "./hariLibur.js";
import { rentangPeriode } from "./indikatorKinerja.js";
import { sebabKosong } from "./jejakKehadiran.js";

export const ROLE_LABEL = {
  kabag: "Kepala Bagian",
  kasubbag_protokol: "Kasubbag Protokol",
  kasubbag_komdokpim: "Kasubbag Komunikasi Pimpinan",
  admin_rk: "Staf Protokol (input agenda)",
  admin_undangan: "Admin undangan",
  staf: "Staf Protokol",
  pramu_tamu: "Pramu Tamu",
  timkom: "Staf Komunikasi Pimpinan",
  ajudan_walikota: "Ajudan Wali Kota",
  ajudan_wakilwalikota: "Ajudan Wakil Wali Kota",
  sespri_walikota: "Sespri Wali Kota",
  sespri_wakilwalikota: "Sespri Wakil Wali Kota",
  walpri: "Walpri / Sespri",
};

// Rencana aksi baku. Nama bisa diganti pengguna (opsi.namaRA).
// Semua trajectory (selesai dalam 1 hari, dihitung per kuantitas),
// kecuali "laporan" yang non-trajectory (bertahap, satuan "Kegiatan").
export const RA = {
  input:       { nama: "Menginput dan mengadministrasikan usulan agenda pimpinan pada aplikasi Prokopim Hibot", satuan: "Agenda", jenis: "Trajectory" },
  verifikasi:  { nama: "Memverifikasi usulan agenda pimpinan sebelum diteruskan kepada Kepala Bagian", satuan: "Agenda", jenis: "Trajectory" },
  penugasan:   { nama: "Menetapkan penugasan personel pada kegiatan pimpinan", satuan: "Penugasan", jenis: "Trajectory" },
  persetujuan: { nama: "Menelaah dan menyetujui jadwal kegiatan pimpinan", satuan: "Agenda", jenis: "Trajectory" },
  naskahSusun: { nama: "Menyusun dan memeriksa naskah sambutan pimpinan", satuan: "Naskah", jenis: "Trajectory" },
  naskahSah:   { nama: "Menelaah dan mengesahkan naskah sambutan pimpinan", satuan: "Naskah", jenis: "Trajectory" },
  publikasi:   { nama: "Menyeleksi dan menetapkan berita kegiatan pimpinan untuk dipublikasikan", satuan: "Berita", jenis: "Trajectory" },
  konfirmasi:  { nama: "Mengoordinasikan konfirmasi kehadiran dan pendelegasian agenda pimpinan", satuan: "Agenda", jenis: "Trajectory" },
  lapangan:    { nama: "Melaksanakan tugas pendampingan pada kegiatan pimpinan", satuan: "Kegiatan", jenis: "Trajectory" },
  laporan:     { nama: "Menyusun laporan kegiatan pimpinan bulanan", satuan: "Kegiatan", jenis: "Non-Trajectory" },
};

// Nama rencana aksi lapangan menyesuaikan peran.
const RA_LAPANGAN = {
  kabag: "Mengendalikan pelaksanaan keprotokolan dan komunikasi pimpinan pada kegiatan pimpinan",
  kasubbag_protokol: "Mengoordinasikan pelaksanaan keprotokolan pada kegiatan pimpinan",
  kasubbag_komdokpim: "Mengoordinasikan peliputan dan dokumentasi kegiatan pimpinan",
  staf: "Melaksanakan pendampingan keprotokolan pada kegiatan pimpinan",
  admin_rk: "Melaksanakan pendampingan keprotokolan pada kegiatan pimpinan",
  timkom: "Melaksanakan peliputan dan dokumentasi kegiatan pimpinan",
  ajudan_walikota: "Mendampingi Wali Kota pada kegiatan pimpinan",
  ajudan_wakilwalikota: "Mendampingi Wakil Wali Kota pada kegiatan pimpinan",
};

// Kalimat aktivitas lapangan per peran (dirotasi agar tidak seragam).
const T_LAPANGAN = {
  kabag: [
    a => `Mengendalikan pelaksanaan keprotokolan pada kegiatan ${a}`,
    a => `Memantau dan mengarahkan tim protokol dan komunikasi pimpinan pada kegiatan ${a}`,
    a => `Mendampingi pimpinan dan mengoordinasikan tim pada kegiatan ${a}`,
  ],
  kasubbag_protokol: [
    a => `Mengoordinasikan pelaksanaan keprotokolan pada kegiatan ${a}`,
    a => `Melakukan supervisi teknis keprotokolan pada kegiatan ${a}`,
    a => `Memastikan kesiapan tim protokol dan tata acara pada kegiatan ${a}`,
  ],
  kasubbag_komdokpim: [
    a => `Mengoordinasikan peliputan dan dokumentasi kegiatan ${a}`,
    a => `Mengarahkan tim komunikasi pimpinan dalam peliputan kegiatan ${a}`,
    a => `Melakukan supervisi dokumentasi dan publikasi kegiatan ${a}`,
  ],
  staf: [
    a => `Melaksanakan pendampingan keprotokolan pada kegiatan ${a}`,
    a => `Menyiapkan kesiapan tempat dan tata acara serta mendampingi pimpinan pada kegiatan ${a}`,
    a => `Melaksanakan tugas keprotokolan di lapangan pada kegiatan ${a}`,
    a => `Mendampingi pelaksanaan protokoler dan memastikan kelancaran kegiatan ${a}`,
  ],
  timkom: [
    a => `Melaksanakan peliputan dan dokumentasi foto/video kegiatan ${a}`,
    a => `Mendokumentasikan dan menyiapkan bahan publikasi kegiatan ${a}`,
    a => `Meliput kegiatan dan menyusun draf rilis/caption kegiatan ${a}`,
    a => `Melaksanakan dokumentasi audiovisual kegiatan ${a}`,
  ],
  ajudan_walikota: [
    a => `Mendampingi dan memfasilitasi kehadiran Wali Kota pada kegiatan ${a}`,
    a => `Melaksanakan tugas ajudansi Wali Kota pada kegiatan ${a}`,
  ],
  ajudan_wakilwalikota: [
    a => `Mendampingi dan memfasilitasi kehadiran Wakil Wali Kota pada kegiatan ${a}`,
    a => `Melaksanakan tugas ajudansi Wakil Wali Kota pada kegiatan ${a}`,
  ],
  _: [
    a => `Melaksanakan tugas pendampingan pada kegiatan ${a}`,
    a => `Mendukung pelaksanaan kegiatan ${a}`,
  ],
};

// Kalimat untuk kehadiran di lapangan yang dicatat sendiri (supervisi).
const T_SUPERVISI = {
  kabag: [
    a => `Melakukan supervisi dan pengendalian keprotokolan di lokasi kegiatan ${a}`,
    a => `Mengawasi kinerja tim protokol dan komunikasi pimpinan di lokasi kegiatan ${a}`,
    a => `Memantau langsung pelaksanaan keprotokolan dan dokumentasi pada kegiatan ${a}`,
  ],
  kasubbag_protokol: [
    a => `Melakukan supervisi teknis keprotokolan di lokasi kegiatan ${a}`,
    a => `Mengawasi pelaksanaan tugas tim protokol di lokasi kegiatan ${a}`,
  ],
  kasubbag_komdokpim: [
    a => `Melakukan supervisi peliputan dan dokumentasi di lokasi kegiatan ${a}`,
    a => `Mengawasi pelaksanaan tugas tim komunikasi pimpinan di lokasi kegiatan ${a}`,
  ],
  _: [a => `Melakukan supervisi pelaksanaan kegiatan ${a} di lokasi`],
};

// Menu supervisi lapangan hanya untuk pejabat struktural; kegiatan lapangan staf
// dihitung dari penugasannya.
export const PERAN_SUPERVISI = ["kabag", "kasubbag_protokol", "kasubbag_komdokpim", "superadmin"];

/** Catatan supervisi milik `username` pada satu agenda, atau null. */
export function supervisiMilik(j, username) {
  let d = j && j.supervisi;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const x = d && d[username];
  return x && typeof x === "object" ? x : null;
}

/**
 * Link bukti dukung sebuah agenda dari arsip Google Drive kantor.
 * Rencana aksi naskah memakai salinan naskah sambutan; yang lain salinan undangan.
 * Bila berkas itu belum diarsipkan, dicoba berkas yang lain. Tidak ada di arsip: "".
 */
export function buktiAgenda(j, arsip, ra) {
  if (!j || !arsip || j.terbatas === true) return "";
  const ambil = u => (typeof u === "string" && arsip[u] && arsip[u].d) || "";
  const naskah = ra === "naskahSusun" || ra === "naskahSah";
  const utama = naskah ? ambil(j.sambutanFile) : ambil(j.undanganFile);
  return utama || (naskah ? ambil(j.undanganFile) : ambil(j.sambutanFile));
}

// Peta riwayat alur Hibot (timeline.action) -> rencana aksi + kalimat.
// prioritas: bila satu agenda punya beberapa aksi pada RA dan hari yang sama,
// yang prioritasnya paling tinggi yang dipakai (satu baris saja).
const AKSI = {
  create:                { ra: "input", p: 1, t: a => `Menginput usulan agenda ${a} ke aplikasi Prokopim Hibot` },
  submit:                { ra: "input", p: 2, t: a => `Menginput dan mengajukan usulan agenda ${a} untuk diverifikasi` },
  resubmit:              { ra: "input", p: 2, t: a => `Memperbaiki dan mengajukan kembali usulan agenda ${a}` },
  usulan_edit_diajukan:  { ra: "input", p: 1, t: a => `Mengajukan perubahan data agenda ${a}` },
  upload_undangan:       { ra: "input", p: 0, t: a => `Mengunggah dan mengarsipkan undangan kegiatan ${a}` },
  forward_to_kabag:      { ra: "verifikasi", p: 2, t: a => `Memverifikasi kelengkapan usulan agenda ${a} dan meneruskannya kepada Kepala Bagian` },
  return_by_kasubbag:    { ra: "verifikasi", p: 1, t: a => `Memeriksa usulan agenda ${a} dan mengembalikannya untuk diperbaiki` },
  usulan_edit_ke_kabag:  { ra: "verifikasi", p: 1, t: a => `Memverifikasi usulan perubahan agenda ${a}` },
  penugasan_personil:    { ra: "penugasan", p: 1, t: a => `Menetapkan personel yang bertugas pada kegiatan ${a}` },
  publish:               { ra: "persetujuan", p: 3, t: a => `Menelaah dan menyetujui jadwal pimpinan pada kegiatan ${a}` },
  recall_published:      { ra: "persetujuan", p: 1, t: a => `Menelaah ulang jadwal pimpinan pada kegiatan ${a}` },
  usulan_edit_disetujui: { ra: "persetujuan", p: 2, t: a => `Menelaah dan menyetujui perubahan jadwal kegiatan ${a}` },
  upload_sambutan:       { ra: "naskahSusun", p: 2, t: a => `Menyusun dan mengunggah naskah sambutan pimpinan untuk kegiatan ${a}` },
  sambutan_diajukan:     { ra: "naskahSusun", p: 1, t: a => `Mengajukan naskah sambutan pimpinan untuk kegiatan ${a}` },
  sambutan_diteruskan:   { ra: "naskahSusun", p: 3, t: a => `Memeriksa dan meneruskan naskah sambutan pimpinan untuk kegiatan ${a}` },
  sambutan_disahkan:     { ra: "naskahSah", p: 2, t: a => `Menelaah dan mengesahkan naskah sambutan pimpinan untuk kegiatan ${a}` },
  sambutan_dikembalikan: { ra: "naskahSah", p: 1, t: a => `Menelaah naskah sambutan pimpinan untuk kegiatan ${a} dan mengembalikannya untuk diperbaiki` },
  berita_dipilih:        { ra: "publikasi", p: 1, t: a => `Menyeleksi dan menetapkan berita kegiatan ${a} untuk dipublikasikan` },
  wk_hadir:              { ra: "konfirmasi", p: 2, t: a => `Mengonfirmasi kehadiran Wali Kota pada kegiatan ${a}` },
  wk_diwakilkan:         { ra: "konfirmasi", p: 2, t: a => `Mengoordinasikan perwakilan Wali Kota pada kegiatan ${a}` },
  wk_batal:              { ra: "konfirmasi", p: 1, t: a => `Mengoordinasikan pembatalan kehadiran Wali Kota pada kegiatan ${a}` },
  wwk_hadir:             { ra: "konfirmasi", p: 2, t: a => `Mengonfirmasi kehadiran Wakil Wali Kota pada kegiatan ${a}` },
  wwk_diwakilkan:        { ra: "konfirmasi", p: 2, t: a => `Mengoordinasikan perwakilan Wakil Wali Kota pada kegiatan ${a}` },
  wwk_tidak_hadir:       { ra: "konfirmasi", p: 1, t: a => `Mengonfirmasi ketidakhadiran Wakil Wali Kota pada kegiatan ${a}` },
  delegasi_to_wwk:       { ra: "konfirmasi", p: 3, t: a => `Mengoordinasikan pendelegasian kegiatan ${a} kepada Wakil Wali Kota` },
  delegasi_jajaran:      { ra: "konfirmasi", p: 3, t: a => `Mengoordinasikan pendelegasian kegiatan ${a} kepada jajaran` },
};

// Kepala Bagian: unggah undangan dihitung sebagai bagian dari telaah.
const AKSI_KABAG = { upload_undangan: { ra: "persetujuan", p: 0, t: a => `Menelaah undangan kegiatan ${a}` } };

// Kalimat gabungan untuk mode ringkas.
const RINGKAS = {
  input:       n => `Menginput dan mengajukan ${n} usulan agenda pimpinan ke aplikasi Prokopim Hibot`,
  verifikasi:  n => `Memverifikasi ${n} usulan agenda pimpinan`,
  penugasan:   n => `Menetapkan personel yang bertugas pada ${n} kegiatan pimpinan`,
  persetujuan: n => `Menelaah dan menyetujui ${n} jadwal kegiatan pimpinan`,
  naskahSusun: n => `Menyusun dan memeriksa ${n} naskah sambutan pimpinan`,
  naskahSah:   n => `Menelaah dan mengesahkan ${n} naskah sambutan pimpinan`,
  publikasi:   n => `Menyeleksi dan menetapkan ${n} berita kegiatan pimpinan untuk dipublikasikan`,
  konfirmasi:  n => `Mengoordinasikan konfirmasi kehadiran pimpinan pada ${n} agenda`,
};

// e-Kinerja menolak nama kegiatan harian lebih dari 255 karakter
// ("Kegiatan maksimal 255 karakter"). Semua kalimat dijaga di bawah batas ini.
export const MAKS_KEGIATAN = 255;

/** Memendekkan teks pada batas kata, diakhiri "…", paling panjang `maks` karakter. */
export function pendekkan(s, maks = MAKS_KEGIATAN) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= maks) return s;
  let t = s.slice(0, maks - 1);
  const spasi = t.lastIndexOf(" ");
  if (spasi > maks * 0.6) t = t.slice(0, spasi);
  return t.replace(/[\s,;:.\-–]+$/, "") + "…";
}

/** Kalimat gabungan: sebanyak mungkin nama acara, sisanya "dan N kegiatan lainnya". */
function kalimatGabungan(awal, daftar, maks = MAKS_KEGIATAN) {
  const nama = daftar.map(a => pendekkan(a, 70));
  for (let k = nama.length; k > 0; k--) {
    const sisa = nama.length - k;
    const t = awal + ": " + nama.slice(0, k).join("; ") + (sisa ? "; dan " + sisa + " kegiatan lainnya" : "");
    if (t.length <= maks) return t;
  }
  return pendekkan(awal, maks);
}

const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const HARI = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];

// ---------- utilitas waktu (semua dalam Wita, UTC+8) ----------
const pad = n => String(n).padStart(2, "0");
const keMenit = s => {
  const m = String(s || "").trim().match(/^(\d{1,2})[.:](\d{2})/);
  return m ? (+m[1]) * 60 + (+m[2]) : null;
};
const keJam = m => { m = Math.max(0, Math.min(m, 23 * 60 + 59)); return pad(Math.floor(m / 60)) + ":" + pad(m % 60); };
const GESER_ZONA = { WIB: 60, WITA: 0, WIT: -60 }; // menit ditambahkan agar jadi Wita

function waktuWita(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return null;
  const w = new Date(d.getTime() + 8 * 3600 * 1000);
  return { tanggal: w.toISOString().slice(0, 10), menit: w.getUTCHours() * 60 + w.getUTCMinutes() };
}

export function namaHari(tgl) { return HARI[new Date(tgl + "T00:00:00Z").getUTCDay()]; }
export function labelBulan(bulan) { const [y, m] = bulan.split("-"); return BULAN[+m - 1] + " " + y; }
export function tanggalPanjang(tgl) { const [y, m, d] = tgl.split("-"); return (+d) + " " + BULAN[+m - 1] + " " + y; }

// ---------- merapikan nama acara ----------
const KECIL = new Set(["dan","di","ke","dari","yang","untuk","pada","dengan","oleh","tentang","atas","serta","dalam","bagi","atau","se"]);
const SINGKATAN = /^(DPRD|DPR|HUT|RI|TNI|POLRI|POLRES|POLDA|BAZNAS|OPD|ASN|PKK|KORPRI|BPK|BPKP|KPU|BAWASLU|RT|RW|UMKM|APBD|RKA|RKPD|SKPD|BUMN|BUMD|PDAM|PLN|MTQ|STQ|IKN|DKISP|BKPSDM|BAPPEDA|SAKIP|SPBE|PAUD|SD|SMP|SMA|SMK|MUI|NU|FKUB|KNPI|IDI|PGRI|BPJS|LKPJ|LKPD|LPJ|PAD|PBB|KB|TP|UPTD|PT|CV|PERUMDA|WITA|WIB|TA|T\.A\.|KALTARA)$/;
const ROMAWI = /^(?=[MDCLXVI]+$)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

export function rapikanAcara(s) {
  s = String(s || "").replace(/\s+/g, " ").trim().replace(/[.;,]+$/, "");
  if (!s) return "(tanpa nama acara)";
  const huruf = s.replace(/[^A-Za-z]/g, "");
  const besar = huruf.replace(/[^A-Z]/g, "").length;
  if (huruf.length < 8 || besar / huruf.length < 0.8) return s;
  return s.split(" ").map((w, i) => {
    const bersih = w.replace(/[^A-Za-z.]/g, "");
    if (SINGKATAN.test(bersih) || ROMAWI.test(bersih) || /\d/.test(w)) return w;
    const low = w.toLowerCase();
    if (i > 0 && KECIL.has(low)) return low;
    return low.replace(/(^|[-(/"'])([a-z])/g, (m, p, c) => p + c.toUpperCase());
  }).join(" ");
}

// ---------- mesin utama ----------
export function susunKinerjaHarian({ jadwal, pegawai, bulan, opsi = {} }) {
  const user = pegawai.username;
  const role = pegawai.role || "";
  const durL = opsi.durasiLapangan ?? 120;
  const durA = opsi.durasiAdmin ?? 30;
  const namaRA = k => (opsi.namaRA && opsi.namaRA[k]) || (k === "lapangan" && RA_LAPANGAN[role]) || RA[k].nama;
  const peta = role === "kabag" ? { ...AKSI, ...AKSI_KABAG } : AKSI;
  const arsip = opsi.arsip || null;
  const kelompok = new Map(); // kunci: ra|idAgenda|tanggal
  const baris = [];

  for (const j of jadwal || []) {
    const acara = j.terbatas === true ? "kegiatan terbatas pimpinan" : rapikanAcara(j.namaAcara);

    // 1) Riwayat alur: apa yang dikerjakan pegawai ini di aplikasi
    for (const [i, e] of (j.timeline || []).entries()) {
      if (!e || e.actor !== user) continue;
      // Kehadiran yang kosong karena jadwalnya berubah bukan pembatalan oleh pegawai ini.
      if (sebabKosong(j.timeline, i)) continue;
      const def = peta[e.action];
      if (!def) continue;
      if (def.ra === "konfirmasi" && /^(walikota|wakilwalikota)$/.test(e.actor_role || "")) continue;
      const w = waktuWita(e.at);
      if (!w || w.tanggal.slice(0, 7) !== bulan) continue;
      const kunci = def.ra + "|" + j.id + "|" + w.tanggal;
      const lama = kelompok.get(kunci);
      if (lama) {
        if (def.p > lama.p) { lama.p = def.p; lama.aktivitas = def.t(acara); lama.mulaiM = w.menit; }
        continue;
      }
      kelompok.set(kunci, { ra: def.ra, p: def.p, tanggal: w.tanggal, mulaiM: w.menit, akhirM: w.menit,
        aktivitas: def.t(acara), acara, idAgenda: j.id, bukti: buktiAgenda(j, arsip, def.ra), sumber: "Riwayat alur Hibot" });
    }

    // 2) Penugasan lapangan: pegawai tercantum sebagai personel agenda yang disetujui,
    //    atau mencatat sendiri bahwa ia turun ke lapangan (supervisi).
    const sup = supervisiMilik(j, user);
    const personel = (j.personil || []).includes(user);
    if (j.alur === "disetujui" && (personel || sup) && String(j.tanggal || "").slice(0, 7) === bulan) {
      let mulai = keMenit(j.jam);
      if (mulai == null) mulai = 8 * 60;
      const geser = GESER_ZONA[String(j.zona || "WITA").toUpperCase()] ?? 0;
      let akhir = keMenit(j.jamSelesai);
      akhir = akhir != null && akhir > keMenit(j.jam) ? akhir + geser : null;
      mulai += geser;
      if (akhir == null || akhir <= mulai) akhir = mulai + durL;
      // Jam yang dicatat sendiri (sudah dalam Wita) didahulukan.
      if (sup) {
        const t = keMenit(sup.jamTiba), s2 = keMenit(sup.jamSelesai);
        if (t != null) { mulai = t; if (akhir <= mulai) akhir = mulai + durL; }
        if (s2 != null && s2 > mulai) akhir = s2;
      }
      kelompok.set("lapangan|" + j.id + "|" + j.tanggal, { ra: "lapangan", p: 9, tanggal: j.tanggal,
        mulaiM: mulai, akhirM: akhir, lapangan: true, supervisi: !personel, acara, idAgenda: j.id,
        bukti: buktiAgenda(j, arsip, "lapangan"), sumber: personel ? "Penugasan personel Hibot" : "Catatan supervisi lapangan" });
    }
  }

  // Bentuk baris. Mode ringkas (bawaan): aktivitas sejenis pada hari yang sama
  // digabung menjadi satu baris dengan kuantitas = jumlah agenda.
  let isi = [...kelompok.values()].map(k => ({ ...k, akhirM: k.lapangan ? k.akhirM : k.mulaiM, jumlah: 1, daftar: [k.acara] }));
  if (opsi.ringkas !== false) {
    const g = new Map();
    for (const k of isi) {
      if (k.lapangan) { g.set(Symbol(), k); continue; }
      const kunci = k.ra + "|" + k.tanggal, lama = g.get(kunci);
      if (!lama) { g.set(kunci, k); continue; }
      lama.mulaiM = Math.min(lama.mulaiM, k.mulaiM);
      lama.akhirM = Math.max(lama.akhirM, k.mulaiM);
      lama.jumlah++; lama.daftar.push(k.acara);
      if (!lama.bukti && k.bukti) lama.bukti = k.bukti;
    }
    isi = [...g.values()];
  }
  const tpl = T_LAPANGAN[role] || (role === "admin_rk" ? T_LAPANGAN.staf : T_LAPANGAN._);
  const tplSup = T_SUPERVISI[role] || T_SUPERVISI._;
  let iLap = 0, iSup = 0;
  const kunciUrut = k => k.tanggal + String(k.mulaiM).padStart(4, "0");
  isi.sort((a, b) => kunciUrut(a).localeCompare(kunciUrut(b)) || String(a.ra).localeCompare(b.ra));
  for (const k of isi) {
    const mulaiM = k.lapangan ? k.mulaiM : Math.floor(k.mulaiM / 5) * 5;
    // Aksi di aplikasi: tiap agenda dihitung durA menit, dimulai dari aksi pertama hari itu.
    const akhirM = k.lapangan ? k.akhirM : Math.min(Math.max(k.akhirM, mulaiM) + durA, mulaiM + durA * k.jumlah);
    let aktivitas = k.supervisi ? tplSup[iSup++ % tplSup.length](k.acara)
      : k.lapangan ? tpl[iLap++ % tpl.length](k.acara) : k.aktivitas;
    if (k.jumlah > 1) aktivitas = kalimatGabungan(RINGKAS[k.ra](k.jumlah), k.daftar);
    aktivitas = pendekkan(aktivitas);
    baris.push({
      tanggal: k.tanggal, mulai: keJam(mulaiM), selesai: keJam(akhirM), aktivitas,
      kuantitas: k.jumlah, satuan: RA[k.ra].satuan, ra: k.ra, raNama: namaRA(k.ra), jenis: RA[k.ra].jenis,
      acara: k.daftar.join("; "), sumber: k.sumber, bukti: k.bukti || "",
    });
  }

  // 3) Opsional: rencana aksi non-trajectory laporan bulanan (3 tahap di akhir bulan)
  if (opsi.laporanBulanan) {
    const kerja = hariKerja(bulan);
    const tiga = kerja.slice(-3);
    const tahap = [
      "Menghimpun data agenda dan dokumentasi kegiatan pimpinan",
      "Menyusun draf laporan kegiatan pimpinan",
      "Memfinalkan dan menyampaikan laporan kegiatan pimpinan",
    ];
    tiga.forEach((t, i) => baris.push({
      tanggal: t, mulai: "13:30", selesai: "15:30",
      aktivitas: tahap[i] + " bulan " + labelBulan(bulan),
      kuantitas: i === tiga.length - 1 ? 1 : 0, satuan: "Laporan", ra: "laporan",
      raNama: namaRA("laporan") + " " + labelBulan(bulan), jenis: RA.laporan.jenis, acara: "", sumber: "Tahapan laporan bulanan",
    }));
    baris.sort((a, b) => (a.tanggal + a.mulai).localeCompare(b.tanggal + b.mulai));
  }

  return nomori(baris, opsi);
}

/**
 * Menyusun daftar rencana aksi dari baris, lalu menomori keduanya. Tanpa
 * `nomor`, rencana aksi dinomori berurutan; `nomor` { kunci: no } memakai nomor
 * yang sudah ada.
 */
function nomori(baris, opsi = {}, nomor = null) {
  const urutanRA = Object.keys(RA);
  const rekap = new Map();
  for (const b of baris) {
    const kunci = b.kunciRA || b.ra;
    const r = rekap.get(kunci) || { kunci, ra: b.ra, nama: b.raNama, jenis: b.jenis, target: 0, satuan: b.jenis === "Non-Trajectory" ? "Kegiatan" : b.satuan, hari: new Set(), perBulan: {} };
    r.target += b.jenis === "Non-Trajectory" ? 0 : b.kuantitas;
    const bln = b.tanggal.slice(0, 7);
    r.perBulan[bln] = b.jenis === "Non-Trajectory" ? 1 : (r.perBulan[bln] || 0) + b.kuantitas;
    r.hari.add(b.tanggal);
    rekap.set(kunci, r);
  }
  const rencanaAksi = [...rekap.values()]
    .sort((a, b) => urutanRA.indexOf(a.ra) - urutanRA.indexOf(b.ra) || a.kunci.localeCompare(b.kunci))
    .map((r, i) => ({
      no: (nomor && nomor[r.kunci]) || i + 1, kunci: r.kunci, nama: r.nama, jenis: r.jenis,
      target: r.jenis === "Non-Trajectory" ? 1 : r.target, satuan: r.satuan,
      targetWaktu: r.hari.size, satuanWaktu: "Hari", perBulan: r.perBulan,
      rhk: (opsi.rhk && opsi.rhk[r.ra]) || "",
    }));
  const noRA = Object.fromEntries(rencanaAksi.map(r => [r.kunci, r.no]));
  baris.forEach((b, i) => { b.no = i + 1; b.noRA = noRA[b.kunciRA || b.ra]; });
  return { baris, rencanaAksi };
}

// ---------- periode: bulan, triwulan, atau rentang tanggal ----------
export const MAKS_BULAN = 12;

/** Bulan-bulan ("YYYY-MM") yang tersentuh rentang tanggal, urut. */
export function bulanDalam(dari, sampai) {
  const out = [];
  let [y, m] = dari.split("-").map(Number);
  for (let b = dari.slice(0, 7); b <= sampai.slice(0, 7); b = y + "-" + pad(m)) { out.push(b); if (++m > 12) { m = 1; y++; } }
  return out;
}

/** Alasan rentang tidak bisa dipakai, atau "" bila sah. */
export function periksaRentang(dari, sampai) {
  const sah = t => /^20\d{2}-\d{2}-\d{2}$/.test(t || "");
  if (!sah(dari) || !sah(sampai)) return "Isi tanggal awal dan tanggal akhir.";
  if (dari > sampai) return "Tanggal akhir lebih awal daripada tanggal awal.";
  if (bulanDalam(dari, sampai).length > MAKS_BULAN) return "Rentang paling panjang " + MAKS_BULAN + " bulan.";
  return "";
}

/** { label, kode } sebuah rentang: bulan penuh, triwulan penuh, atau tanggal awal s.d. akhir. */
export function uraiPeriode(dari, sampai) {
  const sama = jenis => { const r = rentangPeriode(jenis, dari); return r.dari === dari && r.sampai === sampai; };
  if (sama("bulan")) return { label: labelBulan(dari.slice(0, 7)), kode: dari.slice(0, 7) };
  if (sama("triwulan")) {
    const n = Math.floor((+dari.slice(5, 7) - 1) / 3), y = dari.slice(0, 4);
    return { label: "Triwulan " + ["I", "II", "III", "IV"][n] + " " + y, kode: "TW" + (n + 1) + "-" + y };
  }
  if (dari === sampai) return { label: tanggalPanjang(dari), kode: dari };
  const awal = dari.slice(0, 4) === sampai.slice(0, 4) ? tanggalPanjang(dari).slice(0, -5) : tanggalPanjang(dari);
  return { label: awal + " s.d. " + tanggalPanjang(sampai), kode: dari + "-sd-" + sampai };
}

/**
 * Kinerja harian dari `dari` s.d. `sampai` (inklusif). Disusun per bulan dengan
 * susunKinerjaHarian lalu dipotong, supaya kalimat dan jam sebuah kegiatan sama,
 * entah ditarik per bulan, per triwulan, atau dalam rentang. Rentang di dalam
 * satu bulan memakai nomor rencana aksi bulan itu.
 */
export function susunPeriode({ jadwal, pegawai, dari, sampai, opsi = {} }) {
  const bulan = bulanDalam(dari, sampai);
  const per = bulan.map(b => susunKinerjaHarian({ jadwal, pegawai, bulan: b, opsi }));
  const satu = bulan.length === 1;
  const baris = per.flatMap(h => h.baris).filter(b => b.tanggal >= dari && b.tanggal <= sampai);
  // Laporan bulanan: satu rencana aksi untuk tiap bulannya.
  if (!satu) baris.forEach(b => { if (b.ra === "laporan") b.kunciRA = "laporan|" + b.tanggal.slice(0, 7); });
  const nomor = satu ? Object.fromEntries(per[0].rencanaAksi.map(r => [r.kunci, r.no])) : null;
  return { ...nomori(baris, opsi, nomor), bulan };
}

/**
 * Apakah baris sudah terlaksana pada saat `kini` (ms). Kegiatan lapangan dan tahap
 * laporan dihitung sesudah jam selesainya; aksi di aplikasi sejak tombolnya ditekan.
 */
export function sudahTerlaksana(b, kini = Date.now()) {
  const w = waktuWita(kini);
  if (b.tanggal !== w.tanggal) return b.tanggal < w.tanggal;
  return keMenit(b.ra === "lapangan" || b.ra === "laporan" ? b.selesai : b.mulai) <= w.menit;
}

/** Hari kerja dalam sebulan: tanpa akhir pekan, libur nasional, dan cuti bersama. */
export function hariKerja(bulan) {
  const [y, m] = bulan.split("-").map(Number);
  const out = [];
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) break;
    const h = dt.getUTCDay();
    const tgl = dt.toISOString().slice(0, 10);
    if (h !== 0 && h !== 6 && !hariLibur(tgl)) out.push(tgl);
  }
  return out;
}

// Berkas CSV untuk diimpor ke Bot Progres Harian (satu berkas, bisa berisi
// beberapa bulan). Rencana aksi ditulis dengan NAMANYA, bukan nomornya, karena
// nomor rencana aksi berbeda dari bulan ke bulan.
export const KOLOM_CSV_BOT = ["tanggal", "jam_mulai", "jam_selesai", "rencana_aksi", "kegiatan", "kuantitas", "satuan", "link_bukti"];
export function csvBot(baris) {
  const sel = v => { const s = String(v ?? "").replace(/\s+/g, " ").trim(); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const isi = baris.map(b => [b.tanggal, b.mulai, b.selesai, b.raNama, b.aktivitas, b.kuantitas, b.satuan, b.bukti || ""].map(sel).join(";"));
  return "\ufeff" + [KOLOM_CSV_BOT.join(";"), ...isi].join("\r\n") + "\r\n";
}

// Satu baris teks per aktivitas, untuk ditempel ke bot pengisi:
// YYYY-MM-DD | HH:MM-HH:MM | no rencana aksi | nama kegiatan harian | kuantitas | link bukti (bila ada)
export function teksBot(baris) {
  const bersih = t => String(t ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  return baris.map(b => {
    const kol = [b.tanggal, b.mulai + "-" + b.selesai, b.noRA, bersih(b.aktivitas), b.kuantitas];
    if (b.bukti) kol.push(b.bukti);
    return kol.join(" | ");
  }).join("\n");
}
