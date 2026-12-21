// api/_struktur.js — mode struktur organisasi untuk fungsi peladen.
//
// Berawalan garis bawah sehingga tidak dihitung sebagai fungsi Vercel. Ditulis
// CommonJS seperti api/_sesi.js agar aman dimuat api/*.js maupun api/*.mjs
// (lihat scripts/cek-api.mjs). Aturan lengkapnya di src/lib/struktur.js.
//
// Di mode Bagian Umum, jabatan Kasubbag Komdokpim dipegang Kasubbag gabungan
// yang memakai kode peran `kasubbag_protokol`. Pemberitahuan untuk Kasubbag
// Komdokpim karenanya dialihkan ke peran itu.

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

const MODE_BARU = "bagian_umum";
const { fetchDB } = require("./_basis.js");
let simpanan = { pada: 0, mode: "prokopim" };

/**
 * "prokopim" | "bagian_umum". Disimpan 60 detik. Bila pembacaan gagal, mode
 * terakhir yang diketahui tetap dipakai dan dicoba lagi 10 detik kemudian
 * (bukan langsung dianggap mode lama). Hanya kolom mode yang diambil.
 */
async function modeStruktur() {
  if (Date.now() - simpanan.pada < 60000) return simpanan.mode;
  try {
    const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq.struktur_organisasi&select=mode:nilai->>mode", {
      headers: { apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY },
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const baris = await r.json();
    const mode = baris && baris[0] && baris[0].mode === MODE_BARU ? MODE_BARU : "prokopim";
    simpanan = { pada: Date.now(), mode };
  } catch (e) {
    simpanan = { pada: Date.now() - 50000, mode: simpanan.mode };
  }
  return simpanan.mode;
}

async function modeBaru() {
  return (await modeStruktur()) === MODE_BARU;
}

/** Peran penerima sebenarnya untuk pemberitahuan yang ditujukan ke `role`. */
async function peranTujuan(role) {
  return role === "kasubbag_komdokpim" && (await modeBaru()) ? "kasubbag_protokol" : role;
}

/** Sebutan unit & jabatan untuk teks pesan/dokumen dari peladen. */
async function namaBagian() {
  return (await modeBaru()) ? "Bagian Umum" : "Bagian Protokol dan Komunikasi Pimpinan";
}
async function namaBagianPendek() {
  return (await modeBaru()) ? "Bagian Umum" : "Bagian Prokopim";
}
async function jabatanKabag() {
  return (await modeBaru()) ? "Kepala Bagian Umum" : "Kepala Bagian Prokopim";
}

module.exports = { modeStruktur, modeBaru, peranTujuan, namaBagian, namaBagianPendek, jabatanKabag, MODE_BARU };
