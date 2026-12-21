/**
 * api/notif-cron.mjs — Prokopim Notifikasi Harian
 *
 * BEREKSTENSI .mjs — JANGAN dinamai ulang menjadi .js. Berkas ini mengimpor
 * ../src/lib/plh.js yang tetap ESM, sedangkan api/package.json menyatakan
 * "type": "commonjs" sehingga berkas .js di sini ditranspilasi menjadi
 * CommonJS dan impornya berubah menjadi require() terhadap modul ESM —
 * fungsinya mati saat dimuat dengan ERR_REQUIRE_ESM. Keterangan lengkapnya
 * ada di kepala api/room-booking.mjs.
 *
 * Akibatnya di sini lebih sulit disadari daripada di room-booking: cron
 * gagal tanpa seorang pun melihat galat, sehingga pengingat harian berhenti
 * dalam sunyi.
 *
 * PERBAIKAN DUPLIKAT:
 * Sebelumnya WA terkirim 2x karena Vercel kadang menjalankan cron
 * lebih dari sekali (retry otomatis). Fix: sebelum kirim, cek tabel
 * `notif_daily_log` apakah notif jenis ini sudah terkirim hari ini.
 * Jika sudah → skip. Jika belum → kirim + catat ke log.
 *
 * JADWAL CRON (vercel.json, dalam UTC; paket Hobby → bisa meleset ≤1 jam):
 *   type=pimpinan  → "30 22 * * *"  = 06:30 WITA  briefing WK & WWK (WA) + jumlah audiensi menunggu
 *   type=pagi      → "30 23 * * *"  = 07:30 WITA  rekap hari ini: ajudan (WA), Kabag & Kasubbag (push);
 *                                                antrean permohonan tamu per tahap (push)
 *   type=ajudan    → "0 8 * * *"    = 16:00 WITA  agenda besok untuk ajudan (WA)
 *   type=pending   → "0 8 * * *"    = 16:00 WITA  ringkasan sore: SATU WA per pejabat
 *   type=survei_ruangan → "0 9 * * *" = 17:00 WITA  survei kepuasan bagi peminjam ruang rapat
 *                                                yang peminjamannya selesai hari ini (WA, _survei.mjs)
 *   type=grup&jam=HHMM → 05.30/06.00/06.30/07.00/07.30 WITA  Rekap WA hari ini ke satu grup;
 *                    hanya slot yang sama dengan pilihan di Monitor WA yang mengirim (_grupPagi.js)
 *   type=reminder  → tidak terjadwal lagi; isinya kini bagian ringkasan sore
 *
 * HEMAT KUOTA FONNTE (audit Oktober 2026):
 *   - Kabag & Kasubbag tidak lagi menerima rekap pagi lewat WA (cukup push):
 *     isinya jadwal yang mereka verifikasi dan setujui sendiri.
 *   - Pengingat 15:55 dan 16:00 digabung: setiap nomor menerima paling banyak
 *     satu WA sore, dan hanya bila ada yang perlu ditindaklanjuti.
 *   - Setiap WA dicatat ke tabel wa_log (tanpa nomor/isi) — lihat _walog.js.
 */

import webpush from "web-push";
// Satu sumber aturan PLH untuk peramban maupun peladen.
import { plhAktif, hariIniWita } from "../src/lib/plh.js";
import { fmtJamDuaZona, urutAcara } from "../src/lib/zona.js";
import { kalenderAktif, rekonsiliasi } from "./_kalender.mjs";
import { proyekResmi } from "./_proyek.mjs";
import { kirimSurveiRuangan } from "./_survei.mjs";
import { instagramDisiapkan, perpanjangToken, sinkronPostingan } from "./_instagram.mjs";
import { BERITA_TERBIT_SEJAK } from "../src/lib/indikatorKinerja.js";
// CommonJS (lihat kepala _walog.js) — impor bawaan, lalu ambil fungsinya.
import walog from "./_walog.js";
import sespri from "./_sespri.js";
import struktur from "./_struktur.js";
import grupPagi from "./_grupPagi.js";
import disposisi from "./_disposisi.js";
import basis from "./_basis.js";
import { daftarPengingatNaskah, LABEL_TUGAS_PENGINGAT } from "../src/lib/naskah.js";
import { aturKasubbagGabungan } from "../src/lib/plh.js";
const { catatWA, hasilFonnte } = walog;
const { fetchDB } = basis;

const SUPA_URL  = process.env.SUPABASE_URL  || process.env.VITE_SUPABASE_URL;
const SUPA_KEY  = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const FONNTE    = process.env.FONNTE_TOKEN;
const CRON_SEC  = process.env.CRON_SECRET;

const VAPID_PUBLIC  = process.env.VAPID_PUBLIC;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE;
const VAPID_EMAIL   = process.env.VAPID_EMAIL || "mailto:prokopim@tarakankota.go.id";

// ── Helper Supabase ──────────────────────────────────────────
const H = () => ({
  "Content-Type":  "application/json",
  "apikey":        SUPA_KEY,
  "Authorization": `Bearer ${SUPA_KEY}`,
});

