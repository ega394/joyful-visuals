/**
 * Arsip Prokopim Hibot ke Google Drive kantor.
 *
 * Ditempel di https://script.google.com memakai akun Google kantor.
 * Panduan pemasangan: docs/arsip-drive/PANDUAN.md
 *
 * Setiap malam : menyalin undangan dan naskah sambutan sah dari kegiatan yang
 *                sudah lewat ke folder tahun/bulan, dan mencatatnya di
 *                lembar "Indeks Arsip".
 *                Sesudahnya tautan Drive tiap berkas dikirim ke aplikasi, supaya
 *                menu E-Kinerja memakai berkas Drive ini sebagai bukti dukung.
 * Setiap Minggu: membuat satu berkas cadangan data (ZIP). Yang disimpan 26
 *                berkas terakhir, sekitar enam bulan.
 *
 * Skrip ini hanya MENYALIN. Berkas di aplikasi tidak diubah atau dihapus.
 * Berkas di Drive tidak dibagikan, KECUALI Properti Skrip BAGIKAN_BUKTI diisi
 * "ya": maka berkas undangan dan sambutan (bukan folder, bukan cadangan data)
 * dibuka untuk "siapa saja yang memiliki link, hanya melihat", supaya penilai
 * e-Kinerja dapat membuka bukti dukung.
 */
var ALAMAT = 'https://prokopim.tarakankota.go.id/api/drive';
var ZONA = 'Asia/Makassar';
var SIMPAN_CADANGAN = 26;
var BATAS_KERJA_MS = 4.5 * 60 * 1000;   // Google menghentikan skrip pada menit ke-6
var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var KEPALA = ['Diarsipkan', 'Tanggal acara', 'Nama acara', 'Jenis', 'Tautan Drive', 'Sumber', 'Dibagikan'];

/** Jalankan SEKALI saat pemasangan. Aman dijalankan ulang. */
function pasang() {
  panggil_('?action=tabel');            // memastikan kunci dan alamat benar
  folderUtama_();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('arsipkanBerkas').timeBased().everyDays(1).atHour(1).inTimezone(ZONA).create();
  ScriptApp.newTrigger('cadangkanData').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).inTimezone(ZONA).create();
  ScriptApp.newTrigger('lanjutkanArsip').timeBased().after(60 * 1000).create();   // arsip pertama, 1 menit lagi
  cadangkanData();
  Logger.log('Terpasang. Folder: ' + folderUtama_().getUrl());
}

/** Berkas undangan dan sambutan yang belum ada di Drive. */
function arsipkanBerkas() {
  sendirian_('berkas', function () {
    var mulai = Date.now(), prop = PropertiesService.getScriptProperties();
    var indeks = lembarIndeks_(), sudah = {}, jumlah = 0, gagal = 0, tertunda = false;
    var n = indeks.getLastRow() - 1;
    if (n > 0) indeks.getRange(2, 6, n, 1).getValues().forEach(function (b) { sudah[b[0]] = true; });

    // Sesudah satu putaran penuh berhasil, cukup memeriksa 60 hari terakhir.
    var sejak = prop.getProperty('PUTARAN_PENUH') ? tanggal_(new Date(mulai - 60 * 86400000)) : '2000-01-01';
    ['undangan', 'sambutan'].forEach(function (jenis) {
      for (var offset = 0; offset !== null && !tertunda;) {
        var hal = panggil_('?action=berkas&jenis=' + jenis + '&sejak=' + sejak + '&offset=' + offset);
        for (var i = 0; i < hal.berkas.length; i++) {
          var b = hal.berkas[i];
          if (sudah[b.url]) continue;
          if (Date.now() - mulai > BATAS_KERJA_MS) { tertunda = true; break; }
          try {
            var berkas = folderTanggal_(b.tanggal, jenis).createFile(unduh_(b, jenis));
            indeks.appendRow([new Date(), b.tanggal, aman_(b.nama), jenis, berkas.getUrl(), b.url]);
            sudah[b.url] = true; jumlah++;
          } catch (e) { gagal++; Logger.log('Gagal: ' + b.nama + ' (' + e.message + ')'); }
        }
        offset = hal.lanjut;
      }
    });
    hapusPemicuLanjutan_();
    // Pengiriman tautan tidak boleh menggagalkan arsip: berkas tetap tersalin
    // walau aplikasi belum bisa menerima tautan (mis. belum diperbarui).
    var tautanGagal = null;
    if (!tertunda) { try { kirimTautan_(indeks, mulai); } catch (e) { tautanGagal = e.message; Logger.log('Tautan belum terkirim: ' + e.message); } }
    if (tertunda) ScriptApp.newTrigger('lanjutkanArsip').timeBased().after(60 * 1000).create();
    else if (!gagal) prop.setProperty('PUTARAN_PENUH', tanggal_(new Date()));
    return { jumlah: jumlah, total: Object.keys(sudah).length, gagal: gagal, tertunda: tertunda, tautanGagal: tautanGagal };
  });
}

