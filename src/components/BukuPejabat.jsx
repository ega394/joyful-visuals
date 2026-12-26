/**
 * BukuPejabat — nomor WA pejabat yang dapat ditunjuk mewakili pimpinan,
 * dan saklar WA otomatis disposisi kehadiran (api/_disposisi.js).
 *
 * Untuk Kabag, Kasubbag Protokol (+PLH), dan superadmin; tampil di Monitor
 * WA. Sebutan jabatan di sini menjadi pilihan "Diwakilkan kepada" di
 * aplikasi, sehingga nama yang dipilih pimpinan/ajudan selalu cocok dengan
 * nomornya. Nomor tidak pernah dikirim ke peran lain.
 *
 * Di Monitor WA hanya tampil kartu ringkas; daftarnya dibuka di layar sendiri
 * (jenjang jabatan terlipat, satu baris per pejabat, ketuk untuk mengubah).
 * Di konsol superadmin tampil sebagai tab tersendiri.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTombolKembali } from "../lib/kembali.js";
import { pejabatPerwakilan } from "../lib/sebutan.js";
import { segarkanStatus } from "../lib/statusDisposisi.js";
import { gabungKontak, isiBaris, urutJenjang, jenjangJabatan, kelompokBuku, JENJANG, BATAS_DAFTAR_PENDEK } from "../lib/jenjangPejabat.js";
import { bisaPilihKontak, pilihKontak, bacaVCard, rapikanNomor, iPhone } from "../lib/kontakHP.js";

const NAVY = "#0A1628";
const baru = (sebutan = "") => ({ sebutan, nama: "", nomor: "", aktif: true, _k: Math.random().toString(36).slice(2) });

/** `halaman`: tampil langsung sebagai isi halaman (konsol superadmin), bukan kartu yang membuka layar. */
export default function BukuPejabat({ ambil, showT, kotak, halaman = false }) {
  const [terbuka, setTerbuka] = useState(false);
  const [bagian, setBagian] = useState("daftar");
  const [sunting, setSunting] = useState(null);      // _k baris yang sedang diubah
  const [pilihTambah, setPilihTambah] = useState(false);
  const [cari, setCari] = useState("");
  const [buka, setBuka] = useState({});              // kelompok jenjang yang dibuka
  const [daftar, setDaftar] = useState(null);
  const [otomatis, setOtomatis] = useState(false);
  const [jeda, setJeda] = useState(5);
  const [nomorKhusus, setNomorKhusus] = useState(false);
  const [tersimpan, setTersimpan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");

  const terima = useCallback((d) => {
    const isi = urutJenjang(d.daftar || [], (p) => p.sebutan).map((p) => ({ ...p, _k: Math.random().toString(36).slice(2) }));
    const tampil = isi.length ? isi : pejabatPerwakilan().map((s) => baru(s));
    const j = Number.isFinite(d.jeda_menit) ? d.jeda_menit : 5;
    setDaftar(tampil); setOtomatis(!!d.otomatis); setJeda(j); setNomorKhusus(!!d.nomorKhusus);
    setTersimpan(isi.length ? JSON.stringify([tampil.map(({ _k, ...p }) => p), !!d.otomatis, j]) : "");
  }, []);

  useEffect(() => {
    ambil("/api/whatsapp?op=buku_pejabat").then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      terima(d);
    }).catch((e) => { setGalat(e.message); setDaftar([]); });
  }, [ambil, terima]);

  // ── Ambil dari kontak HP ──────────────────────────────────────────────
  // Android: daftar kontak HP langsung. Lainnya (iPhone, komputer): berkas
  // .vcf. `sasaran` = baris yang diisi, atau "baru" = tambah baris baru.
  const berkas = useRef(null);
  const sasaran = useRef("baru");
  const pesan = (t, j) => { if (showT) showT(t, j); };
  const terapkan = (kontak, ke) => {
    if (!kontak.length) { pesan("Kontak tidak berisi nomor", "warn"); return; }
    if (ke === "baru") {
      const h = gabungKontak(daftar || [], kontak, baru);
      const tanpa = kontak.filter((k) => !k.jabatan).length;
      setDaftar(h.daftar);
      setBedaNomor(h.beda);
      pesan(h.tambah || h.lengkap ? "📇 " + [h.tambah && h.tambah + " ditambahkan", h.lengkap && h.lengkap + " dilengkapi"].filter(Boolean).join(", ") +
        (tanpa ? ". Isi jabatan yang kosong" : "") + ". Periksa, lalu tekan Simpan" : "Kontak itu sudah ada di daftar", h.tambah || h.lengkap ? "info" : "warn");
      return;
    }
    const k = kontak[0];
    setDaftar((p) => p.map((x, j) => (j === ke ? isiBaris(x, k) : x)));
    pesan("📇 " + (k.nama || "Kontak") + " · " + (k.nomor || "tanpa nomor") + (k.lain.length ? " (nomor lain: " + k.lain.join(", ") + ")" : ""), "info");
  };
  // iPhone: Safari belum membuka daftar kontak lewat tombol, tetapi Isi
  // Otomatis Kontak di atas keyboard dapat mengisi kolom nama & nomor
  // (keduanya bertanda autocomplete) dari kontak yang dipilih.
  const [bantuIOS, setBantuIOS] = useState(false);
  const [bedaNomor, setBedaNomor] = useState([]);
  const fokusNama = (k) => setTimeout(() => { const el = document.getElementById("bp-nama-" + k); if (el) el.focus(); }, 60);
  const dariKontak = async (ke) => {
    sasaran.current = ke;
    if (!bisaPilihKontak() && iPhone()) {
      setBantuIOS(true);
      if (ke === "baru") { const b = baru(); setDaftar((x) => [...x, b]); setSunting(b._k); fokusNama(b._k); }
      else fokusNama(daftar[ke]._k);
      pesan("Di atas keyboard, ketuk ikon kontak 👤 (Isi Otomatis Kontak) lalu pilih pejabatnya", "info");
      return;
    }
    if (!bisaPilihKontak()) { berkas.current && berkas.current.click(); return; }
    try { terapkan(await pilihKontak({ banyak: ke === "baru" }), ke); }
    catch (e) { if (e && e.name !== "AbortError" && e.name !== "InvalidStateError") pesan("Kontak HP tidak dapat dibuka: " + (e.message || e), "error"); }
  };
  const bacaBerkas = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 2_000_000) { pesan("Berkas kontak terlalu besar", "error"); return; }
    const kontak = bacaVCard(await f.text());
    terapkan(sasaran.current === "baru" ? kontak : kontak.slice(0, 1), sasaran.current);
  };

  const ubah = (i, medan, nilai) => setDaftar((p) => p.map((x, j) => (j === i ? { ...x, [medan]: nilai } : x)));
  // Tukar dengan tetangga terdekat di jenjang yang sama; urutan antarjenjang tetap.
  const geser = (i, arah) => setDaftar((p) => {
    const jenjang = jenjangJabatan(p[i].sebutan);
    let j = i + arah;
    while (j >= 0 && j < p.length && !(p[j].sebutan.trim() && jenjangJabatan(p[j].sebutan) === jenjang)) j += arah;
    if (j < 0 || j >= p.length) return p;
    const n = [...p]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });
  const bersih = (daftar || []).map(({ _k, ...p }) => p);
  const berubah = daftar && JSON.stringify([bersih, otomatis, jeda]) !== tersimpan;
  const tanpaNomor = bersih.filter((p) => p.sebutan.trim() && p.aktif && !p.nomor.trim()).length;
  const tanpaJabatan = bersih.filter((p) => !p.sebutan.trim() && (p.nama.trim() || p.nomor.trim())).length;

  const simpan = async () => {
    setSibuk(true); setGalat("");
    try {
      const r = await ambil("/api/whatsapp?op=buku_pejabat_simpan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daftar: urutJenjang(bersih.filter((p) => p.sebutan.trim()), (p) => p.sebutan), otomatis, jeda_menit: jeda }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      terima(d); setBedaNomor([]); segarkanStatus();
      if (showT) showT("✅ Buku Pejabat tersimpan" + (d.otomatis ? " · WA otomatis aktif" : "") + (d.susul ? " · " + d.susul + " agenda disusulkan" : ""));
    } catch (e) { setGalat(e.message); }
    finally { setSibuk(false); }
  };

  // Sesudah menyunting: buang baris yang benar-benar kosong, lalu susun ulang.
  const rapikan = (d) => urutJenjang(d.filter((p) => p.sebutan.trim() || p.nama.trim() || p.nomor.trim()), (p) => p.sebutan);
  const selesai = () => { setSunting(null); setBantuIOS(false); setDaftar((d) => rapikan(d)); };
  const tambahManual = () => { const b = baru(); setDaftar((d) => [...d, b]); setSunting(b._k); setPilihTambah(false); };

  const jumlah = bersih.filter((p) => p.sebutan.trim()).length;
  const ringkasan = daftar === null ? "Memuat…" : jumlah + " pejabat · " + (tanpaNomor ? tanpaNomor + " belum bernomor" : "semua bernomor");
  const iSunting = sunting && daftar ? daftar.findIndex((p) => p._k === sunting) : -1;

  const isi = iSunting >= 0
    ? <SuntingPejabat key={sunting} p={daftar[iSunting]} i={iSunting} daftar={daftar} ubah={ubah} geser={geser} dariKontak={dariKontak}
        bantuIOS={bantuIOS} onBerkas={() => { sasaran.current = iSunting; berkas.current && berkas.current.click(); }}
        onHapus={() => { setDaftar((d) => d.filter((x) => x._k !== sunting)); setSunting(null); }} onSelesai={selesai} />
    : (
      <div style={{ display: "grid", gap: 12 }}>
        <div role="tablist" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, padding: 4, borderRadius: 12, background: "#E8EDF4" }}>
          {[["daftar", "Daftar pejabat"], ["wa", "Pengiriman WA"]].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={bagian === k} onClick={() => setBagian(k)}
              style={{ minHeight: 40, borderRadius: 9, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700, background: bagian === k ? "white" : "transparent", color: bagian === k ? NAVY : "#475569" }}>{l}</button>
          ))}
        </div>
        {bagian === "wa"
          ? <PengirimanWA otomatis={otomatis} setOtomatis={setOtomatis} jeda={jeda} setJeda={setJeda} nomorKhusus={nomorKhusus} />
          : daftar === null ? <div style={{ fontSize: 14, color: "#475569" }}>Memuat…</div> : <>
            {tanpaJabatan > 0 && <Kabar>{tanpaJabatan} pejabat belum diisi jabatannya, jadi belum ikut tersimpan. Ketuk namanya untuk melengkapi.</Kabar>}
            {bedaNomor.length > 0 && <Kabar>Nomor di berkas berbeda dengan yang tersimpan untuk <b>{bedaNomor.join("; ")}</b>. Nomor lama dipertahankan. Ubah sendiri bila nomor di berkas yang benar.</Kabar>}
            <DaftarBuku daftar={daftar} cari={cari} setCari={setCari} buka={buka} setBuka={setBuka} onPilih={setSunting} />
            {pilihTambah
              ? <div style={{ display: "grid", gap: 8, padding: 12, borderRadius: 14, border: "1.5px solid #BFDBFE", background: "#F5F9FF" }}>
                  <button type="button" style={PILIHAN} onClick={() => { setPilihTambah(false); sasaran.current = "baru"; berkas.current && berkas.current.click(); }}>📄 Impor berkas kontak (.vcf)<small style={KET}>Banyak sekaligus. Jabatan, nama, dan nomor terisi.</small></button>
                  <button type="button" style={PILIHAN} onClick={() => { setPilihTambah(false); dariKontak("baru"); }}>📇 Dari kontak HP<small style={KET}>Hanya nama dan nomor. Jabatan diisi sendiri.</small></button>
                  <button type="button" style={PILIHAN} onClick={tambahManual}>✏️ Ketik sendiri</button>
                  <button type="button" onClick={() => setPilihTambah(false)} style={{ minHeight: 40, border: "none", background: "none", color: "#475569", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>Batal</button>
                </div>
              : <button type="button" onClick={() => setPilihTambah(true)} style={{ minHeight: 48, borderRadius: 12, border: "1.5px dashed #93C5FD", background: "white", color: "#1D4ED8", fontSize: 14.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>+ Tambah pejabat</button>}
          </>}
      </div>
    );
  const layar = <>
    {isi}
    <input ref={berkas} type="file" accept=".vcf,text/vcard,text/x-vcard" onChange={bacaBerkas} style={{ display: "none" }} />
    {galat && <div role="alert" style={{ fontSize: 13.5, color: "#B91C1C", marginTop: 12 }}>{galat}</div>}
    {iSunting < 0 && daftar && berubah && (
      <div style={{ position: "sticky", bottom: 0, marginTop: 14, padding: "10px 0", paddingBottom: "max(10px, env(safe-area-inset-bottom))", background: LATAR }}>
        <button type="button" onClick={simpan} disabled={sibuk} style={{ width: "100%", minHeight: 50, borderRadius: 13, border: "none", background: "#15803D", color: "white", fontWeight: 800, fontSize: 15.5, fontFamily: "inherit", cursor: sibuk ? "wait" : "pointer" }}>
          {sibuk ? "Menyimpan…" : "💾 Simpan Buku Pejabat"}
        </button>
      </div>
    )}
  </>;

  if (halaman) return <div style={{ maxWidth: 640 }}><div style={{ fontSize: 14, color: "#475569", marginBottom: 12 }}>{ringkasan}</div>{layar}</div>;
  return <>
    <button type="button" onClick={() => setTerbuka(true)} style={{ ...kotak, width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}>
      <span aria-hidden="true" style={{ fontSize: 24 }}>📒</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 15, fontWeight: 800, color: NAVY }}>Buku Pejabat</span>
        <span style={{ display: "block", fontSize: 13, color: tanpaNomor ? "#B45309" : "#475569", marginTop: 2 }}>{galat && !daftar?.length ? "Gagal dimuat" : ringkasan}</span>
        {daftar && <span style={{ display: "block", fontSize: 13, color: berubah && tersimpan ? "#B45309" : "#475569", marginTop: 1 }}>
          {berubah && tersimpan ? "Ada perubahan yang belum disimpan" : otomatis ? "WA otomatis aktif" : "WA otomatis mati"}
        </span>}
      </span>
      <span aria-hidden="true" style={{ fontSize: 20, color: "#475569" }}>›</span>
    </button>
    {terbuka && <LayarBuku judul={iSunting >= 0 ? "Ubah pejabat" : "Buku Pejabat"} ringkasan={iSunting >= 0 ? "" : ringkasan}
      onKembali={() => (iSunting >= 0 ? selesai() : setTerbuka(false))} onTutup={() => setTerbuka(false)}>{layar}</LayarBuku>}
  </>;
}

const LATAR = "#F4F7FB";
const PILIHAN = { minHeight: 48, padding: "10px 14px", borderRadius: 11, border: "1px solid #CBD5E1", background: "white", color: NAVY, fontSize: 14.5, fontWeight: 700, fontFamily: "inherit", textAlign: "left", cursor: "pointer" };
const KET = { display: "block", fontSize: 12.5, fontWeight: 500, color: "#475569", marginTop: 2 };
const Kabar = ({ children }) => <div style={{ fontSize: 13, color: "#92400E", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 11, padding: "9px 12px", lineHeight: 1.5 }}>{children}</div>;

/** Layar penuh Buku Pejabat di atas Monitor WA; tombol Kembali perangkat menutupnya. */
function LayarBuku({ judul, ringkasan, onKembali, onTutup, children }) {
  useTombolKembali(onTutup);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={judul} style={{ position: "fixed", inset: 0, zIndex: 9000, background: LATAR, overflowY: "auto", fontFamily: "var(--font-sans)" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 2, background: NAVY, color: "white", paddingTop: "env(safe-area-inset-top)" }}>
        <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", minHeight: 44 }}>
          <button type="button" onClick={onKembali} aria-label="Kembali" style={{ width: 44, height: 44, border: "none", background: "none", color: "white", fontSize: 26, cursor: "pointer", flexShrink: 0 }}>‹</button>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 17, fontWeight: 800 }}>{judul}</span>
            {ringkasan && <span style={{ display: "block", fontSize: 12.5, color: "#CBD5E1" }}>{ringkasan}</span>}
          </span>
        </div>
      </div>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "14px 14px 0", paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}>{children}</div>
    </div>, document.body);
}

