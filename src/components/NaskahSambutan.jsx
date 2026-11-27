/**
 * NaskahSambutan — satu cara membuka naskah sambutan di seluruh aplikasi.
 *
 * Dulu naskah muncul di belasan tempat dengan rupa dan perilaku berbeda
 * (kotak hijau "Naskah Sambutan Tersedia" dengan dua tombol besar, chip ungu
 * "🎤 Sambutan", tombol "📝 Lihat Sambutan", lencana "Ada Naskah" yang tidak
 * bisa diketuk). Hampir semuanya membuka PDF lewat window.open(_blank), yang
 * di PWA melempar pengguna keluar dari aplikasi tanpa jalan kembali.
 *
 * Kini ada dua bentuk tombol, satu pembaca:
 *   <TombolNaskah varian="chip"  /> pil kecil di baris lencana kartu
 *   <TombolNaskah varian="baris" /> baris selebar kartu (ikon, judul, berkas, panah)
 * Keduanya sederhana dan netral: kata benda yang jelas ("Naskah sambutan"),
 * ikon berkas, dan panah › yang menandakan "ketuk untuk membuka" — pola yang
 * dikenal dari lampiran Gmail, Google Kalender, dan daftar Berkas di iPhone.
 *
 * Pembaca membuka layar penuh (pdf.js, andal di iPhone) dengan panah Kembali;
 * tombol Kembali perangkat dan geser-dari-tepi menutupnya (lib/kembali.js).
 */
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { JendelaPdf, BilahAtas } from "./PratinjauPdf.jsx";
import { useTombolKembali } from "../lib/kembali.js";

const UNGU = "#6D28D9";

