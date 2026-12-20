/**
 * BukuPejabat — nomor WA pejabat yang dapat ditunjuk mewakili pimpinan,
 * dan saklar WA otomatis disposisi kehadiran (api/_disposisi.js).
 *
 * Untuk Kabag, Kasubbag Protokol (+PLH), dan superadmin; tampil di Monitor
 * WA. Sebutan jabatan di sini menjadi pilihan "Diwakilkan kepada" di
 * aplikasi, sehingga nama yang dipilih pimpinan/ajudan selalu cocok dengan
 * nomornya. Nomor tidak pernah dikirim ke peran lain.
 */
import React, { useCallback, useEffect, useState } from "react";
import { pejabatPerwakilan } from "../lib/sebutan.js";
import { segarkanStatus } from "../lib/statusDisposisi.js";

const NAVY = "#0A1628";
const baru = (sebutan = "") => ({ sebutan, nama: "", nomor: "", aktif: true, _k: Math.random().toString(36).slice(2) });

export default function BukuPejabat({ ambil, showT, kotak, isMobile }) {
  const [daftar, setDaftar] = useState(null);
  const [otomatis, setOtomatis] = useState(false);
  const [jeda, setJeda] = useState(5);
  const [nomorKhusus, setNomorKhusus] = useState(false);
  const [tersimpan, setTersimpan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");

  const terima = useCallback((d) => {
    const isi = (d.daftar || []).map((p) => ({ ...p, _k: Math.random().toString(36).slice(2) }));
    const tampil = isi.length ? isi : pejabatPerwakilan().map((s) => baru(s));
    const j = Number.isFinite(d.jeda_menit) ? d.jeda_menit : 5;
    setDaftar(tampil); setOtomatis(!!d.otomatis); setJeda(j); setNomorKhusus(!!d.nomorKhusus);
    setTersimpan(isi.length ? JSON.stringify([tampil.map(({ _k, ...p }) => p), !!d.otomatis, j]) : "");
  }, []);

  useEffect(() => {
    ambil("/api/whatsapp?op=buku_pejabat").then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      terima(d);
    }).catch((e) => { setGalat(e.message); setDaftar([]); });
  }, [ambil, terima]);

  const ubah = (i, medan, nilai) => setDaftar((p) => p.map((x, j) => (j === i ? { ...x, [medan]: nilai } : x)));
  const geser = (i, arah) => setDaftar((p) => {
    const j = i + arah; if (j < 0 || j >= p.length) return p;
    const n = [...p]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });
  const bersih = (daftar || []).map(({ _k, ...p }) => p);
  const berubah = daftar && JSON.stringify([bersih, otomatis, jeda]) !== tersimpan;
  const tanpaNomor = bersih.filter((p) => p.sebutan.trim() && p.aktif && !p.nomor.trim()).length;

  const simpan = async () => {
    setSibuk(true); setGalat("");
    try {
      const r = await ambil("/api/whatsapp?op=buku_pejabat_simpan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daftar: bersih.filter((p) => p.sebutan.trim()), otomatis, jeda_menit: jeda }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      terima(d); segarkanStatus();
      if (showT) showT("✅ Buku Pejabat tersimpan" + (d.otomatis ? " · WA otomatis aktif" : ""));
    } catch (e) { setGalat(e.message); }
    finally { setSibuk(false); }
  };

  const masukan = { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", minWidth: 0, width: "100%", boxSizing: "border-box" };
  const kecil = { width: 30, height: 30, borderRadius: 8, border: "1px solid #E2E8F0", background: "white", cursor: "pointer", fontSize: 13, color: "#475569", flexShrink: 0 };

  return (
    <div style={{ ...kotak }}>
      <div style={{ fontSize: 14.5, fontWeight: 800, color: NAVY }}>📒 Buku Pejabat · WA otomatis disposisi</div>
      <div style={{ fontSize: 12.5, color: "#475569", marginTop: 4, lineHeight: 1.6 }}>
        Begitu pimpinan <b>diwakilkan</b>, wakilnya <b>diganti</b>, atau penunjukannya <b>dicabut</b>, aplikasi mengirim WA penunjukan/pembatalan
        ke nomor pejabat di bawah. Statusnya tampil di kartu agenda Kabag, Kasubbag, Admin RK, dan Sespri. Bila nomor belum ada atau pengiriman gagal, Sespri diberi tahu untuk meneruskan manual.
        Jabatan di daftar ini juga menjadi pilihan <b>“Diwakilkan kepada”</b>.
      </div>
      <div style={{ fontSize: 12.5, marginTop: 6, color: "#64748B" }}>
        Dikirim dari: <b>{nomorKhusus ? "nomor WA khusus disposisi" : "nomor WA utama aplikasi"}</b>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 13.5, fontWeight: 700, color: otomatis ? "#15803D" : "#475569", cursor: "pointer" }}>
        <input type="checkbox" checked={otomatis} onChange={(e) => setOtomatis(e.target.checked)} style={{ width: 18, height: 18 }} />
        {otomatis ? "🟢 Kirim WA otomatis aktif" : "⚪ Kirim WA otomatis mati (Sespri meneruskan manual)"}
      </label>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8, fontSize: 13, color: "#334155" }}>
        <span style={{ fontWeight: 700 }}>Masa tenang</span>
        <select value={jeda} onChange={(e) => setJeda(Number(e.target.value))} style={{ padding: "7px 10px", borderRadius: 9, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", background: "white" }}>
          {[0, 2, 5, 10, 15].map((m) => <option key={m} value={m}>{m ? m + " menit" : "Tanpa jeda"}{m === 5 ? " (bawaan)" : ""}</option>)}
        </select>
      </div>
      <div style={{ fontSize: 12, color: "#64748B", marginTop: 4, lineHeight: 1.55 }}>
        WA baru dikirim bila disposisi tidak berubah lagi selama masa tenang; setiap perubahan mengulang hitungan.
        Yang dikirim hanya keadaan akhir. Salah pencet yang segera diralat tidak dikabarkan kepada siapa pun.
      </div>

      {daftar === null ? <div style={{ fontSize: 13, color: "#94A3B8", marginTop: 10 }}>Memuat…</div> : (
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          {!isMobile && daftar.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.4fr 1fr 64px 96px", gap: 6, fontSize: 11.5, fontWeight: 800, color: "#64748B", letterSpacing: 0.3 }}>
              <span>JABATAN (PILIHAN WAKIL)</span><span>NAMA PEJABAT</span><span>NOMOR WA</span><span>AKTIF</span><span />
            </div>
          )}
          {daftar.map((p, i) => (
            <div key={p._k} style={isMobile
              ? { display: "grid", gap: 6, padding: 10, borderRadius: 10, border: "1px solid #E2E8F0", background: p.aktif ? "white" : "#F8FAFC" }
              : { display: "grid", gridTemplateColumns: "1.2fr 1.4fr 1fr 64px 96px", gap: 6, alignItems: "center" }}>
              <input value={p.sebutan} onChange={(e) => ubah(i, "sebutan", e.target.value)} placeholder="mis. Asisten I" style={{ ...masukan, fontWeight: 700 }} aria-label="Jabatan" />
              <input value={p.nama} onChange={(e) => ubah(i, "nama", e.target.value)} placeholder="Nama & gelar (opsional)" style={masukan} aria-label="Nama pejabat" />
              <input value={p.nomor} onChange={(e) => ubah(i, "nomor", e.target.value)} placeholder="08…" inputMode="tel" style={{ ...masukan, borderColor: p.aktif && p.sebutan.trim() && !p.nomor.trim() ? "#FDBA74" : "#CBD5E1" }} aria-label="Nomor WA" />
              <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: isMobile ? "space-between" : "flex-start" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#334155", cursor: "pointer" }}>
                  <input type="checkbox" checked={p.aktif} onChange={(e) => ubah(i, "aktif", e.target.checked)} style={{ width: 17, height: 17 }} />
                  {isMobile && "Aktif"}
                </label>
                {isMobile && <span style={{ display: "flex", gap: 4 }}>
                  <button onClick={() => geser(i, -1)} style={kecil} aria-label="Naikkan">↑</button>
                  <button onClick={() => geser(i, 1)} style={kecil} aria-label="Turunkan">↓</button>
                  <button onClick={() => setDaftar((x) => x.filter((_, j) => j !== i))} style={{ ...kecil, color: "#B91C1C" }} aria-label="Hapus">✕</button>
                </span>}
              </div>
              {!isMobile && <span style={{ display: "flex", gap: 4 }}>
                <button onClick={() => geser(i, -1)} style={kecil} aria-label="Naikkan">↑</button>
                <button onClick={() => geser(i, 1)} style={kecil} aria-label="Turunkan">↓</button>
                <button onClick={() => setDaftar((x) => x.filter((_, j) => j !== i))} style={{ ...kecil, color: "#B91C1C" }} aria-label="Hapus">✕</button>
              </span>}
            </div>
          ))}
          <button onClick={() => setDaftar((x) => [...x, baru()])} style={{ padding: "8px 12px", borderRadius: 9, border: "1.5px dashed #CBD5E1", background: "white", color: "#334155", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>+ Tambah pejabat</button>
        </div>
      )}

      {tanpaNomor > 0 && <div style={{ fontSize: 12, color: "#B45309", marginTop: 8 }}>⚠️ {tanpaNomor} pejabat aktif belum bernomor — kabar untuknya diteruskan Sespri secara manual.</div>}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
        <button onClick={simpan} disabled={!berubah || sibuk} style={{ padding: "9px 14px", borderRadius: 9, border: "none", background: berubah ? "#16A34A" : "#CBD5E1", color: "white", fontWeight: 700, fontSize: 13, cursor: berubah ? "pointer" : "not-allowed" }}>
          {sibuk ? "Menyimpan…" : "💾 Simpan Buku Pejabat"}
        </button>
        {!berubah && tersimpan && <span style={{ fontSize: 12, color: "#64748B" }}>Tersimpan</span>}
      </div>
      {galat && <div style={{ fontSize: 12.5, color: "#B91C1C", marginTop: 8 }}>{galat}</div>}
    </div>
  );
}
