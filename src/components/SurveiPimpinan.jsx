/**
 * SurveiPimpinan.jsx — Survei Kepuasan Pimpinan atas Layanan Keprotokolan
 * dan Komunikasi Pimpinan (IKU 1).
 *
 *  - SurveiPimpinan          : halaman formulir untuk Wali Kota / Wakil Wali Kota
 *                              (menu "Survei Layanan"), terbuka tgl 1–15
 *                              Januari untuk tahun sebelumnya.
 *  - AjakanSurveiPimpinan    : kartu ajakan di beranda pimpinan selama formulir
 *                              terbuka dan belum diisi.
 *  - FormulirSurvei          : formulir itu sendiri; juga dipakai Kabag untuk
 *                              memasukkan kuesioner cetak.
 *  - RincianSurveiPimpinan   : rincian hasil setahun di kartu IKU 1.
 *
 * Butir, skala, dan rumus dari lib/surveiPimpinan.js — sama dengan kuesioner cetak.
 */
import React, { useEffect, useState } from "react";
import {
  BUTIR, BAGIAN, SKALA, SARAN, SARAN_MAKS, LABEL_RESPONDEN, RESPONDEN, periksaJawaban, fmtTanggal, labelPeriode, kategoriNilai,
} from "../lib/surveiPimpinan.js";
import LembarSurvei from "./LembarSurvei.jsx";

const NAVY = "#0A1628", GOLD = "#C9A84C", ABU = "#64748B", GARIS = "#E4EAF2";
const MERAH = "#B91C1C", KUNING = "#B45309";
const URL_SURVEI = "/api/room-booking?op=survei_pimpinan";

const fmtWaktu = (t) => t ? new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Makassar", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
}).format(new Date(t)).replace(/\./g, ":") + " WITA" : "";

async function minta(ambil, url, opsi) {
  const r = await ambil(url, opsi);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Gagal menghubungi peladen.");
  return d;
}

