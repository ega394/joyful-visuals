import React from "react";
import { susunPeriode, uraiPeriode, periksaRentang, teksBot, csvBot, ROLE_LABEL, labelBulan, tanggalPanjang, namaHari, supervisiMilik, PERAN_SUPERVISI, rapikanAcara, sudahTerlaksana } from "./lib/kinerjaHarian.js";
import { berkasExcelBot } from "./lib/excelBot.js";
import { rentangPeriode } from "./lib/indikatorKinerja.js";
import { samaPeran } from "./lib/plh.js";
import { sesiFetch } from "./roomAuth";

// ══════════════════════════════════════════════════════════════════
// GENERATOR KINERJA HARIAN — sesuai juknis e-Kinerja harian BKPSDM
// (rencana aksi → progres harian dengan jam → realisasi + bukti dukung).
// Sumber: riwayat alur agenda (siapa menginput, memverifikasi, menugaskan,
// menyetujui, mengesahkan sambutan, pada jam berapa) dan penugasan personel.
// Hanya menyusun teks; pengisian ke e-Kinerja tetap dilakukan pegawai.
// ══════════════════════════════════════════════════════════════════

const NAVY = "#0A1628", GOLD = "#C9A84C";
const PERAN_KINERJA = Object.keys(ROLE_LABEL);

// Siapa boleh menyusun kinerja harian siapa.
function pegawaiTerpilih(user, role, allUsers) {
  const semua = (allUsers || []).filter(u => u && !u.disabled && PERAN_KINERJA.includes(u.role));
  const diri = semua.find(u => u.username === user?.username) || (user ? { username: user.username, nama: user.nama || user.username, jabatan: user.jabatan || "", role } : null);
  let bawahan = [];
  if (role === "kabag" || role === "superadmin") bawahan = semua;
  else if (role === "kasubbag_protokol") {
    const peran = ["staf", "pramu_tamu", "admin_rk", "admin_undangan", ...(samaPeran(role, "kasubbag_komdokpim") ? ["timkom"] : [])];
    bawahan = semua.filter(u => peran.includes(u.role));
  } else if (role === "kasubbag_komdokpim") bawahan = semua.filter(u => u.role === "timkom");
  const out = [];
  [diri, ...bawahan].forEach(u => { if (u && !out.some(x => x.username === u.username)) out.push(u); });
  return out.map(u => ({ username: u.username, nama: u.nama || u.username, jabatan: u.jabatan || "", role: u.role === "superadmin" ? "kabag" : u.role }));
}

const bulanIni = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 7);
const hariIni = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const tsv = rows => rows.map(r => r.map(c => String(c ?? "").replace(/[\t\n]+/g, " ")).join("\t")).join("\n");

function salin(teks, setTanda, kunci) {
  const tandai = () => { setTanda(kunci); setTimeout(() => setTanda(""), 2000); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(teks).then(tandai).catch(() => cadangan());
  else cadangan();
  function cadangan() {
    const ta = document.createElement("textarea");
    ta.value = teks; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); tandai(); } catch { /* biarkan */ }
    document.body.removeChild(ta);
  }
}

// Status kehadiran pimpinan pada satu agenda, untuk membantu mengingat.
function ringkasPimpinan(ev) {
  const lbl = { hadir: "hadir", diwakilkan: "diwakilkan", tidak_hadir: "tidak hadir", batal: "batal" };
  const out = [];
  if (ev.statusWK) out.push("WK " + (lbl[ev.statusWK] || ev.statusWK));
  if (ev.statusWWK) out.push("WWK " + (lbl[ev.statusWWK] || ev.statusWWK));
  return out.join(" · ");
}
const pimpinanHadir = ev => ev.statusWK === "hadir" || ev.statusWWK === "hadir";

