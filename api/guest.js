/**
 * api/guest.js — Prokopim v1.7 (Synced with Database Schema)
 * Smart Guest Management — Tarakan City
 * ALUR: Tamu -> Admin RK -> Kasubbag -> Kabag -> Pimpinan
 */

import { wajibSesi } from "./_sesi.js";
import { rateLimit, getIP } from "./_middleware.js";
import { catatWA, hasilFonnte } from "./_walog.js";
import { sudahSetuju, kolomPersetujuan, simpanDenganPersetujuan, pesanTolak } from "./_persetujuan.js";
import { agendaPublik } from "./_agendapublik.js";
import { namaBagianPendek } from "./_struktur.js";
// web-push dimuat dengan require (berkas ini ditranspilasi menjadi CommonJS),
// sama seperti api/webpush.js.
const webpush = require("web-push");
const { peranPush } = require("./_sespri.js");
const { fetchDB } = require("./_basis.js");

const SUPA_URL = process.env.SUPABASE_URL    || process.env.VITE_SUPABASE_URL;
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const FONNTE   = process.env.FONNTE_TOKEN;

// Narahubung Admin Prokopim & footer otomatis untuk semua pesan WA
const ADMIN_WA  = "0811-5961-116";
// Sebutan bagian mengikuti struktur organisasi aktif (api/_struktur.js);
// diperbarui di awal setiap permintaan oleh handler.
const buatFooter = (bagian) =>
  "\n\n_" + bagian + " Setda Kota Tarakan_" +
  "\n📞 Narahubung Admin: " + ADMIN_WA +
  "\n\n_🤖 Pesan ini dikirim otomatis oleh sistem #prokopimhibot dan tidak perlu dibalas._";
let WA_FOOTER = buatFooter("Bagian Prokopim");

function H(prefer) {
  var h = { "Content-Type": "application/json", "apikey": SUPA_KEY, "Authorization": "Bearer " + SUPA_KEY };
  if (prefer) h["Prefer"] = prefer;
  return h;
}

// ── Pengaman halaman publik /tamu ────────────────────────────
// Formulir ini terbuka tanpa login, jadi satu orang bisa menekan kirim
// berkali-kali dan membanjiri antrian Admin RK. Tiga lapis penahan:
//   1. jeda antar pengajuan dari nomor WA yang sama,
//   2. batas permohonan yang masih berjalan per nomor,
//   3. kolom umpan (honeypot) yang hanya terisi oleh bot.
// Semua bersandar pada basis data, bukan memori proses, supaya tetap
// berlaku meski Vercel menyalakan instance baru.
var JEDA_KIRIM_MENIT = 10;
var MAKS_PERMOHONAN_AKTIF = 3;
var STATUS_AKTIF = ["pending_rk", "pending_kasubbag", "pending_kabag", "pending_pimpinan"];

// 0812…, 62812…, dan +62 812… harus dikenali sebagai orang yang sama.
function normalWA(v) {
  var d = String(v || "").replace(/\D/g, "");
  if (d.slice(0, 2) === "62") d = "0" + d.slice(2);
  else if (d.slice(0, 1) === "8") d = "0" + d;
  return d;
}

async function pastikanTidakSpam(noWA) {
  var wa = normalWA(noWA);
  if (wa.length < 8) throw new Error("Nomor WhatsApp tidak valid.");

  // Cocokkan berdasarkan 9 digit terakhir agar tahan beda format penulisan.
  var ekor = wa.slice(-9);
  var rows = await sbGet(
    "permohonan_tamu?no_wa=like.*" + encodeURIComponent(ekor) +
    "&select=created_at,status&order=created_at.desc&limit=20"
  );
  if (!rows || !rows.length) return;

  var terakhir = rows[0] && rows[0].created_at ? new Date(rows[0].created_at).getTime() : 0;
  var selisihMenit = (Date.now() - terakhir) / 60000;
  if (terakhir && selisihMenit < JEDA_KIRIM_MENIT) {
    var sisa = Math.max(1, Math.ceil(JEDA_KIRIM_MENIT - selisihMenit));
    throw new Error(
      "Permohonan Anda sebelumnya baru saja masuk. Mohon tunggu " + sisa +
      " menit lagi sebelum mengirim permohonan baru."
    );
  }

  var aktif = rows.filter(function (r) { return STATUS_AKTIF.indexOf(r.status) !== -1; }).length;
  if (aktif >= MAKS_PERMOHONAN_AKTIF) {
    throw new Error(
      "Masih ada " + aktif + " permohonan Anda yang sedang diproses. " +
      "Mohon tunggu sampai permohonan tersebut selesai sebelum mengajukan yang baru."
    );
  }
}

