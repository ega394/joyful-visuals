import React, { useEffect, useMemo, useState } from "react";
import { rekapKomunikasi, rentangPeriode, periksaCatatanTerbit, TARGET, BERITA_DICATAT_SEJAK, BERITA_TERBIT_SEJAK, JENIS_LAYANAN, PENGECUALIAN } from "../lib/indikatorKinerja.js";
import { rekapStandar, TARGET_BERLAKU_SEJAK } from "../lib/standarProtokol.js";
import RincianStandar, { RincianSyarat } from "./StandarProtokol.jsx";
import { epochMulai } from "../lib/zona.js";
import { samaPeran, kasubbagGabungan } from "../lib/plh.js";
import UnggahInstagram from "./UnggahInstagram.jsx";
import { CatatNaskah, Kecualikan } from "./CatatKomunikasi.jsx";
import { sebutKasubbagProtokol, sebutKasubbagKomdokpim } from "../lib/sebutan.js";
import { periodeUntuk, rekapPeriode, rataNilai, masaIsi, labelPeriode, LABEL_RESPONDEN } from "../lib/surveiPimpinan.js";
import { FormulirSurvei, RincianSurveiPimpinan } from "./SurveiPimpinan.jsx";
import { useTombolKembali } from "../lib/kembali.js";

/**
 * Menu "Indikator Kinerja" — Kabag dan kedua Kasubbag.
 *
 * Kabag melihat ketiga indikator; Kasubbag Protokol melihat IKU 1 dan 2;
 * Kasubbag Komdokpim melihat IKU 1 dan 3. Perhitungan ada di
 * lib/indikatorKinerja.js; berkas ini hanya menampilkan dan merinci.
 *
 * Berita kegiatan dibaca dari akun Instagram resmi (@humas_tarakan) lewat
 * /api/room-booking?op=instagram: dari berkas ekspor Meta Business Suite yang
 * diunggah di sini, atau langsung bila tokennya terpasang. Kabag dan Kasubbag Komdokpim dapat
 * memilih postingan secara manual atau menolak tautan otomatis yang keliru;
 * pilihan itu tersimpan di agenda dan tercatat di riwayatnya. Berita yang
 * terbit di laman resmi, atau saat akun belum tersambung, dicatat manual
 * dengan tautan dan jam terbitnya — tidak harus lewat AI Newsroom.
 */

const NAVY = "#0A1628", GOLD = "#C9A84C", ABU = "#64748B", GARIS = "#E4EAF2";
const HIJAU = "#047857", MERAH = "#B91C1C", KUNING = "#B45309";

const PERIODE = [
  { key: "bulan", label: "Bulan" },
  { key: "triwulan", label: "Triwulan" },
  { key: "tahun", label: "Tahun" },
];
const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

const STATUS = {
  tepat:           { label: "Tepat waktu",            warna: HIJAU,  latar: "#ECFDF5" },
  terlambat:       { label: "Terlambat",              warna: MERAH,  latar: "#FEF2F2" },
  berjalan:        { label: "Berjalan",               warna: "#1D4ED8", latar: "#EFF6FF" },
  tak_terukur:     { label: "Tanpa catatan waktu",    warna: ABU,    latar: "#F1F5F9" },
  belum:           { label: "Belum selesai",          warna: MERAH,  latar: "#FEF2F2" },
  menunggu_catatan:{ label: "Menunggu catatan",       warna: KUNING, latar: "#FFFBEB" },
  dikecualikan:    { label: "Dikecualikan",           warna: ABU,    latar: "#F1F5F9" },
  tanpa_kehadiran: { label: "Kehadiran belum dikonfirmasi", warna: KUNING, latar: "#FFFBEB" },
};

const hariIniWita = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

function geser(jenis, acuan, langkah) {
  const [y, m] = acuan.split("-").map(Number);
  const tambahBulan = jenis === "bulan" ? langkah : jenis === "triwulan" ? langkah * 3 : langkah * 12;
  const d = new Date(Date.UTC(y, m - 1 + tambahBulan, 1));
  return d.toISOString().slice(0, 10);
}

function judulPeriode(jenis, acuan) {
  const [y, m] = acuan.split("-").map(Number);
  if (jenis === "bulan") return `${BULAN[m - 1]} ${y}`;
  if (jenis === "triwulan") return `Triwulan ${["I","II","III","IV"][Math.floor((m - 1) / 3)]} ${y}`;
  return `Tahun ${y}`;
}

const fmtWaktu = (t) => t == null ? "—" : new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Makassar", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
}).format(new Date(t)).replace(/\./g, ":") + " WITA";

const fmtTanggal = (s) => {
  const [y, m, d] = String(s || "").split("-").map(Number);
  return d ? `${d} ${BULAN[m - 1].slice(0, 3)} ${y}` : "";
};

function Meteran({ nilai, dataAwal }) {
  const n = nilai == null ? 0 : Math.max(0, Math.min(100, nilai));
  const capai = nilai != null && nilai >= TARGET;
  return (
    <div style={{ position: "relative", height: 10, borderRadius: 6, background: "#EEF2F7", overflow: "hidden" }}>
      <div style={{ width: n + "%", height: "100%", borderRadius: 6, background: nilai == null ? "transparent" : capai ? HIJAU : dataAwal ? "#64748B" : n >= 75 ? "#D97706" : MERAH, transition: "width .3s" }} />
      <div title={"Target " + TARGET} style={{ position: "absolute", left: TARGET + "%", top: -2, bottom: -2, width: 2, background: NAVY, opacity: 0.55 }} />
    </div>
  );
}

