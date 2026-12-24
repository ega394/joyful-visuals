"""Buku Petunjuk Pengguna, EDISI TERBATAS untuk pihak luar.

Hanya memuat fungsi dan cara pakai. Rincian alur persetujuan, SOP, rumus indikator,
rancangan teknis, dan integrasi sengaja tidak dimuat. Jangan menambahkannya di sini.

python3 buat_terbatas.py <keluaran.pdf> [--untuk "Nama instansi"] [--nomor "01"] [--tanggal "24 Desember 2026"]

Nama penerima dicetak di sampul dan di setiap halaman. PDF yang sudah diberi nama
penerima tidak dimasukkan ke git.
"""
import argparse, html, os, secrets, subprocess, tempfile
from pypdf import PdfReader, PdfWriter
from pypdf.constants import UserAccessPermissions as Izin

D = os.path.dirname(os.path.abspath(__file__))
AKAR = os.path.abspath(os.path.join(D, "..", "..", "..", ".."))
IKON = os.path.join(AKAR, "public", "icon-512x512.png")
HADIR = os.path.join(AKAR, "docs", "lomba", "tarakan", "tangkapan", "hp_hadir.jpg")

CSS = """
@page { size: A4; margin: 17mm 17mm 20mm; }
* { box-sizing: border-box; }
body { font-family: Arial, "Liberation Sans", sans-serif; color: #0F172A; font-size: 11pt; line-height: 1.5; margin: 0; }
h2 { font-size: 18pt; color: #0A1628; margin: 0 0 8pt; border-bottom: 2pt solid #C9A84C; padding-bottom: 4pt; page-break-after: avoid; }
h3 { font-size: 12.5pt; color: #1B3360; margin: 14pt 0 5pt; page-break-after: avoid; }
p { margin: 0 0 8pt; } ol, ul { margin: 0 0 9pt; padding-left: 18pt; } li { margin-bottom: 4pt; }
.bab { page-break-before: always; }
.sampul { height: 255mm; background: #0A1628; color: white; border-radius: 5mm; padding: 20mm 18mm; display: flex; flex-direction: column; align-items: center; text-align: center; }
.sampul .atas { font-weight: 700; font-size: 12pt; letter-spacing: 1.5pt; }
.sampul .atas span { font-weight: 400; letter-spacing: 0; font-size: 10.5pt; color: #C7D2E3; }
.sampul img { width: 40mm; border-radius: 9mm; margin: 20mm 0 9mm; }
.sampul h1 { font-size: 25pt; line-height: 1.25; margin: 0 0 6mm; } .sampul h1 span { color: #F2C14E; font-size: 30pt; }
.lencana { border: 1.5pt solid #F2C14E; color: #F2C14E; font-weight: 700; letter-spacing: 1.5pt; padding: 5pt 16pt; border-radius: 99pt; font-size: 11pt; }
.penerima { margin-top: auto; width: 100%; background: white; color: #0F172A; border-radius: 3mm; padding: 5mm 7mm; text-align: left; font-size: 11pt; }
.penerima td { border: 0; padding: 3pt 0; } .penerima td:first-child { width: 34%; color: #475569; background: none; font-weight: 400; }
.sampul .hak { font-size: 9.5pt; color: #C7D2E3; margin-top: 6mm; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 10pt; font-size: 10.5pt; }
td, th { border: 1px solid #CBD5E1; padding: 6pt 8pt; vertical-align: top; text-align: left; }
th { background: #0A1628; color: white; } tr { page-break-inside: avoid; }
td:first-child { width: 32%; background: #F8FAFC; font-weight: 700; }
.dua { display: flex; gap: 14pt; align-items: flex-start; } .dua > div { flex: 1; }
.gbr { display: flex; gap: 14pt; justify-content: center; margin: 8pt 0; page-break-inside: avoid; }
figure { margin: 0; flex: 0 0 var(--l, 56mm); } .dua figure { flex: 0 0 58mm; }
figure .b { position: relative; border: 1px solid #CBD5E1; border-radius: 6pt; overflow: hidden; }
figure img { width: 100%; display: block; }
figure .b::after { content: "PROKOPIM HIBOT"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; transform: rotate(-35deg); font-size: 17pt; font-weight: 700; color: rgba(15,23,42,.16); white-space: nowrap; }
figcaption { font-size: 9pt; color: #475569; text-align: center; margin-top: 4pt; }
.kotak { background: #FFFBEB; border: 1.2pt solid #D97706; border-radius: 6pt; padding: 9pt 12pt; margin: 10pt 0; page-break-inside: avoid; }
.kotak p:last-child, .kotak ul:last-child { margin-bottom: 0; }
.isian td { height: 23pt; }
.cap { position: fixed; top: 45%; left: -10%; width: 120%; text-align: center; transform: rotate(-32deg); font-size: 30pt; font-weight: 700; color: rgba(10,22,40,.055); z-index: 9; }
"""


