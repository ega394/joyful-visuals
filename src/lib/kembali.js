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
 *
 * Layar boleh bertumpuk (mis. tampilan Word di atas PDF naskah). Setiap entri
 * membawa nomor urut; saat Kembali, hanya layar yang entrinya sudah terlepas
 * (nomornya di atas nomor entri yang kini aktif) yang menutup diri.
 */
import { useEffect, useRef } from "react";

let _urut = 0;

export function useTombolKembali(onTutup, aktif = true) {
  const tutup = useRef(onTutup);
  tutup.current = onTutup;

  useEffect(() => {
    if (!aktif || typeof window === "undefined") return undefined;
    const urut = ++_urut;
    const id = "ov" + urut;
    let terlepasOlehKembali = false;

    try {
      window.history.pushState({ ...(window.history.state || {}), __overlay: id, __urut: urut }, "");
    } catch {
      return undefined; // lingkungan tanpa History API: layar tetap bisa ditutup dengan tombolnya
    }

    const saatKembali = () => {
      // Entri layar ini masih ada (yang terlepas milik layar di atasnya): abaikan.
      const kini = (window.history.state && window.history.state.__urut) || 0;
      if (kini >= urut) return;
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