function KartuIndikator({ no, judul, pj, nilai, satuan, ket, children, dataAwal }) {
  const capai = nilai != null && nilai >= TARGET;
  const warna = nilai == null ? "#94A3B8" : capai ? HIJAU : dataAwal ? NAVY : MERAH;
  return (
    <div style={{ background: "white", border: "1px solid " + GARIS, borderRadius: 14, padding: "14px 16px", boxShadow: "0 1px 6px rgba(10,22,40,0.05)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div style={{ flexShrink: 0, width: 30, height: 30, borderRadius: 8, background: NAVY, color: GOLD, fontWeight: 800, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center" }}>{no}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: NAVY, lineHeight: 1.35 }}>{judul}</div>
          <div style={{ fontSize: 11.5, color: ABU, marginTop: 2 }}>Penanggung jawab: {pj}</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "12px 0 8px" }}>
        <div style={{ fontSize: 30, fontWeight: 800, color: warna, lineHeight: 1 }}>
          {nilai == null ? "—" : String(nilai).replace(".", ",") + satuan}
        </div>
        <div style={{ fontSize: 12, color: ABU }}>target {TARGET}{satuan}</div>
        {nilai != null && (
          <div style={{ marginLeft: "auto", fontSize: 11.5, fontWeight: 800, color: dataAwal ? ABU : warna, background: dataAwal ? "#F1F5F9" : capai ? "#ECFDF5" : "#FEF2F2", borderRadius: 20, padding: "3px 9px" }}>
            {dataAwal ? "Data awal" : capai ? "Tercapai" : "Di bawah target"}
          </div>
        )}
      </div>
      <Meteran nilai={nilai} dataAwal={dataAwal} />
      {ket && <div style={{ fontSize: 12, color: ABU, lineHeight: 1.55, marginTop: 10 }}>{ket}</div>}
      {children}
    </div>
  );
}

function Rincian({ jenis, label, data }) {
  return (
    <div style={{ flex: "1 1 130px", minWidth: 0, background: "#F8FAFD", border: "1px solid " + GARIS, borderRadius: 10, padding: "9px 11px" }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: ABU }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color: NAVY, margin: "2px 0" }}>{data.persen == null ? "—" : String(data.persen).replace(".", ",") + "%"}</div>
      <div style={{ fontSize: 11, color: ABU }}>{data.tepat} tepat · {data.terlambat} terlambat{data.belum ? ` · ${data.belum} belum selesai` : ""}{data.menunggu_catatan ? ` · ${data.menunggu_catatan} menunggu catatan` : ""}{data.berjalan ? ` · ${data.berjalan} berjalan` : ""}</div>
    </div>
  );
}

const persenId = (n) => (n == null ? "—" : String(n).replace(".", ",") + "%");

/** Selesai atau tidaknya pekerjaan, terpisah dari ketepatan waktunya. */
function Diselesaikan({ d }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 10, padding: "9px 11px", borderRadius: 10, background: "#F0F9FF", border: "1px solid #BAE6FD", fontSize: 12.5, color: "#075985" }}>
      <b style={{ flex: 1 }}>Diselesaikan: {d.diselesaikan} dari {d.dihitung} layanan</b>
      <b style={{ fontSize: 15 }}>{persenId(d.persenSelesai)}</b>
    </div>
  );
}

/** Kegiatan mendadak ikut dihitung; porsinya dilaporkan tersendiri. */
function Mendadak({ m }) {
  return (
    <div style={{ marginTop: 10, padding: "9px 11px", borderRadius: 10, background: "#FFFBEB", border: "1px solid #FDE68A", color: "#78350F", fontSize: 12, lineHeight: 1.6 }}>
      <b>Kegiatan mendadak: {m.kegiatan} dari {m.dari} kegiatan ({persenId(m.porsi)})</b><br />Agendanya masuk kurang dari 24 jam kerja sebelum acara, dan tetap dihitung.
      {m.naskah > 0 && <><br />{m.tepat} dari {m.naskah} naskahnya selesai sebelum acara dimulai.</>}
      {m.porsi > 20 && <><br />Porsinya lebih dari seperlima kegiatan. Telaah sebabnya bersama penyelenggara.</>}
    </div>
  );
}

