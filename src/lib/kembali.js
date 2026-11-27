/**
 * src/lib/kembali.js — tombol Kembali perangkat untuk layar penuh di dalam PWA.
 *
 * Di PWA tidak ada bilah alamat; yang ada hanya tombol Kembali Android atau
 * geser-dari-tepi di iPhone. Keduanya memundurkan RIWAYAT peramban, padahal
 * layar penuh (pembaca naskah, pratinjau PDF) hanyalah elemen di atas halaman
 * yang sama — bukan entri riwayat. Akibatnya Kembali tidak menutup layar itu:
 * ia melompat ke halaman sebelumnya atau keluar dari aplikasi.
 *
 * Polanya (pola yang dipakai pustaka modal pada umumnya):
 *   - saat layar dibuka  → tambah SATU entri riwayat (pushState);
 *   - pengguna menekan Kembali → entri itu terlepas, popstate terpicu → tutup;
 *   - layar ditutup lewat tombol di layar → lepaskan entri tadi (history.back)
 *     supaya Kembali berikutnya tidak "kosong".
 * Entri baru menyalin state yang ada (termasuk milik React Router) sehingga
 * pengendali Router menganggapnya tidak berpindah halaman.
 */
import { useEffect, useRef } from "react";

let _urut = 0;

export function useTombolKembali(onTutup, aktif = true) {
  const tutup = useRef(onTutup);
  tutup.current = onTutup;

  useEffect(() => {
    if (!aktif || typeof window === "undefined") return undefined;
    const id = "ov" + ++_urut;
    let terlepasOlehKembali = false;

    try {
      window.history.pushState({ ...(window.history.state || {}), __overlay: id }, "");
    } catch {
      return undefined; // lingkungan tanpa History API: layar tetap bisa ditutup dengan tombolnya
    }

    const saatKembali = () => {
      terlepasOlehKembali = true;
      tutup.current();
    };
    window.addEventListener("popstate", saatKembali);

    return () => {
      window.removeEventListener("popstate", saatKembali);
      const s = window.history.state;
      if (!terlepasOlehKembali && s && s.__overlay === id) window.history.back();
    };
  }, [aktif]);
}
