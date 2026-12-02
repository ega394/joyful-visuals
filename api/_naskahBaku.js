// api/_naskahBaku.js — naskah sambutan terstruktur dalam FORMAT BAKU Prokopim.
//
// Berawalan garis bawah sehingga tidak dihitung sebagai fungsi Vercel. CommonJS
// (lihat scripts/cek-api.mjs). Dipakai api/sambutan.js untuk:
//   imporHtml(html)          hasil mammoth (Word) → naskah terstruktur
//   rapikan(naskah)          validasi & batasi isian dari klien
//   cetakPdf(naskah)         → Uint8Array PDF
//   cetakDocx(naskah)        → Buffer DOCX
//
// Bentuk naskah (versi 1), disimpan sebagai JSON di penyimpanan:
//   { v: 1,
//     judul:  ["BARIS 1 NAMA ACARA", ...],      kepala naskah, kapital
//     waktu:  "Selasa, 6 Oktober 2026  |  Pukul 14.00 WITA",
//     tempat: "Taman Kota Baru",
//     blok:   [ { j: "p", r: [Run] },            satu poin (•)
//               { j: "daftar", butir: [[Run]] } ],  daftar bernomor (mis. "Yang terhormat")
//     ttd:    { jabatan: "WALI KOTA TARAKAN,", nama: "dr. H. KHAIRUL, M.Kes." },
//     pantun: [["baris", "baris", "baris", "baris"], ...] }
//   Run = { t: "teks", b?: 1, i?: 1, u?: 1 }
//
// Format baku (kertas pointer 6,5 × 8,5 inci, Arial 14, spasi ganda, poin •,
// tanda tangan di sisi kanan, pantun di halaman sendiri) mengikuti pedoman
// pointer sambutan Wali Kota Tarakan. PDF memakai Helvetica, yang ukuran
// hurufnya sama dengan Arial; DOCX memakai Arial.

"use strict";

const BATAS = { total: 60000, judul: 4, teksJudul: 90, waktu: 140, tempat: 220, blok: 400, run: 60, teksRun: 4000, butir: 60, ttd: 90, bait: 20, baris: 8, teksBaris: 160 };

// ── Teks ──────────────────────────────────────────────────────────────────
const bersihTeks = (t, maks) => String(t == null ? "" : t)
  .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "")
  .replace(/\s+/g, " ")
  .slice(0, maks);

function rapikanRun(r) {
  const t = bersihTeks(r && r.t, BATAS.teksRun);
  if (!t) return null;
  const o = { t };
  if (r.b) o.b = 1; if (r.i) o.i = 1; if (r.u) o.u = 1;
  return o;
}
function rapikanRuns(rs) {
  const out = [];
  for (const r of (Array.isArray(rs) ? rs : []).slice(0, BATAS.run)) {
    const x = rapikanRun(r); if (!x) continue;
    const akhir = out[out.length - 1];
    // gabungkan run bergaya sama agar ringkas
    if (akhir && !!akhir.b === !!x.b && !!akhir.i === !!x.i && !!akhir.u === !!x.u) akhir.t += x.t;
    else out.push(x);
  }
  // pangkas spasi di awal dan akhir paragraf
  if (out.length) { out[0].t = out[0].t.replace(/^\s+/, ""); out[out.length - 1].t = out[out.length - 1].t.replace(/\s+$/, ""); }
  return out.filter((r) => r.t);
}
const teksRuns = (rs) => (rs || []).map((r) => r.t).join("");

