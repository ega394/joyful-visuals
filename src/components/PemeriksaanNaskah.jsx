/**
 * PemeriksaanNaskah — tempat memeriksa naskah sambutan di dalam aplikasi.
 *
 *   <AlurNaskah/>       panel per agenda: status, penyusun, catatan pemeriksaan,
 *                       poin perbaikan, pengajuan, pengesahan, dan riwayat.
 *   <KotakNaskahMasuk/> daftar naskah yang menunggu tindakan di dasbor
 *                       (pemeriksa: menunggu diperiksa; tim: perlu perbaikan/draf).
 *
 * Aturan alur dan hak ada di lib/naskah.js (diuji); komponen ini hanya
 * menampilkan dan memanggilnya. Semua ketergantungan aplikasi (updAndSync,
 * notifikasi, unggah) dioper lewat `ctx` supaya berkas ini berdiri sendiri.
 */
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { TombolNaskah, PembacaBerkas, jenisLampiran } from "./NaskahSambutan.jsx";
import {
  statusNaskah, STATUS, LABEL_STATUS, bolehPeriksa, bolehPutuskan, bolehKelola, catatanAktif, poinBelumSelesai,
  periksaLampiran, bersihkanPoin, patchAjukan, patchKembalikan, patchSahkan, patchBatalSah, patchTandaiPoin,
  MAKS_CATATAN, MAKS_POIN, MAKS_TEKS_POIN,
} from "../lib/naskah.js";
import { sudahSelesai } from "../lib/zona.js";
import { samaPeran } from "../lib/plh.js";

const UNGU = "#6D28D9";
const WARNA = { draf: ["#F1F5F9", "#475569"], diajukan: ["#DBEAFE", "#1D4ED8"], perbaikan: ["#FEF3C7", "#B45309"], sah: ["#D1FAE5", "#047857"], lama: ["#F1F5F9", "#64748B"], kosong: ["#F1F5F9", "#94A3B8"] };

const fmtWaktu = (iso) => {
  try {
    return new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ".") + " WITA";
  } catch { return ""; }
};

const LABEL_AKSI = {
  diajukan: ["Diajukan untuk diperiksa", "#1D4ED8"],
  dikembalikan: ["Dikembalikan untuk diperbaiki", "#B45309"],
  disahkan: ["Disahkan", "#047857"],
  pengesahan_dibatalkan: ["Pengesahan dibatalkan", "#B45309"],
};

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

