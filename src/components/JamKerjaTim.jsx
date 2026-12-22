/**
 * JamKerjaTim — pemantauan jam kerja nyata tim (Kabag & Kasubbag).
 *
 * Dihitung dari penugasan agenda (lib/jamKerja.js): jam hadir dinas 39,5 jam
 * per minggu ditambah penugasan di luar jam dinas, dibandingkan dengan standar
 * 37,5 jam, dengan penanda Wajar / Perlu perhatian / Berlebih per orang.
 * Layar dan cetakannya mengikuti periode yang dipilih: bulan, triwulan, tahun,
 * atau rentang tanggal.
 */
import React, { useMemo, useState } from "react";
import {
  rekapBulan, rekapPeriode, rekapPerBulan, rataTim, daftarBulan, LABEL_PENANDA, BATAS, STANDAR_MINGGU, HADIR_MINGGU, unitPeran,
} from "../lib/jamKerja.js";
import { rentangPeriode } from "../lib/indikatorKinerja.js";
import { hariIniWita } from "../lib/plh.js";
import { tahunLiburTerisi } from "../lib/hariLibur.js";
import { kopBagian, jabatanKabag, penandatangan } from "../lib/sebutan.js";

const NAVY = "#0A1628";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaBulan = (b) => BULAN[+b.slice(5, 7) - 1] + " " + b.slice(0, 4);
const singkat = (b) => BULAN[+b.slice(5, 7) - 1].slice(0, 3) + " " + b.slice(2, 4);
const f1 = (x) => x == null ? "–" : (Math.round(x * 10) / 10).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const geser = (b, n) => { let [y, m] = b.split("-").map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + "-" + String(m).padStart(2, "0"); };
const UNIT = { staf: "Staf Protokol", pramu_tamu: "Pramu Tamu", timkom: "Tim Komunikasi" };
const WARNA = {
  wajar: { bg: "#DCFCE7", fg: "#166534", garis: "#86EFAC" },
  perhatian: { bg: "#FEF3C7", fg: "#92400E", garis: "#FCD34D" },
  berlebih: { bg: "#FEE2E2", fg: "#B91C1C", garis: "#FCA5A5" },
};
const fmtJam = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(11, 16).replace(":", ".");
const fmtTgl = (t) => { const d = new Date(t + "T00:00:00Z"); return ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][d.getUTCDay()] + ", " + +t.slice(8) + " " + BULAN[+t.slice(5, 7) - 1].slice(0, 3); };

const PERIODE = [["bulan", "Bulanan"], ["triwulan", "Triwulanan"], ["tahun", "Tahunan"], ["rentang", "Rentang tanggal"]];
const LANGKAH = { bulan: 1, triwulan: 3, tahun: 12 };
const TGL_SAH = /^\d{4}-\d{2}-\d{2}$/;
const tglPanjang = (t) => +t.slice(8) + " " + BULAN[+t.slice(5, 7) - 1] + " " + t.slice(0, 4);
/** "1 Oktober–22 Desember 2026" (tahun ditulis dua kali hanya bila berbeda). */
const tulisRentang = (dari, sampai) => dari === sampai ? tglPanjang(dari)
  : (dari.slice(0, 4) === sampai.slice(0, 4) ? tglPanjang(dari).slice(0, -5) : tglPanjang(dari)) + " s.d. " + tglPanjang(sampai);
const namaPeriode = (jenis, bulan, rentang) => jenis === "bulan" ? namaBulan(bulan)
  : jenis === "triwulan" ? "Triwulan " + ["I", "II", "III", "IV"][Math.floor((+bulan.slice(5, 7) - 1) / 3)] + " " + bulan.slice(0, 4)
  : jenis === "tahun" ? "Tahun " + bulan.slice(0, 4)
  : tulisRentang(rentang.dari, rentang.sampai);

