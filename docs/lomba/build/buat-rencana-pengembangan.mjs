// docs/lomba/build/buat-rencana-pengembangan.mjs
// Rencana Pengembangan Inovasi Prokopim Hibot Tahun 2027, termasuk komponen
// yang telah diuji coba terbatas (belum ditetapkan) sejak proposal Lomba Inovasi Daerah Kota Tarakan 2026 (commit 6eab063,
// 23 Oktober 2026). Keluaran: ../tarakan/Rencana-Pengembangan-Inovasi-Prokopim-Hibot.{docx,pdf}
//
//   cd docs/lomba/build && npm ci && node buat-rencana-pengembangan.mjs
//
// Angka perubahan dihitung dari riwayat git; tidak ada data pengguna atau
// angka basis data di dokumen ini. Isian bertanda [[...]] disorot kuning dan
// wajib dilengkapi sebelum ditandatangani.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType, VerticalAlign,
  Footer, PageNumber, LevelFormat, LineRuleType,
} from "docx";

const AUTO = LineRuleType.AUTO;
const DIR = path.dirname(fileURLToPath(import.meta.url));
const LOMBA = path.resolve(DIR, "..");
const REPO = path.resolve(LOMBA, "../..");
const KELUAR = path.join(LOMBA, "tarakan", "Rencana-Pengembangan-Inovasi-Prokopim-Hibot");