/** Formulir pemeriksaan Kabag: catatan, poin perbaikan, lampiran, lalu putusan. */
function FormPeriksa({ ev, ctx }) {
  const { user, updAndSync, showT, askConfirm, unggahLampiran, kabar } = ctx;
  const [catatan, setCatatan] = useState("");
  const [poin, setPoin] = useState([]);
  const [poinBaru, setPoinBaru] = useState("");
  const [berkas, setBerkas] = useState(null);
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
    } catch (e) { setGalat(e.message || "Gagal mengembalikan naskah."); }
    setSibuk(false);
  };

  const sahkan = () => askConfirm(
    "Sahkan Naskah Final?",
    "Naskah akan terlihat oleh pimpinan, ajudan, dan rekan terkait, serta tercatat sebagai kinerja penyusun, penyelia, dan pengesah.",
    () => {
      const patch = patchSahkan(ev, user, new Date().toISOString(), catatan);
      updAndSync(ev.id, patch);
      showT("✅ Naskah disahkan & tercatat di kinerja");
      kabar("disahkan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
    },
    "Ya, Sahkan", "#7C3AED"
  );

  return (
    <div style={{ background: "white", border: "1.5px solid #DDD6FE", borderRadius: 12, padding: "12px 12px 10px", marginTop: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: UNGU, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>Pemeriksaan Naskah</div>
      <TombolNaskah ev={ev} varian="baris" />

      <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#475569", margin: "12px 0 5px" }}>Catatan pemeriksaan</label>
      <textarea value={catatan} onChange={(e) => setCatatan(e.target.value.slice(0, MAKS_CATATAN))} rows={4}
        placeholder="Tulis catatan untuk penyusun, mis. gaya bahasa, data yang perlu dicek, atau bagian yang perlu dipersingkat…"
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
        <button type="button" onClick={sahkan} disabled={sibuk}
          style={{ minHeight: 46, borderRadius: 11, border: "none", background: "linear-gradient(135deg,#7C3AED,#6D28D9)", color: "white", fontWeight: 800, fontSize: 14, cursor: sibuk ? "default" : "pointer", fontFamily: "inherit" }}>
          ✅ Sahkan naskah final
        </button>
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
            const [label, warna] = LABEL_AKSI[r.aksi] || [r.aksi, "#475569"];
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
  const { user, role, updAndSync, showT, askConfirm, getNama, kandidat = [], kabar, kredit } = ctx;
  const st = statusNaskah(ev);
  const pemeriksa = bolehPeriksa(user);
  const periksa = bolehPutuskan(user, ev);   // pemeriksa, dan bukan penyusun naskah ini
  const kelola = bolehKelola(user, ev);
  const isKomdok = samaPeran(role, "kasubbag_komdokpim");
  const penyusun = ev.sambutanPenyusun || "";
  const aktif = catatanAktif(ev);

  const setPenyusun = (un) => {
    updAndSync(ev.id, { sambutanPenyusun: un || null, sambutanKasubbag: un ? (user && user.username) || null : (ev.sambutanKasubbag || null) });
    showT(un ? "Penyusun ditunjuk: " + getNama(un) : "Penyusun dikosongkan");
  };

  const ajukan = () => {
    const kirim = () => {
      const patch = patchAjukan(ev, user, new Date().toISOString());
      updAndSync(ev.id, patch);
      showT("📤 Naskah diajukan untuk diperiksa");
      kabar("diajukan", ev, patch.sambutanRiwayat[patch.sambutanRiwayat.length - 1]);
    };
    const sisa = poinBelumSelesai(ev);
    if (st === STATUS.PERBAIKAN && sisa > 0) {
      askConfirm("Masih ada poin belum ditandai selesai", sisa + " poin perbaikan belum ditandai selesai. Tetap ajukan untuk diperiksa?", kirim, "Ya, Ajukan", "#1D4ED8");
    } else kirim();
  };

  const batalSah = () => askConfirm(
    "Batalkan Pengesahan?",
    "Naskah tetap tersimpan, tetapi kembali menunggu pemeriksaan dan tidak terlihat oleh pimpinan sampai disahkan ulang.",
    () => { updAndSync(ev.id, patchBatalSah(ev, user, new Date().toISOString())); showT("Pengesahan dibatalkan", "warn"); },
    "Ya, Batalkan", "#B45309"
  );

  const tandai = (idPutaran, idPoin, selesai) => updAndSync(ev.id, patchTandaiPoin(ev, idPutaran, idPoin, selesai));

  return (
    <div style={polos ? { marginTop: 2, padding: "4px 2px" } : { marginTop: 10, background: "#FAF5FF", border: "1.5px solid #E9D5FF", borderRadius: 12, padding: "12px 13px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#7C3AED", letterSpacing: 1, textTransform: "uppercase", whiteSpace: "nowrap" }}>🎤 Alur Naskah</div>
        <Pil status={st} />
      </div>

      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#6B21A8", marginBottom: 4 }}>Penyusun naskah</div>
        {isKomdok && st !== STATUS.SAH ? (
          <select value={penyusun} onChange={(e) => setPenyusun(e.target.value)}
            style={{ width: "100%", padding: "10px 11px", borderRadius: 9, border: "1.5px solid #D8B4FE", fontSize: 14, color: "#1e293b", background: "white", fontWeight: 600, fontFamily: "inherit" }}>
            <option value="">— Pilih penyusun —</option>
            {kandidat.map((u) => <option key={u.username} value={u.username}>{(u.nama || u.username) + (samaPeran(u.role, "kasubbag_komdokpim") ? " (Kasubbag)" : "")}</option>)}
          </select>
        ) : (
          <div style={{ fontSize: 14, fontWeight: 700, color: penyusun ? "#5B21B6" : "#94A3B8" }}>{penyusun ? getNama(penyusun) : "Belum ditunjuk"}</div>
        )}
      </div>

      {st === STATUS.KOSONG && <div style={{ fontSize: 12.5, color: "#94A3B8", fontStyle: "italic" }}>Naskah belum diunggah.</div>}

      {/* Catatan pemeriksaan yang harus ditindaklanjuti penyusun */}
      {st === STATUS.PERBAIKAN && aktif && (
        <div style={{ background: "#FFFBEB", border: "1.5px solid #FCD34D", borderRadius: 11, padding: "11px 12px", margin: "8px 0" }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#92400E", marginBottom: 2 }}>Catatan pemeriksaan</div>
          <div style={{ fontSize: 12, color: "#B45309", marginBottom: 6 }}>{getNama(aktif.oleh)} · {fmtWaktu(aktif.at)}</div>
          {aktif.catatan && <div style={{ fontSize: 14, color: "#1E293B", lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{aktif.catatan}</div>}
          <DaftarPoin putaran={aktif} bisaTandai={kelola} onTandai={tandai} />
          {aktif.lampiran && <div style={{ marginTop: 6 }}><Lampiran lampiran={aktif.lampiran} /></div>}
        </div>
      )}

      {/* Penyusun: ajukan / ajukan ulang */}
      {kelola && (st === STATUS.DRAF || st === STATUS.PERBAIKAN) && (
        <button type="button" onClick={ajukan}
          style={{ width: "100%", minHeight: 46, borderRadius: 11, border: "none", background: "linear-gradient(135deg,#2563EB,#1D4ED8)", color: "white", fontWeight: 800, fontSize: 14, cursor: "pointer", marginTop: 6, fontFamily: "inherit" }}>
          {st === STATUS.PERBAIKAN ? "📤 Ajukan kembali untuk diperiksa" : "📤 Ajukan untuk diperiksa"}
        </button>
      )}
      {kelola && st === STATUS.DRAF && <div style={{ fontSize: 12, color: "#64748B", marginTop: 6 }}>Naskah baru masuk antrean pemeriksa setelah diajukan.</div>}
      {st === STATUS.DIAJUKAN && !periksa && <div style={{ fontSize: 13, color: "#1D4ED8", fontWeight: 600, marginTop: 4 }}>{pemeriksa ? "Anda penyusun naskah ini — pemeriksaan dilakukan pengesah lain." : "Menunggu pemeriksaan pengesah."}</div>}

      {/* Kabag: periksa */}
      {periksa && (st === STATUS.DIAJUKAN || st === STATUS.LAMA) && (
        <>
          {st === STATUS.LAMA && <div style={{ fontSize: 12, color: "#64748B", margin: "4px 0 0", lineHeight: 1.5 }}>Naskah ini diunggah sebelum ada alur pemeriksaan, jadi masih terlihat oleh semua. Sahkan untuk mencatatnya, atau kembalikan untuk diperbaiki (naskah lalu disembunyikan dari pimpinan sampai disahkan).</div>}
          <FormPeriksa ev={ev} ctx={ctx} />
        </>
      )}
      {periksa && st === STATUS.PERBAIKAN && <div style={{ fontSize: 13, color: "#B45309", fontWeight: 600, marginTop: 4 }}>Menunggu perbaikan dari penyusun.</div>}

      {st === STATUS.SAH && (
        <div style={{ marginTop: 4 }}>
          <div style={{ fontSize: 13, color: "#047857", fontWeight: 700 }}>✓ Disahkan oleh {getNama(ev.sambutanKabag)}{ev.sambutanSelesaiAt ? " · " + fmtWaktu(ev.sambutanSelesaiAt) : ""}</div>
          <div style={{ fontSize: 12, color: "#7C3AED", marginTop: 3 }}>Tercatat sebagai kinerja: {kredit ? kredit(ev) : ""}</div>
          {periksa && <button type="button" onClick={batalSah} style={{ ...tombolTeks("#B45309"), marginTop: 4 }}>Batalkan pengesahan</button>}
        </div>
      )}

      <Riwayat ev={ev} ctx={ctx} />
    </div>
  );
}

/**
 * Daftar naskah yang menunggu tindakan pengguna ini di dasbor.
 *   mode "periksa"   : Kabag & pengesah yang diberi wewenang — naskah yang diajukan
 *   mode "perbaikan" : tim — naskah yang dikembalikan atau masih draf
 */
export function KotakNaskahMasuk({ events, ctx, mode }) {
  const { user } = ctx;
  const [terbuka, setTerbuka] = useState(null);
  const lolos = (e) => {
    if (e.alur !== "disetujui" || sudahSelesai(e)) return false;
    const st = statusNaskah(e);
    if (mode === "periksa") return st === STATUS.DIAJUKAN && bolehPutuskan(user, e);
    if (st !== STATUS.PERBAIKAN && st !== STATUS.DRAF) return false;
    if (!bolehKelola(user, e)) return false;
    // Anggota timkom hanya melihat miliknya (atau yang belum punya penyusun); Kasubbag melihat semua.
    if (user.role === "timkom") return !e.sambutanPenyusun || e.sambutanPenyusun === user.username;
    return true;
  };
  if (mode === "periksa" && !bolehPeriksa(user)) return null;
  const daftar = (events || []).filter(lolos).sort((a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || "")));
  if (!daftar.length) return null;

  const judul = mode === "periksa" ? "Naskah menunggu pemeriksaan" : "Naskah perlu ditindaklanjuti";
  return (
    <div style={{ background: "#FAF5FF", border: "1.5px solid #DDD6FE", borderRadius: 14, padding: "12px 12px 6px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: "#6D28D9", letterSpacing: 0.8, textTransform: "uppercase", flex: 1 }}>🎤 {judul}</span>
        <span style={{ background: "#7C3AED", color: "white", borderRadius: 999, minWidth: 22, height: 22, padding: "0 6px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800 }}>{daftar.length}</span>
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
                <Pil status={st} />
              </span>
              <span style={{ color: "#94A3B8", display: "inline-block", transform: buka ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
            </button>
            {buka && <div style={{ padding: "0 8px 10px" }}><AlurNaskah ev={e} ctx={ctx} polos /></div>}
          </div>
        );
      })}
    </div>
  );
}
