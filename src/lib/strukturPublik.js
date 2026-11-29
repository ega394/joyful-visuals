/**
 * src/lib/strukturPublik.js — halaman tanpa login (pinjam ruangan, daftar
 * hadir, kebijakan privasi) ikut memakai sebutan struktur yang aktif.
 *
 * Aplikasi utama memuat mode lewat ProkopimApp; halaman publik tidak memuat
 * berkas itu, jadi kait ini membaca pengaturan sendiri (tabel
 * pengaturan_aplikasi boleh dibaca anon) dan memakai simpanan perangkat yang
 * sama untuk tampilan pertama.
 */
import { useEffect, useState } from "react";
import { aturKasubbagGabungan } from "./plh.js";

const SUPA_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const LS = "jp_struktur_mode";

try { aturKasubbagGabungan(localStorage.getItem(LS) === "bagian_umum"); } catch { /* mode lama */ }

/** Muat mode struktur sekali; render ulang komponen pemanggil bila berubah. */
export function useStrukturPublik() {
  const [, setMode] = useState(null);
  useEffect(() => {
    if (!SUPA_URL) return;
    let batal = false;
    fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq.struktur_organisasi&select=mode:nilai->>mode", {
      headers: { apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY },
    })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((d) => {
        if (batal || !Array.isArray(d)) return;
        const mode = d[0] && d[0].mode === "bagian_umum" ? "bagian_umum" : "prokopim";
        aturKasubbagGabungan(mode === "bagian_umum");
        try { localStorage.setItem(LS, mode); } catch { /* abaikan */ }
        setMode(mode);
      })
      .catch(() => {});
    return () => { batal = true; };
  }, []);
}