/** Validasi & batasi naskah dari klien. Selalu mengembalikan naskah yang sah. */
function rapikan(n) {
  n = n && typeof n === "object" ? n : {};
  const blok = [];
  let sisa = BATAS.total;       // batas panjang seluruh isi (sambutan biasa < 15.000 karakter)
  for (const b of (Array.isArray(n.blok) ? n.blok : []).slice(0, BATAS.blok)) {
    if (sisa <= 0) break;
    if (b && b.j === "daftar") {
      const butir = (Array.isArray(b.butir) ? b.butir : []).slice(0, BATAS.butir).map(rapikanRuns).filter((x) => x.length);
      if (butir.length) { blok.push({ j: "daftar", butir }); sisa -= butir.reduce((a, r) => a + teksRuns(r).length, 0); }
    } else if (b) {
      const r = rapikanRuns(b.r);
      if (r.length) { blok.push({ j: "p", r }); sisa -= teksRuns(r).length; }
    }
  }
  const ttd = n.ttd && typeof n.ttd === "object" ? n.ttd : {};
  return {
    v: 1,
    judul: (Array.isArray(n.judul) ? n.judul : []).map((x) => bersihTeks(x, BATAS.teksJudul).trim()).filter(Boolean).slice(0, BATAS.judul),
    waktu: bersihTeks(n.waktu, BATAS.waktu).trim(),
    tempat: bersihTeks(n.tempat, BATAS.tempat).trim(),
    blok,
    ttd: { jabatan: bersihTeks(ttd.jabatan, BATAS.ttd).trim(), nama: bersihTeks(ttd.nama, BATAS.ttd).trim() },
    pantun: (Array.isArray(n.pantun) ? n.pantun : []).slice(0, BATAS.bait)
      .map((bait) => (Array.isArray(bait) ? bait : []).slice(0, BATAS.baris).map((x) => bersihTeks(x, BATAS.teksBaris).trim()).filter(Boolean))
      .filter((b) => b.length),
  };
}

// ── Impor dari HTML mammoth ───────────────────────────────────────────────
const ENTITAS = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const urai = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; }
  return ENTITAS[e.toLowerCase()] ?? m;
});

/**
 * Urai HTML mammoth menjadi butir-butir: { jenis: "p"|"ol"|"ul"|"h", r: [Run] }.
 * Hanya tag yang dihasilkan mammoth yang dikenali; sisanya diabaikan.
 */
function butirHtml(html) {
  const hasil = [];
  const gaya = { b: 0, i: 0, u: 0 };
  const daftar = [];           // tumpukan "ol" | "ul"
  let kini = null;             // butir yang sedang diisi
  const mulai = (jenis) => { tutup(); kini = { jenis, r: [] }; };
  const tutup = () => { if (kini) { hasil.push(kini); kini = null; } };
  const re = /<(\/?)([a-z0-9]+)[^>]*?(\/?)>|([^<]+)/gi;
  let m;
  while ((m = re.exec(String(html || "")))) {
    if (m[4] != null) {
      const t = urai(m[4]);
      if (!t) continue;
      if (!kini) { if (!t.trim()) continue; kini = { jenis: "p", r: [] }; }
      kini.r.push({ t, ...(gaya.b ? { b: 1 } : {}), ...(gaya.i ? { i: 1 } : {}), ...(gaya.u ? { u: 1 } : {}) });
      continue;
    }
    const tutupTag = m[1] === "/", tag = m[2].toLowerCase();
    if (tag === "strong" || tag === "b") gaya.b += tutupTag ? -1 : 1;
    else if (tag === "em" || tag === "i") gaya.i += tutupTag ? -1 : 1;
    else if (tag === "u") gaya.u += tutupTag ? -1 : 1;
    else if (tag === "ol" || tag === "ul") { if (tutupTag) daftar.pop(); else daftar.push(tag); }
    else if (tag === "li") { if (tutupTag) tutup(); else mulai(daftar[daftar.length - 1] || "ul"); }
    else if (tag === "p" || /^h[1-6]$/.test(tag) || tag === "td" || tag === "th") {
      // <p> di dalam <li> (mammoth) tetap bagian butir daftar itu
      if (kini && (kini.jenis === "ol" || kini.jenis === "ul") && daftar.length) continue;
      if (tutupTag) tutup(); else mulai(tag[0] === "h" ? "h" : "p");
    } else if (tag === "br") { if (kini) kini.r.push({ t: " " }); }
    for (const k of ["b", "i", "u"]) if (gaya[k] < 0) gaya[k] = 0;
  }
  tutup();
  return hasil.map((x) => ({ jenis: x.jenis, r: rapikanRuns(x.r.map((r) => ({ ...r, t: r.t.replace(/\s+/g, " ") }))) }));
}

