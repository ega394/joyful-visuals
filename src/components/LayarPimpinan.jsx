/**
 * src/components/LayarPimpinan.jsx — layar Beranda dan Agenda Wali Kota dan
 * Wakil Wali Kota.
 *
 * Kedua layar memakai kartu yang sama (KartuPimpinan): ketuk kartu membuka
 * rinciannya di tempat. Teks paling kecil 13 px, sasaran ketuk paling kecil 44 px.
 * Susunan datanya ada di lib/agendaPimpinan.js.
 */
import React, { useState } from "react";
import { BarisJawabanWakil, KonfirmasiKehadiran, jawabanWakil, namaPerwakilan } from "./PilihPerwakilan.jsx";
import { TombolBerkas, TombolNaskah } from "./NaskahSambutan.jsx";
import { keadaanKehadiran, labelKeadaan } from "../lib/jejakKehadiran.js";
import { naskahTerlihat } from "../lib/naskah.js";
import { jawabanDisposisi, useStatusDisposisi } from "../lib/statusDisposisi.js";
import { jamMulaiLayar, jamSelesaiLayar, keteranganSetempat, sedangBerlangsung, sudahSelesai, zonaPerangkat } from "../lib/zona.js";
import { agendaTerdekat, besokWita, hariIniWita, tanggalPanjang } from "../lib/agendaStaf.js";
import { belumDiputuskan, kelompokHari, milikPimpinan, salamWaktu, sisaWaktu, statusPimpinan, susunBeranda } from "../lib/agendaPimpinan.js";
import { TandaTerbatas } from "./AksesTerbatas.jsx";

const NAVY = "#0A1628";
const titik = (j) => String(j || "").replace(":", ".");
const tglPendek = (t) => { const [h, d] = tanggalPanjang(t).split(", "); const [n, b] = d.split(" "); return h.slice(0, 3) + ", " + n + " " + b.slice(0, 3); };
const Status = ({ warna, children, tebal = 700 }) => <div style={{ fontSize: 14, fontWeight: tebal, color: warna, marginTop: 5, lineHeight: 1.35 }}>{children}</div>;

// Baris status kehadiran di kartu.
function StatusKartu({ ev, sisi, milik, perlu, lewat, hadirOleh, status }) {
  if (!milik) { const h = hadirOleh(ev); return h ? <Status warna="#475569" tebal={600}>Hadir: {h}</Status> : null; }
  const st = statusPimpinan(ev, sisi);
  if (st === "hadir") return <Status warna="#047857">✓ Bapak hadir</Status>;
  if (st === "tidak_hadir") return <Status warna="#B91C1C">✕ Tidak hadir</Status>;
  if (st === "diwakilkan") {
    const nama = namaPerwakilan(ev, sisi);
    return !lewat && jawabanWakil(ev, sisi, status)
      ? <BarisJawabanWakil ev={ev} sisi={sisi} gaya={{ fontSize: 14, marginTop: 5 }} />
      : <Status warna="#5B21B6">Diwakilkan{nama ? ": " + nama : ", nama belum diisi"}</Status>;
  }
  return perlu ? <Status warna="#92400E">Perlu keputusan Bapak</Status> : <Status warna="#64748B" tebal={600}>Kehadiran belum diisi</Status>;
}

// Acara untuk kedua pimpinan: Wali Kota ikut melihat keputusan Wakil Wali Kota.
function StatusWawali({ ev, sisi }) {
  if (sisi !== "wk" || ev.delegasiKeWWK || !ev.statusWWK || !(ev.untukPimpinan || []).includes("wakilwalikota")) return null;
  const t = labelKeadaan(keadaanKehadiran(ev, "wwk"));
  return <Status warna="#475569" tebal={600}>Wakil Wali Kota juga diundang: {t.charAt(0).toLowerCase() + t.slice(1)}</Status>;
}

/**
 * Satu kartu acara. `alat`: { role, upd, showT, bukaId, setBuka, rincian(ev),
 * hadirOleh(ev), tujuan(ev), perluNaskah(ev), terkunci(ev) } dari aplikasi utama.
 */