/** Catatan naskah, serta pengecualian (hanya Kabag). */
function TombolButir({ b, bolehAtur, kabag, onBuka, onHapus }) {
  const isi = [];
  if (b.kecuali) {
    if (kabag) isi.push(<button key="k" onClick={() => { const sisa = { ...b.ev.komunikasiKecuali }; delete sisa[b.jenis]; onHapus({ komunikasiKecuali: Object.keys(sisa).length ? sisa : null }); }} style={tombolKecil}>Batalkan pengecualian</button>);
  } else if (bolehAtur && b.status !== "tanpa_kehadiran") {
    if (b.luar) isi.push(<button key="h" onClick={() => onHapus({ sambutanLuar: null })} style={tombolKecil}>Batalkan catatan naskah</button>);
    else if (b.jenis === "sambutan" && ["terlambat", "belum", "menunggu_catatan", "tak_terukur", "berjalan"].includes(b.status)) isi.push(<button key="n" onClick={() => onBuka("naskah")} style={tombolKecil}>Catat naskah selesai</button>);
    if (kabag && ["terlambat", "belum", "menunggu_catatan"].includes(b.status)) isi.push(<button key="e" onClick={() => onBuka("kecuali")} style={tombolKecil}>Kecualikan</button>);
  }
  const tautan = b.luar?.url || "";
  const berkas = /^https?:/.test(tautan) ? tautan : null;
  if (!isi.length && !berkas) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6 }}>
      {berkas && <a href={berkas} target="_blank" rel="noopener" style={{ fontSize: 12, fontWeight: 700, color: "#1E3A6E" }}>Lihat naskah ↗</a>}
      {isi}
    </div>
  );
}

const SARINGAN = [
  { key: "perhatian", label: "Perlu perhatian", cocok: (b) => ["terlambat", "belum", "menunggu_catatan", "tanpa_kehadiran"].includes(b.status) || (b.status === "berjalan" && b.tenggat - Date.now() < 24 * 3600000) },
  { key: "semua", label: "Semua", cocok: () => true },
  { key: "tepat", label: "Tepat waktu", cocok: (b) => b.status === "tepat" },
  { key: "mendadak", label: "Mendadak", cocok: (b) => !!b.mendadak },
  { key: "dikecualikan", label: "Dikecualikan", cocok: (b) => b.status === "dikecualikan" },
];

