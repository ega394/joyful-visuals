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
 * konversi nilai mengacu PermenPAN-RB 14/2017, kategori nilai ditetapkan sendiri.
 */
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { BUTIR, BAGIAN as BAGIAN_SURVEI, SARAN, BATAS_HARI, TARGET_TEKS, KATEGORI } from "../src/lib/surveiPimpinan.js";

const UNIT = "BAGIAN UMUM";
const SUBUNIT = "Subbagian Protokol, Komunikasi dan Dokumentasi Pimpinan";

const ARIAL = [["regular", 400, "normal"], ["bold", 700, "normal"], ["italic", 400, "italic"], ["bolditalic", 700, "italic"]]
  .map(([f, w, g]) => `@font-face { font-family: "Arial"; font-weight: ${w}; font-style: ${g};
  src: url(data:font/ttf;base64,${readFileSync(resolve(`src/assets/fonts/arial-${f}.ttf`)).toString("base64")}) format("truetype"); }`)
  .join("\n");
const LOGO = `data:image/png;base64,${readFileSync(resolve("public/logo_tarakan.png")).toString("base64")}`;

// Butir, bagian, dan masa isi dari satu sumber yang juga dipakai formulir aplikasi.
const BAGIAN = BAGIAN_SURVEI.map((g) => [g.kode, g.nama, BUTIR.filter((b) => b.bagian === g.kode).map((b) => [b.teks, b.huruf, b.unsur])]);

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
.ttd { width: 75mm; margin: 5mm 0 0 auto; text-align: center; break-inside: avoid; }
.ttd .ruang { height: 20mm; }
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
  const terbuka = SARAN.map((x) => x.tanya).map((q, i) => `<p style="margin-top:3mm"><b>${i + 1}.</b> ${q}:</p><div class="garis"></div><div class="garis"></div><div class="garis"></div>`).join("");
  return `${kop()}
<h1>SURVEI KEPUASAN PIMPINAN</h1>
<div class="sub"><b>atas Layanan Keprotokolan dan Komunikasi Pimpinan</b><br>Periode: Tahun ..............</div>
<p>Yth. Bapak Pimpinan, kami mohon kesediaan Bapak memberikan penilaian atas layanan keprotokolan dan
komunikasi pimpinan selama periode di atas. Penilaian ini menjadi dasar pengukuran kinerja dan perbaikan layanan
kami. Pengisian memerlukan waktu sekitar lima menit, dan dapat juga dilakukan melalui aplikasi Prokopim Hibot
(menu <i>Survei Layanan</i>).</p>
<table class="noborder"><tr><td style="width:32mm"><b>Responden</b></td><td><span class="kotak"></span>Wali Kota &nbsp;&nbsp;&nbsp;&nbsp; <span class="kotak"></span>Wakil Wali Kota</td></tr></table>
<h2>Petunjuk</h2>
<p>Berilah tanda centang (✓) pada <b>satu</b> kolom untuk setiap pernyataan. Kolom <b>TM</b> (tidak menilai) dipilih bila
layanan tersebut tidak Bapak terima pada periode ini.</p>
<table style="margin-bottom:3mm" class="kecil"><tr>
<td class="c"><b>1</b> = Tidak baik</td><td class="c"><b>2</b> = Kurang baik</td><td class="c"><b>3</b> = Baik</td><td class="c"><b>4</b> = Sangat baik</td><td class="c"><b>TM</b> = Tidak menilai</td></tr></table>
<table>
<thead><tr><th style="width:9mm" rowspan="2">No</th><th rowspan="2">Pernyataan</th><th colspan="4">Penilaian</th><th style="width:10mm" rowspan="2">TM</th></tr>
<tr><th style="width:9mm">1</th><th style="width:9mm">2</th><th style="width:9mm">3</th><th style="width:9mm">4</th></tr></thead>
<tbody>${baris}</tbody></table>
<h2 style="margin-top:6mm">D. SARAN DAN ARAHAN</h2>
${terbuka}
<div class="catatan kecil" style="margin-top:8mm">Mohon lembar ini dikembalikan melalui Sekretaris Pribadi paling lambat tanggal ......................
Seluruh masukan akan ditindaklanjuti dan hasilnya dilaporkan kembali kepada Bapak.</div>
<p style="text-align:center;margin-top:4mm"><b>Terima kasih atas kesediaan Bapak.</b></p>
<div class="ttd">Tarakan, ........................................<br>Responden,<div class="ruang"></div>( ................................................... )</div>`;
}

const dua = (n) => n.toFixed(2).replace(".", ",");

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
diturunkan dari fungsi Subbagian dalam Perwali 20/2026 Pasal 19 ayat (3), sedangkan skala dan konversi nilai
mengacu PermenPAN-RB 14/2017 agar hasilnya terukur dan dapat dibandingkan. Kategori nilai ditetapkan sendiri (huruf F). Hasil survei ini adalah ukuran kinerja
internal (SAKIP), <b>bukan</b> Indeks Kepuasan Masyarakat yang wajib diumumkan kepada publik.</p>

