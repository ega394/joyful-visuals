/**
 * PemeriksaanNaskah — tempat memeriksa naskah sambutan di dalam aplikasi.
 *
 *   <AlurNaskah/>       panel per agenda: status, penyusun, catatan pemeriksaan,
 *                       poin perbaikan, pengajuan, pengesahan, dan riwayat.
 *   <KotakNaskahMasuk/> daftar naskah yang menunggu tindakan di dasbor
 *                       (penugasan, telaah Kasubbag, pemeriksaan Kabag,
 *                       perbaikan oleh penyusun).
 *
 * Setiap tahap punya satu pemegang kewenangan; panel hanya menampilkan
 * tombol milik pemegang tahap yang sedang berjalan.
 *
 * Aturan alur dan hak ada di lib/naskah.js (diuji); komponen ini hanya
 * menampilkan dan memanggilnya. Semua ketergantungan aplikasi (updAndSync,
 * notifikasi, unggah) dioper lewat `ctx` supaya berkas ini berdiri sendiri.
 */
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { TombolNaskah, PembacaBerkas, jenisLampiran } from "./NaskahSambutan.jsx";
import {
  statusNaskah, STATUS, LABEL_STATUS, bolehPeriksa, bolehPutuskan, bolehSusun, bolehAjukan, bolehTelaah,
  bolehTunjukPenyusun, bolehBukaKembali, suntingPemeriksa, tenggatNaskah, adalahPenyusun, pemegangSusun, adalahPenyelia, catatanAktif, poinBelumSelesai,
  periksaLampiran, bersihkanPoin, patchAjukan, patchTeruskan, patchKembalikan, patchSahkan, patchBukaKembali, patchTandaiPoin,
  MAKS_CATATAN, MAKS_POIN, MAKS_TEKS_POIN,
} from "../lib/naskah.js";
import { sudahSelesai } from "../lib/zona.js";
// Editor naskah (membawa TipTap) dimuat hanya saat pemeriksa menyunting.
const EditorNaskah = React.lazy(() => import("./EditorNaskah.jsx"));
import { samaPeran } from "../lib/plh.js";

const UNGU = "#6D28D9";
const WARNA = { draf: ["#F1F5F9", "#475569"], telaah: ["#E0E7FF", "#4338CA"], diajukan: ["#DBEAFE", "#1D4ED8"], perbaikan: ["#FEF3C7", "#B45309"], sah: ["#D1FAE5", "#047857"], lama: ["#F1F5F9", "#64748B"], kosong: ["#F1F5F9", "#94A3B8"] };

const fmtWaktu = (iso) => {
  try {
    return new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ".") + " WITA";
  } catch { return ""; }
};

const LABEL_AKSI = {
  diajukan: ["Diajukan untuk diperiksa", "#1D4ED8"],
  diteruskan: ["Ditelaah & diteruskan ke Kabag", "#4338CA"],
  disunting: ["Disunting langsung oleh pemeriksa", "#7C3AED"],
  dikembalikan: ["Dikembalikan untuk diperbaiki", "#B45309"],
  disahkan: ["Disahkan", "#047857"],
  pengesahan_dibatalkan: ["Pengesahan dibatalkan", "#B45309"],   // data lama
};
/** Label satu entri riwayat (beberapa aksi punya varian). */
function labelAksi(r) {
  if (r.aksi === "diajukan" && r.ke === "kasubbag") return ["Diajukan ke Kasubbag untuk ditelaah", "#4338CA"];
  if (r.aksi === "diajukan" && r.ke === "kabag") return ["Diajukan ke Kabag", "#1D4ED8"];
  if (r.aksi === "dikembalikan" && r.dibuka) return ["Pengesahan dibuka kembali", "#B45309"];
  return LABEL_AKSI[r.aksi] || [r.aksi, "#475569"];
}
/** Catatan telaah Kasubbag untuk putaran ini (entri terakhir bila "diteruskan"). */
function catatanTelaah(ev) {
  const r = (ev && ev.sambutanRiwayat) || [];
  const t = r[r.length - 1];
  return t && t.aksi === "diteruskan" && t.catatan ? t : null;
}
const info = (warna) => ({ fontSize: 13, color: warna, fontWeight: 600, marginTop: 6, lineHeight: 1.5 });

const tombolTeks = (warna) => ({ background: "none", border: "none", padding: "8px 2px", cursor: "pointer", fontSize: 12.5, fontWeight: 600, fontFamily: "inherit", color: warna });
const kotakInput = { width: "100%", boxSizing: "border-box", borderRadius: 10, border: "1.5px solid #D8B4FE", padding: "10px 12px", fontSize: 14, fontFamily: "inherit", background: "white", color: "#1E293B" };

function Pil({ status }) {
  const [bg, fg] = WARNA[status] || WARNA.kosong;
  return <span style={{ fontSize: 11.5, fontWeight: 800, padding: "3px 10px", borderRadius: 20, background: bg, color: fg, whiteSpace: "nowrap" }}>{LABEL_STATUS[status] || "Belum diunggah"}</span>;
}