// Daftar agenda yang bisa ditandai "saya turun ke lapangan" oleh pegawai itu
// sendiri. Kehadiran ini tidak tercatat di tempat lain di Hibot, jadi hanya
// pegawai yang bersangkutan yang boleh menandainya, dan tidak pernah ditebak.
function DaftarSupervisi({ events, user, dari, sampai, periode, upd, isMobile, kartu, label, masukan, tombol }) {
  const NAVY_ = "#0A1628";
  const [hanyaHadir, setHanyaHadir] = React.useState(true);
  // Status buka/tutup disimpan di sessionStorage supaya daftar tidak tertutup
  // sendiri ketika halaman digambar ulang sesudah agenda tersimpan.
  const KUNCI_BUKA = "hibot_supervisi_buka";
  const [buka, setBukaS] = React.useState(() => { try { return sessionStorage.getItem(KUNCI_BUKA) === "1"; } catch { return false; } });
  const setBuka = v => { setBukaS(v); try { sessionStorage.setItem(KUNCI_BUKA, v ? "1" : "0"); } catch { /* abaikan */ } };
  const [ubahJam, setUbahJam] = React.useState("");
  const today = hariIni();
  const semua = React.useMemo(() => (events || [])
    .filter(e => e && e.alur === "disetujui" && e.tanggal >= dari && e.tanggal <= sampai && e.tanggal <= today
      && !(e.personil || []).includes(user.username))
    .sort((a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || ""))), [events, dari, sampai, today, user.username]);
  const tersimpan = React.useMemo(() => new Set(semua.filter(e => supervisiMilik(e, user.username)).map(e => e.id)), [semua, user.username]);
  // Centang dikumpulkan dulu di layar, lalu disimpan sekaligus dengan satu tombol.
  const [pilih, setPilih] = React.useState(null);
  React.useEffect(() => { setPilih(null); }, [dari, sampai]);
  const terpilih = pilih || tersimpan;
  const tampil = semua.filter(e => !hanyaHadir || pimpinanHadir(e) || terpilih.has(e.id));
  const tambah = semua.filter(e => terpilih.has(e.id) && !tersimpan.has(e.id));
  const hapus = semua.filter(e => !terpilih.has(e.id) && tersimpan.has(e.id));
  const ubah = tambah.length + hapus.length;

  const tulis = (ev, entri) => {
    let d = ev.supervisi || {};
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
    const baru = { ...d };
    if (entri) baru[user.username] = { ...(d[user.username] || {}), ...entri, at: new Date().toISOString() };
    else delete baru[user.username];
    upd(ev.id, { supervisi: baru });
  };
  const centang = (id, ya) => { const s = new Set(terpilih); if (ya) s.add(id); else s.delete(id); setPilih(s); };
  const centangSemua = ya => { const s = new Set(terpilih); tampil.forEach(e => ya ? s.add(e.id) : s.delete(e.id)); setPilih(s); };
  // Jam tiba dan selesai dibiarkan kosong: daftar kinerja memakai jam agenda.
  const simpanSemua = () => { tambah.forEach(ev => tulis(ev, { jamTiba: "", jamSelesai: "", catatan: "" })); hapus.forEach(ev => tulis(ev, null)); setPilih(null); };

  return (
    <div style={kartu}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: NAVY_ }}>Supervisi lapangan saya · {periode}</div>
          <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
            {tersimpan.size} agenda ditandai. Centang semua agenda yang Anda datangi, lalu tekan Simpan. Jamnya otomatis memakai jam agenda.
          </div>
        </div>
        <button style={tombol(!buka)} onClick={() => setBuka(!buka)}>{buka ? "Tutup daftar" : "Tandai agenda"}</button>
      </div>
      {buka && (
        <div style={{ marginTop: 10 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, color: NAVY_, marginBottom: 8 }}>
            <input type="checkbox" checked={hanyaHadir} onChange={e => setHanyaHadir(e.target.checked)} /> Tampilkan hanya agenda yang dihadiri Wali Kota atau Wakil Wali Kota
          </label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", position: "sticky", top: 0, background: "white", padding: "6px 0", zIndex: 1 }}>
            <button style={tombol(false)} onClick={() => centangSemua(true)} disabled={!tampil.length}>Centang semua yang tampil</button>
            <button style={tombol(false)} onClick={() => centangSemua(false)} disabled={!tampil.length}>Kosongkan yang tampil</button>
            <button style={tombol(ubah > 0)} onClick={simpanSemua} disabled={!ubah}>{ubah ? "Simpan (" + tambah.length + " ditambah" + (hapus.length ? ", " + hapus.length + " dibatalkan" : "") + ")" : "Tersimpan"}</button>
          </div>
          {!tampil.length && <div style={{ fontSize: 13, color: "#64748B" }}>Tidak ada agenda yang sudah lewat pada periode ini.</div>}
          {tampil.map(ev => {
            const sup = supervisiMilik(ev, user.username);
            const cek = terpilih.has(ev.id);
            return (
              <div key={ev.id} style={{ padding: "10px 0", borderTop: "1px solid #F1F5F9", display: "flex", gap: 10, alignItems: "flex-start" }}>
                <input type="checkbox" checked={cek} aria-label="Saya turun ke lapangan"
                  onChange={e => centang(ev.id, e.target.checked)}
                  style={{ width: 22, height: 22, marginTop: 2, flexShrink: 0, cursor: "pointer" }} />
                <div style={{ flex: 1, minWidth: 0, cursor: "pointer" }} onClick={() => centang(ev.id, !cek)}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: NAVY_ }}>{rapikanAcara(ev.namaAcara)}</div>
                  <div style={{ fontSize: 12, color: "#64748B" }}>
                    {namaHari(ev.tanggal)}, {tanggalPanjang(ev.tanggal)} · {(sup && sup.jamTiba) || ev.jam || "-"}{((sup && sup.jamSelesai) || ev.jamSelesai) ? "–" + ((sup && sup.jamSelesai) || ev.jamSelesai) : ""}{ev.lokasi ? " · " + ev.lokasi : ""}{ringkasPimpinan(ev) ? " · " + ringkasPimpinan(ev) : ""}
                    {cek && !sup && <span style={{ color: "#B45309", fontWeight: 700 }}> · belum disimpan</span>}
                  </div>
                </div>
                {sup && cek && (
                  <button style={{ ...tombol(false), minHeight: 30, padding: "4px 10px", fontSize: 12 }} onClick={() => setUbahJam(ubahJam === ev.id ? "" : ev.id)}>{ubahJam === ev.id ? "Selesai" : "Ubah jam"}</button>
                )}
              </div>
            );
          }).flatMap((baris, k) => {
            const ev = tampil[k]; const sup = supervisiMilik(ev, user.username);
            if (!(sup && ubahJam === ev.id)) return [baris];
            return [baris, (
              <div key={ev.id + "-jam"} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "110px 110px 1fr", gap: 8, margin: "0 0 10px 32px" }}>
                <div><span style={label}>Jam tiba</span>
                  <input type="time" defaultValue={sup.jamTiba || ev.jam || ""} onBlur={e => e.target.value !== (sup.jamTiba || ev.jam || "") && tulis(ev, { jamTiba: e.target.value })} style={masukan} /></div>
                <div><span style={label}>Jam selesai</span>
                  <input type="time" defaultValue={sup.jamSelesai || ev.jamSelesai || ""} onBlur={e => e.target.value !== (sup.jamSelesai || ev.jamSelesai || "") && tulis(ev, { jamSelesai: e.target.value })} style={masukan} /></div>
                <div style={{ gridColumn: isMobile ? "1 / -1" : undefined }}><span style={label}>Catatan (opsional)</span>
                  <input type="text" defaultValue={sup.catatan || ""} placeholder="Mis. mengarahkan tata letak kursi" maxLength={200}
                    onBlur={e => e.target.value !== (sup.catatan || "") && tulis(ev, { catatan: e.target.value })} style={masukan} /></div>
              </div>
            )];
          })}
          <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 8 }}>Tanda tersimpan di agenda dan tercatat di riwayatnya, lalu masuk ke daftar kinerja harian di bawah. Jam memakai jam agenda kecuali Anda ubah.</div>
        </div>
      )}
    </div>
  );
}

