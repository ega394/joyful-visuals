/**
 * PratinjauWord — membuka berkas Word (.docx) di dalam aplikasi dengan tata
 * letak yang mendekati aslinya (huruf, rata, poin, tabel, halaman), memakai
 * docx-preview yang baru dimuat saat dibutuhkan agar aplikasi tetap ringan.
 *
 *   <LayarWord sumber={url | Blob | File} judul subjudul onTutup nama unduh />
 *
 * Ini PRATINJAU: tampilannya setia untuk dibaca dan diperiksa, tetapi bukan
 * cetakan resmi. Cetakan resmi tetap PDF.
 *
 * Isi Word berasal dari pengguna, jadi setelah dirender setiap tautan disaring:
 * hanya http(s)/mailto yang dibiarkan (dibuka di tab baru), sisanya dimatikan.
 */
import React, { useEffect, useRef, useState } from "react";
import { BilahAtas } from "./PratinjauPdf.jsx";
import { useTombolKembali } from "../lib/kembali.js";

/** Matikan tautan berbahaya dan atribut peristiwa pada hasil render. */
export function bersihkanHasil(akar) {
  if (!akar) return;
  akar.querySelectorAll("a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (/^(https?:|mailto:)/i.test(href.trim())) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    else if (!href.startsWith("#")) a.removeAttribute("href");
  });
  akar.querySelectorAll("*").forEach((el) => {
    for (const at of Array.from(el.attributes)) if (/^on/i.test(at.name)) el.removeAttribute(at.name);
  });
}

async function ambilData(sumber) {
  if (!sumber) throw new Error("berkas Word tidak ada");
  if (typeof sumber !== "string") return sumber.arrayBuffer ? await sumber.arrayBuffer() : sumber;
  const r = await fetch(sumber);
  if (!r.ok) throw new Error("berkas tidak terbuka (kode " + r.status + ")");
  return await r.arrayBuffer();
}

/**
 * Isi pratinjau saja (tanpa layar penuh) — dipakai di dalam layar lain,
 * mis. tahap tinjau unggahan. Halaman diperkecil agar muat selebar wadah.
 */
export function IsiWord({ sumber, latar = "#E5E7EB", onGalat }) {
  const badan = useRef(null);
  const gaya = useRef(null);
  const [status, setStatus] = useState("muat");
  const [galat, setGalat] = useState("");
  const [skala, setSkala] = useState(1);

  useEffect(() => {
    let batal = false;
    setStatus("muat"); setGalat("");
    (async () => {
      try {
        const [{ renderAsync }, data] = await Promise.all([import("docx-preview"), ambilData(sumber)]);
        if (batal || !badan.current) return;
        await renderAsync(data, badan.current, gaya.current, {
          className: "docx", inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true,
          renderHeaders: true, renderFooters: true, renderFootnotes: true, useBase64URL: true,
          experimental: false, trimXmlDeclaration: true, debug: false,
        });
        if (batal) return;
        bersihkanHasil(badan.current);
        setStatus("siap");
      } catch (e) {
        if (batal) return;
        const pesan = e && e.message ? e.message : "gagal memuat";
        setGalat(pesan); setStatus("galat");
        if (onGalat) onGalat(pesan);
      }
    })();
    return () => { batal = true; };
  }, [sumber, onGalat]);

  // Perkecil halaman agar muat selebar wadah (halaman Word lebih lebar dari layar HP).
  useEffect(() => {
    if (status !== "siap" || !badan.current) return undefined;
    const ukur = () => {
      const el = badan.current; if (!el) return;
      const hal = el.querySelector("section.docx");
      const lebarHal = hal ? hal.offsetWidth + 24 : el.scrollWidth;
      const lebarWadah = el.parentElement ? el.parentElement.clientWidth : window.innerWidth;
      setSkala(lebarHal > lebarWadah ? Math.max(0.35, lebarWadah / lebarHal) : 1);
    };
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, [status]);

  return (
    <div style={{ position: "relative", background: latar, minHeight: 120 }}>
      <div ref={gaya} />
      <div ref={badan} className="pratinjau-word" style={{ zoom: skala }} />
      {status === "muat" && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#475569", fontSize: 13 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 26, height: 26, margin: "0 auto 8px", border: "3px solid #CBD5E1", borderTopColor: "#6D28D9", borderRadius: "50%", animation: "prokopim-spin 0.9s linear infinite" }} />
            Menyiapkan tampilan Word…
          </div>
        </div>
      )}
      {status === "galat" && (
        <div role="alert" style={{ padding: 20, textAlign: "center", color: "#B91C1C", fontSize: 13, lineHeight: 1.5 }}>
          Tampilan Word belum bisa dibuat ({galat}). Berkasnya tetap bisa diunduh dan dibuka di Word.
        </div>
      )}
      <style>{`.pratinjau-word .docx-wrapper{background:${latar};padding:12px 0}.pratinjau-word .docx-wrapper>section.docx{margin-bottom:12px;box-shadow:0 2px 10px rgba(15,23,42,.18)}`}</style>
    </div>
  );
}

/** Layar penuh pratinjau Word dengan panah Kembali dan tombol Unduh. */
export function LayarWord({ sumber, judul = "Tampilan Word", subjudul, nama = "naskah.docx", unduh = true, onTutup, tambahan = [] }) {
  useTombolKembali(onTutup);
  const unduhBerkas = async () => {
    try {
      const href = typeof sumber === "string" ? sumber : URL.createObjectURL(sumber);
      const a = document.createElement("a"); a.href = href; a.download = nama; a.target = "_blank"; a.rel = "noopener noreferrer";
      document.body.appendChild(a); a.click(); a.remove();
      if (typeof sumber !== "string") setTimeout(() => URL.revokeObjectURL(href), 4000);
    } catch { /* abaikan */ }
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={judul} onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#3B3E41", display: "flex", flexDirection: "column" }}>
      <BilahAtas judul={judul} subjudul={subjudul} onKembali={onTutup} />
      <div style={{ flex: 1, overflow: "auto", WebkitOverflowScrolling: "touch" }}>
        <IsiWord sumber={sumber} latar="#3B3E41" />
      </div>
      {(unduh || tambahan.length > 0) && (
        <div style={{ display: "flex", gap: 8, padding: "10px 12px", paddingBottom: "max(10px, env(safe-area-inset-bottom))", background: "#0A1628" }}>
          {tambahan.map((t) => (
            <button key={t.label} type="button" onClick={t.onClick}
              style={{ flex: 1, padding: "11px 6px", borderRadius: 10, border: "1.5px solid rgba(255,255,255,.35)", background: "transparent", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>{t.label}</button>
          ))}
          {unduh && (
            <button type="button" onClick={unduhBerkas}
              style={{ flex: 1, padding: "11px 6px", borderRadius: 10, border: "none", background: "#C9A84C", color: "#0A1628", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>⬇ Unduh Word</button>
          )}
        </div>
      )}
    </div>
  );
}
