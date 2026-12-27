import React, { useState } from "react";
import { SYARAT } from "../lib/standarProtokol.js";
import { useTombolKembali } from "../lib/kembali.js";

/**
 * IKU 2 di menu Indikator Kinerja: pemenuhan per syarat (di dalam kartu) dan
 * rincian per kegiatan. Perhitungannya di lib/standarProtokol.js.
 */
const NAVY = "#0A1628", ABU = "#64748B", GARIS = "#E4EAF2", HIJAU = "#047857", MERAH = "#B91C1C", KUNING = "#B45309";
const BULAN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
const persenId = (n) => (n == null ? "—" : String(n).replace(".", ",") + "%");
const tanggalId = (s) => { const [y, m, d] = String(s || "").split("-").map(Number); return d ? `${d} ${BULAN[m - 1]} ${y}` : ""; };
const tenggatId = (t) => tanggalId(new Date(t - 1 + 8 * 3600000).toISOString().slice(0, 10));

const STATUS = {
  sesuai:          { label: "Sesuai standar",  warna: HIJAU,     latar: "#ECFDF5" },
  tidak:           { label: "Belum sesuai",    warna: MERAH,     latar: "#FEF2F2" },
  berjalan:        { label: "Menunggu evaluasi", warna: "#1D4ED8", latar: "#EFF6FF" },
  tak_terukur:     { label: "Tanpa catatan waktu", warna: ABU,   latar: "#F1F5F9" },
  tanpa_kehadiran: { label: "Kehadiran belum dikonfirmasi", warna: KUNING, latar: "#FFFBEB" },
  dikecualikan:    { label: "Tanpa pendampingan, tidak dihitung", warna: ABU, latar: "#F1F5F9" },
};
const SARINGAN = [
  { key: "perhatian", label: "Perlu perhatian", cocok: (b) => ["tidak", "berjalan", "tanpa_kehadiran", "tak_terukur"].includes(b.status) },
  { key: "semua", label: "Semua", cocok: () => true },
  { key: "sesuai", label: "Sesuai standar", cocok: (b) => b.status === "sesuai" },
  { key: "petik", label: "Uji petik", cocok: (b) => !!b.ujiPetik },
  { key: "catatan", label: "Ada catatan", cocok: (b) => b.tanda?.jenis === "penyimpangan" },
];
const TANDA = {
  tanpa_pendamping: { judul: "Tanpa pendampingan protokol", ket: "Kegiatan ini tidak dihitung dalam IKU 2.", contoh: "Contoh: rapat daring dari ruang kerja Pimpinan" },
  penyimpangan: { judul: "Beri catatan evaluasi", ket: "Bahan perbaikan untuk kegiatan berikutnya, bukan penilaian terhadap petugas. Tidak mengurangi nilai IKU 2.", contoh: "Contoh: tempat duduk tamu utama perlu dicek ulang sebelum acara", isian: "Catatan", galat: "Tuliskan catatannya dengan jelas." },
};
const PETIK = { judul: "Uji petik", ket: "Cocokkan jawaban petugas dengan foto kegiatan, susunan acara, atau keterangan Ajudan. Hasilnya dilaporkan tersendiri dan tidak mengubah nilai IKU 2.", contoh: "Contoh: menurut foto, posisi tamu utama belum sesuai saat acara dimulai", isian: "Keterangan", galat: "Tuliskan apa yang tidak cocok." };
const tombolKecil = {
  padding: "4px 10px", borderRadius: 8, border: "1.5px solid " + GARIS, background: "white", color: NAVY,
  fontWeight: 700, fontSize: 11.5, cursor: "pointer", fontFamily: "inherit",
};

export function RincianSyarat({ rekap, dataAwal }) {
  return (
    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
      {rekap.perSyarat.map((s, i) => (
        <div key={s.key} style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 12, color: "#334155", lineHeight: 1.45 }}>
          <span style={{ fontWeight: 800, color: NAVY }}>{i + 1}</span>
          <span style={{ flex: 1, minWidth: 0 }}>{s.label}</span>
          <span style={{ fontWeight: 800, color: s.persen == null ? "#94A3B8" : s.persen >= 90 ? HIJAU : dataAwal ? NAVY : MERAH, whiteSpace: "nowrap" }}>{persenId(s.persen)}</span>
        </div>
      ))}
    </div>
  );
}