/** Jalankan sekali dengan tangan untuk mengirim tautan berkas yang sudah ada. */
function kirimTautanSekarang() {
  var kunci = LockService.getScriptLock();
  if (!kunci.tryLock(5000)) { Logger.log('Proses lain masih berjalan.'); return; }
  try { kirimTautan_(lembarIndeks_(), Date.now()); } finally { kunci.releaseLock(); }
}

/**
 * Mengirim tautan Drive semua berkas di Indeks Arsip ke aplikasi (menu E-Kinerja).
 * Bila BAGIKAN_BUKTI = "ya", berkas yang belum dibagikan dibuka lebih dulu
 * untuk siapa saja yang memiliki link (hanya melihat), dan dicatat di kolom 7.
 * Pembukaan berhenti sebelum batas waktu Google; tautan tetap dikirim, dan
 * sisanya dilanjutkan pada jalan berikutnya (malam berikutnya, atau jalankan
 * kirimTautanSekarang lagi).
 */
function kirimTautan_(indeks, mulai) {
  mulai = mulai || Date.now();
  var sisa = 0;
  var n = indeks.getLastRow() - 1;
  if (n < 1) return;
  if (indeks.getLastColumn() < 7) indeks.getRange(1, 7).setValue(KEPALA[6]);
  var bagikan = String(PropertiesService.getScriptProperties().getProperty('BAGIKAN_BUKTI') || '').toLowerCase() === 'ya';
  var baris = indeks.getRange(2, 1, n, 7).getValues(), daftar = [];
  for (var i = 0; i < baris.length; i++) {
    var jenis = baris[i][3], drive = String(baris[i][4] || ''), sumber = String(baris[i][5] || ''), bagi = baris[i][6] === 'ya';
    if (!drive || !sumber) continue;
    if (bagikan && !bagi && Date.now() - mulai > BATAS_KERJA_MS) sisa++;
    else if (bagikan && !bagi) {
      try {
        var id = (/\/d\/([A-Za-z0-9_-]+)/.exec(drive) || [])[1];
        if (id) { DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); indeks.getRange(i + 2, 7).setValue('ya'); bagi = true; }
      } catch (e) { Logger.log('Gagal membagikan: ' + drive + ' (' + e.message + ')'); }
    }
    daftar.push({ s: sumber, d: drive, j: jenis === 'sambutan' ? 'sambutan' : 'undangan', bagi: bagi });
  }
  var hasil = panggil_('?action=tautan', { tautan: daftar });
  Logger.log('Tautan terkirim: ' + hasil.jumlah + (hasil.ditolak ? ', ditolak ' + hasil.ditolak : '')
    + (bagikan ? (sisa ? '. Belum dibuka: ' + sisa + ' berkas, jalankan kirimTautanSekarang lagi.' : '. Semua berkas sudah dibuka untuk pemegang link.') : ''));
}

/** Dipanggil otomatis bila arsip pertama tidak selesai dalam sekali jalan. */
function lanjutkanArsip() { arsipkanBerkas(); }

/** Satu ZIP berisi seluruh data, satu berkas JSON per tabel. */
function cadangkanData() {
  sendirian_('cadangan', function () {
    var jumlah = 0, isi = [], catatan = [];
    panggil_('?action=tabel').tabel.forEach(function (tabel) {
      var baris = [], total = 0;
      for (var offset = 0; offset !== null;) {
        var hal = panggil_('?action=cadangan&tabel=' + tabel + '&offset=' + offset);
        baris = baris.concat(hal.baris); total = hal.total; offset = hal.lanjut;
      }
      if (baris.length < total) throw new Error('Tabel ' + tabel + ' tidak lengkap: ' + baris.length + ' dari ' + total);
      jumlah += baris.length;
      catatan.push(tabel + ': ' + baris.length + ' baris');
      isi.push(Utilities.newBlob(JSON.stringify(baris), 'application/json', tabel + '.json'));
    });
    isi.push(Utilities.newBlob('Cadangan Prokopim Hibot ' + tanggal_(new Date()) + '\nTanpa kata sandi dan kunci masuk.\n\n' + catatan.join('\n'), 'text/plain', 'ISI.txt'));

    var folder = anak_(folderUtama_(), 'Cadangan Data');
    folder.createFile(Utilities.zip(isi, 'cadangan-' + tanggal_(new Date()) + '.zip'));
    var lama = [], it = folder.getFiles();
    while (it.hasNext()) { var f = it.next(); if (/^cadangan-\d{4}-\d{2}-\d{2}\.zip$/.test(f.getName())) lama.push(f); }
    lama.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
    lama.slice(SIMPAN_CADANGAN).forEach(function (f) { f.setTrashed(true); });
    return { jumlah: jumlah, total: Math.min(lama.length, SIMPAN_CADANGAN), gagal: 0 };
  });
}

