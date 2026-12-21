/**
 * scripts/survei-pimpinan-pdf.mjs — instrumen IKU 1 "Nilai kepuasan pimpinan
 * atas layanan keprotokolan dan komunikasi pimpinan".
 *
 *   node scripts/survei-pimpinan-pdf.mjs
 *
 * Menghasilkan dua berkas di docs/survei/:
 *   Kuesioner-Kepuasan-Pimpinan.pdf   — dikirim kepada Wali Kota dan Wakil Wali Kota
 *   Pedoman-Survei-Kepuasan-Pimpinan.pdf — pegangan internal: dasar hukum,
 *                                          pemetaan butir, rumus, dan tindak lanjut
 *
 * Butir pertanyaan diturunkan dari fungsi Subbagian Protokol, Komunikasi dan
 * Dokumentasi Pimpinan (Perwali Tarakan 20/2026 Pasal 19 ayat (3)); skala,
 * konversi nilai, dan mutu mengikuti PermenPAN-RB 14/2017.
 */
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const UNIT = "BAGIAN UMUM";
const SUBUNIT = "Subbagian Protokol, Komunikasi dan Dokumentasi Pimpinan";
const TARGET = 90;

const ARIAL = [["regular", 400, "normal"], ["bold", 700, "normal"], ["italic", 400, "italic"], ["bolditalic", 700, "italic"]]
  .map(([f, w, g]) => `@font-face { font-family: "Arial"; font-weight: ${w}; font-style: ${g};
  src: url(data:font/ttf;base64,${readFileSync(resolve(`src/assets/fonts/arial-${f}.ttf`)).toString("base64")}) format("truetype"); }`)
  .join("\n");
const LOGO = `data:image/png;base64,${readFileSync(resolve("public/logo_tarakan.png")).toString("base64")}`;

// [pernyataan, huruf Pasal 19 ayat (3), unsur PermenPAN-RB 14/2017]
const BAGIAN = [
  ["A", "Layanan Keprotokolan", [
    ["Ketepatan dan kelengkapan informasi jadwal acara (waktu, tempat, susunan acara, pakaian, dan peran Bapak/Ibu dalam acara)", "d, e", "Produk spesifikasi jenis pelayanan"],
    ["Ketepatan waktu penyampaian jadwal serta pemberitahuan bila ada perubahan", "d, e", "Waktu penyelesaian"],
    ["Pengaturan tata tempat, tata upacara, dan tata penghormatan pada acara resmi", "b", "Produk spesifikasi jenis pelayanan"],
    ["Koordinasi dengan penyelenggara dan Perangkat Daerah sehingga acara berjalan tertib dan tepat waktu", "c, f", "Sistem, mekanisme, dan prosedur"],
    ["Pelaksanaan tata protokoler dalam penyambutan tamu Pemerintah Daerah", "a", "Produk spesifikasi jenis pelayanan"],
    ["Penanganan disposisi kehadiran: pejabat yang ditunjuk mewakili menerima pemberitahuan dan bahan secara tepat waktu", "f", "Sistem, mekanisme, dan prosedur"],
  ]],
  ["B", "Layanan Komunikasi Pimpinan", [
    ["Mutu naskah sambutan dan pidato (isi, data, dan bahasa sesuai acara)", "m", "Produk spesifikasi jenis pelayanan"],
    ["Ketepatan waktu penyampaian naskah sambutan sebelum acara", "m", "Waktu penyelesaian"],
    ["Kelengkapan dan ketepatan waktu bahan rapat serta bahan kebijakan", "k, l", "Produk spesifikasi jenis pelayanan"],
    ["Penghimpunan informasi penting dan mendesak, serta masukan dalam penyampaian informasi kepada publik", "g, h, i, j", "Produk spesifikasi jenis pelayanan"],
    ["Ketepatan isi dan kecepatan penyelesaian notulensi rapat", "o", "Waktu penyelesaian"],
    ["Dokumentasi kegiatan serta publikasi dan peliputan media atas kegiatan Bapak/Ibu", "n, p", "Produk spesifikasi jenis pelayanan"],
  ]],
  ["C", "Petugas dan Sarana", [
    ["Kecakapan petugas dalam memahami dan melaksanakan tugas", "—", "Kompetensi pelaksana"],
    ["Sikap petugas: sopan, sigap, dan menjaga kerahasiaan", "—", "Perilaku pelaksana"],
    ["Tanggapan atas arahan, koreksi, dan keluhan Bapak/Ibu", "—", "Penanganan pengaduan, saran, dan masukan"],
    ["Sarana pendukung layanan (aplikasi agenda pimpinan, perlengkapan acara, dan peralatan dokumentasi)", "—", "Sarana dan prasarana"],
  ]],
];