export function Penanda({ jenis, kecil }) {
  if (!jenis) return null;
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
  const w = WARNA[o.penanda] || { garis: "#E2E8F0", fg: NAVY };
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
          <Angka nilai={f1(o.kerjaMinggu)} ket={"jam kerja/minggu" + (o.lebihMinggu == null ? "" : " (+" + f1(o.lebihMinggu) + ")")} warna={o.penanda === "wajar" ? NAVY : w.fg} />
        </div>
      </button>
      {buka && (
        <div style={{ borderTop: "1px solid #F1F5F9", padding: "8px 14px 12px" }}>
          {o.penugasan.length === 0 && <div style={{ fontSize: 13, color: "#94A3B8", padding: "6px 0" }}>Tidak ada penugasan pada periode ini.</div>}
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

const esc = (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const WARNA_CETAK = { wajar: ["#DCFCE7", "#166534"], perhatian: ["#FEF3C7", "#92400E"], berlebih: ["#FEE2E2", "#B91C1C"] };

/** Tahun di dalam rentang yang daftar hari liburnya belum diisi. */
function tahunTanpaLibur({ dari, sampai }) {
  const out = [];
  for (let y = +dari.slice(0, 4); y <= +sampai.slice(0, 4); y++) if (!tahunLiburTerisi(String(y))) out.push(y);
  return out;
}

/** Kalimat peringatan yang perlu ikut tercetak, atau "". */
function catatanPeriode(rekap, periode) {
  const c = [];
  if (rekap.dari !== periode.dari) c.push("Tanggal sebelum " + tglPanjang(rekap.dari) + " tidak dihitung karena penugasannya belum tercatat di aplikasi.");
  const kosong = tahunTanpaLibur(rekap);
  if (kosong.length) c.push("Hari libur tahun " + kosong.join(", ") + " belum tercatat di aplikasi, sehingga belum dikurangi.");
  if (rekap.minggu < 1) c.push("Periode ini kurang dari satu minggu kerja, sehingga angka per minggu dan penandanya belum dapat dijadikan patokan.");
  if (rekap.dari.slice(0, 7) !== rekap.sampai.slice(0, 7)) c.push("Personel yang mulai bertugas di tengah periode tetap dibagi dengan seluruh minggu kerja periode; personel yang akunnya sudah nonaktif tidak ditampilkan.");
  return c.length ? " " + c.join(" ") : "";
}

/** Jam kerja nyata per minggu tiap orang per bulan; paling banyak 12 bulan per tabel. */
function tabelPerBulan(orang, perBulan) {
  const potong = [];
  for (let i = 0; i < perBulan.length; i += 12) potong.push(perBulan.slice(i, i + 12));
  const sel = (o) => o && o.penanda ? `<td class="r" style="background:${WARNA_CETAK[o.penanda][0]};color:${WARNA_CETAK[o.penanda][1]}">${f1(o.kerjaMinggu)}</td>` : `<td class="r">–</td>`;
  return potong.map((bulan) => {
    const cari = bulan.map((b) => new Map(b.orang.map((o) => [o.user.username, o])));
    const rata = cari.map((m) => rataTim(orang.map((o) => m.get(o.user.username)).filter(Boolean)).rataKerjaMinggu);
    return `<table class="rapat"><thead><tr><th class="c" style="width:24px">No</th><th>Nama</th>${bulan.map((b) => `<th class="r">${esc(singkat(b.bulan))}</th>`).join("")}</tr></thead><tbody>
    ${orang.map((o, i) => `<tr><td class="c">${i + 1}</td><td>${esc(o.user.nama || o.user.username)}</td>${cari.map((m) => sel(m.get(o.user.username))).join("")}</tr>`).join("")}
    <tr class="jml"><td></td><td><b>Rata-rata</b></td>${rata.map((x) => `<td class="r"><b>${f1(x)}</b></td>`).join("")}</tr>
    </tbody></table>`;
  }).join("");
}

/**
 * Laporan cetak (A4, berkop, bertanda tangan Kepala Bagian) untuk satu periode.
 * `perBulan` (rekapPerBulan) menambah tabel per bulan bila lebih dari satu bulan.
 */
export function cetakLaporan({ rekap, orang, perBulan, judulPeriode, periode, judulUnit, rincian }) {
  const w = window.open("", "_blank", "width=1000,height=800");
  if (!w) { alert("Mohon izinkan jendela baru (popup) untuk mencetak laporan."); return; }
  const now = new Date();
  const tgl = now.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Makassar" });
  const jam = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Makassar" });
  const ttd = penandatangan();
  const tim = rataTim(orang);
  const banyakBulan = perBulan.length > 1;
  const lintasTahun = rekap.dari.slice(0, 4) !== rekap.sampai.slice(0, 4);
  const tglRinci = (t) => fmtTgl(t) + (lintasTahun ? " " + t.slice(0, 4) : "");
  const chip = (j) => `<span class="chip" style="background:${WARNA_CETAK[j][0]};color:${WARNA_CETAK[j][1]}">${LABEL_PENANDA[j]}</span>`;
  const baris = orang.map((o, i) => `<tr>
    <td class="c">${i + 1}</td>
    <td><b>${esc(o.user.nama || o.user.username)}</b></td>
    <td>${esc((UNIT[unitPeran(o.user.role)] || o.user.role) + (o.user.role === "admin_rk" ? " (Admin RK)" : ""))}</td>
    <td class="r">${o.jumlah}</td>
    <td class="r">${f1(o.jam)}</td>
    <td class="r">${f1(o.luar)}</td>
    <td class="r">${f1(o.kerjaTotal)}</td>
    <td class="r"><b>${f1(o.kerjaMinggu)}</b></td>
    <td class="r">${o.lebihMinggu == null ? "–" : "+" + f1(o.lebihMinggu)}</td>
    <td class="c">${o.penanda ? chip(o.penanda) : "–"}</td>
  </tr>`).join("");
  const blokRincian = rincian ? orang.filter((o) => o.penugasan.length).map((o) => `
    <div class="rinci"><div class="rinci-nama">${esc(o.user.nama || o.user.username)} <span>· ${o.jumlah} penugasan · ${f1(o.luar)} jam di luar jam dinas</span></div>
    <table><thead><tr><th class="c" style="width:28px">No</th><th style="width:105px">Tanggal</th><th>Acara</th><th class="c" style="width:110px">Jam kerja (Wita)</th><th class="r" style="width:60px">Jam</th><th class="r" style="width:85px">Di luar dinas</th></tr></thead><tbody>
    ${o.penugasan.map((p, k) => `<tr><td class="c">${k + 1}</td><td>${esc(tglRinci(p.ev.tanggal))}</td><td>${esc(p.ev.namaAcara)}</td><td class="c">${fmtJam(p.awal)}–${fmtJam(p.akhir)}</td><td class="r">${f1(p.jam)}</td><td class="r">${p.luar > 0 ? f1(p.luar) : "–"}</td></tr>`).join("")}
    </tbody></table></div>`).join("") : "";

  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">
<title>Laporan Beban Kerja Riil — ${esc(judulPeriode)}</title>
<style>
@page { size: A4 portrait; margin: 1.4cm 1.5cm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: Arial, sans-serif; font-size: 10pt; color: #1a1a1a; margin: 0; }
.kop { display:flex; align-items:center; gap:14px; padding-bottom:10px; border-bottom:3px double #0B2545; margin-bottom:10px; }
.kop img { width:56px; height:56px; object-fit:contain; }
.kop h1 { font-size:12pt; font-weight:900; color:#0B2545; margin:0 0 2px; }
.kop h2 { font-size:10pt; font-weight:700; color:#0B2545; margin:0 0 2px; }
.kop p { font-size:8.5pt; color:#475569; margin:0; }
.jdl { text-align:center; margin:14px 0 10px; }
.jdl h3 { font-size:13pt; font-weight:900; color:#0B2545; margin:0; text-transform:uppercase; letter-spacing:1.2px; }
.jdl .sub { font-size:10pt; color:#334155; margin:5px 0 0; font-weight:600; }
.box { background:#F8FAFC; border:1px solid #CBD5E1; border-radius:6px; padding:9px 13px; margin-bottom:12px; }
.box .row { display:flex; gap:8px; padding:2px 0; font-size:9.5pt; }
.box .row b { flex:0 0 240px; color:#475569; font-weight:600; }
.sec, .rinci-nama { break-after:avoid; page-break-after:avoid; }
.sec { font-size:10.5pt; font-weight:800; color:#0B2545; margin:14px 0 6px; }
table { width:100%; border-collapse:collapse; margin-top:4px; }
thead { display: table-header-group; }
tr { page-break-inside: avoid; }
thead th { background:#0B2545; color:white; padding:6px 6px; text-align:left; font-size:8.5pt; font-weight:700; border:1px solid #0B2545; }
tbody td { padding:5px 6px; border:1px solid #CBD5E1; font-size:9pt; vertical-align:middle; }
tbody tr:nth-child(even) td { background:#F8FAFC; }
.c { text-align:center; } .r { text-align:right; }
th.r { text-align:right; } th.c { text-align:center; }
.chip { display:inline-block; padding:2px 8px; border-radius:10px; font-size:8pt; font-weight:800; white-space:nowrap; }
table.rapat thead th, table.rapat tbody td { padding:4px 4px; font-size:8pt; }
tbody tr.jml td { background:#E2E8F0; }
.ket { font-size:8.5pt; color:#475569; line-height:1.55; margin-top:10px; page-break-inside:avoid; }
.rinci { margin-top:10px; page-break-inside:auto; }
.rinci-nama { font-size:9.5pt; font-weight:800; color:#0B2545; margin-bottom:2px; }
.rinci-nama span { font-weight:400; color:#475569; }
.ttd { margin-top:26px; display:flex; justify-content:flex-end; page-break-inside:avoid; }
.ttd-box { text-align:center; min-width:260px; }
.ttd-box .kota { font-size:10pt; color:#334155; margin:0 0 3px; }
.ttd-box .jab { font-size:10pt; font-weight:700; color:#0B2545; margin:0 0 62px; }
.ttd-box .nm { font-size:10.5pt; font-weight:900; color:#0B2545; text-decoration:underline; margin:0; }
.ttd-box .nip { font-size:9.5pt; color:#334155; margin:2px 0 0; }
.foot { margin-top:12px; font-size:7.5pt; color:#94A3B8; text-align:center; border-top:1px solid #E2E8F0; padding-top:5px; }
</style></head><body>
<div class="kop">
  <img src="/logo_tarakan.png" alt="" onerror="this.style.display='none'"/>
  <div><h1>PEMERINTAH KOTA TARAKAN</h1><h2>${esc(kopBagian())}</h2><p>Sekretariat Daerah Kota Tarakan</p></div>
</div>
<div class="jdl">
  <h3>Laporan Beban Kerja Riil Tim</h3>
  <p class="sub">${esc(judulPeriode)} · ${esc(judulUnit)}</p>
</div>
<div class="box">
  <div class="row"><b>Jumlah personel</b><span>: ${orang.length} orang</span></div>
  <div class="row"><b>Tanggal yang dihitung</b><span>: ${esc(tulisRentang(rekap.dari, rekap.sampai))} (${f1(rekap.minggu)} minggu kerja)</span></div>
  <div class="row"><b>Rata-rata jam kerja nyata per minggu</b><span>: ${f1(tim.rataKerjaMinggu)} jam (standar ${f1(STANDAR_MINGGU)} jam)</span></div>
  <div class="row"><b>Rata-rata jam kerja nyata seluruhnya</b><span>: ${f1(tim.rataKerjaTotal)} jam per orang</span></div>
  <div class="row"><b>Rata-rata jam di luar jam dinas</b><span>: ${f1(tim.rataLuar)} jam per orang</span></div>
  <div class="row"><b>Penanda</b><span>: Berlebih ${tim.berlebih} orang · Perlu perhatian ${tim.perhatian} orang · Wajar ${tim.wajar} orang</span></div>
</div>
<div class="sec">A. Rekap per Orang</div>
${orang.length ? `<table><thead><tr>
  <th class="c" style="width:28px">No</th><th style="width:25%">Nama</th><th>Unit</th><th class="r">Tugas</th><th class="r">Jam tugas</th><th class="r">Di luar jam dinas</th><th class="r">Total jam kerja</th><th class="r">Kerja nyata / minggu</th><th class="r">Di atas 37,5</th><th class="c">Penanda</th>
</tr></thead><tbody>${baris}</tbody></table>` : `<p class="ket">Tidak ada data.</p>`}
${banyakBulan && orang.length ? `<div class="sec">B. Jam Kerja Nyata per Minggu, Setiap Bulan</div>${tabelPerBulan(orang, perBulan)}` : ""}
${rincian ? `<div class="sec">${banyakBulan ? "C" : "B"}. Rincian Penugasan</div>${blokRincian || `<p class="ket">Tidak ada penugasan.</p>`}` : ""}
<p class="ket"><b>Cara menghitung.</b> Jam tugas = durasi acara + 1 jam sebelum + 1 jam sesudah (tanpa jam selesai: 1 jam). Jam dinas Senin–Kamis 07.30–17.00 (istirahat ½ jam) dan Jumat 07.30–11.00 Wita = ${f1(HADIR_MINGGU)} jam per minggu. Jam kerja nyata = ${f1(HADIR_MINGGU)} jam + jam di luar jam dinas per minggu kerja; total jam kerja = ${f1(HADIR_MINGGU)} jam × minggu kerja + jam di luar jam dinas. Penanda: Wajar sampai ${f1(BATAS.perhatian)} jam, Perlu perhatian di atas ${f1(BATAS.perhatian)} s.d. di bawah ${f1(BATAS.berlebih)} jam, Berlebih ${f1(BATAS.berlebih)} jam ke atas per minggu. Hanya agenda yang disetujui dan sudah terlaksana. Hari libur nasional dan cuti bersama tidak dihitung sebagai hari kerja; tugas pada hari itu seluruhnya di luar jam dinas.${esc(catatanPeriode(rekap, periode))}</p>
<div class="ttd"><div class="ttd-box">
  <p class="kota">Tarakan, ${esc(tgl)}</p>
  <p class="jab">${esc(jabatanKabag())}</p>
  <p class="nm">${esc(ttd.nama)}</p>
  <p class="nip">NIP. ${esc(ttd.nip)}</p>
</div></div>
<p class="foot">Dicetak otomatis oleh Sistem Prokopim Hibot pada ${esc(tgl)} ${esc(jam)} WITA.</p>
</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 600);
}

export default function JamKerjaTim({ events, allUsers, isMobile }) {
  const hariIni = hariIniWita();
  const bulanIni = hariIni.slice(0, 7);
  const [jenis, setJenis] = useState("bulan");
  const [bulan, setBulan] = useState(bulanIni);   // acuan bulan/triwulan/tahun
  const [rentang, setRentang] = useState({ dari: bulanIni + "-01", sampai: hariIni });
  const [buka, setBuka] = useState(null);
  const [unit, setUnit] = useState("semua");
  const [rincian, setRincian] = useState(false);

  const rentangSah = TGL_SAH.test(rentang.dari) && TGL_SAH.test(rentang.sampai) && rentang.dari >= "2020-01-01" && rentang.dari <= rentang.sampai && rentang.dari <= hariIni;
  const periode = useMemo(() => jenis !== "rentang" ? rentangPeriode(jenis, bulan + "-01")
    : { dari: rentang.dari, sampai: rentang.sampai > hariIni ? hariIni : rentang.sampai }, [jenis, bulan, rentang, hariIni]);
  const sah = jenis !== "rentang" || rentangSah;
  const rekap = useMemo(() => sah ? rekapPeriode(events, allUsers, periode, hariIni)
    : { dari: "", sampai: "", minggu: 0, orang: [], tim: rataTim([]) }, [events, allUsers, periode, hariIni, sah]);
  const judulPeriode = sah ? namaPeriode(jenis, bulan, periode) : "";
  const berjalan = jenis !== "rentang" && periode.dari <= hariIni && periode.sampai >= hariIni;
  const adaData = sah && rekap.dari <= rekap.sampai && rekap.orang.some((o) => o.jumlah);
  const tren = useMemo(() => daftarBulan(geser(bulanIni, -5), bulanIni).map((b) => rekapBulan(events, allUsers, b, hariIni)), [events, allUsers, bulanIni, hariIni]);
  const orang = rekap.orang.filter((o) => unit === "semua" || unitPeran(o.user.role) === unit);
  const bisaCetak = adaData && orang.length > 0;
  const tanpaLibur = adaData ? tahunTanpaLibur(rekap) : [];
  const barisRincian = orang.reduce((n, o) => n + o.jumlah, 0);
  const pindah = (n) => { const b = geser(bulan, n * LANGKAH[jenis]); setBulan(b > bulanIni ? bulanIni : b); setBuka(null); };
  const terakhir = periode.sampai >= hariIni;
  const cetak = () => cetakLaporan({ rekap, orang, periode, rincian,
    perBulan: rekapPerBulan(events, allUsers, rekap, hariIni),
    judulPeriode: judulPeriode + (berjalan ? " (s.d. " + tglPanjang(hariIni) + ")" : ""),
    judulUnit: { semua: "Seluruh Tim", staf: "Staf Protokol", timkom: "Tim Komunikasi", pramu_tamu: "Pramu Tamu" }[unit] });
  const adaPramu = rekap.orang.some((o) => unitPeran(o.user.role) === "pramu_tamu");
  const pil = (aktif) => ({ padding: "7px 12px", borderRadius: 999, border: "1.5px solid " + (aktif ? NAVY : "#E2E8F0"), background: aktif ? NAVY : "white", color: aktif ? "white" : "#475569", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" });

  return (
    <div style={{ padding: isMobile ? "12px 14px 28px" : "18px 24px 32px", maxWidth: 980, margin: "0 auto" }}>
      {/* Pemilih periode */}
      <div role="group" aria-label="Jenis periode" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {PERIODE.map(([k, l]) => <button key={k} type="button" aria-pressed={jenis === k} onClick={() => { setJenis(k); setBuka(null); }} style={pil(jenis === k)}>{l}</button>)}
      </div>
      {jenis === "rentang" ? (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[["dari", "Dari tanggal"], ["sampai", "Sampai tanggal"]].map(([k, l]) => (
              <label key={k} style={{ flex: "1 1 140px", minWidth: 0, fontSize: 12.5, fontWeight: 700, color: "#475569" }}>{l}
                <input type="date" value={rentang[k]} max={hariIni} onChange={(e) => { setRentang({ ...rentang, [k]: e.target.value }); setBuka(null); }}
                  style={{ display: "block", width: "100%", minWidth: 0, boxSizing: "border-box", marginTop: 4, padding: "9px 10px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "white", color: NAVY, fontSize: 16, fontFamily: "inherit" }} />
              </label>
            ))}
          </div>
          {!rentangSah && <div role="alert" style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: "#B91C1C" }}>Isi kedua tanggal; tanggal awal tidak boleh sesudah tanggal akhir atau hari ini.</div>}
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <button type="button" aria-label="Periode sebelumnya" onClick={() => pindah(-1)} style={{ ...pil(false), padding: "7px 13px" }}>‹</button>
          <div style={{ flex: 1, textAlign: "center", fontSize: 17, fontWeight: 800, color: NAVY }}>{judulPeriode}{berjalan ? " (berjalan)" : ""}</div>
          <button type="button" aria-label="Periode berikutnya" disabled={terakhir} onClick={() => pindah(1)} style={{ ...pil(false), padding: "7px 13px", opacity: terakhir ? 0.4 : 1 }}>›</button>
        </div>
      )}
      {adaData && (jenis !== "bulan" || rekap.minggu < 1 || tanpaLibur.length > 0) && (
        <div style={{ fontSize: 12.5, color: "#64748B", lineHeight: 1.5, margin: "-4px 0 12px", textAlign: "center" }}>
          Dihitung {tulisRentang(rekap.dari, rekap.sampai)} ({f1(rekap.minggu)} minggu kerja).
          {rekap.dari !== periode.dari && " Sebelum itu penugasan belum tercatat di aplikasi."}
          {tanpaLibur.length > 0 && " Hari libur tahun " + tanpaLibur.join(", ") + " belum tercatat di aplikasi, sehingga belum dikurangi."}
          {rekap.minggu < 1 && " Kurang dari satu minggu kerja: angka per minggu belum dapat dijadikan patokan."}
        </div>
      )}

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

      {/* Cetak laporan */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", background: "white", border: "1px solid #E2E8F0", borderRadius: 14, padding: "10px 12px", marginBottom: 12 }}>
        <button type="button" disabled={!bisaCetak} onClick={cetak}
          style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: bisaCetak ? NAVY : "#CBD5E1", color: "white", fontWeight: 800, fontSize: 13.5, cursor: bisaCetak ? "pointer" : "default", fontFamily: "inherit", textAlign: "left" }}>
          🖨️ Cetak beban kerja {judulPeriode}
        </button>
        <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: "#334155", cursor: "pointer" }}>
          <input type="checkbox" checked={rincian} onChange={(e) => setRincian(e.target.checked)} style={{ width: 18, height: 18 }} />
          Sertakan rincian penugasan{barisRincian > 100 ? " (" + barisRincian.toLocaleString("id-ID") + " baris)" : ""}
        </label>
        <div style={{ fontSize: 11.5, color: "#94A3B8", flexBasis: "100%" }}>Laporan A4 berkop dengan tanda tangan {jabatanKabag()}; mengikuti periode dan saringan unit di atas. Simpan sebagai PDF dari jendela cetak.</div>
      </div>

      {adaData && orang.map((o) => <KartuOrang key={o.user.username} o={o} buka={buka === o.user.username} onBuka={() => setBuka(buka === o.user.username ? null : o.user.username)} />)}
      {sah && !adaData && <div style={{ textAlign: "center", padding: 30, color: "#94A3B8", fontSize: 14 }}>Belum ada penugasan tercatat pada periode ini.</div>}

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
                  <tr key={t.bulan} onClick={() => { setJenis("bulan"); setBulan(t.bulan); setBuka(null); }} style={{ borderTop: "1px solid #F1F5F9", cursor: "pointer", background: jenis === "bulan" && t.bulan === bulan ? "#F1F5F9" : "transparent", textAlign: "right" }}>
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
        Hanya agenda disetujui yang sudah terlaksana. Hari libur nasional dan cuti bersama tidak dihitung sebagai hari kerja; tugas pada hari itu seluruhnya di luar jam dinas.
      </div>
    </div>
  );
}
