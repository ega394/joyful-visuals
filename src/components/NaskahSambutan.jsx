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
import { LayarWord } from "./PratinjauWord.jsx";
import { useTombolKembali } from "../lib/kembali.js";
import { getPenggunaSesi } from "../roomAuth.js";
import { statusNaskah, naskahTerlihat, timNaskah, bolehUnduhNaskah, STATUS, LABEL_STATUS } from "../lib/naskah.js";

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

/**
 * Layar penuh pembaca berkas: PDF (pdf.js), gambar, atau Word (.docx, lewat
 * PratinjauWord). Berkas lain (mis. .doc lama) diunduh langsung oleh pemanggil.
 */
export function PembacaBerkas(props) {
  if (props.jenis === "word") {
    return <LayarWord sumber={props.url} nama={props.nama} judul={props.judul} subjudul={props.subjudul} unduh={props.unduh !== false} onTutup={props.onTutup} />;
  }
  return <PembacaBerkasInti {...props} />;
}

function PembacaBerkasInti({ url, nama, judul, subjudul, jenis = "pdf", tambahan = [], onTutup, showT, unduh = true, ketUnduh = "" }) {
  const [blob, setBlob] = useState(null);
  const [galat, setGalat] = useState("");
  const [ulang, setUlang] = useState(0);
  useTombolKembali(onTutup);

  useEffect(() => {
    let batal = false;
    setGalat(""); setBlob(null);
    (async () => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error("berkas tidak terbuka (kode " + r.status + ")");
        const b = await r.blob();
        if (!batal) setBlob(jenis === "pdf" && b.type !== "application/pdf" ? new Blob([b], { type: "application/pdf" }) : b);
      } catch (e) {
        if (!batal) setGalat(e.message || "gagal memuat");
      }
    })();
    return () => { batal = true; };
  }, [url, jenis, ulang]);

  const diHp = typeof window !== "undefined" && window.innerWidth < 768;
  // Klik di dalam pembaca tidak boleh "menembus" ke kartu di bawahnya
  // (peristiwa React merambat lewat portal ke komponen induk).
  const pembungkus = (anak) => <div onClick={(e) => e.stopPropagation()}>{anak}</div>;

  if (blob && jenis === "pdf") {
    return pembungkus(
      <JendelaPdf blob={blob} nama={nama} judul={judul} subjudul={subjudul}
        tambahan={tambahan} diHp={diHp} showT={showT} onTutup={onTutup} kelolaRiwayat={false} unduh={unduh} ketUnduh={ketUnduh} />
    );
  }
  if (blob && jenis === "gambar") {
    return pembungkus(<LayarGambar blob={blob} nama={nama} judul={judul} subjudul={subjudul} onTutup={onTutup} />);
  }
  return pembungkus(
    <div role="dialog" aria-modal="true" aria-label={judul}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#3B3E41", display: "flex", flexDirection: "column" }}>
      <BilahAtas judul={judul} subjudul={subjudul} onKembali={onTutup} />
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", color: "white" }}>
        {galat ? (
          <div style={{ maxWidth: 320 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>Berkas belum bisa dibuka</div>
            <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 16, lineHeight: 1.5 }}>{galat}. Periksa sambungan internet, lalu coba lagi.</div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <button onClick={() => setUlang((n) => n + 1)} style={{ padding: "10px 18px", borderRadius: 10, border: "none", background: "#C9A84C", color: "#0A1628", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Coba lagi</button>
              <a href={url} target="_blank" rel="noopener noreferrer" style={{ padding: "10px 18px", borderRadius: 10, border: "1.5px solid rgba(255,255,255,.4)", color: "white", fontWeight: 700, fontSize: 13, textDecoration: "none" }}>Buka di peramban</a>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 13, opacity: 0.8 }}>
            <div style={{ width: 28, height: 28, margin: "0 auto 10px", border: "3px solid rgba(255,255,255,.25)", borderTopColor: "#C9A84C", borderRadius: "50%", animation: "prokopim-spin 0.9s linear infinite" }} />
            Memuat…
          </div>
        )}
      </div>
    </div>
  );
}