async function sbGet(path) {
  // Basis data macet → null seperti galat lain, bukan menggantung sampai batas fungsi.
  try {
    const r = await fetchDB(`${SUPA_URL}/rest/v1/${path}`, { headers: H() }, 20000);
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { console.warn("[CRON] basis data:", e?.sebab || e?.message); return null; }
}

// ── Push ke PWA ──────────────────────────────────────────────
// Cron sebelumnya hanya bisa mengirim WhatsApp, sehingga pengingat antrian
// persetujuan tidak pernah sampai sebagai notifikasi PWA. Push dikirim
// langsung dari sini (bukan lewat /api/webpush) supaya tidak perlu tahu URL
// absolut deployment dan tidak melewati gerbang autentikasi endpoint itu.
function pushSiap() {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return false;
  try {
    webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
    return true;
  } catch (e) { console.warn("[PUSH] VAPID tidak valid:", e.message); return false; }
}

// ── Pelaksana Harian (PLH) ────────────────────────────────────
// Penerima pengingat BERTAMBAH, bukan berpindah: aplikasi mengetahui jabatan
// apa yang sedang diampu, tetapi tidak mengetahui pejabat mana yang sedang
// cuti — apalagi bila pemangku jabatan itu lebih dari satu orang. Lebih baik
// pengingat sampai ke dua orang daripada tidak sampai sama sekali.

// Bersandar pada plhAktif() supaya aturan masa berlakunya sama persis dengan
// yang dipakai peramban — bukan disalin ulang di sini.
function sedangMengampu(u, role) {
  return plhAktif(u)?.untuk === role;
}

/** Pemegang jabatan `role` hari ini: pemangku aslinya dan PLH yang mengampunya. */
function penerimaJabatan(users, role) {
  return (users || []).filter(u => u.noWA && (u.role === role || sedangMengampu(u, role)));
}

async function pengampuJabatan(role) {
  const hari = hariIniWita();
  try {
    return await sbGet(
      `users?plh_untuk=eq.${encodeURIComponent(role)}` +
      `&plh_mulai=lte.${hari}&plh_selesai=gte.${hari}` +
      // not.is.true, bukan is.false: baris lama yang `disabled`-nya NULL juga
      // pengguna aktif, dan is.false membuangnya.
      `&disabled=not.is.true&select=username,nama,noWA`
    ) || [];
  } catch { return []; }   // kolom PLH belum ada → berjalan seperti semula
}

async function sendPushRole(role, { title, body, url, tag }) {
  if (!pushSiap()) return 0;
  const [byRole, plh] = await Promise.all([
    sbGet(`push_subscriptions?select=endpoint,subscription,username&${sespri.saringPeran(role)}`),   // ajudan → + Sespri
    pengampuJabatan(role),
  ]);
  let subs = byRole || [];
  if (plh.length) {
    const daftar = plh.map(u => encodeURIComponent(u.username)).join(",");
    const tambahan = await sbGet(
      `push_subscriptions?select=endpoint,subscription,username&username=in.(${daftar})`
    ).catch(() => []);
    // Satu perangkat bisa terjaring dua kali bila peran aslinya kebetulan sama.
    const sudah = new Set(subs.map(r => r.endpoint));
    for (const r of (tambahan || [])) if (!sudah.has(r.endpoint)) { sudah.add(r.endpoint); subs.push(r); }
  }
  // Akun nonaktif dilewati (langganannya dibiarkan agar pulih bila diaktifkan lagi).
  const mati = new Set(((await sbGet("users?select=username&disabled=is.true").catch(() => [])) || []).map(u => u.username));
  if (mati.size) subs = subs.filter(r => !mati.has(r.username));
  if (!subs.length) return 0;

  const payload = JSON.stringify({ title, body, url: url || "/", tag: tag || "prokopim" });
  let terkirim = 0;
  await Promise.all(subs.map(async (row) => {
    try {
      await webpush.sendNotification(row.subscription, payload);
      terkirim++;
    } catch (e) {
      // Langganan kedaluwarsa → bersihkan agar tidak dicoba terus
      if (e.statusCode === 410 || e.statusCode === 404) {
        const ep = row.subscription?.endpoint;
        if (ep) await fetch(
          `${SUPA_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(ep)}`,
          { method: "DELETE", headers: H() }
        ).catch(() => {});
      }
    }
  }));
  console.log(`[PUSH] ${role}: ${terkirim}/${subs.length} terkirim — ${title}`);
  return terkirim;
}

/** Akun ini punya perangkat berlangganan notifikasi aplikasi? (galat → dianggap tidak) */
async function punyaPush(username) {
  if (!pushSiap() || !username) return false;
  const r = await sbGet(`push_subscriptions?select=endpoint&username=eq.${encodeURIComponent(username)}&limit=1`).catch(() => []);
  return !!(r && r.length);
}

/** Push ke semua perangkat satu akun. */
async function sendPushUser(username, { title, body, url, tag }) {
  if (!pushSiap() || !username) return 0;
  const subs = (await sbGet(`push_subscriptions?select=endpoint,subscription&username=eq.${encodeURIComponent(username)}`)) || [];
  const payload = JSON.stringify({ title, body, url: url || "/", tag: tag || "prokopim" });
  let terkirim = 0;
  await Promise.all(subs.map(async (row) => {
    try { await webpush.sendNotification(row.subscription, payload); terkirim++; }
    catch (e) {
      if (e.statusCode === 410 || e.statusCode === 404) {
        const ep = row.subscription?.endpoint;
        if (ep) await fetch(`${SUPA_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(ep)}`, { method: "DELETE", headers: H() }).catch(() => {});
      }
    }
  }));
  return terkirim;
}

// ── DEDUPLICATION: cek & catat log harian ───────────────────
/**
 * Kembalikan true jika notif jenis `type` sudah terkirim hari ini (WITA).
 * Jika belum, langsung INSERT ke log dan kembalikan false.
 */
async function isDuplicate(type) {
  // Tanggal hari ini dalam zona WITA (UTC+8)
  const nowWITA = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const todayStr = nowWITA.toISOString().slice(0, 10); // "YYYY-MM-DD"

  try {
    // Cek apakah sudah ada record hari ini untuk type ini
    const existing = await sbGet(
      `notif_daily_log?select=id&notif_type=eq.${type}&notif_date=eq.${todayStr}&limit=1`
    );

    if (existing && existing.length > 0) {
      console.log(`[DEDUP] ${type} sudah terkirim hari ini (${todayStr}), skip.`);
      return true; // duplikat — jangan kirim
    }

    // Belum ada → INSERT ke log SEKARANG (sebelum kirim, untuk lock).
    // Dengan indeks unik (notif_type, notif_date) dari migrasi 2026-10-10,
    // dua jalannya cron yang berbarengan tidak bisa sama-sama lolos: yang
    // kalah mendapat 0 baris kembali dan dianggap duplikat.
    const r = await fetch(`${SUPA_URL}/rest/v1/notif_daily_log?on_conflict=notif_type,notif_date`, {
      method: "POST",
      headers: {
        ...H(),
        "Prefer": "resolution=ignore-duplicates,return=representation",
      },
      body: JSON.stringify({
        notif_type: type,
        notif_date: todayStr,
        sent_at:    new Date().toISOString(),
      }),
    });
    if (r.ok) {
      const baris = await r.json().catch(() => null);
      if (Array.isArray(baris) && baris.length === 0) {
        console.log(`[DEDUP] ${type} sedang/sudah dikirim jalannya cron lain, skip.`);
        return true;
      }
    }

    return false; // bukan duplikat — lanjut kirim
  } catch (err) {
    // Jika tabel belum ada atau error lain → tetap lanjut kirim
    // (jangan blokir notif hanya karena tabel log belum dibuat)
    console.warn(`[DEDUP] Error cek log:`, err?.message || err);
    return false;
  }
}

// ── Helper: kirim WA via Fonnte ──────────────────────────────
// `jenis` dan `peran` hanya untuk wa_log (tanpa nomor/isi pesan).
async function sendWA(to, message, jenis = "cron", peran = "", arsip = {}) {
  if (!FONNTE || !to) return false;
  try {
    const r = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        "Authorization": FONNTE,
        "Content-Type":  "application/json",
      },
      body: JSON.stringify({ target: to, message, countryCode: "62" }),
    });
    const h = await hasilFonnte(r);
    await catatWA({ jenis, sumber: "cron", peran, berhasil: h.ok,
                    catatan: h.ok ? null : JSON.stringify(h.detail || {}).slice(0, 200),
                    nomor: to, isi: message, detail: h.detail, ...arsip });
    return h.ok;
  } catch (err) {
    console.error(`[WA] Gagal kirim (${jenis}):`, err?.message || err);
    await catatWA({ jenis, sumber: "cron", peran, berhasil: false, catatan: err?.message, nomor: to, isi: message, ...arsip });
    return false;
  }
}

