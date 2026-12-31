import React from "react";
import { createPortal } from "react-dom";
import { useTombolKembali } from "../lib/kembali.js";
import { isTerbatas, bolehLihatAgenda, selaluBoleh, bolehMenandai, bolehMembuka, bolehAturDaftar, daftarBawaan, susunAkses, PENDAMPING, NAMA_SAMARAN } from "../lib/agendaTerbatas.js";

const NAVY = "#0A1628";
const pil = { display: "inline-block", fontSize: 12, fontWeight: 800, color: "#7C2D12", background: "#FFEDD5", border: "1px solid #FDBA74", borderRadius: 6, padding: "0 6px", marginRight: 6, whiteSpace: "nowrap", verticalAlign: "baseline", textDecoration: "none" };
/** Penanda di depan nama acara. Tidak tampil pada agenda biasa. */
export const TandaTerbatas = ({ ev, gaya }) => (isTerbatas(ev) ? <span style={{ ...pil, ...gaya }}>🔒 Terbatas</span> : null);

/** Kartu untuk yang tidak termasuk daftar: hanya waktu dan pimpinannya. */
export function KartuTertutup({ ev, jam, tanggal, tujuan }) {
  return <div style={{ background: "#F8FAFC", border: "1.5px dashed #CBD5E1", borderRadius: 14, padding: "12px 14px", marginBottom: 10 }}>
    <div style={{ fontSize: 14, fontWeight: 800, color: "#334155" }}>🔒 {ev.namaAcara}</div>
    <div style={{ fontSize: 13, color: "#52607A", marginTop: 3, lineHeight: 1.45 }}>{[tanggal, jam, tujuan].filter(Boolean).join(" · ")}</div>
  </div>;
}

function Baris({ u, on, kunci, ket, onUbah }) {
  return <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "4px 10px", borderRadius: 10, cursor: kunci ? "default" : "pointer", background: on ? "#EFF6FF" : "white", border: "1px solid " + (on ? "#BFDBFE" : "#E2E8F0"), marginBottom: 6 }}>
    <input type="checkbox" checked={on} disabled={kunci} onChange={(e) => onUbah(e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0, accentColor: "#1D4ED8" }}/>
    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: "#0F172A" }}>{u.nama || u.username}</span>
      <span style={{ display: "block", fontSize: 12.5, color: "#52607A" }}>{ket || u.jabatan || ""}</span>
    </span>
  </label>;
}

/** Daftar centang: siapa yang boleh melihat `ev`. `daftar` = username terpilih. */
export function PilihAkses({ ev, users, daftar, onUbah, kunci = false }) {
  const [cari, setCari] = React.useState("");
  const [buka, setBuka] = React.useState(false);
  const aktif = (users || []).filter((u) => !u.disabled);
  const tetap = aktif.filter((u) => u.role !== "superadmin" && selaluBoleh(u, ev));
  const nama = new Set(tetap.map((u) => u.username));
  const dampingan = (ev.untukPimpinan || []).flatMap((p) => PENDAMPING[p] || []);
  const calon = aktif.filter((u) => !nama.has(u.username) && !["superadmin", "mitra_kerja", "walikota", "wakilwalikota"].includes(u.role));
  const utama = calon.filter((u) => dampingan.includes(u.role) || daftar.includes(u.username));
  const lain = calon.filter((u) => !utama.includes(u));
  const q = cari.trim().toLowerCase();
  const hasil = q ? lain.filter((u) => ((u.nama || "") + " " + (u.jabatan || "") + " " + u.username).toLowerCase().includes(q)) : lain;
  const ubah = (un) => (on) => onUbah(on ? [...daftar, un] : daftar.filter((x) => x !== un));
  return <div>
    <div style={{ fontSize: 13, color: "#334155", lineHeight: 1.5, marginBottom: 10 }}>
      <b>Selalu dapat melihat:</b> {tetap.map((u) => u.nama || u.username).join(", ") || "Kabag dan Kasubbag Protokol"}. Petugas yang ditunjuk pada agenda ini otomatis ikut.
    </div>
    <div style={{ fontSize: 13, fontWeight: 800, color: NAVY, marginBottom: 6 }}>Boleh melihat</div>
    {utama.map((u) => <Baris key={u.username} u={u} on={daftar.includes(u.username)} kunci={kunci} onUbah={ubah(u.username)}/>)}
    {!utama.length && <div style={{ fontSize: 13, color: "#52607A", marginBottom: 8 }}>Belum ada yang dipilih.</div>}
    {!kunci && lain.length > 0 && <>
      <button type="button" aria-expanded={buka} onClick={() => setBuka((b) => !b)} style={{ minHeight: 44, width: "100%", borderRadius: 10, border: "1.5px dashed #94A3B8", background: "white", color: "#1D4ED8", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>{buka ? "Tutup daftar pegawai" : "+ Tambah pegawai lain"}</button>
      {buka && <div style={{ marginTop: 8 }}>
        <input value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari pegawai" placeholder="Cari nama atau jabatan" style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1.5px solid #CBD5E1", fontSize: 16, marginBottom: 8 }}/>
        <div style={{ maxHeight: 260, overflowY: "auto" }}>
          {hasil.map((u) => <Baris key={u.username} u={u} on={false} onUbah={ubah(u.username)}/>)}
          {!hasil.length && <div style={{ fontSize: 13, color: "#52607A" }}>Tidak ditemukan.</div>}
        </div>
      </div>}
    </>}
  </div>;
}