// ── Angka dari riwayat perubahan ───────────────────────────────────
const PROPOSAL = "6eab063";   // commit terakhir proposal Tarakan (23 Oktober 2026)
const git = (...a) => execFileSync("git", a, { cwd: REPO, encoding: "utf8" }).trim();
const ACUAN = (() => { try { git("rev-parse", "--verify", "-q", "origin/main"); return "origin/main"; } catch { return "HEAD"; } })();
const subjek = git("log", "--no-merges", "--format=%s", `${PROPOSAL}..${ACUAN}`).split("\n").filter(Boolean);
const LOMBA_RE = /paparan|video|tanya jawab|risda/i;          // bahan lomba, bukan perubahan aplikasi
const PERUBAHAN = subjek.filter((s) => !LOMBA_RE.test(s)).length;
const PR = git("log", "--merges", "--format=%s", `${PROPOSAL}..${ACUAN}`).split("\n").map((s) => (/#(\d+)/.exec(s) || [])[1]).filter(Boolean).map(Number);
const PAKET = PR.length, PR_AWAL = Math.min(...PR), PR_AKHIR = Math.max(...PR);
const TGL_AKHIR = git("log", "-1", "--format=%ad", "--date=short", ACUAN);
const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const tgl = (s) => `${+s.slice(8, 10)} ${BULAN[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
const PERIODE = `23 Oktober s.d. ${tgl(TGL_AKHIR)}`;

// ── Tata letak (sama dengan proposal Tarakan) ──────────────────────
const FONT = "Arial";
const CM = 567;
const MARGIN = { top: Math.round(2.5 * CM), bottom: Math.round(2.5 * CM), left: 3 * CM, right: Math.round(2.5 * CM) };
const LEBAR = 11906 - MARGIN.left - MARGIN.right;
const UK = 22, UK_TABEL = 19, UK_KECIL = 18;
const HITAM = "000000", ABU = "D9D9D9";

function runs(teks, dasar = {}) {
  const out = [];
  for (const bag of String(teks).split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[\[[^\]]+\]\])/g)) {
    if (!bag) continue;
    if (bag.startsWith("**")) out.push(new TextRun({ ...dasar, text: bag.slice(2, -2), bold: true }));
    else if (bag.startsWith("[[")) out.push(new TextRun({ ...dasar, text: bag.slice(2, -2), highlight: "yellow" }));
    else if (bag.startsWith("*")) out.push(new TextRun({ ...dasar, text: bag.slice(1, -1), italics: true }));
    else out.push(new TextRun({ ...dasar, text: bag }));
  }
  return out;
}
const P = (teks, o = {}) => new Paragraph({
  alignment: o.align ?? AlignmentType.JUSTIFIED,
  indent: o.indent === false ? undefined : { firstLine: o.indent ?? CM },
  spacing: { after: o.after ?? 100, before: o.before ?? 0, line: 276, lineRule: AUTO },
  keepNext: o.keepNext,
  children: runs(teks, { size: o.size ?? UK, font: FONT, bold: o.bold }),
});
const PN = (teks, o = {}) => P(teks, { ...o, indent: false });
const catatan = (teks) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED, spacing: { before: 40, after: 140, line: 250, lineRule: AUTO },
  children: runs(teks, { size: UK_KECIL, italics: true, font: FONT }),
});
const H1 = (teks) => new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, children: [new TextRun({ text: teks, font: FONT })] });
const H2 = (teks) => new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, children: [new TextRun({ text: teks, font: FONT })] });

let nomorDaftar = 0;
function daftar(ref, butir) {
  const inst = ++nomorDaftar;
  return butir.map((b) => new Paragraph({
    numbering: { reference: ref, level: 0, instance: inst },
    alignment: AlignmentType.JUSTIFIED, spacing: { after: 60, line: 276, lineRule: AUTO },
    children: runs(b, { size: UK, font: FONT }),
  }));
}
const butir = (x) => daftar("butir", x);
const huruf = (x) => daftar("huruf", x);

let nomorTabel = 0;
const garis = { style: BorderStyle.SINGLE, size: 4, color: HITAM };
const semuaGaris = { top: garis, bottom: garis, left: garis, right: garis };
function sel(isi, lebar, o = {}) {
  const baris = Array.isArray(isi) ? isi : [isi];
  return new TableCell({
    width: { size: lebar, type: WidthType.DXA }, borders: semuaGaris,
    shading: o.shade ? { fill: o.shade, type: ShadingType.CLEAR, color: "auto" } : undefined,
    verticalAlign: o.vAlign ?? VerticalAlign.TOP, margins: { top: 40, bottom: 40, left: 90, right: 90 },
    columnSpan: o.span,
    children: baris.map((t) => new Paragraph({
      alignment: o.align ?? AlignmentType.LEFT, spacing: { after: 0, line: 240, lineRule: AUTO },
      children: runs(t, { size: o.size ?? UK_TABEL, bold: o.bold, font: FONT }),
    })),
  });
}
function tabel({ judul, kolom, baris, sumber, rataTengah = [] }) {
  const total = kolom.reduce((a, b) => a + b, 0);
  const lebar = kolom.map((k) => Math.floor((k / total) * LEBAR));
  lebar[lebar.length - 1] += LEBAR - lebar.reduce((a, b) => a + b, 0);
  const rows = baris.map((r, i) => {
    const kepala = i === 0;
    let c = 0;
    const cells = r.map((isi) => {
      const o = typeof isi === "object" && !Array.isArray(isi) ? isi : { t: isi };
      const span = o.span || 1;
      const w = lebar.slice(c, c + span).reduce((a, b) => a + b, 0);
      const idx = c; c += span;
      return sel(o.t, w, {
        span: span > 1 ? span : undefined, bold: kepala || o.bold, shade: kepala ? ABU : o.shade,
        align: kepala ? AlignmentType.CENTER : (rataTengah.includes(idx) ? AlignmentType.CENTER : AlignmentType.LEFT),
        vAlign: kepala ? VerticalAlign.CENTER : VerticalAlign.TOP,
      });
    });
    return new TableRow({ children: cells, tableHeader: kepala, cantSplit: true });
  });
  const out = [];
  if (judul) out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
    children: [new TextRun({ text: `Tabel ${++nomorTabel}. ${judul}`, bold: true, size: UK_TABEL, font: FONT })] }));
  out.push(new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: lebar, rows }));
  out.push(sumber ? catatan(sumber) : new Paragraph({ spacing: { after: 100 }, children: [] }));
  return out;
}
// Tabel rincian: No | Perbaikan | Manfaat | Bulan
// Kolom Status: "Okt"/"Nov"/"Des" = uji coba sejak bulan itu (2026); "2027" = belum dimulai.
const STATUS = { Okt: "Uji coba sejak Okt 2026", Nov: "Uji coba sejak Nov 2026", Des: "Uji coba sejak Des 2026", "2027": "Rencana 2027" };
const rincian = (judul, baris) => tabel({
  judul, kolom: [6, 38, 40, 16], rataTengah: [0, 3],
  baris: [["No", "Komponen", "Masalah yang dijawab / manfaat", "Status"], ...baris.map((b, i) => [String(i + 1), b[0], b[1], { t: STATUS[b[2]] || b[2], bold: b[2] === "2027" }])],
});

// ═══════════════════════════════════════════════════════════════════
//  NASKAH
// ═══════════════════════════════════════════════════════════════════
function isi() {
  const out = [];
  const t = (...x) => out.push(...x.flat());

  // ── Judul ──
  t(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: "RENCANA PENGEMBANGAN INOVASI", bold: true, size: 26, font: FONT })] }));
  t(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: "PROKOPIM HIBOT TAHUN 2027", bold: true, size: 26, font: FONT })] }));
  t(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: runs("Superapp Pelayanan Keprotokolan dan Komunikasi Pimpinan Pemerintah Kota Tarakan", { size: UK, italics: true, font: FONT }) }));
  t(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 280 }, children: runs(`Memuat komponen yang telah diuji coba terbatas sejak ${PERIODE}`, { size: UK, font: FONT }) }));

  t(tabel({ kolom: [30, 70], baris: [
    [{ t: "IDENTITAS", span: 2 }],
    ["Nama inovasi", "Prokopim Hibot"],
    ["Pengelola", "Bagian Protokol dan Komunikasi Pimpinan, Sekretariat Daerah Kota Tarakan"],
    ["Mulai diterapkan", "Maret 2026"],
    ["Dasar pelaksanaan", "Surat Sekretaris Daerah Kota Tarakan Nomor 300.2.10/265/SETDA/2026; Keputusan Sekretaris Daerah Kota Tarakan Nomor 100.3.3.6/98/HK/VIII/2026; Surat Edaran Wali Kota Tarakan Nomor 000.7.2.4/70/Bappeda Litbang/2026 tentang Inovasi Daerah"],
    ["Penghargaan", "Juara 1 Lomba Inovasi Daerah tingkat Kota Tarakan Tahun 2026; Juara 1 tingkat Provinsi Kalimantan Utara Tahun 2026"],
    ["Dokumen acuan", "Proposal Lomba Inovasi Daerah Kota Tarakan 2026 (data per 5 Oktober 2026)"],
    ["Alamat aplikasi", "https://prokopim.tarakankota.go.id"],
    ["Status dokumen", "Rencana pengembangan tahun 2027. Komponen yang telah berjalan berstatus **uji coba terbatas** dan **belum ditetapkan**; penetapannya dilakukan bersama SOP Terpadu tahun 2027"],
  ] }));

  // ── I. PENDAHULUAN ──
  t(H1("I. PENDAHULUAN"));
  t(H2("A. Latar Belakang"));
  t(P("Prokopim Hibot diajukan dalam Lomba Inovasi Daerah Kota Tarakan 2026 melalui proposal dengan data per 5 Oktober 2026, dan ditindaklanjuti dengan paparan serta wawancara finalis pada awal November 2026. Prokopim Hibot meraih **Juara 1 tingkat Kota Tarakan** dan **Juara 1 tingkat Provinsi Kalimantan Utara** Tahun 2026. Proposal tersebut memuat rencana pengembangan berjadwal (Bagian 10.1) dan beberapa catatan terbuka, antara lain rendahnya pemanfaatan modul naskah sambutan, ketergantungan pada satu pengembang, pengelolaan data pribadi, dan ketergantungan pada kuota layanan tanpa biaya."));
  t(P("Penghargaan tersebut menjadi pengakuan sekaligus tanggung jawab: inovasi perlu dijaga keberlanjutannya, ditetapkan secara resmi, dan disiapkan untuk direplikasi. Dokumen ini disusun untuk menjawab tanggung jawab tersebut."));
  t(P("Sejak proposal disusun, berbagai pengembangan dirancang berdasarkan masukan Pimpinan dan pengguna, hasil pemeriksaan per peran, serta arahan Kepala Bagian. Pengembangan tersebut dihimpun sebagai **rencana pengembangan tahun 2027**. Sebagian komponennya telah dibangun dan **diuji coba secara terbatas** di aplikasi agar alur kerjanya dapat dinilai sebelum dibakukan. Uji coba tersebut **belum ditetapkan** sebagai prosedur resmi."));
  t(P("Peraturan Wali Kota Tarakan Nomor 20 Tahun 2026, yang berlaku sejak 4 Desember 2026, menempatkan fungsi protokol dan komunikasi pimpinan pada Subbagian Protokol, Komunikasi dan Dokumentasi Pimpinan di Bagian Umum, sehingga prosedur perlu disusun ulang. Karena itu, penetapan komponen uji coba direncanakan bersamaan dengan pengesahan **SOP Terpadu** yang disesuaikan dengan struktur terbaru."));
  t(H2("B. Maksud dan Tujuan"));
  t(P("Dokumen ini dimaksudkan sebagai rencana pengembangan inovasi tahun 2027 yang disampaikan kepada Sekretaris Daerah dan perangkat daerah pengampu inovasi, dengan tujuan:"));
  t(huruf([
    "menyampaikan komponen rencana pengembangan inovasi tahun 2027;",
    "melaporkan komponen yang telah diuji coba terbatas beserta hasil awalnya;",
    "menyampaikan tahapan penetapan hasil uji coba melalui SOP Terpadu; dan",
    "menghimpun hal-hal yang memerlukan arahan atau keputusan pimpinan.",
  ]));
  t(H2("C. Ruang Lingkup"));
  t(P(`Dokumen ini mencakup rencana pengembangan tahun 2027 dan komponen yang diuji coba pada periode ${PERIODE}. Sumber uraian uji coba adalah riwayat perubahan pada repositori kode aplikasi, yang mencatat setiap perubahan beserta tanggal dan uraiannya. Dokumen ini tidak memuat data pribadi pengguna, dan angka pemanfaatan layanan tidak dimutakhirkan di sini.`));

  // ── II. RINGKASAN ──
  t(H1("II. RINGKASAN RENCANA PENGEMBANGAN"));
  t(P(`Rencana pengembangan tahun 2027 terdiri atas delapan bidang pada Tabel 1. Untuk menilai kelayakannya, sebagian komponen telah diuji coba terbatas melalui **${PERUBAHAN} perubahan aplikasi** dalam **${PAKET} paket pembaruan** (nomor ${PR_AWAL}–${PR_AKHIR}). Setiap paket diuji secara otomatis sebelum dipasang, dan seluruhnya dikerjakan swakelola tanpa belanja pengadaan.`));
  t(P("Status **uji coba** berarti fitur sudah dapat dipakai untuk menguji alur kerjanya, tetapi belum menjadi prosedur resmi. Fitur tersebut dapat disesuaikan atau dihentikan berdasarkan hasil evaluasi dan arahan pimpinan sebelum ditetapkan."));
  t(tabel({ judul: "Bidang rencana pengembangan", kolom: [6, 29, 65], rataTengah: [0], baris: [
    ["No", "Bidang", "Komponen rencana (sebagian telah diuji coba)"],
    ["1", "Disposisi dan kehadiran Pimpinan", "Penunjukan pejabat yang mewakili kini sampai otomatis melalui WhatsApp. Pejabat mengonfirmasi kehadiran lewat tautan, dan jawabannya tercatat di aplikasi."],
    ["2", "Informasi agenda harian", "Agenda Pimpinan hari ini dikirim otomatis ke grup WhatsApp pada jam pilihan. Agenda publik tersedia sebagai *widget* untuk portal resmi."],
    ["3", "Naskah sambutan", "Alur pemeriksaan dua tingkat, catatan perbaikan, dan editor format baku. Akses naskah final dibatasi, sebagai jawaban atas catatan rendahnya pemanfaatan modul pada proposal."],
    ["4", "Layanan publik", "Survei Kepuasan Masyarakat sembilan unsur bagi peminjam ruang rapat, lengkap dengan hasil IKM. Unggah surat peminjaman lebih andal, dan tersedia buku petunjuk."],
    ["5", "Kinerja dan beban kerja", "Menu Indikator Kinerja (IKU 3) serta menu Jam Kerja Tim dengan laporan bulanan bertanda tangan Kepala Bagian."],
    ["6", "Kesiapan kelembagaan", "Aplikasi siap beralih ke struktur Bagian Umum per 1 Januari 2027: sebutan jabatan, kop, penandatangan, dan pengaman pemulihan."],
    ["7", "Keamanan dan keandalan", "Aset tanda tangan dan stempel dipindahkan ke penyimpanan privat, nomor pejabat disimpan tertutup, antrean pesan mencegah kiriman ganda, dan hak akses per peran ditertibkan."],
    ["8", "Kemudahan bagi Pimpinan", "Beranda Pimpinan lebih ringkas, undangan dan naskah dapat dibuka langsung dari kartu agenda di dalam aplikasi, dan tampilan pas di layar HP."],
  ] }));
  t(P("Beberapa komponen langsung menjawab catatan dan risiko yang diakui dalam proposal, sebagaimana Tabel 2.", { keepNext: true }));
  t(tabel({ judul: "Tindak lanjut atas catatan proposal", kolom: [32, 68], baris: [
    ["Catatan pada proposal", "Komponen rencana (dalam uji coba)"],
    ["Pengesahan naskah sambutan melalui aplikasi baru 3 naskah", "Pemeriksaan naskah dibuat utuh di aplikasi: pratinjau Word, editor format baku, alur dua tingkat, catatan dan poin perbaikan, pengesah pengganti, tab Naskah, penanda tenggat, dan pengingat WA. Naskah final kini juga sampai kepada pejabat yang mewakili melalui tautan konfirmasi."],
    ["Risiko ketergantungan pada satu pengembang", "Buku Petunjuk Prokopim Hibot (36 halaman) serta panduan pemohon audiensi dan peminjaman ruang tersedia di dalam aplikasi. Aturan inti dipisahkan menjadi modul yang diuji otomatis sebagai bekal alih pengetahuan."],
    ["Pengelolaan data pribadi", "Nomor WhatsApp pejabat disimpan di tabel tertutup yang hanya dapat dibaca peladen. Tautan konfirmasi diamankan dengan kode unik dan hanya membuka data acara yang bersangkutan, dan aset tanda tangan dipindahkan ke penyimpanan privat."],
    ["Ketergantungan pada kuota layanan", "Rekap besok untuk ajudan cukup melalui notifikasi aplikasi (hemat ±106 pesan per bulan). Kebutuhan pesan WhatsApp dihitung ulang menjadi ±920–940 pesan per bulan."],
  ] }));

  // ── III. RINCIAN ──
  t(H1("III. KOMPONEN RENCANA PER BIDANG"));
  t(H2("A. Disposisi dan Kehadiran Pimpinan"));
  t(P("Proposal berangkat dari peristiwa satu lembar disposisi yang tidak ikut terkirim. Pada periode ini alur disposisi kehadiran diperpanjang sampai kepada pejabat yang mewakili Pimpinan, dengan setiap langkahnya tercatat dan dapat diawasi."));
  t(rincian("Perbaikan disposisi dan kehadiran Pimpinan", [
    ["Riwayat kehadiran lengkap, termasuk pergantian perwakilan", "Kartu agenda dan riwayat alur tidak lagi berbeda, dan pihak terkait dikabari setiap kali perwakilan berganti", "Okt"],
    ["Konfirmasi kehadiran tiga pilihan: Hadir, Diwakilkan, Tidak Hadir, dengan lembar \"Diwakilkan kepada siapa?\"", "Pimpinan dan ajudan memakai satu cara yang sama, dan pilihan pejabat (Wakil Wali Kota, Sekda, Asisten, pejabat lain) seragam", "Nov"],
    ["Kartu agenda yang dibagikan mengikuti disposisi sampai pejabat terakhir", "Penerima kartu mengetahui siapa yang benar-benar hadir", "Nov"],
    ["Peran Sekretaris Pribadi Wali Kota dan Wakil Wali Kota (hanya melihat, dengan notifikasi aplikasi)", "Sespri mengetahui agenda dan disposisi tanpa dapat mengubah jadwal", "Des"],
    ["Penanda \"sudah diteruskan\" yang dipantau Kepala Bagian dan Kasubbag", "Diketahui disposisi mana yang sudah dan belum sampai kepada pejabat", "Des"],
    ["Buku Pejabat: nama dan nomor WhatsApp per jabatan, diisi dari kontak HP (Android dan iPhone)", "Daftar \"Diwakilkan kepada\" selalu cocok dengan Buku Pejabat, tanpa salah ketik nomor", "Des"],
    ["WhatsApp penunjukan otomatis dengan masa tenang 5 menit; pembatalan dikabarkan, termasuk bila kegiatan dihapus", "Disposisi yang berubah atau salah tekan dalam 5 menit tidak terkirim. Pejabat yang dialihkan tetap dikabari", "Des"],
    ["Antrean pengiriman dengan penguncian (sewa)", "Pesan yang sama tidak terkirim dua kali walau diproses bersamaan", "Des"],
    ["Konfirmasi kehadiran pejabat melalui tautan: \"Ya, saya hadir\" atau keterangan lain", "Jawaban tercatat di aplikasi, diteruskan kepada Sespri, dan keterangan berhalangan ditandai untuk segera ditindaklanjuti", "Des"],
    ["Halaman konfirmasi memuat undangan dan naskah sambutan final", "Pejabat yang mewakili langsung mendapat bahan acara. Naskah hanya dibagikan setelah disahkan", "Des"],
    ["Penutup pesan singkat dengan kontak Protokol Pemerintah Kota Tarakan", "Pesan lebih ringkas dan jelas ke mana konfirmasi disampaikan", "Des"],
    ["Kabar otomatis kepada pejabat yang mewakili bila jam atau tempat berubah, dan bila agenda ditarik kembali", "Pejabat yang mewakili selalu menerima keadaan terbaru", "2027"],
  ]));
  t(H2("B. Informasi Agenda Harian"));
  t(rincian("Perbaikan informasi agenda harian", [
    ["Agenda Pimpinan hari ini otomatis ke grup WhatsApp, jam kirim dapat dipilih (05.00–07.30 WITA)", "Tim dan mitra menerima agenda tanpa menunggu disalin manual", "Des"],
    ["Pesan grup memakai format Rekap WA dengan catatan bahwa kehadiran berlaku saat pesan dikirim, dilengkapi tanggal dan jam kirim", "Penerima memahami bahwa agenda dapat berubah dan tahu ke mana memastikan", "Des"],
    ["Rekap besok untuk ajudan cukup melalui notifikasi aplikasi", "Hemat ±106 pesan WhatsApp per bulan tanpa kehilangan informasi", "Des"],
    ["Agenda Pimpinan hari ini untuk publik dalam bentuk *widget* bagi portal tarakankota.go.id", "Masyarakat dapat melihat agenda yang terbuka tanpa masuk aplikasi; tempat dan agenda tertutup tidak ditampilkan", "Nov"],
    ["Acara yang sedang berlangsung tetap di atas sampai selesai", "Acara berjalan tidak lagi tampil sebagai \"selesai\"", "Nov"],
    ["Perbaikan jadwal WhatsApp terjadwal (briefing Pimpinan dan rekap ajudan)", "Pengiriman terjadwal kembali andal", "Nov"],
    ["Pemasangan *widget* agenda publik pada portal tarakankota.go.id", "Agenda Pimpinan yang terbuka dapat dilihat masyarakat dari portal resmi", "2027"],
  ]));
  t(H2("C. Naskah Sambutan"));
  t(rincian("Perbaikan modul naskah sambutan", [
    ["Satu pembaca naskah layar penuh dengan tombol Kembali", "Naskah tidak lagi melempar pengguna keluar aplikasi", "Nov"],
    ["Pemeriksaan di aplikasi: catatan, poin perbaikan, kembalikan, draf tersembunyi", "Kepala Bagian memeriksa tanpa berkas bolak-balik di luar aplikasi", "Nov"],
    ["Pengesah naskah pengganti yang ditunjuk Kepala Bagian", "Pengesahan tidak tertunda saat Kepala Bagian berhalangan", "Nov"],
    ["Akses naskah final dibatasi kepada Pimpinan, ajudan, pejabat struktural, dan staf yang bertugas; unduh dan bagikan hanya oleh tim protokol bertugas", "Naskah final beredar terkendali", "Nov"],
    ["Alur dua tingkat (telaah Kasubbag, pengesahan Kepala Bagian) dengan satu pemegang kewenangan per tahap", "Tanggung jawab setiap tahap jelas", "Des"],
    ["Pratinjau Word dan editor naskah format baku di aplikasi", "Naskah seragam bentuknya dan dapat disunting langsung", "Des"],
    ["Tab Naskah, penanda tenggat (hari ini, besok, H-2/H-3), dan pengingat WhatsApp", "Naskah yang mendesak terlihat dan tidak terlewat", "Des"],
    ["Penyusunan naskah sambutan dimulai seketika begitu jadwal disetujui Kepala Bagian, tanpa menunggu disposisi kehadiran, dengan tenggat bertahap (penyusunan, telaah Kasubbag, pengesahan Kepala Bagian) dalam SOP Terpadu", "Naskah selesai paling lambat 12 jam kerja sebelum acara", "2027"],
  ]));
  t(H2("D. Layanan Publik"));
  t(rincian("Perbaikan layanan publik", [
    ["Survei Kepuasan Masyarakat sembilan unsur (PermenPAN-RB 14/2017) bagi peminjam ruang rapat melalui WhatsApp, dengan perhitungan IKM", "Kepuasan pengguna layanan terukur secara berkala", "Nov"],
    ["Dokumen instrumen SKM untuk dibagikan kepada bagian lain", "Bahan replikasi survei pada layanan lain", "Des"],
    ["Unggah surat peminjaman ruang melalui tautan sekali pakai dari peladen", "Pemohon tidak lagi gagal mengunggah surat", "Nov"],
    ["Tanggal permintaan tamu tidak bergeser pada perangkat berzona WIB", "Tanggal yang dilihat pemohon dan petugas sama", "Nov"],
    ["Buku Petunjuk (36 halaman) serta panduan pemohon audiensi dan peminjaman ruang di dalam aplikasi", "Pengguna baru dapat belajar mandiri", "Okt"],
  ]));
  t(H2("E. Kinerja dan Beban Kerja"));
  t(rincian("Perbaikan pengukuran kinerja dan beban kerja", [
    ["Menu Indikator Kinerja dan IKU 3 (komunikasi pimpinan tepat waktu): naskah paling lambat 12 jam kerja sebelum acara, publikasi paling lambat 24 jam sesudah acara dihitung dari persetujuan bahan atau jam terbit di akun Instagram resmi", "Kinerja dapat dipantau dari data, bukan laporan manual", "Okt"],
    ["Menu Jam Kerja Tim: jam penugasan, jam di luar jam dinas, dan jam kerja nyata per orang, dengan penanda terhadap 37,5 jam per minggu", "Beban kerja petugas terlihat adil dan dapat diatur ulang", "Des"],
    ["Laporan bulanan Jam Kerja Tim berkop dan bertanda tangan Kepala Bagian", "Siap dilampirkan pada laporan kepegawaian", "Des"],
    ["Penetapan standar ketepatan waktu layanan komunikasi pimpinan: 12 jam kerja sebelum acara (naskah sambutan) dan 24 jam sesudah acara (publikasi)", "Ukuran kinerja yang baku dan dapat diperiksa", "2027"],
    ["Laporan dampak triwulanan (waktu tayang agenda, konfirmasi kehadiran pejabat, IKM ruang rapat, IKU 3)", "Hasil uji coba dan kinerja terpantau berkala", "2027"],
  ]));
  t(H2("F. Kesiapan Kelembagaan"));
  t(P("Sesuai Peraturan Wali Kota Tarakan Nomor 20 Tahun 2026, Bagian Protokol dan Komunikasi Pimpinan beralih ke struktur Bagian Umum; pejabat lama tetap melaksanakan tugas sampai pejabat baru dilantik (Pasal 296). Agar inovasi tidak terputus, aplikasi disiapkan untuk beralih per 1 Januari 2027 melalui satu pengaturan oleh Superadmin."));
  t(rincian("Persiapan peralihan struktur organisasi", [
    ["Pengaturan struktur Prokopim ⇄ Bagian Umum di konsol Superadmin", "Peralihan dilakukan sekali tanpa mengubah kode", "Nov"],
    ["Sebutan jabatan (Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan), alur kerja, halaman publik, dan cetakan mengikuti struktur aktif", "Dokumen yang terbit sesuai nomenklatur yang berlaku", "Nov"],
    ["Kop enam cetakan serta nama dan NIP penandatangan diatur Superadmin", "Pergantian pejabat tidak memerlukan perubahan kode", "Nov"],
    ["Peralihan bertahap dengan layar kemajuan, serta pilihan Batalkan dan kembalikan bila gagal", "Risiko gangguan layanan saat peralihan dapat dipulihkan", "Nov"],
    ["SOP Terpadu: satu alur bersambung dari penerimaan undangan sampai pelaporan kinerja, sesuai struktur Bagian Umum, memuat ketentuan keputusan di dalam dan di luar jam kerja", "Alur kegiatan Pimpinan tidak terputus antar-SOP; dasar penetapan komponen uji coba", "2027"],
    ["SOP layanan yang berdiri sendiri, terpisah dari SOP Terpadu: peminjaman ruangan dan layanan lain yang tidak mengikuti siklus kegiatan Pimpinan", "Layanan kepada pemohon tetap memiliki prosedur dan mutu baku sendiri", "2027"],
  ]));
  t(H2("G. Keamanan dan Keandalan"));
  t(rincian("Perbaikan keamanan dan keandalan", [
    ["Tanda tangan dan stempel Wali Kota dipindahkan ke penyimpanan privat; aturan penggunaannya disatukan", "Aset resmi Pimpinan hanya dipakai oleh yang berhak", "Nov"],
    ["Pemeriksaan per peran: antrean di tab yang tepat, penugasan hanya milik sendiri, ajudan selaras dengan Pimpinan, Pelaksana Harian langsung membuka antrean jabatan yang diampu", "Setiap peran melihat dan mengerjakan sesuai kewenangannya", "Okt"],
    ["Pencabutan personil meminta konfirmasi", "Mencegah salah sentuh yang langsung mengabari petugas", "Okt"],
    ["Notifikasi: status jujur, langganan diperbarui setiap aplikasi dibuka", "Notifikasi benar-benar aktif ketika ditampilkan aktif", "Nov"],
    ["Lampiran catatan pemeriksaan tidak hilang ketika formulir dimuat ulang di HP", "Hasil pemeriksaan tidak hilang tanpa disadari", "Des"],
    ["Pembaruan Kebijakan Privasi dan uji keamanan aplikasi bersama DKISP", "Pelindungan data pribadi dan keamanan terjamin sebelum penetapan", "2027"],
    ["Alih pengetahuan kepada pengelola kedua dan dokumentasi teknis", "Inovasi tidak bergantung pada satu orang", "2027"],
  ]));
  t(H2("H. Kemudahan bagi Pimpinan"));
  t(rincian("Perbaikan tampilan bagi Pimpinan", [
    ["Beranda Pimpinan ringkas; ringkasan jadwal yang belum dikonfirmasi; bahasa internal tim disembunyikan", "Pimpinan cukup melihat yang perlu diputuskan", "Okt"],
    ["Arahan Pimpinan tercatat dan dikabarkan", "Arahan tidak hilang di percakapan", "Okt"],
    ["Pil \"Undangan\" dan \"Sambutan\" di kartu agenda, dibuka di pembaca dalam aplikasi", "Bahan acara terbuka dengan satu sentuhan", "Nov"],
    ["Tab dasbor Kepala Bagian muat di layar HP", "Seluruh tab dapat dijangkau di HP", "Nov"],
  ]));

  // ── IV. TAHAPAN 2027 ──
  t(H1("IV. TAHAPAN PELAKSANAAN DAN PENETAPAN"));
  t(P("Komponen rencana dilaksanakan dan ditetapkan melalui tahapan pada Tabel 11. Uji coba yang sedang berjalan tetap dilanjutkan sampai penetapan, dengan pemantauan Kepala Bagian."));
  t(tabel({ judul: "Tahapan pelaksanaan dan penetapan", kolom: [20, 44, 36], baris: [
    ["Waktu", "Tahap", "Keluaran"],
    [`23 Oktober–${tgl(TGL_AKHIR).replace(/ 2026$/, "")} 2026`, "Uji coba terbatas komponen rencana (telah berjalan)", "Fitur uji coba dan catatan hasil awal"],
    ["Januari 2027", "Peralihan aplikasi ke struktur Bagian Umum; uji coba dilanjutkan pada struktur baru", "Aplikasi sesuai struktur baru"],
    ["Januari–Maret 2027", "Pembahasan rancangan Tata Kelola Layanan (Peta Proses Bisnis, Standar Pelayanan, SOP Terpadu, SOP layanan yang berdiri sendiri, Petunjuk Teknis, dan Instruksi Kerja; telah disusun Desember 2026) bersama Bagian Hukum dan Bagian Organisasi, serta forum konsultasi publik Standar Pelayanan", "Rancangan final dan berita acara forum konsultasi publik"],
    ["Maret 2027", "Evaluasi uji coba; pengesahan SOP Terpadu dan SOP layanan oleh Sekretaris Daerah; penetapan komponen yang dilanjutkan", "SOP Terpadu disahkan; daftar komponen ditetapkan"],
    ["April–Desember 2027", "Pelaksanaan penuh, laporan dampak triwulanan, alih pengetahuan, dan pembaruan kebijakan privasi", "Laporan triwulan; pengelola kedua"],
    ["Juli–Desember 2027", "Paket replikasi bagi perangkat daerah dan pemerintah daerah lain", "Paket replikasi"],
  ] }));
  t(P("Tahapan ini juga melanjutkan rencana pada proposal (Bagian 10.1): pengesahan SOP dialihkan menjadi pengesahan SOP Terpadu sesuai struktur baru, sedangkan pengetatan akses data dan bahan replikasi sebagian telah diuji coba lebih awal."));

  // ── V. RENCANA 2027 ──
  t(H1("V. RENCANA KEGIATAN TAHUN 2027"));
  t(tabel({ judul: "Rencana kegiatan tahun 2027", kolom: [6, 33, 29, 14, 18], rataTengah: [0, 3], baris: [
    ["No", "Kegiatan", "Keluaran", "Waktu", "Mitra"],
    ["1", "Pelaksanaan peralihan ke struktur Bagian Umum dan pemeriksaan pascaperalihan", "Sebutan, kop, penandatangan, dan akun sesuai struktur baru", "Januari", "Bagian Organisasi"],
    ["2", "Pembahasan dan penetapan Tata Kelola Layanan Bagian Umum: SOP Terpadu, SOP layanan yang berdiri sendiri, Standar Pelayanan, Petunjuk Teknis, dan Instruksi Kerja (rancangan telah disusun Desember 2026)", "Keputusan Sekretaris Daerah dan dokumen penjabarannya", "Januari–Maret", "Bagian Hukum; Bagian Organisasi; Sekretaris Daerah"],
    ["3", "Penyempurnaan disposisi: kabar otomatis bila jam atau tempat berubah setelah penunjukan, dan bila agenda ditarik kembali", "Pejabat yang mewakili selalu menerima keadaan terbaru", "Januari–Maret", "—"],
    ["4", "Pembaruan Kebijakan Privasi dan uji keamanan aplikasi", "Kebijakan privasi mutakhir; hasil uji dan tindak lanjutnya", "Februari–Juni", "DKISP; Bagian Hukum"],
    ["5", "Alih pengetahuan kepada pengelola kedua dan dokumentasi teknis", "Pengelola kedua mampu mengoperasikan dan memelihara aplikasi", "Januari–Juni", "DKISP"],
    ["6", "Laporan dampak triwulanan: waktu tayang agenda, konfirmasi kehadiran pejabat, IKM ruang rapat, IKU 3", "Laporan triwulan", "April, Juli, Oktober", "Bappeda Litbang"],
    ["7", "Penganggaran langganan gerbang pesan WhatsApp (±920–940 pesan per bulan), dengan pertimbangan nomor kedua khusus disposisi", "Biaya berjalan tercantum dalam anggaran", "Sesuai siklus anggaran", "TAPD; Bagian Umum"],
    ["8", "Pemasangan *widget* agenda publik pada portal tarakankota.go.id", "Agenda Pimpinan terbuka bagi masyarakat", "Triwulan I", "DKISP"],
    ["9", "Pemutakhiran profil inovasi pada basis data inovasi daerah", "Data inovasi, bukti dukung, dan bukti penghargaan mutakhir", "Sesuai jadwal pengampu", "Bappeda Litbang"],
    ["10", "Paket replikasi bagi perangkat daerah dan pemerintah daerah lain", "Paket replikasi (SOP, panduan, instrumen SKM)", "Juli–Desember", "Bappeda Litbang"],
  ] }));

  // ── VI. ARAHAN ──
  t(H1("VI. HAL YANG MEMERLUKAN ARAHAN"));
  t(P("Untuk menjaga keberlanjutan dan kepastian hukum inovasi, dimohon arahan atas hal-hal berikut:"));
  t(huruf([
    "**Penetapan hasil uji coba.** Komponen yang telah diuji coba mohon dinilai bersama dan ditetapkan melalui pengesahan SOP Terpadu.",
    "**Kedudukan pesan WhatsApp penunjukan dan konfirmasi melalui tautan.** Perlu ditegaskan sebagai sarana penyampaian dan pemantauan disposisi yang melengkapi, bukan menggantikan, naskah dinas.",
    "**Pengampu inovasi setelah peralihan struktur.** Diperlukan penegasan unit pengelola dalam struktur Bagian Umum dan pemutakhiran Keputusan Sekretaris Daerah tentang Tim Koordinasi.",
    "**Penetapan inovasi daerah.** Diperlukan arahan mengenai penetapan Prokopim Hibot sebagai inovasi daerah sesuai ketentuan inovasi daerah yang berlaku.",
    "**Pemanfaatan nomor WhatsApp pejabat dan data jawaban konfirmasi.** Diperlukan dasar pemrosesan dan pemberitahuan kepada pejabat sesuai ketentuan pelindungan data pribadi.",
    "**Pemanfaatan laporan Jam Kerja Tim.** Laporan ini ditujukan sebagai alat pengaturan beban kerja, bukan penilaian disiplin; perlu diselaraskan dengan pengelola kepegawaian.",
    "**Pembiayaan gerbang pesan WhatsApp tahun 2027.**",
  ]));

  // ── VII. PENUTUP ──
  t(H1("VII. PENUTUP"));
  t(P("Demikian rencana pengembangan inovasi tahun 2027 ini disampaikan sebagai bahan pelaporan dan permohonan arahan. Capaian Juara 1 tingkat Kota Tarakan dan Provinsi Kalimantan Utara diharapkan menjadi pijakan untuk menetapkan, menjaga, dan mereplikasi inovasi ini. Pengembangan selanjutnya akan tetap mengutamakan kesederhanaan bagi Pimpinan, keterlacakan setiap keputusan, dan biaya berjalan yang rendah."));
  const ttd = (teks, o = {}) => new Paragraph({ alignment: AlignmentType.LEFT, indent: { left: Math.round(LEBAR * 0.5) }, spacing: { after: o.after ?? 0 }, keepNext: !o.akhir, keepLines: true, children: runs(teks, { size: UK, font: FONT, bold: o.bold }) });
  t(new Paragraph({ spacing: { after: 200 }, children: [] }));
  t(ttd("Tarakan, [[.. Desember 2026]]"));
  t(ttd("Kepala Bagian Protokol dan Komunikasi Pimpinan,", { after: 1100 }));
  t(ttd("**Anugrah Yega Pranatha, M.Si.**"));
  t(ttd("NIP [[....................]]", { akhir: true }));
  return out;
}

const kaki = (anak) => ({ default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: anak })] }) });
const dokumen = new Document({
  creator: "Bagian Protokol dan Komunikasi Pimpinan Setda Kota Tarakan",
  title: "Rencana Pengembangan Inovasi Prokopim Hibot Tahun 2027",
  styles: {
    default: { document: { run: { font: FONT, size: UK }, paragraph: { spacing: { line: 276, lineRule: AUTO } } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: UK, bold: true, color: HITAM },
        paragraph: { spacing: { before: 280, after: 140, line: 276, lineRule: AUTO }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: UK, bold: true, color: HITAM },
        paragraph: { spacing: { before: 180, after: 80, line: 276, lineRule: AUTO }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: "butir", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] },
    { reference: "huruf", levels: [{ level: 0, format: LevelFormat.LOWER_LETTER, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: MARGIN } },
    footers: kaki([new TextRun({ children: [PageNumber.CURRENT], size: UK_KECIL, font: FONT })]),
    children: isi(),
  }],
});

fs.writeFileSync(KELUAR + ".docx", await Packer.toBuffer(dokumen));
execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", path.dirname(KELUAR), KELUAR + ".docx"], { stdio: "ignore" });
console.log(`${PERUBAHAN} perubahan, ${PAKET} paket (#${PR_AWAL}–#${PR_AKHIR}), periode ${PERIODE}`);
console.log("→", path.relative(REPO, KELUAR) + ".{docx,pdf}");
