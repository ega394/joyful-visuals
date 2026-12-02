/**
 * naskahEditor.js — jembatan antara editor naskah di aplikasi (TipTap) dan
 * naskah terstruktur format baku yang dicetak peladen (api/_naskahBaku.js).
 *
 *   keTiptap(naskah)        naskah → dokumen editor
 *   dariTiptap(doc)         dokumen editor → daftar blok naskah
 *   naskahBaru(ev)          kerangka naskah baru dari data agenda
 *   pecahJudul, waktuNaskah, salamWaktu, penandaTanganBawaan
 *   pantunKeTeks / pantunDariTeks
 *   imporWord(berkas), cetakNaskah(naskah, ev)   pemanggil /api/sambutan
 *
 * Bentuk naskah dijelaskan di api/_naskahBaku.js. Di editor, SETIAP paragraf
 * adalah satu poin (•); daftar bernomor dipakai untuk "Yang terhormat".
 */

export const VERSI_NASKAH = 1;

// Penanda tangan bawaan; dapat diubah di editor.
export const PENANDA_TANGAN = {
  walikota: { jabatan: "WALI KOTA TARAKAN,", nama: "dr. H. KHAIRUL, M.Kes." },
  wakilwalikota: { jabatan: "WAKIL WALI KOTA TARAKAN,", nama: "IBNU SAUD IS" },
};

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Pecah nama acara (kapital) menjadi baris ≤ maks karakter tanpa memotong kata. */
export function pecahJudul(nama, maks = 40) {
  const kata = String(nama || "").toUpperCase().replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const baris = [];
  let kini = "";
  for (const k of kata) {
    if (kini && (kini + " " + k).length > maks) { baris.push(kini); kini = k; } else kini = kini ? kini + " " + k : k;
  }
  if (kini) baris.push(kini);
  // hindari kata yatim di baris terakhir: pindahkan satu kata dari baris sebelumnya
  if (baris.length > 1 && !baris[baris.length - 1].includes(" ")) {
    const seb = baris[baris.length - 2].split(" ");
    if (seb.length > 1) { const pindah = seb.pop(); baris[baris.length - 2] = seb.join(" "); baris[baris.length - 1] = pindah + " " + baris[baris.length - 1]; }
  }
  return baris.slice(0, 4);
}

/** "Selasa, 6 Oktober 2026  |  Pukul 14.00 WITA" */
export function waktuNaskah(tanggal, jam) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggal || ""));
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const tgl = `${HARI[d.getUTCDay()]}, ${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}`;
  return jam ? `${tgl}  |  Pukul ${String(jam).slice(0, 5).replace(":", ".")} WITA` : tgl;
}

/** selamat pagi/siang/sore/malam menurut jam acara. */
export function salamWaktu(jam) {
  const h = parseInt(String(jam || "09").slice(0, 2), 10);
  if (h < 11) return "selamat pagi";
  if (h < 15) return "selamat siang";
  if (h < 18) return "selamat sore";
  return "selamat malam";
}

/** Penanda tangan menurut pimpinan yang hadir pada agenda. */
export function penandaTanganBawaan(ev) {
  const untuk = (ev && ev.untukPimpinan) || [];
  const wkHadir = untuk.includes("walikota") && !(ev && ev.delegasiKeWWK) && !(ev && ev.statusWK === "diwakilkan");
  if (!wkHadir && (untuk.includes("wakilwalikota") || (ev && ev.delegasiKeWWK))) return { ...PENANDA_TANGAN.wakilwalikota };
  return { ...PENANDA_TANGAN.walikota };
}

const p = (...r) => ({ j: "p", r: r.map((x) => (typeof x === "string" ? { t: x } : x)) });

/** Kerangka naskah baru dalam format baku, diisi dari data agenda. */
export function naskahBaru(ev = {}) {
  return {
    v: VERSI_NASKAH,
    judul: pecahJudul(ev.namaAcara),
    waktu: waktuNaskah(ev.tanggal, ev.jam),
    tempat: String(ev.lokasi || ""),
    blok: [
      p({ t: "Assalamu’alaikum Warahmatullahi Wabarakatuh,", i: 1 }, ` ${salamWaktu(ev.jam)} dan salam sejahtera bagi kita semua.`),
      p({ t: "Yang terhormat:", b: 1 }),
      { j: "daftar", butir: [[{ t: "…;" }], [{ t: "Hadirin dan tamu undangan yang berbahagia." }]] },
      p("Pertama-tama, marilah kita panjatkan puji dan syukur ke hadirat Allah SWT, karena atas rahmat dan karunia-Nya kita dapat berkumpul di tempat ini dalam keadaan sehat walafiat."),
      p("…"),
      p({ t: "Wassalamu’alaikum Warahmatullahi Wabarakatuh,", i: 1 }, " dan salam sejahtera untuk kita semua."),
    ],
    ttd: penandaTanganBawaan(ev),
    pantun: [],
  };
}

// ── TipTap ↔ naskah ───────────────────────────────────────────────────────
const tandaKe = (r) => [r.b && { type: "bold" }, r.i && { type: "italic" }, r.u && { type: "underline" }].filter(Boolean);
const keTeks = (runs) => (runs || []).filter((r) => r && r.t).map((r) => {
  const marks = tandaKe(r);
  return marks.length ? { type: "text", text: r.t, marks } : { type: "text", text: r.t };
});

