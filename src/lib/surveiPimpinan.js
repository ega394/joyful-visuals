// Survei Kepuasan Pimpinan atas Layanan Keprotokolan dan Komunikasi Pimpinan
// — alat ukur IKU 1. Satu sumber untuk kuesioner cetak
// (scripts/survei-pimpinan-pdf.mjs), formulir di aplikasi, peladen
// (api/_surveiPimpinan.mjs), dan kartu Indikator Kinerja.
//
// Butir diturunkan dari Perwali Tarakan 20/2026 Pasal 19 ayat (3); skala 1–4
// dan konversi ×25 mengacu PermenPAN-RB 14/2017, sedangkan kategori nilainya
// ditetapkan sendiri (lihat kategoriNilai). Responden: Wali Kota
// dan Wakil Wali Kota (sensus), sekali setahun. Nilai 0 = TM (tidak menilai)
// dan tidak ikut dihitung.

// Target 2027 berupa predikat Sangat baik (keputusan Kabag, 28 Desember 2026): tercapai mulai
// batas bawahnya. Batasnya sama dengan KATEGORI di bawah.
export const TARGET = 87.5;
export const TARGET_TEKS = "Sangat baik (87,50–100)";
export const BATAS_HARI = 15;          // terbuka tgl 1–15 Januari tahun berikutnya
export const HARI_PENGINGAT = [1, 8, 13];
export const SARAN_MAKS = 1000;
// Pindaian lembar asli (bukti dukung): PDF atau foto, tersimpan privat.
export const LEMBAR_MAKS = 6;                    // berkas per pimpinan per tahun
export const LEMBAR_UKURAN_MAKS = 10 * 1024 * 1024;
export const LEMBAR_JENIS = ["application/pdf", "image/jpeg", "image/png"];
/** Pesan kesalahan berkas { type|jenis, size|ukuran }, atau null bila boleh diunggah. */
export function periksaLembar(b) {
  const ukuran = Number(b?.size ?? b?.ukuran ?? 0);
  if (!LEMBAR_JENIS.includes(b?.type ?? b?.jenis)) return "Lembar harus berupa PDF atau foto (JPG/PNG).";
  if (!(ukuran > 0)) return "Berkas kosong.";
  if (ukuran > LEMBAR_UKURAN_MAKS) return "Ukuran satu berkas paling besar 10 MB.";
  return null;
}
export const RESPONDEN = ["walikota", "wakilwalikota"];
export const LABEL_RESPONDEN = { walikota: "Wali Kota", wakilwalikota: "Wakil Wali Kota" };

export const BAGIAN = [
  { kode: "A", nama: "Layanan Keprotokolan" },
  { kode: "B", nama: "Layanan Komunikasi Pimpinan" },
  { kode: "C", nama: "Petugas dan Sarana" },
];

const P = "Produk spesifikasi jenis pelayanan", W = "Waktu penyelesaian", S = "Sistem, mekanisme, dan prosedur";
// [bagian, pernyataan, huruf Pasal 19 ayat (3), unsur PermenPAN-RB 14/2017]
const DATA = [
  ["A", "Ketepatan dan kelengkapan informasi jadwal acara (waktu, tempat, susunan acara, pakaian, dan peran Bapak dalam acara)", "d, e", P],
  ["A", "Ketepatan waktu penyampaian jadwal serta pemberitahuan bila ada perubahan", "d, e", W],
  ["A", "Pengaturan tata tempat, tata upacara, dan tata penghormatan pada acara resmi", "b", P],
  ["A", "Koordinasi dengan penyelenggara dan Perangkat Daerah sehingga acara berjalan tertib dan tepat waktu", "c, f", S],
  ["A", "Pelaksanaan tata protokoler dalam penyambutan tamu Pemerintah Daerah", "a", P],
  ["A", "Penanganan disposisi kehadiran: pejabat yang ditunjuk mewakili menerima pemberitahuan dan bahan secara tepat waktu", "f", S],
  ["B", "Mutu naskah sambutan dan pidato (isi, data, dan bahasa sesuai acara)", "m", P],
  ["B", "Ketepatan waktu penyampaian naskah sambutan sebelum acara", "m", W],
  ["B", "Kelengkapan dan ketepatan waktu bahan rapat serta bahan kebijakan", "k, l", P],
  ["B", "Penghimpunan informasi penting dan mendesak, serta masukan dalam penyampaian informasi kepada publik", "g, h, i, j", P],
  ["B", "Ketepatan isi dan kecepatan penyelesaian notulensi rapat", "o", W],
  ["B", "Dokumentasi kegiatan serta publikasi dan peliputan media atas kegiatan Bapak", "n, p", P],
  ["C", "Kecakapan petugas dalam memahami dan melaksanakan tugas", "—", "Kompetensi pelaksana"],
  ["C", "Sikap petugas: sopan, sigap, dan menjaga kerahasiaan", "—", "Perilaku pelaksana"],
  ["C", "Tanggapan atas arahan, koreksi, dan keluhan Bapak", "—", "Penanganan pengaduan, saran, dan masukan"],
  ["C", "Secara umum, kesungguhan perbaikan layanan atas masukan dan arahan Bapak pada periode sebelumnya", "—", "Penanganan pengaduan, saran, dan masukan"],
  ["C", "Sarana pendukung layanan (aplikasi agenda pimpinan, perlengkapan acara, dan peralatan dokumentasi)", "—", "Sarana dan prasarana"],
];
export const BUTIR = DATA.map(([bagian, teks, huruf, unsur], i) => ({ kode: "b" + (i + 1), no: i + 1, bagian, teks, huruf, unsur }));
export const KODE_BUTIR = BUTIR.map((b) => b.kode);

