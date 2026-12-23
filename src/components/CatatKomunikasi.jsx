import React, { useState } from "react";
import { periksaCatatanNaskah, periksaTautan, JENIS_LAYANAN, PENGECUALIAN } from "../lib/indikatorKinerja.js";

/**
 * Dialog pencatatan IKU 3: naskah yang selesai di luar aplikasi, tautan
 * dokumentasi, dan pengecualian beralasan. Aturannya di lib/indikatorKinerja.js.
 */
const NAVY = "#0A1628", ABU = "#64748B", MERAH = "#B91C1C";
const BATAS_BERKAS = 3 * 1024 * 1024;
const isian = { width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", color: NAVY, background: "white" };
const label = { display: "block", fontSize: 12.5, fontWeight: 700, color: NAVY, margin: "12px 0 5px" };

function Lembar({ judul, ev, galat, tombol, sibuk, ket, onSimpan, onTutup, children }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={judul} onClick={onTutup}
      style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,.55)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (!sibuk) onSimpan(); }} onClick={(e) => e.stopPropagation()}
        style={{ background: "white", width: "100%", maxWidth: 560, maxHeight: "85vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px 22px", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>{judul}</div>
            <div style={{ fontSize: 12, color: ABU, marginTop: 2 }}>{ev.namaAcara}</div>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" style={{ padding: "4px 10px", borderRadius: 8, border: "1.5px solid #E4EAF2", background: "white", color: NAVY, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>✕</button>
        </div>
        {children}
        {galat && <div role="alert" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: MERAH }}>{galat}</div>}
        <button type="submit" disabled={sibuk} style={{ width: "100%", marginTop: 14, padding: 13, borderRadius: 11, border: "none", background: sibuk ? "#94A3B8" : NAVY, color: "white", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>{sibuk ? "Mengunggah…" : tombol}</button>
        <div style={{ fontSize: 11.5, color: ABU, lineHeight: 1.5, marginTop: 8 }}>{ket}</div>
      </form>
    </div>
  );
}

/** `unggah(evId, file)` → { url, nama }. onSimpan({ selesai_at, url, nama }). */
export function CatatNaskah({ ev, unggah, onSimpan, onTutup }) {
  const [lokal, setLokal] = useState("");
  const [berkas, setBerkas] = useState(null);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const simpan = async () => {
    const h = periksaCatatanNaskah(ev, { lokal, adaBerkas: !!berkas || !!ev.sambutanFile });
    if (h.galat) return setGalat(h.galat);
    if (!berkas) return onSimpan({ ...h, nama: ev.sambutanNama || "naskah", url: null });
    if (!/\.(pdf|docx?)$/i.test(berkas.name)) return setGalat("Berkas harus PDF atau Word.");
    if (berkas.size > BATAS_BERKAS) return setGalat("Berkas paling besar 3 MB.");
    setSibuk(true); setGalat("");
    try { onSimpan({ ...h, ...(await unggah(ev.id, berkas)) }); }
    catch (e) { setGalat(e.message || "Berkas gagal diunggah."); setSibuk(false); }
  };
  return (
    <Lembar judul="Catat naskah selesai" ev={ev} galat={galat} sibuk={sibuk} tombol="Simpan catatan" onSimpan={simpan} onTutup={onTutup}
      ket="Untuk naskah yang disetujui di luar aplikasi. Isi saat naskah selesai yang sebenarnya, bukan saat pencatatan. Nama pencatat dan waktunya masuk ke Riwayat Alur.">
      <label style={label} htmlFor="naskah-selesai">Tanggal dan jam naskah selesai (WITA)</label>
      <input id="naskah-selesai" type="datetime-local" value={lokal} onChange={(e) => { setLokal(e.target.value.slice(0, 16)); setGalat(""); }} style={isian} />
      <label style={label} htmlFor="naskah-berkas">Berkas naskah (PDF atau Word){ev.sambutanFile ? ", boleh dikosongkan" : ""}</label>
      <input id="naskah-berkas" type="file" accept=".pdf,.doc,.docx" onChange={(e) => { setBerkas(e.target.files?.[0] || null); setGalat(""); }} style={{ ...isian, fontSize: 13 }} />
      {ev.sambutanFile && <div style={{ fontSize: 11.5, color: ABU, marginTop: 5 }}>Naskahnya sudah ada di aplikasi: {ev.sambutanNama || "naskah"}.</div>}
    </Lembar>
  );
}

export function CatatDokumentasi({ ev, onSimpan, onTutup }) {
  const [isi, setIsi] = useState("");
  const [galat, setGalat] = useState("");
  const simpan = () => { const h = periksaTautan(isi); if (h.galat) setGalat(h.galat); else onSimpan(h); };
  return (
    <Lembar judul="Catat dokumentasi" ev={ev} galat={galat} tombol="Simpan catatan" onSimpan={simpan} onTutup={onTutup}
      ket="Cukup satu tautan ke folder atau berkas foto dan video. Tidak perlu diisi bila beritanya sudah terbit.">
      <label style={label} htmlFor="dok-tautan">Tautan foto atau video</label>
      <input id="dok-tautan" type="url" inputMode="url" autoComplete="off" placeholder="https://" value={isi} onChange={(e) => { setIsi(e.target.value); setGalat(""); }} style={isian} />
    </Lembar>
  );
}

export function Kecualikan({ ev, jenis, onSimpan, onTutup }) {
  const pilihan = Object.entries(PENGECUALIAN).filter(([k]) => k !== "tidak_publikasi" || jenis === "berita");
  const [sebab, setSebab] = useState(pilihan[0][0]);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState("");
  const simpan = () => {
    const a = alasan.trim();
    if (a.length < 5) setGalat("Tuliskan alasannya dengan jelas."); else onSimpan({ jenis: sebab, alasan: a });
  };
  return (
    <Lembar judul={"Kecualikan " + JENIS_LAYANAN[jenis].toLowerCase()} ev={ev} galat={galat} tombol="Simpan" onSimpan={simpan} onTutup={onTutup}
      ket="Layanan ini tidak dihitung dalam IKU 3, tetapi jumlah dan alasannya tetap dilaporkan. Hanya Kabag yang dapat menetapkannya.">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {pilihan.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={sebab === k} onClick={() => setSebab(k)}
            style={{ flex: 1, minHeight: 40, padding: "8px 12px", borderRadius: 10, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
              border: "1.5px solid " + (sebab === k ? NAVY : "#CBD5E1"), background: sebab === k ? NAVY : "white", color: sebab === k ? "white" : NAVY }}>{l}</button>
        ))}
      </div>
      <label style={label} htmlFor="kecuali-alasan">Alasan</label>
      <textarea id="kecuali-alasan" rows={3} value={alasan} onChange={(e) => { setAlasan(e.target.value); setGalat(""); }}
        placeholder={sebab === "tidak_publikasi" ? "Contoh: pertemuan tertutup atas arahan Pimpinan" : "Contoh: data dari penyelenggara baru diterima satu jam sebelum acara"} style={{ ...isian, resize: "vertical" }} />
    </Lembar>
  );
}
