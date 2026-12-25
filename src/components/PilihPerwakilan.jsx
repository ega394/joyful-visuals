/**
 * PilihPerwakilan — konfirmasi kehadiran pimpinan dengan tiga pilihan besar:
 *   ✓ Hadir   ↪ Diwakilkan   ✕ Tidak Hadir
 *
 * "Diwakilkan" membuka lembar dari bawah: "Diwakilkan kepada siapa?" dengan
 * daftar pejabat berukuran besar (satu ketukan memilih, satu ketukan lagi
 * mengirim — mencegah salah ketuk), plus "Pejabat lain" yang bisa diketik.
 * Tombol Kembali perangkat menutup lembar (lib/kembali.js).
 *
 * Untuk Wali Kota, pilihan "Wakil Wali Kota" memakai alur delegasi yang sudah
 * ada (ajudan Wakil diberi kabar untuk mengonfirmasi).
 */
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useTombolKembali } from "../lib/kembali.js";
import { pilihanPerwakilan, useStatusDisposisi } from "../lib/statusDisposisi.js";
import { BATAS_DAFTAR_PENDEK } from "../lib/jenjangPejabat.js";
import DaftarPejabat from "./DaftarPejabat.jsx";


const NAVY = "#0A1628";

/** Tiga tombol kehadiran. `gelap` untuk kartu berlatar gelap. */
export function TigaTombolKehadiran({ onHadir, onTidakHadir, onDiwakilkan, gelap = false, ditekan }) {
  const tombol = (kunci, ikon, label, warna, latar, bingkai, klik) => (
    <button key={kunci} type="button" onClick={(e) => { e.stopPropagation(); klik(); }}
      style={{
        flex: 1, minWidth: 0, minHeight: 60, padding: "8px 4px", borderRadius: 14, cursor: "pointer",
        border: "2px solid " + bingkai, background: ditekan === kunci ? warna : latar,
        color: ditekan === kunci ? "white" : warna, fontFamily: "inherit",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3,
        WebkitTapHighlightColor: "transparent",
      }}>
      <span style={{ fontSize: 18, lineHeight: 1, fontWeight: 900 }}>{ikon}</span>
      <span style={{ fontSize: 14, fontWeight: 800, whiteSpace: "nowrap" }}>{label}</span>
    </button>
  );
  return (
    <div style={{ display: "flex", gap: 8 }}>
      {gelap ? <>
        {tombol("hadir", "✓", "Hadir", "#34D399", "rgba(16,185,129,0.15)", "rgba(52,211,153,0.6)", onHadir)}
        {tombol("diwakilkan", "↪", "Diwakilkan", "#C4B5FD", "rgba(139,92,246,0.15)", "rgba(196,181,253,0.55)", onDiwakilkan)}
        {tombol("tidak_hadir", "✕", "Tidak Hadir", "#FCA5A5", "rgba(239,68,68,0.12)", "rgba(252,165,165,0.55)", onTidakHadir)}
      </> : <>
        {tombol("hadir", "✓", "Hadir", "#047857", "#ECFDF5", "#6EE7B7", onHadir)}
        {tombol("diwakilkan", "↪", "Diwakilkan", "#5B21B6", "#F5F3FF", "#C4B5FD", onDiwakilkan)}
        {tombol("tidak_hadir", "✕", "Tidak Hadir", "#B91C1C", "#FEF2F2", "#FCA5A5", onTidakHadir)}
      </>}
    </div>
  );
}

/**
 * Lembar "Diwakilkan kepada siapa?".
 *   untukWaliKota : tampilkan pilihan Wakil Wali Kota paling atas
 *   onPilih(nama, { keWawali }) : dipanggil saat pimpinan menekan Kirim
 *   subjudul      : pengganti nama acara;  peringatan(nama) : catatan di bawah nama yang diketik
 * Pejabatnya dari Buku Pejabat, dikelompokkan menurut jenjang jabatan.
 */