/** Tombol lampiran: PDF/gambar dibuka di pembaca layar penuh, Word diunduh. */
function Lampiran({ lampiran }) {
  const [buka, setBuka] = useState(false);
  if (!lampiran || !lampiran.url) return null;
  const jenis = jenisLampiran(lampiran.nama);
  const klik = () => {
    if (jenis === "lain") {
      const a = document.createElement("a"); a.href = lampiran.url; a.download = lampiran.nama || "lampiran"; a.target = "_blank"; a.rel = "noopener noreferrer";
      document.body.appendChild(a); a.click(); a.remove();
    } else setBuka(true);
  };
  return (
    <>
      <button type="button" onClick={klik}
        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, border: "1px solid #CBD5E1", background: "white", color: "#334155", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", maxWidth: "100%" }}>
        <span aria-hidden="true">📎</span>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lampiran.nama || "Lampiran"}</span>
      </button>
      {buka && createPortal(
        <PembacaBerkas url={lampiran.url} nama={lampiran.nama} jenis={jenis} judul="Lampiran catatan" subjudul={lampiran.nama} onTutup={() => setBuka(false)} />,
        document.body)}
    </>
  );
}

/** Daftar poin perbaikan; penyusun/tim menandainya selesai. */
function DaftarPoin({ putaran, bisaTandai, onTandai }) {
  const poin = putaran.poin || [];
  if (!poin.length) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, margin: "8px 0 4px" }}>
      {poin.map((p) => (
        <label key={p.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "7px 2px", cursor: bisaTandai ? "pointer" : "default", minHeight: 36 }}>
          <input type="checkbox" checked={!!p.selesai} disabled={!bisaTandai} onChange={() => onTandai(putaran.id, p.id, !p.selesai)}
            style={{ width: 20, height: 20, marginTop: 1, accentColor: "#059669", flexShrink: 0 }} />
          <span style={{ fontSize: 13.5, lineHeight: 1.45, color: p.selesai ? "#94A3B8" : "#1E293B", textDecoration: p.selesai ? "line-through" : "none" }}>{p.teks}</span>
        </label>
      ))}
    </div>
  );
}

/**
 * Formulir pemeriksaan: catatan, poin perbaikan, lampiran, lalu putusan.
 *   tingkat "telaah"  : Kasubbag — Kembalikan / Teruskan ke Kabag
 *   tingkat "periksa" : Kabag & pengesah — Kembalikan / Sahkan
 */
// Isian formulir pemeriksaan diingat per naskah & tingkat. Di HP, memilih
// lampiran meninggalkan aplikasi sebentar; saat kembali data disegarkan dan
// dasbor dapat memasang ulang formulir ini — tanpa ingatan ini catatan, poin,
// dan berkas yang sudah dipilih hilang diam-diam, lalu naskah dikembalikan
// tanpa lampiran.
const _drafPeriksa = new Map();
function useDraf(kunci, nama, awal) {
  const [nilai, setNilai] = useState(() => {
    const d = _drafPeriksa.get(kunci);
    return d && nama in d ? d[nama] : awal;
  });
  const set = (v) => {
    setNilai((lama) => {
      const baru = typeof v === "function" ? v(lama) : v;
      _drafPeriksa.set(kunci, { ...(_drafPeriksa.get(kunci) || {}), [nama]: baru });
      return baru;
    });
  };
  return [nilai, set];
}

