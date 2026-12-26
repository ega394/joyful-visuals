/**
 * roomAuth.js — token sesi untuk semua permintaan ke peladen.
 *
 * Token diterbitkan peladen saat masuk (sandi, sidik jari/Face ID, Google) dan
 * disimpan per akun, supaya konsol superadmin dan aplikasi yang dibuka di
 * peramban yang sama tidak saling menimpa.
 */

const KEY = "rb_admin_token";
const kunci = (username) => KEY + ":" + username;

function read(username) {
  try {
    const baru = JSON.parse(localStorage.getItem(kunci(username)) || "null");
    if (baru) return baru;
    const lama = JSON.parse(localStorage.getItem(KEY) || "null"); // simpanan versi lama
    return lama && lama.username === username ? lama : null;
  } catch { return null; }
}

/** Hapus token milik `username` (bawaan: pengguna aktif) dari perangkat ini. */
export function clearAdminToken(username = _penggunaSesi?.username) {
  if (!username) return;
  try {
    const lama = JSON.parse(localStorage.getItem(KEY) || "null");
    if (lama && lama.username === username) localStorage.removeItem(KEY);
    localStorage.removeItem(kunci(username));
  } catch { /* ignore */ }
}

/** Simpan token sesi yang diterbitkan peladen. */
export function simpanTokenSesi(username, token, ttl_ms) {
  if (!username || !token) return;
  try {
    clearAdminToken(username);
    localStorage.setItem(kunci(username), JSON.stringify({
      username, token, exp: Date.now() + (ttl_ms || 12 * 3600 * 1000),
    }));
  } catch { /* ignore */ }
}

/**
 * Token yang masih berlaku untuk `user`. Tanpa token, perangkat harus masuk
 * ulang; kecuali `user.password` masih ada (simpanan versi lama), yang ditukar
 * sekali lewat op=auth.
 * @throws Error berstatus 401 bila harus masuk ulang.
 */
export async function getAdminToken(user) {
  const habis = () => Object.assign(new Error("Sesi tidak valid. Silakan login ulang."), { status: 401 });
  if (!user?.username) throw habis();
  const cached = read(user.username);
  if (cached && cached.exp && Date.now() < cached.exp - 60_000) return cached.token;
  if (!user.password) throw habis();

  // Satu permintaan token untuk semua pemanggil yang datang bersamaan.
  if (_minta && _minta.username === user.username) return _minta.janji;
  const janji = (async () => {
    const r = await fetch("/api/room-booking?op=auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: user.username, pass: user.password }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.token) {
      const e = new Error(d.error || "Gagal memverifikasi akses pengelola.");
      e.status = r.status;
      throw e;
    }
    simpanTokenSesi(user.username, d.token, d.ttl_ms);
    return d.token;
  })();
  _minta = { username: user.username, janji };
  try { return await janji; }
  finally { if (_minta && _minta.janji === janji) _minta = null; }
}

let _minta = null;

/** Hapus token tersimpan hanya bila masih sama dengan `token` (yang ditolak peladen). */
function buangTokenBila(username, token) {
  const c = read(username);
  if (c && c.token === token) clearAdminToken(username);
}

/** fetch dengan header Authorization Bearer token admin. */
export async function adminFetch(user, url, opts = {}) {
  const token = await getAdminToken(user);
  const headers = { ...(opts.headers || {}), "Authorization": `Bearer ${token}` };
  return fetch(url, { ...opts, headers });
}

/**
 * fetch yang melampirkan token bila bisa didapat, dan tetap jalan bila tidak.
 *
 * Dipakai endpoint yang boleh diakses publik tetapi memberi data lebih lengkap
 * kepada pemegang akun — mis. kalender `?month=` yang hanya menyertakan kontak
 * PIC untuk pengguna yang sudah login. Kegagalan token tidak boleh membuat
 * kalender gagal tampil, jadi errornya sengaja ditelan.
 */
export async function userFetch(user, url, opts = {}) {
  let token = null;
  try { token = await getAdminToken(user); } catch { /* lanjut tanpa token */ }
  const headers = { ...(opts.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return fetch(url, { ...opts, headers });
}

// ── Sesi pengguna yang sedang login (untuk endpoint yang wajib sesi) ─────
//
// Endpoint seperti /api/whatsapp, /api/guest, /api/drive, dan /api/ai-newsroom
// menolak permintaan tanpa token sesi. Pemanggilnya tersebar (termasuk fungsi
// tingkat modul seperti sendWA yang tidak memegang `user`), jadi pengguna aktif
// dicatat sekali di sini oleh aplikasi saat login/keluar.
let _penggunaSesi = null;

/** Pengguna yang sedang login (untuk komponen yang perlu tahu perannya tanpa dioper-oper). */
export function getPenggunaSesi() {
  return _penggunaSesi;
}

/** Dipanggil aplikasi setiap kali pengguna yang login berubah (null saat keluar). */
export function setPenggunaSesi(user) {
  _penggunaSesi = user && user.username ? user : null;
}

/**
 * fetch dengan token sesi pengguna aktif.
 *
 * Bila peladen menolak tokennya (kedaluwarsa atau dicabut), dicoba sekali lagi
 * dengan token yang mungkin baru disimpan permintaan lain; bila tidak ada,
 * aplikasi diminta mengeluarkan pengguna. Tanpa pengguna aktif (halaman publik),
 * permintaan dikirim apa adanya.
 */
export async function sesiFetch(url, opts = {}) {
  const user = _penggunaSesi;
  if (!user) return fetch(url, opts);
  const kirim = async () => {
    let token = null;
    try { token = await getAdminToken(user); }
    catch (e) {
      // Kredensial ditolak (mis. sandi diganti dari perangkat lain): beri tahu
      // aplikasi supaya meminta login ulang, bukan gagal diam-diam.
      if (e && e.status === 401) beritahuSesiHabis("kredensial");
    }
    const headers = { ...(opts.headers || {}) };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return { r: await fetch(url, { ...opts, headers }), token };
  };
  const { r, token } = await kirim();
  if (r.status !== 401 || !token) return r;
  // Hanya buang token yang memang ditolak; permintaan paralel lain mungkin
  // sudah menyimpan token baru.
  buangTokenBila(user.username, token);
  const ulang = await kirim();
  if (ulang.r.status === 401) beritahuSesiHabis("ditolak");
  return ulang.r;
}

/** Peristiwa "prokopim:sesi-habis" — didengar aplikasi untuk meminta login ulang. */
function beritahuSesiHabis(sebab) {
  try { window.dispatchEvent(new CustomEvent("prokopim:sesi-habis", { detail: { sebab } })); } catch { /* bukan peramban */ }
}
