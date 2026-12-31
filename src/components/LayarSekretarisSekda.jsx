/**
 * src/components/LayarSekretarisSekda.jsx — layar utama akun Sekretaris
 * Sekda: acara yang diwakili Sekda, dan tombol konfirmasi kehadirannya. Agenda
 * pimpinan selengkapnya ada di menu Agenda Pimpinan (lihat saja).
 *
 * Aturannya di lib/sekda.js dan diperiksa lagi oleh peladen
 * (api/_disposisi.js, op=konfirmasi_sekretaris): tombol terbuka sesudah WA ke
 * Sekda terkirim, dan jawaban Sekda sendiri tidak dapat diganti dari sini.
 */
import React, { useEffect, useState } from "react";
import { sesiFetch } from "../roomAuth";
import { TombolBerkas, TombolNaskah } from "./NaskahSambutan.jsx";
import { bacaDraf, hapusDraf, tulisDraf } from "../lib/drafIsian.js";
import { tanggalPanjang } from "../lib/agendaStaf.js";
import { agendaSekda, menungguWA, sisiSekda } from "../lib/sekda.js";
import { kabarPenunjukan, segarkanStatus, useStatusDisposisi } from "../lib/statusDisposisi.js";
import { epochAkhir, jamMulaiLayar, jamSelesaiLayar, keteranganSetempat, sudahSelesai, urutAcara } from "../lib/zona.js";
import { TandaTerbatas } from "./AksesTerbatas.jsx";

