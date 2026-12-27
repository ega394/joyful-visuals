/**
 * src/lib/kembali.js — tombol Kembali perangkat di dalam PWA.
 *
 * Di PWA tidak ada bilah alamat; yang ada hanya tombol Kembali Android atau
 * geser-dari-tepi di iPhone. Keduanya memundurkan RIWAYAT peramban, padahal
 * layar penuh (pembaca naskah, pratinjau PDF), formulir, dan tab hanyalah
 * elemen di atas halaman yang sama. Tanpa pengaturan, Kembali melompat keluar
 * dari aplikasi.
 *
 * Modul ini memegang satu tumpukan lapisan untuk seluruh aplikasi:
 *   - di bawah: jejak tab yang dibuka (useJejakTab);
 *   - di atasnya: layar penuh dan lembar yang sedang terbuka (useTombolKembali).
 * Setiap lapisan punya SATU entri riwayat. Kembali perangkat melepas entri
 * teratas → lapisannya ditutup. Lapisan yang ditutup lewat tombol di layar
 * melepas entrinya sendiri, supaya Kembali berikutnya tidak "kosong".
 *
 * Penyesuaian riwayat dilakukan di satu tempat (selaraskan), karena mundur
 * berjalan asinkron: bila menu ditutup dan tab diganti sekaligus, "mundur"
 * milik menu akan melepas entri tab yang baru dibuat. Entri menyalin state
 * yang ada (termasuk milik React Router) sehingga Router menganggapnya tidak
 * berpindah halaman.
 */
import { useEffect, useRef } from "react";

let urut = 0;
let siap = false;
let menunggu = 0;            // penjaga waktu selama mundur yang kita minta sendiri
let terjadwal = false;
let keTab = null;            // (nama tab | null) → pindah tab; null = tab awal
const lapisTab = [];         // [{ id, nama }]
const lapisLayar = [];       // [{ id, tutup }]
const entri = [];            // id lapisan pada tiap entri riwayat yang kita tambahkan

const nomorKini = () => { try { return (window.history.state && window.history.state.__lapis) || 0; } catch { return 0; } };

function tulis(cara, id, nomor) {
  window.history[cara]({ ...(window.history.state || {}), __overlay: id, __lapis: nomor }, "");
}

function selesaiMundur() {
  clearTimeout(menunggu);
  menunggu = 0;
  selaraskan();
}

function mundur(langkah) {
  menunggu = setTimeout(selesaiMundur, 700);     // popstate tidak datang: jangan macet
  window.history.go(-langkah);
}

/** Samakan entri riwayat dengan lapisan yang sedang terbuka. */
function selaraskan() {
  if (menunggu) return;
  const ingin = [...lapisTab, ...lapisLayar];
  let n = 0;
  while (n < entri.length && n < ingin.length && entri[n] === ingin[n].id) n++;
  if (entri.length > n && nomorKini() !== entri.length) entri.length = n;   // halaman sudah berpindah: entri itu bukan milik kita lagi
  const lebih = entri.length - n, kurang = ingin.length - n;
  try {
    if (lebih > (kurang > 0 ? 1 : 0)) {
      const langkah = lebih - (kurang > 0 ? 1 : 0);
      entri.length -= langkah;
      mundur(langkah);
      return;
    }
    for (; n < ingin.length; n++) {
      const ganti = n < entri.length;
      tulis(ganti ? "replaceState" : "pushState", ingin[n].id, n + 1);
      entri[n] = ingin[n].id;
    }
  } catch { /* lingkungan tanpa History API: layar tetap bisa ditutup dengan tombolnya */ }
}

// Penutupan ditunda sesaat, supaya lapisan yang dibuka pada saat yang sama
// menempati entri lapisan yang ditutup.
function jadwalkan() {
  if (terjadwal) return;
  terjadwal = true;
  queueMicrotask(() => { terjadwal = false; selaraskan(); });
}