def gbr(berkas, ket):
    p = berkas if os.path.isabs(berkas) else os.path.join(D, "gambar", berkas)
    assert os.path.exists(p), p
    return f'<figure><div class="b"><img src="file://{p}"></div><figcaption>{ket}</figcaption></figure>'


def naskah(untuk, nomor, tanggal):
    e = html.escape
    kosong = '<div style="border-bottom:1px dotted #64748B;height:13pt"></div>'
    cap = "EDISI TERBATAS" + (f'<div style="font-size:{min(26, 900 // len(untuk))}pt">{e(untuk)}</div>' if untuk else "")
    return f"""<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Buku Petunjuk Pengguna Prokopim Hibot, Edisi Terbatas</title><style>{CSS}</style></head><body>
<div class="cap">{cap}</div>
<section class="sampul">
<div class="atas">PEMERINTAH KOTA TARAKAN<br><span>Sekretariat Daerah</span></div>
<img src="file://{IKON}">
<h1>Buku Petunjuk Pengguna<br><span>Prokopim Hibot</span></h1>
<div class="lencana">EDISI TERBATAS</div>
<div class="penerima"><table>
<tr><td>Diberikan kepada</td><td>{e(untuk) if untuk else kosong}</td></tr>
<tr><td>Nomor salinan</td><td>{e(nomor) if nomor else kosong}</td></tr>
<tr><td>Tanggal</td><td>{e(tanggal) if tanggal else kosong}</td></tr></table></div>
<div class="hak">© 2026 Pemerintah Kota Tarakan. Dilarang memperbanyak, menyebarluaskan, atau menerapkan ulang tanpa izin tertulis.</div>
</section>

<section class="bab"><h2>Ketentuan Penggunaan Buku</h2>
<p>Buku ini diberikan agar penerima mengenal Prokopim Hibot dan cara memakainya. Dengan menerima buku ini, penerima menyetujui ketentuan berikut.</p>
<h3>Yang diperbolehkan</h3>
<ul><li>Membaca dan memakai buku ini di lingkungan penerima.</li>
<li>Memakainya sebagai bahan pengenalan atau studi banding dengan menyebutkan sumbernya.</li></ul>
<h3>Yang memerlukan izin tertulis</h3>
<ul><li>Memperbanyak, mengunggah, atau meneruskan buku ini kepada pihak lain, sebagian maupun seluruhnya.</li>
<li>Menyalin atau meniru tampilan, naskah, gambar, nama, dan logo Prokopim Hibot.</li>
<li>Menyalin, mengubah, atau memasang kode program Prokopim Hibot.</li>
<li>Menerapkan ulang (mereplikasi) Prokopim Hibot, seluruhnya atau per modul, termasuk melalui pihak ketiga.</li>
<li>Memakai isi buku ini untuk tujuan komersial.</li></ul>
<h3>Pemberi izin</h3>
<p>Izin diberikan secara tertulis oleh Pemerintah Kota Tarakan melalui Kepala Bagian pengelola Prokopim Hibot pada Sekretariat Daerah. Pemberian buku ini, akun, atau kesempatan melihat aplikasi bukan merupakan izin replikasi.</p>
<h3>Dasar perlindungan</h3>
<p>Buku, tampilan, dan program Prokopim Hibot dilindungi Undang-Undang Nomor 28 Tahun 2014 tentang Hak Cipta. Hak kekayaan intelektual atas inovasi daerah menjadi milik pemerintah daerah menurut Peraturan Pemerintah Nomor 38 Tahun 2017 tentang Inovasi Daerah.</p>
<div class="kotak"><p><b>Yang tidak dimuat dalam edisi ini.</b> Rincian alur persetujuan, SOP dan petunjuk teknis, rumus penilaian kinerja, rancangan teknis, serta cara pemasangan. Bahan tersebut hanya dibahas setelah izin tertulis diberikan.</p></div>
</section>

<section class="bab"><h2>1. Mengenal Prokopim Hibot</h2>
<p>Prokopim Hibot adalah aplikasi layanan keprotokolan dan komunikasi pimpinan Pemerintah Kota Tarakan. Agenda pimpinan, penugasan petugas, permohonan audiensi, dan peminjaman ruang rapat dikelola di satu tempat.</p>
<p>Aplikasi dibuka di <b>prokopim.tarakankota.go.id</b> melalui ponsel atau komputer, dan dapat dipasang di layar utama ponsel.</p>
<h3>Manfaat bagi pengguna</h3>
<ul><li>Agenda pimpinan dapat dilihat kapan saja, dengan keterangan terbaru.</li>
<li>Petugas mengetahui tugasnya tanpa menunggu kabar berantai.</li>
<li>Masyarakat dan instansi dapat mengajukan permohonan secara daring.</li></ul>
<h3>Siapa yang memakainya</h3>
<table><tr><th>Pengguna</th><th>Yang dapat dilakukan</th></tr>
<tr><td>Pimpinan</td><td>Melihat agenda dan menyatakan kehadiran</td></tr>
<tr><td>Ajudan</td><td>Memantau agenda dan membantu konfirmasi kehadiran pimpinan</td></tr>
<tr><td>Pengelola</td><td>Mengelola agenda, petugas, tamu, dan ruang rapat</td></tr>
<tr><td>Petugas</td><td>Melihat tugas dan mengisi evaluasi sesudah kegiatan</td></tr>
<tr><td>Masyarakat dan instansi</td><td>Mengajukan audiensi, meminjam ruang rapat, dan mengisi daftar hadir tanpa akun</td></tr></table>
<p>Menu yang tampil berbeda untuk setiap pengguna, sesuai tugasnya. Gambar dalam buku ini memakai data contoh.</p>
</section>

<section class="bab"><h2>2. Memulai</h2>
<h3>Masuk ke aplikasi</h3>
<ol><li>Buka <b>prokopim.tarakankota.go.id</b> di Chrome, Safari, atau peramban lain.</li>
<li>Isi nama pengguna dan kata sandi dari pengelola, lalu ketuk <b>Masuk</b>.</li>
<li>Bila lupa kata sandi, gunakan pilihan <b>Lupa Password</b> di halaman masuk.</li></ol>
<p>Akun hanya diberikan kepada pengguna yang disetujui pengelola. Layanan untuk masyarakat pada Bagian 5 tidak memerlukan akun.</p>
<h3>Memasang di layar utama ponsel</h3>
<table><tr><td>iPhone (Safari)</td><td>Ketuk ikon <b>Bagikan</b>, lalu pilih <b>Tambah ke Layar Utama</b>.</td></tr>
<tr><td>Android (Chrome)</td><td>Ketuk menu titik tiga, lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</td></tr></table>
<h3>Mengenal layar</h3>
<ul><li><b>Bilah bawah</b> berisi menu yang paling sering dipakai.</li>
<li><b>Lainnya</b> berisi menu tambahan, profil, dan tombol keluar.</li>
<li><b>Lonceng</b> di kanan atas menampilkan pemberitahuan.</li></ul>
<h3>Menjaga keamanan akun</h3>
<ul><li>Jangan membagikan kata sandi kepada siapa pun.</li>
<li>Keluar dari akun bila memakai perangkat bersama: buka <b>Lainnya</b>, lalu ketuk <b>Keluar dari Akun</b>.</li>
<li>Laporkan kepada pengelola bila ponsel hilang atau akun dipakai orang lain.</li></ul>
</section>

<section class="bab"><h2>3. Melihat Agenda</h2>
<p>Untuk petugas dan pengelola, menu <b>Agenda</b> terbuka pada acara hari ini dan besok.</p>
<ul><li>Ketuk <b>Hari Ini</b>, <b>Besok</b>, <b>Minggu Ini</b>, atau <b>Semua</b> untuk mengganti rentang waktu.</li>
<li>Ketuk <b>Saring</b> untuk memilih tanggal, atau ikon kaca pembesar untuk mencari acara.</li>
<li>Ketuk kartu acara untuk melihat rinciannya. Ketuk <b>Undangan</b> untuk membuka surat undangan.</li>
<li>Tanda <b>Anda bertugas</b> muncul pada acara yang menjadi tugas Anda.</li>
<li>Ketuk <b>Lihat timeline</b> untuk melihat urutan acara menurut jam.</li></ul>
<div class="gbr" style="--l:74mm">{gbr("agenda1.jpg", "Agenda dalam bentuk kartu")}{gbr("agenda2.jpg", "Agenda dalam bentuk timeline")}</div>
</section>

<section class="bab"><h2>4. Untuk Pimpinan, Ajudan, dan Petugas</h2>
<div class="dua"><div>
<h3>Menyatakan kehadiran</h3>
<ol><li>Buka <b>Beranda</b> atau <b>Agenda</b>.</li>
<li>Pilih acara yang belum dikonfirmasi.</li>
<li>Ketuk pilihan yang sesuai: hadir, diwakilkan, atau tidak hadir.</li></ol>
<p>Ajudan dapat melakukannya melalui menu <b>Konfirmasi</b>.</p>
<h3>Melihat tugas</h3>
<ol><li>Buka menu <b>Penugasan</b>.</li>
<li>Ketuk kegiatan untuk melihat waktu, tempat, dan catatan tugas.</li></ol>
<h3>Mengisi evaluasi</h3>
<ol><li>Buka kegiatan yang sudah selesai.</li>
<li>Ketuk <b>Isi Evaluasi</b>, jawab pertanyaannya, lalu simpan.</li></ol>
</div>{gbr("pimpinan1.jpg", "Beranda pimpinan")}</div>
<h3>Pemberitahuan</h3>
<p>Kabar tentang agenda dan tugas dikirim melalui aplikasi dan WhatsApp. Izinkan notifikasi saat diminta agar kabar sampai ke ponsel. Semua waktu memakai WITA.</p>
</section>

<section class="bab"><h2>5. Layanan untuk Masyarakat dan Instansi</h2>
<p>Ketiga layanan ini tidak memerlukan akun.</p>
<h3>Permohonan audiensi</h3>
<ol><li>Buka <b>prokopim.tarakankota.go.id/tamu</b>.</li>
<li>Isi nama, nomor WhatsApp, pejabat yang ingin ditemui, dan keperluan.</li>
<li>Setujui kebijakan privasi, lalu ketuk <b>Kirim Permohonan</b>. Keputusan dikirim melalui WhatsApp.</li></ol>
<h3>Peminjaman ruang rapat</h3>
<ol><li>Buka <b>prokopim.tarakankota.go.id/pinjamruangan</b>.</li>
<li>Lihat ketersediaan ruangan di <b>Kalender</b>, lalu isi formulir di <b>Ajukan</b>.</li>
<li>Simpan kode peminjaman. Pantau hasilnya di <b>Cek Status</b>.</li></ol>
<h3>Daftar hadir</h3>
<ol><li>Pindai kode QR yang ditampilkan di tempat acara.</li>
<li>Isi data diri dan tanda tangan di layar, lalu kirim.</li></ol>
<div class="gbr" style="--l:52mm">{gbr("tamu1.jpg", "Permohonan audiensi")}{gbr("ruang1.jpg", "Kalender ruang rapat")}{gbr(HADIR, "Daftar hadir")}</div>
</section>

<section class="bab"><h2>6. Pertanyaan Umum</h2>
<h3>Apakah aplikasi harus diunduh dari toko aplikasi?</h3><p>Tidak. Cukup dibuka di peramban, lalu dipasang ke layar utama bila diperlukan.</p>
<h3>Mengapa menu saya berbeda dengan rekan saya?</h3><p>Menu mengikuti tugas setiap pengguna.</p>
<h3>Mengapa tampilan saya masih yang lama?</h3><p>Tutup aplikasi sepenuhnya, lalu buka kembali dengan sambungan internet.</p>
<h3>Bagaimana data pribadi pemohon dipakai?</h3><p>Data dipakai untuk memproses permohonan. Penjelasannya ada di <b>prokopim.tarakankota.go.id/privasi</b>.</p>
<h3>Apakah instansi kami boleh memakai aplikasi seperti ini?</h3><p>Penerapan Prokopim Hibot di instansi lain terbuka untuk dibicarakan dan memerlukan izin tertulis. Caranya ada pada Bagian 7.</p>
<h3>Ke mana bertanya?</h3><p>Protokol Pemerintah Kota Tarakan, WhatsApp <b>+62 811-5961-116</b>.</p>
</section>

<section class="bab"><h2>7. Permohonan Izin Penerapan</h2>
<p>Instansi yang berminat menerapkan Prokopim Hibot dapat mengirim surat permohonan kepada Kepala Bagian pengelola Prokopim Hibot, Sekretariat Daerah Kota Tarakan, dilampiri isian berikut.</p>
<table class="isian">
<tr><td>Nama instansi</td><td></td></tr><tr><td>Alamat</td><td></td></tr>
<tr><td>Nama dan jabatan penanggung jawab</td><td></td></tr><tr><td>Nomor telepon dan surel</td><td></td></tr>
<tr><td>Bagian yang ingin diterapkan</td><td></td></tr><tr><td>Tujuan penerapan</td><td></td></tr>
<tr><td>Pihak ketiga yang dilibatkan (bila ada)</td><td></td></tr></table>
<p><b>Pernyataan.</b> Kami tidak akan menyalin, meniru, atau menerapkan Prokopim Hibot, seluruhnya maupun sebagian, sebelum memperoleh izin tertulis, dan akan mencantumkan Pemerintah Kota Tarakan sebagai sumber inovasi.</p>
<div style="margin:22pt 0 0 55%;page-break-inside:avoid">............................, ....................<br>Penanggung jawab,<br><br><br><br><br>(........................................................)</div>
</section></body></html>"""


