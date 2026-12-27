import React, { useMemo, useState } from "react";
import { bacaTeks, bacaEkspor, batasCakupan, gabungCakupan, AKUN_RESMI } from "../lib/eksporInstagram.js";
import { rincianPerBulan, periodePemuat } from "../lib/indikatorKinerja.js";
import { useTombolKembali } from "../lib/kembali.js";

/**
 * Unggah berkas ekspor konten Instagram (Meta Business Suite) untuk IKU 3.
 * Berkas dibaca di peramban, periodenya dideteksi sendiri dan dirinci per
 * bulan; baru tersimpan sesudah pengguna menekan tombol Simpan.
 */
const NAVY = "#0A1628", ABU = "#64748B", MERAH = "#B91C1C", HIJAU = "#047857";
const PER_KIRIM = 300;

const waktu = (t, opsi) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", ...opsi }).format(new Date(t));
const fmt = (t) => waktu(t, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/(\d{2})\.(\d{2})$/, "$1:$2") + " WITA";
const fmtTgl = (t) => waktu(t, { day: "numeric", month: "short", year: "numeric" });
const namaBulan = (b) => waktu(Date.parse(b + "-15T00:00:00Z"), { month: "long", year: "numeric" });

export default function UnggahInstagram({ events, ambil, onTutup, onTersimpan }) {
  useTombolKembali(() => { if (!sibuk) onTutup(); });
  const [berkas, setBerkas] = useState([]);     // [{ nama, postingan, dilewati, cakupan }]
  const [galat, setGalat] = useState("");
  const [maju, setMaju] = useState(null);       // jumlah postingan yang sudah terkirim

  const pilihBerkas = async (e) => {
    const dipilih = [...(e.target.files || [])];
    e.target.value = "";
    if (!dipilih.length) return;
    const jadi = [], gagal = [];
    for (const f of dipilih) {
      try {
        if (f.size > 20 * 1024 * 1024) throw new Error("Lebih dari 20 MB. Ekspor rentang yang lebih pendek.");
        const r = bacaEkspor(bacaTeks(await f.arrayBuffer()), { nama: f.name });
        if (r.galat) throw new Error(r.galat);
        jadi.push({ nama: f.name, postingan: r.postingan, dilewati: r.dilewati, cakupan: batasCakupan({ ...r, diunduh: f.lastModified || Date.now() }) });
      } catch (x) { gagal.push(f.name + ": " + (x.message || "tidak dapat dibaca.")); }
    }
    setBerkas(jadi); setGalat(gagal.join(" "));
  };

  const h = useMemo(() => {
    if (!berkas.length) return null;
    const unik = new Map(berkas.flatMap((b) => b.postingan).map((p) => [p.permalink, { ...p, id: p.permalink }]));
    const postingan = [...unik.values()].sort((a, b) => Date.parse(a.terbit_at) - Date.parse(b.terbit_at));
    const cakupan = gabungCakupan(berkas.map((b) => b.cakupan));
    return { postingan, cakupan, dilewati: berkas.reduce((n, b) => n + b.dilewati, 0), bulan: rincianPerBulan(events, { postingan, cakupan }) };
  }, [berkas, events]);

  const simpan = async () => {
    setGalat(""); setMaju(0);
    let terkirim = 0;
    try {
      for (const { postingan, cakupan } of berkas) {
        for (let i = 0; i < postingan.length; i += PER_KIRIM) {
          const potongan = postingan.slice(i, i + PER_KIRIM), akhir = i + PER_KIRIM >= postingan.length;
          const r = await ambil("/api/room-booking?op=instagram", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ postingan: potongan, ...(akhir ? { cakupan } : {}) }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || "Gagal menyimpan (" + r.status + ").");
          setMaju(terkirim += potongan.length);
        }
      }
      onTersimpan(periodePemuat(h.bulan.map((b) => b.bulan)));
    } catch (e) { setGalat(e.message + " Belum tersimpan lengkap; tekan Simpan lagi."); setMaju(null); }
  };

  const sel = { padding: "7px 0 7px 8px", textAlign: "right", borderTop: "1px solid #E4EAF2" };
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
            <li>Unggah berkasnya di sini tanpa dibuka atau disimpan ulang di Excel. Boleh beberapa berkas sekaligus; periodenya dikenali sendiri.</li>
          </ol>
        )}
        <label style={{ display: "block", textAlign: "center", padding: "13px", borderRadius: 11, border: "1.5px dashed #94A3B8", fontWeight: 800, fontSize: 13.5, cursor: sibuk ? "default" : "pointer", marginTop: 12, wordBreak: "break-word" }}>
          {h ? (berkas.length > 1 ? berkas.length + " berkas" : berkas[0].nama) + " · ganti" : "Pilih berkas CSV"}
          <input type="file" multiple accept=".csv,text/csv" onChange={pilihBerkas} disabled={sibuk} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
        </label>

        {h && (
          <>
            <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: "#F8FAFD", border: "1px solid #E4EAF2", fontSize: 12.5, lineHeight: 1.6 }}>
              <div>Periode terdeteksi: <b>{h.cakupan.map((c) => fmtTgl(c.dari) + " – " + fmtTgl(c.sampai - 1)).join("; ")}</b></div>
              <div><b>{h.postingan.length} postingan terbaca</b>
                {h.dilewati > 0 && <span style={{ color: ABU }}> · {h.dilewati} baris dilewati (Story, milik akun lain, atau ganda)</span>}</div>
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 12.5, lineHeight: 1.35 }}>
                <thead><tr style={{ color: ABU, fontSize: 11.5 }}>
                  <th style={{ textAlign: "left", fontWeight: 700, paddingBottom: 6 }}>Bulan</th>
                  <th style={{ textAlign: "right", fontWeight: 700, paddingBottom: 6 }}>Postingan</th>
                  <th style={{ textAlign: "right", fontWeight: 700, paddingBottom: 6 }}>Acara ada beritanya</th>
                </tr></thead>
                <tbody>{h.bulan.map((b) => (
                  <tr key={b.bulan}>
                    <td style={{ ...sel, textAlign: "left", paddingLeft: 0, fontWeight: 700 }}>{namaBulan(b.bulan)}</td>
                    <td style={sel}>{b.postingan}</td>
                    <td style={sel}>{b.acara > 0 ? <b style={{ color: b.ketemu === b.acara ? HIJAU : NAVY }}>{b.ketemu} dari {b.acara}</b>
                      : !b.belumHadir && <span style={{ color: ABU }}>tidak ada acara</span>}
                      {b.kandidat > 0 && <div style={{ fontSize: 11.5, color: ABU }}>{b.kandidat} perlu dipilih manual</div>}
                      {b.belumHadir > 0 && <div style={{ fontSize: 11.5, color: ABU }}>{b.belumHadir} belum dikonfirmasi hadir</div>}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            <div style={{ fontSize: 11.5, color: ABU, lineHeight: 1.55, marginTop: 8 }}>
              Acara yang belum dikonfirmasi hadir baru dihitung bila beritanya ditemukan dan menyebut Pimpinan. Acara dalam periode ini yang beritanya tidak ditemukan dihitung belum terbit sampai dipilih manual. Contoh jam terbit: <a href={contoh.permalink} target="_blank" rel="noopener" style={{ color: "#1E3A6E", fontWeight: 700 }}>postingan terakhir ↗</a>, {fmt(contoh.terbit_at)}.
            </div>
          </>
        )}
        {galat && <div role="alert" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: MERAH, lineHeight: 1.5 }}>{galat}</div>}
        {h && (
          <button type="button" onClick={simpan} disabled={sibuk}
            style={{ width: "100%", marginTop: 14, padding: "13px", borderRadius: 11, border: "none", background: NAVY, color: "white", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", opacity: sibuk ? 0.6 : 1 }}>
            {sibuk ? `Menyimpan ${maju} dari ${berkas.reduce((n, b) => n + b.postingan.length, 0)}…` : "Simpan dan cocokkan"}
          </button>
        )}
      </div>
    </div>
  );
}