const PERIODE = [["bulan", "Bulanan"], ["triwulan", "Triwulanan"], ["rentang", "Rentang tanggal"]];
const BARIS_AWAL = 60;   // triwulan bisa ratusan baris; sisanya lewat tombol

// Triwulan yang bisa dipilih: dari agenda paling lama sampai triwulan berjalan.
function daftarTriwulan(events, today) {
  const paling = (events || []).reduce((a, e) => (/^20\d{2}-\d{2}-\d{2}/.test(e?.tanggal || "") && e.tanggal < a ? e.tanggal : a), today);
  const out = [];
  let r = rentangPeriode("triwulan", today);
  while (r.sampai >= paling && out.length < 12) {
    out.push(r);
    const [y, m] = r.dari.split("-").map(Number);
    r = rentangPeriode("triwulan", m === 1 ? (y - 1) + "-10-01" : y + "-" + String(m - 3).padStart(2, "0") + "-01");
  }
  return out;
}

// Halaman digambar ulang sesudah agenda tersimpan; pilihan periode hari ini
// diingat supaya tidak kembali ke bulanan.
const KUNCI_PERIODE = "hibot_ekinerja_periode";
function periodeTersimpan() {
  try { const x = JSON.parse(sessionStorage.getItem(KUNCI_PERIODE) || "{}"); return x && x.hari === hariIni() ? x : {}; } catch { return {}; }
}