export default function IndikatorKinerja({ events, user, isMobile, allUsers, ambil, upd, unggahNaskah }) {
  const role = user?.role || "";
  const [jenis, setJenis] = useState("bulan");
  const [acuan, setAcuan] = useState(hariIniWita());
  const [saring, setSaring] = useState("perhatian");
  const [ig, setIg] = useState(null);          // { status, postingan } dari peladen
  const [pilih, setPilih] = useState(null);    // butir berita yang sedang dipilihkan postingannya
  const [catat, setCatat] = useState(null);    // butir berita yang waktu terbitnya sedang dicatat
  const [lembar, setLembar] = useState(null);  // { jenis: "naskah"|"kecuali", b }
  const [unggah, setUnggah] = useState(false);
  const [muatIg, setMuatIg] = useState(0);

  const rentang = rentangPeriode(jenis, acuan);
  // Hanya postingan yang mungkin cocok dengan acara periode ini: berita dapat
  // terbit sejak 2 jam sebelum acara sampai 7 hari sesudahnya.
  const sejak = geserTanggal(rentang.dari, -1);
  const sampai = geserTanggal(rentang.sampai, 8);
  useEffect(() => {
    if (!ambil) return;
    let batal = false;
    ambil("/api/room-booking?op=instagram&sejak=" + sejak + "&sampai=" + sampai)
      .then((r) => r.json())
      .then((d) => { if (!batal) setIg(d && d.status ? d : { status: { tersambung: false, alasan: d?.error || "Gagal memuat" }, postingan: [] }); })
      .catch((e) => { if (!batal) setIg({ status: { tersambung: false, alasan: e.message }, postingan: [] }); });
    return () => { batal = true; };
  }, [ambil, sejak, sampai, muatIg]);
  const igAktif = !!(ig && ig.status && ig.status.tersambung);

  // IKU 1 — survei kepuasan pimpinan per triwulan (api/_surveiPimpinan.mjs).
  const tahunAcuan = acuan.slice(0, 4);
  const [sp, setSp] = useState(null);          // { baris, bolehInput } atau { galat }
  const [muatSp, setMuatSp] = useState(0);
  const [inputCetak, setInputCetak] = useState(null); // { periode, responden }
  useTombolKembali(() => setInputCetak(null), !!inputCetak);
  useEffect(() => {
    if (!ambil) return;
    let batal = false;
    ambil("/api/room-booking?op=survei_pimpinan_hasil&tahun=" + tahunAcuan)
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Gagal memuat survei pimpinan."); return d; })
      .then((d) => { if (!batal) setSp(d); })
      .catch((e) => { if (!batal) setSp({ galat: e.message }); });
    return () => { batal = true; };
  }, [ambil, tahunAcuan, muatSp]);
  const iku1 = useMemo(() => {
    const hari = hariIniWita();
    const periode = periodeUntuk(jenis, acuan).map((kode) => {
      const masa = masaIsi(kode);
      return { kode, masa, dibuka: masa.buka <= hari, r: rekapPeriode((sp?.baris || []).filter((b) => b.periode === kode)) };
    });
    return { periode, nilai: rataNilai(periode.map((p) => p.r.nilai)) };
  }, [jenis, acuan, sp]);
  const bolehAtur = !!upd && (role === "kabag" || samaPeran(role, "kasubbag_komdokpim"));

  const kabag = !!upd && role === "kabag";
  const jejak = () => ({ oleh: user?.username, pada: new Date().toISOString() });

  const iku3 = useMemo(
    () => rekapKomunikasi(events, { ...rentang, postingan: igAktif ? ig.postingan : null, cakupan: ig?.status?.cakupan || null }),
    [events, rentang.dari, rentang.sampai, igAktif, ig]
  );
  // Kehadiran yang terbaca dari berita dipakai juga di sini, supaya IKU 2 dan
  // IKU 3 menghitung kegiatan yang sama.
  const iku2 = useMemo(
    () => rekapStandar(events, { dari: rentang.dari, sampai: rentang.sampai, users: allUsers, hadirMenurutBerita: new Set(iku3.butir.filter((b) => b.hadirDariBerita).map((b) => b.ev.id)) }),
    [events, rentang.dari, rentang.sampai, allUsers, iku3]
  );
  const nama = (u) => (allUsers || []).find((x) => x.username === u)?.nama || u || "—";

  const lihat1 = true;
  const lihat2 = role !== "kasubbag_komdokpim";
  // Kasubbag gabungan (mode Bagian Umum) memegang kedua aspek, jadi melihat semua.
  const lihat3 = role !== "kasubbag_protokol" || samaPeran(role, "kasubbag_komdokpim");
  const daftar = iku3.butir.filter((SARINGAN.find((s) => s.key === saring) || SARINGAN[1]).cocok);

  const tombol = (aktif) => ({
    padding: "7px 12px", borderRadius: 9, border: "1.5px solid " + (aktif ? NAVY : GARIS), cursor: "pointer",
    background: aktif ? NAVY : "white", color: aktif ? "white" : NAVY, fontWeight: 700, fontSize: 12.5, fontFamily: "inherit",
  });

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: isMobile ? "4px 0 24px" : "8px 0 32px" }}>
      {inputCetak && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,0.55)", zIndex: 1000, overflowY: "auto", padding: isMobile ? 8 : 24 }}>
          <div style={{ background: "#F1F5F9", borderRadius: 16, maxWidth: 800, margin: "0 auto", padding: isMobile ? 10 : 18 }}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setInputCetak(null)} style={{ border: "none", background: "white", borderRadius: 9, padding: "6px 12px", fontWeight: 800, color: NAVY, cursor: "pointer" }}>✕ Tutup</button>
            </div>
            <FormulirSurvei ambil={ambil} isMobile={isMobile}
              judul={`Masukkan kuesioner cetak — ${LABEL_RESPONDEN[inputCetak.responden]}, ${labelPeriode(inputCetak.periode)}`}
              sub="Salin jawaban persis seperti pada lembar kuesioner yang ditandai Pimpinan. Lembar aslinya diarsipkan sebagai bukti dukung."
              ekstra={inputCetak} tombol="Simpan jawaban"
              onTerkirim={() => { setInputCetak(null); setMuatSp((n) => n + 1); }} />
          </div>
        </div>
      )}
      <div style={{ background: `linear-gradient(135deg,${NAVY} 0%,#1E3A6E 100%)`, color: "white", borderRadius: 16, padding: isMobile ? "16px" : "18px 22px", marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: GOLD, textTransform: "uppercase" }}>Indikator Kinerja · {kasubbagGabungan() ? "Bagian Umum" : "Bagian Prokopim"}</div>
        <div style={{ fontSize: isMobile ? 16 : 18, fontWeight: 800, marginTop: 4, lineHeight: 1.35 }}>Meningkatnya kualitas pelayanan keprotokolan dan komunikasi pimpinan</div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 14 }}>
        {PERIODE.map((p) => (
          <button key={p.key} onClick={() => setJenis(p.key)} style={tombol(jenis === p.key)}>{p.label}</button>
        ))}
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: isMobile ? 0 : "auto", width: isMobile ? "100%" : "auto" }}>
          <button aria-label="Periode sebelumnya" onClick={() => setAcuan(geser(jenis, acuan, -1))} style={tombol(false)}>‹</button>
          <div style={{ flex: 1, minWidth: 150, textAlign: "center", fontWeight: 800, color: NAVY, fontSize: 14 }}>{judulPeriode(jenis, acuan)}</div>
          <button aria-label="Periode berikutnya" onClick={() => setAcuan(geser(jenis, acuan, 1))} style={tombol(false)}>›</button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(auto-fit,minmax(280px,1fr))", gap: 12, marginBottom: 16 }}>
        {lihat1 && (
          <KartuIndikator no="1" judul="Nilai kepuasan pimpinan atas layanan keprotokolan dan komunikasi pimpinan"
            pj={samaPeran(role, "kasubbag_komdokpim") && role === "kasubbag_protokol" ? "Kabag" : role === "kasubbag_protokol" ? "Kabag · aspek keprotokolan" : role === "kasubbag_komdokpim" ? "Kabag · aspek komunikasi" : "Kabag"}
            satuan="" nilai={iku1.nilai}
            ket={sp?.galat ? sp.galat
              : (jenis === "bulan" ? "Diukur per triwulan; yang tampil adalah nilai triwulan yang memuat bulan ini. " : jenis === "tahun" ? "Rata-rata triwulan yang sudah dinilai. " : "")
                + "Survei 17 butir yang diisi Wali Kota dan Wakil Wali Kota (skala 1–4 × 25), terbuka tanggal 1–15 bulan pertama triwulan berikutnya."}>
            {!sp?.galat && <RincianSurveiPimpinan periode={iku1.periode} bolehInput={!!sp?.bolehInput}
              onInput={(periode, responden) => setInputCetak({ periode, responden })} />}
          </KartuIndikator>
        )}
        {lihat2 && (
          <KartuIndikator no="2" judul="Persentase kegiatan pimpinan yang dilayani sesuai standar keprotokolan"
            pj={sebutKasubbagProtokol()} satuan="%" nilai={iku2.persen} dataAwal={rentang.sampai < TARGET_BERLAKU_SEJAK}
            ket={(iku2.sesuai + iku2.tidak === 0
              ? "Belum ada kegiatan yang dapat dinilai pada periode ini."
              : `${iku2.sesuai} dari ${iku2.sesuai + iku2.tidak} kegiatan memenuhi kelima syarat.`)
              + (iku2.mendadak.sesuai + iku2.mendadak.tidak ? ` Termasuk ${iku2.mendadak.sesuai + iku2.mendadak.tidak} kegiatan mendadak, ${iku2.mendadak.sesuai} di antaranya sesuai standar.` : "")
              + (iku2.berjalan ? ` ${iku2.berjalan} menunggu evaluasi petugas.` : "")
              + (iku2.dikecualikan ? ` ${iku2.dikecualikan} tanpa pendampingan, tidak dihitung.` : "")
              + (rentang.sampai < TARGET_BERLAKU_SEJAK ? " Target berlaku mulai 1 Januari 2027; sebelum itu nilainya menjadi data awal." : "")}>
            <RincianSyarat rekap={iku2} dataAwal={rentang.sampai < TARGET_BERLAKU_SEJAK} />
            {iku2.undangan.dari > 0 && (
              <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid #F1F5F9", fontSize: 11.5, color: ABU, lineHeight: 1.6 }}>
                Tidak memengaruhi nilai: berkas undangan tersedia pada {iku2.undangan.ada} dari {iku2.undangan.dari} kegiatan
                {iku2.luar ? ` · ${iku2.luar} kegiatan memuat hal di luar kendali protokol` : ""}
                {" · uji petik: "}{iku2.ujiPetik.diperiksa ? `${iku2.ujiPetik.diperiksa} diperiksa, ${iku2.ujiPetik.cocok} cocok` : "belum ada"}.
              </div>
            )}
          </KartuIndikator>
        )}
        {lihat3 && (
          <KartuIndikator no="3" judul="Persentase layanan komunikasi pimpinan yang diselesaikan tepat waktu"
            pj={sebutKasubbagKomdokpim()} satuan="%" nilai={iku3.semua.persen}
            ket={iku3.semua.dihitung === 0
              ? "Belum ada layanan yang jatuh tempo pada periode ini."
              : `${iku3.semua.tepat} dari ${iku3.semua.dihitung} layanan yang jatuh tempo selesai tepat waktu.`
                + (iku3.semua.menunggu_catatan ? ` ${iku3.semua.menunggu_catatan} menunggu catatan, belum dihitung.` : "")}>
            {iku3.semua.dihitung > 0 && <Diselesaikan d={iku3.semua} />}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              <Rincian label="Naskah sambutan · paling lambat 12 jam kerja sebelum acara" data={iku3.sambutan} />
              <Rincian label="Publikasi dan dokumentasi · ≤ 24 jam sesudah acara" data={iku3.berita} />
            </div>
            {(iku3.terbit.dari > 0 || iku3.semua.dikecualikan > 0) && (
              <div style={{ fontSize: 11.5, color: ABU, lineHeight: 1.6, marginTop: 9 }}>
                Tidak memengaruhi nilai: {[
                  iku3.terbit.dari > 0 && `${iku3.terbit.dalam24} dari ${iku3.terbit.dari} berita terbit di akun resmi dalam 24 jam`,
                  iku3.semua.dikecualikan > 0 && `${iku3.semua.dikecualikan} layanan dikecualikan`,
                ].filter(Boolean).join(" · ")}.
              </div>
            )}
            {iku3.mendadak.kegiatan > 0 && <Mendadak m={iku3.mendadak} />}
            <StatusInstagram ig={ig} onUnggah={bolehAtur ? () => setUnggah(true) : null} />
          </KartuIndikator>
        )}
      </div>

      {lihat2 && (
        <RincianStandar rekap={iku2} isMobile={isMobile} bolehAtur={!!upd && ["kabag", "kasubbag_protokol"].includes(role)}
          saya={user?.username}
          onPetik={(ev, t) => upd(ev.id, { ujiPetik: t && { ...t, oleh: user?.username, pada: new Date().toISOString() } })}
          onTandai={(ev, t) => upd(ev.id, { standarProtokol: t && { ...t, oleh: user?.username, pada: new Date().toISOString() } })} />
      )}

      {lihat3 && (
        <div style={{ background: "white", border: "1px solid " + GARIS, borderRadius: 14, padding: isMobile ? "12px" : "14px 16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginRight: "auto" }}>Rincian layanan komunikasi</div>
            {SARINGAN.map((s) => (
              (!["mendadak", "dikecualikan"].includes(s.key) || saring === s.key || iku3.butir.some(s.cocok)) && <button key={s.key} onClick={() => setSaring(s.key)} style={{ ...tombol(saring === s.key), padding: "5px 10px", fontSize: 12 }}>
                {s.label} ({iku3.butir.filter(s.cocok).length})
              </button>
            ))}
          </div>
          {daftar.length === 0 ? (
            <div style={{ padding: "22px 8px", textAlign: "center", color: ABU, fontSize: 13 }}>
              {saring === "perhatian" ? "Tidak ada yang terlambat atau mendekati tenggat. 👍" : "Tidak ada layanan pada periode ini."}
            </div>
          ) : daftar.map((b, i) => {
            const st = STATUS[b.status] || STATUS.berjalan;
            return (
              <div key={b.jenis + b.ev.id + i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 4px", borderTop: i ? "1px solid #F1F5F9" : "none" }}>
                <div style={{ flexShrink: 0, fontSize: 18, lineHeight: 1.2 }} aria-hidden="true">{{ sambutan: "🎤", berita: "📰" }[b.jenis]}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: NAVY, lineHeight: 1.35 }}>{b.ev.namaAcara || "(tanpa nama acara)"}</div>
                  <div style={{ fontSize: 11.5, color: ABU, marginTop: 2, lineHeight: 1.5 }}>
                    {JENIS_LAYANAN[b.jenis]}{b.mendadak ? " · mendadak" : b.mepet ? " · disetujui menjelang acara" : ""} · acara {fmtTanggal(b.ev.tanggal)} · PJ {nama(b.pj)}{b.belumTercakup ? " · di luar rentang berkas Instagram" : ""}
                    <br />Tenggat {fmtWaktu(b.tenggat)} · Selesai {fmtWaktu(b.selesai)}{b.terbitAt && b.terbitAt !== b.selesai ? " · Terbit " + fmtWaktu(b.terbitAt) : ""}
                    {["belum", "menunggu_catatan"].includes(b.status) && <><br />{b.status === "belum" ? "Tidak ada catatan sampai " : "Lengkapi catatannya sampai "}{fmtWaktu(b.batasCatatan - 60000)}</>}
                    {b.kecuali && <><br /><b>{PENGECUALIAN[b.kecuali.jenis]}:</b> {b.kecuali.alasan}</>}
                  </div>
                  {b.jenis === "berita" && (
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6 }}>
                      {b.postingan ? (
                        <>
                          <a href={b.postingan.permalink} target="_blank" rel="noopener" style={{ fontSize: 12, fontWeight: 700, color: "#1E3A6E" }}>Lihat berita ↗</a>
                          <span style={{ fontSize: 11, color: ABU }}>{b.postingan.dicatat ? "dicatat manual" : b.bersama ? "satu berita untuk beberapa acara" : b.cara === "manual" ? "dipilih manual" : b.mirip ? `otomatis karena mirip ${Math.round(b.mirip * 100)}%` : "terdeteksi otomatis"}{b.hadirDariBerita ? " · hadir menurut berita" : ""}</span>
                          {bolehAtur && (b.cara === "manual"
                            ? <button onClick={() => upd(b.ev.id, { beritaTerbit: null })} style={tombolKecil}>{b.postingan.dicatat ? "Batalkan catatan" : "Batalkan pilihan"}</button>
                            : <button onClick={() => upd(b.ev.id, { beritaTolak: [...(b.ev.beritaTolak || []), b.postingan.id] })} style={tombolKecil}>Bukan postingan ini</button>)}
                        </>
                      ) : bolehAtur && !["tanpa_kehadiran", "dikecualikan"].includes(b.status) && Date.now() > epochMulai(b.ev) ? (
                        <>
                          {igAktif && <button onClick={() => setPilih(b)} style={tombolKecil}>
                            Pilih postingan{b.kandidat && b.kandidat.length ? ` · ${b.kandidat.length} kandidat` : ""}
                          </button>}
                          <button onClick={() => setCatat(b)} style={tombolKecil}>Catat berita terbit</button>
                        </>
                      ) : null}
                    </div>
                  )}
                  <TombolButir b={b} bolehAtur={bolehAtur} kabag={kabag} onBuka={(jenis) => setLembar({ jenis, b })}
                    onHapus={(patch) => upd(b.ev.id, patch)} />
                </div>
                <div style={{ flexShrink: 0, fontSize: 11, fontWeight: 800, color: st.warna, background: st.latar, borderRadius: 20, padding: "3px 9px", whiteSpace: "nowrap" }}>{st.label}</div>
              </div>
            );
          })}
          <div style={{ fontSize: 11, color: "#94A3B8", lineHeight: 1.6, marginTop: 10, borderTop: "1px solid #F1F5F9", paddingTop: 8 }}>
            Yang diukur adalah saat pekerjaan selesai di tangan tim. <b>Naskah sambutan:</b> saat naskah yang akhirnya disahkan diteruskan ke Kabag, dengan tenggat 12 jam kerja sebelum acara. Pada kegiatan mendadak, atau bila jadwalnya baru disetujui kurang dari 24 jam kerja sebelum acara, cukup sebelum acara dimulai. <b>Publikasi dan dokumentasi:</b> untuk acara yang dihadiri sendiri oleh Wali Kota atau Wakil Wali Kota, mulai acara tanggal {igAktif ? (ig.status.cakupan ? rentangCakupan(ig.status.cakupan[0]).split(" – ")[0] : fmtTanggal(BERITA_TERBIT_SEJAK)) : fmtTanggal(BERITA_DICATAT_SEJAK)}, saat bahannya disetujui atau beritanya terbit, mana yang lebih dulu. Kegiatan yang sudah terbit berarti sudah terdokumentasikan, jadi tidak ada isian tersendiri. Layanan tanpa catatan ditunggu sampai akhir hari kerja ketiga sesudah acara; sesudah itu dihitung belum selesai.
            {igAktif && <> Postingan yang mirip ditautkan otomatis, mulai dari kemiripan 10%. Acara yang kehadirannya belum dikonfirmasi dianggap dihadiri bila beritanya menyebut Wali Kota atau Wakil Wali Kota.</>}
            {" "}Jam kerja: Senin–Kamis 07.30–17.00 dan Jumat 07.30–11.00 WITA, tanpa hari libur.
          </div>
        </div>
      )}
      {pilih && (
        <PilihPostingan butir={pilih} postingan={ig?.postingan || []} onTutup={() => setPilih(null)}
          onPilih={(p) => {
            upd(pilih.ev.id, { beritaTerbit: { id: p.id, permalink: p.permalink, terbit_at: p.terbit_at, oleh: user?.username, pada: new Date().toISOString() } });
            setPilih(null);
          }} />
      )}
      {lembar?.jenis === "naskah" && <CatatNaskah ev={lembar.b.ev} unggah={unggahNaskah} onTutup={() => setLembar(null)}
        onSimpan={(h) => { upd(lembar.b.ev.id, { sambutanLuar: { ...h, ...jejak() } }); setLembar(null); }} />}
      {lembar?.jenis === "kecuali" && <Kecualikan ev={lembar.b.ev} jenis={lembar.b.jenis} onTutup={() => setLembar(null)}
        onSimpan={(h) => { upd(lembar.b.ev.id, { komunikasiKecuali: { ...(lembar.b.ev.komunikasiKecuali || {}), [lembar.b.jenis]: { ...h, ...jejak() } } }); setLembar(null); }} />}
      {unggah && <UnggahInstagram events={events} ambil={ambil} onTutup={() => setUnggah(false)}
        onTersimpan={(p) => { setUnggah(false); setMuatIg((n) => n + 1); if (p) { setJenis(p.jenis); setAcuan(p.acuan); } }} />}
      {catat && (
        <CatatTerbit ev={catat.ev} onTutup={() => setCatat(null)}
          onSimpan={(c) => {
            upd(catat.ev.id, { beritaTerbit: { ...c, dicatat: true, oleh: user?.username, pada: new Date().toISOString() } });
            setCatat(null);
          }} />
      )}
    </div>
  );
}