const POLA_SALAM = /^(assalamu|salam sejahtera|om swastiastu|shalom|namo buddhaya|selamat (pagi|siang|sore|malam)|yang terhormat|yth)/i;
const POLA_WAKTU = /(pukul|wita|wib|wit\b|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)/i;
const LABEL_KEPALA = /^(pointer|naskah)?\s*sambutan$|^pointer sambutan|^pada$/i;
const PELURU = /^\s*[•\-–▪◦●○■□➢➤►*]\s*/;

/** HTML mammoth → naskah terstruktur (perlu diperiksa penyusun di editor). */
function imporHtml(html) {
  let butir = butirHtml(html).filter((b) => b.r.length || b.jenis === "p");

  // ── pantun: semua yang sesudah judul "PANTUN" ──
  let pantun = [];
  const iPantun = butir.findIndex((b) => /^pantun\s*:?$/i.test(teksRuns(b.r).trim()));
  if (iPantun >= 0) {
    let bait = [];
    for (const b of butir.slice(iPantun + 1)) {
      const t = teksRuns(b.r).trim();
      if (!t) { if (bait.length) pantun.push(bait); bait = []; continue; }
      bait.push(t);
      if (bait.length === 4 && !butir.some((x) => !teksRuns(x.r).trim())) { pantun.push(bait); bait = []; }
    }
    if (bait.length) pantun.push(bait);
    butir = butir.slice(0, iPantun);
  }
  butir = butir.filter((b) => teksRuns(b.r).trim());

  // ── kepala naskah: sebelum salam pembuka (paling jauh 12 baris pertama) ──
  let judul = [], waktu = "", tempat = "", jabatanKepala = "";
  const iSalam = butir.findIndex((b, i) => i < 12 && POLA_SALAM.test(teksRuns(b.r).replace(PELURU, "").trim()));
  if (iSalam > 0) {
    const kepala = butir.slice(0, iSalam).map((b) => teksRuns(b.r).trim());
    const iWaktu = kepala.findIndex((t) => POLA_WAKTU.test(t) && /\d/.test(t));
    const iPada = kepala.findIndex((t) => /^pada$/i.test(t));
    kepala.forEach((t, i) => {
      if (i === iWaktu) { waktu = t; return; }
      if (iWaktu >= 0 && i === iWaktu + 1) { tempat = t; return; }
      if (LABEL_KEPALA.test(t)) return;
      if (iPada >= 0 ? i < iPada : /^(wakil )?wali kota|^sekretaris daerah|^asisten/i.test(t)) { if (!jabatanKepala) jabatanKepala = t; return; }
      if (iWaktu < 0 || i < iWaktu) judul.push(t);
      else if (!tempat) tempat = t;
    });
    butir = butir.slice(iSalam);
  }

  // ── tanda tangan: baris pendek sesudah Wassalam ──
  let ttd = { jabatan: "", nama: "" };
  let iWas = -1;
  butir.forEach((b, i) => { if (/^wassalamu|^om shanti|^salam sejahtera untuk kita/i.test(teksRuns(b.r).replace(PELURU, "").trim())) iWas = i; });
  if (iWas >= 0 && iWas < butir.length - 1) {
    const ekor = butir.slice(iWas + 1).map((b) => teksRuns(b.r).trim());
    if (ekor.length <= 4 && ekor.every((t) => t.length <= 70)) {
      ttd = { jabatan: ekor[0], nama: ekor.length > 1 ? ekor[ekor.length - 1] : "" };
      butir = butir.slice(0, iWas + 1);
    }
  }
  if (!ttd.jabatan && jabatanKepala) ttd.jabatan = jabatanKepala.replace(/,?$/, ",");

  // ── isi: daftar bernomor berurutan → satu blok daftar; selebihnya poin ──
  // Nomor yang diketik manual ("1. …", "2) …") pada ≥ 2 paragraf berurutan juga
  // dianggap daftar bernomor.
  const NOMOR = /^\s*\d{1,2}[.)]\s+/;
  const bernomor = (k) => butir[k] && butir[k].jenis !== "ol" && NOMOR.test(teksRuns(butir[k].r));
  const blok = [];
  for (let k = 0; k < butir.length; k++) {
    const b = butir[k];
    const manual = bernomor(k) && (bernomor(k - 1) || bernomor(k + 1));
    const r = b.r.map((x, j) => (j === 0 ? { ...x, t: x.t.replace(manual ? NOMOR : PELURU, "") } : x));
    if (b.jenis === "ol" || manual) {
      const akhir = blok[blok.length - 1];
      if (akhir && akhir.j === "daftar") akhir.butir.push(r); else blok.push({ j: "daftar", butir: [r] });
    } else blok.push({ j: "p", r });
  }
  return rapikan({ judul, waktu, tempat, blok, ttd, pantun });
}