export default function KinerjaHarianGenerator({ events, user, role, allUsers, isMobile, upd }) {
  const daftar = React.useMemo(() => pegawaiTerpilih(user, role, allUsers), [user, role, allUsers]);
  const [ingat] = React.useState(periodeTersimpan);
  const [jenis, setJenis] = React.useState(ingat.jenis || "bulan");
  const [bulan, setBulan] = React.useState(ingat.bulan || bulanIni);
  const [tw, setTw] = React.useState(() => ingat.tw || rentangPeriode("triwulan", hariIni()).dari);
  const [rentang, setRentang] = React.useState(() => ingat.rentang || { dari: bulanIni() + "-01", sampai: hariIni() });
  React.useEffect(() => { try { sessionStorage.setItem(KUNCI_PERIODE, JSON.stringify({ hari: hariIni(), jenis, bulan, tw, rentang })); } catch { /* abaikan */ } }, [jenis, bulan, tw, rentang]);
  const [semuaBaris, setSemuaBaris] = React.useState(false);
  const pilihanTw = React.useMemo(() => daftarTriwulan(events, hariIni()), [events]);
  // Pindah dari bulanan: mulai dari triwulan atau rentang bulan yang sedang dilihat.
  const pilihJenis = k => {
    if (jenis === "bulan" && k !== "bulan" && /^\d{4}-\d{2}$/.test(bulan)) {
      const t = rentangPeriode("triwulan", bulan + "-01").dari, r = rentangPeriode("bulan", bulan + "-01");
      if (pilihanTw.some(x => x.dari === t)) setTw(t);
      setRentang(bulan === bulanIni() ? { dari: r.dari, sampai: hariIni() } : r);
    }
    setJenis(k);
  };
  const [siapa, setSiapa] = React.useState(user?.username || "");
  const [ringkas, setRingkas] = React.useState(true);
  const [laporan, setLaporan] = React.useState(false);
  const [tanda, setTanda] = React.useState("");
  // Tautan bukti dukung dari arsip Google Drive kantor (docs/arsip-drive).
  // null = sedang dimuat; {} = belum ada / gagal dimuat.
  const [arsip, setArsip] = React.useState(null);
  const [arsipInfo, setArsipInfo] = React.useState("");
  React.useEffect(() => {
    let batal = false;
    sesiFetch("/api/drive?action=daftar_tautan")
      .then(async r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(x => { if (batal) return; setArsip((x && x.tautan) || {}); setArsipInfo(x && x.diperbarui ? x.diperbarui : ""); })
      .catch(() => { if (!batal) { setArsip({}); setArsipInfo("gagal"); } });
    return () => { batal = true; };
  }, []);

  const pegawai = daftar.find(p => p.username === siapa) || daftar[0];
  const pejabat = PERAN_SUPERVISI.includes(role);
  const { dari, sampai } = jenis === "rentang" ? rentang
    : jenis === "triwulan" ? rentangPeriode("triwulan", tw)
    : /^\d{4}-\d{2}$/.test(bulan) ? rentangPeriode("bulan", bulan + "-01") : { dari: "", sampai: "" };
  const galat = periksaRentang(dari, sampai);
  const { label: periode, kode } = galat ? { label: "", kode: "" } : uraiPeriode(dari, sampai);
  const hasil = React.useMemo(() => {
    if (!pegawai || galat) return null;
    return susunPeriode({ jadwal: events || [], pegawai, dari, sampai, opsi: { ringkas, laporanBulanan: laporan, arsip: arsip || {} } });
  }, [events, pegawai, dari, sampai, galat, ringkas, laporan, arsip]);
  React.useEffect(() => { setSemuaBaris(false); }, [dari, sampai, siapa]);
  const [galatBot, setGalatBot] = React.useState("");
  const banyakBulan = !!hasil && hasil.bulan.length > 1;
  const targetBulan = r => hasil.bulan.filter(b => r.perBulan[b]).map(b => labelBulan(b).slice(0, 3) + " " + r.perBulan[b]).join(" · ");
  const tanpaBukti = hasil ? hasil.baris.filter(x => !x.bukti && sudahTerlaksana(x)).length : 0;

  // Semua yang disalin atau diunduh sebagai realisasi hanya memuat kegiatan yang
  // sudah terlaksana. Yang belum tetap tampil di layar dengan tanda.
  const terlaksana = hasil ? hasil.baris.filter(x => sudahTerlaksana(x)) : [];
  const belumTerlaksana = hasil ? hasil.baris.length - terlaksana.length : 0;
  const tabelHarian = () => [["No", "Nama Aktivitas", "Tanggal", "Waktu", "Capaian Kuantitas", "Satuan", "Rencana Aksi (Aktivitas Bulanan)", "Jenis", "Link Bukti Dukung"],
    ...terlaksana.map(x => [x.no, x.aktivitas, tanggalPanjang(x.tanggal), x.mulai + " - " + x.selesai, x.kuantitas, x.satuan, x.noRA + ". " + x.raNama, x.jenis, x.bukti || ""])];
  const tabelRA = () => { const bln = banyakBulan ? hasil.bulan : []; return [["No", "Rencana Aksi", "Jenis Rencana Aksi", "Target Kuantitas", "Satuan Kuantitas", "Target Waktu", "Satuan Waktu", ...bln.map(b => "Target " + labelBulan(b))],
    ...hasil.rencanaAksi.map(r => [r.no, r.nama, r.jenis, r.target, r.satuan, r.targetWaktu, r.satuanWaktu, ...bln.map(b => r.perBulan[b] || 0)])]; };
  const unduh = (awalan, isi, akhiran = ".csv", tipe = "text/csv;charset=utf-8") => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([isi], { type: tipe }));
    a.download = awalan + kode + "-" + String(pegawai.nama).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) + akhiran;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  // Excel dua lembar untuk Bot e-Kinerja myASN: rencana aksi dan kegiatan harian.
  const unduhExcelBot = async () => {
    setGalatBot("");
    try {
      const isi = await berkasExcelBot({ rencanaAksi: hasil.rencanaAksi, baris: terlaksana });
      unduh("bot-myasn-", isi, ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    } catch { setGalatBot("Berkas belum bisa dibuat. Periksa sambungan internet, lalu coba lagi."); }
  };
  // Satu berkas untuk Bot Progres Harian, berisi periode yang dipilih.
  const unduhCSVBot = () => unduh("bot-progres-harian-", csvBot(terlaksana));
  const unduhCSV = () => {
    const csv = "\ufeff" + tabelHarian().map(r => r.map(c => { const s = String(c ?? ""); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(";")).join("\r\n");
    unduh("kinerja-harian-", csv);
  };

  const kartu = { background: "white", borderRadius: 14, padding: "16px 18px", marginBottom: 14, border: "1.5px solid #E2E8F0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" };
  const label = { display: "block", fontSize: 13, color: "#64748B", fontWeight: 600, marginBottom: 4 };
  const masukan = { width: "100%", padding: "9px 11px", borderRadius: 8, border: "1.5px solid #E2E8F0", fontSize: 14, color: NAVY, boxSizing: "border-box", minHeight: 42, background: "white" };
  const tombol = (utama) => ({ padding: "8px 14px", borderRadius: 8, border: utama ? "none" : "1.5px solid #CBD5E1", background: utama ? NAVY : "white", color: utama ? "white" : NAVY, fontWeight: 700, fontSize: 13, cursor: "pointer", minHeight: 40 });
  const th = { textAlign: "left", fontSize: 12, color: "#64748B", fontWeight: 700, padding: "8px 8px", borderBottom: "2px solid " + NAVY, verticalAlign: "bottom" };
  const td = { fontSize: 13, color: NAVY, padding: "8px 8px", borderBottom: "1px solid #E2E8F0", verticalAlign: "top" };
  const kuant = hasil ? hasil.baris.reduce((s, x) => s + (x.jenis === "Trajectory" ? x.kuantitas : 0), 0) : 0;

  return (
    <div style={{ maxWidth: 980, margin: "0 auto" }}>
      <div style={{ background: "linear-gradient(135deg," + NAVY + ",#1A2F50)", borderRadius: 16, padding: "20px 22px", marginBottom: 16 }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: "white" }}>Kinerja Harian (juknis BKPSDM)</div>
        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", marginTop: 4, lineHeight: 1.5 }}>
          Disusun otomatis dari agenda yang tercatat: rencana aksi, kegiatan harian dengan tanggal dan jam, kuantitas, dan bukti dukung. Periksa dulu sebelum diisikan ke e-Kinerja.
        </div>
      </div>

      <div style={kartu}>
        <div role="group" aria-label="Periode" style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 4, padding: 4, borderRadius: 10, background: "#F1F5F9", marginBottom: 12, maxWidth: 460 }}>
          {PERIODE.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={jenis === k} onClick={() => pilihJenis(k)}
              style={{ minHeight: 40, padding: "4px 6px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, lineHeight: 1.2, background: jenis === k ? NAVY : "transparent", color: jenis === k ? "white" : "#475569" }}>{l}</button>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0,1fr)" : jenis === "rentang" ? "minmax(0,1fr) minmax(0,1fr)" : "minmax(0,1fr) minmax(0,2fr)", gap: 12 }}>
          {jenis === "bulan" && <div>
            <label style={label} htmlFor="ek-bulan">Bulan</label>
            <input id="ek-bulan" type="month" value={bulan} onChange={e => setBulan(e.target.value)} style={masukan} />
          </div>}
          {jenis === "triwulan" && <div>
            <label style={label} htmlFor="ek-tw">Triwulan</label>
            <select id="ek-tw" value={tw} onChange={e => setTw(e.target.value)} style={masukan}>
              {pilihanTw.map(r => <option key={r.dari} value={r.dari}>{uraiPeriode(r.dari, r.sampai).label}</option>)}
            </select>
          </div>}
          {jenis === "rentang" && <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 8 }}>
            <div>
              <label style={label} htmlFor="ek-dari">Dari tanggal</label>
              <input id="ek-dari" type="date" value={rentang.dari} onChange={e => setRentang(r => ({ ...r, dari: e.target.value }))} style={{ ...masukan, minWidth: 0, padding: "9px 8px" }} />
            </div>
            <div>
              <label style={label} htmlFor="ek-sampai">Sampai tanggal</label>
              <input id="ek-sampai" type="date" value={rentang.sampai} onChange={e => setRentang(r => ({ ...r, sampai: e.target.value }))} style={{ ...masukan, minWidth: 0, padding: "9px 8px" }} />
            </div>
          </div>}
          <div>
            <label style={label} htmlFor="ek-pegawai">Pegawai</label>
            <select id="ek-pegawai" value={pegawai?.username || ""} onChange={e => setSiapa(e.target.value)} style={masukan} disabled={daftar.length < 2}>
              {daftar.map(p => <option key={p.username} value={p.username}>{p.nama} · {ROLE_LABEL[p.role] || p.role}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: 13, color: NAVY }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={ringkas} onChange={e => setRingkas(e.target.checked)} /> Gabungkan aktivitas sejenis per hari
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={laporan} onChange={e => setLaporan(e.target.checked)} /> Tambah rencana aksi laporan bulanan
          </label>
        </div>
        {galat && <div role="alert" style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: "#B45309" }}>{jenis === "bulan" ? "Pilih bulannya dulu." : galat}</div>}
      </div>

      {pejabat && upd && pegawai && user && pegawai.username === user.username && !galat && (
        <DaftarSupervisi events={events} user={user} dari={dari} sampai={sampai} periode={periode} upd={upd} isMobile={isMobile}
          kartu={kartu} label={label} masukan={masukan} tombol={tombol} />
      )}

      {hasil && (
        <>
          <div style={{ ...kartu, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 8 }}>
            <div style={{ gridColumn: "1 / -1", fontSize: 14, fontWeight: 800, color: NAVY }}>{periode}</div>
            {[[hasil.baris.length, "progres harian"], [hasil.rencanaAksi.length, "rencana aksi"], [new Set(hasil.baris.map(x => x.tanggal)).size, "hari terisi"], [kuant, "total kuantitas"]].map(([n, l]) => (
              <div key={l}><div style={{ fontSize: 26, fontWeight: 800, color: NAVY }}>{n}</div><div style={{ fontSize: 12, color: "#64748B" }}>{l}</div></div>
            ))}
          </div>

          {hasil.baris.length > 0 && <div style={{ ...kartu, borderColor: GOLD }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>Ekspor ke Bot e-Kinerja myASN</div>
            <div style={{ fontSize: 13, color: "#475569", margin: "4px 0 10px", lineHeight: 1.5 }}>
              Satu berkas Excel untuk {periode}: {hasil.rencanaAksi.length} rencana aksi dan {terlaksana.length} kegiatan yang sudah terlaksana, dengan link buktinya.
              {belumTerlaksana > 0 && " " + belumTerlaksana + " kegiatan yang belum terlaksana tidak dimasukkan."}
            </div>
            <button style={{ ...tombol(true), minHeight: 44, width: isMobile ? "100%" : undefined, opacity: terlaksana.length ? 1 : 0.5 }} onClick={unduhExcelBot} disabled={!terlaksana.length}>Unduh Excel untuk bot</button>
            {galatBot && <div role="alert" style={{ marginTop: 8, fontSize: 13, fontWeight: 700, color: "#B45309" }}>{galatBot}</div>}
            <ol style={{ margin: "12px 0 0", paddingLeft: 20, fontSize: 13, color: "#475569", lineHeight: 1.6, listStyle: "decimal" }}>
              <li>Di komputer, buka e-Kinerja: SKP, Penilaian, lalu Rencana Aksi pada periode yang sama.</li>
              <li>Di panel bot, tekan "Pilih berkas Excel" dan pilih berkas ini.</li>
              <li>Periksa hasil kerja yang dipasangkan bot, lalu tekan "Mulai isi otomatis".</li>
            </ol>
          </div>}

          <div style={kartu}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: NAVY }}>1. Daftar rencana aksi</div>
              <button style={tombol(false)} onClick={() => salin(tsv(tabelRA()), setTanda, "ra")}>{tanda === "ra" ? "Tersalin" : "Salin tabel"}</button>
            </div>
            <div style={{ fontSize: 12, color: "#64748B", marginBottom: 8 }}>Disusun dulu di e-Kinerja (menu SKP, Penilaian, Rencana Aksi), di bawah RHK yang sesuai.{banyakBulan && " Target tiap bulan tertulis di bawah nama rencana aksinya."}</div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={th}>No</th><th style={th}>Rencana aksi</th><th style={th}>Jenis</th><th style={th}>Target</th><th style={th}>Waktu</th></tr></thead>
                <tbody>
                  {hasil.rencanaAksi.length ? hasil.rencanaAksi.map(r => (
                    <tr key={r.kunci}><td style={td}>{r.no}</td><td style={td}>{r.nama}{banyakBulan && r.jenis === "Trajectory" && <div style={{ fontSize: 12, color: "#64748B", marginTop: 3 }}>{targetBulan(r)}</div>}</td><td style={td}>{r.jenis}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{r.target} {r.satuan}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{r.targetWaktu} hari</td></tr>
                  )) : <tr><td style={td} colSpan={5}>Tidak ada kegiatan untuk pegawai ini pada {periode}.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div style={kartu}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: NAVY }}>2. Daftar pelaksanaan kinerja harian</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button style={tombol(true)} onClick={() => salin(tsv(tabelHarian()), setTanda, "harian")} disabled={!terlaksana.length}>{tanda === "harian" ? "Tersalin" : "Salin untuk Excel"}</button>
                <button style={tombol(false)} onClick={unduhCSV} disabled={!terlaksana.length}>Unduh CSV</button>
              </div>
            </div>
            <div style={{ fontSize: 12, color: "#64748B", marginBottom: 8 }}>Satu baris satu progres harian. Realisasi trajectory diisi kuantitasnya setelah kegiatan terlaksana, lalu lampirkan tautan bukti dukung.{belumTerlaksana > 0 && " " + belumTerlaksana + " baris yang belum terlaksana tampil di sini, tetapi tidak ikut disalin atau diunduh."}</div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: isMobile ? 640 : 0 }}>
                <thead><tr><th style={th}>No</th><th style={th}>Tanggal</th><th style={th}>Waktu</th><th style={th}>Nama kegiatan harian</th><th style={th}>Kuantitas</th><th style={th}>RA</th></tr></thead>
                <tbody>
                  {(semuaBaris ? hasil.baris : hasil.baris.slice(0, BARIS_AWAL)).map(x => (
                    <tr key={x.no} style={{ background: !sudahTerlaksana(x) ? "#FFFBEB" : undefined }}>
                      <td style={td}>{x.no}</td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{namaHari(x.tanggal)}, {tanggalPanjang(x.tanggal)}</td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{x.mulai}–{x.selesai}</td>
                      <td style={td}>{x.aktivitas}{!sudahTerlaksana(x) && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: "#92400E" }}>belum terlaksana</span>}</td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{x.jenis === "Trajectory" ? x.kuantitas + " " + x.satuan : "tahap"}</td>
                      <td style={td}>{x.noRA}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!semuaBaris && hasil.baris.length > BARIS_AWAL && (
              <button style={{ ...tombol(false), width: "100%", marginTop: 10 }} onClick={() => setSemuaBaris(true)}>Tampilkan semua {hasil.baris.length} baris</button>
            )}
          </div>

          <div style={kartu}>
            <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginBottom: 8 }}>3. Bukti dukung per rencana aksi</div>
            {hasil.rencanaAksi.map(r => {
              const rows = terlaksana.filter(x => (x.kunciRA || x.ra) === r.kunci);
              const teks = tsv([["Periode Kinerja", periode], ["Nama Rencana Aksi", r.no + ". " + r.nama], [], ["Tanggal", "Waktu", "Uraian", "Realisasi", "Link Bukti Dukung"],
                ...rows.map(x => [tanggalPanjang(x.tanggal), x.mulai + " - " + x.selesai, x.aktivitas, x.jenis === "Trajectory" ? x.kuantitas + " " + x.satuan : (x.kuantitas ? "1 Laporan" : ""), x.bukti || ""])]);
              // Daftar link saja (tanpa ganda), satu per baris, untuk ditempel di kolom bukti e-Kinerja.
              const link = [...new Set(rows.map(x => x.bukti).filter(Boolean))];
              return (
                <div key={r.kunci} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "8px 0", borderBottom: "1px solid #F1F5F9", flexWrap: "wrap" }}>
                  <div style={{ fontSize: 13, color: NAVY }}>{r.no}. {r.nama} <span style={{ color: "#64748B" }}>· {rows.length} baris</span></div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button style={tombol(true)} onClick={() => salin(link.join("\n"), setTanda, "l" + r.kunci)} disabled={!link.length}>{tanda === "l" + r.kunci ? "Tersalin" : "Salin link bukti (" + link.length + ")"}</button>
                    <button style={tombol(false)} onClick={() => salin(teks, setTanda, "b" + r.kunci)} disabled={!rows.length}>{tanda === "b" + r.kunci ? "Tersalin" : "Salin tabel bukti"}</button>
                  </div>
                </div>
              );
            })}
            <div style={{ fontSize: 12, color: "#64748B", marginTop: 8, lineHeight: 1.5 }}>
              Link bukti tiap baris diambil dari folder Arsip Prokopim Hibot di Google Drive kantor (salinan undangan dan naskah sambutan sah), tidak dari penyimpanan aplikasi.{" "}
              {arsip === null ? "Memuat daftar arsip…"
                : arsipInfo === "gagal" ? "Daftar arsip Drive belum dapat dimuat, jadi link bukti dikosongkan."
                : !Object.keys(arsip).length ? "Tautan arsip Drive belum dikirim skrip arsip, jadi link bukti dikosongkan."
                : tanpaBukti ? tanpaBukti + " baris belum punya link Drive: berkasnya belum diarsipkan (arsip berjalan tiap malam untuk kegiatan yang sudah lewat) atau agendanya tidak punya undangan."
                : "Semua baris sudah punya link Drive."}
            </div>
          </div>

          <div style={kartu}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: NAVY }}>4. Bahan untuk bot lama (Bot Progres Harian)</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button style={tombol(true)} onClick={unduhCSVBot} disabled={!terlaksana.length}>Unduh CSV bot</button>
                {!banyakBulan && <button style={tombol(false)} onClick={() => salin(teksBot(terlaksana), setTanda, "bot")} disabled={!terlaksana.length}>{tanda === "bot" ? "Tersalin" : "Salin teks"}</button>}
              </div>
            </div>
            <div style={{ fontSize: 12, color: "#64748B", marginBottom: 6, lineHeight: 1.5 }}>
              CSV berisi {terlaksana.length} kegiatan yang sudah terlaksana pada {periode}, lengkap dengan rencana aksi, jam, realisasi, dan link bukti. Impor berkasnya di Bot Progres Harian (bagian 1, Impor CSV).
              {banyakBulan && " Format teks hanya tersedia untuk satu bulan, karena nomor rencana aksi berbeda tiap bulan."}
            </div>
            {!banyakBulan && <>
            <div style={{ fontSize: 12, color: "#64748B", marginBottom: 8 }}>
              Format teks: <code style={{ background: "#E2E8F0", padding: "1px 5px", borderRadius: 3 }}>tanggal | jam mulai-selesai | nomor rencana aksi | nama kegiatan | kuantitas | link bukti Drive</code>
              {belumTerlaksana > 0 && <span> {belumTerlaksana} baris yang belum terlaksana tidak dimasukkan.</span>}
            </div>
            <textarea readOnly value={teksBot(terlaksana)} rows={Math.min(terlaksana.length + 1, 10)}
              style={{ width: "100%", padding: 12, borderRadius: 8, border: "1.5px solid #E2E8F0", fontSize: 12, fontFamily: "'Courier New', monospace", lineHeight: 1.6, boxSizing: "border-box", color: NAVY }} />
            </>}
          </div>
        </>
      )}
      <div style={{ fontSize: 12, color: "#94A3B8", textAlign: "center", margin: "6px 0 18px" }}>
        Jam aktivitas di aplikasi diambil dari waktu tombol ditekan (Wita). Jam kegiatan lapangan dari jadwal acara{pejabat ? ", atau dari jam tiba yang Anda catat pada supervisi lapangan" : ""}{" "}
        <span style={{ color: GOLD }}>·</span> agenda yang dibatalkan tidak dihitung.
      </div>
    </div>
  );
}