const GAYA = `
${ARIAL}
@page { size: A4 portrait; margin: 14mm 16mm 16mm; }
* { box-sizing: border-box; }
body { font-family: Arial, sans-serif; font-size: 10pt; color: #000; line-height: 1.35; margin: 0; }
.kop { display: flex; align-items: center; gap: 4mm; border-bottom: 2.2pt double #000; padding-bottom: 2.5mm; margin-bottom: 4mm; }
.kop img { width: 17mm; }
.kop .t { flex: 1; text-align: center; }
.kop .t b { display: block; font-size: 12.5pt; letter-spacing: .3pt; }
.kop .t span { display: block; font-size: 9.5pt; }
h1 { font-size: 12.5pt; text-align: center; margin: 0 0 1mm; }
.sub { text-align: center; font-size: 10pt; margin-bottom: 4mm; }
h2 { font-size: 10.5pt; margin: 4.5mm 0 1.5mm; }
p { margin: 0 0 2mm; text-align: justify; }
table { border-collapse: collapse; width: 100%; }
td, th { border: .6pt solid #000; padding: 1.4mm 1.6mm; vertical-align: top; }
th { background: #E8E8E8; font-weight: 700; text-align: center; vertical-align: middle; }
.c { text-align: center; vertical-align: middle; }
.kotak { display: inline-block; width: 3.4mm; height: 3.4mm; border: .7pt solid #000; vertical-align: -0.4mm; margin-right: 1.2mm; }
.grup td { background: #F3F3F3; font-weight: 700; }
.isian { border: none; }
.garis { border-bottom: .6pt dotted #000; height: 7mm; }
.kecil { font-size: 8.5pt; }
.noborder td { border: none; padding: .8mm 0; }
.pisah { page-break-before: always; }
ol { margin: 0 0 2mm; padding-left: 6mm; } li { margin-bottom: 1mm; text-align: justify; }
.catatan { border: .6pt solid #000; padding: 2mm 3mm; margin-top: 3mm; }
`;

const kop = (judulKecil) => `<div class="kop"><img src="${LOGO}" alt=""><div class="t">
  <b>PEMERINTAH KOTA TARAKAN</b><b>SEKRETARIAT DAERAH</b><span>${UNIT} — ${SUBUNIT}</span>${judulKecil ? `<span>${judulKecil}</span>` : ""}</div></div>`;