function saatPop() {
  if (menunggu) { selesaiMundur(); return; }
  const kini = nomorKini();
  if (kini === entri.length) return;
  if (kini > entri.length) { mundur(kini - entri.length); return; }   // "Maju" ke lapisan yang sudah ditutup
  entri.length = kini;
  const nTab = lapisTab.length;
  const layar = lapisLayar.splice(Math.max(0, kini - nTab));
  layar.reverse().forEach((l) => l.tutup());
  if (kini < nTab) {
    lapisTab.length = kini;
    if (keTab) keTab(kini ? lapisTab[kini - 1].nama : null);
  }
}

function mulai() {
  if (siap || typeof window === "undefined") return;
  siap = true;
  window.addEventListener("popstate", saatPop);
  // Halaman dimuat ulang selagi ada lapisan terbuka: entrinya masih tersisa di
  // riwayat, sedangkan lapisannya sudah tidak ada.
  const sisa = nomorKini();
  if (sisa > 0) mundur(sisa);
}

function lepas(l) {
  const i = lapisLayar.indexOf(l);
  if (i < 0) return;
  lapisLayar.splice(i, 1);
  jadwalkan();
}

/** Kembali perangkat memanggil `onTutup` selama komponen terpasang dan `aktif`. */
export function useTombolKembali(onTutup, aktif = true) {
  const tutup = useRef(onTutup);
  tutup.current = onTutup;
  const lapis = useRef(null);
  if (!lapis.current) lapis.current = { id: "ov" + ++urut, tutup: () => tutup.current() };

  // Tanpa daftar ketergantungan: bila Kembali tidak jadi menutup layar (mis.
  // muncul pertanyaan "simpan dulu?"), entrinya dipasang lagi.
  useEffect(() => {
    if (!aktif) { lepas(lapis.current); return; }
    if (lapisLayar.includes(lapis.current)) return;
    mulai();
    lapisLayar.push(lapis.current);
    selaraskan();
  });
  useEffect(() => { const l = lapis.current; return () => lepas(l); }, []);
}

/**
 * Jejak tab: tab awal tidak dicatat, membuka tab lain menambah satu langkah,
 * kembali ke tab yang sudah ada di jejak memotong jejaknya. Formulir input
 * hanya dicatat selama terbuka, supaya Kembali tidak membuka formulir kosong.
 */
export function langkahJejak(jejak, tab, rumah) {
  if (tab === rumah) return [];
  const bersih = jejak.filter((t) => t !== "form" || t === tab);
  const i = bersih.indexOf(tab);
  return i >= 0 ? bersih.slice(0, i + 1) : [...bersih, tab];
}

/** Kembali perangkat berpindah ke tab sebelumnya, dan dari tab awal keluar seperti biasa. */
export function useJejakTab(tab, rumah, pindah, aktif = true) {
  const jejak = useRef([]);
  const ke = useRef(null);
  ke.current = (nama) => pindah(nama || rumah);
  useEffect(() => {
    jejak.current = aktif ? langkahJejak(jejak.current, tab, rumah) : [];
    if (aktif) { mulai(); keTab = (nama) => ke.current(nama); }
    lapisTab.length = 0;
    lapisTab.push(...jejak.current.map((nama) => ({ id: "tab:" + nama, nama })));
    if (lapisTab.length > entri.length) selaraskan(); else jadwalkan();
  }, [tab, rumah, aktif]);
}

/**
 * Muat ulang halaman sesudah riwayat selesai disesuaikan. Mundur yang masih
 * berjalan (mis. dialog baru saja ditutup) membatalkan pemuatan ulang.
 */
export function muatUlangHalaman(muat = () => window.location.reload()) {
  const coba = () => (menunggu || terjadwal ? setTimeout(coba, 40) : muat());
  setTimeout(coba, 40);
}

/** Buang parameter alamat tanpa merusak catatan riwayat di atas. */
export function bersihkanAlamat() {
  try { window.history.replaceState(window.history.state, "", window.location.pathname); } catch { /* abaikan */ }
}
