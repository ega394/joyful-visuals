// api/_basis.js — akses basis data yang tidak menggantung.
//
// Paket Supabase yang dipakai kecil. Bila basis data macet, permintaan tanpa
// batas waktu menunggu sampai batas fungsi (300 detik) dan menumpuk, sehingga
// pemulihannya justru makin lama. Semua panggilan lewat sini dibatasi, dan
// gangguan ditandai `gangguan` supaya dijawab 503 — bukan 401 (yang membuat
// aplikasi mengira sesinya habis) atau 500 tanpa penjelasan.
//
// CommonJS dan berawalan garis bawah: lihat kepala _sesi.js.

const BATAS_MS = 10000;
const PESAN_GANGGUAN = "Basis data sedang terganggu. Silakan coba lagi beberapa menit lagi.";

const galatGangguan = (sebab) => Object.assign(new Error(PESAN_GANGGUAN), { gangguan: true, status: 503, sebab: String(sebab || "") });
const kodeGangguan = (s) => s === 502 || s === 503 || s === 504 || (s >= 520 && s <= 524);

/** true bila galat berasal dari basis data yang tidak merespons. */
const adalahGangguan = (e) => !!e && (e.gangguan === true || e.name === "TimeoutError" || e.name === "AbortError");

const penghenti = (ms) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);

/** fetch ke Supabase dengan batas waktu; tidak merespons → galat bertanda `gangguan`. */
async function fetchDB(url, opsi = {}, batas = BATAS_MS) {
  let r;
  try { r = await fetch(url, { signal: penghenti(batas), ...opsi }); }
  catch (e) { throw galatGangguan(e && e.message); }
  if (kodeGangguan(r.status)) throw galatGangguan("HTTP " + r.status);
  return r;
}

// Tabel `sesi` (migrasi 2026-09-11) boleh belum ada. Tanpa ingatan ini setiap
// permintaan bersesi mencoba tabel itu lebih dulu dan gagal, ratusan kali
// sehari. Diingat 10 menit per proses; pemanggil tetap mencoba tabel itu lagi
// bila token tidak ditemukan di kolom lama, jadi migrasi boleh dijalankan kapan saja.
let tiadaSampai = 0;
const tabelSesiTiada = () => Date.now() < tiadaSampai;
const tandaiSesiTiada = (tiada) => { tiadaSampai = tiada ? Date.now() + 10 * 60000 : 0; };

module.exports = { fetchDB, adalahGangguan, galatGangguan, PESAN_GANGGUAN, tabelSesiTiada, tandaiSesiTiada };