const HASIL = {
  true: ["✓", HIJAU, "#ECFDF5", "terpenuhi"], false: ["✕", MERAH, "#FEF2F2", "belum terpenuhi"], null: ["…", "#1D4ED8", "#EFF6FF", "belum dilaporkan"],
  undefined: ["?", ABU, "#F1F5F9", "tidak tercatat"], luar: ["–", "#92400E", "#FFFBEB", "di luar kendali protokol"], tb: ["–", ABU, "#F1F5F9", "tidak berlaku atau tidak ditanyakan"],
};
function Tanda({ s, hasil, adaPetugas }) {
  const [ikon, warna, latar, arti] = HASIL[String(hasil)];
  const tambahan = hasil === "luar" ? " di luar kendali" : s.key === "petugas" && hasil === false ? (adaPetugas ? " terlambat" : " tidak ada") : "";
  return (
    <span title={s.label + ": " + arti} aria-label={s.label + ": " + arti} style={{ fontSize: 11, fontWeight: 700, color: warna, background: latar, borderRadius: 6, padding: "2px 7px", whiteSpace: "nowrap" }}>
      {ikon} {s.singkat}{tambahan}
    </span>
  );
}

export default function RincianStandar({ rekap, isMobile, bolehAtur, onTandai, onPetik, saya }) {
  const [saring, setSaring] = useState("perhatian");
  const [penuh, setPenuh] = useState(false);
  const [isi, setIsi] = useState(null);   // { b, jenis }
  const daftar = rekap.butir.filter(SARINGAN.find((s) => s.key === saring).cocok);
  const tampil = penuh ? daftar : daftar.slice(0, 30);
  return (
    <div style={{ background: "white", border: "1px solid " + GARIS, borderRadius: 14, padding: isMobile ? "12px" : "14px 16px", marginBottom: 14 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginRight: "auto" }}>Rincian standar keprotokolan</div>
        {SARINGAN.map((s) => (
          <button key={s.key} onClick={() => { setSaring(s.key); setPenuh(false); }} aria-pressed={saring === s.key}
            style={{ ...tombolKecil, padding: "5px 10px", fontSize: 12, ...(saring === s.key ? { background: NAVY, color: "white", borderColor: NAVY } : {}) }}>
            {s.label} ({rekap.butir.filter(s.cocok).length})
          </button>
        ))}
      </div>
      {!daftar.length && (
        <div style={{ padding: "22px 8px", textAlign: "center", color: ABU, fontSize: 13 }}>
          {saring === "perhatian" ? "Tidak ada kegiatan yang perlu diperhatikan." : "Tidak ada kegiatan pada periode ini."}
        </div>
      )}
      {tampil.map((b, i) => {
        const st = STATUS[b.status];
        return (
          <div key={b.ev.id} style={{ padding: "10px 4px", borderTop: i ? "1px solid #F1F5F9" : "none" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", alignItems: "flex-start" }}>
              <div style={{ flex: "1 1 200px", minWidth: 0, fontSize: 13, fontWeight: 700, color: NAVY, lineHeight: 1.35 }}>{b.ev.namaAcara || "(tanpa nama acara)"}</div>
              <div style={{ fontSize: 11, fontWeight: 800, color: st.warna, background: st.latar, borderRadius: 20, padding: "3px 9px" }}>{st.label}</div>
            </div>
            <div style={{ fontSize: 11.5, color: ABU, margin: "2px 0 6px", lineHeight: 1.5 }}>
              {tanggalId(b.ev.tanggal)}{b.mendadak ? " · mendadak" : b.disetujuiMepet ? " · disetujui menjelang acara" : ""}{b.undangan ? "" : " · berkas undangan tidak ada"}{b.hadirDariBerita ? " · hadir menurut berita" : ""}
              {b.syarat.evaluasi === null ? ` · evaluasi ditunggu sampai ${tenggatId(b.tenggat)}` : ""}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {SYARAT.map((s) => <Tanda key={s.key} s={s} hasil={b.syarat[s.key]} adaPetugas={b.adaPetugas} />)}
            </div>
            {b.catatan && <div style={{ fontSize: 11.5, color: "#475569", marginTop: 6, lineHeight: 1.5 }}><b>Catatan petugas:</b> {b.catatan}</div>}
            {b.ujiPetik && <div style={{ fontSize: 11.5, color: "#475569", marginTop: 6, lineHeight: 1.5 }}><b>Uji petik: {b.ujiPetik.cocok ? "cocok" : "tidak cocok"}{b.ujiPetik.alasan ? "." : ""}</b> {b.ujiPetik.alasan}</div>}
            {b.tanda && <div style={{ fontSize: 11.5, color: "#78350F", marginTop: 6, lineHeight: 1.5 }}><b>{b.tanda.jenis === "penyimpangan" ? "Catatan evaluasi" : "Tanpa pendampingan"}:</b> {b.tanda.alasan}</div>}
            {bolehAtur && b.status !== "tanpa_kehadiran" && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 7 }}>
                {b.tanda ? <button onClick={() => onTandai(b.ev, null)} style={tombolKecil}>{b.tanda.jenis === "penyimpangan" ? "Hapus catatan" : "Batalkan tanda"}</button>
                  // Pengecualian hanya ditawarkan bila mengubah hasilnya; catatan selalu boleh.
                  : (b.status === "sesuai" ? ["penyimpangan"] : Object.keys(TANDA)).map((j) => <button key={j} onClick={() => setIsi({ b, jenis: j })} style={tombolKecil}>{TANDA[j].judul}</button>)}
                {/* Pengisi evaluasi tidak memeriksa jawabannya sendiri. */}
                {onPetik && b.pengisi && b.pengisi !== saya && b.status !== "dikecualikan" && (b.ujiPetik
                  ? <button onClick={() => onPetik(b.ev, null)} style={tombolKecil}>Hapus uji petik</button>
                  : <button onClick={() => setIsi({ b, jenis: "petik" })} style={tombolKecil}>{PETIK.judul}</button>)}
              </div>
            )}
          </div>
        );
      })}
      {daftar.length > tampil.length && <button onClick={() => setPenuh(true)} style={{ ...tombolKecil, width: "100%", padding: "9px", marginTop: 6 }}>Tampilkan semua ({daftar.length})</button>}
      <div style={{ fontSize: 11, color: "#94A3B8", lineHeight: 1.6, marginTop: 10, borderTop: "1px solid #F1F5F9", paddingTop: 8 }}>
        Dihitung untuk kegiatan yang sudah selesai dan dihadiri sendiri oleh Wali Kota atau Wakil Wali Kota. Kegiatan sesuai standar bila kelima syarat terpenuhi. Syarat 2–4 diambil dari jawaban satu petugas protokol; jawaban "tidak berlaku" dan "di luar kendali protokol" tidak mengurangi nilai. Pada kegiatan mendadak, atau bila jadwalnya baru disetujui kurang dari 24 jam kerja sebelum acara, petugas cukup ditugaskan sebelum acara dimulai. Evaluasi yang belum diisi sampai akhir hari kerja kedua dihitung belum sesuai. Berkas undangan, catatan evaluasi, dan uji petik tidak memengaruhi nilai.
      </div>
      {isi && <IsiAlasan {...isi} onTutup={() => setIsi(null)} onSimpan={(alasan, cocok) => { if (isi.jenis === "petik") onPetik(isi.b.ev, { cocok, alasan }); else onTandai(isi.b.ev, { jenis: isi.jenis, alasan }); setIsi(null); }} />}
    </div>
  );
}