function FormPeriksa({ ev, ctx, tingkat = "periksa" }) {
  const telaah = tingkat === "telaah";
  const { user, updAndSync, showT, askConfirm, unggahLampiran, kabar } = ctx;
  const kunciDraf = ev.id + ":" + tingkat;
  const [catatan, setCatatan] = useDraf(kunciDraf, "catatan", "");
  const [poin, setPoin] = useDraf(kunciDraf, "poin", []);
  const [poinBaru, setPoinBaru] = useDraf(kunciDraf, "poinBaru", "");
  const [berkas, setBerkas] = useDraf(kunciDraf, "berkas", null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");

  const tambahPoin = () => {
    const t = bersihkanPoin([poinBaru]);
    if (!t.length) return poin;
    if (poin.length >= MAKS_POIN) { setGalat("Poin perbaikan maksimal " + MAKS_POIN + "."); return poin; }
    const baru = [...poin, t[0]];
    setPoin(baru); setPoinBaru(""); setGalat("");
    return baru;
  };

  const pilihBerkas = (f) => {
    const e = periksaLampiran(f);
    if (e) { setGalat(e); return; }
    setGalat(""); setBerkas(f);
  };

  const kembalikan = async () => {
    // Poin yang sudah diketik tetapi belum ditekan "Tambah" ikut diambil.
    const semuaPoin = poinBaru.trim() ? bersihkanPoin([...poin, poinBaru]) : poin;
    if (!catatan.trim() && !semuaPoin.length) { setGalat("Tulis catatan atau tambahkan minimal satu poin perbaikan."); return; }
    setSibuk(true); setGalat("");
    try {
      let lampiran = null;
      if (berkas) lampiran = await unggahLampiran(ev.id, berkas);
      const patch = patchKembalikan(ev, user, { catatan, poin: semuaPoin, lampiran }, new Date().toISOString());
      updAndSync(ev.id, patch);
      showT("↩ Naskah dikembalikan untuk diperbaiki", "warn");
      kabar("dikembalikan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
      setCatatan(""); setPoin([]); setPoinBaru(""); setBerkas(null);
      _drafPeriksa.delete(kunciDraf);
    } catch (e) { setGalat(e.message || "Gagal mengembalikan naskah."); }
    setSibuk(false);
  };

  const teruskan = () => {
    if (poin.length || poinBaru.trim()) { setGalat("Poin perbaikan hanya dipakai saat mengembalikan. Hapus poinnya, atau pilih Kembalikan."); return; }
    askConfirm(
      "Teruskan ke Kabag?",
      "Naskah dinyatakan layak dari sisi telaah dan masuk antrean pemeriksaan Kabag." + (catatan.trim() ? " Catatan Anda ikut terbaca oleh Kabag." : ""),
      () => {
        const patch = patchTeruskan(ev, user, new Date().toISOString(), catatan);
        updAndSync(ev.id, patch);
        showT("➡ Naskah diteruskan ke Kabag");
        kabar("diteruskan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
        setCatatan(""); _drafPeriksa.delete(kunciDraf);
      },
      "Ya, Teruskan", "#4338CA"
    );
  };

  const sahkan = () => askConfirm(
    "Sahkan Naskah Final?",
    "Naskah akan terlihat oleh pimpinan, ajudan, dan rekan terkait, serta tercatat sebagai kinerja penyusun, penyelia, dan pengesah.",
    () => {
      const patch = patchSahkan(ev, user, new Date().toISOString(), catatan);
      updAndSync(ev.id, patch);
      showT("✅ Naskah disahkan & tercatat di kinerja");
      kabar("disahkan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
      _drafPeriksa.delete(kunciDraf);
    },
    "Ya, Sahkan", "#7C3AED"
  );

  return (
    <div style={{ background: "white", border: "1.5px solid #DDD6FE", borderRadius: 12, padding: "12px 12px 10px", marginTop: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: UNGU, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>{telaah ? "Telaah Naskah" : "Pemeriksaan Naskah"}</div>
      <TombolNaskah ev={ev} varian="baris" />

      <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#475569", margin: "12px 0 5px" }}>{telaah ? "Catatan telaah" : "Catatan pemeriksaan"}</label>
      <textarea value={catatan} onChange={(e) => setCatatan(e.target.value.slice(0, MAKS_CATATAN))} rows={4}
        placeholder={telaah
          ? "Untuk penyusun bila dikembalikan, atau untuk Kabag bila diteruskan (mis. hal yang perlu diperhatikan saat memeriksa)…"
          : "Tulis catatan untuk penyusun, mis. gaya bahasa, data yang perlu dicek, atau bagian yang perlu dipersingkat…"}
        style={{ ...kotakInput, resize: "vertical", lineHeight: 1.5 }} />
      <div style={{ textAlign: "right", fontSize: 11, color: "#94A3B8" }}>{catatan.length}/{MAKS_CATATAN}</div>

      <div style={{ fontSize: 12.5, fontWeight: 700, color: "#475569", margin: "8px 0 5px" }}>Poin yang harus diperbaiki</div>
      {poin.length > 0 && (
        <div style={{ margin: "0 0 8px", display: "flex", flexDirection: "column", gap: 6 }}>
          {poin.map((t, i) => (
            <div key={i} style={{ fontSize: 13.5, lineHeight: 1.45, color: "#1E293B", display: "flex", gap: 8 }}>
              <span style={{ color: UNGU, fontWeight: 800, flexShrink: 0 }}>{i + 1}.</span>
              <span style={{ flex: 1, minWidth: 0 }}>{t}
              </span>
              <button type="button" onClick={() => setPoin(poin.filter((_, k) => k !== i))} aria-label={"Hapus poin " + (i + 1)}
                style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", fontSize: 12.5, fontFamily: "inherit", flexShrink: 0, padding: "0 2px" }}>Hapus</button>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <input value={poinBaru} onChange={(e) => setPoinBaru(e.target.value.slice(0, MAKS_TEKS_POIN))}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tambahPoin(); } }}
          placeholder="Ketik satu poin…" style={{ ...kotakInput, flex: 1, minWidth: 0 }} />
        <button type="button" onClick={tambahPoin} disabled={!poinBaru.trim()}
          style={{ padding: "0 16px", borderRadius: 10, border: "none", background: poinBaru.trim() ? UNGU : "#E2E8F0", color: poinBaru.trim() ? "white" : "#94A3B8", fontWeight: 800, fontSize: 13, cursor: poinBaru.trim() ? "pointer" : "default", fontFamily: "inherit" }}>Tambah</button>
      </div>

      <div style={{ fontSize: 12.5, fontWeight: 700, color: "#475569", margin: "12px 0 5px" }}>Lampiran catatan <span style={{ fontWeight: 500, color: "#94A3B8" }}>(opsional)</span></div>
      {berkas ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 10 }}>
          <span aria-hidden="true">📎</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{berkas.name}</span>
          <button type="button" onClick={() => setBerkas(null)} style={{ ...tombolTeks("#DC2626"), padding: "4px 6px" }}>Hapus</button>
        </div>
      ) : (
        <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 44, border: "1.5px dashed #C4B5FD", borderRadius: 10, color: UNGU, fontSize: 13, fontWeight: 700, cursor: "pointer", background: "#FAF5FF" }}>
          Pilih berkas · PDF, Word, atau gambar · maks 1 MB
          <input type="file" accept=".pdf,.doc,.docx,image/*" style={{ display: "none" }}
            onChange={(e) => { pilihBerkas(e.target.files && e.target.files[0]); e.target.value = ""; }} />
        </label>
      )}

      {galat && <div role="alert" style={{ marginTop: 10, background: "#FEF2F2", color: "#B91C1C", border: "1px solid #FECACA", borderRadius: 9, padding: "8px 11px", fontSize: 13 }}>{galat}</div>}

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
        <button type="button" onClick={kembalikan} disabled={sibuk}
          style={{ minHeight: 46, borderRadius: 11, border: "1.5px solid #F59E0B", background: "#FFFBEB", color: "#92400E", fontWeight: 800, fontSize: 14, cursor: sibuk ? "default" : "pointer", fontFamily: "inherit" }}>
          {sibuk ? "Mengirim…" : "↩ Kembalikan untuk diperbaiki"}
        </button>
        {telaah ? (
          <button type="button" onClick={teruskan} disabled={sibuk}
            style={{ minHeight: 46, borderRadius: 11, border: "none", background: "linear-gradient(135deg,#4F46E5,#4338CA)", color: "white", fontWeight: 800, fontSize: 14, cursor: sibuk ? "default" : "pointer", fontFamily: "inherit" }}>
            ➡ Teruskan ke Kabag
          </button>
        ) : (
          <button type="button" onClick={sahkan} disabled={sibuk}
            style={{ minHeight: 46, borderRadius: 11, border: "none", background: "linear-gradient(135deg,#7C3AED,#6D28D9)", color: "white", fontWeight: 800, fontSize: 14, cursor: sibuk ? "default" : "pointer", fontFamily: "inherit" }}>
            ✅ Sahkan naskah final
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Pemeriksa menyunting langsung naskah di mejanya. Sumbernya Word naskah itu
 * (diimpor ke editor); naskah yang hanya berupa PDF tidak dapat disunting.
 */
function SuntingLangsung({ ev, ctx }) {
  const [buka, setBuka] = useState(false);
  const adaWord = ev.sambutanDocx && !String(ev.sambutanDocx).startsWith("blob:");
  if (!adaWord) {
    return <div style={{ fontSize: 12, color: "#64748B", margin: "8px 0 0", lineHeight: 1.5 }}>Naskah ini diunggah sebagai PDF sehingga tidak dapat disunting langsung. Bila perlu perubahan, kembalikan dengan catatan.</div>;
  }
  return (
    <>
      <button type="button" onClick={() => setBuka(true)}
        style={{ width: "100%", minHeight: 44, marginTop: 8, borderRadius: 11, border: "1.5px solid #C4B5FD", background: "white", color: UNGU, fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
        ✏️ Sunting langsung
      </button>
      {buka && (
        <React.Suspense fallback={null}>
          <EditorNaskah ev={ev} sumber={{ docx: ev.sambutanDocx, baku: !!ev.sambutanBaku }} peran="pemeriksa" showT={ctx.showT}
            onSimpan={(hasil) => ctx.simpanSuntingan(ev, hasil)} onTutup={() => setBuka(false)} />
        </React.Suspense>
      )}
    </>
  );
}

/** Membuka kembali naskah yang sudah sah — hanya pemeriksa, alasan wajib. */
function BukaKembali({ ev, ctx }) {
  const { user, updAndSync, showT, kabar } = ctx;
  const [buka, setBuka] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState("");
  if (!buka) return <button type="button" onClick={() => setBuka(true)} style={{ ...tombolTeks("#B45309"), marginTop: 4 }}>Buka kembali…</button>;
  const kirim = () => {
    const patch = patchBukaKembali(ev, user, alasan, new Date().toISOString());
    if (!patch) { setGalat("Tuliskan alasan membuka kembali naskah ini."); return; }
    updAndSync(ev.id, patch);
    showT("↩ Naskah dibuka kembali dan dikembalikan ke penyusun", "warn");
    kabar("dikembalikan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
    setBuka(false); setAlasan("");
  };
  return (
    <div style={{ background: "#FFFBEB", border: "1.5px solid #FCD34D", borderRadius: 11, padding: "11px 12px", marginTop: 8 }}>
      <div style={{ fontSize: 12.5, fontWeight: 800, color: "#92400E" }}>Buka kembali naskah yang sudah sah</div>
      <div style={{ fontSize: 12, color: "#B45309", margin: "2px 0 8px", lineHeight: 1.5 }}>Naskah disembunyikan lagi dari pimpinan dan kembali ke penyusun untuk diperbaiki. Alasan Anda menjadi catatan perbaikan.</div>
      <textarea value={alasan} onChange={(e) => { setAlasan(e.target.value.slice(0, MAKS_CATATAN)); setGalat(""); }} rows={3}
        placeholder="Alasan, mis. ada perubahan susunan acara / data terbaru dari OPD…" style={{ ...kotakInput, borderColor: "#FCD34D", resize: "vertical", lineHeight: 1.5 }} />
      {galat && <div role="alert" style={{ marginTop: 6, color: "#B91C1C", fontSize: 12.5 }}>{galat}</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button type="button" onClick={() => { setBuka(false); setAlasan(""); setGalat(""); }}
          style={{ flex: 1, minHeight: 42, borderRadius: 10, border: "1.5px solid #E2E8F0", background: "white", color: "#475569", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Batal</button>
        <button type="button" onClick={kirim}
          style={{ flex: 2, minHeight: 42, borderRadius: 10, border: "none", background: "#D97706", color: "white", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Buka kembali</button>
      </div>
    </div>
  );
}

/** Riwayat putaran pemeriksaan, terbaru di atas. */
function Riwayat({ ev, ctx }) {
  const [buka, setBuka] = useState(false);
  const daftar = [...(ev.sambutanRiwayat || [])].reverse();
  if (!daftar.length) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={() => setBuka(!buka)} aria-expanded={buka}
        style={{ ...tombolTeks("#6B21A8"), padding: "8px 0", display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ display: "inline-block", transform: buka ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
        Riwayat pemeriksaan ({daftar.length})
      </button>
      {buka && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {daftar.map((r) => {
            const [label, warna] = labelAksi(r);
            return (
              <div key={r.id} style={{ borderLeft: "3px solid " + warna, paddingLeft: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: warna }}>{label}</div>
                <div style={{ fontSize: 12, color: "#64748B" }}>{ctx.getNama(r.oleh)} · {fmtWaktu(r.at)}</div>
                {r.catatan && <div style={{ fontSize: 13, color: "#334155", marginTop: 4, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{r.catatan}</div>}
                {(r.poin || []).length > 0 && (
                  <ul style={{ margin: "4px 0 0", padding: "0 0 0 18px" }}>
                    {r.poin.map((p) => <li key={p.id} style={{ fontSize: 13, color: p.selesai ? "#059669" : "#334155" }}>{p.selesai ? "✓ " : ""}{p.teks}</li>)}
                  </ul>
                )}
                {r.lampiran && <div style={{ marginTop: 6 }}><Lampiran lampiran={r.lampiran} /></div>}
                {r.sebelumnya && r.sebelumnya.url && <div style={{ marginTop: 6 }}><Lampiran lampiran={{ url: r.sebelumnya.url, nama: "Versi sebelum disunting.pdf" }} /></div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Panel alur naskah satu agenda. `ctx`:
 *   user, role, updAndSync, showT, askConfirm, getNama, kandidat (calon penyusun),
 *   unggahLampiran(evId, file) → {url, nama}, kabar(jenis, ev, entri), kredit(ev) → teks
 */
export function AlurNaskah({ ev, ctx, polos = false }) {
  const { user, updAndSync, showT, askConfirm, getNama, kandidat = [], kabar, kredit } = ctx;
  const [ambilAlih, setAmbilAlih] = useState(false);
  const st = statusNaskah(ev);
  const tunjuk = bolehTunjukPenyusun(user, ev);
  const susun = bolehSusun(user, ev);
  const ajukanBoleh = bolehAjukan(user, ev);
  const telaah = bolehTelaah(user, ev);
  const periksa = bolehPutuskan(user, ev);   // pemeriksa, dan bukan penyusun naskah ini
  const penyusunIni = pemegangSusun(user, ev);
  const penyusun = ev.sambutanPenyusun || "";
  const aktif = catatanAktif(ev);
  const telaahCatatan = st === STATUS.DIAJUKAN ? catatanTelaah(ev) : null;
  const terkunci = st === STATUS.TELAAH || st === STATUS.DIAJUKAN;

  const setPenyusun = (un) => {
    updAndSync(ev.id, { sambutanPenyusun: un || null, sambutanKasubbag: un ? (user && user.username) || null : (ev.sambutanKasubbag || null) });
    showT(un ? "Penyusun ditunjuk: " + getNama(un) : "Penyusun dikosongkan");
  };

  const keKabag = adalahPenyelia(user);
  const ajukan = () => {
    const kirim = () => {
      const patch = patchAjukan(ev, user, new Date().toISOString());
      updAndSync(ev.id, patch);
      showT(keKabag ? "📤 Naskah diajukan ke Kabag" : "📤 Naskah diajukan ke Kasubbag untuk ditelaah");
      kabar("diajukan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
    };
    const sisa = poinBelumSelesai(ev);
    const lanjut = () => askConfirm(
      keKabag ? "Ajukan ke Kabag?" : "Ajukan untuk ditelaah?",
      "Setelah diajukan, berkas terkunci dan tidak dapat diganti atau dihapus sampai dikembalikan oleh pemeriksa.",
      kirim, "Ya, Ajukan", "#1D4ED8");
    if (st === STATUS.PERBAIKAN && sisa > 0) {
      askConfirm("Masih ada poin belum ditandai selesai", sisa + " poin perbaikan belum ditandai selesai. Tetap ajukan?", kirim, "Ya, Ajukan", "#1D4ED8");
    } else lanjut();
  };

  const tandai = (idPutaran, idPoin, selesai) => updAndSync(ev.id, patchTandaiPoin(ev, idPutaran, idPoin, selesai));

  return (
    <div style={polos ? { marginTop: 2, padding: "4px 2px" } : { marginTop: 10, background: "#FAF5FF", border: "1.5px solid #E9D5FF", borderRadius: 12, padding: "12px 13px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#7C3AED", letterSpacing: 1, textTransform: "uppercase", whiteSpace: "nowrap" }}>🎤 Alur Naskah</div>
        <Pil status={st} />
      </div>

      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#6B21A8", marginBottom: 4 }}>Penyusun naskah</div>
        {tunjuk ? (
          <select value={penyusun} onChange={(e) => setPenyusun(e.target.value)}
            style={{ width: "100%", padding: "10px 11px", borderRadius: 9, border: "1.5px solid #D8B4FE", fontSize: 14, color: "#1e293b", background: "white", fontWeight: 600, fontFamily: "inherit" }}>
            <option value="">— Pilih penyusun —</option>
            {kandidat.map((u) => <option key={u.username} value={u.username}>{(u.nama || u.username) + (samaPeran(u.role, "kasubbag_komdokpim") ? " (Kasubbag)" : "")}</option>)}
          </select>
        ) : (
          <div style={{ fontSize: 14, fontWeight: 700, color: penyusun ? "#5B21B6" : "#94A3B8" }}>{penyusun ? getNama(penyusun) : "Belum ditunjuk"}</div>
        )}
      </div>

      {st === STATUS.KOSONG && (
        <div style={{ fontSize: 12.5, color: "#94A3B8", fontStyle: "italic" }}>
          {!penyusun ? "Menunggu Kasubbag menunjuk penyusun." : penyusunIni ? "Silakan unggah naskah pada kotak di atas." : "Naskah belum diunggah penyusun."}
        </div>
      )}

      {/* Catatan pemeriksaan yang harus ditindaklanjuti penyusun */}
      {st === STATUS.PERBAIKAN && aktif && (
        <div style={{ background: "#FFFBEB", border: "1.5px solid #FCD34D", borderRadius: 11, padding: "11px 12px", margin: "8px 0" }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#92400E", marginBottom: 2 }}>{aktif.dibuka ? "Alasan dibuka kembali" : "Catatan pemeriksaan"}</div>
          <div style={{ fontSize: 12, color: "#B45309", marginBottom: 6 }}>{getNama(aktif.oleh)} · {fmtWaktu(aktif.at)}</div>
          {aktif.catatan && <div style={{ fontSize: 14, color: "#1E293B", lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{aktif.catatan}</div>}
          <DaftarPoin putaran={aktif} bisaTandai={susun} onTandai={tandai} />
          {aktif.lampiran && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed #FCD34D" }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#92400E", marginBottom: 5 }}>Lampiran dari pemeriksa — ketuk untuk membuka</div>
              <Lampiran lampiran={aktif.lampiran} />
            </div>
          )}
        </div>
      )}

      {/* Tahap penyusun: ajukan / ajukan ulang */}
      {ajukanBoleh && (
        <button type="button" onClick={ajukan}
          style={{ width: "100%", minHeight: 46, borderRadius: 11, border: "none", background: "linear-gradient(135deg,#2563EB,#1D4ED8)", color: "white", fontWeight: 800, fontSize: 14, cursor: "pointer", marginTop: 6, fontFamily: "inherit" }}>
          {"📤 " + (st === STATUS.PERBAIKAN ? "Ajukan kembali " : "Ajukan ") + (keKabag ? "ke Kabag" : "ke Kasubbag untuk ditelaah")}
        </button>
      )}
      {ajukanBoleh && st === STATUS.DRAF && <div style={{ fontSize: 12, color: "#64748B", marginTop: 6 }}>Naskah baru diperiksa setelah diajukan; sebelum itu Anda masih bisa mengganti atau menghapusnya.</div>}
      {(st === STATUS.DRAF || st === STATUS.PERBAIKAN) && !penyusunIni && <div style={info(st === STATUS.PERBAIKAN ? "#B45309" : "#64748B")}>{st === STATUS.PERBAIKAN ? (penyusun ? "Menunggu perbaikan dari penyusun." : "Belum ada penyusun — Kasubbag Komdokpim memperbaiki sendiri atau menunjuk penyusun.") : "Masih draf penyusun, belum diajukan."}</div>}
      {terkunci && penyusunIni && <div style={info("#475569")}>🔒 Berkas terkunci selama diperiksa. Anda akan diberi kabar bila dikembalikan atau disahkan.</div>}

      {/* Tahap telaah: Kasubbag */}
      {st === STATUS.TELAAH && telaah && <FormPeriksa ev={ev} ctx={ctx} tingkat="telaah" />}
      {st === STATUS.TELAAH && !telaah && periksa && (
        ambilAlih ? <>
          <div style={info("#4338CA")}>Anda mengambil alih tahap telaah — putusan Anda langsung berlaku.</div>
          <FormPeriksa ev={ev} ctx={ctx} tingkat="periksa" />
          <button type="button" onClick={() => setAmbilAlih(false)} style={tombolTeks("#64748B")}>Batal ambil alih</button>
        </> : <>
          <div style={info("#4338CA")}>Sedang ditelaah Kasubbag. Naskah masuk ke Anda setelah diteruskan.</div>
          <button type="button" onClick={() => setAmbilAlih(true)} style={tombolTeks("#4338CA")}>Ambil alih telaah…</button>
        </>
      )}
      {st === STATUS.TELAAH && !telaah && !periksa && !penyusunIni && <div style={info("#4338CA")}>Menunggu telaah Kasubbag.</div>}

      {/* Tahap pemeriksaan: Kabag / pengesah */}
      {telaahCatatan && (periksa || adalahPenyelia(user)) && (
        <div style={{ background: "#EEF2FF", border: "1px solid #C7D2FE", borderRadius: 10, padding: "9px 11px", margin: "8px 0 0" }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#4338CA" }}>Catatan telaah · {getNama(telaahCatatan.oleh)}</div>
          <div style={{ fontSize: 13.5, color: "#1E293B", lineHeight: 1.5, whiteSpace: "pre-wrap", marginTop: 3 }}>{telaahCatatan.catatan}</div>
        </div>
      )}
      {periksa && (st === STATUS.DIAJUKAN || st === STATUS.LAMA) && (
        <>
          {st === STATUS.LAMA && <div style={{ fontSize: 12, color: "#64748B", margin: "4px 0 0", lineHeight: 1.5 }}>Naskah ini diunggah sebelum ada alur pemeriksaan, jadi masih terlihat oleh semua. Sahkan untuk mencatatnya, atau kembalikan untuk diperbaiki (naskah lalu disembunyikan dari pimpinan sampai disahkan).</div>}
          {suntingPemeriksa(user, ev) && ctx.simpanSuntingan && <SuntingLangsung ev={ev} ctx={ctx} />}
          <FormPeriksa ev={ev} ctx={ctx} tingkat="periksa" />
        </>
      )}
      {st === STATUS.DIAJUKAN && !periksa && !penyusunIni && <div style={info("#1D4ED8")}>{bolehPeriksa(user) ? "Anda penyusun naskah ini — pemeriksaan dilakukan pengesah lain." : "Menunggu pemeriksaan Kabag."}</div>}

      {st === STATUS.SAH && (
        <div style={{ marginTop: 4 }}>
          <div style={{ fontSize: 13, color: "#047857", fontWeight: 700 }}>✓ Disahkan oleh {getNama(ev.sambutanKabag)}{ev.sambutanSelesaiAt ? " · " + fmtWaktu(ev.sambutanSelesaiAt) : ""}</div>
          <div style={{ fontSize: 12, color: "#7C3AED", marginTop: 3 }}>Tercatat sebagai kinerja: {kredit ? kredit(ev) : ""}</div>
          {bolehBukaKembali(user, ev) && <BukaKembali ev={ev} ctx={ctx} />}
        </div>
      )}

      <Riwayat ev={ev} ctx={ctx} />
    </div>
  );
}

/**
 * Daftar naskah yang menunggu tindakan pengguna ini di dasbor.
 *   mode "penugasan" : Kasubbag — agenda bersambutan yang belum punya penyusun
 *                      (ctx.perluNaskah(ev) menentukan agenda bersambutan)
 *   mode "telaah"    : Kasubbag — naskah yang diajukan penyusun
 *   mode "periksa"   : Kabag & pengesah pengganti — naskah yang diteruskan
 *   mode "perbaikan" : penyusun — draf dan naskah yang dikembalikan
 */
// Butir yang sedang dibuka diingat per kotak: dasbor sering memasang ulang
// kotak ini saat data berubah (mis. sesudah menyimpan suntingan), dan tanpa
// ingatan ini butir yang sedang diperiksa ikut tertutup.
const _terbukaKotak = {};

const MODE_AKSI = ["periksa", "telaah", "penugasan", "unggah", "perbaikan"];
const WARNA_TENGGAT = { merah: ["#FEE2E2", "#B91C1C"], jingga: ["#FFEDD5", "#C2410C"], kuning: ["#FEF9C3", "#A16207"] };

/** Lencana tenggat: "Acara hari ini" / "Acara besok" / "H-2". */
function Tenggat({ ev }) {
  const t = tenggatNaskah(ev);
  if (!t) return null;
  const [bg, fg] = WARNA_TENGGAT[t.nada];
  return <span style={{ fontSize: 11.5, fontWeight: 800, padding: "3px 9px", borderRadius: 20, background: bg, color: fg, whiteSpace: "nowrap" }}>⏰ {t.teks}</span>;
}

/** Apakah agenda `e` menunggu tindakan `user` pada kotak `mode`? */
export function saringNaskah(mode, e, user, ctx) {
  if (!user || !e || e.alur !== "disetujui" || sudahSelesai(e)) return false;
  const st = statusNaskah(e);
  if (mode === "periksa") return st === STATUS.DIAJUKAN && bolehPutuskan(user, e);
  if (mode === "telaah") return bolehTelaah(user, e);
  // draf/perbaikan tanpa penyusun sudah ada di kotak "perbaikan" Kasubbag
  if (mode === "unggah") return st === STATUS.KOSONG && adalahPenyusun(user, e);
  if (mode === "penugasan") return adalahPenyelia(user) && !e.sambutanPenyusun && !!ctx.perluNaskah && ctx.perluNaskah(e) && (st === STATUS.KOSONG || st === STATUS.LAMA);
  return (st === STATUS.PERBAIKAN || st === STATUS.DRAF) && pemegangSusun(user, e);
}

/** Jumlah agenda yang naskahnya menunggu tindakan pengguna ini (untuk lencana tab). */
export function hitungAksiNaskah(events, ctx) {
  return (events || []).filter((e) => MODE_AKSI.some((m) => saringNaskah(m, e, ctx.user, ctx))).length;
}

export function KotakNaskahMasuk({ events, ctx, mode, saring, judul: judulKotak, nada = "ungu" }) {
  const { user } = ctx;
  const [terbuka, setTerbukaLokal] = useState(() => _terbukaKotak[mode] ?? null);
  const setTerbuka = (id) => { _terbukaKotak[mode] = id; setTerbukaLokal(id); };
  if (!user) return null;
  const lolos = saring || ((e) => saringNaskah(mode, e, user, ctx));
  const daftar = (events || []).filter(lolos).sort((a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || "")));
  if (!daftar.length) return null;

  const judul = judulKotak || { periksa: "Naskah menunggu pemeriksaan", telaah: "Naskah menunggu telaah", penugasan: "Naskah belum ada penyusun", unggah: "Naskah perlu Anda tulis/unggah" }[mode] || "Naskah perlu Anda perbaiki";
  const abu = nada === "abu";
  return (
    <div style={{ background: abu ? "#F8FAFC" : "#FAF5FF", border: "1.5px solid " + (abu ? "#E2E8F0" : "#DDD6FE"), borderRadius: 14, padding: "12px 12px 6px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: abu ? "#475569" : "#6D28D9", letterSpacing: 0.8, textTransform: "uppercase", flex: 1 }}>{abu ? "" : "🎤 "}{judul}</span>
        <span style={{ background: abu ? "#94A3B8" : "#7C3AED", color: "white", borderRadius: 999, minWidth: 22, height: 22, padding: "0 6px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800 }}>{daftar.length}</span>
      </div>
      {daftar.map((e) => {
        const st = statusNaskah(e), buka = terbuka === e.id;
        return (
          <div key={e.id} style={{ background: "white", border: "1px solid #E9D5FF", borderRadius: 12, marginBottom: 8, overflow: "hidden" }}>
            <button type="button" onClick={() => setTerbuka(buka ? null : e.id)} aria-expanded={buka}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 12px", background: "none", border: "none", cursor: "pointer", textAlign: "left", fontFamily: "inherit", minHeight: 52 }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "#0F172A", lineHeight: 1.3 }}>{e.namaAcara}</span>
                <span style={{ display: "block", fontSize: 12, color: "#64748B", margin: "2px 0 6px" }}>
                  {e.tanggal}{e.jam ? " · " + e.jam : ""} · Penyusun: {e.sambutanPenyusun ? ctx.getNama(e.sambutanPenyusun) : "belum ditunjuk"}
                </span>
                <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}><Pil status={st} /><Tenggat ev={e} /></span>
              </span>
              <span style={{ color: "#94A3B8", display: "inline-block", transform: buka ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
            </button>
            {buka && (
              <div style={{ padding: "0 8px 10px" }}>
                {/* Penyusun memperbaiki di sini juga: lihat, sunting, ganti, hapus berkas */}
                {ctx.BlokBerkas && bolehSusun(user, e) && <div style={{ margin: "2px 2px 8px" }}><ctx.BlokBerkas ev={e} /></div>}
                <AlurNaskah ev={e} ctx={ctx} polos />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Tab "Naskah" (Kabag & Kasubbag Komdokpim): yang menunggu tindakan Anda di
 * atas, lalu pantauan semua naskah agenda mendatang menurut tahapnya.
 */
export function HalamanNaskah({ events, ctx }) {
  const { user } = ctx;
  if (!user) return null;
  const aktif = (events || []).filter((e) => e.alur === "disetujui" && !sudahSelesai(e) && ctx.perluNaskah && ctx.perluNaskah(e));
  const untukSaya = (e) => MODE_AKSI.some((m) => saringNaskah(m, e, user, ctx));
  const jumlahAksi = aktif.filter(untukSaya).length;
  // Penyusun biasa hanya memantau naskahnya sendiri; penyelia & pemeriksa memantau semua.
  const lihatSemua = adalahPenyelia(user) || bolehPeriksa(user);
  const pantau = (cocok) => (e) => aktif.includes(e) && !untukSaya(e) && (lihatSemua || e.sambutanPenyusun === user.username) && cocok(statusNaskah(e), e);
  const KELOMPOK = [
    ["pantau:telaah", "Sedang ditelaah Kasubbag", (st) => st === STATUS.TELAAH],
    ["pantau:diajukan", "Menunggu pemeriksaan Kabag", (st) => st === STATUS.DIAJUKAN || st === STATUS.LAMA],
    ["pantau:proses", "Sedang disusun / diperbaiki", (st) => st === STATUS.DRAF || st === STATUS.PERBAIKAN],
    ["pantau:kosong", "Penyusun ditunjuk, belum diunggah", (st, e) => st === STATUS.KOSONG && !!e.sambutanPenyusun],
    ["pantau:tanpa", "Belum ada penyusun", (st, e) => st === STATUS.KOSONG && !e.sambutanPenyusun],
    ["pantau:sah", "Sudah disahkan", (st) => st === STATUS.SAH],
  ];
  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", letterSpacing: 1, textTransform: "uppercase", margin: "2px 2px 10px" }}>Perlu tindakan Anda</div>
      {jumlahAksi === 0 && (
        <div style={{ background: "#F0FDF4", border: "1.5px solid #BBF7D0", borderRadius: 14, padding: "14px 14px", marginBottom: 14, fontSize: 14, color: "#166534", fontWeight: 600 }}>
          ✅ Tidak ada naskah yang menunggu tindakan Anda.
        </div>
      )}
      {MODE_AKSI.map((m) => <KotakNaskahMasuk key={m} events={events} ctx={ctx} mode={m} />)}
      <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", letterSpacing: 1, textTransform: "uppercase", margin: "18px 2px 10px" }}>{lihatSemua ? "Pantau semua naskah" : "Naskah saya lainnya"}</div>
      {KELOMPOK.map(([m, judul, cocok]) => <KotakNaskahMasuk key={m} events={events} ctx={ctx} mode={m} judul={judul} nada="abu" saring={pantau(cocok)} />)}
      {aktif.filter((e) => lihatSemua || e.sambutanPenyusun === user.username).length === 0 && <div style={{ textAlign: "center", padding: "28px 12px", color: "#94A3B8", fontSize: 14 }}>Belum ada agenda bersambutan yang akan datang.</div>}
    </div>
  );
}
