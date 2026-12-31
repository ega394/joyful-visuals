/**
 * src/lib/agendaTerbatas.js — agenda terbatas: siapa yang boleh melihat.
 *
 * Di data agenda:
 *   terbatas    true bila isinya hanya untuk orang tertentu
 *   bolehLihat  username yang dipilih, selain yang selalu boleh di bawah ini
 *
 * Selalu boleh: Kabag dan Kasubbag Protokol (juga PLH-nya), pembuat agenda,
 * petugas yang ditunjuk pada agenda itu, dan pimpinan yang bersangkutan.
 * Yang lain hanya menerima salinan samaran (`samarkan`): "Kegiatan terbatas"
 * beserta waktunya. Penyamaran dilakukan peladen (api/_data.mjs), jadi isinya
 * tidak pernah sampai ke perangkat yang tidak berhak. Modul murni tanpa DOM.
 */
import { punyaPeran } from "./plh.js";

export const NAMA_SAMARAN = "Kegiatan terbatas";
const SELALU = ["kabag", "kasubbag_protokol", "superadmin"];
const PENANDA = ["kabag", "kasubbag_protokol", "admin_rk", "superadmin"];
const PEMBUKA = ["kabag", "superadmin"];
export const PENDAMPING = {
  walikota: ["ajudan_walikota", "sespri_walikota"],
  wakilwalikota: ["ajudan_wakilwalikota", "sespri_wakilwalikota"],
};

const memegang = (u, daftar) => !!u && daftar.some((p) => punyaPeran(u, p));
export const isTerbatas = (ev) => ev?.terbatas === true;

/** Pembuat, personel, dan pemegang naskah agenda ini. */
export const petugasAgenda = (ev) =>
  [...new Set([ev?.submittedBy, ...(Array.isArray(ev?.personil) ? ev.personil : []), ev?.sambutanPenyusun, ev?.sambutanKasubbag, ev?.sambutanKabag].filter(Boolean))];

const pimpinanTerkait = (ev) => {
  const s = new Set(Array.isArray(ev?.untukPimpinan) ? ev.untukPimpinan : []);
  if (ev?.delegasiKeWWK) s.add("wakilwalikota");
  return s;
};

/** Boleh melihat tanpa perlu dipilih di daftar. */
export const selaluBoleh = (u, ev) =>
  !!u && (memegang(u, SELALU) || pimpinanTerkait(ev).has(u.role) || petugasAgenda(ev).includes(u.username));
export const bolehLihatAgenda = (u, ev) =>
  !isTerbatas(ev) || (!!u && (selaluBoleh(u, ev) || (Array.isArray(ev.bolehLihat) && ev.bolehLihat.includes(u.username))));

/** Salinan untuk yang tidak berhak. Agenda yang belum tayang tidak ditampilkan sama sekali (alur "tertutup"). */
export function samarkan(ev) {
  return {
    id: ev.id, tertutup: true, terbatas: true, namaAcara: NAMA_SAMARAN,
    alur: ["disetujui", "dibatalkan"].includes(ev.alur) ? ev.alur : "tertutup",
    tanggal: ev.tanggal, jam: ev.jam, jamSelesai: ev.jamSelesai || "", zona: ev.zona || "WITA",
    untukPimpinan: Array.isArray(ev.untukPimpinan) ? ev.untukPimpinan : [], personil: [],
  };
}
export const untukPembaca = (u, ev) => (bolehLihatAgenda(u, ev) ? ev : samarkan(ev));

/** Isi untuk pesan WA dan notifikasi: tanpa nama, tempat, dan keterangan, siapa pun penerimanya. */
export function untukPesan(ev) {
  if (!isTerbatas(ev)) return ev;
  return { ...ev, namaAcara: NAMA_SAMARAN, lokasi: "rincian di aplikasi", penyelenggara: "", pakaian: "", kontak: "", catatan: "",
    buktiUndangan: "", catatanPimpinan: "", catatanPenugasan: "", alasanEdit: "", alasanHapus: "", catatanTolak: "" };
}

