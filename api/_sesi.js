// api/_sesi.js — pemeriksaan sesi bersama untuk endpoint berkas .js (CommonJS)
//
// Berawalan garis bawah sehingga Vercel tidak menghitungnya sebagai fungsi
// (jatah Hobby 12/12 penuh). Ditulis CommonJS dan dimuat dengan require(),
// seperti api/_middleware.js — JANGAN diubah menjadi ESM/.mjs: api/*.js
// ditranspilasi menjadi CommonJS, dan require() terhadap modul ESM membuat
// fungsinya mati saat dimuat (lihat scripts/cek-api.mjs).
//
// Token sesi diterbitkan api/room-booking.mjs?op=auth dan disimpan di tabel
// `sesi`. Pemeriksaan di sini sengaja meniru verifySession() di
// api/room-booking.mjs (kunci, tabel, cadangan kolom lama) supaya sebuah token
// yang sah di sana juga sah di sini, dan sebaliknya. Token bertanda tangan
// (_token.js) diperiksa keduanya lewat penggunaToken() di bawah.

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

const { fetchDB, adalahGangguan, PESAN_GANGGUAN, tabelSesiTiada, tandaiSesiTiada } = require("./_basis.js");
const { bacaToken, bertanda } = require("./_token.js");

async function sbGet(path) {
  const r = await fetchDB(SUPA_URL + "/rest/v1/" + path, {
    headers: { apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY },
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// Tabel `sesi` belum dibuat (migrasi 2026-09-11 belum dijalankan).
function tabelBelumAda(e) {
  const m = String((e && e.message) || "");
  return /PGRST205|Could not find the table/i.test(m);
}

function ambilToken(req) {
  const auth = req.headers["authorization"] || "";
  return (auth.startsWith("Bearer ") ? auth.slice(7) : "") || req.headers["x-admin-token"] || "";
}

const KOLOM_PENGGUNA = "username,nama,role,disabled,plh_untuk,plh_mulai,plh_selesai";

/**
 * Pemilik token bertanda tangan: null bila tidak sah, dicabut, atau akunnya
 * nonaktif; undefined bila tokennya bukan jenis ini.
 */
async function penggunaToken(token, kolom) {
  if (!bertanda(token)) return undefined;
  const t = bacaToken(token);
  if (!t) return null;
  const u = (await sbGet("users?username=eq." + encodeURIComponent(t.username) + "&select=" + kolom + ",session_version"))[0];
  if (!u || u.disabled || (Number(u.session_version) || 0) !== t.versi) return null;
  const { session_version, ...bersih } = u;
  return bersih;
}

/** Pengguna aktif pemilik token, atau null. Basis data tidak merespons → melempar galat. */
async function verifikasiSesi(req) {
  const token = ambilToken(req);
  if (!token || !SUPA_URL || !SUPA_KEY) return null;

  const lewatToken = await penggunaToken(token, KOLOM_PENGGUNA);
  if (lewatToken !== undefined) return lewatToken;

  // Kolom lama users.session_token: pemilik token dan datanya sekali baca.
  const lewatKolomLama = async () => {
    const lama = (await sbGet("users?session_token=eq." + encodeURIComponent(token) + "&select=" + KOLOM_PENGGUNA + ",session_expires"))[0];
    if (!lama) return undefined;
    const { session_expires, ...u } = lama;
    return !session_expires || new Date(session_expires) < new Date() || u.disabled ? null : u;
  };
  if (tabelSesiTiada()) {
    const u = await lewatKolomLama();
    if (u !== undefined) return u;   // tidak ditemukan → mungkin migrasinya baru dijalankan
  }

  let username;
  try {
    const sesi = (await sbGet("sesi?token=eq." + encodeURIComponent(token) + "&select=username,kedaluwarsa"))[0];
    tandaiSesiTiada(false);
    if (!sesi || !sesi.kedaluwarsa || new Date(sesi.kedaluwarsa) < new Date()) return null;
    username = sesi.username;
  } catch (e) {
    if (adalahGangguan(e)) throw e;
    if (!tabelBelumAda(e)) {
      console.error("[sesi] tabel `sesi` tidak terbaca. Periksa SUPABASE_SERVICE_KEY.", e.message);
      return null;
    }
    tandaiSesiTiada(true);
    return (await lewatKolomLama()) || null;
  }

  const u = (await sbGet("users?username=eq." + encodeURIComponent(username) + "&select=" + KOLOM_PENGGUNA))[0];
  if (!u || u.disabled) return null;
  return u;
}

// Tanggal hari ini menurut WITA (UTC+8), "YYYY-MM-DD".
function hariIniWita() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Peran asli ditambah peran yang sedang diampu sebagai PLH (bila masih berlaku). */
function peranDipegang(u) {
  const hasil = [u.role];
  const t = hariIniWita();
  if (u.plh_untuk && u.plh_mulai && u.plh_selesai && u.plh_mulai <= t && t <= u.plh_selesai) hasil.push(u.plh_untuk);
  return hasil;
}

/**
 * Wajib sesi sah. Mengembalikan pengguna, atau null setelah mengirim 401/403
 * (503 bila basis data tidak merespons).
 * opts.peran: daftar peran yang diizinkan (peran asli maupun PLH yang berlaku).
 */
async function wajibSesi(req, res, opts) {
  const peran = opts && opts.peran;
  let u = null;
  try { u = await verifikasiSesi(req); } catch (e) {
    console.error("[sesi]", e.message, e.sebab || "");
    // Bukan salah sesinya: 401 akan membuat aplikasi membuang token yang sah.
    if (adalahGangguan(e)) { res.status(503).json({ error: PESAN_GANGGUAN }); return null; }
  }
  if (!u) {
    res.status(401).json({ error: "Sesi tidak valid — silakan login ulang." });
    return null;
  }
  if (peran && !peranDipegang(u).some((p) => peran.includes(p))) {
    res.status(403).json({ error: "Peran Anda tidak berwenang untuk tindakan ini." });
    return null;
  }
  return u;
}

// "08xx" / "+62 8xx" / "628xx" → "628xx".
function normalNomor(n) {
  return String(n || "").trim().replace(/^\+/, "").replace(/^0/, "62").replace(/\D/g, "");
}

/**
 * Nomor WA milik akun aktif yang terdaftar di tabel users. Notifikasi aplikasi
 * hanya dikirim ke pegawai sendiri; tanpa pemeriksaan ini akun mana pun yang
 * login dapat memakai nomor resmi Prokopim untuk mengirim pesan ke nomor luar.
 */
async function nomorTerdaftar(nomor) {
  return !!(await penggunaNomor(nomor));
}

/** Akun aktif pemilik nomor WA itu (dipakai juga untuk mencatat peran penerima), atau null. */
async function penggunaNomor(nomor) {
  const target = normalNomor(nomor);
  if (target.length < 10 || !SUPA_URL || !SUPA_KEY) return null;
  const rows = await sbGet("users?select=*");
  return rows.find((u) => !u.disabled && [u.noWA, u.no_wa].some((n) => n && normalNomor(n) === target)) || null;
}

module.exports = { penggunaToken, verifikasiSesi, wajibSesi, peranDipegang, ambilToken, nomorTerdaftar, penggunaNomor, normalNomor };