/** Gambar layar penuh dengan panah Kembali dan tombol Unduh. */
function LayarGambar({ blob, nama, judul, subjudul, onTutup }) {
  const [src, setSrc] = useState("");
  useEffect(() => { const u = URL.createObjectURL(blob); setSrc(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return (
    <div role="dialog" aria-modal="true" aria-label={judul}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#111", display: "flex", flexDirection: "column" }}>
      <BilahAtas judul={judul} subjudul={subjudul} onKembali={onTutup} />
      <div style={{ flex: 1, overflow: "auto", WebkitOverflowScrolling: "touch", display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
        {src && <img src={src} alt={nama} style={{ maxWidth: "100%", height: "auto", display: "block" }} />}
      </div>
      <div style={{ display: "flex", gap: 8, padding: "10px 12px", paddingBottom: "max(10px, env(safe-area-inset-bottom))", background: "#0A1628" }}>
        <a href={src} download={nama} style={{ flex: 1, textAlign: "center", padding: "11px 6px", borderRadius: 10, background: "#C9A84C", color: "#0A1628", fontWeight: 800, fontSize: 13, textDecoration: "none" }}>⬇ Unduh</a>
      </div>
    </div>
  );
}

/** Naskah sambutan di layar penuh. */
export function PembacaNaskah({ ev, onTutup, showT }) {
  const [word, setWord] = useState(false);
  const st = statusNaskah(ev);
  // Unduh, bagikan, dan Word: siapa pun yang berhak mengakses naskahnya (lib/naskah.js).
  const unduh = bolehUnduhNaskah(getPenggunaSesi(), ev);
  const adaWord = unduh && ev.sambutanDocx && !String(ev.sambutanDocx).startsWith("blob:");
  const bukanFinal = st !== STATUS.SAH && st !== STATUS.LAMA;
  const judul = bukanFinal ? "Naskah Sambutan · " + LABEL_STATUS[st] : "Naskah Sambutan";
  // Tampilan Word dibuka di atas PDF; Kembali dari Word kembali ke PDF.
  return (
    <>
      <PembacaBerkas url={ev.sambutanFile} nama={namaPdf(ev)} jenis="pdf" judul={judul}
        subjudul={ev.namaAcara} tambahan={adaWord ? [{ label: "📝 Tampilan Word", onClick: () => setWord(true) }] : []}
        showT={showT} onTutup={onTutup} unduh={unduh} />
      {word && <LayarWord sumber={ev.sambutanDocx} nama={ev.sambutanDocxNama || "naskah.docx"} judul={judul + " · Word"} subjudul={ev.namaAcara} onTutup={() => setWord(false)} />}
    </>
  );
}

/**
 * Jenis berkas untuk pembaca: dari jenis data-URL bila ada, selain itu dari
 * nama berkas (atau jalur URL-nya).
 */
export const jenisBerkas = (nama, url) => {
  const u = String(url || "");
  if (u.startsWith("data:image/")) return "gambar";
  if (u.startsWith("data:application/pdf")) return "pdf";
  return jenisLampiran(nama || u.split("?")[0]);
};

/**
 * Tombol pembuka berkas (mis. undangan) di pembaca layar penuh dengan tombol
 * Kembali — pengganti <a target="_blank"> yang di PWA melempar pengguna keluar
 * aplikasi. Berkas yang tidak dapat ditampilkan (bukan PDF/gambar) dibuka
 * seperti biasa.
 */
export function TombolBerkas({ url, nama, judul, subjudul, style, children, onBuka, ariaLabel, showT }) {
  const [buka, setBuka] = useState(false);
  if (!url) return null;
  const jenis = jenisBerkas(nama, url);
  const klik = (e) => {
    e.stopPropagation();
    if (onBuka) onBuka();
    if (jenis === "lain") { window.open(url, "_blank", "noopener"); return; }
    setBuka(true);
  };
  return (
    <>
      <button type="button" onClick={klik} aria-label={ariaLabel} style={{ fontFamily: "inherit", cursor: "pointer", ...style }}>{children}</button>
      {buka && createPortal(
        <PembacaBerkas url={url} nama={nama || "berkas"} jenis={jenis} judul={judul} subjudul={subjudul} showT={showT} onTutup={() => setBuka(false)} />,
        document.body)}
    </>
  );
}

/** Jenis berkas lampiran menurut namanya: pdf | gambar | word (.docx) | lain. */
export const jenisLampiran = (nama) => {
  const n = String(nama || "").toLowerCase();
  if (/\.pdf$/.test(n)) return "pdf";
  if (/\.docx$/.test(n)) return "word";
  if (/\.(png|jpe?g|webp|gif|heic)$/.test(n)) return "gambar";
  return "lain";
};

const IkonSurat = ({ ukuran = 14 }) => (
  <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />
  </svg>
);

// Tombol pil di kartu: sasaran ketuk sedikit lebih besar daripada pil yang tampak.
const GAYA_TOMBOL_PIL = { background: "none", border: "none", padding: "8px 2px", margin: "-8px 0", cursor: "pointer", display: "inline-flex", alignItems: "center", fontFamily: "inherit", maxWidth: "100%", minWidth: 0, flex: "0 1 auto" };

/**
 * Pil netral di kartu: ikon berwarna, label, keterangan opsional, panah.
 * ringkas: tanpa panah dan sedikit lebih rapat — dipakai saat dua pil sebaris.
 */
function PilKartu({ ikon, warnaIkon, label, tambahan, gelap, ringkas = false, besar = null }) {
  // besar = { latar, bingkai, teks } : versi pimpinan — huruf lebih besar, berwarna lembut,
  // supaya jelas terlihat sebagai tombol bagi pengguna yang tidak terbiasa digital.
  if (besar) {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: ringkas ? 6 : 7, padding: ringkas ? "8px 11px 8px 10px" : "8px 14px 8px 12px", borderRadius: 999, maxWidth: "100%", minWidth: 0, boxSizing: "border-box",
        border: gelap ? "1.5px solid rgba(255,255,255,.45)" : "1.5px solid " + besar.bingkai,
        background: gelap ? "rgba(255,255,255,.16)" : besar.latar,
        color: gelap ? "white" : besar.teks, fontSize: 14.5, fontWeight: 700, lineHeight: 1.2, whiteSpace: "nowrap" }}>
        <span style={{ color: gelap ? "#F5D98B" : warnaIkon, display: "inline-flex", flexShrink: 0 }}>{ikon}</span>
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
        {tambahan}
        {!ringkas && <span style={{ display: "inline-flex", flexShrink: 0, opacity: 0.6 }}><Panah ukuran={14} /></span>}
      </span>
    );
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: ringkas ? 4 : 5, padding: ringkas ? "0 10px 0 9px" : "0 11px 0 12px", minHeight: 40, borderRadius: 999, maxWidth: "100%", minWidth: 0, boxSizing: "border-box",
      border: gelap ? "1px solid rgba(255,255,255,.3)" : "1px solid #CBD5E1",
      background: gelap ? "rgba(255,255,255,.1)" : "white",
      color: gelap ? "rgba(255,255,255,.92)" : "#334155", fontSize: 13, fontWeight: 600, lineHeight: 1.2, whiteSpace: "nowrap" }}>
      <span style={{ color: gelap ? "#E8C86A" : warnaIkon, display: "inline-flex", flexShrink: 0 }}>{ikon}</span>
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      {tambahan}
      {!ringkas && <span style={{ color: gelap ? "rgba(255,255,255,.55)" : "#94A3B8", display: "inline-flex", flexShrink: 0 }}><Panah ukuran={12} /></span>}
    </span>
  );
}

