/**
 * KonfirmasiPage — halaman publik /k/<tautan> untuk pejabat yang ditunjuk
 * mewakili pimpinan: "Ya, saya hadir" atau keterangan lain.
 *
 * Tanpa login; tautannya ditandatangani peladen (api/_disposisi.js,
 * op=konfirmasi_disposisi). Membuka halaman tidak mencatat apa pun —
 * WhatsApp ikut membuka tautan untuk pratinjau — jawaban baru tersimpan
 * ketika tombol ditekan. Jawaban dapat diubah selama acara belum lewat.
 */
import React, { useEffect, useState } from "react";

const NAVY = "#0A1628";
const API = "/api/whatsapp?op=konfirmasi_disposisi";
const token = () => decodeURIComponent((window.location.pathname.split("/k/")[1] || "").split("/")[0] || "");
const jamWita = (w) => {
  try { return new Date(w).toLocaleString("id-ID", { timeZone: "Asia/Makassar", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) + " WITA"; }
  catch { return ""; }
};

export default function KonfirmasiPage() {
  const [d, setD] = useState(null);
  const [galat, setGalat] = useState("");
  const [mode, setMode] = useState("");          // "" | "lain"
  const [ket, setKet] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [ubah, setUbah] = useState(false);

  useEffect(() => {
    document.title = "Konfirmasi Kehadiran · Prokopim Kota Tarakan";
    const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex"; document.head.appendChild(m);
    fetch(API + "&t=" + encodeURIComponent(token()), { cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Tautan tidak dapat dibuka."); setD(j); })
      .catch((e) => setGalat(e.message));
  }, []);

  const kirim = async (jawaban) => {
    setSibuk(true); setGalat("");
    try {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ t: token(), jawaban, keterangan: jawaban === "lain" ? ket : "" }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Jawaban belum tersimpan. Silakan coba lagi.");
      setD((x) => ({ ...x, jawaban: j.jawaban })); setUbah(false); setMode("");
    } catch (e) { setGalat(e.message); }
    finally { setSibuk(false); }
  };

  const kartu = { background: "white", borderRadius: 16, padding: "18px 18px 20px", boxShadow: "0 4px 20px rgba(10,22,40,0.08)", border: "1px solid #E2E8F0" };
  const tautanBerkas = { display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, border: "1px solid #E2E8F0", textDecoration: "none", color: "#0F172A", fontSize: 14, lineHeight: 1.35 };
  const kecil = { fontSize: 12.5, color: "#64748B", wordBreak: "break-word" };
  const tombol = { width: "100%", padding: "14px 16px", borderRadius: 12, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" };
  const j = d && d.jawaban;

  return (
    <div style={{ minHeight: "100vh", background: "#F1F5F9", fontFamily: "var(--font-sans, system-ui, sans-serif)", color: "#0F172A" }}>
      <div style={{ background: NAVY, color: "white", padding: "16px 18px", display: "flex", alignItems: "center", gap: 12 }}>
        <img src="/logo192.png" alt="" width={36} height={36} style={{ borderRadius: 8, background: "white" }} />
        <div>
          <div style={{ fontWeight: 800, fontSize: 15 }}>Konfirmasi Kehadiran</div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>Protokol Pemerintah Kota Tarakan</div>
        </div>
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto", padding: "18px 16px 32px", display: "grid", gap: 14 }}>
        {!d && !galat && <div style={{ ...kartu, color: "#64748B" }}>Memuat…</div>}
        {!d && galat && <div style={{ ...kartu, color: "#B91C1C", fontWeight: 700 }}>{galat}</div>}

        {d && <div style={kartu}>
          {d.sebutan && <div style={{ fontSize: 13, color: "#64748B" }}>Yth. {d.nama ? <b style={{ color: "#0F172A" }}>{d.nama}</b> : null}{d.nama ? " · " : ""}{d.sebutan}</div>}
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.5, color: "#7C3AED", marginTop: 10 }}>MEWAKILI {String(d.mewakili || "").toUpperCase()}</div>
          <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, lineHeight: 1.35 }}>{d.acara.namaAcara}</div>
          <div style={{ display: "grid", gap: 4, marginTop: 10, fontSize: 14, color: "#334155" }}>
            <div>📅 {d.acara.hari}</div>
            {d.acara.jam && <div>🕐 {d.acara.jam}</div>}
            <div>📍 {d.acara.lokasi}</div>
            {d.acara.pakaian && <div>👔 {d.acara.pakaian}</div>}
          </div>
        </div>}

        {d && !d.berlaku && <div style={{ ...kartu, background: "#FFF7ED", borderColor: "#FED7AA", color: "#9A3412", fontWeight: 700, lineHeight: 1.5 }}>⛔ {d.alasan}</div>}

        {d && d.berlaku && j && !ubah && <div style={{ ...kartu, background: j.jawaban === "hadir" ? "#F0FDF4" : "#FFFBEB", borderColor: j.jawaban === "hadir" ? "#BBF7D0" : "#FDE68A" }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: j.jawaban === "hadir" ? "#166534" : "#92400E" }}>
            {j.oleh === "sekretaris"
              ? (j.jawaban === "hadir" ? "✅ Kehadiran sudah dikonfirmasi oleh Sekretaris Sekda melalui aplikasi." : "📝 Keterangan sudah disampaikan oleh Sekretaris Sekda melalui aplikasi.")
              : j.jawaban === "hadir" ? "✅ Terima kasih, kehadiran Bapak/Ibu tercatat." : "📝 Keterangan Bapak/Ibu tercatat."}
          </div>
          {j.keterangan && <div style={{ marginTop: 8, fontSize: 14, color: "#334155", lineHeight: 1.5 }}>“{j.keterangan}”</div>}
          <div style={{ marginTop: 8, fontSize: 12.5, color: "#64748B" }}>{jamWita(j.waktu)} · sudah tersampaikan ke akun pimpinan.</div>
          {j.oleh === "sekretaris" && <div style={{ marginTop: 8, fontSize: 14, color: "#334155", lineHeight: 1.5 }}>Bapak/Ibu tetap dapat mengubahnya. Jawaban Bapak/Ibu yang akan berlaku.</div>}
          <button onClick={() => setUbah(true)} style={{ ...tombol, marginTop: 14, fontSize: 14, padding: "11px 14px", border: "1.5px solid #CBD5E1", background: "white", color: "#334155" }}>Ubah jawaban</button>
        </div>}

        {d && d.berlaku && (!j || ubah) && <div style={{ ...kartu, display: "grid", gap: 10 }}>
          <div style={{ fontSize: 15, fontWeight: 800 }}>Mohon konfirmasi kehadiran Bapak/Ibu</div>
          <div style={{ color: "#334155", fontSize: 14, lineHeight: 1.55, marginBottom: 4 }}>
            Jawaban Bapak/Ibu langsung terkonfirmasi dan dapat dilihat di <b>akun pimpinan</b>, sehingga kehadiran pada acara ini dapat dipastikan lebih awal. Bila berhalangan, silakan sampaikan keterangannya.
          </div>
          <button disabled={sibuk} onClick={() => kirim("hadir")} style={{ ...tombol, border: "none", background: "#16A34A", color: "white", opacity: sibuk ? 0.6 : 1 }}>✅ Ya, saya hadir</button>
          {mode !== "lain"
            ? <button disabled={sibuk} onClick={() => setMode("lain")} style={{ ...tombol, border: "1.5px solid #CBD5E1", background: "white", color: "#334155" }}>📝 Keterangan lain…</button>
            : <div style={{ display: "grid", gap: 8 }}>
                <textarea value={ket} onChange={(e) => setKet(e.target.value.slice(0, 300))} rows={4} autoFocus
                  placeholder="mis. Berhalangan karena tugas lain, mohon dialihkan"
                  style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 12, border: "1.5px solid #CBD5E1", fontSize: 15, fontFamily: "inherit", resize: "vertical" }} />
                <div style={{ display: "flex", gap: 8 }}>
                  <button disabled={sibuk || ket.trim().length < 3} onClick={() => kirim("lain")} style={{ ...tombol, flex: 1, border: "none", background: ket.trim().length < 3 ? "#CBD5E1" : NAVY, color: "white" }}>{sibuk ? "Mengirim…" : "Kirim keterangan"}</button>
                  <button disabled={sibuk} onClick={() => setMode("")} style={{ ...tombol, width: "auto", border: "1.5px solid #CBD5E1", background: "white", color: "#475569", fontSize: 14 }}>Batal</button>
                </div>
              </div>}
          {ubah && <button onClick={() => { setUbah(false); setMode(""); }} style={{ border: "none", background: "none", color: "#64748B", fontSize: 13, cursor: "pointer" }}>Tidak jadi mengubah</button>}
        </div>}

        {d && d.berlaku && d.berkas && (d.berkas.undangan || d.berkas.sambutan) && <div style={{ ...kartu, display: "grid", gap: 10 }}>
          <div style={{ fontSize: 15, fontWeight: 800 }}>Berkas kegiatan</div>
          {d.berkas.undangan && <a href={d.berkas.undangan.url} target="_blank" rel="noopener noreferrer" style={tautanBerkas}>
            <span style={{ fontSize: 22 }}>📨</span><span style={{ flex: 1 }}><b>Undangan</b><br /><span style={kecil}>{d.berkas.undangan.nama}</span></span><span style={{ color: "#94A3B8" }}>›</span></a>}
          {d.berkas.sambutan && d.berkas.sambutan.url && <a href={d.berkas.sambutan.url} target="_blank" rel="noopener noreferrer" style={tautanBerkas}>
            <span style={{ fontSize: 22 }}>🎤</span><span style={{ flex: 1 }}><b>Naskah sambutan (final)</b><br /><span style={kecil}>{d.berkas.sambutan.nama}</span></span><span style={{ color: "#94A3B8" }}>›</span></a>}
          {d.berkas.sambutan && !d.berkas.sambutan.url && <div style={{ ...tautanBerkas, background: "#F8FAFC", color: "#64748B" }}>
            <span style={{ fontSize: 22 }}>🎤</span><span style={{ flex: 1 }}><b style={{ color: "#334155" }}>Naskah sambutan</b><br /><span style={kecil}>Sedang disiapkan. Buka kembali tautan ini nanti untuk naskah final.</span></span></div>}
        </div>}

        {d && galat && <div style={{ color: "#B91C1C", fontWeight: 700, fontSize: 14 }}>{galat}</div>}
        <div style={{ fontSize: 12, color: "#64748B", textAlign: "center", lineHeight: 1.6 }}>
          Pertanyaan: Protokol Pemerintah Kota Tarakan<br /><a href="https://wa.me/628115961116" style={{ color: "#1D4ED8", fontWeight: 700 }}>+62 811-5961-116</a>
        </div>
      </div>
    </div>
  );
}
