/**
 * src/lib/jadwalBatal.js — jadwal yang pembatalannya disetujui.
 *
 * Dulu barisnya dihapus permanen, sehingga riwayat "siapa mengajukan, siapa
 * menyetujui, dan mengapa" ikut hilang. Kini barisnya tetap ada dengan alur
 * "dibatalkan". Semua layar, hitungan, kalender, dan pesan memperlakukannya
 * seolah tidak ada: baris ini disaring saat dimuat, dan hanya arsip yang
 * membacanya.
 */
export const DIBATALKAN = "dibatalkan";
export const sudahBatal = (ev) => !!ev && ev.alur === DIBATALKAN;
export const tanpaBatal = (rows) => (rows ? rows.filter((ev) => !sudahBatal(ev)) : rows);

/** Jadwal `ev` sesudah pembatalannya disetujui. `jejak` = identitas pemutus. */
export function batalkan(ev, jejak) {
  const alasan = String(ev.alasanHapus || "").trim();
  return {
    ...ev,
    alur: DIBATALKAN, alurHapus: null, alurEdit: null, usulanEdit: null,
    dibatalkan: { pada: jejak.at, oleh: jejak.actor, diajukan: ev.alurHapusOleh || null, alasan },
    timeline: [...(ev.timeline || []), { ...jejak, action: "dibatalkan", from: ev.alur, to: DIBATALKAN, note: alasan || null }],
  };
}

/**
 * Kembalikan dari arsip ke antrian Kabag, bukan langsung tayang: datanya
 * mungkin sudah tidak sesuai. Konfirmasi kehadiran dikosongkan karena semua
 * pihak sudah diberi tahu bahwa acaranya batal.
 */
export function pulihkan(ev, jejak) {
  const { dibatalkan: _arsip, ...isi } = ev;
  return {
    ...isi,
    alur: "menunggu_kabag", alurHapus: null, alasanHapus: "", alurHapusOleh: null,
    statusWK: null, statusWWK: null, perwakilanWK: "", perwakilanWWK: "",
    delegasiKeWWK: false, delegasiWWKJajaran: false,
    timeline: [...(ev.timeline || []), { ...jejak, action: "dipulihkan", from: DIBATALKAN, to: "menunggu_kabag" }],
  };
}

/** Masih dapat dipulihkan? Acara yang sudah lewat cukup menjadi catatan. */
export const bolehPulih = (ev, hariIni) => sudahBatal(ev) && String(ev.tanggal || "") >= hariIni;

/** Isi arsip: terbaru dibatalkan lebih dulu, disaring kata kunci. */
export function arsipBatal(rows, cari = "") {
  const q = cari.trim().toLowerCase();
  return (rows || []).filter(sudahBatal)
    .filter((ev) => !q || [ev.namaAcara, ev.penyelenggara, ev.lokasi, ev.tanggal, ev.dibatalkan?.alasan].some((x) => String(x || "").toLowerCase().includes(q)))
    .sort((a, b) => String(b.dibatalkan?.pada || "").localeCompare(String(a.dibatalkan?.pada || "")));
}