def main():
    a = argparse.ArgumentParser()
    a.add_argument("keluar"); a.add_argument("--untuk", default=""); a.add_argument("--nomor", default=""); a.add_argument("--tanggal", default="")
    a = a.parse_args()
    with tempfile.TemporaryDirectory() as t:
        h, p = os.path.join(t, "b.html"), os.path.join(t, "b.pdf")
        open(h, "w", encoding="utf-8").write(naskah(a.untuk, a.nomor, a.tanggal))
        kaki = "Prokopim Hibot, edisi terbatas" + (f" untuk {html.escape(a.untuk)}" if a.untuk else "") + ". © 2026 Pemerintah Kota Tarakan"
        subprocess.run(["node", os.path.join(D, "pdf.mjs"), h, p, kaki], check=True)
        w = PdfWriter(clone_from=PdfReader(p))
        w.add_metadata({"/Title": "Buku Petunjuk Pengguna Prokopim Hibot, Edisi Terbatas", "/Author": "Pemerintah Kota Tarakan"})
        # Dibuka tanpa sandi dan dapat dicetak; penyalinan teks dan pengubahan dimatikan.
        w.encrypt("", secrets.token_urlsafe(24), algorithm="AES-256",
                  permissions_flag=Izin.PRINT | Izin.PRINT_TO_REPRESENTATION | Izin.EXTRACT_TEXT_AND_GRAPHICS)
        w.write(a.keluar)
    print(a.keluar)


if __name__ == "__main__":
    main()
