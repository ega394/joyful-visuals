import React, { useMemo, useState } from "react";
import { bacaTeks, bacaEkspor, batasCakupan, AKUN_RESMI } from "../lib/eksporInstagram.js";
import { rekapKomunikasi } from "../lib/indikatorKinerja.js";

/**
 * Unggah berkas ekspor konten Instagram (Meta Business Suite) untuk IKU 3.
 * Berkas dibaca di peramban; hasil pencocokannya diperlihatkan lebih dulu,
 * dan baru tersimpan sesudah pengguna menekan tombol Simpan.
 */
const NAVY = "#0A1628", ABU = "#64748B", MERAH = "#B91C1C", HIJAU = "#047857";
const PER_KIRIM = 300;

const fmt = (iso) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
  .format(new Date(iso)).replace(/(\d{2})\.(\d{2})$/, "$1:$2") + " WITA";

export default function UnggahInstagram({ events, ambil, onTutup, onTersimpan }) {
  const [h, setH] = useState(null);             // hasil bacaEkspor + waktu unduh berkas
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [galat, setGalat] = useState("");
  const [maju, setMaju] = useState(null);       // jumlah postingan yang sudah terkirim

  const pilihBerkas = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setGalat(""); setH(null);
    if (f.size > 20 * 1024 * 1024) { setGalat("Berkas lebih dari 20 MB. Ekspor rentang yang lebih pendek."); return; }
    try {
      const r = bacaEkspor(bacaTeks(await f.arrayBuffer()), { nama: f.name });
      if (r.galat) { setGalat(r.galat); return; }
      setH({ ...r, nama: f.name, diunduh: f.lastModified || Date.now() });
      setDari(r.dari); setSampai(r.sampai);
    } catch { setGalat("Berkas tidak dapat dibaca."); }
  };

  const cakupan = h && dari && sampai ? batasCakupan({ dari, sampai, awalHari: h.awalHari, diunduh: h.diunduh }) : null;
  const rentangSalah = h && (!dari || !sampai || dari > sampai || dari > h.awal || sampai < h.akhir)
    ? "Rentang harus memuat seluruh postingan di berkas." : "";

  // Perkiraan hasil pencocokan, dengan aturan yang sama seperti di IKU 3.
  const cocok = useMemo(() => {
    if (!h || !dari || !sampai) return null;
    const c = batasCakupan({ dari, sampai, awalHari: h.awalHari, diunduh: h.diunduh });
    const b = rekapKomunikasi(events, { postingan: h.postingan.map((p) => ({ ...p, id: p.permalink })), cakupan: [c] })
      .butir.filter((x) => x.jenis === "berita" && !x.belumTercakup && x.status !== "tanpa_kehadiran");
    return { acara: b.length, ketemu: b.filter((x) => x.postingan).length, kandidat: b.filter((x) => !x.postingan && x.kandidat.length).length };
  }, [h, dari, sampai, events]);

  const simpan = async () => {
    setGalat(""); setMaju(0);
    try {
      for (let i = 0; i < h.postingan.length; i += PER_KIRIM) {
        const akhir = i + PER_KIRIM >= h.postingan.length;
        const r = await ambil("/api/room-booking?op=instagram", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postingan: h.postingan.slice(i, i + PER_KIRIM), ...(akhir ? { cakupan } : {}) }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Gagal menyimpan (" + r.status + ").");
        setMaju(Math.min(i + PER_KIRIM, h.postingan.length));
      }
      onTersimpan();
    } catch (e) { setGalat(e.message + " Belum tersimpan lengkap; tekan Simpan lagi."); setMaju(null); }
  };

  const isian = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", color: NAVY, background: "white" };
  const label = { display: "block", fontSize: 12.5, fontWeight: 700, color: NAVY, margin: "0 0 5px" };
  const sibuk = maju !== null;
  const contoh = h ? h.postingan[h.postingan.length - 1] : null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Unggah berkas ekspor Instagram" onClick={sibuk ? undefined : onTutup}
      style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,.55)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: "white", width: "100%", maxWidth: 560, maxHeight: "88vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px 22px", boxSizing: "border-box", color: NAVY }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Unggah berkas ekspor Instagram</div>
            <div style={{ fontSize: 12, color: ABU, marginTop: 2 }}>@{AKUN_RESMI} · dari Meta Business Suite</div>
          </div>
          <button type="button" onClick={onTutup} disabled={sibuk} aria-label="Tutup" style={{ padding: "4px 10px", borderRadius: 8, border: "1.5px solid #E4EAF2", background: "white", color: NAVY, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>✕</button>
        </div>

        {!h && (
          <ol style={{ fontSize: 12.5, lineHeight: 1.6, color: "#334155", paddingLeft: 20, margin: "12px 0" }}>
            <li>Admin Humas membuka <b>business.facebook.com</b> → <b>Insight</b> → <b>Konten</b>, lalu memilih akun Instagram @{AKUN_RESMI}.</li>
            <li>Pilih rentang tanggal (paling lama sekitar 92 hari), lalu <b>Ekspor data</b> sebagai CSV.</li>
            <li>Unggah berkasnya di sini tanpa dibuka atau disimpan ulang di Excel.</li>
          </ol>
        )}
        <label style={{ display: "block", textAlign: "center", padding: "13px", borderRadius: 11, border: "1.5px dashed #94A3B8", fontWeight: 800, fontSize: 13.5, cursor: sibuk ? "default" : "pointer", marginTop: 12, wordBreak: "break-word" }}>
          {h ? h.nama + " · ganti berkas" : "Pilih berkas CSV"}
          <input type="file" accept=".csv,text/csv" onChange={pilihBerkas} disabled={sibuk} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
        </label>

        {h && (
          <>
            <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: "#F8FAFD", border: "1px solid #E4EAF2", fontSize: 12.5, lineHeight: 1.6 }}>
              <b>{h.postingan.length} postingan terbaca</b>
              {h.dilewati > 0 && <span style={{ color: ABU }}> · {h.dilewati} baris dilewati (Story, milik akun lain, atau ganda)</span>}
              {cocok && <><br /><span style={{ color: HIJAU, fontWeight: 700 }}>{cocok.ketemu} dari {cocok.acara} acara pimpinan sudah ada beritanya</span>
                {cocok.kandidat > 0 && <> · {cocok.kandidat} perlu dipilih manual</>}</>}
              <br />Periksa satu jam terbit: <a href={contoh.permalink} target="_blank" rel="noopener" style={{ color: "#1E3A6E", fontWeight: 700 }}>postingan terakhir ↗</a> tercatat {fmt(contoh.terbit_at)}.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginTop: 12 }}>
              <div><label style={label} htmlFor="ig-dari">Ekspor dari tanggal</label>
                <input id="ig-dari" type="date" value={dari} max={h.awal} disabled={sibuk} onChange={(e) => setDari(e.target.value)} style={isian} /></div>
              <div><label style={label} htmlFor="ig-sampai">Sampai tanggal</label>
                <input id="ig-sampai" type="date" value={sampai} min={h.akhir} disabled={sibuk} onChange={(e) => setSampai(e.target.value)} style={isian} /></div>
            </div>
            <div style={{ fontSize: 11.5, color: ABU, lineHeight: 1.5, marginTop: 6 }}>Samakan dengan rentang yang dipilih saat ekspor. Acara di dalam rentang ini yang postingannya tidak ditemukan akan dihitung belum terbit sampai dipilih manual.</div>
          </>
        )}
        {(galat || rentangSalah) && <div role="alert" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: MERAH, lineHeight: 1.5 }}>{galat || rentangSalah}</div>}
        {h && (
          <button type="button" onClick={simpan} disabled={sibuk || !!rentangSalah}
            style={{ width: "100%", marginTop: 14, padding: "13px", borderRadius: 11, border: "none", background: NAVY, color: "white", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", opacity: sibuk || rentangSalah ? 0.6 : 1 }}>
            {sibuk ? `Menyimpan ${maju} dari ${h.postingan.length}…` : "Simpan dan cocokkan"}
          </button>
        )}
      </div>
    </div>
  );
}
