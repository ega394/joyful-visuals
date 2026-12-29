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
import React, { useContext, useState } from "react";
import { createPortal } from "react-dom";
import { jawabanWawali } from "../lib/jejakKehadiran.js";
import { useTombolKembali } from "../lib/kembali.js";
import { kabarPenunjukan, pilihanPerwakilan, useStatusDisposisi } from "../lib/statusDisposisi.js";
import { KonteksAgenda, LABEL_TEMU, perluTimbang, tugasLain } from "../lib/tugasPejabat.js";
import { epochAkhir } from "../lib/zona.js";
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

const WARNA_TEMU = {
  bentrok: { ikon: "🔴", c: "#B91C1C", bg: "#FEF2F2", bd: "#FCA5A5" },
  mungkin: { ikon: "🟠", c: "#9A3412", bg: "#FFF7ED", bd: "#FDBA74" },
  dekat: { ikon: "🟡", c: "#92400E", bg: "#FFFBEB", bd: "#FDE68A" },
  sehari: { ikon: "🟡", c: "#92400E", bg: "#FFFBEB", bd: "#FDE68A" },
};

/** Satu baris di bawah nama pejabat: tugas lainnya di sekitar acara ini. */
export function KeteranganTugas({ ev, nama, kosong = true }) {
  const events = useContext(KonteksAgenda);
  if (!ev || !ev.tanggal || !events.length) return null;
  const t = tugasLain(events, ev, nama);
  const gaya = { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13, lineHeight: 1.4, marginTop: 2 };
  if (!t.length) return kosong ? <span style={{ ...gaya, color: "#64748B" }}>Belum ada tugas pada hari itu</span> : null;
  const w = WARNA_TEMU[t[0].tingkat];
  return (
    <span style={{ ...gaya, color: w.c, fontWeight: 600 }}>
      {w.ikon} {LABEL_TEMU[t[0].tingkat]}: {t[0].jam} · {t[0].ev.namaAcara}{t.length > 1 ? " (+" + (t.length - 1) + " tugas lain)" : ""}
    </span>
  );
}

/** Rincian tugas lain pejabat yang sudah dipilih, tepat di atas tombol kirim. */
function PeringatanTugas({ nama, tugas }) {
  if (!tugas.length) return null;
  const w = WARNA_TEMU[tugas[0].tingkat];
  return (
    <div role="status" style={{ background: w.bg, border: "1.5px solid " + w.bd, borderRadius: 12, padding: "10px 12px", marginBottom: 10, fontSize: 13.5, lineHeight: 1.45, color: w.c }}>
      <div style={{ fontWeight: 800 }}>{nama} sudah ditugaskan:</div>
      {tugas.slice(0, 2).map((t) => (
        <div key={t.ev.id} style={{ marginTop: 4 }}>
          {WARNA_TEMU[t.tingkat].ikon} <b>{t.ev.namaAcara}</b><br />
          {t.ev.tanggal !== tugas[0].ev.tanggal ? t.ev.tanggal + ", " : ""}{t.jam}{t.ev.lokasi ? " · " + t.ev.lokasi : ""} · {t.sebagai}
        </div>
      ))}
      {tugas.length > 2 && <div style={{ marginTop: 4 }}>dan {tugas.length - 2} tugas lain</div>}
    </div>
  );
}

/**
 * Lembar "Diwakilkan kepada siapa?".
 *   untukWaliKota : tampilkan pilihan Wakil Wali Kota paling atas
 *   onPilih(nama, { keWawali }) : dipanggil saat pimpinan menekan Kirim
 *   kini          : pejabat yang sedang ditunjuk (saat mengubah)
 *   subjudul      : pengganti nama acara;  peringatan(nama) : catatan di bawah nama yang diketik
 * Pejabatnya dari Buku Pejabat, dikelompokkan menurut jenjang jabatan.
 */