const IkonBerkas = ({ ukuran = 16 }) => (
  <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h6" />
  </svg>
);
const Panah = ({ ukuran = 14 }) => (
  <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

const namaPdf = (ev) => {
  const n = (ev && ev.sambutanNama) || "naskah-sambutan.pdf";
  return /\.pdf$/i.test(n) ? n : n + ".pdf";
};

/** Layar penuh: mengunduh berkas, lalu menampilkannya. */
export function PembacaNaskah({ ev, onTutup, showT }) {
  const [blob, setBlob] = useState(null);
  const [galat, setGalat] = useState("");
  const [ulang, setUlang] = useState(0);
  useTombolKembali(onTutup);

  useEffect(() => {
    let batal = false;
    setGalat(""); setBlob(null);
    (async () => {
      try {
        const r = await fetch(ev.sambutanFile);
        if (!r.ok) throw new Error("berkas tidak terbuka (kode " + r.status + ")");
        const b = await r.blob();
        if (!batal) setBlob(b.type === "application/pdf" ? b : new Blob([b], { type: "application/pdf" }));
      } catch (e) {
        if (!batal) setGalat(e.message || "gagal memuat");
      }
    })();
    return () => { batal = true; };
  }, [ev.sambutanFile, ulang]);

  const diHp = typeof window !== "undefined" && window.innerWidth < 768;
  const docx = ev.sambutanDocx && !String(ev.sambutanDocx).startsWith("blob:")
    ? [{ label: "📝 DOCX", onClick: () => { const a = document.createElement("a"); a.href = ev.sambutanDocx; a.download = ev.sambutanDocxNama || "naskah.docx"; document.body.appendChild(a); a.click(); a.remove(); } }]
    : [];

  // Klik di dalam pembaca tidak boleh "menembus" ke kartu di bawahnya
  // (peristiwa React merambat lewat portal ke komponen induk).
  const pembungkus = (anak) => <div onClick={(e) => e.stopPropagation()}>{anak}</div>;

  if (blob) {
    return pembungkus(
      <JendelaPdf blob={blob} nama={namaPdf(ev)} judul="Naskah Sambutan" subjudul={ev.namaAcara}
        tambahan={docx} diHp={diHp} showT={showT} onTutup={onTutup} kelolaRiwayat={false} />
    );
  }
  return pembungkus(
    <div role="dialog" aria-modal="true" aria-label="Naskah Sambutan"
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#3B3E41", display: "flex", flexDirection: "column" }}>
      <BilahAtas judul="Naskah Sambutan" subjudul={ev.namaAcara} onKembali={onTutup} />
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", color: "white" }}>
        {galat ? (
          <div style={{ maxWidth: 320 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>Naskah belum bisa dibuka</div>
            <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 16, lineHeight: 1.5 }}>{galat}. Periksa sambungan internet, lalu coba lagi.</div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <button onClick={() => setUlang((n) => n + 1)} style={{ padding: "10px 18px", borderRadius: 10, border: "none", background: "#C9A84C", color: "#0A1628", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Coba lagi</button>
              <a href={ev.sambutanFile} target="_blank" rel="noopener noreferrer" style={{ padding: "10px 18px", borderRadius: 10, border: "1.5px solid rgba(255,255,255,.4)", color: "white", fontWeight: 700, fontSize: 13, textDecoration: "none" }}>Buka di peramban</a>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 13, opacity: 0.8 }}>
            <div style={{ width: 28, height: 28, margin: "0 auto 10px", border: "3px solid rgba(255,255,255,.25)", borderTopColor: "#C9A84C", borderRadius: "50%", animation: "prokopim-spin 0.9s linear infinite" }} />
            Memuat naskah…
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Tombol pembuka naskah. Tidak tampil sama sekali bila naskah belum ada.
 *   varian "chip"  : pil kecil, untuk baris lencana di kartu
 *   varian "baris" : baris selebar kontainer, untuk bagian rincian
 */
export function TombolNaskah({ ev, varian = "baris", showT, gelap = false }) {
  const [buka, setBuka] = useState(false);
  if (!ev || !ev.sambutanFile) return null;

  const klik = (e) => { e.stopPropagation(); setBuka(true); };
  const pembaca = buka && createPortal(<PembacaNaskah ev={ev} showT={showT} onTutup={() => setBuka(false)} />, document.body);

  if (varian === "chip") {
    // Tombolnya setinggi 44px (sasaran ketuk), yang tampak hanya pil di dalamnya.
    return (
      <>
        <button type="button" onClick={klik} aria-label="Buka naskah sambutan"
          style={{ background: "none", border: "none", padding: "8px 2px", margin: "-8px 0", cursor: "pointer", display: "inline-flex", alignItems: "center", fontFamily: "inherit" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 8px 4px 9px", borderRadius: 999,
            border: gelap ? "1px solid rgba(255,255,255,.3)" : "1px solid #CBD5E1",
            background: gelap ? "rgba(255,255,255,.1)" : "white",
            color: gelap ? "rgba(255,255,255,.92)" : "#334155", fontSize: 12, fontWeight: 600, lineHeight: 1.2 }}>
            <span style={{ color: gelap ? "#E8C86A" : UNGU, display: "inline-flex" }}><IkonBerkas ukuran={14} /></span>
            Naskah
            <span style={{ color: gelap ? "rgba(255,255,255,.55)" : "#94A3B8", display: "inline-flex" }}><Panah ukuran={12} /></span>
          </span>
        </button>
        {pembaca}
      </>
    );
  }

  return (
    <>
      <button type="button" onClick={klik} aria-label="Buka naskah sambutan"
        style={{ width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 11, padding: "8px 12px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, background: "#F5F3FF", color: UNGU, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <IkonBerkas ukuran={18} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "#0F172A" }}>Naskah sambutan</span>
          <span style={{ display: "block", fontSize: 12, color: "#64748B", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {ev.sambutanSah ? "✓ Disahkan" : "PDF"}{ev.sambutanNama ? " · " + ev.sambutanNama : ""}
          </span>
        </span>
        <span style={{ color: "#94A3B8", display: "flex", flexShrink: 0 }}><Panah ukuran={18} /></span>
      </button>
      {pembaca}
    </>
  );
}
