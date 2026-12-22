import React, { useEffect, useState } from "react";

/**
 * Keadaan arsip Google Drive kantor (docs/arsip-drive): kapan berkas terakhir
 * disalin dan kapan cadangan data terakhir dibuat. Aplikasi hanya menampilkan;
 * yang bekerja adalah skrip di akun Google kantor.
 */
const HARI = 86400000;
const BATAS = { berkas: 3, cadangan: 10 };   // hari tanpa keberhasilan sebelum ditandai merah

export function keadaanArsip(b, jenis, sekarang = Date.now()) {
  const t = Date.parse(b?.berhasil || "");
  if (Number.isNaN(t)) return b?.galat ? "gagal" : "belum";
  if (sekarang - t > BATAS[jenis] * HARI) return "telat";
  return b.gagal > 0 ? "sebagian" : "baik";
}

const waktu = (iso) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) + " WITA";

function Baris({ label, b, jenis, rincian }) {
  const k = keadaanArsip(b, jenis);
  const warna = k === "baik" ? "#047857" : k === "belum" ? "#64748B" : k === "sebagian" ? "#B45309" : "#B91C1C";
  return (
    <div style={{ padding: "8px 0", borderTop: "1px solid #E2E8F0", fontSize: 12.5, lineHeight: 1.55 }}>
      <div style={{ display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
        <b style={{ color: "#0A1628" }}>{label}</b>
        <span style={{ color: warna, fontWeight: 700 }}>{b?.berhasil ? waktu(b.berhasil) : "Belum pernah berhasil"}</span>
      </div>
      {b?.berhasil && <div style={{ color: "#64748B" }}>{rincian(b)}</div>}
      {k === "telat" && <div style={{ color: warna }}>Sudah lebih dari {BATAS[jenis]} hari. Periksa menu Eksekusi di script.google.com.</div>}
      {b?.galat && <div style={{ color: "#B91C1C" }}>Percobaan terakhir gagal, {waktu(b.galat.pada)}: {b.galat.pesan}</div>}
    </div>
  );
}

export default function ArsipDrive({ ambil }) {
  const [d, setD] = useState(null);
  const [galat, setGalat] = useState(false);
  useEffect(() => {
    let batal = false;
    ambil("/api/drive?action=status")
      .then(async (r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((x) => { if (!batal) setD(x); })
      .catch(() => { if (!batal) setGalat(true); });
    return () => { batal = true; };
  }, [ambil]);
  const terpasang = d && (d.berkas || d.cadangan);
  return (
    <div style={{ background: "#F8FAFC", border: "1.5px solid #E2E8F0", borderRadius: 12, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: "#0A1628", marginBottom: terpasang ? 6 : 2 }}>☁️ Arsip Google Drive</div>
      {galat ? <div style={{ fontSize: 12, color: "#B91C1C" }}>Keadaan arsip belum dapat dimuat.</div>
        : !d ? <div style={{ fontSize: 12, color: "#64748B" }}>Memuat…</div>
        : !terpasang ? <div style={{ fontSize: 12.5, color: "#64748B", lineHeight: 1.55 }}>{d.siap ? "Kunci sudah ada di Vercel. Tinggal menjalankan skripnya di akun Google kantor." : "Belum dipasang. Undangan dan naskah tetap tersimpan aman di aplikasi."}</div>
        : <>
          <Baris label="Berkas undangan & sambutan" jenis="berkas" b={d.berkas} rincian={(b) => `${b.total} berkas di Drive${b.jumlah ? `, ${b.jumlah} baru` : ""}${b.gagal ? `, ${b.gagal} gagal disalin` : ""}${b.tertunda ? ", masih berlanjut" : ""}`} />
          <Baris label="Cadangan data mingguan" jenis="cadangan" b={d.cadangan} rincian={(b) => `${b.jumlah} baris data · ${b.total} cadangan tersimpan`} />
        </>}
    </div>
  );
}
