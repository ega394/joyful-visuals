/**
 * Teks "Rekap WA" (menu Rekap WA Hari Ini) — satu sumber untuk tombol Salin
 * di aplikasi. Peladen memakai salinan CommonJS di api/_grupPagi.js untuk
 * pesan pagi otomatis ke grup WhatsApp; kesamaannya dijaga oleh
 * src/test/grupPagi.test.ts. Ubah keduanya bersamaan.
 *
 * `pub` = agenda yang sudah disaring (disetujui, tidak disembunyikan) dan
 * diurutkan. `label` = baris tanggal di kepala pesan. `rentang` = true bila
 * mencakup beberapa hari (tanggal ditulis di setiap agenda).
 */
import { fmtJamDuaZona } from "./zona.js";

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
  "Agustus", "September", "Oktober", "November", "Desember"];
const hariDari = (t) => (t ? HARI[new Date(t + "T00:00:00Z").getUTCDay()] : "");
const tglDari = (t) => {
  if (!t) return "--";
  const d = new Date(t + "T00:00:00Z");
  return d.getUTCDate() + " " + BULAN[d.getUTCMonth()] + " " + d.getUTCFullYear();
};

/** "Rabu, 16 Desember 2026" */
export const labelHari = (t) => hariDari(t) + ", " + tglDari(t);

// Catatan acuan penugasan, tepat di atas baris "Disiapkan oleh ...".
// "Minggu, 20 Desember 2026 pukul 05.03 WITA" — saat teks disusun/dikirim.
export const waktuKirim = (ms) => {
  const d = new Date(ms);
  const tgl = d.toLocaleDateString("id-ID", { timeZone: "Asia/Makassar", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const jam = d.toLocaleTimeString("id-ID", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(":", ".");
  return tgl + " pukul " + jam + " WITA";
};
export const catatanRekap = (bagian, waktu) => [
  "⚠️ *PERHATIAN*",
  "Pesan ini merupakan *acuan penugasan mewakili Pimpinan* dan dimonitor oleh " + bagian + " Setda Kota Tarakan. " +
    "Penugasan dan status kehadiran berlaku sesuai keadaan pada saat pesan ini dikirimkan dan *dapat berubah sewaktu-waktu*.",
  "_Dikirim: " + waktuKirim(waktu) + "_",
].join("\n");

export function teksRekapWA(pub, { label, rentang = false, bagianSingkat, waktu = Date.now() }) {
  const baris = ["*AGENDA KEGIATAN PIMPINAN*", "*" + label + "*", ""];
  pub.forEach((ev, i) => {
    baris.push("*" + (i + 1) + ". " + ev.namaAcara + "*");
    const tglPrefix = rentang ? hariDari(ev.tanggal) + ", " + tglDari(ev.tanggal) + " · " : "";
    const lokasiSuffix = ev.lokasi ? " · " + ev.lokasi : "";
    baris.push(tglPrefix + fmtJamDuaZona(ev) + lokasiSuffix);
    if (ev.penyelenggara) baris.push("Penyelenggara: " + ev.penyelenggara);
    const forWK = (ev.untukPimpinan || []).includes("walikota");
    const forWWK = (ev.untukPimpinan || []).includes("wakilwalikota") || ev.delegasiKeWWK;
    const hadir = [];
    const belum = [];
    if (forWK) {
      if (ev.statusWK === "hadir") {
        hadir.push("Wali Kota" + (ev.besertaIstriWK ? " _beserta Istri_" : ""));
      } else if (ev.delegasiKeWWK) {
        // Delegasi ke WWK — sisi WWK yang menentukan tampilan.
      } else if (ev.statusWK === "diwakilkan" && ev.perwakilanWK) {
        hadir.push("Wali Kota _diwakili oleh " + ev.perwakilanWK + "_");
      } else if (ev.statusWK !== "tidak_hadir") {
        belum.push("Wali Kota _(belum konfirmasi)_");
      }
    }
    if (forWWK) {
      if (ev.statusWWK === "hadir") {
        hadir.push("Wakil Wali Kota" + (ev.besertaIstriWWK ? " _beserta Istri_" : ""));
      } else if (ev.statusWWK === "diwakilkan" && ev.perwakilanWWK) {
        hadir.push("Wakil Wali Kota _diwakili oleh " + ev.perwakilanWWK + "_");
      } else if (ev.statusWWK !== "tidak_hadir") {
        belum.push("Wakil Wali Kota _(belum konfirmasi)_");
      }
    }
    if (hadir.length === 0 && belum.length === 0) {
      baris.push("⚠️ Tidak ada perwakilan Pimpinan");
    } else {
      if (hadir.length) baris.push("✅ " + hadir.join(" & "));
      belum.forEach((p) => baris.push(p));
    }
    baris.push("");
  });
  baris.push(catatanRekap(bagianSingkat, waktu), "");
  baris.push("_Disiapkan oleh " + bagianSingkat + " Setda Kota Tarakan_");
  return baris.join("\n");
}
