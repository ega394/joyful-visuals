// Sespri pimpinan (Desember 2026): hanya melihat, tanpa WhatsApp.
//
// Setiap notifikasi aplikasi (push) yang ditujukan ke ajudan seorang
// pimpinan ikut dikirim ke Sespri pimpinan yang sama. WhatsApp TIDAK:
// fungsi ini hanya dipakai di jalur push.
const SESPRI_DARI_AJUDAN = {
  ajudan_walikota: "sespri_walikota",
  ajudan_wakilwalikota: "sespri_wakilwalikota",
};

/** Peran-peran penerima push untuk `role`: ajudan → ajudan + Sespri-nya. */
function peranPush(role) {
  return SESPRI_DARI_AJUDAN[role] ? [role, SESPRI_DARI_AJUDAN[role]] : [role];
}

/** Penyaring PostgREST kolom `role`: `role=eq.x` atau `role=in.(x,y)`. */
function saringPeran(role) {
  const daftar = peranPush(role).map(encodeURIComponent);
  return daftar.length === 1 ? "role=eq." + daftar[0] : "role=in.(" + daftar.join(",") + ")";
}

module.exports = { SESPRI_DARI_AJUDAN, peranPush, saringPeran };
