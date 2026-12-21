import React, { useState } from "react";
import { arsipBatal, bolehPulih } from "../lib/jadwalBatal.js";
import { hariIniWita } from "../lib/plh.js";
import { fmtJamDuaZona } from "../lib/zona.js";

/**
 * Arsip jadwal yang pembatalannya disetujui — di tab "Batal Tayang" Kabag dan
 * Kasubbag. Dimuat hanya bila dibuka. Kabag dapat mengembalikannya ke antrian
 * persetujuan selama acaranya belum lewat.
 */
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (s) => { const [y, m, d] = String(s || "").split("-").map(Number); return d ? `${d} ${BULAN[m - 1]} ${y}` : "—"; };
const waktu = (iso) => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const w = new Date(t + 8 * 3600000).toISOString();
  return `${tgl(w.slice(0, 10))}, ${w.slice(11, 16).replace(":", ".")} WITA`;
};
const PER_HALAMAN = 20;

export default function ArsipBatal({ muat, pulih, nama, Riwayat }) {
  const [rows, setRows] = useState(null);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [cari, setCari] = useState("");
  const [batas, setBatas] = useState(PER_HALAMAN);
  const [buka, setBuka] = useState(null);

  const ambil = async () => {
    setSibuk(true); setGalat("");
    try { setRows((await muat()) || []); }
    catch { setGalat("Arsip belum dapat dimuat. Periksa koneksi, lalu coba lagi."); }
    setSibuk(false);
  };
  const daftar = arsipBatal(rows, cari);
  const hariIni = hariIniWita();
  const tombol = { padding: "8px 14px", borderRadius: 9, border: "1.5px solid #CBD5E1", background: "white", color: "#334155", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };

  return (
    <div style={{ marginTop: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#475569", marginRight: "auto" }}>🗄️ Arsip jadwal dibatalkan{rows ? ` (${daftar.length})` : ""}</div>
        <button type="button" disabled={sibuk} onClick={rows ? () => { setRows(null); setCari(""); setBatas(PER_HALAMAN); } : ambil} style={tombol}>
          {sibuk ? "Memuat…" : rows ? "Tutup" : "Buka arsip"}
        </button>
      </div>
      {galat && <div role="alert" style={{ fontSize: 12, color: "#B91C1C", marginBottom: 8 }}>{galat}</div>}
      {rows && <>
        <input value={cari} onChange={(e) => { setCari(e.target.value); setBatas(PER_HALAMAN); }} placeholder="Cari nama acara, penyelenggara, atau alasan" aria-label="Cari arsip"
          style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: "1.5px solid #E2E8F0", fontSize: 16, marginBottom: 10, fontFamily: "inherit" }} />
        {!daftar.length && <div style={{ textAlign: "center", padding: "22px 12px", color: "#64748B", fontSize: 13 }}>{cari ? "Tidak ada yang cocok." : "Belum ada jadwal yang dibatalkan."}</div>}
        {daftar.slice(0, batas).map((ev) => {
          const b = ev.dibatalkan || {};
          return (
            <div key={ev.id} style={{ background: "white", border: "1.5px solid #E2E8F0", borderRadius: 12, padding: "12px 14px", marginBottom: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#334155" }}>{ev.namaAcara || "(tanpa nama acara)"}</div>
              <div style={{ fontSize: 12.5, color: "#64748B", marginTop: 2 }}>📅 {tgl(ev.tanggal)} · {fmtJamDuaZona(ev)}{ev.lokasi ? ` · ${ev.lokasi}` : ""}</div>
              <div style={{ fontSize: 12.5, color: "#475569", marginTop: 6, lineHeight: 1.55 }}>
                <b>Alasan:</b> {b.alasan || "tidak dicatat"}<br />
                Diajukan {b.diajukan ? nama(b.diajukan) : "—"} · disetujui {b.oleh ? nama(b.oleh) : "—"}, {waktu(b.pada)}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                <button type="button" onClick={() => setBuka(buka === ev.id ? null : ev.id)} style={tombol}>{buka === ev.id ? "Tutup riwayat" : "Lihat riwayat"}</button>
                {pulih && bolehPulih(ev, hariIni) && (
                  <button type="button" onClick={() => pulih(ev, () => setRows((r) => (r || []).filter((x) => x.id !== ev.id)))} style={{ ...tombol, borderColor: "#1D4ED8", color: "#1D4ED8" }}>Pulihkan ke antrian</button>
                )}
              </div>
              {buka === ev.id && <div style={{ marginTop: 10 }}><Riwayat ev={ev} /></div>}
            </div>
          );
        })}
        {daftar.length > batas && <button type="button" onClick={() => setBatas((n) => n + PER_HALAMAN)} style={{ ...tombol, width: "100%" }}>Tampilkan {Math.min(PER_HALAMAN, daftar.length - batas)} lagi</button>}
      </>}
    </div>
  );
}