export function KartuPimpinan({ ev, sisi, alat, besar = false, denganTanggal = false }) {
  const status = useStatusDisposisi();
  const milik = milikPimpinan(ev, sisi);
  const lewat = sudahSelesai(ev), kini = sedangBerlangsung(ev);
  const buka = alat.bukaId === ev.id;
  const st = milik ? statusPimpinan(ev, sisi) : "";
  const ganti = !lewat && st === "diwakilkan" && !!jawabanWakil(ev, sisi, status)?.lain;
  const perlu = ganti || belumDiputuskan(ev, sisi);
  const bisaIsi = milik && !lewat && (ganti || (!st && !alat.terkunci(ev)));
  const sendiri = sisi === "wk" ? "Wali Kota" : "Wakil Wali Kota";
  const tujuan = alat.tujuan(ev);
  const jam = titik(jamMulaiLayar(ev)), selesai = titik(jamSelesaiLayar(ev));
  const setempat = keteranganSetempat(ev);
  const ketuk = () => alat.setBuka(buka ? null : ev.id);

  const undangan = ev.undanganFile && !buka && (
    <TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara} showT={alat.showT} ariaLabel="Buka undangan"
      style={{ flexShrink: 0, minHeight: 44, margin: "-13px -8px", padding: "0 8px", border: "none", background: "none", color: "#1D4ED8", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap" }}>✉️ Undangan</TombolBerkas>
  );
  const lokasi = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "8px 10px", marginTop: 4 }}>
      <span style={{ flex: "1 1 125px", minWidth: 0, fontSize: 13.5, color: "#52607A", lineHeight: 1.35, overflowWrap: "anywhere" }}>{[ev.lokasi || ev.penyelenggara, besar && ev.pakaian].filter(Boolean).join(" · ") || "Tempat menyusul"}</span>
      {undangan}
    </div>
  );
  const bawah = (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {(!buka || !milik) && <StatusKartu ev={ev} sisi={sisi} milik={milik} perlu={perlu} lewat={lewat} hadirOleh={alat.hadirOleh} status={status} />}
        {milik && <StatusWawali ev={ev} sisi={sisi} />}
        {!buka && <TombolNaskah ev={ev} varian="teks" showT={alat.showT} />}
        {!buka && milik && !lewat && alat.perluNaskah(ev) && !naskahTerlihat(ev, { role: alat.role }) && <Status warna="#475569" tebal={600}>⏳ Sambutan sedang disiapkan</Status>}
        {ev.catatanPimpinan && !buka && <Status warna="#4338CA" tebal={600}>💬 {ev.catatanPimpinan}</Status>}
      </div>
      <button type="button" aria-expanded={buka} aria-label={(buka ? "Tutup rincian " : "Lihat rincian ") + ev.namaAcara} onClick={(e) => { e.stopPropagation(); ketuk(); }}
        style={{ flexShrink: 0, padding: "6px 0 0 8px", border: "none", background: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "#64748B" }}>{buka ? "Tutup ▴" : "Rincian ▾"}</button>
    </div>
  );
  const chip = !milik ? "Agenda " + tujuan : tujuan && tujuan !== sendiri ? tujuan : "";
  const badan = (
    <>
      {(chip || lewat || (kini && !besar)) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
          {chip && <span style={{ fontSize: 13, fontWeight: 700, borderRadius: 8, padding: "2px 8px", background: "#E0F2FE", color: "#075985" }}>{chip}</span>}
          {kini && !besar && <span style={{ fontSize: 13, fontWeight: 700, borderRadius: 8, padding: "2px 8px", background: NAVY, color: "white" }}>Sedang berlangsung</span>}
          {lewat && <span style={{ fontSize: 13, fontWeight: 700, borderRadius: 8, padding: "2px 8px", background: "#E2E8F0", color: "#475569" }}>Selesai</span>}
        </div>
      )}
      <div style={{ fontSize: besar ? 18 : 15.5, fontWeight: 800, color: NAVY, lineHeight: 1.3, overflowWrap: "anywhere" }}><TandaTerbatas ev={ev} gaya={{ fontSize: 13 }}/>{ev.namaAcara}</div>
      {lokasi}
      {bawah}
    </>
  );
  const isian = bisaIsi && !buka && (
    <div style={{ marginTop: 10 }}>
      <KonfirmasiKehadiran ev={ev} sisi={sisi} oleh={alat.role} saya hanyaPerlu upd={alat.upd} showT={alat.showT} />
    </div>
  );
  const rincian = buka && <div className="rincian-pimpinan" style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #E2E8F0" }}>{alat.rincian(ev)}</div>;
  const bingkai = { background: perlu ? "#FFFDF5" : "white", border: perlu ? "2px solid #F59E0B" : "1px solid #E2E8F0", borderRadius: besar ? 18 : 16, overflow: "hidden", marginBottom: besar ? 14 : 10, opacity: lewat && !buka ? 0.72 : 1, color: NAVY };

  if (besar) return (
    <article id={"ev-" + ev.id} style={bingkai}>
      <div style={{ background: NAVY, color: "white", fontSize: 14, fontWeight: 700, padding: "9px 15px", display: "flex", justifyContent: "space-between", gap: 10 }}>
        <span>{kini ? "Sekarang" : "Berikutnya"}</span><span>{sisaWaktu(ev)}</span>
      </div>
      <div style={{ padding: "13px 15px" }}>
        <div onClick={ketuk} style={{ cursor: "pointer" }}>
          <div style={{ fontSize: jam ? 34 : 20, fontWeight: 800, lineHeight: 1.05, marginBottom: 7 }}>{jam || "Jam menyusul"}{jam && <span style={{ fontSize: 15, fontWeight: 600, color: "#64748B" }}> {zonaPerangkat()}</span>}</div>
          {ev.tanggal !== hariIniWita() && <div style={{ fontSize: 14, fontWeight: 700, color: "#52607A", marginBottom: 5 }}>{tanggalPanjang(ev.tanggal)}</div>}
          {setempat && <div style={{ fontSize: 13, fontWeight: 700, color: "#52607A", marginBottom: 5 }}>{setempat}</div>}
          {badan}
        </div>
        {isian}{rincian}
      </div>
    </article>
  );
  return (
    <article id={"ev-" + ev.id} style={{ ...bingkai, padding: "12px 13px" }}>
      <div onClick={ketuk} style={{ cursor: "pointer", display: "flex", gap: 12 }}>
        <div style={{ width: 58, flexShrink: 0, fontSize: jam ? 17 : 13, fontWeight: 800, lineHeight: 1.2 }}>
          {jam || "Jam menyusul"}
          {(denganTanggal || selesai) && <div style={{ fontSize: 13, fontWeight: 600, color: "#64748B", marginTop: 2 }}>{denganTanggal ? tglPendek(ev.tanggal) : "– " + selesai}</div>}
          {setempat && <div style={{ fontSize: 13, fontWeight: 600, color: "#64748B", marginTop: 2, lineHeight: 1.25 }}>{setempat}</div>}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>{badan}</div>
      </div>
      {isian}{rincian}
    </article>
  );
}