// "08xx" / "+62 8xx" / "628xx" → "628xx", untuk mengenali nomor yang sama.
function normalNomor(n) {
  return String(n || "").trim().replace(/^\+/, "").replace(/^0/, "62").replace(/\D/g, "");
}

/** Satu orang per nomor: dua akun dengan nomor sama hanya dikirimi sekali. */
function unikNomor(list) {
  const sudah = new Set();
  return (list || []).filter(u => {
    const k = normalNomor(u.noWA);
    if (k.length < 10 || sudah.has(k)) return false;
    sudah.add(k);
    return true;
  });
}

// Urut jam tanpa galat bila ada agenda tanpa jam (dulu melempar TypeError,
// dan rekap hari itu gagal diam-diam setelah kunci dedup tertulis).
// Urut menurut waktu nyata: 09.00 WIB (= 10.00 WITA) sesudah 09.30 WITA.
const urutJam = urutAcara;

// ── Formatter tanggal ────────────────────────────────────────
const HARI  = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const BULAN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

function fmtTgl(str) {
  if (!str) return str;
  // Baca komponen tanggal dalam UTC agar konsisten dengan input (YYYY-MM-DD)
  // dan tidak bergantung zona waktu server (Vercel = UTC). Memakai +08:00 lalu
  // getDate() membuat tanggal mundur 1 hari.
  const d = new Date(str + "T00:00:00Z");
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}`;
}

function localDateWITA(offsetDays = 0) {
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

// ── Waktu agenda ─────────────────────────────────────────────
// `jamSelesai` bersifat opsional dan tidak dimiliki agenda lama, jadi rentang
// hanya ditampilkan bila terisi dan lebih besar dari jam mulai.
// Acara di zona lain ditulis dengan padanan WITA: "09:00 WIB (10:00 WITA)".
// Acara WITA tetap tanpa akhiran, seperti sebelumnya.
function fmtRentangJam(e) {
  return fmtJamDuaZona(e, { wita: false });
}

// ── Load data dari Supabase ──────────────────────────────────
// Penyaringan tanggal & alur didorong ke query. Sebelumnya seluruh tabel
// ditarik lalu disaring di sini — 5x sehari, padahal yang dipakai hanya
// jadwal hari ini/besok. Ikut menekan egress Supabase.
async function loadJadwal() {
  const today = localDateWITA(0);
  const rows = await sbGet(
    `jadwal?select=data&data->>alur=eq.disetujui&data->>tanggal=gte.${today}&order=id`
  );
  if (!rows) return [];
  return rows
    .map(r => r.data)
    .filter(e => e && e.alur === "disetujui" && e.tanggal >= today);
}

// Versi untuk pending-approval (semua alur, jadwal aktif belum lewat)
async function loadJadwalPending() {
  const today = localDateWITA(0);
  const rows = await sbGet(
    `jadwal?select=data&data->>alur=in.(menunggu_kasubbag,menunggu_kabag,ditolak)&data->>tanggal=gte.${today}&order=id`
  );
  if (!rows) return [];
  return rows
    .map(r => r.data)
    .filter(e =>
      e &&
      // "ditolak" = dikembalikan ke Admin RK untuk diperbaiki. Bagi Admin RK
      // inilah padanan "menunggu tindakan", karena ia tidak menyetujui apa pun.
      ["menunggu_kasubbag", "menunggu_kabag", "ditolak"].includes(e.alur) &&
      e.tanggal >= today
    );
}

// Usulan perubahan jadwal yang SUDAH terbit. Jadwalnya tetap ber-alur
// "disetujui", jadi tidak terjaring loadJadwalPending() di atas dan perlu
// query tersendiri agar tidak mengendap tanpa pengingat.
async function loadUsulanEdit() {
  const today = localDateWITA(0);
  const rows = await sbGet(
    `jadwal?select=data&data->>alur=eq.disetujui&data->>tanggal=gte.${today}&order=id`
  );
  if (!rows) return [];
  return rows
    .map(r => r.data)
    .filter(e =>
      e &&
      ["menunggu_kasubbag", "menunggu_kabag"].includes(e.alurEdit) &&
      e.tanggal >= today
    );
}

// Permohonan tamu yang masih berjalan (belum diputus). Tabel/kolom belum ada
// → daftar kosong, pengingat jadwal tetap berjalan.
const TAHAP_TAMU = ["pending_rk", "pending_kasubbag", "pending_kabag", "pending_pimpinan"];
async function loadTamuAntre() {
  const rows = await sbGet(
    `permohonan_tamu?select=id,nama,instansi,tujuan_pejabat,status,prioritas,created_at` +
    `&status=in.(${TAHAP_TAMU.join(",")})&order=created_at.asc`
  );
  return Array.isArray(rows) ? rows : [];
}
const PERAN_TAHAP_TAMU = {
  pending_rk: "admin_rk", pending_kasubbag: "kasubbag_protokol", pending_kabag: "kabag",
};
const ajudanUntuk = (tujuan) => tujuan === "Wakil Wali Kota" ? "ajudan_wakilwalikota" : "ajudan_walikota";
const fmtTamu = (g) =>
  `• ${g.prioritas === "Tinggi" ? "🔴 " : ""}*${g.nama || "Pemohon"}*` +
  `${g.instansi && g.instansi !== "-" ? " (" + g.instansi + ")" : ""} → ${g.tujuan_pejabat || "Pimpinan"}` +
  (g.created_at ? `\n   masuk ${fmtTgl(new Date(new Date(g.created_at).getTime() + 8 * 3600000).toISOString().slice(0, 10))}` : "");

async function loadUsers() {
  // Kolom PLH baru ada setelah migrasi dijalankan, sedangkan deploy selalu
  // mendahului migrasi. Tanpa penahan ini, seluruh pengingat terjadwal mati
  // sampai migrasinya dijalankan.
  // Akun nonaktif tidak dikirimi apa pun. `not.is.true`, bukan `is.false`:
  // baris lama yang kolom disabled-nya NULL tetap pengguna aktif.
  const rows = await sbGet(`users?select=username,nama,jabatan,role,noWA,plh_untuk,plh_mulai,plh_selesai,can_sahkan_naskah,disabled&disabled=not.is.true`)
    || await sbGet(`users?select=username,nama,jabatan,role,noWA,plh_untuk,plh_mulai,plh_selesai,disabled&disabled=not.is.true`)
    || await sbGet(`users?select=username,nama,jabatan,role,noWA`);
  return (rows || []).filter(u => !u.disabled);
}

// ── Tipe notifikasi ──────────────────────────────────────────

// Agenda yang dihadiri pimpinan tertentu (WK, atau WWK termasuk delegasi WK).
function untukPimpinanIni(e, kunci) {
  return kunci === "walikota"
    ? (e.untukPimpinan || []).includes("walikota")
    : (e.untukPimpinan || []).includes("wakilwalikota") || !!e.delegasiKeWWK;
}

// Label status kehadiran singkat untuk rekap ajudan.
function labelStatus(e, kunci) {
  if (kunci === "walikota" && e.delegasiKeWWK) return "↩️ Didelegasikan ke WWK";
  const st = kunci === "walikota" ? e.statusWK : e.statusWWK;
  if (st === "hadir") return "✅ Hadir";
  if (st === "tidak_hadir") return "❌ Tidak hadir";
  if (st === "diwakilkan") return "↩️ Diwakilkan";
  return "⏳ Belum dikonfirmasi";
}

const AJUDAN = [
  { role: "ajudan_walikota",      kunci: "walikota",      label: "Wali Kota" },
  { role: "ajudan_wakilwalikota", kunci: "wakilwalikota", label: "Wakil Wali Kota" },
];

/**
 * PAGI (07:30 WITA) — rekap agenda HARI INI
 *   Ajudan WK/WWK → WA, hanya agenda pimpinannya (bagi mereka inilah satu-
 *     satunya kabar terjadwal untuk jadwal yang disetujui setelah 16:00 kemarin).
 *   Kabag & Kasubbag → push saja: isinya jadwal yang mereka verifikasi dan
 *     setujui sendiri, dan dasbor aplikasi sudah menampilkannya.
 */
async function notifPagi(jadwal, users, tamu = []) {
  const today    = localDateWITA(0);
  const todayEvs = jadwal.filter(e => e.tanggal === today).sort(urutJam);

  // Permohonan tamu: antrean tiap tahap dikabarkan lewat push (gratis). Ini
  // juga yang menyampaikan permohonan yang masuk pada jam tenang 21:00–06:00.
  await pushAntreanTamu(tamu);

  if (todayEvs.length === 0) {
    console.log("[PAGI] Tidak ada agenda hari ini, skip.");
    return;
  }

  for (const a of AJUDAN) {
    const myEvs = todayEvs.filter(e => untukPimpinanIni(e, a.kunci));
    if (myEvs.length === 0) continue;
    const daftar = myEvs.map(e =>
      `🕐 ${fmtRentangJam(e)} — *${e.namaAcara}*\n📍 ${e.lokasi || e.penyelenggara || "-"}\n${labelStatus(e, a.kunci)}`
    ).join("\n\n");
    const msg =
      `📋 *Agenda ${a.label} Hari Ini*\n` +
      `${fmtTgl(today)} | ${myEvs.length} kegiatan\n\n` +
      daftar +
      `\n\n_Prokopim Kota Tarakan_`;
    for (const u of unikNomor(users.filter(u => u.role === a.role && u.noWA))) {
      const ok = await sendWA(u.noWA, msg, "rekap_pagi_ajudan", a.role, { nama: u.nama, username: u.username });
      console.log(`[PAGI] ${ok ? "Terkirim" : "GAGAL"} → ${u.nama} (${a.role})`);
    }
  }

  const tanpaPetugas = todayEvs.filter(e => !(e.personil || []).length).length;
  const belumKonfirmasi = todayEvs.filter(e =>
    (untukPimpinanIni(e, "walikota") && !e.statusWK && !e.delegasiKeWWK) ||
    (untukPimpinanIni(e, "wakilwalikota") && !e.statusWWK)
  ).length;
  const tambahan = [
    tanpaPetugas ? `${tanpaPetugas} tanpa petugas` : "",
    belumKonfirmasi ? `${belumKonfirmasi} belum dikonfirmasi kehadirannya` : "",
  ].filter(Boolean).join(" · ");
  // Mode Bagian Umum: Kasubbag gabungan sudah tercakup di kasubbag_protokol.
  const peranRekap = (await struktur.modeBaru()) ? ["kabag", "kasubbag_protokol"] : ["kabag", "kasubbag_protokol", "kasubbag_komdokpim"];
  for (const r of peranRekap) {
    await sendPushRole(r, {
      title: `📋 ${todayEvs.length} agenda hari ini`,
      body: (todayEvs[0] ? `Pertama ${fmtRentangJam(todayEvs[0])} ${todayEvs[0].namaAcara}` : "") +
            (tambahan ? ` · ${tambahan}` : ""),
      url: "/", tag: "rekap-pagi",
    });
  }
}

// ── Pengingat naskah sambutan yang tertahan menjelang acara ─────────────
// Pagi (rekap) dan sore (pending): naskah untuk acara hari ini s.d. H-2 yang
// belum disahkan diingatkan ke pemegang tahapnya lewat WhatsApp dan push.
// Aturan penerimanya ada di src/lib/naskah.js (daftarPengingatNaskah, diuji).
async function pengingatNaskah(jadwal, users, waktu) {
  aturKasubbagGabungan(await struktur.modeBaru());
  const daftar = daftarPengingatNaskah(jadwal, users, localDateWITA(0), 2);
  for (const { user: u, butir } of daftar) {
    const isi = butir.map(({ ev, tugas }) =>
      `• *${ev.namaAcara}*\n  ${fmtTgl(ev.tanggal)}${ev.jam ? " " + String(ev.jam).slice(0, 5).replace(":", ".") : ""} — ${LABEL_TUGAS_PENGINGAT[tugas]}`
    ).join("\n\n");
    const msg =
      `🎤 *Pengingat Naskah Sambutan*\n` +
      `${butir.length} naskah untuk acara dalam 2 hari ke depan masih menunggu tindakan Anda:\n\n` +
      isi +
      `\n\nBuka Prokopim Hibot → tab *Naskah*.\n_Prokopim Kota Tarakan_`;
    if (u.noWA) {
      const ok = await sendWA(u.noWA, msg, "pengingat_naskah", u.role, { nama: u.nama, username: u.username });
      console.log(`[NASKAH] ${waktu} ${ok ? "Terkirim" : "GAGAL"} → ${u.nama} (${butir.length})`);
    }
    await sendPushUser(u.username, {
      title: `🎤 ${butir.length} naskah menunggu tindakan Anda`,
      body: butir[0].ev.namaAcara + (butir.length > 1 ? ` dan ${butir.length - 1} lainnya` : ""),
      url: "/", tag: "pengingat-naskah",
    }).catch(() => {});
  }
}

/** Push "N permohonan tamu menunggu Anda" ke pemegang setiap tahap. */
async function pushAntreanTamu(tamu) {
  const kelompok = new Map();
  for (const g of tamu || []) {
    const role = g.status === "pending_pimpinan" ? ajudanUntuk(g.tujuan_pejabat) : PERAN_TAHAP_TAMU[g.status];
    if (!role) continue;
    const k = role + "|" + g.status;
    if (!kelompok.has(k)) kelompok.set(k, { role, status: g.status, daftar: [] });
    kelompok.get(k).daftar.push(g);
  }
  for (const { role, status, daftar } of kelompok.values()) {
    const mendesak = daftar.filter(g => g.prioritas === "Tinggi").length;
    await sendPushRole(role, {
      title: `📨 ${daftar.length} permohonan tamu menunggu Anda`,
      body: (mendesak ? `${mendesak} mendesak · ` : "") + daftar.slice(0, 3).map(g => g.nama || "Pemohon").join(", ") +
            (daftar.length > 3 ? ` +${daftar.length - 3}` : ""),
      url: "/", tag: "tamu-" + status + (status === "pending_pimpinan" ? "-" + role : ""),
    });
  }
}

/**
 * REMINDER — tidak dikirim tersendiri lagi. "Agenda besok tanpa petugas"
 * kini menjadi bagian ringkasan sore (type=pending), supaya Kasubbag tidak
 * menerima dua sampai tiga WA dalam lima menit. Tetap dijawab untuk
 * pemanggilan manual atau jadwal cron lama yang belum terhapus.
 */
async function notifReminder() {
  console.log("[REMINDER] Digabung ke ringkasan sore (type=pending) — skip.");
}

/**
 * AJUDAN (16:00 WITA) — rekap agenda BESOK + minta konfirmasi kehadiran
 * Penerima: Ajudan WK & Ajudan WWK, masing-masing agenda pimpinannya saja.
 *
 * Notifikasi aplikasi (push), tanpa WA: isinya sudah diulang oleh rekap
 * pagi ajudan, dan WA-nya menghabiskan ±106 pesan/bulan kuota Fonnte.
 * Pengecualian: ajudan yang belum mengaktifkan notifikasi aplikasi di
 * perangkat mana pun tetap menerima WA, supaya agenda pagi-pagi sekali
 * (sebelum rekap pagi 07.30) tidak terlewat. Env REKAP_AJUDAN_BESOK_WA=1
 * mengirim WA ke semua ajudan seperti dulu.
 */
async function notifAjudan(jadwal, users, tamu = []) {
  const tomorrow = localDateWITA(1);
  const tmrwEvs  = jadwal.filter(e => e.tanggal === tomorrow).sort(urutJam);

  for (const a of AJUDAN) {
    const myEvs = tmrwEvs.filter(e => untukPimpinanIni(e, a.kunci));
    if (myEvs.length === 0) continue;

    const daftar = myEvs.map(e =>
      `🕐 ${fmtRentangJam(e)} — *${e.namaAcara}*\n📍 ${e.lokasi || e.penyelenggara || "-"}\n👔 ${e.pakaian || "-"}\n${labelStatus(e, a.kunci)}`
    ).join("\n\n");
    const belum = myEvs.filter(e => labelStatus(e, a.kunci).startsWith("⏳")).length;

    // Permohonan audiensi yang menunggu keputusan pimpinan ini (menumpang
    // pesan yang sudah ada, tanpa WA tambahan).
    const audiensi = (tamu || []).filter(g => g.status === "pending_pimpinan" && ajudanUntuk(g.tujuan_pejabat) === a.role).length;

    const msg =
      `📅 *Agenda ${a.label}*\n` +
      `${fmtTgl(tomorrow)} | ${myEvs.length} kegiatan\n\n` +
      daftar +
      (belum ? `\n\nMohon konfirmasi kehadiran ${a.label} (${belum} agenda) melalui aplikasi Prokopim.` : "") +
      (audiensi ? `\n\n📨 ${audiensi} permohonan audiensi menunggu keputusan ${a.label}.` : "") +
      `\n_Prokopim Kota Tarakan_`;

    await sendPushRole(a.role, {
      title: `📅 Agenda ${a.label} besok — ${myEvs.length} kegiatan`,
      body: [
        belum ? `${belum} agenda menunggu konfirmasi kehadiran` : "Semua kehadiran sudah dikonfirmasi",
        audiensi ? `${audiensi} permohonan audiensi menunggu keputusan` : "",
      ].filter(Boolean).join(" · "),
      url: "/",
      tag: `rekap-besok-${a.role}`,
    }).catch(e => console.error("[AJUDAN] Push gagal:", e?.message || e));

    const semuaWA = process.env.REKAP_AJUDAN_BESOK_WA === "1";
    for (const u of unikNomor(users.filter(u => u.role === a.role && u.noWA))) {
      if (!semuaWA && await punyaPush(u.username)) continue;
      const ok = await sendWA(u.noWA, msg, "rekap_ajudan_besok", a.role, { nama: u.nama, username: u.username });
      console.log(`[AJUDAN] ${ok ? "Terkirim" : "GAGAL"} → ${u.nama}`);
    }
  }
}

/**
 * PIMPINAN (06:30 WITA) — briefing agenda HARI INI langsung ke pimpinan
 * Penerima: Wali Kota & Wakil Wali Kota (nomor pribadi)
 * Nada ringan, informatif, tanpa perlu dibalas.
 */
async function notifPimpinan(jadwal, users, tamu = []) {
  const today    = localDateWITA(0);
  const todayEvs = jadwal
    .filter(e => e.tanggal === today)
    .sort(urutJam);

  const FOOTER =
    `\n━━━━━━━━━━━━━━\n` +
    `🤖 Pesan ini dikirim secara otomatis dan tidak perlu dibalas\n` +
    `📌 Jadwal secara realtime dapat diakses di aplikasi *#ProkopimHibot*`;
  const FOOTER_ADA = FOOTER;
  const FOOTER_KOSONG = FOOTER;

  // Format satu baris kegiatan: waktu, nama, lokasi, pakaian (+ tanda sambutan)
  const fmtItem = (e) => {
    const jam   = fmtRentangJam(e);
    const isSambutan = e.jenisKegiatan === "Sambutan" || e.jenisKegiatan === "Sambutan membuka acara";
    let s = `🕐 ${jam} · *${e.namaAcara}*\n   📍 ${e.lokasi || e.penyelenggara || "-"}\n   👔 ${e.pakaian || "-"}`;
    if (isSambutan) s += " · 🎤 Ada sambutan";
    return s;
  };

  const pimpinanList = [
    { role: "walikota",      key: "walikota",      sapaan: "Bapak Wali Kota",       label: "Wali Kota",
      statusF: "statusWK",  wakilF: "perwakilanWK" },
    { role: "wakilwalikota", key: "wakilwalikota", sapaan: "Bapak Wakil Wali Kota", label: "Wakil Wali Kota",
      statusF: "statusWWK", wakilF: "perwakilanWWK" },
  ];

  for (const p of pimpinanList) {
    const orang = unikNomor(users.filter(u => u.role === p.role && u.noWA));
    if (orang.length === 0) continue;

    const myEvs = todayEvs.filter(e =>
      p.key === "walikota"
        ? (e.untukPimpinan || []).includes("walikota")
        : (e.untukPimpinan || []).includes("wakilwalikota") || e.delegasiKeWWK
    );

    // Kelompokkan: Dihadiri Langsung / Diwakilkan / Menunggu Konfirmasi.
    // "Tidak Hadir" sengaja tidak ditampilkan pada briefing pimpinan.
    const hadir = [], wakil = [], nunggu = [];
    for (const e of myEvs) {
      const status = e[p.statusF];
      let diwakilkanKe = null;
      if (p.key === "walikota" && e.delegasiKeWWK) diwakilkanKe = "Wakil Wali Kota";
      else if (p.key === "wakilwalikota" && e.delegasiWWKJajaran) diwakilkanKe = e.perwakilanWWK || "pejabat yang ditunjuk";
      else if (status === "diwakilkan") diwakilkanKe = e[p.wakilF] || "pejabat yang ditunjuk";

      if (diwakilkanKe) wakil.push({ e, ke: diwakilkanKe });
      else if (status === "hadir") hadir.push(e);
      else if (status === "tidak_hadir") { /* tidak ditampilkan */ }
      else nunggu.push(e); // belum dikonfirmasi
    }

    // Satu baris jumlah permohonan audiensi yang menunggu keputusan — tanpa
    // rincian dan tanpa WA terpisah; rinciannya disampaikan ajudan.
    const nAudiensi = (tamu || []).filter(g => g.status === "pending_pimpinan" &&
      (g.tujuan_pejabat === "Wakil Wali Kota" ? "wakilwalikota" : "walikota") === p.key).length;
    const barisAudiensi = nAudiensi
      ? `\n\n📨 Terdapat *${nAudiensi} permohonan audiensi* menunggu keputusan Bapak. Rinciannya dapat disampaikan oleh ajudan.`
      : "";

    let msg;
    if (myEvs.length === 0) {
      msg =
        `🌅 *Selamat Pagi, ${p.sapaan}*\n\n` +
        `Tidak ada agenda resmi terjadwal hari ini.` +
        barisAudiensi +
        FOOTER_KOSONG;
    } else {
      let body = `🌅 *Selamat Pagi, ${p.sapaan}*\n\nAgenda ${p.label} hari ini — ${fmtTgl(today)}:\n`;
      if (hadir.length) {
        body += `\n✅ *Dihadiri Langsung* (${hadir.length})\n` + hadir.map(fmtItem).join("\n");
      }
      if (wakil.length) {
        body += `\n\n👥 *Diwakilkan* (${wakil.length})\n` +
          wakil.map(w => fmtItem(w.e) + `\n   ↩️ Diwakilkan kepada: *${w.ke}*`).join("\n");
      }
      if (nunggu.length) {
        body += `\n\n🕓 *Menunggu Konfirmasi* (${nunggu.length})\n` + nunggu.map(fmtItem).join("\n");
      }
      if (!hadir.length && !wakil.length && !nunggu.length) {
        body += `\nTidak ada agenda yang memerlukan perhatian Bapak hari ini.`;
      }
      msg = body + barisAudiensi + FOOTER_ADA;
    }

    for (const u of orang) {
      const ok = await sendWA(u.noWA, msg, "briefing_pimpinan", p.role, { nama: u.nama, username: u.username });
      console.log(`[PIMPINAN] ${ok ? "Terkirim" : "GAGAL"} → ${u.nama} (${p.role})`);
    }
  }
}