/** Bagian formulir input: hanya tampil pada agenda terbatas (dibuka dari menu Agenda Terbatas). */
export function BlokTerbatas({ form, setForm, users, user, tersimpan }) {
  if (!form.terbatas) return null;
  const ev = { ...form, submittedBy: tersimpan?.submittedBy || user?.username, personil: tersimpan?.personil || form.personil };
  const daftar = form.bolehLihat || daftarBawaan(users, form.untukPimpinan);
  return <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, border: "1.5px solid #FDBA74", background: "#FFF7ED" }}>
    <div style={{ fontSize: 14, fontWeight: 800, color: "#7C2D12", marginBottom: 8 }}>🔒 Siapa yang boleh melihat</div>
    <PilihAkses ev={ev} users={users} daftar={daftar} kunci={isTerbatas(tersimpan) && !bolehAturDaftar(user, tersimpan)} onUbah={(d) => setForm((p) => ({ ...p, bolehLihat: d }))}/>
    <div style={{ fontSize: 12.5, color: "#52607A", lineHeight: 1.45, marginTop: 8 }}>Surat berklasifikasi rahasia sebaiknya tidak diunggah.</div>
  </div>;
}

/** Siapa yang boleh melihat, dan tombol untuk mengaturnya. Pada agenda biasa: tombol menandai (hanya di menu Agenda Terbatas). */
export function AturTerbatas({ ev, users, user, onSimpan }) {
  const [buka, setBuka] = React.useState(false);
  const [daftar, setDaftar] = React.useState([]);
  useTombolKembali(() => setBuka(false), buka);
  const terbatas = isTerbatas(ev);
  const boleh = terbatas ? bolehAturDaftar(user, ev) : bolehMenandai(user, ev);
  if (!terbatas && !boleh) return null;
  const pembaca = (users || []).filter((u) => !u.disabled && u.role !== "superadmin" && bolehLihatAgenda(u, ev));
  const mulai = () => { setDaftar(terbatas ? ev.bolehLihat || [] : daftarBawaan(users, ev.untukPimpinan)); setBuka(true); };
  const simpan = (isi) => { onSimpan(isi); setBuka(false); };
  const tombol = { minHeight: 44, borderRadius: 10, fontSize: 13.5, fontWeight: 700, cursor: "pointer", padding: "0 14px" };
  return <div style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
    {terbatas
      ? <div style={{ background: "#FFF7ED", border: "1px solid #FDBA74", borderRadius: 10, padding: "9px 12px" }}>
          <div style={{ fontSize: 13, color: "#7C2D12", lineHeight: 1.5, overflowWrap: "anywhere" }}><b>🔒 Agenda terbatas.</b> Dapat dilihat {pembaca.length} orang: {pembaca.map((u) => u.nama || u.username).join(", ")}.</div>
          {boleh && <button type="button" onClick={mulai} style={{ ...tombol, marginTop: 8, border: "1.5px solid #FDBA74", background: "white", color: "#9A3412" }}>Atur yang boleh melihat</button>}
        </div>
      : <button type="button" onClick={mulai} style={{ ...tombol, border: "1.5px solid #E2E8F0", background: "white", color: "#334155" }}>🔒 Jadikan terbatas</button>}
    {/* Di luar kartu: kartu beranimasi akan mengurung lembar yang "fixed". */}
    {buka && createPortal(<div role="dialog" aria-modal="true" aria-label="Siapa yang boleh melihat" onClick={() => setBuka(false)} style={{ position: "fixed", inset: 0, background: "rgba(10,22,40,.55)", zIndex: 4000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "white", width: "100%", maxWidth: 520, maxHeight: "88vh", overflowY: "auto", borderRadius: "18px 18px 0 0", padding: "18px 16px calc(18px + env(safe-area-inset-bottom))", boxSizing: "border-box" }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: NAVY, marginBottom: 2 }}>🔒 Siapa yang boleh melihat</div>
        <div style={{ fontSize: 13, color: "#52607A", marginBottom: 12, overflowWrap: "anywhere" }}>{ev.namaAcara}</div>
        <PilihAkses ev={ev} users={users} daftar={daftar} onUbah={setDaftar}/>
        {!terbatas && <div style={{ fontSize: 12.5, color: "#52607A", lineHeight: 1.45, marginTop: 8 }}>Yang sudah telanjur melihat agenda ini atau menerima kabarnya tidak dapat ditarik.</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button type="button" onClick={() => setBuka(false)} style={{ ...tombol, flex: 1, border: "1.5px solid #CBD5E1", background: "white", color: "#334155" }}>Batal</button>
          <button type="button" onClick={() => simpan(susunAkses(user, ev, daftar))} style={{ ...tombol, flex: 2, border: "none", background: NAVY, color: "white" }}>Simpan</button>
        </div>
        {terbatas && bolehMembuka(user) && <button type="button" onClick={() => simpan({ terbatas: false })} style={{ ...tombol, width: "100%", marginTop: 8, border: "none", background: "transparent", color: "#B91C1C" }}>Buka kembali untuk semua pegawai</button>}
      </div>
    </div>, document.body)}
  </div>;
}

