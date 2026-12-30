/**
 * src/lib/arahanPimpinan.js — catatan Wali Kota/Wakil Wali Kota untuk tim
 * (`catatanPimpinan` di agenda). Dipakai tabel, timeline, kartu, dan lonceng.
 */
const LABEL = { walikota: "Wali Kota", wakilwalikota: "Wakil Wali Kota" };

/** { isi, dari, waktu } arahan yang berlaku pada agenda, atau null. */
export function arahanAgenda(ev) {
  const isi = String((ev && ev.catatanPimpinan) || "").trim();
  if (!isi) return null;
  const riwayat = Array.isArray(ev.timeline) ? ev.timeline : [];
  const t = riwayat.filter((x) => x && x.action === "arahan_pimpinan").pop();
  return { isi, dari: (t && LABEL[t.actor_role]) || "pimpinan", waktu: (t && t.at) || "" };
}

/**
 * Arahan pada agenda hari ini dan seterusnya untuk lonceng, terbaru dulu.
 * Penerimanya sama dengan notifikasi HP (laporArahan): Kabag, kedua Kasubbag,
 * ajudan pimpinan terkait, dan petugas yang ditugaskan.
 */
export function arahanUntuk(events, role, username, hariIni) {
  const berhak = (e) => {
    const pim = e.untukPimpinan || [];
    if (["kabag", "kasubbag_protokol", "kasubbag_komdokpim"].includes(role)) return true;
    if (["walikota", "wakilwalikota"].includes(role)) return false;
    if (role === "ajudan_walikota" && pim.includes("walikota")) return true;
    if (role === "ajudan_wakilwalikota" && (pim.includes("wakilwalikota") || e.delegasiKeWWK)) return true;
    return !!username && (e.personil || []).includes(username);
  };
  return (events || [])
    .filter((e) => e.alur === "disetujui" && e.tanggal >= hariIni && berhak(e))
    .map((ev) => ({ ev, ...arahanAgenda(ev) })).filter((a) => a.isi)
    .sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
}

/** Belum dilihat sejak lonceng terakhir ditutup (waktu ISO, "" = belum pernah). */
export const arahanBaru = (a, dilihat) => !(Date.parse(a.waktu || a.ev.tanggal + "T00:00:00+08:00") <= Date.parse(dilihat || ""));
