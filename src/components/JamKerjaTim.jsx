/**
 * JamKerjaTim — pemantauan jam kerja nyata tim (Kabag & Kasubbag).
 *
 * Dihitung dari penugasan agenda (lib/jamKerja.js): jam hadir dinas 39,5 jam
 * per minggu ditambah penugasan di luar jam dinas, dibandingkan dengan standar
 * 37,5 jam, dengan penanda Wajar / Perlu perhatian / Berlebih per orang.
 */
import React, { useMemo, useState } from "react";
import {
  rekapBulan, daftarBulan, LABEL_PENANDA, BATAS, STANDAR_MINGGU, HADIR_MINGGU, unitPeran,
} from "../lib/jamKerja.js";
import { hariIniWita } from "../lib/plh.js";

const NAVY = "#0A1628";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaBulan = (b) => BULAN[+b.slice(5, 7) - 1] + " " + b.slice(0, 4);
const singkat = (b) => BULAN[+b.slice(5, 7) - 1].slice(0, 3) + " " + b.slice(2, 4);
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const geser = (b, n) => { let [y, m] = b.split("-").map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + "-" + String(m).padStart(2, "0"); };
const UNIT = { staf: "Staf Protokol", pramu_tamu: "Pramu Tamu", timkom: "Tim Komunikasi" };
const WARNA = {
  wajar: { bg: "#DCFCE7", fg: "#166534", garis: "#86EFAC" },
  perhatian: { bg: "#FEF3C7", fg: "#92400E", garis: "#FCD34D" },
  berlebih: { bg: "#FEE2E2", fg: "#B91C1C", garis: "#FCA5A5" },
};
const fmtJam = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(11, 16).replace(":", ".");
const fmtTgl = (t) => { const d = new Date(t + "T00:00:00Z"); return ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][d.getUTCDay()] + ", " + +t.slice(8) + " " + BULAN[+t.slice(5, 7) - 1].slice(0, 3); };

export function Penanda({ jenis, kecil }) {
  const w = WARNA[jenis];
  return <span style={{ display: "inline-block", padding: kecil ? "2px 8px" : "3px 10px", borderRadius: 999, background: w.bg, color: w.fg, fontSize: kecil ? 11.5 : 12.5, fontWeight: 800, whiteSpace: "nowrap" }}>{LABEL_PENANDA[jenis]}</span>;
}

function Angka({ nilai, ket, warna }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 18, fontWeight: 800, color: warna || NAVY, lineHeight: 1.1 }}>{nilai}</div>
      <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 2, lineHeight: 1.3 }}>{ket}</div>
    </div>
  );
}

