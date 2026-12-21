/**
 * BukuPejabat — nomor WA pejabat yang dapat ditunjuk mewakili pimpinan,
 * dan saklar WA otomatis disposisi kehadiran (api/_disposisi.js).
 *
 * Untuk Kabag, Kasubbag Protokol (+PLH), dan superadmin; tampil di Monitor
 * WA. Sebutan jabatan di sini menjadi pilihan "Diwakilkan kepada" di
 * aplikasi, sehingga nama yang dipilih pimpinan/ajudan selalu cocok dengan
 * nomornya. Nomor tidak pernah dikirim ke peran lain.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { pejabatPerwakilan } from "../lib/sebutan.js";
import { segarkanStatus } from "../lib/statusDisposisi.js";
import { bisaPilihKontak, pilihKontak, bacaVCard, rapikanNomor, iPhone } from "../lib/kontakHP.js";

const NAVY = "#0A1628";
const baru = (sebutan = "") => ({ sebutan, nama: "", nomor: "", aktif: true, _k: Math.random().toString(36).slice(2) });

export default function BukuPejabat({ ambil, showT, kotak, isMobile }) {
  const [daftar, setDaftar] = useState(null);
  const [otomatis, setOtomatis] = useState(false);
  const [jeda, setJeda] = useState(5);
  const [nomorKhusus, setNomorKhusus] = useState(false);
  const [alamatSapu, setAlamatSapu] = useState("");
  const [tersimpan, setTersimpan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");

  const terima = useCallback((d) => {
    const isi = (d.daftar || []).map((p) => ({ ...p, _k: Math.random().toString(36).slice(2) }));
    const tampil = isi.length ? isi : pejabatPerwakilan().map((s) => baru(s));
    const j = Number.isFinite(d.jeda_menit) ? d.jeda_menit : 5;
    setDaftar(tampil); setOtomatis(!!d.otomatis); setJeda(j); setNomorKhusus(!!d.nomorKhusus);
    if (d.alamatSapu !== undefined) setAlamatSapu(d.alamatSapu || "");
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
      setDaftar((p) => {
        const ada = new Set(p.map((x) => x.nomor.replace(/\D/g, "")).filter(Boolean));
        const tambah = kontak.filter((k) => k.nomor && !ada.has(k.nomor)).map((k) => ({ ...baru(), nama: k.nama, nomor: k.nomor }));
        pesan(tambah.length ? "📇 " + tambah.length + " kontak ditambahkan — isi jabatannya" : "Kontak itu sudah ada di daftar", tambah.length ? "info" : "warn");
        return [...p, ...tambah];
      });
      return;
    }
    const k = kontak[0];
    setDaftar((p) => p.map((x, j) => (j === ke ? { ...x, nomor: k.nomor || x.nomor, nama: x.nama.trim() ? x.nama : k.nama } : x)));
    pesan("📇 " + (k.nama || "Kontak") + " · " + (k.nomor || "tanpa nomor") + (k.lain.length ? " (nomor lain: " + k.lain.join(", ") + ")" : ""), "info");
  };
  // iPhone: Safari belum membuka daftar kontak lewat tombol, tetapi Isi
  // Otomatis Kontak di atas keyboard dapat mengisi kolom nama & nomor
  // (keduanya bertanda autocomplete) dari kontak yang dipilih.
  const [bantuIOS, setBantuIOS] = useState(false);
  const fokusNama = (k) => setTimeout(() => { const el = document.getElementById("bp-nama-" + k); if (el) el.focus(); }, 60);
  const dariKontak = async (ke) => {
    sasaran.current = ke;
    if (!bisaPilihKontak() && iPhone()) {
      setBantuIOS(true);
      if (ke === "baru") { const b = baru(); setDaftar((x) => [...x, b]); fokusNama(b._k); }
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
  const geser = (i, arah) => setDaftar((p) => {
    const j = i + arah; if (j < 0 || j >= p.length) return p;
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
        body: JSON.stringify({ daftar: bersih.filter((p) => p.sebutan.trim()), otomatis, jeda_menit: jeda }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
      terima(d); segarkanStatus();
      if (showT) showT("✅ Buku Pejabat tersimpan" + (d.otomatis ? " · WA otomatis aktif" : "") + (d.susul ? " · " + d.susul + " agenda disusulkan" : ""));
    } catch (e) { setGalat(e.message); }
    finally { setSibuk(false); }
  };

  const masukan = { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", minWidth: 0, width: "100%", boxSizing: "border-box" };
  const kecil = { width: 30, height: 30, borderRadius: 8, border: "1px solid #E2E8F0", background: "white", cursor: "pointer", fontSize: 13, color: "#475569", flexShrink: 0 };

  return (
    <div style={{ ...kotak }}>
      <div style={{ fontSize: 14.5, fontWeight: 800, color: NAVY }}>📒 Buku Pejabat · WA otomatis disposisi</div>
      <div style={{ fontSize: 12.5, color: "#475569", marginTop: 4, lineHeight: 1.6 }}>
        Begitu pimpinan <b>diwakilkan</b>, wakilnya <b>diganti</b>, atau penunjukannya <b>dicabut</b>, aplikasi mengirim WA penunjukan/pembatalan
        ke nomor pejabat di bawah. Statusnya tampil di kartu agenda Kabag, Kasubbag, Admin RK, dan Sespri. Bila nomor belum ada atau pengiriman gagal, Sespri diberi tahu untuk meneruskan manual.
        Jabatan di daftar ini juga menjadi pilihan <b>“Diwakilkan kepada”</b>.
      </div>
      <div style={{ fontSize: 12.5, marginTop: 6, color: "#64748B" }}>
        Dikirim dari: <b>{nomorKhusus ? "nomor WA khusus disposisi" : "nomor WA utama aplikasi"}</b>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 13.5, fontWeight: 700, color: otomatis ? "#15803D" : "#475569", cursor: "pointer" }}>
        <input type="checkbox" checked={otomatis} onChange={(e) => setOtomatis(e.target.checked)} style={{ width: 18, height: 18 }} />
        {otomatis ? "🟢 Kirim WA otomatis aktif" : "⚪ Kirim WA otomatis mati (Sespri meneruskan manual)"}
      </label>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8, fontSize: 13, color: "#334155" }}>
        <span style={{ fontWeight: 700 }}>Masa tenang</span>
        <select value={jeda} onChange={(e) => setJeda(Number(e.target.value))} style={{ padding: "7px 10px", borderRadius: 9, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", background: "white" }}>
          {[0, 2, 5, 10, 15].map((m) => <option key={m} value={m}>{m ? m + " menit" : "Tanpa jeda"}{m === 5 ? " (bawaan)" : ""}</option>)}
        </select>
      </div>
      <div style={{ fontSize: 12, color: "#64748B", marginTop: 4, lineHeight: 1.55 }}>
        WA baru dikirim bila disposisi tidak berubah lagi selama masa tenang; setiap perubahan mengulang hitungan.
        Yang dikirim hanya keadaan akhir. Salah pencet yang segera diralat tidak dikabarkan kepada siapa pun.
      </div>

      {daftar === null ? <div style={{ fontSize: 13, color: "#94A3B8", marginTop: 10 }}>Memuat…</div> : (
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          {!isMobile && daftar.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.4fr 1fr 64px 96px", gap: 6, fontSize: 11.5, fontWeight: 800, color: "#64748B", letterSpacing: 0.3 }}>
              <span>JABATAN (PILIHAN WAKIL)</span><span>NAMA PEJABAT</span><span>NOMOR WA</span><span>AKTIF</span><span />
            </div>
          )}
          {daftar.map((p, i) => (
            <form key={p._k} autoComplete="on" onSubmit={(e) => e.preventDefault()} style={isMobile
              ? { display: "grid", gap: 6, padding: 10, borderRadius: 10, border: "1px solid #E2E8F0", background: p.aktif ? "white" : "#F8FAFC" }
              : { display: "grid", gridTemplateColumns: "1.2fr 1.4fr 1fr 64px 96px", gap: 6, alignItems: "center" }}>
              <input value={p.sebutan} autoComplete="off" name="jabatan-pejabat" onChange={(e) => ubah(i, "sebutan", e.target.value)} placeholder="mis. Asisten I" style={{ ...masukan, fontWeight: 700, borderColor: !p.sebutan.trim() && (p.nama.trim() || p.nomor.trim()) ? "#F97316" : "#CBD5E1" }} aria-label="Jabatan" />
              <input id={"bp-nama-" + p._k} value={p.nama} name="name" autoComplete="name" onChange={(e) => ubah(i, "nama", e.target.value)} placeholder="Nama & gelar (opsional)" style={masukan} aria-label="Nama pejabat" />
              <span style={{ display: "flex", gap: 4, minWidth: 0 }}>
                <input value={p.nomor} name="tel" type="tel" autoComplete="tel" onChange={(e) => ubah(i, "nomor", /[\s()+-]/.test(e.target.value) ? rapikanNomor(e.target.value) : e.target.value)} onBlur={(e) => ubah(i, "nomor", rapikanNomor(e.target.value))} placeholder="08…" inputMode="tel" style={{ ...masukan, borderColor: p.aktif && p.sebutan.trim() && !p.nomor.trim() ? "#FDBA74" : "#CBD5E1" }} aria-label="Nomor WA" />
                <button type="button" onClick={() => dariKontak(i)} style={{ ...kecil, width: 34, height: "auto", fontSize: 15 }} title="Ambil dari kontak HP" aria-label="Ambil nomor dari kontak HP">📇</button>
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: isMobile ? "space-between" : "flex-start" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#334155", cursor: "pointer" }}>
                  <input type="checkbox" checked={p.aktif} onChange={(e) => ubah(i, "aktif", e.target.checked)} style={{ width: 17, height: 17 }} />
                  {isMobile && "Aktif"}
                </label>
                {isMobile && <span style={{ display: "flex", gap: 4 }}>
                  <button type="button" onClick={() => geser(i, -1)} style={kecil} aria-label="Naikkan">↑</button>
                  <button type="button" onClick={() => geser(i, 1)} style={kecil} aria-label="Turunkan">↓</button>
                  <button type="button" onClick={() => setDaftar((x) => x.filter((_, j) => j !== i))} style={{ ...kecil, color: "#B91C1C" }} aria-label="Hapus">✕</button>
                </span>}
              </div>
              {!isMobile && <span style={{ display: "flex", gap: 4 }}>
                <button type="button" onClick={() => geser(i, -1)} style={kecil} aria-label="Naikkan">↑</button>
                <button type="button" onClick={() => geser(i, 1)} style={kecil} aria-label="Turunkan">↓</button>
                <button type="button" onClick={() => setDaftar((x) => x.filter((_, j) => j !== i))} style={{ ...kecil, color: "#B91C1C" }} aria-label="Hapus">✕</button>
              </span>}
            </form>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button onClick={() => setDaftar((x) => [...x, baru()])} style={{ padding: "8px 12px", borderRadius: 9, border: "1.5px dashed #CBD5E1", background: "white", color: "#334155", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>+ Tambah pejabat</button>
            <button onClick={() => dariKontak("baru")} style={{ padding: "8px 12px", borderRadius: 9, border: "1.5px solid #93C5FD", background: "#EFF6FF", color: "#1D4ED8", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>📇 Tambah dari kontak HP</button>
          </div>
          <div style={{ fontSize: 11.5, color: "#64748B", lineHeight: 1.5 }}>
            {bisaPilihKontak()
              ? "📇 membuka daftar kontak HP ini; hanya kontak yang Bapak/Ibu pilih yang diambil. Nomor baru tersimpan setelah menekan Simpan."
              : iPhone()
                ? <>Di iPhone: ketuk 📇 (atau kolom <b>Nama</b>), lalu di atas keyboard ketuk <b>ikon kontak 👤 / “Isi Otomatis Kontak”</b> dan pilih pejabatnya — nama dan nomor WA terisi sendiri. Nomor tersimpan setelah menekan Simpan.</>
                : "Peramban ini belum dapat membuka daftar kontak langsung. 📇 akan meminta berkas kontak (.vcf), mis. ekspor dari Google Kontak."}
          </div>
          {bantuIOS && <div style={{ fontSize: 11.5, color: "#1E3A8A", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 9, padding: "8px 10px", lineHeight: 1.55 }}>
            Ikon kontak tidak muncul di atas keyboard? Nyalakan <b>Pengaturan → Safari → IsiOtomatis → Gunakan Info Kontak</b>.
            Cara lain (tombol 📇 langsung membuka daftar kontak): <b>Pengaturan → Safari → Lanjutan → Feature Flags → Contact Picker API</b>, lalu buka aplikasi ini lewat Safari.
            {" "}<button type="button" onClick={() => berkas.current && berkas.current.click()} style={{ border: "none", background: "none", color: "#1D4ED8", textDecoration: "underline", padding: 0, fontSize: 11.5, cursor: "pointer" }}>Atau pakai berkas kontak (.vcf)</button>
          </div>}
          <input ref={berkas} type="file" accept=".vcf,text/vcard,text/x-vcard" onChange={bacaBerkas} style={{ display: "none" }} />
        </div>
      )}

      {tanpaJabatan > 0 && <div style={{ fontSize: 12, color: "#C2410C", marginTop: 8 }}>⚠️ {tanpaJabatan} baris belum diisi jabatannya — baris tanpa jabatan tidak ikut tersimpan.</div>}
      {tanpaNomor > 0 && <div style={{ fontSize: 12, color: "#B45309", marginTop: 8 }}>⚠️ {tanpaNomor} pejabat aktif belum bernomor — kabar untuknya diteruskan Sespri secara manual.</div>}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
        <button onClick={simpan} disabled={!berubah || sibuk} style={{ padding: "9px 14px", borderRadius: 9, border: "none", background: berubah ? "#16A34A" : "#CBD5E1", color: "white", fontWeight: 700, fontSize: 13, cursor: berubah ? "pointer" : "not-allowed" }}>
          {sibuk ? "Menyimpan…" : "💾 Simpan Buku Pejabat"}
        </button>
        {!berubah && tersimpan && <span style={{ fontSize: 12, color: "#64748B" }}>Tersimpan</span>}
      </div>
      {galat && <div style={{ fontSize: 12.5, color: "#B91C1C", marginTop: 8 }}>{galat}</div>}
      {alamatSapu && <PenyapuTerjadwal alamat={alamatSapu} showT={showT} />}
    </div>
  );
}

/**
 * Penyapu antrean tiap 5 menit dari penjadwal Supabase (pg_cron + pg_net),
 * karena cron Vercel paket Hobby hanya harian. Sekali atur: salin SQL ini ke
 * SQL Editor Supabase. Alamatnya memuat kunci rahasia; jangan dibagikan.
 */