// ── Kuesioner (dikirim kepada pimpinan) ───────────────────────────
function kuesioner() {
  let no = 0;
  const baris = BAGIAN.map(([kode, nama, butir]) =>
    `<tr class="grup"><td class="c">${kode}</td><td colspan="6">${nama.toUpperCase()}</td></tr>` +
    butir.map(([teks]) => `<tr><td class="c">${++no}</td><td>${teks}</td>${"<td></td>".repeat(5)}</tr>`).join("")).join("");
  const terbuka = [
    "Layanan yang paling membantu Bapak/Ibu pada periode ini",
    "Hal yang perlu segera diperbaiki",
    "Arahan atau harapan Bapak/Ibu untuk periode berikutnya",
  ].map((q, i) => `<p style="margin-top:3mm"><b>${i + 1}.</b> ${q}:</p><div class="garis"></div><div class="garis"></div><div class="garis"></div>`).join("");
  return `${kop()}
<h1>SURVEI KEPUASAN PIMPINAN</h1>
<div class="sub"><b>atas Layanan Keprotokolan dan Komunikasi Pimpinan</b><br>Periode: Triwulan ........ Tahun ..........</div>
<p>Yth. Bapak/Ibu Pimpinan, kami mohon kesediaan Bapak/Ibu memberikan penilaian atas layanan keprotokolan dan
komunikasi pimpinan selama periode di atas. Penilaian ini menjadi dasar pengukuran kinerja dan perbaikan layanan
kami. Pengisian memerlukan waktu sekitar lima menit.</p>
<table class="noborder"><tr><td style="width:32mm"><b>Responden</b></td><td><span class="kotak"></span>Wali Kota &nbsp;&nbsp;&nbsp;&nbsp; <span class="kotak"></span>Wakil Wali Kota</td></tr>
<tr><td><b>Tanggal pengisian</b></td><td>.......................................................</td></tr></table>
<h2>Petunjuk</h2>
<p>Berilah tanda centang (✓) pada <b>satu</b> kolom untuk setiap pernyataan. Kolom <b>TM</b> (tidak menilai) dipilih bila
layanan tersebut tidak Bapak/Ibu terima pada periode ini.</p>
<table style="margin-bottom:3mm" class="kecil"><tr>
<td class="c"><b>1</b> = Tidak baik</td><td class="c"><b>2</b> = Kurang baik</td><td class="c"><b>3</b> = Baik</td><td class="c"><b>4</b> = Sangat baik</td><td class="c"><b>TM</b> = Tidak menilai</td></tr></table>
<table>
<thead><tr><th style="width:9mm" rowspan="2">No</th><th rowspan="2">Pernyataan</th><th colspan="4">Penilaian</th><th style="width:10mm" rowspan="2">TM</th></tr>
<tr><th style="width:9mm">1</th><th style="width:9mm">2</th><th style="width:9mm">3</th><th style="width:9mm">4</th></tr></thead>
<tbody>${baris}</tbody></table>
<h2 style="margin-top:6mm">D. SARAN DAN ARAHAN</h2>
${terbuka}
<div class="catatan kecil" style="margin-top:8mm">Mohon lembar ini dikembalikan melalui Sekretaris Pribadi paling lambat tanggal ......................
Seluruh masukan akan ditindaklanjuti dan hasilnya dilaporkan kembali kepada Bapak/Ibu.</div>
<p style="text-align:center;margin-top:8mm"><b>Terima kasih atas kesediaan Bapak/Ibu.</b></p>`;
}

