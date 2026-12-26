// api/_sandi.js — penyimpanan dan pemeriksaan sandi di peladen.
//
// Dua bentuk tersimpan:
//   $scrypt$N$r$p$garam$hasil   bentuk baru
//   $sha256$hex                 bentuk lama; tetap diterima saat masuk
//
// Bentuk baru baru ditulis sesudah pemilik menjalankan migrasi
// 2026-12-26_akses_peladen_2.sql (penandanya di pengaturan_aplikasi). Sebelum itu
// versi aplikasi yang lama masih harus dapat memakai akun yang sama.
//
// CommonJS dan berawalan garis bawah: lihat kepala _sesi.js.

const c = require("crypto");
const { fetchDB } = require("./_basis.js");

const KUNCI_PENANDA = "akses_peladen";
const N = 16384, R = 8, P = 1, PANJANG = 32;

const turunkan = (sandi, garam, n, r, p, panjang) => new Promise((ok, gagal) =>
  c.scrypt(String(sandi), garam, panjang, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? gagal(e) : ok(k))));
const sama = (a, b) => a.length === b.length && c.timingSafeEqual(a, b);

const hashLama = (sandi) => "$sha256$" + c.createHash("sha256").update(String(sandi)).digest("hex");
async function hashBaru(sandi) {
  const garam = c.randomBytes(16);
  return ["", "scrypt", N, R, P, garam.toString("base64url"), (await turunkan(sandi, garam, N, R, P, PANJANG)).toString("base64url")].join("$");
}
const bentukBaru = (tersimpan) => String(tersimpan || "").startsWith("$scrypt$");

/** true bila `sandi` cocok dengan yang tersimpan. Tanpa akun pun tetap menghitung, supaya lamanya sama. */
async function cocokSandi(sandi, tersimpan) {
  const s = String(tersimpan || "");
  if (bentukBaru(s)) {
    const [, , n, r, p, garam, hasil] = s.split("$");
    const benar = Buffer.from(hasil || "", "base64url");
    if (!benar.length) return false;
    return sama(await turunkan(sandi, Buffer.from(garam || "", "base64url"), +n, +r, +p, benar.length), benar);
  }
  await turunkan(sandi, "samakan-waktu", N, R, P, PANJANG);
  if (!s) return false;
  const dibandingkan = s.startsWith("$sha256$") ? hashLama(sandi) : String(sandi);
  const sidik = (x) => c.createHash("sha256").update(x).digest();
  return sama(sidik(dibandingkan), sidik(s));
}

let ingat = { nilai: false, sampai: 0 };
/** Migrasi akses peladen sudah dijalankan? Diingat 5 menit per proses. */
async function aksesPeladen(url, kunci) {
  if (Date.now() < ingat.sampai) return ingat.nilai;
  try {
    const r = await fetchDB(url + "/rest/v1/pengaturan_aplikasi?kunci=eq." + KUNCI_PENANDA + "&select=kunci",
      { headers: { apikey: kunci, Authorization: "Bearer " + kunci } });
    if (r.ok) { const d = await r.json(); ingat = { nilai: Array.isArray(d) && d.length > 0, sampai: Date.now() + 5 * 60000 }; }
  } catch { /* gangguan: pakai yang terakhir diketahui */ }
  return ingat.nilai;
}
const buatHash = async (sandi, url, kunci) => ((await aksesPeladen(url, kunci)) ? hashBaru(sandi) : hashLama(sandi));

const SANDI_MIN = 6;
module.exports = { hashLama, hashBaru, buatHash, cocokSandi, bentukBaru, aksesPeladen, KUNCI_PENANDA, SANDI_MIN };