function PenyapuTerjadwal({ alamat, showT }) {
  const sql = "create extension if not exists pg_cron with schema pg_catalog;\ncreate extension if not exists pg_net with schema extensions;\n" +
    "select cron.unschedule('sapu-disposisi') where exists (select 1 from cron.job where jobname = 'sapu-disposisi');\n" +
    "select cron.schedule('sapu-disposisi', '*/5 * * * *',\n  $$select net.http_get('" + alamat + "')$$);\n" +
    "-- bersihkan riwayat jalannya penjadwal (±288 baris/hari) agar basis data tetap ramping\n" +
    "select cron.unschedule('bersih-riwayat-cron') where exists (select 1 from cron.job where jobname = 'bersih-riwayat-cron');\n" +
    "select cron.schedule('bersih-riwayat-cron', '17 19 * * *',\n  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);";
  return (
    <details style={{ marginTop: 12, fontSize: 12.5, color: "#475569", lineHeight: 1.6 }}>
      <summary style={{ cursor: "pointer", fontWeight: 800, color: NAVY }}>⏱️ Kirim antrean tiap 5 menit (sekali atur di Supabase)</summary>
      <div style={{ marginTop: 6 }}>
        Tanpa ini, WA penunjukan baru terkirim saat ada pemantau yang membuka aplikasi atau saat cron harian berjalan.
        Salin SQL berikut ke <b>SQL Editor</b> Supabase lalu jalankan sekali. Setiap 5 menit peladen juga menyusulkan agenda mendatang
        yang sudah diwakilkan tetapi belum dikabari. SQL ini memuat kunci rahasia; jangan dibagikan.
      </div>
      <textarea readOnly value={sql} rows={6} onFocus={(e) => e.target.select()}
        style={{ width: "100%", boxSizing: "border-box", marginTop: 6, padding: 8, borderRadius: 8, border: "1px solid #CBD5E1", fontFamily: "monospace", fontSize: 11.5 }} />
      <button type="button" onClick={() => { navigator.clipboard?.writeText(sql); showT && showT("SQL disalin"); }}
        style={{ marginTop: 4, padding: "6px 12px", borderRadius: 8, border: "1px solid #CBD5E1", background: "white", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>Salin SQL</button>
    </details>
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