<h2>C. Responden, Periode, dan Pelaksanaan</h2>
<ol>
<li><b>Responden:</b> Wali Kota dan Wakil Wali Kota (sensus, bukan sampel). Ketentuan jumlah minimal sampel dalam
PermenPAN-RB 14/2017 tidak berlaku.</li>
<li><b>Periode:</b> sekali setahun, untuk layanan sepanjang tahun yang dinilai. Kuesioner cetak disampaikan mulai
<b>1 Desember</b> melalui Sekretaris Pribadi masing-masing, dan diterima kembali paling lambat
<b>${BATAS_HARI} Januari</b> tahun berikutnya.</li>
<li><b>Cara pengisian:</b> utamanya <b>elektronik</b> melalui aplikasi Prokopim Hibot (menu <i>Survei Layanan</i>) dengan akun
Wali Kota dan Wakil Wali Kota. Formulir terbuka otomatis pada tanggal <b>1–${BATAS_HARI} Januari</b> tahun berikutnya,
dapat diubah selama masih terbuka, dan diingatkan melalui pesan pagi pimpinan pada tanggal 1, 8, dan 13 Januari.
Kuesioner cetak dipakai bila Pimpinan memilihnya; Kepala Bagian mengisi periode dan tanggal batas pengembaliannya,
lalu jawabannya dimasukkan ke aplikasi agar ikut terhitung.</li>
<li>Kuesioner yang telah diisi diarsipkan sebagai <b>bukti dukung capaian IKU</b> untuk Laporan Kinerja. Pindaiannya dapat
diunggah Kepala Bagian di kartu IKU 1 pada aplikasi.</li>
</ol>

<h2>D. Pemetaan Butir</h2>
<table class="kecil">
<thead><tr><th style="width:8mm">No</th><th>Butir</th><th style="width:20mm">Perwali 20/2026 Ps. 19 ayat (3) huruf</th><th style="width:42mm">Unsur PermenPAN-RB 14/2017</th></tr></thead>
<tbody>${peta}</tbody></table>
<p class="kecil" style="margin-top:2mm">Unsur <i>persyaratan</i> dan <i>biaya/tarif</i> tidak diukur karena layanan kepada Pimpinan
tidak bersyarat administratif dan tidak dipungut biaya. Tujuh unsur lainnya terwakili. Butir 16 (kesungguhan perbaikan)
menilai tindak lanjut atas masukan periode sebelumnya; pada pengisian pertama Pimpinan dapat memilih TM.</p>

<h2>E. Pengolahan</h2>
<ol>
<li>Setiap jawaban bernilai 1 sampai 4. Jawaban <b>TM</b> dan butir yang tidak diisi <b>tidak dihitung</b> (tidak dianggap nol).</li>
<li><b>Nilai responden</b> = (jumlah nilai butir yang dinilai ÷ banyaknya butir yang dinilai) × 25.</li>
<li><b>Nilai IKU 1</b> = rata-rata nilai Wali Kota dan nilai Wakil Wali Kota, dengan bobot sama.
Bila hanya satu kuesioner kembali, nilai IKU memakai kuesioner itu dan hal tersebut dicatat dalam laporan.
Bila tidak ada yang kembali, IKU tahun itu dinyatakan <b>tidak terukur</b>, bukan nol.</li>
<li>Sebagai bahan pembinaan, nilai juga dihitung per bagian: A (keprotokolan), B (komunikasi pimpinan), dan
C (petugas dan sarana), dengan rumus yang sama.</li>
<li>Nilai dibulatkan dua angka di belakang koma.</li>
</ol>
<p><b>Contoh.</b> Wali Kota menilai 17 butir dengan jumlah 60: (60 ÷ 17) × 25 = <b>88,24</b>. Wakil Wali Kota menilai
16 butir (1 butir TM) dengan jumlah 58: (58 ÷ 16) × 25 = <b>90,63</b>. Nilai IKU 1 = (88,24 + 90,63) ÷ 2 =
<b>89,44</b>, kategori Sangat baik (mutu A), <b>melampaui target</b>. Aplikasi menghitungnya dengan cara yang sama.</p>

<h2>F. Mutu dan Target</h2>
<table class="kecil" style="width:70%">
<thead><tr><th>Nilai</th><th>Mutu</th><th>Kategori</th></tr></thead>
<tbody>
${KATEGORI.map((k) => `<tr><td class="c">${dua(k.min)} – ${dua(k.maks)}</td><td class="c">${k.mutu}</td><td>${k.kinerja}</td></tr>`).join("")}
</tbody></table>
<p style="margin-top:2mm">Kategori mengikuti pilihan jawaban yang paling dekat dengan rata-ratanya, sehingga jawaban
"Baik" pada semua butir (75,00) berkategori <b>Baik</b>. Kategori ini ditetapkan sendiri karena survei ini penilaian mandiri.</p>
<p>Target IKU 1: <b>${TARGET_TEKS}</b>, tercapai mulai nilai 62,50 (keputusan Kepala Bagian, 28 Desember 2026).</p>

<h2>G. Tindak Lanjut</h2>
<ol>
<li>Setiap butir bernilai <b>1 atau 2</b>, dan setiap saran pada bagian D, dibahas dalam rapat evaluasi paling lambat
5 hari kerja setelah kuesioner diterima. Penanggung jawab dan tenggat perbaikannya dicatat.</li>
<li>Bagian A ditindaklanjuti oleh pelaksana keprotokolan, bagian B oleh pelaksana komunikasi dan dokumentasi pimpinan,
bagian C oleh Kepala Subbagian.</li>
<li>Hasil survei dan tindak lanjutnya dilaporkan kepada Kepala Bagian Umum dan Asisten Administrasi Pembangunan dan
Umum, serta disampaikan kembali kepada Pimpinan pada pengiriman kuesioner berikutnya.</li>
<li>Nilai tahunan dimuat dalam Laporan Kinerja sebagai capaian IKU 1.</li>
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