// ── Aturan tata letak bersama PDF & DOCX ──────────────────────────────────
const sapaan = (b) => b.j === "p" && b.r.length > 0 && b.r.every((r) => r.b && r.i) && teksRuns(b.r).length <= 80;
const wassalam = (b) => b.j === "p" && /^wassalamu|^om shanti/i.test(teksRuns(b.r).trim());
const jabatanKepala = (n) => (n.ttd.jabatan || "WALI KOTA TARAKAN").replace(/,\s*$/, "").toUpperCase();

// ── PDF ───────────────────────────────────────────────────────────────────
const PT = (tw) => tw / 20;                       // twip → pt
const HAL = { w: 468, h: 612 };                   // 6,5 × 8,5 inci
const MARGIN = { atas: PT(800), kanan: PT(860), bawah: PT(1150), kiri: PT(1080), kaki: PT(430) };
const LEBAR = HAL.w - MARGIN.kiri - MARGIN.kanan;
const TUNGGAL = 1.15;                              // tinggi baris tunggal Arial ≈ 1,15 × ukuran
// Jarak baris dikunci TEPAT (line/20 pt) di PDF maupun DOCX (lineRule "exact"),
// sama dengan cara LibreOffice mencetak pointer format baku selama ini, sehingga
// PDF, Word, dan cetakan lama tampil sama. Tanpa `line`: baris tunggal.
const tinggiBaris = (ukuran, line) => (line ? line / 20 : ukuran * TUNGGAL);

// Karakter di luar WinAnsi (huruf standar PDF) diganti padanan terdekat.
const WINANSI_LEBIH = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
function amankan(t) {
  let o = "";
  for (const ch of String(t)) {
    const c = ch.codePointAt(0);
    if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WINANSI_LEBIH.includes(ch)) { o += ch; continue; }
    if (c === 0x2009 || c === 0x202f || c === 0x200a) { o += " "; continue; }
    if (c === 0x2010 || c === 0x2011 || c === 0x2012) { o += "-"; continue; }
    if (c === 0x2032) { o += "'"; continue; }
    const dasar = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    o += /^[\x20-\x7e]+$/.test(dasar) ? dasar : "";
  }
  return o;
}