export const SKALA = [
  { nilai: 1, label: "Tidak baik" },
  { nilai: 2, label: "Kurang baik" },
  { nilai: 3, label: "Baik" },
  { nilai: 4, label: "Sangat baik" },
  { nilai: 0, label: "Tidak menilai", pendek: "TM" },
];

export const SARAN = [
  { kode: "membantu", tanya: "Layanan yang paling membantu Bapak pada periode ini" },
  { kode: "perbaiki", tanya: "Hal yang perlu segera diperbaiki" },
  { kode: "arahan", tanya: "Arahan atau harapan Bapak untuk periode berikutnya" },
];

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const p2 = (n) => String(n).padStart(2, "0");
const tahunDari = (tgl) => Number(String(tgl).slice(0, 4));

/**
 * Kode periode untuk satu tahun. Survei semula triwulanan; sejak 28 Desember
 * 2026 diisi sekali setahun. Penilaian setahun disimpan dengan akhiran "-T4",
 * bentuk yang sudah diterima tabel, sehingga tidak perlu migrasi.
 */
export const kodeTahun = (tahun) => `${tahun}-T4`;
/** "2026-T4" → { tahun: 2026 } atau null. */
export function uraiPeriode(kode) {
  const m = /^(\d{4})-T4$/.exec(String(kode || ""));
  return m ? { tahun: +m[1] } : null;
}
export const labelPeriode = (kode) => { const p = uraiPeriode(kode); return p ? `Tahun ${p.tahun}` : ""; };

/**
 * Masa pengisian penilaian satu tahun:
 *   buka–tutup : formulir di akun pimpinan, 1–BATAS_HARI Januari tahun berikutnya
 *   cetak      : kuesioner cetak dapat dimasukkan Kabag sejak 1 Desember tahun itu
 */
export function masaIsi(kode) {
  const p = uraiPeriode(kode);
  if (!p) return null;
  const y = p.tahun + 1;
  return { buka: `${y}-01-01`, tutup: `${y}-01-${p2(BATAS_HARI)}`, cetak: `${p.tahun}-12-01` };
}
export function fmtTanggal(s) {
  const [y, m, d] = String(s || "").split("-").map(Number);
  return d ? `${d} ${BULAN[m - 1]} ${y}` : "";
}

/** Periode yang sedang terbuka untuk diisi pimpinan pada tanggal `tgl` (YYYY-MM-DD, WITA), atau null. */
export function periodeTerbuka(tgl) {
  const kode = kodeTahun(tahunDari(tgl) - 1);
  const masa = masaIsi(kode);
  return tgl >= masa.buka && tgl <= masa.tutup ? { kode, label: labelPeriode(kode), ...masa } : null;
}
/** Masa isi berikutnya yang belum dibuka (untuk pesan "dibuka lagi tanggal …"). */
export function masaBerikutnya(tgl) {
  const kode = kodeTahun(tahunDari(tgl));
  return { kode, label: labelPeriode(kode), ...masaIsi(kode) };
}