const WARNA_STATUS = { draf: "#64748B", diajukan: "#1D4ED8", perbaikan: "#B45309" };

/** Akun pimpinan (Wali Kota / Wakil) mendapat pil yang lebih besar. */
const akunPimpinan = () => { const u = getPenggunaSesi(); return !!u && ["walikota", "wakilwalikota"].includes(u.role); };
const BESAR_SAMBUTAN = { latar: "#F5F3FF", bingkai: "#DDD6FE", teks: "#4C1D95" };
const BESAR_UNDANGAN = { latar: "#EFF6FF", bingkai: "#BFDBFE", teks: "#1E3A8A" };
const SINGKAT_STATUS = { draf: "Draf", diajukan: "Diperiksa", perbaikan: "Perbaikan" };

/**
 * Tombol pembuka naskah. Tidak tampil sama sekali bila naskah belum ada ATAU
 * pengguna belum berhak melihatnya (draf, yang sedang diperiksa, dan yang perlu
 * perbaikan hanya terlihat oleh tim naskah — lib/naskah.js).
 *   varian "chip"  : pil kecil, untuk baris lencana di kartu
 *   varian "baris" : baris selebar kontainer, untuk bagian rincian
 *   jarak          : gaya pembungkus (margin) — hanya dipasang bila tombol tampil
 * Tim naskah juga melihat tahap naskahnya (Draf / Diperiksa / Perbaikan).
 */