const tombolKecil = {
  padding: "4px 10px", borderRadius: 8, border: "1.5px solid " + GARIS, background: "white", color: NAVY,
  fontWeight: 700, fontSize: 11.5, cursor: "pointer", fontFamily: "inherit",
};

const geserTanggal = (tgl, hari) => new Date(Date.parse(tgl + "T00:00:00Z") + hari * 86400000).toISOString().slice(0, 10);

const rentangCakupan = (c) => fmtTanggal(new Date(c.dari + 8 * 3600000).toISOString().slice(0, 10)) + " – "
  + fmtTanggal(new Date(c.sampai - 1 + 8 * 3600000).toISOString().slice(0, 10));

function StatusInstagram({ ig, onUnggah }) {
  if (!ig) return <div style={{ fontSize: 11.5, color: ABU, marginTop: 10 }}>Memeriksa akun Instagram resmi…</div>;
  const s = ig.status || {};
  const ok = !!s.tersambung;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 10, padding: "8px 10px", borderRadius: 10, fontSize: 11.5, lineHeight: 1.5,
      background: ok ? "#F0FDF4" : "#FFFBEB", color: ok ? "#166534" : "#92400E", border: "1px solid " + (ok ? "#BBF7D0" : "#FDE68A") }}>
      <span aria-hidden="true">📸</span>
      <span>
        {ok && s.sumber === "unggahan"
          ? <>Berita @{s.username} dari berkas unggahan: <b>{(s.cakupan || []).map(rentangCakupan).join("; ")}</b> · diunggah {fmtWaktu(Date.parse(s.sinkron_at))}</>
          : ok ? <>Terhubung ke <b>@{s.username || "akun resmi"}</b> · diperbarui {fmtWaktu(Date.parse(s.sinkron_at))}</>
          : <>Belum ada data Instagram — berita dihitung dari jam terbit yang dicatat, atau jam persetujuan caption bila belum dicatat. {s.alasan || s.galat || ""}</>}
        {ok && s.galat && <><br />⚠️ {s.galat}</>}
        {onUnggah && (!ok || s.sumber === "unggahan") && <><br />
          <button onClick={onUnggah} style={{ ...tombolKecil, marginTop: 6 }}>Unggah berkas ekspor Instagram</button></>}
      </span>
    </div>
  );
}