export function LembarPerwakilan({ ev, untukWaliKota, onPilih, onTutup, subjudul = "", peringatan = null }) {
  const [pilih, setPilih] = useState("");
  const [lain, setLain] = useState("");
  useTombolKembali(onTutup);
  useStatusDisposisi();   // daftar ikut berubah begitu Buku Pejabat termuat

  const panjang = pilihanPerwakilan().length > BATAS_DAFTAR_PENDEK;   // tombol kirim tetap terlihat
  const akhir = pilih === "__lain__" ? lain.trim() : pilih;
  const kirim = () => { if (akhir) onPilih(akhir, { keWawali: akhir === "Wakil Wali Kota" && untukWaliKota }); };

  const tombol = (o) => {
    const aktif = pilih === o.nama;
    return (
      <button key={o.nama} type="button" onClick={() => setPilih(o.nama)} aria-pressed={aktif}
        style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 58, padding: "10px 14px", borderRadius: 14, textAlign: "left", cursor: "pointer", fontFamily: "inherit",
          border: "2px solid " + (aktif ? "#7C3AED" : "#E2E8F0"), background: aktif ? "#F5F3FF" : "white" }}>
        <span style={{ fontSize: 22, width: 28, textAlign: "center", flexShrink: 0 }}>{o.ikon}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: NAVY }}>{o.label || o.nama}</span>
          {o.ket && <span style={{ display: "block", fontSize: 12.5, color: "#64748B", marginTop: 2 }}>{o.ket}</span>}
        </span>
        <span style={{ width: 24, height: 24, borderRadius: 12, flexShrink: 0, border: "2px solid " + (aktif ? "#7C3AED" : "#CBD5E1"), background: aktif ? "#7C3AED" : "white", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900 }}>{aktif ? "✓" : ""}</span>
      </button>
    );
  };

  return createPortal(
    <div onClick={(e) => { e.stopPropagation(); onTutup(); }}
      style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(10,22,40,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-modal="true" aria-label="Diwakilkan kepada siapa?" onClick={(e) => e.stopPropagation()}
        style={{ background: "white", width: "100%", maxWidth: 520, borderRadius: "22px 22px 0 0", padding: "10px 18px", paddingBottom: "max(16px, env(safe-area-inset-bottom))", maxHeight: "92vh", overflowY: "auto", boxShadow: "0 -8px 30px rgba(0,0,0,0.2)" }}>
        <div style={{ width: 44, height: 5, borderRadius: 3, background: "#CBD5E1", margin: "0 auto 14px" }} />
        <div style={{ fontSize: 20, fontWeight: 800, color: NAVY }}>Diwakilkan kepada siapa?</div>
        <div style={{ fontSize: 14, color: "#64748B", marginTop: 4, lineHeight: 1.45 }}>{subjudul || (ev && ev.namaAcara)}</div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "16px 0 12px" }}>
          {untukWaliKota && tombol({ nama: "Wakil Wali Kota", ikon: "👤" })}
          <DaftarPejabat daftar={pilihanPerwakilan()} nilai={pilih} tombol={(nama) => tombol({ nama, ikon: "🏛️" })} />
          {tombol({ nama: "__lain__", label: "Pejabat lain…", ikon: "✏️" })}
        </div>
        {pilih === "__lain__" && (
          <input autoFocus value={lain} onChange={(e) => setLain(e.target.value.slice(0, 120))} placeholder="Ketik nama atau jabatan pejabat…"
            style={{ width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: 12, border: "2px solid #C4B5FD", fontSize: 16, fontFamily: "inherit", marginBottom: 12 }} />
        )}

        {pilih === "__lain__" && peringatan && akhir && <div style={{ marginBottom: 12 }}>{peringatan(akhir)}</div>}

        <div style={panjang ? { position: "sticky", bottom: "calc(-1 * max(16px, env(safe-area-inset-bottom)))", margin: "0 -18px", padding: "8px 18px", paddingBottom: "max(16px, env(safe-area-inset-bottom))", marginBottom: "calc(-1 * max(16px, env(safe-area-inset-bottom)))", background: "white", boxShadow: "0 -10px 12px -8px rgba(10,22,40,0.12)" } : undefined}>
        <button type="button" onClick={kirim} disabled={!akhir}
          style={{ width: "100%", minHeight: 56, borderRadius: 14, border: "none", fontSize: 16, fontWeight: 800, fontFamily: "inherit", cursor: akhir ? "pointer" : "default",
            background: akhir ? "linear-gradient(135deg,#7C3AED,#6D28D9)" : "#E2E8F0", color: akhir ? "white" : "#94A3B8" }}>
          {akhir ? "Wakilkan kepada " + akhir : "Pilih yang mewakili"}
        </button>
        <button type="button" onClick={onTutup}
          style={{ width: "100%", minHeight: 48, marginTop: 8, borderRadius: 14, border: "none", background: "none", color: "#64748B", fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
          Batal
        </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Patch data agenda untuk satu pilihan kehadiran. sisi: "wk" | "wwk". */
export function patchKehadiran(sisi, pilihan, oleh, nama = "", keWawali = false) {
  if (sisi === "wk") {
    if (pilihan === null) return { statusWK: null, statusWK_by: null, delegasiKeWWK: false, perwakilanWK: "" };
    if (pilihan === "diwakilkan") return keWawali
      ? { statusWK: "diwakilkan", delegasiKeWWK: true, perwakilanWK: "", statusWK_by: oleh }
      : { statusWK: "diwakilkan", delegasiKeWWK: false, perwakilanWK: nama, statusWK_by: oleh };
    return { statusWK: pilihan, delegasiKeWWK: false, perwakilanWK: "", statusWK_by: oleh };
  }
  if (pilihan === null) return { statusWWK: null, statusWWK_by: null, perwakilanWWK: "", delegasiWWKJajaran: false };
  if (pilihan === "diwakilkan") return { statusWWK: "diwakilkan", perwakilanWWK: nama, delegasiWWKJajaran: true, statusWWK_by: oleh };
  return { statusWWK: pilihan, perwakilanWWK: "", delegasiWWKJajaran: false, statusWWK_by: oleh };
}

/** Nama yang mewakili, atau "" bila belum diisi. */
export function namaPerwakilan(ev, sisi) {
  if (sisi === "wk") return ev.delegasiKeWWK ? "Wakil Wali Kota" : (ev.perwakilanWK || "");
  return ev.perwakilanWWK || "";
}

/**
 * Konfirmasi kehadiran lengkap — dipakai pimpinan dan ajudan di semua tampilan.
 * Belum ada status: tiga tombol. Sudah ada: lencana + tombol Ubah.
 *   sisi   : "wk" | "wwk"         oleh : nilai statusXX_by ("walikota" | "ajudan" | ...)
 *   saya   : lencana "Saya hadir" (akun pimpinan sendiri)
 *   onDelegasiWWK(ev) : kabari ajudan Wakil saat Wali Kota diwakilkan Wakil Wali Kota
 */
export function KonfirmasiKehadiran({ ev, sisi, oleh, upd, showT, onDelegasiWWK, gelap = false, saya = false, pesan = "" }) {
  const [lembar, setLembar] = useState(false);
  const st = sisi === "wk" ? ev.statusWK : ev.statusWWK;
  const wakil = namaPerwakilan(ev, sisi);

  const tetapkan = (s) => {
    upd(ev.id, patchKehadiran(sisi, s, oleh));
    showT((pesan ? pesan + ": " : "") + (s === "hadir" ? "Hadir ✓" : "Tidak hadir"));
  };
  const wakilkan = (nama, { keWawali }) => {
    setLembar(false);
    upd(ev.id, patchKehadiran(sisi, "diwakilkan", oleh, nama, keWawali));
    if (keWawali && onDelegasiWWK) onDelegasiWWK(ev);
    showT((pesan ? pesan + ": " : "") + "Diwakilkan kepada " + nama);
  };

  if (st) {
    const w = st === "hadir" ? { bg: "#ECFDF5", bd: "#6EE7B7", c: "#047857", i: "✓", t: saya ? "Saya hadir" : "Hadir" }
      : st === "tidak_hadir" ? { bg: "#FEF2F2", bd: "#FCA5A5", c: "#B91C1C", i: "✕", t: "Tidak hadir" }
      : { bg: "#F5F3FF", bd: "#C4B5FD", c: "#5B21B6", i: "↪", t: "Diwakilkan" };
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 14,
          background: gelap ? "rgba(255,255,255,0.08)" : w.bg, border: "1.5px solid " + w.bd }}>
          <span style={{ fontSize: 18, fontWeight: 900, color: gelap ? w.bd : w.c, flexShrink: 0 }}>{w.i}</span>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: gelap ? "white" : w.c }}>{w.t}</span>
            {st === "diwakilkan" && (
              <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: gelap ? "#DDD6FE" : "#4C1D95", marginTop: 1 }}>
                {wakil ? "oleh " + wakil : "Nama yang mewakili belum diisi"}
              </span>
            )}
          </span>
        </div>
        <button type="button" onClick={(e) => { e.stopPropagation(); upd(ev.id, patchKehadiran(sisi, null, oleh)); }}
          style={{ flexShrink: 0, minHeight: 44, padding: "0 16px", borderRadius: 22, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
            background: gelap ? "rgba(255,255,255,0.12)" : "#F1F5F9", color: gelap ? "white" : "#475569" }}>
          Ubah
        </button>
      </div>
    );
  }
  return (
    <>
      <TigaTombolKehadiran gelap={gelap} onHadir={() => tetapkan("hadir")} onTidakHadir={() => tetapkan("tidak_hadir")} onDiwakilkan={() => setLembar(true)} />
      {lembar && <LembarPerwakilan ev={ev} untukWaliKota={sisi === "wk"} onPilih={wakilkan} onTutup={() => setLembar(false)} />}
    </>
  );
}
