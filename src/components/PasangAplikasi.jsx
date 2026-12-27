/**
 * src/components/PasangAplikasi.jsx — tombol "Pasang aplikasi" dan langkah
 * pemasangan di iPhone. Tidak tampil bila aplikasi sudah terpasang.
 */
import { useState } from "react";
import { useCaraPasang, pasangSekarang } from "../lib/pasangAplikasi.js";
import { useTombolKembali } from "../lib/kembali.js";

export function LembarPasang({ onTutup }) {
  useTombolKembali(onTutup);
  const langkah = [
    <>Buka halaman ini di <b>Safari</b>, lalu ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</>,
    <>Pilih <b>Tambah ke Layar Utama</b> <span style={{ color: "#64748B" }}>(Add to Home Screen)</span>.</>,
    <>Ketuk <b>Tambah</b>, lalu buka Prokopim dari ikonnya di layar utama.</>,
  ];
  return (
    <div onClick={onTutup} style={{ position: "fixed", inset: 0, zIndex: 9700, background: "rgba(10,22,40,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-modal="true" aria-label="Pasang aplikasi" onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 440, background: "white", borderRadius: "20px 20px 0 0", padding: "20px 20px calc(env(safe-area-inset-bottom,0px) + 20px)", boxSizing: "border-box", color: "#1E293B" }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "#0A1628" }}>Pasang Prokopim di iPhone</div>
        <div style={{ fontSize: 14, color: "#475569", marginTop: 4 }}>Aplikasi terbuka satu layar penuh dan dapat menerima notifikasi.</div>
        <ol style={{ margin: "14px 0 18px", paddingLeft: 22, listStyle: "decimal", fontSize: 15, lineHeight: 1.55 }}>
          {langkah.map((l, i) => <li key={i} style={{ marginBottom: 8 }}>{l}</li>)}
        </ol>
        <button type="button" onClick={onTutup} style={{ width: "100%", minHeight: 46, borderRadius: 12, border: "none", background: "#0A1628", color: "white", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Mengerti</button>
      </div>
    </div>
  );
}

/** Tombol di halaman masuk. */
export default function PasangAplikasi({ style }) {
  const cara = useCaraPasang();
  const [lembar, setLembar] = useState(false);
  if (!cara && !lembar) return null;
  return <>
    <button type="button" onClick={() => (cara === "langsung" ? pasangSekarang() : setLembar(true))} style={style}>📲 Pasang aplikasi di ponsel ini</button>
    {lembar && <LembarPasang onTutup={() => setLembar(false)} />}
  </>;
}