export function LembarPerwakilan({ ev, untukWaliKota, onPilih, onTutup, kini = "", subjudul = "", peringatan = null }) {
  const [pilih, setPilih] = useState("");
  const [lain, setLain] = useState("");
  useTombolKembali(onTutup);
  useStatusDisposisi();   // daftar ikut berubah begitu Buku Pejabat termuat

  const panjang = pilihanPerwakilan().length > BATAS_DAFTAR_PENDEK;   // tombol kirim tetap terlihat
  const akhir = pilih === "__lain__" ? lain.trim() : pilih;
  const tugas = tugasLain(useContext(KonteksAgenda), ev, akhir);
  const tetap = tugas.length > 0 && perluTimbang(tugas[0].tingkat);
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
          {kini === o.nama && <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#5B21B6", marginTop: 2 }}>Ditunjuk sekarang</span>}
          {o.nama !== "__lain__" && <KeteranganTugas ev={ev} nama={o.nama} />}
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

        <div style={panjang || tugas.length ? { position: "sticky", bottom: "calc(-1 * max(16px, env(safe-area-inset-bottom)))", margin: "0 -18px", padding: "8px 18px", paddingBottom: "max(16px, env(safe-area-inset-bottom))", marginBottom: "calc(-1 * max(16px, env(safe-area-inset-bottom)))", background: "white", boxShadow: "0 -10px 12px -8px rgba(10,22,40,0.12)" } : undefined}>
        <PeringatanTugas nama={akhir} tugas={tugas} />
        <button type="button" onClick={kirim} disabled={!akhir}
          style={{ width: "100%", minHeight: 56, borderRadius: 14, border: "none", fontSize: 16, fontWeight: 800, fontFamily: "inherit", cursor: akhir ? "pointer" : "default",
            background: akhir ? "linear-gradient(135deg,#7C3AED,#6D28D9)" : "#E2E8F0", color: akhir ? "white" : "#94A3B8" }}>
          {akhir ? (tetap ? "Tetap wakilkan kepada " : "Wakilkan kepada ") + akhir : "Pilih yang mewakili"}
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

const jamWita = (w) => new Date(w).toLocaleTimeString("id-ID", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit" }).replace(":", ".");

/** Jawaban pejabat yang mewakili, atau Wakil Wali Kota bila didisposisikan ke beliau: { teks, c, bg, bd, lain } atau null (tidak ada yang perlu ditampilkan). */
export function jawabanWakil(ev, sisi, st) {
  const w = sisi === "wk" ? jawabanWawali(ev) : null;
  if (w) {
    const hijau = { c: "#047857", bg: "#ECFDF5", bd: "#6EE7B7" }, kuning = { c: "#92400E", bg: "#FFFBEB", bd: "#FCD34D" };
    if (w.status === "hadir") return { teks: "✅ Siap hadir" + (w.waktu ? ", dijawab pukul " + jamWita(w.waktu) : ""), singkat: "✅ Siap hadir", ...hijau };
    if (w.status === "tidak_hadir") return { teks: "Wakil Wali Kota berhalangan, belum ada yang mewakili acara ini.", singkat: "⚠️ Tidak bisa hadir", ...kuning, lain: true };
    if (w.status === "diwakilkan") {
      // Sampai ke jawaban pejabatnya, supaya jelas siapa yang benar-benar hadir.
      const t = "↪ Menunjuk " + (w.wakil || "pejabat lain, nama belum diisi");
      const p = w.wakil ? jawabanWakil(ev, "wwk", st) : null;
      if (!p) return { teks: t, singkat: t, c: "#5B21B6", bg: "#F5F3FF", bd: "#C4B5FD" };
      return { ...p, teks: t + ". " + p.teks + (p.lain ? ". Penggantinya diputuskan Wakil Wali Kota." : ""), singkat: t + ", " + p.singkat.replace(/\p{L}/u, (h) => h.toLowerCase()), lain: false };
    }
    return epochAkhir(ev) < Date.now() ? null : { teks: "⏳ Belum menjawab", singkat: "⏳ Belum menjawab", c: "#475569", bg: "#F8FAFC", bd: "#E2E8F0" };
  }
  if (!st.dimuat) return null;
  const t = kabarPenunjukan(ev, sisi, st);
  if (!t) return null;
  const jw = t.jawaban;
  if (jw && jw.jawaban === "hadir") return { teks: "✅ Siap hadir, dijawab pukul " + jamWita(jw.waktu), singkat: "✅ Siap hadir", c: "#047857", bg: "#ECFDF5", bd: "#6EE7B7" };
  if (jw) return { teks: "⚠️ Keterangan: “" + jw.keterangan + "”", singkat: "⚠️ Memberi keterangan", c: "#92400E", bg: "#FFFBEB", bd: "#FCD34D", lain: true };
  if (epochAkhir(ev) < Date.now()) return null;
  const sampai = t.otomatisOk || t.kode === "manual";
  const teks = sampai ? "⏳ Belum menjawab" : "📨 Belum dikabari";
  return { teks, singkat: teks, c: "#475569", bg: "#F8FAFC", bd: "#E2E8F0" };
}

/** Baris ringkas di kartu agenda. Wali Kota: "Mewakili Bapak: Sekretaris Daerah, ✅ siap hadir"; Wakil: "Sekretaris Daerah: ✅ Siap hadir". */
export function BarisJawabanWakil({ ev, sisi, gelap = false, gaya }) {
  const j = jawabanWakil(ev, sisi, useStatusDisposisi());
  if (!j) return null;
  return <div style={{ fontSize: 13, fontWeight: 700, color: gelap ? "white" : j.c, marginTop: 4, lineHeight: 1.4, ...gaya }}>
    {sisi === "wk"
      ? "Mewakili Bapak: " + namaPerwakilan(ev, sisi) + ", " + j.singkat.replace(/\p{L}/u, (h) => h.toLowerCase())
      : namaPerwakilan(ev, sisi) + ": " + j.singkat}
  </div>;
}

/**
 * Konfirmasi kehadiran lengkap — dipakai pimpinan dan ajudan di semua tampilan.
 * Belum ada status: tiga tombol. Sudah ada: lencana + tombol Ubah. "Ubah" hanya
 * membuka pilihan; jawaban lama tetap berlaku sampai yang baru dipilih.
 *   sisi   : "wk" | "wwk"         oleh : nilai statusXX_by ("walikota" | "ajudan" | ...)
 *   hanyaPerlu : tanpa lencana dan tombol Ubah (kartu ringkas pimpinan; "Ubah" ada di rinciannya)
 *   saya   : lencana "Saya hadir" dan jawaban pejabat yang mewakili (akun pimpinan sendiri)
 */
export function KonfirmasiKehadiran({ ev, sisi, oleh, upd, showT, gelap = false, saya = false, hanyaPerlu = false, pesan = "" }) {
  const [lembar, setLembar] = useState(false);
  const [ubah, setUbah] = useState(false);
  const [tarik, setTarik] = useState(false);
  const status = useStatusDisposisi();
  const st = sisi === "wk" ? ev.statusWK : ev.statusWWK;
  const wakil = namaPerwakilan(ev, sisi);

  const selesaiUbah = () => { setUbah(false); setTarik(false); };
  const tetapkan = (s) => {
    selesaiUbah();
    if (s === st) return;
    upd(ev.id, patchKehadiran(sisi, s, oleh));
    showT((pesan ? pesan + ": " : "") + (s === "hadir" ? "Hadir ✓" : "Tidak hadir"));
  };
  const wakilkan = (nama, { keWawali }) => {
    setLembar(false);
    selesaiUbah();
    if (st === "diwakilkan" && nama === wakil) return;
    upd(ev.id, patchKehadiran(sisi, "diwakilkan", oleh, nama, keWawali));
    showT((pesan ? pesan + ": " : "") + "Diwakilkan kepada " + nama);
  };

  const lembarnya = lembar && <LembarPerwakilan ev={ev} untukWaliKota={sisi === "wk"} kini={st === "diwakilkan" ? wakil : ""} onPilih={wakilkan} onTutup={() => setLembar(false)} />;
  const kecil = (warna) => ({ flex: "1 0 auto", minHeight: 44, padding: "0 12px", borderRadius: 22, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
    background: gelap ? "rgba(255,255,255,0.12)" : "#F1F5F9", color: warna || (gelap ? "white" : "#475569") });

  if (st && !ubah) {
    const jw = saya && st === "diwakilkan" && !gelap ? jawabanWakil(ev, sisi, status) : null;
    const w = st === "hadir" ? { bg: "#ECFDF5", bd: "#6EE7B7", c: "#047857", i: "✓", t: saya ? "Saya hadir" : "Hadir" }
      : st === "tidak_hadir" ? { bg: "#FEF2F2", bd: "#FCA5A5", c: "#B91C1C", i: "✕", t: "Tidak hadir" }
      : { bg: "#F5F3FF", bd: "#C4B5FD", c: "#5B21B6", i: "↪", t: "Diwakilkan" };
    return (<>
      {!hanyaPerlu && <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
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
        <button type="button" onClick={(e) => { e.stopPropagation(); setUbah(true); }}
          style={{ flexShrink: 0, minHeight: 44, padding: "0 16px", borderRadius: 22, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
            background: gelap ? "rgba(255,255,255,0.12)" : "#F1F5F9", color: gelap ? "white" : "#475569" }}>
          Ubah
        </button>
      </div>}
      {jw && (
        <div style={{ marginTop: hanyaPerlu ? 0 : 8, padding: "10px 14px", borderRadius: 12, background: jw.bg, border: "1.5px solid " + jw.bd, color: jw.c, fontSize: 14, fontWeight: 700, lineHeight: 1.45 }}>
          {jw.teks}
          {jw.lain && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setLembar(true); }}
              style={{ display: "block", width: "100%", minHeight: 44, marginTop: 8, borderRadius: 12, border: "none", background: "#6D28D9", color: "white", fontSize: 14, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>
              Pilih pejabat lain
            </button>
          )}
        </div>
      )}
      {lembarnya}
    </>);
  }
  return (
    <>
      <TigaTombolKehadiran gelap={gelap} ditekan={st || undefined} onHadir={() => tetapkan("hadir")} onTidakHadir={() => tetapkan("tidak_hadir")} onDiwakilkan={() => setLembar(true)} />
      {st && (tarik
        ? <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 13.5, lineHeight: 1.45, marginBottom: 8, color: gelap ? "white" : "#334155" }}>
              Agenda ini kembali ke <b>belum dikonfirmasi</b>.{st === "diwakilkan" && wakil ? " Penunjukan " + wakil + " dicabut, dan ia menerima WA pembatalan bila sudah dikabari." : ""}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={kecil()} onClick={(e) => { e.stopPropagation(); setTarik(false); }}>Tidak</button>
              <button type="button" style={kecil(gelap ? "#FCA5A5" : "#B91C1C")} onClick={(e) => { e.stopPropagation(); selesaiUbah(); upd(ev.id, patchKehadiran(sisi, null, oleh)); }}>Ya, tarik keputusan</button>
            </div>
          </div>
        : <div style={{ display: "flex", flexDirection: "column", marginTop: 10 }}>
            <button type="button" style={kecil()} onClick={(e) => { e.stopPropagation(); selesaiUbah(); }}>Batal mengubah</button>
            <button type="button" onClick={(e) => { e.stopPropagation(); setTarik(true); }}
              style={{ alignSelf: "center", minHeight: 44, padding: "0 14px", border: "none", background: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600, textDecoration: "underline", color: gelap ? "rgba(255,255,255,0.8)" : "#64748B" }}>
              Tarik keputusan
            </button>
          </div>)}
      {lembarnya}
    </>
  );
}