// Mencatat berita yang terbit di luar pencocokan otomatis: laman resmi, atau
// saat akun Instagram belum tersambung. Tautannya wajib sebagai bukti.
function CatatTerbit({ ev, onSimpan, onTutup }) {
  useTombolKembali(onTutup);
  const [tautan, setTautan] = useState("");
  const [lokal, setLokal] = useState("");
  const [galat, setGalat] = useState("");
  const isian = { width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", color: NAVY, background: "white" };
  const label = { display: "block", fontSize: 12.5, fontWeight: 700, color: NAVY, margin: "12px 0 5px" };
  const simpan = (e) => {
    e.preventDefault();
    const h = periksaCatatanTerbit(ev, { tautan, lokal });
    if (h.galat) setGalat(h.galat); else onSimpan(h);
  };
  return (
    <div role="dialog" aria-modal="true" aria-label="Catat berita terbit" onClick={onTutup}
      style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,.55)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <form onSubmit={simpan} noValidate onClick={(e) => e.stopPropagation()}
        style={{ background: "white", width: "100%", maxWidth: 560, maxHeight: "85vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px 22px", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>Catat berita terbit</div>
            <div style={{ fontSize: 12, color: ABU, marginTop: 2 }}>{ev.namaAcara} · {fmtTanggal(ev.tanggal)}</div>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" style={{ ...tombolKecil, fontSize: 14 }}>✕</button>
        </div>
        <label style={label} htmlFor="terbit-tautan">Tautan berita di akun atau laman resmi</label>
        <input id="terbit-tautan" type="url" inputMode="url" autoComplete="off" placeholder="https://" value={tautan} onChange={(e) => { setTautan(e.target.value); setGalat(""); }} style={isian} />
        <label style={label} htmlFor="terbit-waktu">Tanggal dan jam terbit (WITA)</label>
        <input id="terbit-waktu" type="datetime-local" value={lokal} onChange={(e) => { setLokal(e.target.value.slice(0, 16)); setGalat(""); }} style={isian} />
        {galat && <div role="alert" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: MERAH }}>{galat}</div>}
        <button type="submit" style={{ width: "100%", marginTop: 14, padding: "13px", borderRadius: 11, border: "none", background: NAVY, color: "white", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>Simpan catatan</button>
        <div style={{ fontSize: 11.5, color: ABU, lineHeight: 1.5, marginTop: 8 }}>Isi jam terbit yang tertera pada berita, bukan jam pencatatan. Nama pencatat dan waktunya masuk ke Riwayat Alur.</div>
      </form>
    </div>
  );
}

// Postingan yang terbit sejak 2 jam sebelum acara sampai 7 hari sesudahnya;
// kandidat dengan skor kecocokan tertinggi di atas.
function PilihPostingan({ butir, postingan, onPilih, onTutup }) {
  useTombolKembali(onTutup);
  const mulai = epochMulai(butir.ev);
  const skor = new Map((butir.kandidat || []).map((k) => [k.post.id, k.skor]));
  const daftar = postingan
    .filter((p) => { const t = Date.parse(p.terbit_at); return t >= mulai - 2 * 3600000 && t <= mulai + 7 * 86400000 && !(butir.ev.beritaTolak || []).includes(p.id); })
    .sort((a, b) => (skor.get(b.id) || 0) - (skor.get(a.id) || 0) || Date.parse(a.terbit_at) - Date.parse(b.terbit_at));
  return (
    <div role="dialog" aria-modal="true" aria-label="Pilih postingan" onClick={onTutup}
      style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,.55)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: "white", width: "100%", maxWidth: 560, maxHeight: "85vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px 22px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>Pilih postingan berita</div>
            <div style={{ fontSize: 12, color: ABU, marginTop: 2 }}>{butir.ev.namaAcara} · {fmtTanggal(butir.ev.tanggal)}</div>
          </div>
          <button onClick={onTutup} aria-label="Tutup" style={{ ...tombolKecil, fontSize: 14 }}>✕</button>
        </div>
        {daftar.length === 0
          ? <div style={{ padding: "20px 4px", color: ABU, fontSize: 13, textAlign: "center" }}>Belum ada postingan di akun resmi dalam 7 hari sejak acara.</div>
          : daftar.map((p) => (
            <div key={p.id} style={{ borderTop: "1px solid #F1F5F9", padding: "10px 2px", display: "flex", gap: 10, alignItems: "flex-start" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: NAVY }}>
                  {fmtWaktu(Date.parse(p.terbit_at))}
                  {skor.has(p.id) && <span style={{ marginLeft: 6, color: HIJAU }}>· kemiripan {Math.round(skor.get(p.id) * 100)}%</span>}
                </div>
                <div style={{ fontSize: 12, color: "#334155", lineHeight: 1.5, marginTop: 3 }}>{String(p.caption || "(tanpa teks)").slice(0, 180)}{String(p.caption || "").length > 180 ? "…" : ""}</div>
                <a href={p.permalink} target="_blank" rel="noopener" style={{ fontSize: 11.5, fontWeight: 700, color: "#1E3A6E" }}>Buka di Instagram ↗</a>
              </div>
              <button onClick={() => onPilih(p)} style={{ ...tombolKecil, background: NAVY, color: "white", borderColor: NAVY }}>Pilih</button>
            </div>
          ))}
      </div>
    </div>
  );
}