/** Daftar ringkas: satu baris per pejabat, kelompok jenjang terlipat bila daftarnya panjang. */
function DaftarBuku({ daftar, cari, setCari, buka, setBuka, onPilih }) {
  const pendek = daftar.length <= BATAS_DAFTAR_PENDEK;
  const kelompok = kelompokBuku(daftar, pendek ? "" : cari);
  return <>
    {!pendek && <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari jabatan atau nama…" aria-label="Cari pejabat"
      style={{ width: "100%", boxSizing: "border-box", minHeight: 46, padding: "10px 14px", borderRadius: 12, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", background: "white", color: NAVY }} />}
    <div style={{ borderRadius: 14, border: "1px solid #DCE4EE", background: "white", overflow: "hidden" }}>
      {kelompok.map((k, n) => {
        const tetap = pendek || !!cari.trim() || k.jenjang < 0;
        const terbuka = tetap || !!buka[k.jenjang];
        const kurang = k.isi.filter(({ p }) => p.aktif && p.sebutan.trim() && !p.nomor.trim()).length;
        const judul = <>
          <span style={{ flex: 1, minWidth: 0 }}>{k.judul}</span>
          {kurang > 0 && <span style={{ fontSize: 12.5, fontWeight: 600, color: "#B45309" }}>{kurang} belum bernomor</span>}
          <span style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>{k.isi.length}</span>
        </>;
        const gaya = { display: "flex", alignItems: "center", gap: 8, width: "100%", boxSizing: "border-box", padding: "0 14px", border: "none", borderTop: n ? "1px solid #E2E8F0" : "none", fontFamily: "inherit", textAlign: "left", color: NAVY, fontWeight: 700 };
        return (
          <section key={k.jenjang} aria-label={k.judul}>
            {tetap ? <div style={{ ...gaya, minHeight: 34, fontSize: 13, background: "#F1F5F9", color: "#475569" }}>{judul}</div>
              : <button type="button" aria-expanded={terbuka} onClick={() => setBuka((b) => ({ ...b, [k.jenjang]: !terbuka }))} style={{ ...gaya, minHeight: 50, fontSize: 14.5, background: terbuka ? "#F1F5F9" : "white", cursor: "pointer" }}>
                  {judul}<span aria-hidden="true" style={{ fontSize: 11, color: "#475569" }}>{terbuka ? "▲" : "▼"}</span>
                </button>}
            {terbuka && k.isi.map(({ p }) => (
              <button key={p._k} type="button" onClick={() => onPilih(p._k)}
                style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", boxSizing: "border-box", minHeight: 56, padding: "9px 14px", border: "none", borderTop: "1px solid #EEF2F7", background: "white", fontFamily: "inherit", textAlign: "left", cursor: "pointer", opacity: p.aktif ? 1 : 0.6 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: NAVY, lineHeight: 1.35 }}>{p.sebutan.trim() || p.nama || "Tanpa nama"}</span>
                  <span style={{ display: "block", fontSize: 13, color: p.nomor.trim() ? "#475569" : "#B45309", marginTop: 2 }}>
                    {[p.sebutan.trim() && p.nama, p.nomor.trim() || "belum ada nomor", !p.aktif && "tidak aktif"].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span aria-hidden="true" style={{ color: "#94A3B8", fontSize: 18 }}>›</span>
              </button>
            ))}
          </section>
        );
      })}
      {!kelompok.length && <div style={{ padding: 14, fontSize: 14, color: "#475569" }}>{cari.trim() ? "Tidak ditemukan." : "Belum ada pejabat."}</div>}
    </div>
  </>;
}

/** Formulir satu pejabat. */
function SuntingPejabat({ p, i, daftar, ubah, geser, dariKontak, bantuIOS, onBerkas, onHapus, onSelesai }) {
  useTombolKembali(onSelesai);
  const masukan = { width: "100%", boxSizing: "border-box", minHeight: 48, padding: "10px 12px", borderRadius: 11, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", background: "white", color: NAVY };
  const label = { display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#334155" };
  const tombol = { minHeight: 44, padding: "0 14px", borderRadius: 11, border: "1px solid #CBD5E1", background: "white", color: NAVY, fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  const jenjang = p.sebutan.trim() ? jenjangJabatan(p.sebutan) : -1;
  const sekelompok = daftar.map((x, n) => ({ x, n })).filter(({ x }) => x.sebutan.trim() && jenjangJabatan(x.sebutan) === jenjang).map(({ n }) => n);
  const ke = sekelompok.indexOf(i);
  return (
    <form autoComplete="on" onSubmit={(e) => { e.preventDefault(); onSelesai(); }} style={{ display: "grid", gap: 14 }}>
      <label style={label}>Jabatan
        <textarea rows={2} value={p.sebutan} name="jabatan-pejabat" autoComplete="off" onChange={(e) => ubah(i, "sebutan", e.target.value.replace(/\n/g, " ").slice(0, 120))} placeholder="mis. Kepala Dinas Kesehatan" style={{ ...masukan, resize: "none", lineHeight: 1.4 }} />
      </label>
      <label style={label}>Nama dan gelar
        <input id={"bp-nama-" + p._k} value={p.nama} name="name" autoComplete="name" onChange={(e) => ubah(i, "nama", e.target.value)} placeholder="Boleh dikosongkan" style={masukan} />
      </label>
      <label style={label}>Nomor WA
        <input value={p.nomor} name="tel" type="tel" inputMode="tel" autoComplete="tel" onChange={(e) => ubah(i, "nomor", /[\s()+-]/.test(e.target.value) ? rapikanNomor(e.target.value) : e.target.value)} onBlur={(e) => ubah(i, "nomor", rapikanNomor(e.target.value))} placeholder="08…" style={masukan} />
      </label>
      <button type="button" onClick={() => dariKontak(i)} style={{ ...tombol, color: "#1D4ED8", borderColor: "#93C5FD" }}>📇 Ambil dari kontak</button>
      {bantuIOS && <div style={{ fontSize: 13, color: "#1E3A8A", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 11, padding: "9px 12px", lineHeight: 1.55 }}>
        Ketuk kolom <b>Nama</b>, lalu ketuk ikon kontak 👤 di atas keyboard dan pilih pejabatnya. Bila ikonnya tidak muncul, nyalakan <b>Pengaturan → Safari → IsiOtomatis → Gunakan Info Kontak</b>.
        {" "}<button type="button" onClick={onBerkas} style={{ border: "none", background: "none", color: "#1D4ED8", textDecoration: "underline", padding: 0, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>Atau pakai berkas .vcf</button>
      </div>}
      <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 14.5, color: NAVY, cursor: "pointer" }}>
        <input type="checkbox" checked={p.aktif} onChange={(e) => ubah(i, "aktif", e.target.checked)} style={{ width: 20, height: 20 }} />Tampil di pilihan perwakilan
      </label>
      {ke >= 0 && sekelompok.length > 1 && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "#334155" }}>
        <span style={{ flex: 1, minWidth: 0 }}>Urutan {ke + 1} dari {sekelompok.length} di {JENJANG[jenjang]}</span>
        <button type="button" aria-label="Naikkan" disabled={ke === 0} onClick={() => geser(i, -1)} style={{ ...tombol, width: 44, padding: 0, opacity: ke === 0 ? 0.4 : 1 }}>↑</button>
        <button type="button" aria-label="Turunkan" disabled={ke === sekelompok.length - 1} onClick={() => geser(i, 1)} style={{ ...tombol, width: 44, padding: 0, opacity: ke === sekelompok.length - 1 ? 0.4 : 1 }}>↓</button>
      </div>}
      <button type="submit" style={{ minHeight: 50, borderRadius: 13, border: "none", background: NAVY, color: "white", fontSize: 15.5, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>Selesai</button>
      <button type="button" onClick={onHapus} style={{ minHeight: 44, border: "none", background: "none", color: "#B91C1C", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>Hapus dari daftar</button>
    </form>
  );
}

function PengirimanWA({ otomatis, setOtomatis, jeda, setJeda, nomorKhusus }) {
  return (
    <div style={{ display: "grid", gap: 12, padding: 14, borderRadius: 14, border: "1px solid #DCE4EE", background: "white", color: "#334155" }}>
      <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 15, fontWeight: 700, color: otomatis ? "#15803D" : NAVY, cursor: "pointer" }}>
        <input type="checkbox" checked={otomatis} onChange={(e) => setOtomatis(e.target.checked)} style={{ width: 20, height: 20 }} />
        {otomatis ? "Kirim WA otomatis aktif" : "Kirim WA otomatis mati"}
      </label>
      <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
        {otomatis ? "Pejabat yang ditunjuk, diganti, atau dibatalkan menerima WA dari " + (nomorKhusus ? "nomor WA khusus disposisi." : "nomor WA utama aplikasi.") : "Sespri meneruskan penunjukan secara manual."}
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14.5, fontWeight: 700 }}>Masa tenang
        <select value={jeda} onChange={(e) => setJeda(Number(e.target.value))} style={{ minHeight: 44, padding: "0 12px", borderRadius: 11, border: "1.5px solid #CBD5E1", fontSize: 16, fontFamily: "inherit", background: "white" }}>
          {[0, 2, 5, 10, 15].map((m) => <option key={m} value={m}>{m ? m + " menit" : "Tanpa jeda"}{m === 5 ? " (bawaan)" : ""}</option>)}
        </select>
      </label>
      <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>WA baru dikirim bila disposisi tidak berubah lagi selama masa tenang, jadi salah pencet yang segera diralat tidak terkirim.</div>
    </div>
  );
}

/**
 * Saklar kirim WA otomatis disposisi dan masa tenang, tanpa daftar nomor
 * pejabat. Untuk Admin RK (Monitor WA lingkup eksternal); Kabag dan
 * Kasubbag memakai panel Buku Pejabat lengkap.
 */
export function SaklarDisposisi({ ambil, showT, kotak }) {
  const [s, setS] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  useEffect(() => {
    ambil("/api/whatsapp?op=disposisi_setelan").then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      setS(d);
    }).catch((e) => setGalat(e.message));
  }, [ambil]);
  const simpan = async (ubah) => {
    setSibuk(true); setGalat("");
    try {
      const r = await ambil("/api/whatsapp?op=disposisi_setelan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otomatis: s.aktif, jeda_menit: s.jeda_menit, ...ubah }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      setS(d); segarkanStatus();
      if (showT) showT(d.aktif ? "🟢 Kirim WA otomatis aktif" + (d.susul ? " · " + d.susul + " agenda disusulkan" : "") : "⚪ Kirim WA otomatis dimatikan");
    } catch (e) { setGalat(e.message); }
    finally { setSibuk(false); }
  };
  if (!s && !galat) return null;
  return (
    <div style={{ ...kotak }}>
      <div style={{ fontSize: 14.5, fontWeight: 800, color: NAVY }}>📨 WA otomatis disposisi</div>
      <div style={{ fontSize: 12.5, color: "#475569", marginTop: 4, lineHeight: 1.6 }}>
        Begitu pimpinan diwakilkan, pejabat yang mewakili menerima WA penunjukan dari {s && s.nomorKhusus ? "nomor WA khusus disposisi" : "nomor WA utama aplikasi"}.
        Daftar pejabat dan nomornya dikelola Kabag dan Kasubbag di Buku Pejabat.
      </div>
      {s && <>
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 13.5, fontWeight: 700, color: s.aktif ? "#15803D" : "#475569", cursor: sibuk ? "wait" : "pointer" }}>
          <input type="checkbox" checked={!!s.aktif} disabled={sibuk} onChange={(e) => simpan({ otomatis: e.target.checked })} style={{ width: 18, height: 18 }} />
          {s.aktif ? "🟢 Kirim WA otomatis aktif" : "⚪ Kirim WA otomatis mati (Sespri meneruskan manual)"}
        </label>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8, fontSize: 13, color: "#334155" }}>
          <span style={{ fontWeight: 700 }}>Masa tenang</span>
          <select value={s.jeda_menit} disabled={sibuk} onChange={(e) => simpan({ jeda_menit: Number(e.target.value) })} style={{ padding: "7px 10px", borderRadius: 9, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", background: "white" }}>
            {[0, 2, 5, 10, 15].map((m) => <option key={m} value={m}>{m ? m + " menit" : "Tanpa jeda"}{m === 5 ? " (bawaan)" : ""}</option>)}
          </select>
        </div>
      </>}
      {galat && <div style={{ fontSize: 12.5, color: "#B91C1C", marginTop: 8 }}>{galat}</div>}
    </div>
  );
}