function IsiAlasan({ b, jenis, onSimpan, onTutup }) {
  useTombolKembali(onTutup);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState(false);
  const petik = jenis === "petik";
  const [cocok, setCocok] = useState(true);
  const t = petik ? PETIK : TANDA[jenis];
  const wajib = !petik || !cocok;
  const simpan = (e) => { e.preventDefault(); const a = alasan.trim(); if (wajib && a.length < 5) setGalat(true); else onSimpan(a, cocok); };
  return (
    <div role="dialog" aria-modal="true" aria-label={t.judul} onClick={onTutup}
      style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,.55)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <form onSubmit={simpan} noValidate onClick={(e) => e.stopPropagation()}
        style={{ background: "white", width: "100%", maxWidth: 560, maxHeight: "85vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px 22px", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>{t.judul}</div>
            <div style={{ fontSize: 12, color: ABU, marginTop: 2, lineHeight: 1.5 }}>{b.ev.namaAcara} · {tanggalId(b.ev.tanggal)}<br />{t.ket}</div>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" style={{ ...tombolKecil, fontSize: 14 }}>✕</button>
        </div>
        {petik && <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          {[[true, "Cocok"], [false, "Tidak cocok"]].map(([k, l]) => (
            <button key={l} type="button" aria-pressed={cocok === k} onClick={() => { setCocok(k); setGalat(false); }}
              style={{ ...tombolKecil, flex: 1, padding: "10px", fontSize: 13, ...(cocok === k ? { background: NAVY, color: "white", borderColor: NAVY } : {}) }}>{l}</button>
          ))}
        </div>}
        <label htmlFor="alasan-standar" style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: NAVY, margin: "12px 0 5px" }}>{t.isian || "Alasan"}{wajib ? "" : " (boleh dikosongkan)"}</label>
        <textarea id="alasan-standar" rows={3} maxLength={300} placeholder={t.contoh} value={alasan} onChange={(e) => { setAlasan(e.target.value); setGalat(false); }}
          style={{ width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", color: NAVY, background: "white", resize: "vertical" }} />
        {galat && <div role="alert" style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: MERAH }}>{t.galat || "Tuliskan alasannya dengan jelas."}</div>}
        <button type="submit" style={{ width: "100%", marginTop: 14, padding: "13px", borderRadius: 11, border: "none", background: NAVY, color: "white", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>Simpan</button>
        <div style={{ fontSize: 11.5, color: ABU, lineHeight: 1.5, marginTop: 8 }}>{t.isian || "Alasan"}, nama Anda, dan waktunya masuk ke Riwayat Alur agenda.</div>
      </form>
    </div>
  );
}
