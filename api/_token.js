// api/_token.js — token sesi bertanda tangan peladen.
//
// Isinya nama akun, session_version saat terbit, dan masa berlaku; keasliannya
// dijamin HMAC. Tidak butuh tabel, sehingga satu akun dapat dipakai di HP dan
// laptop sekaligus. Sesi berakhir bila session_version akun dinaikkan (ganti
// sandi, reset, paksa keluar) atau akun dinonaktifkan; keduanya diperiksa ke
// basis data pada setiap permintaan (lihat _sesi.js).
//
// Kunci penanda tangan diturunkan dari kunci layanan. Bila kunci itu tidak
// terpasang, token jenis ini tidak diterbitkan maupun diterima.
//
// CommonJS dan berawalan garis bawah: lihat kepala _sesi.js.

const c = require("crypto");
const AWALAN = "p1.";

/** Kunci yang boleh dilihat umum tidak boleh dipakai menandatangani sesi. */
function publik(k) {
  if (k === process.env.VITE_SUPABASE_ANON_KEY || k.startsWith("sb_publishable_")) return true;
  if (!k.startsWith("eyJ")) return false;
  try { return JSON.parse(Buffer.from(k.split(".")[1], "base64url")).role !== "service_role"; }
  catch (_) { return true; }
}
function kunci() {
  const k = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || "";
  if (!k || publik(k)) return null;
  return c.createHash("sha256").update("prokopim-sesi:" + k).digest();
}
const tandai = (isi, k) => c.createHmac("sha256", k).update(isi).digest("base64url");

const tokenSiap = () => !!kunci();
const bertanda = (t) => String(t || "").startsWith(AWALAN);

function terbitkanToken({ username, versi, ttl_ms }) {
  const k = kunci();
  if (!k) return null;
  const isi = Buffer.from(JSON.stringify({ u: username, v: Number(versi) || 0, t: Date.now(), e: Date.now() + ttl_ms })).toString("base64url");
  return AWALAN + isi + "." + tandai(isi, k);
}

/** { username, versi, terbit, habis } atau null bila tidak asli / kedaluwarsa. */
function bacaToken(token) {
  const k = kunci();
  if (!k || !bertanda(token)) return null;
  const [isi, ttd, lebih] = String(token).slice(AWALAN.length).split(".");
  if (!isi || !ttd || lebih !== undefined) return null;
  const a = Buffer.from(ttd), b = Buffer.from(tandai(isi, k));
  if (a.length !== b.length || !c.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(isi, "base64url").toString("utf8"));
    if (!d.u || !(d.e > Date.now())) return null;
    return { username: String(d.u), versi: Number(d.v) || 0, terbit: Number(d.t) || 0, habis: d.e };
  } catch { return null; }
}

module.exports = { terbitkanToken, bacaToken, bertanda, tokenSiap };
