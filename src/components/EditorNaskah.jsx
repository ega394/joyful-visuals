/**
 * EditorNaskah — menulis dan menyunting naskah sambutan di dalam aplikasi,
 * dengan hasil cetak FORMAT BAKU (PDF + Word) dari peladen (api/_naskahBaku.js).
 *
 * Dimuat malas (React.lazy) karena membawa TipTap; aplikasi tetap ringan bagi
 * yang tidak menyunting naskah.
 *
 *   <EditorNaskah ev sumber={{ docx?, baku?, naskah? }} peran="penyusun"|"pemeriksa"
 *                 onSimpan={async (hasil) => …} onTutup showT />
 *
 * sumber: docx = berkas Word (File atau URL) yang diimpor; baku = Word itu hasil
 * editor ini sendiri (impor ulangnya persis sama, jadi tidak perlu peringatan
 * "dirapikan"); naskah = naskah terstruktur langsung; kosong = kerangka baru.
 * hasil  = { pdfBase64, docxBase64, fileName, naskah } dari peladen.
 *
 * Suntingan yang belum disimpan disimpan sementara di perangkat (localStorage)
 * sehingga tidak hilang bila layar tertutup tanpa sengaja.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { BilahAtas } from "./PratinjauPdf.jsx";
import { PembacaBerkas } from "./NaskahSambutan.jsx";
import { LayarWord } from "./PratinjauWord.jsx";
import { useTombolKembali } from "../lib/kembali.js";
import {
  keTiptap, rakitNaskah, naskahBaru, imporWord, cetakNaskah, pantunKeTeks, masihKerangka,
  PENANDA_TANGAN, pecahJudul, waktuNaskah,
} from "../lib/naskahEditor.js";

const UNGU = "#6D28D9";
const kunciDraf = (ev, peran) => "naskahDraf:" + (ev && ev.id) + ":" + peran;
const bacaDraf = (k) => { try { const d = JSON.parse(localStorage.getItem(k) || "null"); return d && d.naskah ? d : null; } catch { return null; } };
const tulisDraf = (k, naskah) => { try { localStorage.setItem(k, JSON.stringify({ at: Date.now(), naskah })); } catch { /* penyimpanan perangkat penuh/terkunci */ } };
const hapusDraf = (k) => { try { localStorage.removeItem(k); } catch { /* abaikan */ } };
const jamDraf = (ms) => { try { return new Date(ms).toLocaleString("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };

const label = { display: "block", fontSize: 12, fontWeight: 800, color: "#475569", margin: "0 0 5px", letterSpacing: 0.2 };
const kotak = { width: "100%", boxSizing: "border-box", borderRadius: 10, border: "1.5px solid #CBD5E1", padding: "9px 11px", fontSize: 14, fontFamily: "inherit", background: "white", color: "#0F172A" };
const kartu = { background: "white", border: "1px solid #E2E8F0", borderRadius: 14, padding: "12px 13px", marginBottom: 12 };

function Tombol({ aktif, onClick, judul, children, lebar }) {
  return (
    <button type="button" title={judul} aria-label={judul} aria-pressed={aktif} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      style={{ minWidth: lebar || 40, height: 40, padding: "0 10px", borderRadius: 9, border: "1px solid " + (aktif ? "#A78BFA" : "#E2E8F0"),
        background: aktif ? "#EDE9FE" : "white", color: aktif ? UNGU : "#334155", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
      {children}
    </button>
  );
}

export default function EditorNaskah({ ev, sumber = {}, peran = "penyusun", onSimpan, onTutup, showT }) {
  const kunci = kunciDraf(ev, peran);
  const [status, setStatus] = useState("muat");        // muat | siap | galat
  const [galat, setGalat] = useState("");
  const [diimpor, setDiimpor] = useState(false);
  const [draf, setDraf] = useState(null);              // draf tersimpan di perangkat
  const [judulTeks, setJudulTeks] = useState("");
  const [waktu, setWaktu] = useState("");
  const [tempat, setTempat] = useState("");
  const [ttd, setTtd] = useState({ jabatan: "", nama: "" });
  const [pantunTeks, setPantunTeks] = useState("");
  const [sibuk, setSibuk] = useState("");               // "" | "pratinjau" | "simpan"
  const [pratinjau, setPratinjau] = useState(null);     // data URL PDF
  const [wordAsli, setWordAsli] = useState(false);
  const [pesanGalat, setPesanGalat] = useState("");
  const kotor = useRef(false);

  const editor = useEditor({
    extensions: [StarterKit.configure({
      heading: false, codeBlock: false, code: false, blockquote: false, horizontalRule: false,
      strike: false, link: false, bulletList: false, dropcursor: false,
    })],
    content: { type: "doc", content: [{ type: "paragraph" }] },
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: "naskah-isi", spellcheck: "true", lang: "id", "aria-label": "Isi naskah sambutan" } },
    onUpdate: () => { kotor.current = true; },
  });

  const isiKolom = useCallback((n) => {
    setJudulTeks((n.judul && n.judul.length ? n.judul : pecahJudul(ev.namaAcara)).join("\n"));
    setWaktu(n.waktu || waktuNaskah(ev.tanggal, ev.jam));
    setTempat(n.tempat || ev.lokasi || "");
    setTtd({ jabatan: (n.ttd && n.ttd.jabatan) || "", nama: (n.ttd && n.ttd.nama) || "" });
    setPantunTeks(pantunKeTeks(n.pantun));
    if (editor) editor.commands.setContent(keTiptap(n), { emitUpdate: false });
  }, [editor, ev]);

  // Muat sumber naskah sekali, setelah editor siap.
  const dimuat = useRef(false);
  useEffect(() => {
    if (!editor || dimuat.current) return;
    dimuat.current = true;
    (async () => {
      try {
        let n;
        if (sumber.naskah) n = sumber.naskah;
        else if (sumber.docx) { n = await imporWord(sumber.docx); setDiimpor(!sumber.baku); }
        else n = naskahBaru(ev);
        isiKolom(n);
        const d = bacaDraf(kunci);
        if (d) setDraf(d);
        setStatus("siap");
      } catch (e) {
        setGalat(e.message || "gagal memuat naskah"); setStatus("galat");
      }
    })();
  }, [editor, sumber, ev, isiKolom, kunci]);

  const rakit = useCallback(() => rakitNaskah({ judulTeks, waktu, tempat, doc: editor ? editor.getJSON() : null, ttd, pantunTeks }),
    [judulTeks, waktu, tempat, editor, ttd, pantunTeks]);

  // Simpan sementara di perangkat setiap ada perubahan (diperlambat 1 detik).
  useEffect(() => {
    if (status !== "siap" || !editor) return undefined;
    const t = setInterval(() => { if (kotor.current) tulisDraf(kunci, rakit()); }, 1000);
    return () => clearInterval(t);
  }, [status, editor, kunci, rakit]);
  const ubah = (f) => (e) => { kotor.current = true; f(e.target.value); };

  const tutup = () => {
    if (kotor.current) tulisDraf(kunci, rakit());
    onTutup();
  };
  useTombolKembali(tutup);

  const cetak = async () => {
    const n = rakit();
    if (!n.blok.length) throw new Error("Isi naskah masih kosong.");
    return cetakNaskah(n, ev);
  };
  const lihatPdf = async () => {
    setSibuk("pratinjau"); setPesanGalat("");
    try { const h = await cetak(); setPratinjau("data:application/pdf;base64," + h.pdfBase64); }
    catch (e) { setPesanGalat(e.message || "Pratinjau gagal dibuat."); }
    setSibuk("");
  };
  const simpan = async () => {
    const n = rakit();
    if (masihKerangka(n) && !window.confirm("Masih ada bagian bertanda \"…\" yang belum diisi. Tetap simpan?")) return;
    if (!n.ttd.nama && !window.confirm("Nama penanda tangan masih kosong. Tetap simpan?")) return;
    setSibuk("simpan"); setPesanGalat("");
    try {
      const h = await cetak();
      await onSimpan(h);
      hapusDraf(kunci); kotor.current = false;
      onTutup();
    } catch (e) { setPesanGalat(e.message || "Naskah gagal disimpan."); }
    setSibuk("");
  };

  const pulihkan = () => { if (draf) { isiKolom(draf.naskah); kotor.current = true; } setDraf(null); };
  const buangDraf = () => { hapusDraf(kunci); setDraf(null); };

  const ed = editor;
  const sapaanAktif = ed && ed.isActive("bold") && ed.isActive("italic");
  const sapaan = () => {
    if (!ed) return;
    const c = ed.chain().focus();
    if (sapaanAktif) c.unsetBold().unsetItalic().run(); else c.setBold().setItalic().run();
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Sunting naskah sambutan" onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 9998, background: "#F1F5F9", display: "flex", flexDirection: "column" }}>
      <BilahAtas judul={peran === "pemeriksa" ? "Sunting Langsung Naskah" : "Tulis Naskah Sambutan"} subjudul={ev.namaAcara} onKembali={tutup} />

      <div style={{ flex: 1, overflow: "auto", WebkitOverflowScrolling: "touch" }}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "12px 12px 24px" }}>
          {status === "muat" && <div style={{ textAlign: "center", padding: 40, color: "#475569", fontSize: 14 }}>{sumber.docx ? "Membaca berkas Word dan merapikannya ke format baku…" : "Memuat naskah…"}</div>}
          {status === "galat" && (
            <div role="alert" style={{ ...kartu, borderColor: "#FECACA", background: "#FEF2F2", color: "#B91C1C", fontSize: 14, lineHeight: 1.5 }}>
              Naskah belum bisa dibuka: {galat}. Periksa sambungan internet lalu coba lagi.
            </div>
          )}

          <div style={{ display: status === "siap" ? "block" : "none" }}>
            {peran === "pemeriksa" && (
              <div style={{ ...kartu, background: "#FFFBEB", borderColor: "#FCD34D", fontSize: 13, color: "#92400E", lineHeight: 1.5 }}>
                Suntingan Bapak/Ibu disimpan sebagai versi baru. Versi sebelumnya tetap tersimpan di riwayat, dan penyusun diberi kabar.
              </div>
            )}
            {diimpor && (
              <div style={{ ...kartu, background: "#EEF2FF", borderColor: "#C7D2FE", fontSize: 13, color: "#3730A3", lineHeight: 1.5, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ flex: "1 1 220px" }}>Isi Word sudah dirapikan ke format baku. Periksa kepala naskah, daftar "Yang terhormat", tanda tangan, dan pantun sebelum menyimpan.</span>
                <button type="button" onClick={() => setWordAsli(true)} style={{ padding: "8px 12px", borderRadius: 9, border: "1.5px solid #A5B4FC", background: "white", color: "#4338CA", fontWeight: 800, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>📝 Lihat Word asli</button>
              </div>
            )}
            {draf && (
              <div style={{ ...kartu, background: "#F0FDF4", borderColor: "#86EFAC", fontSize: 13, color: "#166534", lineHeight: 1.5 }}>
                Ada suntingan yang belum disimpan dari {jamDraf(draf.at)}.
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button type="button" onClick={pulihkan} style={{ flex: 1, minHeight: 38, borderRadius: 9, border: "none", background: "#16A34A", color: "white", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Lanjutkan suntingan itu</button>
                  <button type="button" onClick={buangDraf} style={{ flex: 1, minHeight: 38, borderRadius: 9, border: "1.5px solid #86EFAC", background: "white", color: "#166534", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Buang</button>
                </div>
              </div>
            )}

            <div style={kartu}>
              <div style={{ fontSize: 11, fontWeight: 800, color: UNGU, letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 }}>Kepala naskah</div>
              <label style={label} htmlFor="nsk-judul">Nama acara (satu baris per baris cetak)</label>
              <textarea id="nsk-judul" value={judulTeks} onChange={ubah(setJudulTeks)} rows={Math.max(2, judulTeks.split("\n").length)}
                style={{ ...kotak, textTransform: "uppercase", fontWeight: 700, resize: "vertical", lineHeight: 1.4 }} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10, marginTop: 10 }}>
                <div><label style={label} htmlFor="nsk-waktu">Hari, tanggal | pukul</label><input id="nsk-waktu" value={waktu} onChange={ubah(setWaktu)} style={kotak} /></div>
                <div><label style={label} htmlFor="nsk-tempat">Tempat</label><input id="nsk-tempat" value={tempat} onChange={ubah(setTempat)} style={kotak} /></div>
              </div>
            </div>

            <div style={{ ...kartu, padding: 0, overflow: "hidden" }}>
              <div style={{ position: "sticky", top: 0, zIndex: 2, background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", padding: 8, display: "flex", gap: 6, overflowX: "auto" }}>
                <Tombol judul="Tebal" aktif={ed && ed.isActive("bold")} onClick={() => ed && ed.chain().focus().toggleBold().run()}><b>B</b></Tombol>
                <Tombol judul="Miring" aktif={ed && ed.isActive("italic")} onClick={() => ed && ed.chain().focus().toggleItalic().run()}><i>I</i></Tombol>
                <Tombol judul="Garis bawah" aktif={ed && ed.isActive("underline")} onClick={() => ed && ed.chain().focus().toggleUnderline().run()}><u>U</u></Tombol>
                <Tombol judul="Sapaan selingan (tebal-miring)" aktif={sapaanAktif} onClick={sapaan} lebar={78}><b><i>Sapaan</i></b></Tombol>
                <Tombol judul="Daftar bernomor (Yang terhormat)" aktif={ed && ed.isActive("orderedList")} onClick={() => ed && ed.chain().focus().toggleOrderedList().run()} lebar={62}>1. ☰</Tombol>
                <Tombol judul="Urungkan" onClick={() => ed && ed.chain().focus().undo().run()}>↶</Tombol>
                <Tombol judul="Ulangi" onClick={() => ed && ed.chain().focus().redo().run()}>↷</Tombol>
              </div>
              <div style={{ padding: "14px 14px 18px" }}>
                <div style={{ fontSize: 12, color: "#64748B", marginBottom: 10, lineHeight: 1.5 }}>Setiap paragraf menjadi satu poin (•). Tekan Enter untuk poin baru. Tebal-miring dipakai untuk sapaan selingan.</div>
                <EditorContent editor={editor} className="editor-naskah" />
              </div>
            </div>

            <div style={kartu}>
              <div style={{ fontSize: 11, fontWeight: 800, color: UNGU, letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 }}>Penanda tangan (sisi kanan)</div>
              <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
                {Object.entries({ walikota: "Wali Kota", wakilwalikota: "Wakil Wali Kota" }).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => { kotor.current = true; setTtd({ ...PENANDA_TANGAN[k] }); }}
                    style={{ padding: "7px 12px", borderRadius: 999, border: "1.5px solid " + (ttd.jabatan === PENANDA_TANGAN[k].jabatan ? "#A78BFA" : "#E2E8F0"), background: ttd.jabatan === PENANDA_TANGAN[k].jabatan ? "#EDE9FE" : "white", color: "#4C1D95", fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>{l}</button>
                ))}
              </div>
              <label style={label} htmlFor="nsk-jab">Jabatan</label>
              <input id="nsk-jab" value={ttd.jabatan} onChange={ubah((v) => setTtd((t) => ({ ...t, jabatan: v })))} style={{ ...kotak, fontWeight: 700 }} />
              <label style={{ ...label, marginTop: 10 }} htmlFor="nsk-nama">Nama</label>
              <input id="nsk-nama" value={ttd.nama} onChange={ubah((v) => setTtd((t) => ({ ...t, nama: v })))} style={{ ...kotak, fontWeight: 700 }} />
            </div>

            <div style={kartu}>
              <div style={{ fontSize: 11, fontWeight: 800, color: UNGU, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>Pantun (halaman terpisah)</div>
              <div style={{ fontSize: 12, color: "#64748B", marginBottom: 8 }}>Satu baris per baris pantun; pisahkan bait dengan satu baris kosong. Kosongkan bila tidak ada pantun.</div>
              <textarea value={pantunTeks} onChange={ubah(setPantunTeks)} rows={8} aria-label="Pantun"
                style={{ ...kotak, fontStyle: "italic", lineHeight: 1.6, resize: "vertical", fontFamily: "Arial, Helvetica, sans-serif" }} />
            </div>
          </div>
        </div>
      </div>

      {status === "siap" && (
        <div style={{ background: "white", borderTop: "1px solid #E2E8F0", padding: "10px 12px", paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}>
          {pesanGalat && <div role="alert" style={{ maxWidth: 680, margin: "0 auto 8px", color: "#B91C1C", fontSize: 13 }}>{pesanGalat}</div>}
          <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", gap: 8 }}>
            <button type="button" onClick={lihatPdf} disabled={!!sibuk}
              style={{ flex: 1, minHeight: 46, borderRadius: 11, border: "1.5px solid #C4B5FD", background: "white", color: UNGU, fontWeight: 800, fontSize: 14, cursor: sibuk ? "default" : "pointer", fontFamily: "inherit" }}>
              {sibuk === "pratinjau" ? "Menyiapkan…" : "👁 Pratinjau"}
            </button>
            <button type="button" onClick={simpan} disabled={!!sibuk}
              style={{ flex: 1.4, minHeight: 46, borderRadius: 11, border: "none", background: sibuk ? "#94A3B8" : "linear-gradient(135deg,#7C3AED,#6D28D9)", color: "white", fontWeight: 800, fontSize: 14, cursor: sibuk ? "default" : "pointer", fontFamily: "inherit" }}>
              {sibuk === "simpan" ? "Menyimpan…" : peran === "pemeriksa" ? "💾 Simpan suntingan" : "💾 Simpan naskah"}
            </button>
          </div>
        </div>
      )}

      {pratinjau && <PembacaBerkas url={pratinjau} nama={"pratinjau-naskah.pdf"} jenis="pdf" judul="Pratinjau Format Baku" subjudul={ev.namaAcara} unduh={false} showT={showT} onTutup={() => setPratinjau(null)} />}
      {wordAsli && sumber.docx && <LayarWord sumber={sumber.docx} nama={(sumber.docx && sumber.docx.name) || "naskah-asli.docx"} judul="Word Asli" subjudul={ev.namaAcara} onTutup={() => setWordAsli(false)} />}

      <style>{`
        .editor-naskah .naskah-isi,.editor-naskah .naskah-isi *{font-family:Arial,Helvetica,"Liberation Sans",sans-serif}
        .editor-naskah .naskah-isi{outline:none;min-height:42vh;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.85;color:#0F172A;caret-color:${UNGU}}
        .editor-naskah .naskah-isi>p{position:relative;padding-left:22px;margin:0 0 8px;text-align:left;min-height:1.85em}
        @media (min-width:560px){.editor-naskah .naskah-isi>p{text-align:justify}}
        .editor-naskah .naskah-isi>p::before{content:"•";position:absolute;left:3px;top:0}
        .editor-naskah .naskah-isi ol{margin:0 0 12px;padding-left:56px;line-height:1.55;list-style:decimal outside}
        .editor-naskah .naskah-isi ol li{margin:0 0 4px;padding-left:4px;display:list-item}
        .editor-naskah .naskah-isi ol li p{margin:0;text-align:left}
        .editor-naskah .naskah-isi p.is-empty::before{content:"•"}
      `}</style>
    </div>,
    document.body
  );
}