// ── Formulir ───────────────────────────────────────────────────────
export function FormulirSurvei({ ambil, showT, isMobile, judul, sub, awal, ekstra, onTerkirim, tombol = "Kirim penilaian" }) {
  const [jawaban, setJawaban] = useState(() => ({ ...(awal?.jawaban || {}) }));
  const [saran, setSaran] = useState(() => ({ ...(awal?.saran || {}) }));
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  const terjawab = BUTIR.filter((b) => Number.isInteger(jawaban[b.kode])).length;

  const kirim = async () => {
    const salah = periksaJawaban(jawaban, saran);
    if (salah) {
      setGalat(salah);
      const b = BUTIR.find((x) => !Number.isInteger(jawaban[x.kode]));
      if (b) document.getElementById("butir-" + b.kode)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSibuk(true); setGalat("");
    try {
      const d = await minta(ambil, URL_SURVEI, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jawaban, saran, ...(ekstra || {}) }),
      });
      onTerkirim && onTerkirim(d);
    } catch (e) { setGalat(e.message); showT && showT(e.message, "warn"); }
    setSibuk(false);
  };

  const pilihGaya = (aktif, tm) => ({
    flex: tm ? "0 0 auto" : 1, minWidth: tm ? 44 : 0, padding: isMobile ? "9px 2px" : "8px 4px", borderRadius: 9, cursor: "pointer",
    border: "1.5px solid " + (aktif ? NAVY : "#CBD5E1"), background: aktif ? NAVY : "white", color: aktif ? "white" : NAVY,
    fontWeight: 800, fontSize: 13, fontFamily: "inherit", lineHeight: 1.15,
  });

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: isMobile ? "4px 0 24px" : "8px 0 32px" }}>
      <div style={{ background: `linear-gradient(135deg,${NAVY} 0%,#1E3A6E 100%)`, color: "white", borderRadius: 16, padding: isMobile ? 16 : "18px 22px", marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: GOLD, textTransform: "uppercase" }}>Survei Kepuasan Layanan</div>
        <div style={{ fontSize: isMobile ? 16 : 18, fontWeight: 800, marginTop: 4, lineHeight: 1.35 }}>{judul}</div>
        {sub && <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.75)", marginTop: 6, lineHeight: 1.5 }}>{sub}</div>}
      </div>

      <div style={{ background: "#F8FAFC", border: "1px solid " + GARIS, borderRadius: 12, padding: "10px 12px", fontSize: 12.5, color: "#334155", lineHeight: 1.6, marginBottom: 12 }}>
        Pilih satu nilai untuk setiap pernyataan: <b>1</b> Tidak baik · <b>2</b> Kurang baik · <b>3</b> Baik · <b>4</b> Sangat baik.
        Pilih <b>TM</b> (tidak menilai) bila layanan itu tidak Bapak terima pada periode ini.
      </div>

      {BAGIAN.map((g) => (
        <div key={g.kode} style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.6, color: ABU, textTransform: "uppercase", margin: "4px 2px 8px" }}>{g.kode}. {g.nama}</div>
          <div style={{ display: "grid", gap: 8 }}>
            {BUTIR.filter((b) => b.bagian === g.kode).map((b) => {
              const v = jawaban[b.kode];
              return (
                <div key={b.kode} id={"butir-" + b.kode} style={{ background: "white", border: "1px solid " + (galat && !Number.isInteger(v) ? "#FCA5A5" : GARIS), borderRadius: 12, padding: "11px 12px" }}>
                  <div style={{ fontSize: 13.5, color: NAVY, fontWeight: 600, lineHeight: 1.45, marginBottom: 9 }}>
                    <span style={{ color: ABU, fontWeight: 800, marginRight: 6 }}>{b.no}.</span>{b.teks}
                  </div>
                  <div role="radiogroup" aria-label={"Penilaian butir " + b.no} style={{ display: "flex", gap: 6 }}>
                    {SKALA.map((s) => (
                      <button key={s.nilai} type="button" role="radio" aria-checked={v === s.nilai} title={s.label}
                        onClick={() => setJawaban((j) => ({ ...j, [b.kode]: s.nilai }))} style={pilihGaya(v === s.nilai, s.nilai === 0)}>
                        {s.pendek || s.nilai}
                        {!isMobile && s.nilai !== 0 && <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.8, marginTop: 2 }}>{s.label}</div>}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.6, color: ABU, textTransform: "uppercase", margin: "4px 2px 8px" }}>D. Saran dan arahan (tidak wajib)</div>
      <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
        {SARAN.map((s, i) => (
          <label key={s.kode} style={{ background: "white", border: "1px solid " + GARIS, borderRadius: 12, padding: "11px 12px", display: "block" }}>
            <div style={{ fontSize: 13.5, color: NAVY, fontWeight: 600, marginBottom: 6 }}>{i + 1}. {s.tanya}</div>
            <textarea value={saran[s.kode] || ""} maxLength={SARAN_MAKS} rows={3}
              onChange={(e) => setSaran((x) => ({ ...x, [s.kode]: e.target.value }))}
              style={{ width: "100%", boxSizing: "border-box", border: "1px solid #CBD5E1", borderRadius: 9, padding: "8px 10px", fontSize: 14, fontFamily: "inherit", resize: "vertical" }} />
          </label>
        ))}
      </div>

      {galat && <div style={{ fontSize: 13, color: MERAH, fontWeight: 700, marginBottom: 8 }}>{galat}</div>}
      <button type="button" onClick={kirim} disabled={sibuk}
        style={{ width: "100%", padding: "13px 16px", borderRadius: 12, border: "none", background: sibuk ? "#94A3B8" : NAVY, color: "white", fontWeight: 800, fontSize: 15, cursor: sibuk ? "wait" : "pointer", fontFamily: "inherit" }}>
        {sibuk ? "Mengirim…" : `${tombol} (${terjawab}/${BUTIR.length} butir)`}
      </button>
    </div>
  );
}

// ── Halaman pimpinan ───────────────────────────────────────────────
export default function SurveiPimpinan({ ambil, showT, isMobile }) {
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState("");
  const [ubah, setUbah] = useState(false);
  useEffect(() => {
    let batal = false;
    minta(ambil, URL_SURVEI).then((d) => { if (!batal) setData(d); }).catch((e) => { if (!batal) setGalat(e.message); });
    return () => { batal = true; };
  }, [ambil]);

  const kotak = (isi) => (
    <div style={{ maxWidth: 640, margin: "24px auto", background: "white", border: "1px solid " + GARIS, borderRadius: 16, padding: "22px 20px", textAlign: "center", color: NAVY, lineHeight: 1.6 }}>{isi}</div>
  );
  if (galat) return kotak(<div style={{ color: MERAH, fontWeight: 700 }}>{galat}</div>);
  if (!data) return kotak(<div style={{ color: ABU }}>Memuat…</div>);
  if (!data.periode) return kotak(<>
    <div style={{ fontSize: 30 }}>📝</div>
    <div style={{ fontWeight: 800, fontSize: 16, marginTop: 6 }}>Survei sedang tidak dibuka</div>
    <div style={{ fontSize: 13.5, color: ABU, marginTop: 6 }}>
      Penilaian <b>{data.berikutnya?.label}</b> dibuka tanggal <b>{fmtTanggal(data.berikutnya?.buka)}</b> s.d. <b>{fmtTanggal(data.berikutnya?.tutup)}</b>.
    </div>
  </>);

  const p = data.periode;
  if (data.isian && !ubah) return kotak(<>
    <div style={{ fontSize: 30 }}>✅</div>
    <div style={{ fontWeight: 800, fontSize: 16, marginTop: 6 }}>Terima kasih, Bapak</div>
    <div style={{ fontSize: 13.5, color: ABU, marginTop: 6 }}>
      Penilaian {p.label} telah diterima {fmtWaktu(data.isian.diubah_at || data.isian.dikirim_at)}.
      Bapak masih dapat mengubahnya sampai {fmtTanggal(p.tutup)}.
    </div>
    <button type="button" onClick={() => setUbah(true)}
      style={{ marginTop: 14, padding: "10px 18px", borderRadius: 10, border: "1.5px solid " + NAVY, background: "white", color: NAVY, fontWeight: 800, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" }}>
      Ubah penilaian
    </button>
  </>);

  return (
    <FormulirSurvei ambil={ambil} showT={showT} isMobile={isMobile} awal={data.isian}
      judul={`Penilaian ${LABEL_RESPONDEN[data.responden]} atas Layanan Keprotokolan dan Komunikasi Pimpinan — ${p.label}`}
      sub={`17 butir, sekitar 5 menit. Terbuka sampai ${fmtTanggal(p.tutup)}. Penilaian Bapak menjadi dasar Indikator Kinerja dan perbaikan layanan kami.`}
      tombol={data.isian ? "Simpan perubahan" : "Kirim penilaian"}
      onTerkirim={(d) => { setData((x) => ({ ...x, isian: d.isian })); setUbah(false); showT && showT("Terima kasih, penilaian Bapak sudah diterima"); window.scrollTo?.(0, 0); }} />
  );
}

// ── Kartu ajakan di beranda pimpinan ───────────────────────────────
export function AjakanSurveiPimpinan({ ambil, onBuka, isMobile }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let batal = false;
    minta(ambil, URL_SURVEI).then((d) => { if (!batal) setData(d); }).catch(() => {});
    return () => { batal = true; };
  }, [ambil]);
  if (!data?.periode || data.isian) return null;
  return (
    <button type="button" onClick={onBuka}
      style={{ width: "100%", textAlign: "left", display: "flex", alignItems: "center", gap: 12, background: "linear-gradient(135deg,#FFFBEB,#FEF3C7)", border: "1.5px solid #FCD34D", borderRadius: 14, padding: isMobile ? "12px 14px" : "14px 18px", marginBottom: 14, cursor: "pointer", fontFamily: "inherit" }}>
      <span style={{ fontSize: 24 }}>📝</span>
      <span style={{ flex: 1 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: NAVY }}>Survei kepuasan layanan {data.periode.label}</span>
        <span style={{ display: "block", fontSize: 12.5, color: "#92400E", marginTop: 2 }}>Mohon penilaian Bapak, ±5 menit · paling lambat {fmtTanggal(data.periode.tutup)}</span>
      </span>
      <span style={{ fontWeight: 800, color: NAVY, fontSize: 13 }}>Isi ›</span>
    </button>
  );
}

// ── Rincian hasil di kartu IKU 1 ───────────────────────────────────
const fmtNilai = (v) => v == null ? "—" : String(v.toFixed(2)).replace(".", ",");

export function RincianSurveiPimpinan({ ambil, periode, bolehInput, onInput }) {
  const { kode, r, masa, dibuka, menunggu } = periode;
  return (
    <div style={{ marginTop: 10, border: "1px solid " + GARIS, borderRadius: 10, padding: "9px 11px", background: "#FAFBFC" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: NAVY, flex: 1 }}>{labelPeriode(kode)}</div>
        <div style={{ fontSize: 13, fontWeight: 800, color: r.nilai == null ? ABU : NAVY }}>{fmtNilai(r.nilai)}{r.mutu ? ` · ${r.mutu.kinerja}` : ""}</div>
      </div>
      {menunggu && r.responden < RESPONDEN.length && <div style={{ fontSize: 11.5, color: ABU, marginTop: 2 }}>Formulir di akun Pimpinan dibuka {fmtTanggal(masa.buka)} s.d. {fmtTanggal(masa.tutup)}</div>}
      {dibuka && r.per.map((p) => (
        <div key={p.responden} style={{ fontSize: 11.5, color: "#334155", marginTop: 4, lineHeight: 1.5 }}>
          <b>{LABEL_RESPONDEN[p.responden]}:</b>{" "}
          {p.isi
            ? <>{fmtNilai(p.nilai)} · <b>{kategoriNilai(p.nilai)?.kinerja}</b> ({p.n} butir dinilai)
              {BAGIAN.map((g) => (
                <span key={g.kode} style={{ display: "block", paddingLeft: 10 }}>
                  {g.kode}. {g.nama}: {p.bagian[g.kode] == null ? "tidak dinilai" : `${fmtNilai(p.bagian[g.kode])} · ${kategoriNilai(p.bagian[g.kode]).kinerja}`}
                </span>
              ))}</>
            : <span style={{ color: KUNING }}>belum mengisi</span>}
          {bolehInput && !p.isi && <button type="button" onClick={() => onInput(kode, p.responden)}
            style={{ display: "block", margin: "6px 0 4px", minHeight: 38, padding: "7px 14px", borderRadius: 9, border: "1px solid #CBD5E1", background: "white", color: NAVY, fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Masukkan kuesioner cetak</button>}
          {p.isi && p.rendah.length > 0 && (
            <div style={{ color: MERAH, marginTop: 2 }}>Perlu tindak lanjut: {p.rendah.map((x) => `butir ${x.no} (nilai ${x.nilai})`).join(", ")}</div>
          )}
          {p.isi && SARAN.filter((s) => p.saran?.[s.kode]).map((s) => (
            <div key={s.kode} style={{ marginTop: 2, color: "#475569" }}><i>{s.tanya}:</i> “{p.saran[s.kode]}”</div>
          ))}
          {p.isi && <LembarSurvei ambil={ambil} periode={kode} responden={p.responden} cetak={p.sumber === "cetak"} />}
        </div>
      ))}
    </div>
  );
}

export { RESPONDEN };