// ── Alat bantu ─────────────────────────────────────────────────────────────

/** Mencegah dua proses berjalan bersamaan dan melaporkan hasilnya ke aplikasi. */
function sendirian_(jenis, kerja) {
  var kunci = LockService.getScriptLock();
  if (!kunci.tryLock(5000)) { Logger.log('Proses lain masih berjalan.'); return; }
  try {
    var hasil = kerja();
    hasil.jenis = jenis; hasil.ok = true;
    panggil_('?action=lapor', hasil);
    Logger.log(JSON.stringify(hasil));
  } catch (e) {
    try { panggil_('?action=lapor', { jenis: jenis, ok: false, pesan: e.message }); } catch (e2) { Logger.log(e2.message); }
    throw e;   // Google mengirim surel kegagalan ke pemilik skrip
  } finally { kunci.releaseLock(); }
}

/** Memanggil aplikasi. Gangguan sementara dicoba lagi sampai tiga kali. */
function panggil_(jalur, isi) {
  var kunci = PropertiesService.getScriptProperties().getProperty('KUNCI_ARSIP');
  if (!kunci) throw new Error('KUNCI_ARSIP belum diisi di Setelan Proyek > Properti Skrip.');
  var opsi = { method: isi ? 'post' : 'get', headers: { 'x-kunci-arsip': kunci }, muteHttpExceptions: true };
  if (isi) { opsi.contentType = 'application/json'; opsi.payload = JSON.stringify(isi); }
  for (var ke = 1; ; ke++) {
    var r = UrlFetchApp.fetch(ALAMAT + jalur, opsi), kode = r.getResponseCode();
    if (kode === 200) return JSON.parse(r.getContentText());
    if (kode === 401) throw new Error('Kunci ditolak aplikasi. Samakan KUNCI_ARSIP di skrip dan di Vercel.');
    if (kode < 500 || ke === 3) throw new Error('Aplikasi menjawab ' + kode);
    Utilities.sleep(20000 * ke);
  }
}

function unduh_(b, jenis) {
  var r = UrlFetchApp.fetch(b.url, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('berkas menjawab ' + r.getResponseCode());
  var akhiran = (/\.([a-z0-9]{2,5})(?:\?|$)/i.exec(b.url) || [])[1] || 'pdf';
  var nama = String(b.nama || 'agenda').replace(/[\\\/:*?"<>|\s]+/g, ' ').substring(0, 80).trim();
  return r.getBlob().setName(b.tanggal + ' - ' + (jenis === 'sambutan' ? 'Sambutan' : 'Undangan') + ' - ' + nama + '.' + akhiran.toLowerCase());
}

/** Teks yang diawali = + - @ akan dibaca sebagai rumus oleh Google Sheet. */
function aman_(s) { s = String(s || ''); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function tanggal_(d) { return Utilities.formatDate(d, ZONA, 'yyyy-MM-dd'); }

function folderUtama_() {
  var prop = PropertiesService.getScriptProperties(), id = prop.getProperty('FOLDER_ARSIP');
  if (id) return DriveApp.getFolderById(id);
  var f = DriveApp.createFolder('Arsip Prokopim Hibot');
  prop.setProperty('FOLDER_ARSIP', f.getId());
  return f;
}
var folderDiingat_ = {};
function anak_(induk, nama) {
  var k = induk.getId() + '/' + nama;
  if (!folderDiingat_[k]) { var it = induk.getFoldersByName(nama); folderDiingat_[k] = it.hasNext() ? it.next() : induk.createFolder(nama); }
  return folderDiingat_[k];
}
function folderTanggal_(tanggal, jenis) {
  var p = String(tanggal).split('-');
  return anak_(anak_(anak_(folderUtama_(), p[0]), p[1] + ' ' + BULAN[+p[1] - 1]), jenis === 'sambutan' ? 'Sambutan' : 'Undangan');
}
function lembarIndeks_() {
  var prop = PropertiesService.getScriptProperties(), id = prop.getProperty('LEMBAR_INDEKS');
  if (id) return SpreadsheetApp.openById(id).getSheets()[0];
  var ss = SpreadsheetApp.create('Indeks Arsip');
  DriveApp.getFileById(ss.getId()).moveTo(folderUtama_());
  prop.setProperty('LEMBAR_INDEKS', ss.getId());
  var s = ss.getSheets()[0];
  s.appendRow(KEPALA); s.setFrozenRows(1);
  return s;
}
function hapusPemicuLanjutan_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'lanjutkanArsip') ScriptApp.deleteTrigger(t); });
}