const NAVY = "#0A1628";
const LABEL = { wk: "Wali Kota", wwk: "Wakil Wali Kota" };
const titik = (j) => String(j || "").replace(":", ".");
const pukul = (w) => titik(new Date(new Date(w).getTime() + 8 * 3600000).toISOString().slice(11, 16)) + " WITA";
const kapan = (w) => { const d = new Date(new Date(w).getTime() + 8 * 3600000).toISOString().slice(0, 10); return tanggalPanjang(d) + " pukul " + pukul(w); };
const tombol = { minHeight: 46, padding: "10px 14px", borderRadius: 12, fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" };
const putih = { ...tombol, border: "1.5px solid #CBD5E1", background: "white", color: "#334155" };

/** Jawaban untuk satu penunjukan: `t` dari kabarPenunjukan (WA dan jawabannya). */
function Jawaban({ ev, pim, t, username, showT }) {
  const kunci = "sekda:" + username + ":" + ev.id + ":" + pim;
  const [ket, setKet] = useState(() => bacaDraf(kunci)?.isi?.ket || "");
  const [mode, setMode] = useState(() => (ket ? "lain" : ""));   // "" | "lain"
  const [ubah, setUbah] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const tulis = (v) => { setKet(v); if (v.trim()) tulisDraf(kunci, { ket: v }); else hapusDraf(kunci); };
  const kirim = async (jawaban) => {
    setSibuk(true);
    try {
      const r = await sesiFetch("/api/whatsapp?op=konfirmasi_sekretaris", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ev.id, pim, jawaban, keterangan: jawaban === "lain" ? ket : "" }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Jawaban belum tersimpan. Silakan coba lagi.");
      tulis(""); setMode(""); setUbah(false);
      showT(jawaban === "hadir" ? "✅ Kehadiran Sekda sudah dikonfirmasi" : "📝 Keterangan sudah disampaikan");
    } catch (e) { showT(e.message || "Jaringan bermasalah. Silakan coba lagi.", "error"); }
    await segarkanStatus();
    setSibuk(false);
  };

  const jw = t.jawaban;
  if (jw && !(ubah && jw.oleh === "sekretaris")) {
    const hadir = jw.jawaban === "hadir", sendiri = jw.oleh !== "sekretaris";
    return <div style={{ padding: "12px 14px", borderRadius: 12, background: hadir ? "#F0FDF4" : "#FFFBEB", border: "1px solid " + (hadir ? "#BBF7D0" : "#FDE68A") }}>
      <div style={{ fontSize: 15, fontWeight: 800, color: hadir ? "#166534" : "#92400E" }}>{hadir ? "✅ Sekda siap hadir" : "📝 Sekda memberi keterangan"}</div>
      {jw.keterangan && <div style={{ fontSize: 14, color: "#334155", marginTop: 4, lineHeight: 1.45 }}>“{jw.keterangan}”</div>}
      <div style={{ fontSize: 13, color: "#52607A", marginTop: 4, lineHeight: 1.45 }}>
        {(sendiri ? "Dijawab Sekda sendiri, " : "Dijawab lewat akun ini, ") + kapan(jw.waktu) + "."}{sendiri ? " Jawaban beliau yang berlaku." : ""}
      </div>
      {!sendiri && !sudahSelesai(ev) && <button onClick={() => setUbah(true)} style={{ ...putih, width: "100%", marginTop: 10, fontSize: 14 }}>Ubah jawaban</button>}
    </div>;
  }
  if (sudahSelesai(ev)) return <div style={{ fontSize: 14, color: "#52607A" }}>Kehadiran tidak dikonfirmasi.</div>;
  if (menungguWA(t)) return <div style={{ padding: "12px 14px", borderRadius: 12, background: "#F8FAFC", border: "1px solid #E2E8F0", fontSize: 14, color: "#475569", lineHeight: 1.45 }}>
    ⏳ {t.kode === "tenang" ? "WA ke Sekda dikirim pukul " + pukul(t.tenangPada) + "." : "WA ke Sekda sedang dikirim."} Tombol konfirmasi terbuka sesudahnya.
  </div>;
  const sampai = t.otomatisOk || t.kode === "manual";
  return <div style={{ display: "grid", gap: 8 }}>
    <div style={{ fontSize: 13.5, color: "#52607A", lineHeight: 1.45 }}>
      {sampai ? "📨 WA sudah dikirim ke Sekda pukul " + pukul(t.waktu) + ", belum dijawab." : "⚠️ WA ke Sekda belum terkirim. Kehadiran tetap dapat dikonfirmasi di sini."}
    </div>
    <button disabled={sibuk} onClick={() => kirim("hadir")} style={{ ...tombol, border: "none", background: "#15803D", color: "white", opacity: sibuk ? 0.6 : 1 }}>✅ Ya, Sekda hadir</button>
    {mode !== "lain"
      ? <button disabled={sibuk} onClick={() => setMode("lain")} style={putih}>📝 Keterangan lain…</button>
      : <>
        <textarea aria-label="Keterangan" value={ket} onChange={(e) => tulis(e.target.value.slice(0, 300))} rows={3} data-draf=""
          placeholder="mis. Berhalangan karena tugas lain, mohon dialihkan"
          style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 12, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", resize: "vertical" }} />
        <div style={{ display: "flex", gap: 8 }}>
          <button disabled={sibuk || ket.trim().length < 3} onClick={() => kirim("lain")} style={{ ...tombol, flex: 1, border: "none", background: ket.trim().length < 3 ? "#94A3B8" : NAVY, color: "white" }}>{sibuk ? "Mengirim…" : "Kirim keterangan"}</button>
          <button disabled={sibuk} onClick={() => { tulis(""); setMode(""); }} style={{ ...putih, fontSize: 14 }}>Batal</button>
        </div>
      </>}
    {ubah && <button disabled={sibuk} onClick={() => { setUbah(false); setMode(""); }} style={{ minHeight: 44, border: "none", background: "none", color: "#52607A", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>Tidak jadi mengubah</button>}
  </div>;
}

function Kartu({ ev, st, username, showT }) {
  const jam = titik(jamMulaiLayar(ev)), selesai = titik(jamSelesaiLayar(ev)), setempat = keteranganSetempat(ev);
  const pil = { minHeight: 44, padding: "0 14px", borderRadius: 22, border: "1px solid #CBD5E1", background: "white", color: "#1D4ED8", fontSize: 14, fontWeight: 700 };
  return <div id={"ev-" + ev.id} style={{ background: "white", borderRadius: 16, padding: 16, marginBottom: 12, border: "1px solid #E2E8F0", boxShadow: "0 2px 10px rgba(10,22,40,0.06)" }}>
    <div style={{ fontSize: 14, fontWeight: 700, color: "#334155" }}>{tanggalPanjang(ev.tanggal)}{jam ? " · " + jam + (selesai ? "–" + selesai : "") + " WITA" : ""}</div>
    {setempat && <div style={{ fontSize: 13, color: "#52607A", marginTop: 2 }}>{setempat}</div>}
    <div style={{ fontSize: 17, fontWeight: 800, color: "#0F172A", marginTop: 4, lineHeight: 1.35, overflowWrap: "anywhere" }}><TandaTerbatas ev={ev} gaya={{ fontSize: 13 }}/>{ev.namaAcara}</div>
    <div style={{ fontSize: 14, color: "#52607A", marginTop: 4, lineHeight: 1.4 }}>{[ev.lokasi || ev.penyelenggara, ev.pakaian].filter(Boolean).join(" · ") || "Tempat menyusul"}</div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: ev.undanganFile || ev.sambutanFile ? 10 : 0 }}>
      <TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara} showT={showT} style={pil}>✉️ Undangan</TombolBerkas>
      <TombolNaskah ev={ev} varian="chip" showT={showT} />
    </div>
    {sisiSekda(ev).map((pim) => {
      const t = st.dimuat ? kabarPenunjukan(ev, pim, st) : null;
      return <div key={pim} style={{ marginTop: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#6D28D9", marginBottom: 6 }}>Mewakili {LABEL[pim]}</div>
        {t ? <Jawaban ev={ev} pim={pim} t={t} username={username} showT={showT} />
          : <div style={{ fontSize: 14, color: "#52607A" }}>{st.dimuat ? "Status belum tersedia." : "Memuat status konfirmasi…"}</div>}
      </div>;
    })}
  </div>;
}

export default function LayarSekretarisSekda({ events, username, showT }) {
  const st = useStatusDisposisi();
  const [, detak] = useState(0);
  const [lama, setLama] = useState(false);
  const milik = events.filter(agendaSekda);
  const tugas = (ev) => sisiSekda(ev).map((pim) => (st.dimuat ? kabarPenunjukan(ev, pim, st) : null)).filter(Boolean);
  const mendatang = milik.filter((ev) => !sudahSelesai(ev)).sort(urutAcara);
  const perlu = mendatang.filter((ev) => tugas(ev).some((t) => !t.jawaban));
  const sudah = mendatang.filter((ev) => !perlu.includes(ev));
  const lewat = milik.filter((ev) => sudahSelesai(ev)).sort((a, b) => epochAkhir(b) - epochAkhir(a)).slice(0, 20);

  // Tombol terbuka sendiri begitu WA ke Sekda terkirim.
  const tunggu = Math.min(...perlu.flatMap(tugas).filter((t) => !t.jawaban && menungguWA(t)).map((t) => t.tenangPada || 0));
  useEffect(() => {
    if (!Number.isFinite(tunggu)) return undefined;
    const h = setTimeout(() => { segarkanStatus({ sapu: true }).finally(() => detak((n) => n + 1)); }, Math.max(20000, tunggu - Date.now() + 5000));
    return () => clearTimeout(h);
  });

  const judul = (teks) => <div style={{ fontSize: 15, fontWeight: 800, color: "#0F172A", margin: "6px 2px 10px" }}>{teks}</div>;
  const kartu = (ev) => <Kartu key={ev.id} ev={ev} st={st} username={username} showT={showT} />;
  return <div style={{ maxWidth: 640, margin: "0 auto", paddingBottom: 24 }}>
    <div style={{ fontSize: 14, color: "#52607A", lineHeight: 1.5, margin: "0 2px 14px" }}>
      Acara pimpinan yang diwakili Sekda. Yang lebih dulu menjawab langsung tercatat, dan Sekda tetap dapat mengubahnya lewat tautan di WA.
    </div>
    {!mendatang.length && <div style={{ background: "white", borderRadius: 16, border: "1px solid #E2E8F0", padding: "28px 18px", textAlign: "center", color: "#52607A", fontSize: 15, marginBottom: 14 }}>
      Belum ada acara yang diwakilkan ke Sekda.</div>}
    {perlu.length > 0 && <>{judul("Perlu dikonfirmasi (" + perlu.length + ")")}{perlu.map(kartu)}</>}
    {sudah.length > 0 && <>{judul(st.dimuat ? "Sudah dijawab" : "Acara mendatang")}{sudah.map(kartu)}</>}
    {lewat.length > 0 && <button onClick={() => setLama(!lama)} style={{ ...putih, width: "100%", fontSize: 14, marginBottom: 12 }}>{lama ? "Tutup acara yang sudah lewat" : "Lihat acara yang sudah lewat (" + lewat.length + ")"}</button>}
    {lama && lewat.map(kartu)}
  </div>;
}