const wadah = (isMobile) => ({ maxWidth: 720, margin: "0 auto", padding: isMobile ? 0 : "0 0 24px", color: NAVY });
const Judul = ({ children, warna = NAVY, kanan }) => (
  <h2 style={{ display: "flex", justifyContent: "space-between", gap: 10, margin: "6px 2px 9px", fontSize: 15, fontWeight: 800, color: warna, lineHeight: 1.35 }}>{children}{kanan && <span style={{ fontWeight: 600, color: "#64748B", fontSize: 13.5, whiteSpace: "nowrap" }}>{kanan}</span>}</h2>
);
const tombolLebar = { display: "block", width: "100%", minHeight: 48, padding: "10px 14px", margin: "0 0 12px", borderRadius: 14, border: "1.5px solid #CBD5E1", background: "white", color: "#334155", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700, lineHeight: 1.4 };
const Kosong = ({ children }) => <div style={{ fontSize: 14, color: "#52607A", padding: "2px 2px 14px" }}>{children}</div>;

/** Beranda: acara berikutnya, lalu yang perlu keputusan, lalu sisanya. */
export function BerandaPimpinan({ events, sisi, alat, isMobile }) {
  const status = useStatusDisposisi();
  const [semua, setSemua] = useState(false);
  const ganti = jawabanDisposisi(events, sisi, status).filter((j) => j.jawaban === "lain").map((j) => j.ev.id);
  const s = susunBeranda(events, sisi, ganti);
  const n = s.perlu.length + s.perluNanti.length;
  const h = hariIniWita(), b = besokWita();
  const kartu = (ev) => <KartuPimpinan key={ev.id} ev={ev} sisi={sisi} alat={alat} denganTanggal={ev.tanggal !== h} />;
  return (
    <div style={wadah(isMobile)}>
      <h1 style={{ margin: "2px 2px 12px", fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>
        {salamWaktu()}, {sisi === "wk" ? "Pak Wali" : "Pak Wakil"}
        <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#52607A", marginTop: 2 }}>{tanggalPanjang(h)} · {s.jumlahHariIni ? s.jumlahHariIni + " agenda hari ini" : "tidak ada agenda hari ini"}</span>
      </h1>
      {s.berikut ? <KartuPimpinan key={s.berikut.id} ev={s.berikut} sisi={sisi} alat={alat} besar /> : <Kosong>Belum ada agenda mendatang.</Kosong>}
      {n > 0 && <>
        <Judul warna="#92400E">{n}{s.berikutPerlu ? " lagi" : ""} perlu keputusan Bapak</Judul>
        {[...s.perlu, ...(semua ? s.perluNanti : [])].map(kartu)}
        {s.perluNanti.length > 0 && <button type="button" onClick={() => setSemua((v) => !v)} style={{ ...tombolLebar, borderColor: "#F59E0B", color: "#92400E", background: "#FFFDF5" }}>
          {semua ? "Ringkas lagi" : "Lihat " + s.perluNanti.length + " lainnya, mulai " + tanggalPanjang(s.perluNanti[0].tanggal)}
        </button>}
      </>}
      {s.berikut && !n && !s.berikutPerlu && <Status warna="#047857"><span style={{ display: "block", margin: "0 2px 14px" }}>✓ Semua agenda mendatang sudah diputuskan</span></Status>}
      {s.selanjutnya.length > 0 && <>
        <Judul>{s.selanjutnya.every((e) => e.tanggal === h) ? "Selanjutnya hari ini" : s.selanjutnya.every((e) => e.tanggal === b) ? "Selanjutnya besok" : "Selanjutnya"}</Judul>
        {s.selanjutnya.map(kartu)}
      </>}
      {s.selesai.length > 0 && <><Judul warna="#52607A">Baru selesai</Judul>{s.selesai.map(kartu)}</>}
    </div>
  );
}

/** Satu baris pilihan di atas layar Agenda. Tanggal dan timeline ada di "Semua". */
export function SaringPimpinan({ isMobile, saring, setSaring, cari, setCari, bukaCari, setBukaCari, timeline, setTimeline }) {
  const pilih = (rentang, tanggal = "") => { setSaring({ rentang, tanggal, dari: "", sampai: "" }); if (rentang !== "semua") setTimeline(false); };
  const pil = (on, flex) => ({ flex, minHeight: 44, minWidth: 44, padding: "0 8px", borderRadius: 22, border: "1px solid " + (on ? NAVY : "#CBD5E1"), background: on ? NAVY : "white", color: on ? "white" : "#475569", cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap" });
  const baris = { display: "flex", gap: 6, alignItems: "center", maxWidth: 720, margin: "0 auto" };
  return (
    <div style={{ background: "#F0F4FA", padding: isMobile ? "12px 14px 0" : "16px 32px 0", flexShrink: 0 }}>
      {bukaCari ? (
        <div style={baris}>
          <input autoFocus aria-label="Cari agenda" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari acara atau tempat"
            style={{ flex: 1, minWidth: 0, minHeight: 44, padding: "0 14px", borderRadius: 22, border: "2px solid " + NAVY, background: "white", fontSize: 16, fontFamily: "inherit", color: NAVY }} />
          <button type="button" onClick={() => { setBukaCari(false); setCari(""); }} style={pil(false, "0 0 72px")}>Tutup</button>
        </div>
      ) : (
        <div style={baris}>
          {[["dekat", "Hari ini & besok", "1.6 1 auto"], ["minggu", "Minggu ini", "1.1 1 auto"], ["semua", "Semua", "1 1 auto"]].map(([k, l, f]) => (
            <button key={k} type="button" aria-pressed={saring.rentang === k} onClick={() => pilih(k)} style={pil(saring.rentang === k, f)}>{l}</button>
          ))}
          <button type="button" aria-label="Cari agenda" onClick={() => setBukaCari(true)} style={{ ...pil(false, "0 0 44px"), padding: 0, fontSize: 16 }}>🔍</button>
        </div>
      )}
      {!bukaCari && saring.rentang === "semua" && (
        <div style={{ ...baris, marginTop: 8 }}>
          <label style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 700, color: "#475569" }}>Tanggal
            <input type="date" value="" onChange={(e) => e.target.value && pilih("tanggal", e.target.value)} style={{ flex: 1, minWidth: 0, minHeight: 44, padding: "0 10px", borderRadius: 12, border: "1px solid #CBD5E1", background: "white", fontSize: 16, fontFamily: "inherit", color: NAVY }} />
          </label>
          <button type="button" onClick={() => setTimeline(!timeline)} style={{ ...pil(false, "0 0 auto"), padding: "0 14px", color: "#1D4ED8" }}>{timeline ? "Lihat kartu" : "Lihat timeline"}</button>
        </div>
      )}
    </div>
  );
}

/** Daftar per tanggal, dimuat bertahap supaya ringan di HP. */
function DaftarHari({ daftar, kartu, awal = 40 }) {
  const [n, setN] = useState(awal);
  const h = hariIniWita(), b = besokWita();
  return <>
    {kelompokHari(daftar.slice(0, n)).map(({ tanggal, isi }) => (
      <section key={tanggal}>
        <Judul kanan={daftar.filter((e) => e.tanggal === tanggal).length + " agenda"}>{(tanggal === h ? "Hari ini, " : tanggal === b ? "Besok, " : "") + tanggalPanjang(tanggal).replace(", ", " ")}</Judul>
        {isi.map(kartu)}
      </section>
    ))}
    {daftar.length > n && <button type="button" onClick={() => setN(n + 40)} style={tombolLebar}>Tampilkan lagi ({daftar.length - n})</button>}
  </>;
}

/** Layar Agenda: agenda kedua pimpinan, urut jam; milik pimpinan lain diberi tanda. */
export function AgendaPimpinan({ daftar, sisi, alat, isMobile, saring, setSaring, mencari, timeline, tampilTimeline }) {
  const [lalu, setLalu] = useState(false);
  const kartu = (ev) => <KartuPimpinan key={ev.id} ev={ev} sisi={sisi} alat={alat} />;
  const kembali = () => setSaring({ rentang: "dekat", tanggal: "", dari: "", sampai: "" });
  let isi;
  if (!mencari && saring.rentang === "dekat") {
    const a = agendaTerdekat(daftar), h = hariIniWita(), b = besokWita();
    const bagian = (awalan, t, list, kosong) => <section>
      <Judul kanan={list.length ? list.length + " agenda" : ""}>{awalan + tanggalPanjang(t).replace(", ", " ")}</Judul>
      {list.length ? list.map(kartu) : <Kosong>{kosong}</Kosong>}
    </section>;
    isi = <>
      {bagian("Hari ini, ", h, a.hariIni, "Tidak ada agenda hari ini.")}
      {bagian("Besok, ", b, a.besok, "Belum ada agenda.")}
      {a.berikut.length > 0 && bagian("Berikutnya, ", a.tglBerikut, a.berikut, "")}
    </>;
  } else if (!mencari && saring.rentang === "tanggal") {
    isi = <>
      <button type="button" onClick={kembali} style={tombolLebar}>‹ Kembali ke hari ini</button>
      <Judul kanan={daftar.length ? daftar.length + " agenda" : ""}>{tanggalPanjang(saring.tanggal)}</Judul>
      {daftar.length ? daftar.map(kartu) : <Kosong>Tidak ada agenda pada tanggal ini.</Kosong>}
    </>;
  } else if (!mencari && timeline) {
    isi = tampilTimeline(daftar);
  } else {
    const akan = daftar.filter((e) => !sudahSelesai(e)), lewat = daftar.filter((e) => sudahSelesai(e)).reverse();
    const kunci = saring.rentang + (mencari ? "c" : "");
    isi = <>
      {mencari && <Judul>{daftar.length ? daftar.length + " agenda ditemukan" : "Tidak ada agenda yang cocok"}</Judul>}
      {!mencari && !akan.length && <Kosong>Tidak ada agenda mendatang.</Kosong>}
      <DaftarHari key={kunci} daftar={akan} kartu={kartu} />
      {lewat.length > 0 && <>
        <button type="button" aria-expanded={lalu} onClick={() => setLalu((v) => !v)} style={tombolLebar}>{lalu ? "Sembunyikan" : "Lihat"} {lewat.length} agenda yang sudah lewat</button>
        {lalu && <DaftarHari key={kunci + "l"} daftar={lewat} kartu={kartu} awal={20} />}
      </>}
    </>;
  }
  return <div style={wadah(isMobile)}>{isi}</div>;
}