async function cetakPdf(naskah, meta = {}) {
  const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
  const n = rapikan(naskah);
  const doc = await PDFDocument.create();
  doc.setTitle(meta.judul || "Pointer Sambutan");
  doc.setAuthor(meta.bagian || "Bagian Protokol dan Komunikasi Pimpinan");
  doc.setCreator("Prokopim Hibot");
  const F = {
    r: await doc.embedFont(StandardFonts.Helvetica), b: await doc.embedFont(StandardFonts.HelveticaBold),
    i: await doc.embedFont(StandardFonts.HelveticaOblique), bi: await doc.embedFont(StandardFonts.HelveticaBoldOblique),
  };
  const fontRun = (r) => (r.b && r.i ? F.bi : r.b ? F.b : r.i ? F.i : F.r);
  const HITAM = rgb(0, 0, 0), ABU = rgb(0.33, 0.33, 0.33);

  let hal, y;
  const halamanBaru = () => { hal = doc.addPage([HAL.w, HAL.h]); y = HAL.h - MARGIN.atas; };
  const batasBawah = MARGIN.bawah;
  halamanBaru();

  // Pecah runs menjadi baris-baris: [{ kata: [{t, r, w}], lebar }]
  function bariskan(runs, ukuran, lebarMaks) {
    const token = [];
    for (const r of runs) {
      const f = fontRun(r);
      for (const bagian of amankan(r.t).split(/(\s+)/)) {
        if (!bagian) continue;
        if (/^\s+$/.test(bagian)) { token.push({ spasi: true, r, w: f.widthOfTextAtSize(" ", ukuran) }); continue; }
        token.push({ t: bagian, r, w: f.widthOfTextAtSize(bagian, ukuran) });
      }
    }
    const baris = [];
    let kini = [], lebar = 0;
    const dorong = () => {
      while (kini.length && kini[kini.length - 1].spasi) { lebar -= kini[kini.length - 1].w; kini.pop(); }
      if (kini.length) baris.push({ isi: kini, lebar });
      kini = []; lebar = 0;
    };
    for (const tk of token) {
      if (tk.spasi) { if (kini.length) { kini.push(tk); lebar += tk.w; } continue; }
      // kata yang lebih lebar dari baris dipotong paksa
      if (tk.w > lebarMaks) {
        const f = fontRun(tk.r); let sisa = tk.t;
        while (sisa) {
          let k = sisa.length;
          while (k > 1 && f.widthOfTextAtSize(sisa.slice(0, k), ukuran) > lebarMaks - lebar) k--;
          if (k <= 1 && kini.length) { dorong(); continue; }
          const pot = sisa.slice(0, Math.max(1, k));
          kini.push({ t: pot, r: tk.r, w: f.widthOfTextAtSize(pot, ukuran) }); lebar += kini[kini.length - 1].w;
          sisa = sisa.slice(pot.length);
          if (sisa) dorong();
        }
        continue;
      }
      if (lebar + tk.w > lebarMaks && kini.length) dorong();
      kini.push(tk); lebar += tk.w;
    }
    dorong();
    return baris.length ? baris : [{ isi: [], lebar: 0 }];
  }

  function gambarBaris(b, x, yDasar, ukuran, lebarMaks, rata) {
    const jumlahSpasi = b.isi.filter((t) => t.spasi).length;
    const tambah = rata === "kiri-kanan" && jumlahSpasi ? (lebarMaks - b.lebar) / jumlahSpasi : 0;
    let cx = rata === "tengah" ? x + (lebarMaks - b.lebar) / 2 : rata === "kanan" ? x + lebarMaks - b.lebar : x;
    for (const tk of b.isi) {
      const w = tk.w + (tk.spasi ? tambah : 0);
      if (!tk.spasi) hal.drawText(tk.t, { x: cx, y: yDasar, size: ukuran, font: fontRun(tk.r), color: HITAM });
      if (tk.r.u) hal.drawLine({ start: { x: cx, y: yDasar - ukuran * 0.12 }, end: { x: cx + w, y: yDasar - ukuran * 0.12 }, thickness: ukuran * 0.06, color: HITAM });
      cx += w;
    }
  }

  // Satu paragraf siap gambar: { baris, lh, ukuran, x, lebar, rata, sesudah, sebelum, peluru, simpan }.
  // Seperti LibreOffice/Word pada jarak baris tepat, teks duduk di dasar baris:
  // garis dasar = dasar baris + descent; sisa tinggi berada di atas teks.
  function tinggiPar(p) { return (p.sebelum || 0) + p.baris.length * p.lh + (p.sesudah || 0); }
  function gambarPar(p, pecahBoleh = true) {
    y -= p.sebelum || 0;
    p.baris.forEach((b, k) => {
      if (pecahBoleh && y - p.lh < batasBawah) halamanBaru();
      const dasar = y - p.lh + p.ukuran * 0.212;   // teks di dasar baris (descent Arial 0,212)
      if (k === 0 && p.peluru) hal.drawText(p.peluru.t, { x: p.peluru.x, y: dasar, size: p.ukuran, font: p.peluru.font || F.r, color: HITAM });
      const akhir = k === p.baris.length - 1;
      gambarBaris(b, p.x, dasar, p.ukuran, p.lebar, p.rata === "kiri-kanan" && akhir ? "kiri" : p.rata);
      y -= p.lh;
    });
    y -= p.sesudah || 0;
    if (p.garis) p.garis();
  }

  const par = (runs, o) => {
    const p = { ukuran: 14, line: 480, x: MARGIN.kiri, lebar: LEBAR, rata: "kiri", ...o };
    p.lh = tinggiBaris(p.ukuran, p.line);
    p.baris = bariskan(runs, p.ukuran, p.lebar);
    return p;
  };

  // ── kepala naskah ──
  const kepala = [];
  const tengah = (t, ukuran, tebal, sesudah = 0) => kepala.push(par([{ t, b: tebal ? 1 : 0 }], { ukuran, line: 276, rata: "tengah", sesudah }));
  tengah("POINTER SAMBUTAN", 12, true);
  tengah(jabatanKepala(n), 12, true, PT(60));
  tengah("PADA", 11.5, false, PT(60));
  const judul = n.judul.length ? n.judul : [String(meta.judul || "").toUpperCase()];
  judul.forEach((t, k) => tengah(t, 12, true, k === judul.length - 1 ? PT(80) : 0));
  if (n.waktu) tengah(n.waktu, 10.5, false);
  if (n.tempat) tengah(n.tempat, 10.5, false);
  kepala.forEach((p) => gambarPar(p));
  // garis ganda (tebal-tipis) di bawah kepala
  y -= PT(120);
  hal.drawLine({ start: { x: MARGIN.kiri, y }, end: { x: HAL.w - MARGIN.kanan, y }, thickness: 1.6, color: HITAM });
  hal.drawLine({ start: { x: MARGIN.kiri, y: y - 2.6 }, end: { x: HAL.w - MARGIN.kanan, y: y - 2.6 }, thickness: 0.5, color: HITAM });
  y -= PT(280);

  // ── isi ──
  const urutan = [];
  n.blok.forEach((b, k) => {
    const berikut = n.blok[k + 1];
    if (b.j === "daftar") {
      b.butir.forEach((r, m) => urutan.push(par(r, {
        line: 360, x: MARGIN.kiri + PT(840), lebar: LEBAR - PT(840), rata: "kiri", sesudah: PT(80),
        peluru: { t: (m + 1) + ".", x: MARGIN.kiri + PT(360) },
        simpan: m === 0 && b.butir.length > 1,
      })));
      urutan.push({ jeda: tinggiBaris(14, 200) + PT(60) });
      return;
    }
    const was = wassalam(b);
    urutan.push(par(b.r, {
      x: MARGIN.kiri + PT(360), lebar: LEBAR - PT(360), rata: "kiri-kanan",
      sesudah: was ? PT(440) : berikut && berikut.j === "daftar" ? PT(60) : PT(120),
      peluru: { t: "•", x: MARGIN.kiri },
      simpan: sapaan(b) || was || (berikut && berikut.j === "daftar"),
    }));
  });
  // tanda tangan di sisi kanan
  const xTtd = MARGIN.kiri + PT(3700), lebarTtd = HAL.w - MARGIN.kanan - xTtd;
  const ttd = [];
  if (n.ttd.jabatan) ttd.push(par([{ t: n.ttd.jabatan, b: 1 }], { line: 0, x: xTtd, lebar: lebarTtd, rata: "tengah", sesudah: n.ttd.nama ? PT(600) : 0 }));
  if (n.ttd.nama) ttd.push(par([{ t: n.ttd.nama, b: 1 }], { line: 0, x: xTtd, lebar: lebarTtd, rata: "tengah" }));

  // keepNext: paragraf "simpan" tidak boleh terpisah dari baris pertama paragraf sesudahnya
  const semua = [...urutan, ...(ttd.length ? [{ kelompokTtd: ttd }] : [])];
  semua.forEach((p, k) => {
    if (p.jeda) { y -= p.jeda; return; }
    if (p.kelompokTtd) {
      const t = p.kelompokTtd.reduce((s, x) => s + tinggiPar(x), 0);
      if (y - t < batasBawah) halamanBaru();
      p.kelompokTtd.forEach((x) => gambarPar(x, false));
      return;
    }
    let perlu = tinggiPar(p);
    for (let j = k, q = p; q && q.simpan; ) {
      const s = semua[++j];
      if (!s || s.jeda) break;
      if (s.kelompokTtd) { perlu += s.kelompokTtd.reduce((a, x) => a + tinggiPar(x), 0); break; }
      perlu += s.simpan ? tinggiPar(s) : (s.sebelum || 0) + s.lh;
      q = s;
    }
    if (y - Math.min(perlu, HAL.h - MARGIN.atas - batasBawah) < batasBawah) halamanBaru();
    gambarPar(p);
  });

  // ── pantun di halaman baru ──
  if (n.pantun.length) {
    halamanBaru();               // jarak "sebelum" di puncak halaman diabaikan, seperti LibreOffice
    const jud = par([{ t: "PANTUN", b: 1 }], { ukuran: 15, line: 0, x: MARGIN.kiri + PT(1800), lebar: LEBAR - PT(3600), rata: "tengah" });
    gambarPar(jud);
    y -= PT(160);
    hal.drawLine({ start: { x: MARGIN.kiri + PT(1800), y }, end: { x: HAL.w - MARGIN.kanan - PT(1800), y }, thickness: 0.6, color: HITAM });
    y -= PT(360);
    n.pantun.forEach((bait, k) => {
      if (k > 0) y -= tinggiBaris(14, 440);
      const tb = bait.length * tinggiBaris(14, 440);
      if (y - tb < batasBawah) halamanBaru();
      bait.forEach((t) => gambarPar(par([{ t, i: 1 }], { line: 440, x: MARGIN.kiri + PT(720), lebar: LEBAR - PT(720) })));
    });
  }

  // nomor halaman di tengah bawah
  doc.getPages().forEach((p, k) => {
    const t = String(k + 1), w = F.r.widthOfTextAtSize(t, 10);
    p.drawText(t, { x: MARGIN.kiri + (LEBAR - w) / 2, y: MARGIN.kaki, size: 10, font: F.r, color: ABU });
  });
  return await doc.save();
}

