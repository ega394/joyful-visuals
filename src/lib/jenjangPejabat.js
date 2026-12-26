/**
 * src/lib/jenjangPejabat.js — pengelompokan pejabat menurut jenjang jabatan,
 * dari tertinggi ke terendah, untuk pilihan "Diwakilkan kepada siapa?" dan
 * Buku Pejabat. Di dalam satu kelompok, urutannya mengikuti Buku Pejabat.
 */
export const JENJANG = ["Sekretaris Daerah", "Asisten", "Staf Ahli", "Sekretaris DPRD dan Inspektur", "Kepala Badan",
  "Kepala Dinas dan Satpol PP", "Direktur Rumah Sakit", "Camat", "Kepala Bagian", "Lainnya"];

// Daftar sepanjang ini atau kurang tampil biasa, tanpa judul kelompok dan pencarian.
export const BATAS_DAFTAR_PENDEK = 8;
// Kelompok teratas langsung terbuka: Sekda, Asisten, Staf Ahli.
export const JENJANG_TERBUKA = 3;

const rapi = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
const POLA = [
  [0, /^(sekretaris (daerah|kota)|sekda|sekkot)\b/],
  [1, /^asisten\b/],
  [2, /^staf ahli\b/],
  [3, /^(sekretaris (dprd|dewan)|sekwan|inspektur|inspektorat|ka\.? inspektorat)\b/],
  [8, /^(kepala bagian|kabag|ka\.? ?bagian|ka\.? ?bag)\b/],
  [6, /^(direktur|direktris|dirut|kepala rumah sakit)\b/],
  [7, /^camat\b/],
  [4, /^(kepala (pelaksana )?badan|kaban|kalaksa|ka\.? (badan|bpbd|bappeda|bpkpad|bkpsdm|kesbangpol|bakesbangpol))\b/],
  [5, /^(kepala (dinas|satuan)|kadis\w*|kasat ?pol|ka\.? )/],
];
/** Nomor kelompok (indeks JENJANG) untuk satu sebutan jabatan. */
export function jenjangJabatan(sebutan) {
  const s = rapi(sebutan).replace(/^(plt|plh|pj|pjs)\.? /, "");
  const p = POLA.find(([, re]) => re.test(s));
  return p ? p[0] : JENJANG.length - 1;
}

/** Urutkan menurut jenjang; urutan asal dipertahankan di dalam satu kelompok. */
export const urutJenjang = (daftar, ambil = (x) => x) => daftar
  .map((x, i) => ({ x, i, j: rapi(ambil(x)) ? jenjangJabatan(ambil(x)) : JENJANG.length }))
  .sort((a, b) => a.j - b.j || a.i - b.i).map((o) => o.x);

/** [{ jenjang, judul, isi: [sebutan] }] tanpa kelompok kosong; `cari` menyaring kata demi kata. */
export function kelompokPejabat(daftar, cari = "") {
  const kata = rapi(cari).split(" ").filter(Boolean);
  const cocok = daftar.filter((s) => kata.every((k) => rapi(s).includes(k)));
  return JENJANG.map((judul, jenjang) => ({ jenjang, judul, isi: cocok.filter((s) => jenjangJabatan(s) === jenjang) }))
    .filter((k) => k.isi.length);
}

/**
 * Baris Buku Pejabat per kelompok jenjang: [{ jenjang, judul, isi: [{ p, i }] }]
 * (`i` = letak di daftar asal). Baris tanpa jabatan tampil paling atas supaya
 * segera dilengkapi. `cari` mencocokkan jabatan dan nama.
 */
export function kelompokBuku(daftar, cari = "") {
  const kata = rapi(cari).split(" ").filter(Boolean);
  const baris = daftar.map((p, i) => ({ p, i })).filter(({ p }) => { const t = rapi(p.sebutan + " " + p.nama); return kata.every((k) => t.includes(k)); });
  const kosong = baris.filter(({ p }) => !rapi(p.sebutan));
  return [
    ...(kosong.length ? [{ jenjang: -1, judul: "Belum ada jabatan", isi: kosong }] : []),
    ...JENJANG.map((judul, jenjang) => ({ jenjang, judul, isi: baris.filter(({ p }) => rapi(p.sebutan) && jenjangJabatan(p.sebutan) === jenjang) })).filter((k) => k.isi.length),
  ];
}

/** Bentuk baku untuk mengenali jabatan sama yang ditulis berbeda (hanya saat impor). */
export const jabatanBaku = (s) => rapi(s).replace(/\bkesra\b/g, "kesejahteraan rakyat").replace(/^sekda\b/, "sekretaris daerah")
  .replace(/\badministrasi pembangunan\b/g, "pembangunan").replace(/^kabag\b/, "kepala bagian").replace(/^kadis\b/, "kepala dinas")
  .replace(/[.,]/g, "").replace(/\s+/g, " ").trim();

/** Isi satu baris dari satu kontak: nomor diperbarui, jabatan dan nama hanya bila masih kosong. */
export const isiBaris = (x, k) => ({ ...x, nomor: k.nomor || x.nomor,
  nama: String(x.nama || "").trim() ? x.nama : (k.nama || ""),
  sebutan: String(x.sebutan || "").trim() ? x.sebutan : (k.jabatan || "") });

/**
 * Gabungkan kontak impor ke daftar Buku Pejabat. Baris yang sudah ada tidak
 * ditimpa: sebutannya dipakai mencocokkan WA otomatis, dan nomornya bisa jadi
 * sudah diperiksa. Yang kosong dilengkapi; nomor yang berbeda dilaporkan.
 * Mengembalikan { daftar (urut jenjang), tambah, lengkap, beda: [sebutan] }.
 */
export function gabungKontak(daftar, kontak, baru) {
  const angka = (n) => String(n || "").replace(/\D/g, "").replace(/^62/, "0");
  const hasil = daftar.map((x) => ({ ...x }));
  let tambah = 0, lengkap = 0;
  const beda = [];
  for (const k of kontak) {
    const jabatan = String(k.jabatan || "").replace(/\s+/g, " ").trim();
    const ada = (jabatan && hasil.find((x) => x.sebutan && jabatanBaku(x.sebutan) === jabatanBaku(jabatan)))
      || (k.nomor && hasil.find((x) => angka(x.nomor) === angka(k.nomor) && (!jabatan || !String(x.sebutan || "").trim())));
    if (!ada) {
      if (!k.nomor && !jabatan) continue;
      hasil.push({ ...baru(jabatan), nama: k.nama || "", nomor: k.nomor || "" }); tambah++;
      continue;
    }
    let isi = false;
    for (const [m, v] of [["sebutan", jabatan], ["nama", k.nama], ["nomor", k.nomor]]) if (v && !String(ada[m] || "").trim()) { ada[m] = v; isi = true; }
    if (isi) lengkap++;
    if (k.nomor && angka(ada.nomor) !== angka(k.nomor)) beda.push(ada.sebutan || ada.nama);
  }
  return { daftar: urutJenjang(hasil, (x) => x.sebutan), tambah, lengkap, beda };
}