// ── Mengatur ─────────────────────────────────────────────────
export const bolehMenandai = (u, ev) => !!u && (memegang(u, PENANDA) || (!!ev?.submittedBy && ev.submittedBy === u.username));
export const bolehMembuka = (u) => memegang(u, PEMBUKA);
export const bolehAturDaftar = (u, ev) => !!u && (memegang(u, PEMBUKA) || (!!ev?.submittedBy && ev.submittedBy === u.username));

const daftarSah = (d) => Array.isArray(d) && d.length <= 100 && d.every((x) => typeof x === "string" && x.length > 0 && x.length <= 60);
const samaIsi = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());

/** Alasan penolakan bila `u` tidak berwenang atas perubahan akses dari `kini` ke `baru`; "" bila boleh. */
export function galatAkses(u, kini, baru) {
  if (baru.bolehLihat !== undefined && baru.bolehLihat !== null && !daftarSah(baru.bolehLihat)) return "Daftar yang boleh melihat tidak sah.";
  const dulu = isTerbatas(kini), jadi = isTerbatas(baru);
  if (dulu && !jadi) return bolehMembuka(u) ? "" : "Hanya Kabag yang dapat membuka kembali agenda terbatas.";
  if (!dulu && jadi) return bolehMenandai(u, baru) ? "" : "Hanya pembuat agenda, Admin RK, Kasubbag Protokol, atau Kabag yang dapat menandai agenda terbatas.";
  if (dulu && !samaIsi(kini.bolehLihat, baru.bolehLihat)) return bolehAturDaftar(u, kini) ? "" : "Daftar yang boleh melihat hanya diubah Kabag atau pembuat agenda.";
  return "";
}

/** Ajudan dan sespri pimpinan yang dituju: tercentang sejak awal, boleh dilepas. */
export const daftarBawaan = (users, untukPimpinan) => {
  const peran = (untukPimpinan || []).flatMap((p) => PENDAMPING[p] || []);
  return (users || []).filter((u) => !u.disabled && peran.includes(u.role)).map((u) => u.username);
};
/** Isian yang disimpan saat menandai. Penandanya ikut masuk daftar supaya tidak kehilangan akses. */
export function susunAkses(u, ev, daftar) {
  const isi = [...new Set(daftar || [])];
  if (u && !selaluBoleh(u, ev) && !isi.includes(u.username)) isi.push(u.username);
  return { terbatas: true, bolehLihat: isi };
}

/** Catatan riwayat atas perubahan akses; [] bila tidak ada. */
export function catatanAkses(kini, baru, dasar, nama = (x) => x) {
  const dulu = isTerbatas(kini), jadi = isTerbatas(baru);
  const tulis = (d) => (d || []).map(nama).join(", ") || null;
  if (!dulu && jadi) return [{ ...dasar, action: "akses_terbatas", note: tulis(baru.bolehLihat) }];
  if (dulu && !jadi) return [{ ...dasar, action: "akses_dibuka" }];
  if (dulu && !samaIsi(kini.bolehLihat, baru.bolehLihat)) return [{ ...dasar, action: "akses_daftar", note: tulis(baru.bolehLihat) }];
  return [];
}

// ── Pesan dari peramban ──────────────────────────────────────
/** Kabar WA (isian api/whatsapp.js) untuk agenda terbatas. */
const BEBAS = ["alasanHapus", "alasanEdit", "catatanTolak", "arahan", "catatanNaskah", "catatanPenugasan"];
export function samarkanWA(params) {
  const p = { ...params, namaAcara: NAMA_SAMARAN, lokasi: "rincian di aplikasi", penyelenggara: "-" };
  for (const k of BEBAS) if (p[k]) p[k] = "(baca di aplikasi)";
  return p;
}
export const ISI_NOTIFIKASI = NAMA_SAMARAN + ". Buka aplikasi untuk rinciannya.";