async function sbGet(path) {
  var r = await fetchDB(SUPA_URL + "/rest/v1/" + path, { headers: H() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

async function sbPost(body) {
  var r = await fetchDB(SUPA_URL + "/rest/v1/permohonan_tamu", {
    method: "POST",
    headers: H("return=representation"),
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

async function sbPatch(id, body) {
  var r = await fetchDB(SUPA_URL + "/rest/v1/permohonan_tamu?id=eq." + id, {
    method: "PATCH",
    headers: H("return=minimal"),
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return true;
}

// Patch/delete generik (sbPatch di atas khusus tabel permohonan_tamu).
//
// PENTING: memakai return=representation, BUKAN return=minimal. Dengan
// return=minimal PostgREST membalas 204 No Content walaupun filternya tidak
// cocok dengan satu baris pun (mis. baris tersaring RLS) — sehingga r.ok
// bernilai true dan penulisan yang sebenarnya gagal terlihat seperti sukses.
// Dengan representation kita bisa memastikan barisnya benar-benar tersentuh.
async function sbPatchRow(table, id, body) {
  var r = await fetchDB(SUPA_URL + "/rest/v1/" + table + "?id=eq." + encodeURIComponent(id), {
    method: "PATCH",
    headers: H("return=representation"),
    body: JSON.stringify(body),
  });
  var txt = await r.text();
  if (!r.ok) throw new Error("PATCH " + table + " gagal (HTTP " + r.status + "): " + txt.slice(0, 200));
  var out = [];
  try { out = JSON.parse(txt); } catch (e) {}
  if (!Array.isArray(out) || out.length === 0) {
    throw new Error("PATCH " + table + " tidak mengenai baris mana pun (id=" + id +
      "). Kemungkinan baris tersaring RLS atau kunci API tidak berwenang menulis.");
  }
  return out[0];
}

async function sbDeleteRow(table, id) {
  var r = await fetchDB(SUPA_URL + "/rest/v1/" + table + "?id=eq." + encodeURIComponent(id), {
    method: "DELETE",
    headers: H("return=minimal"),
  });
  if (!r.ok) throw new Error(await r.text());
  return true;
}

/**
 * Sinkronkan perubahan jadwal tamu ke entri Agenda yang sudah dibuat.
 *
 * Sebelumnya pekerjaan ini dilakukan di browser (dua tempat, dua cara berbeda)
 * sehingga rapuh: hasil PATCH tidak pernah diperiksa, dan bila agenda tertaut
 * tidak ketemu di memori klien maka justru dibuatkan agenda BARU (duplikat).
 * Di sini pencarian dilakukan langsung ke database sehingga hasilnya pasti.
 *
 * Hanya tanggal/jam/lokasi yang ditimpa — judul acara, kontak, dan catatan
 * dibiarkan apa adanya supaya suntingan manual petugas di agenda tidak hilang.
 */
// Bangun entri Agenda dari baris permohonan_tamu (kembaran buildAgendaFromGuest
// di frontend, tapi dijalankan di server memakai service key)
function buildAgendaRow(g, tempat) {
  var pejabatKey = (g.tujuan_pejabat === "Wakil Wali Kota") ? "wakilwalikota" : "walikota";
  var nama = g.nama || g.name || "Tamu";
  var inst = g.instansi || g.organization || "";
  var evId = Date.now();
  return {
    id: evId,
    tanggal: g.jadwal_tanggal || "",
    jam: g.jadwal_jam || "",
    namaAcara: "Audiensi: " + nama + (inst ? " (" + inst + ")" : ""),
    penyelenggara: inst || nama,
    kontak: g.no_wa || g.phone || "-",
    buktiUndangan: "Permohonan Tamu #" + String(g.id).slice(-6),
    pakaian: "Batik Lengan Panjang", jenisKegiatan: "Menghadiri",
    lokasi: tempat || "Ruang Kerja",
    untukPimpinan: [pejabatKey], alur: "disetujui",
    catatan: "Maksud: " + (g.maksud_keperluan || g.purpose || "-") +
             (g.telaah_kabag ? " | Telaah Kabag: " + g.telaah_kabag : ""),
    statusWK:  pejabatKey === "walikota"      ? "hadir" : null,
    statusWWK: pejabatKey === "wakilwalikota" ? "hadir" : null,
    submittedBy: g.diputuskan_oleh || "pimpinan",
    personil: [], evaluasi: {}, created_from: "guest_module", guest_id: g.id,
  };
}

async function sbInsertRow(table, body) {
  var r = await fetchDB(SUPA_URL + "/rest/v1/" + table, {
    method: "POST",
    headers: H("return=representation"),   // lihat catatan di sbPatchRow
    body: JSON.stringify(body),
  });
  var txt = await r.text();
  if (!r.ok) throw new Error("INSERT " + table + " gagal (HTTP " + r.status + "): " + txt.slice(0, 200));
  var out = [];
  try { out = JSON.parse(txt); } catch (e) {}
  if (!Array.isArray(out) || out.length === 0) {
    throw new Error("INSERT " + table + " tidak menghasilkan baris. " +
      "Kemungkinan tertahan RLS atau kunci API tidak berwenang menulis.");
  }
  return out[0];
}

// Cari seluruh baris agenda yang tertaut ke satu tamu (urut: terlama dulu)
async function findAgendaRows(guestId) {
  var idStr = String(guestId);
  var last6 = idStr.slice(-6);

  var rows = [];
  try {
    rows = await sbGet("jadwal?select=id,data&data->>guest_id=eq." + encodeURIComponent(idStr));
  } catch (e) { rows = []; }

  // Agenda lama dibuat sebelum field guest_id ada → cocokkan lewat buktiUndangan
  if (!rows || !rows.length) {
    try {
      var all = await sbGet("jadwal?select=id,data&data->>created_from=eq.guest_module");
      rows = (all || []).filter(function (r) {
        var d = r.data || {};
        return String(d.guest_id || "") === idStr ||
               String(d.buktiUndangan || "").indexOf(last6) >= 0;
      });
    } catch (e) { rows = []; }
  }
  // Agenda yang pembatalannya sudah disetujui hanya arsip: jangan diperbarui
  // atau ditayangkan lagi; penjadwalan ulang membuat agenda baru.
  rows = (rows || []).filter(function (r) { return (r.data || {}).alur !== "dibatalkan"; });
  if (!rows.length) return [];

  // id terkecil = agenda yang paling dulu dibuat → itu yang dipertahankan
  rows.sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
  return rows;
}

/**
 * Pastikan tamu punya SATU entri agenda yang benar.
 *
 * Bila sudah ada  → perbarui tanggal/jam/lokasi, hapus duplikatnya.
 * Bila belum ada  → buatkan agendanya di sini (dulu pembuatan dilakukan dari
 *                   browser, sehingga bergantung pada kunci Supabase di klien
 *                   dan bisa gagal tanpa pesan yang jelas).
 *
 * Hanya tanggal/jam/lokasi yang ditimpa saat memperbarui — judul acara,
 * kontak, dan catatan dibiarkan agar suntingan manual petugas tidak hilang.
 */
async function syncAgendaJadwal(guestId, agendaPatch, opts) {
  opts = opts || {};
  var rows = await findAgendaRows(guestId);

  if (!rows.length) {
    if (!opts.createIfMissing) return { linked: 0, updated: 0, removed: 0, created: 0 };

    var g = (await sbGet("permohonan_tamu?id=eq." + encodeURIComponent(guestId) + "&select=*&limit=1"))[0];
    if (!g) throw new Error("Data tamu tidak ditemukan");
    if (!g.jadwal_tanggal) throw new Error("Tamu ini belum punya tanggal audiensi");

    var row = buildAgendaRow(g, opts.tempat);
    Object.assign(row, agendaPatch || {});           // hormati tanggal/jam/tempat terbaru
    await sbInsertRow("jadwal", { id: row.id, data: row });
    return {
      linked: 0, updated: 0, removed: 0, created: 1, agenda_id: row.id,
      tanggal: row.tanggal, jam: row.jam, lokasi: row.lokasi,
      alur: row.alur, ditarik: false,
    };
  }

  var keep = rows[0];
  var hasil = Object.assign({}, keep.data, agendaPatch);

  // "Tarik dari Publikasi" tidak menghapus baris agenda — hanya mengubah
  // alur jadi menunggu_kasubbag, sedangkan tab Agenda cuma menampilkan yang
  // "disetujui". Karena penyelarasan hanya menimpa tanggal/jam/lokasi, entri
  // yang ditarik tetap tidak muncul meski jadwalnya sudah benar. Penayangan
  // ulang karena itu harus diminta secara eksplisit, bukan efek samping.
  if (opts.tayangkan) { hasil.alur = "disetujui"; hasil.alurHapus = null; }

  await sbPatchRow("jadwal", keep.id, { data: hasil });

  // Bereskan agenda ganda yang terlanjur dibuat oleh alur lama
  var removed = 0;
  for (var i = 1; i < rows.length; i++) {
    try { await sbDeleteRow("jadwal", rows[i].id); removed++; } catch (e) {}
  }

  var alur = hasil.alur || "disetujui";
  return {
    linked: rows.length, updated: 1, removed: removed, created: 0, agenda_id: keep.id,
    tanggal: hasil.tanggal, jam: hasil.jam, lokasi: hasil.lokasi,
    alur: alur, ditarik: alur !== "disetujui",
  };
}

// Peran yang boleh menayangkan ulang agenda yang ditarik Kabag.
// Catatan: endpoint tamu belum bergerbang token (berbeda dari api/room-booking
// yang memakai verifyAdmin), jadi ini pagar di tingkat antarmuka — mengikuti
// pola modul tamu yang ada, bukan batas keamanan.
var BOLEH_TAYANG_ULANG = ["kabag", "kasubbag_protokol", "admin_rk"];

// Peramban mengirim `roles` berisi SELURUH peran yang dipegang — peran asli
// ditambah jabatan yang sedang diampu sebagai PLH. Cukup satu yang berwenang.
//
// `role` tunggal tetap diterima sebagai jalan kembali: sesudah deploy, sebagian
// pengguna masih memegang bundel lama di perambannya yang hanya mengirim itu.
//
// Aturan masa berlaku PLH tidak diperiksa di sini. Berkas ini berekstensi .js
// sehingga tidak boleh mengimpor src/lib/plh.js — lihat kepala
// api/room-booking.mjs. Itu dapat diterima karena, sebagaimana catatan di atas,
// gerbang ini adalah pagar antarmuka: endpoint tamu memang belum bergerbang
// token, jadi `roles` pun sudah berasal dari klien sejak semula.
function bolehTayangUlang(body) {
  var daftar = Array.isArray(body.roles) ? body.roles
             : (body.role ? [body.role] : []);
  for (var i = 0; i < daftar.length; i++) {
    if (BOLEH_TAYANG_ULANG.indexOf(String(daftar[i])) >= 0) return true;
  }
  return false;
}

// POST: sync_agenda — tombol "Tambahkan ke Agenda" (buat bila belum ada,
// perbarui + rapikan duplikat bila sudah ada)
async function actionSyncAgenda(body) {
  if (!body.id) throw new Error("id wajib");

  // Jadwal diambil dari database, bukan dari salinan di browser yang bisa
  // basi — tombol "Selaraskan" harus mengikuti kondisi terkini tamu.
  var g = (await sbGet("permohonan_tamu?id=eq." + encodeURIComponent(body.id) + "&select=*&limit=1"))[0];
  if (!g) throw new Error("Data tamu tidak ditemukan");
  if (!g.jadwal_tanggal) throw new Error("Tamu ini belum punya tanggal audiensi — tetapkan jadwalnya dulu");

  var patch = { tanggal: g.jadwal_tanggal };
  if (g.jadwal_jam)  patch.jam    = g.jadwal_jam;
  if (body.tempat)   patch.lokasi = String(body.tempat).trim();

  // Penayangan ulang membatalkan tindakan koreksi Kabag, jadi dibatasi pada
  // peran yang memang berwenang atas alur tayang.
  var bolehTayang = bolehTayangUlang(body);

  var agenda = await syncAgendaJadwal(body.id, patch, {
    createIfMissing: true,
    tempat: body.tempat ? String(body.tempat).trim() : "",
    tayangkan: !!body.tayangkan && bolehTayang,
  });
  if (body.tayangkan && !bolehTayang) agenda.tayang_ditolak = true;

  return {
    ok: true,
    agenda: agenda,
    message: agenda.created ? "Agenda dibuat"
      : "Agenda diperbarui" + (agenda.removed ? " (" + agenda.removed + " duplikat dirapikan)" : ""),
  };
}

// WA dari modul tamu kini hanya untuk PEMOHON (pihak luar tanpa aplikasi).
// Koordinasi internal antarpegawai memakai push (lihat pushPemegang).
async function sendWA(to, message, jenis, arsip) {
  arsip = arsip || {};
  if (!FONNTE || !to) return false;
  try {
    var r = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: { "Authorization": FONNTE, "Content-Type": "application/json" },
      body: JSON.stringify({ target: to, message: message, countryCode: "62" }),
    });
    var h = await hasilFonnte(r);
    await catatWA(Object.assign({ jenis: jenis || "tamu", sumber: "tamu", peran: "pemohon", berhasil: h.ok, nomor: to, isi: message, detail: h.detail }, arsip));
    return h.ok;
  } catch (e) {
    console.warn("[WA guest]", e.message);
    await catatWA(Object.assign({ jenis: jenis || "tamu", sumber: "tamu", peran: "pemohon", berhasil: false, catatan: e.message, nomor: to, isi: message }, arsip));
    return false;
  }
}

// ── Push ke pegawai pemegang jabatan (gratis, menggantikan WA internal) ──
// Pemegang = peran asli atau PLH yang sedang berlaku (WITA). Pelaku tindakan
// sendiri tidak dikirimi kabar atas tindakannya.
function hariIniWita() { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); }
/** Pengguna aktif pemegang `role` hari ini (asli + PLH), tanpa `kecualiUsername`. */
async function pemegangJabatan(role, kecualiUsername) {
  var t = hariIniWita();
  var users = await sbGet("users?select=username,nama,role,noWA,plh_untuk,plh_mulai,plh_selesai,disabled")
    .catch(function () { return sbGet("users?select=username,nama,role,noWA"); });
  return (users || []).filter(function (u) {
    if (u.disabled || (kecualiUsername && u.username === kecualiUsername)) return false;
    return u.role === role ||
      (u.plh_untuk === role && u.plh_mulai && u.plh_selesai && u.plh_mulai <= t && t <= u.plh_selesai);
  });
}

async function pushPemegang(role, notif, kecualiUsername) {
  var VPUB = process.env.VAPID_PUBLIC, VPRIV = process.env.VAPID_PRIVATE;
  if (!VPUB || !VPRIV) return 0;
  try {
    webpush.setVapidDetails(process.env.VAPID_EMAIL || "mailto:prokopim@tarakankota.go.id", VPUB, VPRIV);
    // Push ke ajudan ikut sampai ke Sespri pimpinan yang sama (WA tidak).
    var pemegang = [];
    for (var r of peranPush(role)) pemegang = pemegang.concat(await pemegangJabatan(r, kecualiUsername));
    var nama = pemegang.map(function (u) { return encodeURIComponent(u.username); });
    if (!nama.length) return 0;
    var subs = await sbGet("push_subscriptions?select=subscription&username=in.(" + nama.join(",") + ")");
    var payload = JSON.stringify({ title: notif.title, body: notif.body, url: notif.url || "/", tag: notif.tag || "tamu" });
    var n = 0;
    for (var i = 0; i < (subs || []).length; i++) {
      try { await webpush.sendNotification(subs[i].subscription, payload); n++; } catch (e) { /* langganan basi */ }
    }
    return n;
  } catch (e) { console.warn("[push guest]", e.message); return 0; }
}

// ── Kabar alur permohonan tamu (keputusan Kabag, Oktober 2026) ──
//
// Tingkat admin dikabari rapat; Wali Kota/Wakil TIDAK dikabari per
// permohonan — ajudan yang menyaringnya, dan briefing pagi 06:30 hanya
// memuat satu baris jumlah permohonan yang menunggu keputusan.
//
//   tahap baru   → push ke pemegang tahap itu (+PLH), kecuali pelakunya;
//                  notifikasi bertag sama sehingga di HP tampil satu saja,
//                  berisi jumlah antrean terkini.
//   Mendesak     → ditambah WA (prioritas "Tinggi").
//   21:00–06:00  → yang tidak mendesak ditahan; rekap 07:30 mengabarkannya.
//   tertahan     → masuk ringkasan sore 16:00 (api/notif-cron.mjs).

var TAHAP_TAMU = {
  pending_rk:       { judul: "📨 Permohonan Tamu Baru",              tindakan: "verifikasi" },
  pending_kasubbag: { judul: "📨 Permohonan Tamu — Telaah Kasubbag", tindakan: "telaah" },
  pending_kabag:    { judul: "📨 Permohonan Tamu — Telaah Kabag",    tindakan: "telaah" },
  pending_pimpinan: { judul: "📨 Permohonan Audiensi untuk Pimpinan", tindakan: "penyampaian kepada Pimpinan" },
};

function peranTahap(status, tujuan) {
  if (status === "pending_rk") return "admin_rk";
  if (status === "pending_kasubbag") return "kasubbag_protokol";
  if (status === "pending_kabag") return "kabag";
  if (status === "pending_pimpinan") return tujuan === "Wakil Wali Kota" ? "ajudan_wakilwalikota" : "ajudan_walikota";
  return null;
}

function jamTenang() {
  var h = new Date(Date.now() + 8 * 3600000).getUTCHours();
  return h >= 21 || h < 6;
}

function besokWita() { return new Date(Date.now() + 8 * 3600000 + 86400000).toISOString().slice(0, 10); }

/** Kirim WA internal ke daftar pegawai: satu nomor sekali, tercatat di wa_log. */
async function waPegawai(daftar, pesan, jenis, peran) {
  var sudah = {};
  for (var i = 0; i < (daftar || []).length; i++) {
    var u = daftar[i];
    var k = String(u.noWA || "").replace(/\D/g, "").replace(/^0/, "62");
    if (k.length < 10 || sudah[k]) continue;
    sudah[k] = true;
    try {
      var r = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: { "Authorization": FONNTE, "Content-Type": "application/json" },
        body: JSON.stringify({ target: u.noWA, message: pesan, countryCode: "62" }),
      });
      var h = await hasilFonnte(r);
      await catatWA({ jenis: jenis, sumber: "tamu", peran: peran || u.role, berhasil: h.ok, nomor: u.noWA, nama: u.nama, username: u.username, isi: pesan, detail: h.detail });
    } catch (e) {
      await catatWA({ jenis: jenis, sumber: "tamu", peran: peran || u.role, berhasil: false, catatan: e.message, nomor: u.noWA, nama: u.nama, username: u.username, isi: pesan });
    }
  }
}

/** Permohonan `id` baru tiba di tahap `status`. Tidak pernah menggagalkan aksinya. */
async function kabarTahap(id, status, pelaku, prioritasBaru) {
  try {
    var t = TAHAP_TAMU[status];
    if (!t || !id) return { dikirim: false };
    var g = ((await sbGet("permohonan_tamu?id=eq." + encodeURIComponent(id) +
      "&select=nama,instansi,tujuan_pejabat,prioritas&limit=1")) || [])[0] || {};
    var mendesak = normPrioritas(prioritasBaru || g.prioritas) === "Tinggi" && !!(prioritasBaru || g.prioritas);
    if (jamTenang() && !mendesak) return { dikirim: false, ditunda: true };

    var role = peranTahap(status, g.tujuan_pejabat);
    var filter = "status=eq." + status + (status === "pending_pimpinan" && g.tujuan_pejabat
      ? "&tujuan_pejabat=eq." + encodeURIComponent(g.tujuan_pejabat) : "");
    var antre = ((await sbGet("permohonan_tamu?" + filter + "&select=id")) || []).length;
    var siapa = (g.nama || "Pemohon") + (g.instansi && g.instansi !== "-" ? " (" + g.instansi + ")" : "");
    var judul = status === "pending_pimpinan" && g.tujuan_pejabat ? "📨 Permohonan Audiensi untuk " + g.tujuan_pejabat : t.judul;
    await pushPemegang(role, {
      title: (mendesak ? "🔴 " : "") + judul,
      body: (mendesak ? "MENDESAK · " : "") + siapa + (antre > 1 ? " · " + antre + " permohonan menunggu" : ""),
      tag: "tamu-" + status + (status === "pending_pimpinan" ? "-" + role : ""),
    }, pelaku);

    if (mendesak) {
      var pesan =
        "🔴 *Permohonan Tamu Mendesak*\n\n" +
        "Permohonan audiensi a.n. *" + siapa + "* kepada *" + (g.tujuan_pejabat || "Pimpinan") + "* " +
        "menunggu " + t.tindakan + " Anda.\n\nMohon ditindaklanjuti melalui aplikasi Prokopim." +
        "\n\n_Prokopim Kota Tarakan_";
      await waPegawai(await pemegangJabatan(role, pelaku), pesan, "tamu_mendesak", role);
    }
    return { dikirim: true, mendesak: mendesak };
  } catch (e) {
    console.warn("[kabar tamu]", e.message);
    return { dikirim: false };
  }
}

/** Keputusan atas permohonan: Admin RK (tindak lanjut), dan bila disetujui Kasubbag Protokol & ajudan. */
async function kabarKeputusan(id, response, pelaku, jadwalTanggal) {
  try {
    var g = ((await sbGet("permohonan_tamu?id=eq." + encodeURIComponent(id) +
      "&select=nama,instansi,tujuan_pejabat,jadwal_tanggal,jadwal_jam&limit=1")) || [])[0] || {};
    var siapa = (g.nama || "Pemohon") + (g.instansi && g.instansi !== "-" ? " (" + g.instansi + ")" : "");
    var tgl = jadwalTanggal || g.jadwal_tanggal || "";
    var label = { approved: "✅ Audiensi Disetujui", rejected: "❌ Permohonan Ditolak", disposed: "↪️ Permohonan Didisposisi" }[response];
    if (!label) return;
    var body = siapa + (response === "approved" && tgl ? " · " + fmtTanggalWA(tgl) + (g.jadwal_jam ? " " + String(g.jadwal_jam).slice(0, 5) : "") : "");
    await pushPemegang("admin_rk", { title: label, body: body, tag: "tamu-putus-" + id }, pelaku);
    if (response !== "approved") return;

    await pushPemegang("kasubbag_protokol", { title: label + " — siapkan pelaksanaan", body: body, tag: "tamu-putus-" + id }, pelaku);
    var ajudan = peranTahap("pending_pimpinan", g.tujuan_pejabat);
    await pushPemegang(ajudan, { title: label, body: body, tag: "tamu-putus-" + id }, pelaku);
    // Audiensi hari ini/besok: ajudan juga lewat WA (aturan "acara dekat").
    if (tgl && tgl >= hariIniWita() && tgl <= besokWita()) {
      var pesan =
        "📅 *Audiensi Disetujui*\n\n" +
        "Audiensi *" + siapa + "* dengan *" + (g.tujuan_pejabat || "Pimpinan") + "* dijadwalkan " +
        fmtTanggalWA(tgl) + (g.jadwal_jam ? ", pukul " + String(g.jadwal_jam).slice(0, 5) + " WITA" : "") + ".\n\n" +
        "Detail lengkap ada di aplikasi Prokopim.\n\n_Prokopim Kota Tarakan_";
      await waPegawai(await pemegangJabatan(ajudan, pelaku), pesan, "tamu_disetujui_ajudan", ajudan);
    }
  } catch (e) { console.warn("[kabar keputusan tamu]", e.message); }
}

// Format tanggal Indonesia (WITA) untuk pesan WA, mis. "Senin, 16 Juni 2026"
function fmtTanggalWA(ymd) {
  if (!ymd) return "";
  try {
    var d = new Date(ymd + "T00:00:00+08:00");
    return d.toLocaleDateString("id-ID", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
      timeZone: "Asia/Makassar",
    });
  } catch (e) { return ymd; }
}

// ── Isi WA ke pemohon ────────────────────────────────────────
// Dipakai saat keputusan/pendaftaran dan saat petugas mengirim ulang, supaya
// isi pesan ulang sama persis dengan aslinya. `ulang` menandai judul pesan.
function judulWA(judul, ulang) { return "*" + judul + "*" + (ulang ? " _(dikirim ulang)_" : ""); }

function pesanDiterima(nama, tujuan, ulang) {
  return "✅ " + judulWA("Permohonan Audiensi Diterima", ulang) + "\n\n" +
    "Yth. *" + (nama || "Pemohon") + "*,\n" +
    "Permohonan audiensi Anda kepada *" + (tujuan || "Pimpinan") + "* telah kami terima dan sedang diproses oleh Tim Protokol.\n\n" +
    "Anda akan menerima pemberitahuan melalui WhatsApp ini begitu ada keputusan dan penjadwalan dari pimpinan." + WA_FOOTER;
}

function pesanKeputusan(status, g, ulang) {
  var pejabat = g.tujuan_pejabat || "Pimpinan";
  var nama    = g.nama || "Pemohon";
  if (status === "approved") {
    var jadwalStr = "";
    if (g.jadwal_tanggal) {
      jadwalStr = "\n🗓️ *Jadwal:* " + fmtTanggalWA(g.jadwal_tanggal) +
        (g.jadwal_jam ? ", pukul " + String(g.jadwal_jam).slice(0,5) + " WITA" : "");
    }
    var lokasiWA = (g.tempat && String(g.tempat).trim()) || "Ruang Kerja";
    return "✅ " + judulWA("Audiensi Disetujui", ulang) + "\n\n" +
      "Yth. *" + nama + "*,\n" +
      "Permohonan audiensi Anda kepada *" + pejabat + "* telah *DISETUJUI*." +
      jadwalStr + "\n\n" +
      "📍 Tempat: " + lokasiWA + ".\n" +
      "Mohon hadir 15 menit sebelum jadwal dan membawa identitas diri." +
      WA_FOOTER;
  }
  if (status === "rejected") {
    return "🙏 " + judulWA("Pemberitahuan Permohonan Audiensi", ulang) + "\n\n" +
      "Yth. *" + nama + "*,\n" +
      "Mohon maaf, permohonan audiensi Anda kepada *" + pejabat +
      "* belum dapat kami penuhi saat ini." +
      (g.alasan_tolak ? "\n\n📝 Keterangan: " + g.alasan_tolak : "") +
      "\n\nAnda dipersilakan mengajukan kembali di lain waktu." +
      WA_FOOTER;
  }
  if (status === "disposed") {
    return "↪️ " + judulWA("Permohonan Diteruskan", ulang) + "\n\n" +
      "Yth. *" + nama + "*,\n" +
      "Permohonan audiensi Anda telah diteruskan kepada *" +
      (g.disposisi_ke || "unit terkait") +
      "* untuk ditindaklanjuti. Tim terkait akan menghubungi Anda lebih lanjut." +
      WA_FOOTER;
  }
  return null;
}

// 1. GET: queue
async function actionQueue(query) {
  var status   = query.status;
  var pimpinan = query.pimpinan;
  var limit    = parseInt(query.limit || "50", 10);
  var filter   = "order=created_at.desc&limit=" + limit;

  if (status && status !== "all") {
    filter = "status=eq." + encodeURIComponent(status) + "&" + filter;
  } else if (!status) {
    // Menampilkan semua yang masih dalam proses
    filter = "status=in.(pending_rk,pending_kasubbag,pending_kabag,pending_pimpinan)&" + filter;
  }

  if (pimpinan) {
    var label = pimpinan === "wakilwalikota" ? "Wakil Wali Kota" : "Wali Kota";
    filter += "&tujuan_pejabat=eq." + encodeURIComponent(label);
  }

  return sbGet("permohonan_tamu?" + filter);
}

var TUJUAN_SAH = ["Wali Kota", "Wakil Wali Kota"];

function bersihkanNama(v) {
  return String(v || "")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/[*_~`\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

// 2. POST: checkin (Entry Point Baru ke Admin RK)
async function actionCheckin(body) {
  var nama = body.nama || body.name;
  var no_wa = body.no_wa || body.phone;
  
  if (!nama || !no_wa || !body.maksud_keperluan) throw new Error("Field wajib belum lengkap");

  // Kolom umpan: tidak terlihat manusia, hanya bot pengisi-otomatis yang
  // mengisinya. Dibalas seolah berhasil agar bot tidak belajar menghindar.
  if (String(body.website || body.alamat_web || "").trim()) {
    return { ok: true, id: null };
  }
  // Persetujuan privasi diperiksa di sini juga, bukan hanya kotak centang di
  // layar, karena API ini bisa dipanggil langsung (api/_persetujuan.js).
  if (!sudahSetuju(body)) throw new Error(pesanTolak(body));
  await pastikanTidakSpam(no_wa);

  // Tujuan hanya salah satu pimpinan yang dilayani formulir; nama dibersihkan
  // dari format WA, tautan, dan baris baru karena ikut dikirim ulang ke nomor
  // yang diisi pemohon sendiri.
  var tujuan = TUJUAN_SAH.indexOf(body.tujuan_pejabat) !== -1 ? body.tujuan_pejabat : "Wali Kota";
  nama = bersihkanNama(nama);
  if (!nama) throw new Error("Nama tidak valid");
  var created = await simpanDenganPersetujuan(sbPost, Object.assign({
    nama: nama,
    instansi: body.instansi || "-",
    no_wa: normalWA(no_wa),
    tujuan_pejabat: tujuan,
    maksud_keperluan: body.maksud_keperluan,
    status: "pending_rk", // Status awal baru
    pesan: body.pesan || null,
    preferensi_tanggal: body.preferensi_tanggal || body.preferred_date || null,
    preferensi_jam: body.preferensi_jam || body.preferred_time || null,
    butuh_aksesibilitas: body.butuh_aksesibilitas || false,
    detail_aksesibilitas: body.detail_aksesibilitas || null
  }, kolomPersetujuan()));

  // Formulir publik memakai sapaan audiensi; pemanggil lain memakai sapaan
  // pendaftaran tamu seperti sebelumnya.
  var pesanWA = body.sumber === "publik"
    ? pesanDiterima(nama, tujuan)
    : "✅ *Tamu Terdaftar*\n\nYth. *" + nama + "*,\nPermohonan Anda telah diterima dan sedang diperiksa oleh *Admin RK*." + WA_FOOTER;
  await sendWA(no_wa, pesanWA, "tamu_tanda_terima", { nama: nama, rujukan: created && created[0] && created[0].id ? "tamu:" + created[0].id : null });
  if (created && created[0] && created[0].id) await kabarTahap(created[0].id, "pending_rk", null);

  return { ok: true, id: created[0]?.id, nama: nama, tujuan_pejabat: tujuan };
}

// 3. POST: verify_rk (Admin RK -> Kasubbag)
async function actionVerifyRK(body) {
  if (!body.id) throw new Error("id wajib");
  await sbPatch(body.id, {
    status: "pending_kasubbag",
    catatan_staf: body.notes || "Diverifikasi oleh Admin RK"
  });
  await kabarTahap(body.id, "pending_kasubbag", body.oleh || "");
  return { ok: true, message: "Diteruskan ke Kasubbag" };
}

// 3b. POST: return_to_rk (Kasubbag -> Admin RK untuk verifikasi ulang/perbaikan)
async function actionReturnToRK(body) {
  if (!body.id) throw new Error("id wajib");
  var instruksi = (body.instruksi || body.catatan_staf || body.notes || "").trim();
  if (!instruksi) throw new Error("Instruksi/catatan wajib diisi");
  await sbPatch(body.id, {
    catatan_staf: instruksi,
    dikurasi_oleh: body.returned_by || "",
    status: "pending_rk"
  });
  // Koordinasi internal → push ke Admin RK (dulu WA yang praktis tak pernah
  // terkirim karena kueri kolom nomor keliru).
  await pushPemegang("admin_rk", {
    title: "↩️ Permohonan Tamu Dikembalikan",
    body: "#" + String(body.id).slice(-6) + " — " + instruksi.slice(0, 120),
    tag: "tamu-kembali-" + body.id,
  }, body.returned_by);
  return { ok: true, message: "Dikembalikan ke Admin RK" };
}

// 3c. verify_wa DIHAPUS (audit WA Oktober 2026): pesan "Verifikasi Data
// Permohonan" tidak membawa informasi baru, meminta dibalas ke nomor gateway
// yang tidak dipantau, dan bisa terkirim berulang. Petugas kini menghubungi
// pemohon langsung lewat tautan WhatsApp dari HP-nya (GuestDashboard).

// Normalisasi prioritas ke nilai yang diizinkan check constraint DB
// (['Tinggi','Sedang','Rendah']). Aplikasi memakai mendesak/penting/biasa,
// sehingga perlu dipetakan agar tidak melanggar constraint.
function normPrioritas(v) {
  var s = String(v || "").toLowerCase();
  if (s === "mendesak" || s === "tinggi") return "Tinggi";
  if (s === "penting"  || s === "sedang") return "Sedang";
  if (s === "biasa"    || s === "rendah") return "Rendah";
  return "Sedang";
}

// 4. POST: screen (Kasubbag -> Kabag)
async function actionScreen(body) {
  if (!body.id) throw new Error("id wajib");
  await sbPatch(body.id, {
    prioritas: normPrioritas(body.prioritas || body.priority),
    catatan_staf: body.catatan_staf || body.staff_notes || "",
    dikurasi_oleh: body.dikurasi_oleh || body.screened_by || "",
    status: "pending_kabag"
  });
  await kabarTahap(body.id, "pending_kabag", body.screened_by || body.dikurasi_oleh || "", body.prioritas || body.priority);
  return { ok: true };
}

// 5. POST: forward (Kabag -> Pimpinan)
async function actionForward(body) {
  if (!body.id) throw new Error("id wajib");
  var patchForward = {
    telaah_kabag: body.telaah_kabag || body.kabag_notes || "",
    ditelaah_oleh: body.ditelaah_oleh || body.forwarded_by || "",
    status: "pending_pimpinan"
  };
  // Kabag dapat mengubah prioritas saat meneruskan; dulu nilainya dibuang.
  if (body.prioritas || body.priority) patchForward.prioritas = normPrioritas(body.prioritas || body.priority);
  await sbPatch(body.id, patchForward);
  await kabarTahap(body.id, "pending_pimpinan", body.forwarded_by || body.ditelaah_oleh || "", body.prioritas || body.priority);
  return { ok: true };
}

// 5d. POST: mark_selesai (Admin RK/Kabag menandai tamu diterima & diarsipkan)
// Admin RK boleh mengarsipkan dari tahap mana pun (terlepas sudah disetujui
// atau belum). Idempoten bila sudah diarsipkan.
async function actionMarkSelesai(body) {
  if (!body.id) throw new Error("id wajib");
  var rows = await sbGet("permohonan_tamu?id=eq." + body.id + "&select=status&limit=1");
  var g = (rows && rows[0]) || {};
  if (g.status === "selesai") {
    return { ok: true, message: "Permohonan sudah diarsipkan" };
  }
  await sbPatch(body.id, { status: "selesai" });
  return { ok: true, message: "Tamu ditandai diterima & diarsipkan" };
}

// 5a. POST: recall_from_pimpinan (Kabag/Admin RK mencabut dari meja Pimpinan)
// Permohonan dikembalikan ke tahap Kabag untuk diperbaiki/dihapus.
async function actionRecallFromPimpinan(body) {
  if (!body.id) throw new Error("id wajib");
  var alasan = (body.alasan || body.reason || body.notes || "").trim();
  if (!alasan) throw new Error("Alasan pencabutan wajib diisi");

  // Pastikan permohonan masih di Pimpinan (belum diputuskan)
  var rows = await sbGet("permohonan_tamu?id=eq." + body.id + "&select=status,nama,no_wa,tujuan_pejabat&limit=1");
  var g = (rows && rows[0]) || {};
  if (g.status !== "pending_pimpinan") {
    throw new Error("Hanya bisa mencabut permohonan yang masih di meja Pimpinan");
  }

  // Kembalikan ke tahap Kabag; simpan alasan pencabutan di telaah_kabag
  await sbPatch(body.id, {
    status: "pending_kabag",
    telaah_kabag: "[DICABUT DARI PIMPINAN] " + alasan,
    ditelaah_oleh: body.recalled_by || ""
  });

  // Ajudan: permohonan hilang dari antrean penjadwalannya.
  await pushPemegang(peranTahap("pending_pimpinan", g.tujuan_pejabat), {
    title: "↩️ Permohonan Audiensi Ditarik Kembali",
    body: (g.nama || "-") + " — dikembalikan ke Kabag",
    tag: "tamu-pending_pimpinan-" + peranTahap("pending_pimpinan", g.tujuan_pejabat),
  }, body.recalled_by);
  // Push ke Kabag (dan PLH-nya), kecuali bila Kabag sendiri yang mencabut.
  await pushPemegang("kabag", {
    title: "🔄 Permohonan Tamu Dicabut dari Pimpinan",
    body: (g.nama || "-") + " (#" + String(body.id).slice(-6) + ") — " + alasan.slice(0, 120),
    tag: "tamu-cabut-" + body.id,
  }, body.recalled_by);

  return { ok: true, message: "Permohonan dicabut dari Pimpinan" };
}

// 5b. POST: return_to_kasubbag (Kabag -> Kasubbag Protokol untuk klarifikasi)
async function actionReturnToKasubbag(body) {
  if (!body.id) throw new Error("id wajib");
  var instruksi = (body.instruksi || body.kabag_notes || body.notes || "").trim();
  if (!instruksi) throw new Error("Instruksi/catatan wajib diisi");

  // Catatan dikembalikan disimpan di telaah_kabag agar Kasubbag bisa membacanya
  await sbPatch(body.id, {
    telaah_kabag: instruksi,
    ditelaah_oleh: body.returned_by || "",
    status: "pending_kasubbag"
  });

  // Push ke Kasubbag Protokol (dan PLH-nya).
  await pushPemegang("kasubbag_protokol", {
    title: "↩️ Permohonan Tamu Dikembalikan Kabag",
    body: "#" + String(body.id).slice(-6) + " — " + instruksi.slice(0, 120),
    tag: "tamu-kembali-kasubbag-" + body.id,
  }, body.returned_by);

  return { ok: true, message: "Dikembalikan ke Kasubbag Protokol" };
}

// 5e. POST: update_jadwal (WK/ajudan/Admin RK mengubah jam & tempat audiensi disetujui)
async function actionUpdateJadwal(body) {
  if (!body.id) throw new Error("id wajib");
  var patch = {};
  if (body.scheduled_date) patch.jadwal_tanggal = body.scheduled_date;
  if (body.scheduled_time) patch.jadwal_jam     = body.scheduled_time;
  if (Object.keys(patch).length === 0 && !body.tempat) throw new Error("Tidak ada perubahan");

  // Nilai lama, supaya pemohon hanya dikabari bila tanggal/jam/tempat
  // benar-benar berubah (dulu setiap Simpan mengirim WA, walau isinya sama).
  var lama = {};
  try {
    lama = ((await sbGet("permohonan_tamu?id=eq." + encodeURIComponent(body.id) +
      "&select=jadwal_tanggal,jadwal_jam&limit=1")) || [])[0] || {};
    var ag = await findAgendaRows(body.id);
    if (ag && ag.length) lama.tempat = (ag[0].data && ag[0].data.lokasi) || "";
  } catch (e) { lama = {}; }
  var jam5 = function (v) { return String(v || "").slice(0, 5); };
  var berubah =
    (body.scheduled_date && body.scheduled_date !== lama.jadwal_tanggal) ||
    (body.scheduled_time && jam5(body.scheduled_time) !== jam5(lama.jadwal_jam)) ||
    (body.tempat && (lama.tempat === undefined || String(body.tempat).trim() !== String(lama.tempat || "").trim()));

  if (Object.keys(patch).length) await sbPatch(body.id, patch);

  // Agenda yang sudah terjadwal ikut disesuaikan di sini (bukan lagi dari browser)
  var agendaPatch = {};
  if (body.scheduled_date) agendaPatch.tanggal = body.scheduled_date;
  if (body.scheduled_time) agendaPatch.jam     = body.scheduled_time;
  if (body.tempat)         agendaPatch.lokasi  = String(body.tempat).trim();

  var agenda = { linked: 0, updated: 0, removed: 0, created: 0, error: null };
  if (Object.keys(agendaPatch).length) {
    try {
      // createIfMissing: agenda dibuat di server bila tamu ini belum punya,
      // supaya tidak lagi bergantung pada kunci Supabase di browser
      agenda = await syncAgendaJadwal(body.id, agendaPatch, {
        createIfMissing: true,
        tempat: body.tempat ? String(body.tempat).trim() : "",
      });
    } catch (e) {
      // Jadwal tamu sudah tersimpan — kegagalan agenda dilaporkan, tidak ditelan
      agenda = { linked: 0, updated: 0, removed: 0, error: e.message || "Gagal menyesuaikan agenda" };
    }
  }

  // Notifikasi WA pembaruan jadwal ke pemohon — hanya bila ada yang berubah
  // dan tanggal (baru) belum lewat.
  var tglBaru = body.scheduled_date || lama.jadwal_tanggal || "";
  try {
    var rows = berubah && (!tglBaru || tglBaru >= hariIniWita())
      ? await sbGet("permohonan_tamu?id=eq." + body.id + "&select=nama,no_wa,tujuan_pejabat&limit=1")
      : [];
    var g = (rows && rows[0]) || {};
    if (g.no_wa) {
      var msg =
        "🔄 *Pembaruan Jadwal Audiensi*\n\n" +
        "Yth. *" + (g.nama || "Pemohon") + "*,\n" +
        "Jadwal audiensi Anda kepada *" + (g.tujuan_pejabat || "Pimpinan") + "* telah diperbarui:\n" +
        (body.scheduled_date ? "🗓️ " + fmtTanggalWA(body.scheduled_date) + (body.scheduled_time ? ", pukul " + String(body.scheduled_time).slice(0,5) + " WITA" : "") : "") +
        (body.tempat ? "\n📍 Tempat: " + body.tempat : "") +
        "\n\nMohon menyesuaikan. Terima kasih." + WA_FOOTER;
      await sendWA(g.no_wa, msg, "tamu_jadwal_diubah", { nama: g.nama, rujukan: "tamu:" + body.id });
    }
  } catch (e) {}

  return { ok: true, message: "Jadwal diperbarui", agenda: agenda, pemohonDikabari: !!berubah };
}

// 6. POST: respond (Pimpinan: approved/rejected/disposed)
async function actionRespond(body) {
  if (!body.id || !body.response) throw new Error("id & response wajib");

  // Ambil data tamu untuk notifikasi WA
  var guest = {};
  try {
    var rows = await sbGet("permohonan_tamu?id=eq." + body.id +
      "&select=nama,no_wa,tujuan_pejabat&limit=1");
    guest = (rows && rows[0]) || {};
  } catch (e) { /* tetap lanjut update walau gagal baca */ }

  var updateData = { status: body.response, diputuskan_oleh: body.responded_by || "" };

  if (body.response === "approved") {
    updateData.jadwal_tanggal = body.scheduled_date || null;
    updateData.jadwal_jam = body.scheduled_time || null;
  } else if (body.response === "rejected") {
    updateData.alasan_tolak = body.reason || body.alasan_tolak || "";
  } else if (body.response === "disposed") {
    updateData.disposisi_ke = body.disposed_to || body.disposisi_ke || "";
  }

  await sbPatch(body.id, updateData);

  // ── Notifikasi WA ke pemohon sesuai keputusan ──
  if (guest.no_wa) {
    var msg = pesanKeputusan(body.response, {
      nama: guest.nama, tujuan_pejabat: guest.tujuan_pejabat,
      jadwal_tanggal: updateData.jadwal_tanggal, jadwal_jam: updateData.jadwal_jam,
      tempat: body.tempat, alasan_tolak: updateData.alasan_tolak, disposisi_ke: updateData.disposisi_ke,
    });
    if (msg) await sendWA(guest.no_wa, msg, "tamu_keputusan_" + body.response, { nama: guest.nama, rujukan: "tamu:" + body.id });
  }

  await kabarKeputusan(body.id, body.response, body.responded_by || "", updateData.jadwal_tanggal);
  return { ok: true };
}

// 7. POST: kirim_ulang_wa (Kabag / Kasubbag Protokol / Admin RK)
// Mengirim ulang pemberitahuan terakhir ke pemohon sesuai statusnya saat ini,
// mis. bila pemohon mengaku belum menerima WA atau perangkat Fonnte sempat
// terputus. Isi pesan disusun di peladen dari data permohonan (bukan dari
// peramban). `pratinjau:true` hanya mengembalikan isi pesan tanpa mengirim.
// Jeda per permohonan supaya pemohon tidak dibanjiri pesan yang sama.
var JEDA_KIRIM_ULANG_MENIT = 30;
var MAKS_KIRIM_ULANG_HARIAN = 3;

// Kunci singkat lintas instance memakai indeks unik notif_daily_log
// (notif_type, notif_date). Kunci yang tertinggal (mis. fungsi terhenti di
// tengah kirim) dianggap kedaluwarsa setelah 2 menit.
async function ambilKunci(nama) {
  var hari = hariIniWita();
  var pasang = function () {
    return fetchDB(SUPA_URL + "/rest/v1/notif_daily_log", {
      method: "POST", headers: H("return=minimal"),
      body: JSON.stringify({ notif_type: nama, notif_date: hari }),
    });
  };
  try {
    var r = await pasang();
    if (r.ok) return true;
    if (r.status !== 409) return true; // tabel belum ada dsb. → tidak menahan
    var ada = await sbGet("notif_daily_log?notif_type=eq." + encodeURIComponent(nama) +
      "&notif_date=eq." + hari + "&select=sent_at&limit=1").catch(function () { return []; });
    var t = ada && ada[0] && Date.parse(ada[0].sent_at);
    if (t && Date.now() - t > 2 * 60000) { await lepasKunci(nama); return (await pasang()).ok; }
    return false;
  } catch (e) { return true; }
}
async function lepasKunci(nama) {
  try {
    await fetchDB(SUPA_URL + "/rest/v1/notif_daily_log?notif_type=eq." + encodeURIComponent(nama) +
      "&notif_date=eq." + hariIniWita(), { method: "DELETE", headers: H() });
  } catch (e) {}
}
var STATUS_DIPROSES = ["pending_rk", "pending_kasubbag", "pending_kabag", "pending_pimpinan"];

async function riwayatKirimUlang(tanda) {
  var awalHari = new Date(Date.parse(hariIniWita() + "T00:00:00+08:00")).toISOString();
  var hariIni = [];
  try {
    hariIni = await sbGet("wa_log?jenis=eq.tamu_kirim_ulang&berhasil=is.true&catatan=eq." +
      encodeURIComponent(tanda) + "&waktu=gte." + encodeURIComponent(awalHari) + "&select=waktu&order=waktu.desc&limit=10");
  } catch (e) { hariIni = []; } // tabel wa_log belum ada → tidak menahan
  hariIni = hariIni || [];
  var tunggu = 0;
  if (hariIni[0]) {
    var sisa = Date.parse(hariIni[0].waktu) + JEDA_KIRIM_ULANG_MENIT * 60000 - Date.now();
    if (sisa > 0) tunggu = Math.max(1, Math.ceil(sisa / 60000));
  }
  var habis = hariIni.length >= MAKS_KIRIM_ULANG_HARIAN;
  return { tungguMenit: tunggu, kuotaHabis: habis, sisaHariIni: Math.max(0, MAKS_KIRIM_ULANG_HARIAN - hariIni.length) };
}
function tolakBilaTertahan(info) {
  if (info.kuotaHabis) throw new Error("Sudah dikirim ulang " + MAKS_KIRIM_ULANG_HARIAN + " kali hari ini untuk permohonan ini. Bila pemohon tetap belum menerima, hubungi langsung lewat tombol Chat WhatsApp.");
  if (info.tungguMenit) throw new Error("WA ke pemohon ini baru saja dikirim ulang. Coba lagi dalam " + info.tungguMenit + " menit.");
}

async function actionKirimUlangWA(body) {
  if (!body.id) throw new Error("id wajib");
  var rows = await sbGet("permohonan_tamu?id=eq." + encodeURIComponent(body.id) +
    "&select=id,status,nama,no_wa,tujuan_pejabat,jadwal_tanggal,jadwal_jam,alasan_tolak,disposisi_ke&limit=1");
  var g = (rows && rows[0]) || null;
  if (!g) throw new Error("Permohonan tidak ditemukan");
  if (!g.no_wa) throw new Error("Permohonan ini tidak memiliki nomor WhatsApp");

  var pesan = null;
  if (STATUS_DIPROSES.indexOf(g.status) !== -1) {
    pesan = pesanDiterima(g.nama, g.tujuan_pejabat, true);
  } else if (g.status === "approved") {
    if (g.jadwal_tanggal && g.jadwal_tanggal < hariIniWita())
      throw new Error("Jadwal audiensi ini sudah lewat — tidak perlu dikirim ulang");
    var tempat = "";
    try {
      var ag = await findAgendaRows(g.id);
      if (ag && ag.length) tempat = (ag[0].data && ag[0].data.lokasi) || "";
    } catch (e) { tempat = ""; }
    pesan = pesanKeputusan("approved", Object.assign({}, g, { tempat: tempat }), true);
  } else if (g.status === "rejected" || g.status === "disposed") {
    pesan = pesanKeputusan(g.status, g, true);
  } else if (g.status === "selesai") {
    throw new Error("Permohonan sudah diarsipkan (tamu sudah diterima) — tidak ada pemberitahuan untuk dikirim ulang");
  }
  if (!pesan) throw new Error("Tidak ada pemberitahuan untuk status ini");

  // Pengaman spam & klik ganda:
  //  1. jeda 30 menit sejak kiriman ulang terakhir yang berhasil;
  //  2. paling banyak 3 kiriman ulang per permohonan per hari (WITA);
  //  3. kunci atomik (indeks unik notif_daily_log) selama proses kirim,
  //     supaya dua klik/dua petugas bersamaan tetap hanya satu WA.
  var tanda = "id:" + g.id;
  var info = await riwayatKirimUlang(tanda);
  if (body.pratinjau) return Object.assign({ ok: true, pesan: pesan, status: g.status }, info);
  tolakBilaTertahan(info);

  var kunci = "kirim_ulang_tamu:" + g.id;
  if (!(await ambilKunci(kunci))) throw new Error("Pesan untuk permohonan ini sedang dikirim. Tunggu sebentar lalu muat ulang.");
  // Periksa sekali lagi setelah memegang kunci: permintaan lain mungkin baru
  // saja selesai mengirim di antara pemeriksaan pertama dan kunci didapat.
  try { tolakBilaTertahan(await riwayatKirimUlang(tanda)); }
  catch (e) { await lepasKunci(kunci); throw e; }

  var ok = false, detailKirim = null;
  try {
    var r = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: { "Authorization": FONNTE, "Content-Type": "application/json" },
      body: JSON.stringify({ target: g.no_wa, message: pesan, countryCode: "62" }),
    });
    var hk = await hasilFonnte(r);
    ok = hk.ok; detailKirim = hk.detail;
  } catch (e) { ok = false; }
  // catatan = tanda permohonan: dipakai pemeriksaan jeda & kuota harian di atas.
  if (FONNTE) await catatWA({ jenis: "tamu_kirim_ulang", sumber: "tamu", peran: "pemohon", berhasil: ok, catatan: tanda,
    nomor: g.no_wa, nama: g.nama, isi: pesan, rujukan: "tamu:" + g.id, detail: detailKirim });
  // Kunci dilepas setelah tercatat; jeda 30 menit selanjutnya dijaga wa_log.
  await lepasKunci(kunci);
  if (!ok) throw new Error("WA gagal terkirim. Periksa sambungan perangkat Fonnte, lalu coba lagi.");
  return { ok: true, message: "Pemberitahuan dikirim ulang ke pemohon" };
}

// ── AGENDA PIMPINAN HARI INI (publik, halaman masuk) ─────────
// Saringan dan bidang yang dikirim ada di api/_agendapublik.js.
async function actionAgendaHariIni() {
  var tgl = hariIniWita();
  var rows = await sbGet("jadwal?select=data&data->>alur=eq.disetujui&data->>tanggal=eq." + tgl);
  return { tanggal: tgl, agenda: agendaPublik((rows || []).map(function (r) { return r && r.data; })) };
}

// ── HANDLER ──────────────────────────────────────────────────
// Hanya `checkin` (formulir permohonan audiensi publik di /tamu) yang terbuka.
// Aksi lain memajukan alur, mengubah jadwal, atau menampilkan data pemohon
// (nama, nomor WA), sehingga wajib sesi aplikasi. Endpoint ini memakai kunci
// layanan yang melewati RLS, jadi pintunya harus dijaga di sini.
const AKSI_PUBLIK = ["checkin"];
// Aksi yang hanya boleh dilakukan peran tertentu (termasuk PLH-nya).
const AKSI_PERAN = {
  kirim_ulang_wa: ["kabag", "kasubbag_protokol", "admin_rk", "superadmin"],
};

export default async function handler(req, res) {
  var action = req.query.action;
  try { WA_FOOTER = buatFooter(await namaBagianPendek()); } catch (e) { /* tetap sebutan lama */ }
  // Agenda pimpinan hari ini untuk halaman masuk — publik, tanpa sesi.
  if (req.method === "GET" && action === "agenda_hari_ini") {
    var batasAgenda = rateLimit("agenda:" + getIP(req), 60, 60 * 1000);
    if (!batasAgenda.allowed) return res.status(429).json({ error: "Terlalu banyak permintaan." });
    try {
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json(await actionAgendaHariIni());
    } catch (e) {
      console.error("[guest] agenda_hari_ini:", e && e.message);
      return res.status(500).json({ error: "Agenda belum dapat dimuat." });
    }
  }
  // Daftar permohonan diambil BERSAMAAN dengan pemeriksaan sesi (dulu
  // berurutan: sesi → pengguna → daftar). Hasilnya baru dikirim setelah sesi
  // terbukti sah, jadi tidak ada data yang keluar tanpa sesi.
  var antreDini = (req.method === "GET" && action === "queue")
    ? actionQueue(req.query).then(function (d) { return { d: d }; }, function (e) { return { e: e }; })
    : null;
  if (!(req.method === "POST" && AKSI_PUBLIK.includes(action))) {
    var pengguna = await wajibSesi(req, res, AKSI_PERAN[action] ? { peran: AKSI_PERAN[action] } : undefined);
    if (!pengguna) return;
  } else {
    // Satu alamat IP paling banyak 5 pengajuan per jam (dibantu jeda per nomor
    // di pastikanTidakSpam). Penyimpan memori per instance — penahan ringan.
    var batas = rateLimit("tamu:" + getIP(req), 5, 60 * 60 * 1000);
    if (!batas.allowed) return res.status(429).json({ error: "Terlalu banyak pengajuan dari jaringan ini. Coba lagi nanti." });
  }
  try {
    var result;
    if (req.method === "GET" && action === "queue") {
      var hasilAntre = await antreDini;
      if (hasilAntre.e) throw hasilAntre.e;
      result = hasilAntre.d;
    } else if (req.method === "POST") {
      if      (action === "checkin")    result = await actionCheckin(req.body);
      else if (action === "verify_rk")  result = await actionVerifyRK(req.body);
      else if (action === "return_to_rk") result = await actionReturnToRK(req.body);
      else if (action === "screen")     result = await actionScreen(req.body);
      else if (action === "forward")    result = await actionForward(req.body);
      else if (action === "return_to_kasubbag") result = await actionReturnToKasubbag(req.body);
      else if (action === "recall_from_pimpinan") result = await actionRecallFromPimpinan(req.body);
      else if (action === "mark_selesai") result = await actionMarkSelesai(req.body);
      else if (action === "update_jadwal") result = await actionUpdateJadwal(req.body);
      else if (action === "sync_agenda")  result = await actionSyncAgenda(req.body);
      else if (action === "respond")    result = await actionRespond(req.body);
      else if (action === "kirim_ulang_wa") result = await actionKirimUlangWA(req.body);
      else throw new Error("Action " + action + " tidak dikenal");
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
