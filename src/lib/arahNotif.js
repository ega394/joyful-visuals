/**
 * src/lib/arahNotif.js — ketuk notifikasi, langsung ke tujuannya.
 *
 * Notifikasi membawa alamat dalam aplikasi: `/?agenda=<id>` untuk satu agenda
 * (ditambah `&bagian=naskah` untuk naskah sambutannya) atau `/?tab=<menu>`.
 * Titik pengirim di aplikasi cukup menyebut `tag` yang memuat id agenda;
 * alamatnya disusun di sini.
 */

// Awalan tag yang diikuti id agenda. "booking-" dan "tamu-" sengaja tidak ada.
const POLA_TAG = /^(naskah-[a-z_]+|arahan|status-[a-z]+|lapangan-[a-z_]+|submit|resubmit|approve|approved|rejected|recall-admin|recall|delegasi-wwk|usulan-[a-z-]+?|usulan|batal-[a-z-]+?|batal|penugasan|cabut|disposisi|konfirmasi)-(\d+)(?:-|$)/;

export function alamatNotif(url, tag) {
  if (url && url !== "/") return url;
  const m = POLA_TAG.exec(String(tag || ""));
  if (!m) return "/";
  return "/?agenda=" + m[2] + (m[1].startsWith("naskah-") ? "&bagian=naskah" : "");
}

/** Alamat → { agenda, bagian } | { tab } | null. */
export function bacaTujuan(alamat) {
  try {
    const q = new URL(alamat, "https://aplikasi.invalid").searchParams;
    const agenda = q.get("agenda"), tab = q.get("tab");
    if (agenda && /^[\w-]{1,40}$/.test(agenda)) return { agenda, bagian: q.get("bagian") === "naskah" ? "naskah" : "" };
    if (tab && /^[a-z_]{1,30}$/.test(tab)) return { tab };
  } catch { /* alamat rusak */ }
  return null;
}

/**
 * Tab yang menampilkan agenda itu bagi pengguna ini.
 *   menu       kunci tab yang dimiliki pengguna
 *   menunggu   agenda ini ada di antrean keputusan pengguna
 *   konfirmasi agenda ini menunggu konfirmasi kehadiran oleh ajudan
 * Hasil: "antrean" (dibuka lewat tombol Pending) | kunci tab | null (tidak terlihat olehnya).
 */
export function tabAgenda(ev, { menu, menunggu = false, konfirmasi = false, bagian = "" }) {
  const punya = (t) => menu.includes(t);
  if (bagian === "naskah" && punya("naskah")) return "naskah";
  if (menunggu) return "antrean";
  if (konfirmasi && punya("ajudan")) return "ajudan";
  if (ev.alur === "disetujui") return punya("tayang") ? "tayang" : punya("mitra") ? "mitra" : null;
  return punya("pantau") ? "pantau" : null;
}