// ── Pedoman internal ──────────────────────────────────────────────
function pedoman() {
  let no = 0;
  const peta = BAGIAN.map(([kode, nama, butir]) =>
    `<tr class="grup"><td class="c">${kode}</td><td colspan="3">${nama}</td></tr>` +
    butir.map(([teks, huruf, unsur]) => `<tr><td class="c">${++no}</td><td>${teks}</td><td class="c">${huruf}</td><td>${unsur}</td></tr>`).join("")).join("");
  const dasar = [
    "Undang-Undang Nomor 25 Tahun 2009 tentang Pelayanan Publik;",
    "Undang-Undang Nomor 9 Tahun 2010 tentang Keprotokolan;",
    "Peraturan Pemerintah Nomor 39 Tahun 2018 tentang Pelaksanaan Undang-Undang Nomor 9 Tahun 2010 tentang Keprotokolan sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 56 Tahun 2019;",
    "Peraturan Presiden Nomor 29 Tahun 2014 tentang Sistem Akuntabilitas Kinerja Instansi Pemerintah;",
    "Peraturan Menteri Pendayagunaan Aparatur Negara dan Reformasi Birokrasi Nomor 53 Tahun 2014 tentang Petunjuk Teknis Perjanjian Kinerja, Pelaporan Kinerja dan Tata Cara Reviu atas Laporan Kinerja Instansi Pemerintah;",
    "Peraturan Menteri Pendayagunaan Aparatur Negara dan Reformasi Birokrasi Nomor 14 Tahun 2017 tentang Pedoman Penyusunan Survei Kepuasan Masyarakat Unit Penyelenggara Pelayanan Publik;",
    "Peraturan Wali Kota Tarakan Nomor 20 Tahun 2026 tentang Kedudukan, Susunan Organisasi, Tugas dan Fungsi, serta Tata Kerja Perangkat Daerah dan Staf Ahli, Pasal 17 dan Pasal 19.",
  ].map((d) => `<li>${d}</li>`).join("");
  return `${kop("Pedoman Internal — tidak dikirim kepada Pimpinan")}
<h1>PEDOMAN SURVEI KEPUASAN PIMPINAN</h1>
<div class="sub"><b>atas Layanan Keprotokolan dan Komunikasi Pimpinan</b><br>Alat ukur Indikator Kinerja Utama 1</div>

<h2>A. Tujuan</h2>
<p>Survei ini mengukur indikator <b>"Nilai kepuasan pimpinan atas layanan keprotokolan dan komunikasi pimpinan"</b>
pada sasaran <i>Meningkatnya kualitas pelayanan keprotokolan dan komunikasi pimpinan</i>, sekaligus menjaring
masukan langsung dari Wali Kota dan Wakil Wali Kota sebagai penerima utama layanan.</p>

<h2>B. Dasar Hukum</h2>
<ol>${dasar}</ol>
<p class="kecil">Tidak ada peraturan yang secara khusus mengatur survei kepuasan pimpinan. Karena itu butir pertanyaan
diturunkan dari fungsi Subbagian dalam Perwali 20/2026 Pasal 19 ayat (3), sedangkan skala, konversi nilai, dan mutu
mengikuti PermenPAN-RB 14/2017 agar hasilnya terukur dan dapat dibandingkan. Hasil survei ini adalah ukuran kinerja
internal (SAKIP), <b>bukan</b> Indeks Kepuasan Masyarakat yang wajib diumumkan kepada publik.</p>

<h2>C. Responden, Periode, dan Pelaksanaan</h2>
<ol>
<li><b>Responden:</b> Wali Kota dan Wakil Wali Kota (sensus, bukan sampel). Ketentuan jumlah minimal sampel dalam
PermenPAN-RB 14/2017 tidak berlaku.</li>
<li><b>Periode:</b> triwulanan. Kuesioner disampaikan pada <b>5 hari kerja pertama</b> setelah triwulan berakhir melalui
Sekretaris Pribadi masing-masing, dan diterima kembali paling lambat <b>10 hari kerja</b> sejak disampaikan.</li>
<li>Kepala Bagian mengisi periode dan tanggal batas pengembalian sebelum kuesioner disampaikan.</li>
<li>Kuesioner yang telah diisi diarsipkan sebagai <b>bukti dukung capaian IKU</b> untuk Laporan Kinerja.</li>
</ol>

<h2>D. Pemetaan Butir</h2>
<table class="kecil">
<thead><tr><th style="width:8mm">No</th><th>Butir</th><th style="width:20mm">Perwali 20/2026 Ps. 19 ayat (3) huruf</th><th style="width:42mm">Unsur PermenPAN-RB 14/2017</th></tr></thead>
<tbody>${peta}</tbody></table>
<p class="kecil" style="margin-top:2mm">Unsur <i>persyaratan</i> dan <i>biaya/tarif</i> tidak diukur karena layanan kepada Pimpinan
tidak bersyarat administratif dan tidak dipungut biaya. Tujuh unsur lainnya terwakili.</p>

<h2>E. Pengolahan</h2>
<ol>
<li>Setiap jawaban bernilai 1 sampai 4. Jawaban <b>TM</b> dan butir yang tidak diisi <b>tidak dihitung</b> (tidak dianggap nol).</li>
<li><b>Nilai responden</b> = (jumlah nilai butir yang dinilai ÷ banyaknya butir yang dinilai) × 25.</li>
<li><b>Nilai IKU triwulan</b> = rata-rata nilai Wali Kota dan nilai Wakil Wali Kota, dengan bobot sama.
Bila hanya satu kuesioner kembali, nilai IKU memakai kuesioner itu dan hal tersebut dicatat dalam laporan.
Bila tidak ada yang kembali, IKU triwulan itu dinyatakan <b>tidak terukur</b>, bukan nol.</li>
<li><b>Nilai IKU tahunan</b> = rata-rata nilai IKU triwulan yang terukur.</li>
<li>Sebagai bahan pembinaan, nilai juga dihitung per bagian: A (keprotokolan), B (komunikasi pimpinan), dan
C (petugas dan sarana), dengan rumus yang sama.</li>
<li>Nilai dibulatkan dua angka di belakang koma.</li>
</ol>
<p><b>Contoh.</b> Wali Kota menilai 16 butir dengan jumlah 56: (56 ÷ 16) × 25 = <b>87,50</b>. Wakil Wali Kota menilai
15 butir (1 butir TM) dengan jumlah 55: (55 ÷ 15) × 25 = <b>91,67</b>. Nilai IKU triwulan = (87,50 + 91,67) ÷ 2 =
<b>89,58</b>, mutu A, tetapi <b>belum mencapai target ${TARGET}</b>.</p>

<h2>F. Mutu dan Target</h2>
<table class="kecil" style="width:70%">
<thead><tr><th>Nilai</th><th>Mutu</th><th>Kinerja</th></tr></thead>
<tbody>
<tr><td class="c">88,31 – 100,00</td><td class="c">A</td><td>Sangat baik</td></tr>
<tr><td class="c">76,61 – 88,30</td><td class="c">B</td><td>Baik</td></tr>
<tr><td class="c">65,00 – 76,60</td><td class="c">C</td><td>Kurang baik</td></tr>
<tr><td class="c">25,00 – 64,99</td><td class="c">D</td><td>Tidak baik</td></tr>
</tbody></table>
<p style="margin-top:2mm">Target IKU 1: <b>${TARGET}</b> (keputusan Kepala Bagian, 22 Oktober 2026).</p>

<h2>G. Tindak Lanjut</h2>
<ol>
<li>Setiap butir bernilai <b>1 atau 2</b>, dan setiap saran pada bagian D, dibahas dalam rapat evaluasi paling lambat
5 hari kerja setelah kuesioner diterima. Penanggung jawab dan tenggat perbaikannya dicatat.</li>
<li>Bagian A ditindaklanjuti oleh pelaksana keprotokolan, bagian B oleh pelaksana komunikasi dan dokumentasi pimpinan,
bagian C oleh Kepala Subbagian.</li>
<li>Hasil survei dan tindak lanjutnya dilaporkan kepada Kepala Bagian Umum dan Asisten Administrasi Pembangunan dan
Umum, serta disampaikan kembali kepada Pimpinan pada pengiriman kuesioner berikutnya.</li>
<li>Rekap nilai triwulan dan tahunan dimuat dalam Laporan Kinerja sebagai capaian IKU 1.</li>
</ol>`;
}

const halaman = (isi) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>${GAYA}</style></head><body>${isi}</body></html>`;

mkdirSync(resolve("docs/survei"), { recursive: true });
// Pakai Chromium bawaan lingkungan bila versinya berbeda dengan yang dicari Playwright.
const BAWAAN = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(BAWAAN ? { executablePath: BAWAAN } : {}) });
const page = await browser.newPage();
for (const [nama, isi] of [["Kuesioner-Kepuasan-Pimpinan", kuesioner()], ["Pedoman-Survei-Kepuasan-Pimpinan", pedoman()]]) {
  await page.setContent(halaman(isi), { waitUntil: "load" });
  await page.pdf({
    path: resolve(`docs/survei/${nama}.pdf`), format: "A4", printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: "<span></span>",
    footerTemplate: `<div style="font-family:Arial;font-size:7.5pt;width:100%;text-align:center;color:#444">Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></div>`,
  });
  console.log("ditulis docs/survei/" + nama + ".pdf");
}
await browser.close();