/**
 * PERSONIL — DINONAKTIFKAN (notifikasi penugasan dimatikan global)
 */
async function notifPersonil() {
  console.log("[PERSONIL] Notifikasi penugasan dinonaktifkan — skip.");
}

/** Permohonan tamu di tahap `status` yang masuk lebih dari 24 jam lalu. */
function tertahan(tamu, status) {
  const batas = Date.now() - 24 * 3600000;
  return (tamu || []).filter(g => g.status === status && g.created_at && new Date(g.created_at).getTime() < batas);
}

// Agenda yang semua pimpinan tujuannya sudah menyatakan tidak hadir tidak
// perlu dikejar petugasnya (dulu memicu alarm palsu "belum ada personil").
function semuaPimpinanAbsen(e) {
  const tuju = [];
  if (untukPimpinanIni(e, "walikota") && !e.delegasiKeWWK) tuju.push(e.statusWK);
  if (untukPimpinanIni(e, "wakilwalikota")) tuju.push(e.statusWWK);
  return tuju.length > 0 && tuju.every(st => st === "tidak_hadir");
}

/**
 * RINGKASAN SORE (16:00 WITA) — SATU WA per pejabat, hanya bila ada isinya.
 *
 *   Kasubbag Protokol (+PLH): agenda besok tanpa petugas, antrian verifikasi,
 *                             usulan perubahan, permintaan pembatalan.
 *   Kasubbag Komdokpim (+PLH): agenda besok tanpa petugas saja — mereka tidak
 *                             memutus antrian verifikasi.
 *   Kabag (+PLH):             persetujuan akhir, usulan perubahan, pembatalan.
 *   Admin RK:                 permohonan tamu yang belum diverifikasi > 1 hari.
 *   Permohonan tamu yang tertahan > 1 hari ikut di bagian pemegang tahapnya.
 *
 * Seseorang yang memegang dua jabatan (mis. Kasubbag yang sedang PLH Kabag)
 * tetap menerima satu pesan berisi kedua bagian. Dikirim juga pada akhir
 * pekan, karena banyak agenda pimpinan jatuh pada Sabtu/Minggu.
 */