/** Naskah → dokumen TipTap (hanya isi; kepala, tanda tangan, pantun di kolom terpisah). */
export function keTiptap(naskah) {
  const isi = [];
  for (const b of (naskah && naskah.blok) || []) {
    if (b.j === "daftar") {
      isi.push({ type: "orderedList", content: (b.butir || []).map((r) => ({ type: "listItem", content: [{ type: "paragraph", content: keTeks(r) }] })) });
    } else isi.push({ type: "paragraph", content: keTeks(b.r) });
  }
  if (!isi.length) isi.push({ type: "paragraph" });
  return { type: "doc", content: isi.map((n) => (n.content && !n.content.length ? { type: n.type } : n)) };
}

function runsDari(node) {
  const out = [];
  const jalan = (n) => {
    if (!n) return;
    if (n.type === "text") {
      const m = (n.marks || []).map((x) => x.type);
      out.push({ t: n.text || "", ...(m.includes("bold") ? { b: 1 } : {}), ...(m.includes("italic") ? { i: 1 } : {}), ...(m.includes("underline") ? { u: 1 } : {}) });
    } else if (n.type === "hardBreak") out.push({ t: " " });
    else (n.content || []).forEach(jalan);
  };
  (node.content || []).forEach(jalan);
  return out;
}

/** Dokumen TipTap → blok naskah. Paragraf kosong dibuang; daftar berpoin menjadi poin. */
export function dariTiptap(doc) {
  const blok = [];
  const tambahP = (node) => { const r = runsDari(node); if (r.some((x) => x.t.trim())) blok.push({ j: "p", r }); };
  for (const n of (doc && doc.content) || []) {
    if (n.type === "orderedList") {
      const butir = (n.content || []).map((li) => {
        const r = [];
        (li.content || []).forEach((c, k) => { if (k && r.length) r.push({ t: " " }); r.push(...runsDari(c)); });
        return r;
      }).filter((r) => r.some((x) => x.t.trim()));
      if (butir.length) blok.push({ j: "daftar", butir });
    } else if (n.type === "bulletList") {
      (n.content || []).forEach((li) => (li.content || []).forEach(tambahP));
    } else tambahP(n);
  }
  return blok;
}

/** Pantun ↔ teks: bait dipisah baris kosong. */
export const pantunKeTeks = (pantun) => (pantun || []).map((b) => b.join("\n")).join("\n\n");
export function pantunDariTeks(teks) {
  return String(teks || "").split(/\n\s*\n/).map((b) => b.split("\n").map((x) => x.trim()).filter(Boolean)).filter((b) => b.length);
}

/** Naskah lengkap dari kolom-kolom editor. */
export function rakitNaskah({ judulTeks, waktu, tempat, doc, ttd, pantunTeks }) {
  return {
    v: VERSI_NASKAH,
    judul: String(judulTeks || "").split("\n").map((x) => x.trim().toUpperCase()).filter(Boolean).slice(0, 4),
    waktu: String(waktu || "").trim(),
    tempat: String(tempat || "").trim(),
    blok: dariTiptap(doc),
    ttd: { jabatan: String((ttd && ttd.jabatan) || "").trim(), nama: String((ttd && ttd.nama) || "").trim() },
    pantun: pantunDariTeks(pantunTeks),
  };
}

/** Isi naskah masih kerangka (ada "…")? */
export const masihKerangka = (naskah) => ((naskah && naskah.blok) || []).some((b) =>
  b.j === "daftar" ? b.butir.some((r) => r.map((x) => x.t).join("").trim() === "…;") : b.r.map((x) => x.t).join("").trim() === "…");

// ── Peladen ───────────────────────────────────────────────────────────────
async function keBase64(berkas) {
  const buf = await berkas.arrayBuffer();
  let s = "";
  const b = new Uint8Array(buf);
  for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode.apply(null, b.subarray(k, k + 0x8000));
  return btoa(s);
}
async function panggil(isi) {
  const r = await fetch("/api/sambutan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isi) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Peladen naskah tidak menjawab (kode " + r.status + ").");
  return d;
}

/** Word (File/Blob/URL) → naskah terstruktur. */
export async function imporWord(sumber) {
  let berkas = sumber;
  if (typeof sumber === "string") {
    const r = await fetch(sumber);
    if (!r.ok) throw new Error("Berkas Word tidak terbuka (kode " + r.status + ").");
    berkas = await r.blob();
  }
  const d = await panggil({ aksi: "impor", docxBase64: await keBase64(berkas) });
  return d.naskah;
}

/** Cetak naskah → { pdfBase64, docxBase64, fileName, naskah } (naskah sudah dirapikan peladen). */
export async function cetakNaskah(naskah, ev = {}) {
  return panggil({ aksi: "cetak", naskah, namaAcara: ev.namaAcara || "", tanggal: ev.tanggal || "" });
}

/** base64 → Blob */
export function blobDari(b64, type) {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k);
  return new Blob([u], { type });
}
