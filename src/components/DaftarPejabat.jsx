/**
 * DaftarPejabat — pilihan pejabat yang mewakili, dikelompokkan menurut
 * jenjang jabatan (lib/jenjangPejabat.js). Daftar pendek tampil biasa;
 * daftar panjang mendapat pencarian, dan kelompok di bawah Staf Ahli
 * terlipat supaya pilihan tersering tetap terlihat tanpa menggulir.
 */
import React, { useState } from "react";
import { kelompokPejabat, jenjangJabatan, BATAS_DAFTAR_PENDEK, JENJANG_TERBUKA } from "../lib/jenjangPejabat.js";

/** `tombol(nama)` menggambar satu pilihan, sehingga tiap layar memakai gayanya sendiri. */
export default function DaftarPejabat({ daftar, nilai = "", tombol, jarak = 8 }) {
  const [cari, setCari] = useState("");
  const [buka, setBuka] = useState({});
  const kelompok = kelompokPejabat(daftar, cari);
  const kolom = { display: "flex", flexDirection: "column", gap: jarak };
  if (daftar.length <= BATAS_DAFTAR_PENDEK) return <div style={kolom}>{kelompok.flatMap((k) => k.isi).map((s) => tombol(s))}</div>;
  return (
    <div style={kolom}>
      <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} onClick={(e) => e.stopPropagation()}
        placeholder="Cari jabatan…" aria-label="Cari jabatan"
        style={{ width: "100%", boxSizing: "border-box", minHeight: 46, padding: "10px 14px", borderRadius: 12, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", background: "#F8FAFC", color: "#0A1628" }} />
      {kelompok.map((k) => {
        const tetap = k.jenjang < JENJANG_TERBUKA || !!cari.trim();
        const terbuka = tetap || (buka[k.jenjang] ?? (daftar.includes(nilai) && jenjangJabatan(nilai) === k.jenjang));
        return (
          <section key={k.jenjang} aria-label={k.judul} style={kolom}>
            {tetap
              ? <div style={{ fontSize: 13, fontWeight: 800, color: "#475569", marginTop: 6 }}>{k.judul}</div>
              : <button type="button" aria-expanded={terbuka} onClick={(e) => { e.stopPropagation(); setBuka((b) => ({ ...b, [k.jenjang]: !terbuka })); }}
                  style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 48, padding: "8px 14px", borderRadius: 12, border: "none", background: "#F1F5F9", color: "#0A1628", fontSize: 15, fontWeight: 700, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
                  <span style={{ flex: 1 }}>{k.judul}</span>
                  <span style={{ fontSize: 13, color: "#475569" }}>{k.isi.length}</span>
                  <span aria-hidden="true" style={{ fontSize: 12, color: "#475569" }}>{terbuka ? "▲" : "▼"}</span>
                </button>}
            {terbuka && k.isi.map((s) => tombol(s))}
          </section>
        );
      })}
      {!kelompok.length && <div style={{ fontSize: 14, color: "#475569", padding: "6px 2px" }}>Jabatan tidak ditemukan. Pakai pilihan “Pejabat lain”.</div>}
    </div>
  );
}