/** Pesan kesalahan, atau null bila sah. Jawaban: { b1..b17: 0–4 }, 0 = TM. */
export function periksaJawaban(jawaban, saran) {
  if (!jawaban || typeof jawaban !== "object") return "Jawaban belum diisi.";
  for (const b of BUTIR) {
    const v = jawaban[b.kode];
    if (!Number.isInteger(v) || v < 0 || v > 4) return `Butir ${b.no} belum dijawab.`;
  }
  if (!KODE_BUTIR.some((k) => jawaban[k] >= 1)) return "Paling sedikit satu butir harus dinilai.";
  if (saran != null) {
    if (typeof saran !== "object") return "Saran tidak sah.";
    for (const s of SARAN) {
      const t = saran[s.kode];
      if (t != null && typeof t !== "string") return "Saran tidak sah.";
      if (t && t.length > SARAN_MAKS) return `Isian "${s.tanya}" paling banyak ${SARAN_MAKS} karakter.`;
    }
  }
  return null;
}

/**
 * Kategori nilai: sama dengan pilihan jawaban yang paling dekat dengan
 * rata-ratanya, sehingga jawaban "Baik" di semua butir (75) berkategori Baik.
 * Penilaian mandiri; tabel PermenPAN-RB 14/2017 tetap dipakai survei ruangan.
 */
export const KATEGORI = [
  { min: 87.5, maks: 100, mutu: "A", kinerja: "Sangat baik" },
  { min: 62.5, maks: 87.49, mutu: "B", kinerja: "Baik" },
  { min: 37.5, maks: 62.49, mutu: "C", kinerja: "Kurang baik" },
  { min: 25, maks: 37.49, mutu: "D", kinerja: "Tidak baik" },
];
export const kategoriNilai = (nilai) => nilai == null ? null : KATEGORI.find((k) => nilai >= k.min) || KATEGORI[3];

const bulat2 = (x) => Math.round(x * 100) / 100;

/** Nilai satu responden (0–100) untuk butir `kode` (default semua); TM tidak dihitung. */
export function nilaiResponden(jawaban, kode = KODE_BUTIR) {
  const isi = kode.map((k) => jawaban?.[k]).filter((v) => Number.isInteger(v) && v >= 1 && v <= 4);
  if (!isi.length) return { n: 0, jumlah: 0, nilai: null };
  const jumlah = isi.reduce((a, b) => a + b, 0);
  return { n: isi.length, jumlah, nilai: bulat2((jumlah / isi.length) * 25) };
}
export const kodeBagian = (bagian) => BUTIR.filter((b) => b.bagian === bagian).map((b) => b.kode);

/** Rata-rata beberapa nilai (masing-masing sudah dua desimal), dihitung dalam perseratus agar tidak meleset. */
export function rataNilai(daftar) {
  const ada = (daftar || []).filter((v) => v != null);
  if (!ada.length) return null;
  const sen = ada.map((v) => Math.round(v * 100));
  return Math.round(sen.reduce((a, b) => a + b, 0) / ada.length) / 100;
}

/**
 * Rekap satu periode dari baris jawaban { responden, jawaban, saran, dikirim_at }.
 * Nilai IKU = rata-rata nilai responden yang mengisi (bobot sama).
 */
export function rekapPeriode(baris) {
  const per = RESPONDEN.map((r) => {
    const b = (baris || []).find((x) => x.responden === r);
    if (!b) return { responden: r, isi: false };
    const semua = nilaiResponden(b.jawaban);
    const bagian = Object.fromEntries(BAGIAN.map((g) => [g.kode, nilaiResponden(b.jawaban, kodeBagian(g.kode)).nilai]));
    const rendah = BUTIR.filter((x) => b.jawaban?.[x.kode] >= 1 && b.jawaban[x.kode] <= 2).map((x) => ({ ...x, nilai: b.jawaban[x.kode] }));
    return { responden: r, isi: true, ...semua, bagian, rendah, saran: b.saran || {}, sumber: b.sumber, dikirim_at: b.dikirim_at, diubah_at: b.diubah_at };
  });
  const nilai = rataNilai(per.filter((p) => p.isi).map((p) => p.nilai));
  const bagian = Object.fromEntries(BAGIAN.map((g) => [g.kode, rataNilai(per.filter((p) => p.isi).map((p) => p.bagian[g.kode]))]));
  return { per, nilai, bagian, mutu: kategoriNilai(nilai), responden: per.filter((p) => p.isi).length };
}

/** Periode survei untuk tampilan Indikator Kinerja: tahun yang memuat tanggal acuan. */
export const periodeUntuk = (acuan) => kodeTahun(tahunDari(acuan));