/** Menu Lainnya → Agenda Terbatas. Fitur ini jarang dipakai, jadi seluruh pengaturannya ada di sini, di luar formulir dan rincian agenda biasa. */
export function LayarTerbatas({ events, users, user, hariIni, ket, onSimpan, onInput }) {
  const [cari, setCari] = React.useState("");
  const [pilih, setPilih] = React.useState(false);
  const urut = (a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || ""));
  const semua = (events || []).filter((e) => isTerbatas(e) && e.tanggal);
  const mendatang = semua.filter((e) => e.tanggal >= hariIni).sort(urut), lampau = semua.filter((e) => e.tanggal < hariIni).sort(urut).reverse().slice(0, 20);
  const q = cari.trim().toLowerCase();
  const calon = (events || []).filter((e) => !isTerbatas(e) && !e.alurHapus && (e.tanggal || "") >= hariIni && e.alur !== "dibatalkan" && bolehMenandai(user, e)
    && (!q || ((e.namaAcara || "") + " " + (e.lokasi || "") + " " + (e.penyelenggara || "")).toLowerCase().includes(q))).sort(urut);
  const kartu = (ev) => <div key={ev.id} style={{ background: "white", border: "1px solid #E2E8F0", borderRadius: 14, padding: "12px 14px", marginBottom: 10 }}>
    <div style={{ fontSize: 14.5, fontWeight: 800, color: NAVY, lineHeight: 1.35, overflowWrap: "anywhere" }}>{ev.namaAcara || "(tanpa nama acara)"}</div>
    <div style={{ fontSize: 13, color: "#52607A", marginTop: 3, lineHeight: 1.45 }}>{ket(ev)}</div>
    <AturTerbatas ev={ev} users={users} user={user} onSimpan={(isi) => { onSimpan(ev, isi); setPilih(false); setCari(""); }}/>
  </div>;
  const judul = { fontSize: 14, fontWeight: 800, color: NAVY, margin: "18px 0 8px" };
  const tombol = { minHeight: 46, borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: "pointer", padding: "0 14px", flex: "1 1 200px" };
  return <div style={{ maxWidth: 720 }}>
    <div style={{ fontSize: 13.5, color: "#334155", lineHeight: 1.55, background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 14px", marginBottom: 12 }}>
      Isi agenda terbatas hanya terlihat oleh orang yang dipilih. Pegawai lain hanya melihat "{NAMA_SAMARAN}" dan jamnya. Agenda ini tidak masuk kalender bersama, agenda publik, grup WA, dan rekap.
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {onInput && <button type="button" onClick={onInput} style={{ ...tombol, border: "none", background: NAVY, color: "white" }}>+ Input agenda terbatas</button>}
      <button type="button" aria-expanded={pilih} onClick={() => setPilih((p) => !p)} style={{ ...tombol, border: "1.5px solid #CBD5E1", background: "white", color: "#334155" }}>{pilih ? "Tutup pilihan" : "Tandai agenda yang sudah ada"}</button>
    </div>
    {pilih && <div style={{ marginTop: 12 }}>
      <input value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari agenda" placeholder="Cari nama acara atau lokasi" style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1.5px solid #CBD5E1", fontSize: 16, marginBottom: 10 }}/>
      {calon.slice(0, 10).map(kartu)}
      {!calon.length && <div style={{ fontSize: 13, color: "#52607A" }}>Tidak ada agenda mendatang yang cocok.</div>}
      {calon.length > 10 && <div style={{ fontSize: 13, color: "#52607A" }}>{calon.length - 10} agenda lain tidak ditampilkan. Persempit dengan pencarian.</div>}
    </div>}
    <div style={judul}>Agenda terbatas mendatang</div>
    {mendatang.length ? mendatang.map(kartu) : <div style={{ fontSize: 13.5, color: "#52607A" }}>Belum ada.</div>}
    {lampau.length > 0 && <><div style={judul}>Sudah lewat</div>{lampau.map(kartu)}</>}
  </div>;
}