export function TombolNaskah({ ev, varian = "baris", showT, gelap = false, jarak, ringkas = false }) {
  const [buka, setBuka] = useState(false);
  const pengguna = getPenggunaSesi();
  if (!ev || !naskahTerlihat(ev, pengguna)) return null;

  const st = statusNaskah(ev);
  const tahap = timNaskah(pengguna, ev) && SINGKAT_STATUS[st] ? st : null;

  const klik = (e) => { e.stopPropagation(); setBuka(true); };
  const pembaca = buka && createPortal(<PembacaNaskah ev={ev} showT={showT} onTutup={() => setBuka(false)} />, document.body);
  const bungkus = (anak) => (jarak ? <div style={jarak}>{anak}</div> : anak);

  if (varian === "chip") {
    return bungkus(
      <>
        <button type="button" onClick={klik} aria-label="Buka naskah sambutan" style={GAYA_TOMBOL_PIL}>
          <PilKartu gelap={gelap} ringkas={ringkas} besar={akunPimpinan() ? BESAR_SAMBUTAN : null} ikon={<IkonBerkas ukuran={akunPimpinan() ? 17 : 14} />} warnaIkon={UNGU} label="Sambutan"
            tambahan={tahap && <span style={{ color: gelap ? "#F5D98B" : WARNA_STATUS[tahap], fontWeight: 700, flexShrink: 0 }}>· {SINGKAT_STATUS[tahap]}</span>} />
        </button>
        {pembaca}
      </>
    );
  }

  // Kartu pimpinan: tautan teks di bawah status kehadiran.
  if (varian === "teks") {
    return bungkus(
      <>
        <button type="button" onClick={klik} aria-label="Buka naskah sambutan"
          style={{ display: "block", minHeight: 44, textAlign: "left", margin: "-6px 0 -12px -8px", padding: "0 8px", border: "none", background: "none", color: "#5B21B6", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700 }}>📄 Baca sambutan</button>
        {pembaca}
      </>
    );
  }

  const keterangan = tahap ? LABEL_STATUS[tahap] : st === STATUS.SAH ? "✓ Disahkan" : "PDF";
  return bungkus(
    <>
      <button type="button" onClick={klik} aria-label="Buka naskah sambutan"
        style={{ width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 11, padding: "8px 12px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, background: "#F5F3FF", color: UNGU, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <IkonBerkas ukuran={18} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "#0F172A" }}>Naskah sambutan</span>
          <span style={{ display: "block", fontSize: 12, color: tahap ? WARNA_STATUS[tahap] : "#64748B", fontWeight: tahap ? 700 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {keterangan}{ev.sambutanNama ? " · " + ev.sambutanNama : ""}
          </span>
        </span>
        <span style={{ color: "#94A3B8", display: "flex", flexShrink: 0 }}><Panah ukuran={18} /></span>
      </button>
      {pembaca}
    </>
  );
}

/**
 * Pil "Undangan" di kartu: membuka berkas undangan di pembaca layar penuh tanpa
 * membuka rincian kartu. Tampil bagi siapa pun yang melihat agendanya.
 */
export function TombolUndangan({ ev, gelap = false, showT, ringkas = false }) {
  if (!ev || !ev.undanganFile) return null;
  return (
    <TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara}
      ariaLabel="Buka undangan" style={GAYA_TOMBOL_PIL} showT={showT}>
      <PilKartu gelap={gelap} ringkas={ringkas} besar={akunPimpinan() ? BESAR_UNDANGAN : null} ikon={<IkonSurat ukuran={akunPimpinan() ? 17 : 14} />} warnaIkon="#1D4ED8" label="Undangan" />
    </TombolBerkas>
  );
}

/**
 * Baris pil di kartu agenda: Undangan lalu Naskah sambutan. Tidak dirender sama
 * sekali bila keduanya tidak ada (supaya tidak menyisakan jarak kosong).
 */
export function PilBerkasKartu({ ev, jarak, gelap = false, showT }) {
  const adaUndangan = !!(ev && ev.undanganFile);
  const adaNaskah = !!ev && naskahTerlihat(ev, getPenggunaSesi());
  if (!adaUndangan && !adaNaskah) return null;
  // Bila keduanya ada, pil diringkas (tanpa panah) agar label tetap utuh. Pil
  // pimpinan lebih besar: di kartu yang sempit ia turun baris, bukan terpotong.
  const ringkas = adaUndangan && adaNaskah;
  const pimpinan = akunPimpinan();
  return (
    <div style={{ display: "flex", flexWrap: pimpinan ? "wrap" : "nowrap", alignItems: "center", gap: pimpinan ? "10px 6px" : 6, minWidth: 0, ...jarak }}>
      <TombolUndangan ev={ev} gelap={gelap} showT={showT} ringkas={ringkas} />
      <TombolNaskah ev={ev} varian="chip" gelap={gelap} showT={showT} ringkas={ringkas} />
    </div>
  );
}