async function notifPendingApproval(users, jadwal, tamu = []) {
  const [pendings, usulans] = await Promise.all([loadJadwalPending(), loadUsulanEdit()]);
  const besok = localDateWITA(1);

  const fmtItem = (e) =>
    `• ${fmtTgl(e.tanggal)} ${fmtRentangJam(e)} — *${e.namaAcara}*\n   📍 ${e.lokasi || e.penyelenggara || "-"}`;
  const fmtKunci = (kunci) => kunci.startsWith("tamu") ? fmtTamu : fmtItem;

  const daftar = {
    tanpaPetugas: (jadwal || []).filter(e => e.tanggal === besok && !(e.personil || []).length && !semuaPimpinanAbsen(e)).sort(urutJam),
    verifikasi:   pendings.filter(e => e.alur === "menunggu_kasubbag").sort(urutJam),
    akhir:        pendings.filter(e => e.alur === "menunggu_kabag").sort(urutJam),
    usulKasubbag: usulans.filter(e => e.alurEdit === "menunggu_kasubbag").sort(urutJam),
    usulKabag:    usulans.filter(e => e.alurEdit === "menunggu_kabag").sort(urutJam),
    batalKasubbag: (jadwal || []).filter(e => e.alurHapus === "menunggu_kasubbag").sort(urutJam),
    batalKabag:    (jadwal || []).filter(e => e.alurHapus === "menunggu_kabag").sort(urutJam),
    // Permohonan tamu yang sudah lebih dari sehari sejak masuk dan masih
    // tertahan di tahap penerima.
    tamuRK:       tertahan(tamu, "pending_rk"),
    tamuKasubbag: tertahan(tamu, "pending_kasubbag"),
    tamuKabag:    tertahan(tamu, "pending_kabag"),
  };

  // Urutan bagian = urutan kepentingan; yang paling mendesak paling atas.
  const BAGIAN = {
    kasubbag_protokol: [
      ["tanpaPetugas", `⚠️ *Agenda besok (${fmtTgl(besok)}) belum ada petugas*`],
      ["verifikasi",   "⏰ *Menunggu verifikasi Anda*"],
      ["batalKasubbag","🗑️ *Permintaan pembatalan*"],
      ["usulKasubbag", "✏️ *Usulan perubahan jadwal*"],
      ["tamuKasubbag", "📨 *Permohonan tamu tertahan lebih dari 1 hari*"],
    ],
    kasubbag_komdokpim: [
      ["tanpaPetugas", `⚠️ *Agenda besok (${fmtTgl(besok)}) belum ada petugas*`],
    ],
    kabag: [
      ["akhir",        "⏰ *Menunggu persetujuan akhir Anda*"],
      ["batalKabag",   "🗑️ *Permintaan pembatalan*"],
      ["usulKabag",    "✏️ *Usulan perubahan jadwal*"],
      ["tamuKabag",    "📨 *Permohonan tamu tertahan lebih dari 1 hari*"],
    ],
    admin_rk: [
      ["tamuRK",       "📨 *Permohonan tamu menunggu verifikasi lebih dari 1 hari*"],
    ],
  };

  // Mode Bagian Umum: bagian Kasubbag Komdokpim sudah termuat di bagian
  // Kasubbag Protokol (gabungan); akun Komdokpim lama tidak lagi menerima.
  const gabung = await struktur.modeBaru();
  if (gabung) delete BAGIAN.kasubbag_komdokpim;

  // Kumpulkan bagian per nomor (satu orang bisa memegang beberapa jabatan).
  const perNomor = new Map();
  for (const [role, bagian] of Object.entries(BAGIAN)) {
    for (const u of penerimaJabatan(users, role)) {
      const k = normalNomor(u.noWA);
      if (k.length < 10) continue;
      const isi = perNomor.get(k) || { u, peran: [], bagian: [] };
      if (!isi.peran.includes(role)) isi.peran.push(role);
      for (const [kunci, judul] of bagian) {
        if (daftar[kunci].length && !isi.bagian.some(b => b.kunci === kunci)) isi.bagian.push({ kunci, judul });
      }
      perNomor.set(k, isi);
    }
  }

  for (const { u, peran, bagian } of perNomor.values()) {
    if (!bagian.length) continue;
    const isiPesan = bagian.map(b =>
      `${b.judul} (${daftar[b.kunci].length})\n` + daftar[b.kunci].map(fmtKunci(b.kunci)).join("\n")
    ).join("\n\n");
    const msg =
      `🗓️ *Ringkasan Sore Prokopim*\n` +
      `${fmtTgl(localDateWITA(0))}\n\n` +
      isiPesan +
      `\n\nMohon ditindaklanjuti melalui aplikasi Prokopim.\n_Prokopim Kota Tarakan_`;
    const ok = await sendWA(u.noWA, msg, "ringkasan_sore", peran.join("+"), { nama: u.nama, username: u.username });
    console.log(`[RINGKASAN] ${ok ? "Terkirim" : "GAGAL"} → ${u.nama} (${peran.join("+")}: ${bagian.map(b => b.kunci).join(",")})`);
  }

  // Push tetap per jabatan (gratis; ikut sampai ke PLH lewat sendPushRole).
  const hitung = (kunci) => daftar[kunci].length;
  const pushKasubbag = [
    hitung("tanpaPetugas") && `${hitung("tanpaPetugas")} agenda besok tanpa petugas`,
    hitung("verifikasi") && `${hitung("verifikasi")} menunggu verifikasi`,
    hitung("batalKasubbag") && `${hitung("batalKasubbag")} permintaan batal`,
    hitung("usulKasubbag") && `${hitung("usulKasubbag")} usulan perubahan`,
    hitung("tamuKasubbag") && `${hitung("tamuKasubbag")} permohonan tamu tertahan`,
  ].filter(Boolean).join(" · ");
  if (pushKasubbag) await sendPushRole("kasubbag_protokol", { title: "🗓️ Ringkasan Sore", body: pushKasubbag, url: "/", tag: "ringkasan-sore" });
  if (hitung("tanpaPetugas") && !gabung) await sendPushRole("kasubbag_komdokpim", { title: "⚠️ Agenda Besok Tanpa Petugas", body: `${hitung("tanpaPetugas")} agenda besok belum ada petugas`, url: "/", tag: "ringkasan-sore" });
  const pushKabag = [
    hitung("akhir") && `${hitung("akhir")} menunggu persetujuan akhir`,
    hitung("batalKabag") && `${hitung("batalKabag")} permintaan batal`,
    hitung("usulKabag") && `${hitung("usulKabag")} usulan perubahan`,
    hitung("tamuKabag") && `${hitung("tamuKabag")} permohonan tamu tertahan`,
  ].filter(Boolean).join(" · ");
  if (pushKabag) await sendPushRole("kabag", { title: "🗓️ Ringkasan Sore", body: pushKabag, url: "/", tag: "ringkasan-sore" });

  // Admin RK — jadwal yang dikembalikan & belum diperbaiki (push saja).
  const pendRevisi = pendings.filter(e => e.alur === "ditolak");
  if (pendRevisi.length > 0) {
    await sendPushRole("admin_rk", {
      title: "↩ Jadwal Menunggu Perbaikan",
      body: `${pendRevisi.length} jadwal dikembalikan & belum diperbaiki`,
      url: "/", tag: "pending-revisi",
    });
  }
}

