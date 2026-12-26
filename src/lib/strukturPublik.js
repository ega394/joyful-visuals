/**
 * src/lib/strukturPublik.js — halaman tanpa login (pinjam ruangan, daftar
 * hadir, kebijakan privasi) ikut memakai sebutan struktur yang aktif.
 *
 * Aplikasi utama memuat mode lewat ProkopimApp; halaman publik tidak memuat
 * berkas itu, jadi kait ini menanyakannya ke peladen dan memakai simpanan perangkat yang
 * sama untuk tampilan pertama.
 */
import { useEffect, useState } from "react";
import { aturKasubbagGabungan } from "./plh.js";

const LS = "jp_struktur_mode";

try { aturKasubbagGabungan(localStorage.getItem(LS) === "bagian_umum"); } catch { /* mode lama */ }

/** Muat mode struktur sekali; render ulang komponen pemanggil bila berubah. */
export function useStrukturPublik() {
  const [, setMode] = useState(null);
  useEffect(() => {
    let batal = false;
    fetch("/api/room-booking?op=data_mode")
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((d) => {
        if (batal || !d) return;
        const mode = d.mode === "bagian_umum" ? "bagian_umum" : "prokopim";
        aturKasubbagGabungan(mode === "bagian_umum");
        try { localStorage.setItem(LS, mode); } catch { /* abaikan */ }
        setMode(mode);
      })
      .catch(() => {});
    return () => { batal = true; };
  }, []);
}
