/**
 * src/lib/kontakHP.js — mengambil nama & nomor dari kontak HP.
 *
 * Android (Chrome / aplikasi terpasang): Contact Picker API, yaitu daftar
 * kontak bawaan HP. Pengguna memilih sendiri kontak yang diserahkan; aplikasi
 * tidak dapat membaca kontak lain. Safari iPhone baru mendukungnya bila
 * Feature Flag "Contact Picker API" dinyalakan; tanpanya, kolom nama & nomor
 * (autocomplete name/tel) diisi lewat "Isi Otomatis Kontak" di atas keyboard.
 * Komputer: berkas kontak (.vcf).
 */

/** HP ini dapat membuka daftar kontak langsung? */
export const bisaPilihKontak = () =>
  typeof navigator !== "undefined" && !!navigator.contacts && typeof navigator.contacts.select === "function";

/** iPhone/iPad (termasuk iPad yang mengaku Mac). */
export const iPhone = () => typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** Nomor apa pun → 08… (Indonesia) atau angka saja; "" bila kosong. */
export function rapikanNomor(n) {
  let d = String(n || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  d = d.replace(/\D/g, "");
  if (d.startsWith("62")) d = "0" + d.slice(2);
  else if (d.startsWith("8")) d = "0" + d;
  return d;
}
const nomorHP = (n) => /^08\d{7,12}$/.test(n);

/** Satu kontak → { nama, nomor (pilihan utama), lain: [nomor lain], jabatan (bila ada) }, atau null. */
export function ringkasKontak(nama, telepon, jabatan = "") {
  const semua = [...new Set((telepon || []).map(rapikanNomor).filter(Boolean))];
  if (!semua.length && !String(nama || "").trim()) return null;
  const urut = [...semua.filter(nomorHP), ...semua.filter((n) => !nomorHP(n))];
  return { nama: String(nama || "").replace(/\s+/g, " ").trim(), nomor: urut[0] || "", lain: urut.slice(1),
    ...(String(jabatan).trim() ? { jabatan: String(jabatan).replace(/\s+/g, " ").trim() } : {}) };
}

/** Buka daftar kontak HP (Android). `banyak` = boleh memilih beberapa sekaligus. */
export async function pilihKontak({ banyak = false } = {}) {
  const hasil = await navigator.contacts.select(["name", "tel"], { multiple: banyak });
  return (hasil || []).map((k) => ringkasKontak((k.name || [])[0], k.tel)).filter(Boolean);
}

/** Isi berkas .vcf (satu atau banyak kontak) → daftar kontak ringkas. */
export function bacaVCard(teks) {
  const baris = String(teks || "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");   // gabung baris terlipat
  const out = [];
  let kini = null;
  const nilai = (b) => b.slice(b.indexOf(":") + 1).replace(/\\,/g, ",").replace(/\\;/g, ";").trim();
  for (const b of baris) {
    const kunci = b.slice(0, b.indexOf(":")).toUpperCase().replace(/^ITEM\d+\./, "");
    if (/^BEGIN:VCARD/i.test(b)) kini = { fn: "", n: "", title: "", tel: [] };
    else if (/^END:VCARD/i.test(b)) { if (kini) { const k = ringkasKontak(kini.fn || kini.n, kini.tel, kini.title); if (k) out.push(k); } kini = null; }
    else if (!kini || b.indexOf(":") < 0) continue;
    else if (kunci === "FN" || kunci.startsWith("FN;")) kini.fn = nilai(b);
    else if (kunci === "N" || kunci.startsWith("N;")) kini.n = nilai(b).split(";").filter(Boolean).reverse().join(" ");
    else if (kunci === "TITLE" || kunci.startsWith("TITLE;")) kini.title = nilai(b);
    else if (kunci === "TEL" || kunci.startsWith("TEL;")) kini.tel.push(nilai(b).replace(/^tel:/i, ""));
  }
  return out;
}