// ── DOCX ──────────────────────────────────────────────────────────────────
async function cetakDocx(naskah, meta = {}) {
  const { Document, Packer, Paragraph, TextRun, AlignmentType, LevelFormat, Footer, PageNumber, BorderStyle, PageBreak } = require("docx");
  const n = rapikan(naskah);
  const FONT = "Arial", SZ = 28, LINE = 480;
  const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: o.size || SZ, bold: !!o.b, italics: !!o.i, underline: o.u ? {} : undefined });
  const runs = (rs) => rs.map((r) => run(r.t, r));
  const tepat = (line, lain = {}) => ({ line, lineRule: "exact", ...lain });
  const tengah = (t, o = {}) => new Paragraph({ children: [run(t, o)], alignment: AlignmentType.CENTER, spacing: tepat(276, { after: o.after ?? 0 }) });

  const isi = [];
  let nomorDaftar = 0;
  n.blok.forEach((b, k) => {
    const berikut = n.blok[k + 1];
    if (b.j === "daftar") {
      const ref = "tamu" + nomorDaftar++;
      b.butir.forEach((r) => isi.push(new Paragraph({ children: runs(r), numbering: { reference: ref, level: 0 }, alignment: AlignmentType.LEFT, spacing: tepat(360, { after: 80 }) })));
      isi.push(new Paragraph({ children: [run("")], spacing: tepat(200, { after: 60 }) }));
      return;
    }
    const was = wassalam(b);
    isi.push(new Paragraph({
      children: runs(b.r), numbering: { reference: "poin", level: 0 },
      alignment: AlignmentType.JUSTIFIED,
      spacing: tepat(LINE, { after: was ? 440 : berikut && berikut.j === "daftar" ? 60 : 120 }),
      keepNext: sapaan(b) || was || (berikut && berikut.j === "daftar"),
    }));
  });

  const ttdPar = (t, after) => new Paragraph({ children: [run(t, { b: 1 })], alignment: AlignmentType.CENTER, indent: { left: 3700 }, spacing: { after }, keepNext: after > 0 });
  const judul = n.judul.length ? n.judul : [String(meta.judul || "").toUpperCase()];
  const anak = [
    tengah("POINTER SAMBUTAN", { b: 1, size: 24 }),
    tengah(jabatanKepala(n), { b: 1, size: 24, after: 60 }),
    tengah("PADA", { size: 23, after: 60 }),
    ...judul.map((t, k) => tengah(t, { b: 1, size: 24, after: k === judul.length - 1 ? 80 : 0 })),
    ...(n.waktu ? [tengah(n.waktu, { size: 21 })] : []),
    new Paragraph({ children: [run(n.tempat || "", { size: 21 })], alignment: AlignmentType.CENTER, spacing: tepat(276, { after: 280 }),
      border: { bottom: { style: BorderStyle.THICK_THIN_SMALL_GAP, size: 18, color: "000000", space: 6 } } }),
    ...isi,
    ...(n.ttd.jabatan ? [ttdPar(n.ttd.jabatan, n.ttd.nama ? 600 : 0)] : []),
    ...(n.ttd.nama ? [ttdPar(n.ttd.nama, 0)] : []),
  ];
  if (n.pantun.length) {
    anak.push(new Paragraph({ children: [new PageBreak()] }));
    anak.push(new Paragraph({ children: [run("PANTUN", { b: 1, size: 30 })], alignment: AlignmentType.CENTER,
      spacing: { before: 600, after: 360 }, indent: { left: 1800, right: 1800 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "000000", space: 8 } } }));
    n.pantun.forEach((bait, k) => {
      if (k > 0) anak.push(new Paragraph({ children: [run("")], spacing: tepat(440, { after: 0 }) }));
      bait.forEach((t) => anak.push(new Paragraph({ children: [run(t, { i: 1 })], indent: { left: 720 }, spacing: tepat(440, { after: 0 }) })));
    });
  }

  const daftarNomor = Array.from({ length: Math.max(1, nomorDaftar) }, (_, k) => ({
    reference: "tamu" + k, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 840, hanging: 480 } }, run: { font: FONT, size: SZ } } }],
  }));
  const doc = new Document({
    creator: meta.bagian || "Bagian Protokol dan Komunikasi Pimpinan",
    title: meta.judul || "Pointer Sambutan",
    styles: { default: { document: { run: { font: FONT, size: SZ } } } },
    numbering: { config: [
      { reference: "poin", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 360, hanging: 360 } }, run: { font: FONT, size: SZ } } }] },
      ...daftarNomor,
    ] },
    sections: [{
      properties: { page: { size: { width: 9360, height: 12240 }, margin: { top: 800, right: 860, bottom: 1150, left: 1080, footer: 430 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20, color: "555555" })] })] }) },
      children: anak,
    }],
  });
  return await Packer.toBuffer(doc);
}

module.exports = { rapikan, imporHtml, butirHtml, cetakPdf, cetakDocx, amankan, BATAS };