// ── MAIN HANDLER ─────────────────────────────────────────────
export default async function handler(req, res) {
  // Gerbang: bila CRON_SECRET diisi, Vercel Cron otomatis mengirimkannya
  // sebagai "Authorization: Bearer <CRON_SECRET>", jadi hanya itu yang
  // diterima. Header x-vercel-cron dapat dipalsukan siapa saja, sehingga
  // hanya dipercaya bila CRON_SECRET belum diisi (perilaku lama).
  const authHeader = req.headers["authorization"] || "";
  const secret     = authHeader.replace("Bearer ", "").trim();
  const sah = CRON_SEC ? secret === CRON_SEC : req.headers["x-vercel-cron"] === "1";
  if (!sah) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  // Hanya proyek resmi yang boleh menjalankan jadwal (lihat _proyek.mjs);
  // diperiksa SEBELUM kunci harian supaya proyek lain tidak memakan jatahnya.
  if (!proyekResmi(process.env, req.headers.host)) {
    console.log("[CRON] Dilewati: bukan proyek resmi (" + (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || req.headers.host || "-") + ")");
    return res.status(200).json({ ok: true, skipped: true, reason: "Bukan proyek resmi; jadwal hanya berjalan di prokopim.tarakankota.go.id" });
  }

  const type = req.query.type || "pagi";

  // Antrean WA disposisi yang masa tenangnya lewat ketika tidak ada yang
  // membuka aplikasi (mis. semalam) ikut disapu di setiap cron, termasuk
  // slot grup pagi, supaya penunjukan sampai sebelum acara pagi.
  try { await disposisi.susulkan(); await disposisi.sapuAntrean(); }
  catch (e) { console.warn("[DISPOSISI] sapu:", e?.message || e); }

  // Rekap WA ke grup (setelan & jam di Monitor WA). Satu cron per pilihan
  // jam; hanya slot yang cocok dengan setelan yang mengirim, paling banyak
  // sekali sehari. Ditangani lebih dulu supaya slot yang tidak dipakai tidak
  // ikut menjalankan pencocokan kalender dan sinkron Instagram di bawah.
  if (type === "grup") {
    try {
      if (!(await grupPagi.slotCocok(req.query.jam))) {
        return res.status(200).json({ ok: true, skipped: true, reason: "Bukan jam kirim yang dipilih / tidak aktif" });
      }
      if (await isDuplicate("grup")) {
        return res.status(200).json({ ok: true, skipped: true, reason: "Rekap grup sudah terkirim hari ini" });
      }
      const hasil = await grupPagi.kirimAgendaPagiKeGrup();
      console.log("[GRUP] Rekap WA ke grup:", JSON.stringify(hasil));
      return res.status(200).json({ ok: true, type, ...hasil });
    } catch (e) {
      console.error("[GRUP] gagal:", e?.message || e);
      return res.status(500).json({ error: e?.message || "Internal error" });
    }
  }
  // ?force=1 melewati deduplikasi harian — khusus untuk uji manual, dan hanya
  // dengan CRON_SECRET (tanpanya siapa pun dapat memicu kirim ulang massal).
  const force = !!CRON_SEC && secret === CRON_SEC && (req.query.force === "1" || req.query.force === "true");

  console.log(`[CRON] Mulai: type=${type}, force=${force}, time=${new Date().toISOString()}`);

  // Pencocokan Google Calendar bersama — lima kali sehari mengikuti jadwal
  // cron ini. Sengaja SEBELUM pemeriksaan duplikat notifikasi (kalender tetap
  // perlu dicocokkan meski notifikasinya sudah terkirim) dan terbungkus
  // sendiri, supaya kegagalannya tidak pernah menggagalkan notifikasi.
  if (kalenderAktif()) {
    try { console.log("[CRON] Kalender:", JSON.stringify(await rekonsiliasi())); }
    catch (e) { console.error("[CRON] Kalender gagal:", e?.message || e); }
  }

  // Instagram resmi (IKU 3): perpanjang token sebelum habis (60 hari) dan
  // ambil postingan baru. Sama seperti kalender — terbungkus sendiri dan
  // sebelum pemeriksaan duplikat, supaya tidak pernah menggagalkan notifikasi.
  if (instagramDisiapkan()) {
    try {
      console.log("[CRON] Instagram token:", JSON.stringify(await perpanjangToken()));
      console.log("[CRON] Instagram sinkron:", JSON.stringify(await sinkronPostingan({ sejak: BERITA_TERBIT_SEJAK, paksa: true })));
    } catch (e) { console.error("[CRON] Instagram gagal:", e?.message || e); }
  }

  // ── DEDUPLICATION CHECK ──────────────────────────────────────
  if (!force) {
    const duplikat = await isDuplicate(type);
    if (duplikat) {
      return res.status(200).json({
        ok: true,
        skipped: true,
        reason: `Notifikasi '${type}' sudah terkirim hari ini (pakai &force=1 untuk uji)`,
      });
    }
  }

  // Survei kepuasan peminjam ruang rapat: tidak memerlukan data jadwal.
  if (type === "survei_ruangan") {
    try {
      const hasil = await kirimSurveiRuangan(hariIniWita());
      console.log("[CRON] Survei ruangan:", JSON.stringify(hasil));
      return res.status(200).json({ ok: true, type, ...hasil });
    } catch (err) {
      console.error("[CRON] Survei ruangan gagal:", err?.message || err);
      return res.status(500).json({ error: err?.message || "Internal error" });
    }
  }

  try {
    const [jadwal, users, tamu] = await Promise.all([loadJadwal(), loadUsers(), loadTamuAntre()]);
    console.log(`[CRON] Data: ${jadwal.length} jadwal, ${users.length} users, ${tamu.length} permohonan tamu berjalan`);

    // Pengingat naskah: terbungkus sendiri agar tidak menggagalkan notifikasi utama.
    if (type === "pagi" || type === "pending") {
      try { await pengingatNaskah(jadwal, users, type); }
      catch (e) { console.error("[NASKAH] Pengingat gagal:", e?.message || e); }
    }
    if      (type === "pagi")     await notifPagi(jadwal, users, tamu);
    else if (type === "pimpinan") await notifPimpinan(jadwal, users, tamu);
    else if (type === "reminder") await notifReminder(jadwal, users);
    else if (type === "ajudan")   await notifAjudan(jadwal, users, tamu);
    else if (type === "personil") await notifPersonil(jadwal, users);
    else if (type === "pending")  await notifPendingApproval(users, jadwal, tamu);
    else {
      return res.status(400).json({ error: `Tipe tidak dikenal: ${type}` });
    }

    console.log(`[CRON] Selesai: type=${type}`);
    return res.status(200).json({ ok: true, type });

  } catch (err) {
    console.error(`[CRON] Error:`, err?.message || err);
    return res.status(500).json({ error: err?.message || "Internal error" });
  }
}