function KartuOrang({ o, buka, onBuka }) {
  const w = WARNA[o.penanda];
  return (
    <div style={{ background: "white", border: "1.5px solid " + (o.penanda === "wajar" ? "#E2E8F0" : w.garis), borderRadius: 14, marginBottom: 10, overflow: "hidden" }}>
      <button type="button" onClick={onBuka} aria-expanded={buka}
        style={{ width: "100%", background: "none", border: "none", padding: "12px 14px", textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: NAVY, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.user.nama || o.user.username}</div>
            <div style={{ fontSize: 12, color: "#64748B" }}>{(UNIT[unitPeran(o.user.role)] || o.user.role) + (o.user.role === "admin_rk" ? " · Admin RK" : "")}</div>
          </div>
          <Penanda jenis={o.penanda} />
          <span style={{ color: "#94A3B8", transform: buka ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 8 }}>
          <Angka nilai={o.jumlah} ket="penugasan" />
          <Angka nilai={f1(o.jam)} ket="jam penugasan" />
          <Angka nilai={f1(o.luar)} ket="jam di luar dinas" />
          <Angka nilai={f1(o.kerjaMinggu)} ket={"jam kerja/minggu (+" + f1(o.lebihMinggu) + ")"} warna={o.penanda === "wajar" ? NAVY : w.fg} />
        </div>
      </button>
      {buka && (
        <div style={{ borderTop: "1px solid #F1F5F9", padding: "8px 14px 12px" }}>
          {o.penugasan.length === 0 && <div style={{ fontSize: 13, color: "#94A3B8", padding: "6px 0" }}>Tidak ada penugasan bulan ini.</div>}
          {o.penugasan.map((p, i) => (
            <div key={i} style={{ display: "flex", gap: 10, padding: "7px 0", borderBottom: i < o.penugasan.length - 1 ? "1px dashed #E2E8F0" : "none", alignItems: "flex-start" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#1E293B", lineHeight: 1.35 }}>{p.ev.namaAcara}</div>
                <div style={{ fontSize: 12, color: "#64748B" }}>{fmtTgl(p.ev.tanggal)} · kerja {fmtJam(p.awal)}–{fmtJam(p.akhir)} Wita</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>{f1(p.jam)} jam</div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: p.luar > 0 ? "#B45309" : "#94A3B8" }}>{p.luar > 0 ? f1(p.luar) + " di luar dinas" : "dalam jam dinas"}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function JamKerjaTim({ events, allUsers, isMobile }) {
  const hariIni = hariIniWita();
  const bulanIni = hariIni.slice(0, 7);
  const [bulan, setBulan] = useState(bulanIni);
  const [buka, setBuka] = useState(null);
  const [unit, setUnit] = useState("semua");

  const rekap = useMemo(() => rekapBulan(events, allUsers, bulan, hariIni), [events, allUsers, bulan, hariIni]);
  const tren = useMemo(() => daftarBulan(geser(bulanIni, -5), bulanIni).map((b) => rekapBulan(events, allUsers, b, hariIni)), [events, allUsers, bulanIni, hariIni]);
  const orang = rekap.orang.filter((o) => unit === "semua" || unitPeran(o.user.role) === unit);
  const adaPramu = rekap.orang.some((o) => unitPeran(o.user.role) === "pramu_tamu");
  const pil = (aktif) => ({ padding: "7px 12px", borderRadius: 999, border: "1.5px solid " + (aktif ? NAVY : "#E2E8F0"), background: aktif ? NAVY : "white", color: aktif ? "white" : "#475569", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" });

  return (
    <div style={{ padding: isMobile ? "12px 14px 28px" : "18px 24px 32px", maxWidth: 980, margin: "0 auto" }}>
      {/* Pemilih bulan */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <button type="button" aria-label="Bulan sebelumnya" onClick={() => { setBulan(geser(bulan, -1)); setBuka(null); }} style={{ ...pil(false), padding: "7px 13px" }}>‹</button>
        <div style={{ flex: 1, textAlign: "center", fontSize: 17, fontWeight: 800, color: NAVY }}>{namaBulan(bulan)}{bulan === bulanIni ? " (berjalan)" : ""}</div>
        <button type="button" aria-label="Bulan berikutnya" disabled={bulan >= bulanIni} onClick={() => { setBulan(geser(bulan, 1)); setBuka(null); }} style={{ ...pil(false), padding: "7px 13px", opacity: bulan >= bulanIni ? 0.4 : 1 }}>›</button>
      </div>

      {/* Ringkasan tim */}
      <div style={{ background: NAVY, color: "white", borderRadius: 16, padding: "14px 16px", marginBottom: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: 12 }}>
          <div><div style={{ fontSize: 24, fontWeight: 800 }}>{f1(rekap.tim.rataKerjaMinggu)}</div><div style={{ fontSize: 12, opacity: 0.8 }}>rata-rata jam kerja nyata per minggu (standar {f1(STANDAR_MINGGU)})</div></div>
          <div><div style={{ fontSize: 24, fontWeight: 800 }}>{f1(rekap.tim.rataLuar)}</div><div style={{ fontSize: 12, opacity: 0.8 }}>rata-rata jam di luar jam dinas per orang</div></div>
          <div><div style={{ fontSize: 24, fontWeight: 800, color: "#FCA5A5" }}>{rekap.tim.berlebih}</div><div style={{ fontSize: 12, opacity: 0.8 }}>orang berpenanda Berlebih</div></div>
          <div><div style={{ fontSize: 24, fontWeight: 800, color: "#FCD34D" }}>{rekap.tim.perhatian}</div><div style={{ fontSize: 12, opacity: 0.8 }}>orang Perlu perhatian</div></div>
        </div>
      </div>

      {/* Filter unit */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {[["semua", "Semua"], ["staf", "Staf Protokol"], ["timkom", "Tim Komunikasi"], ...(adaPramu ? [["pramu_tamu", "Pramu Tamu"]] : [])].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setUnit(k)} style={pil(unit === k)}>{l}</button>
        ))}
      </div>

      {orang.map((o) => <KartuOrang key={o.user.username} o={o} buka={buka === o.user.username} onBuka={() => setBuka(buka === o.user.username ? null : o.user.username)} />)}
      {orang.length === 0 && <div style={{ textAlign: "center", padding: 30, color: "#94A3B8", fontSize: 14 }}>Belum ada data.</div>}

      {/* Tren 6 bulan */}
      <div style={{ background: "white", border: "1px solid #E2E8F0", borderRadius: 14, padding: "12px 14px", marginTop: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 8 }}>Tren 6 bulan · rata-rata per orang</div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, whiteSpace: "nowrap" }}>
            <thead><tr style={{ color: "#64748B", textAlign: "right", fontSize: 12 }}>
              <th style={{ textAlign: "left", padding: "6px 4px", fontWeight: 700 }}>Bulan</th>
              <th style={{ padding: "6px 4px", fontWeight: 700 }}>Tugas</th>
              <th style={{ padding: "6px 4px", fontWeight: 700 }}>Luar dinas</th>
              <th style={{ padding: "6px 4px", fontWeight: 700 }}>Kerja/mg</th>
              <th style={{ padding: "6px 4px", fontWeight: 700 }}>Berlebih</th>
            </tr></thead>
            <tbody>
              {tren.map((t) => {
                const kosong = !t.tim.rataJumlah;
                return (
                  <tr key={t.bulan} onClick={() => { setBulan(t.bulan); setBuka(null); }} style={{ borderTop: "1px solid #F1F5F9", cursor: "pointer", background: t.bulan === bulan ? "#F1F5F9" : "transparent", textAlign: "right" }}>
                    <td style={{ textAlign: "left", padding: "7px 4px", fontWeight: 700, color: NAVY }}>{singkat(t.bulan)}</td>
                    <td style={{ padding: "7px 4px" }}>{kosong ? "–" : f1(t.tim.rataJumlah)}</td>
                    <td style={{ padding: "7px 4px" }}>{kosong ? "–" : f1(t.tim.rataLuar) + " j"}</td>
                    <td style={{ padding: "7px 4px", fontWeight: 700 }}>{kosong ? "–" : f1(t.tim.rataKerjaMinggu)}</td>
                    <td style={{ padding: "7px 4px", color: t.tim.berlebih ? "#B91C1C" : "#94A3B8", fontWeight: 700 }}>{kosong ? "–" : t.tim.berlebih + " org"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ fontSize: 11.5, color: "#94A3B8", marginTop: 6 }}>Ketuk satu bulan untuk melihat rinciannya. j = jam, mg = minggu.</div>
        </div>
      </div>

      {/* Cara menghitung */}
      <div style={{ fontSize: 12, color: "#64748B", lineHeight: 1.6, marginTop: 14, padding: "0 2px" }}>
        <b>Cara menghitung.</b> Jam penugasan = durasi acara + 1 jam sebelum + 1 jam sesudah (tanpa jam selesai: 1 jam).
        Jam dinas Senin–Kamis 07.30–17.00 (istirahat ½ jam) dan Jumat 07.30–11.00 Wita = {f1(HADIR_MINGGU)} jam per minggu.
        Kerja nyata = {f1(HADIR_MINGGU)} jam + jam di luar jam dinas per minggu kerja.
        Penanda menurut jam kerja nyata per minggu: Wajar sampai {f1(BATAS.perhatian)} jam, Perlu perhatian di atas {f1(BATAS.perhatian)} s.d. di bawah {f1(BATAS.berlebih)} jam, Berlebih {f1(BATAS.berlebih)} jam ke atas (120% dari {f1(STANDAR_MINGGU)} jam).
        Admin RK dihitung bersama Staf Protokol.
        Hanya agenda disetujui yang sudah terlaksana; hari libur nasional belum dikurangi.
      </div>
    </div>
  );
}
