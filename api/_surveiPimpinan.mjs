// api/_surveiPimpinan.mjs — Survei Kepuasan Pimpinan (IKU 1).
// Berawalan garis bawah = modul, bukan fungsi Vercel (kuota 12 fungsi penuh);
// dipanggil dari api/room-booking.mjs.
//
//   GET  ?op=survei_pimpinan              → formulir pimpinan: periode terbuka + isian sendiri
//   POST ?op=survei_pimpinan              → simpan jawaban
//          • Wali Kota / Wakil Wali Kota: hanya selama formulir terbuka (1–15 Januari)
//          • Kabag (termasuk PLH) / superadmin: memasukkan kuesioner CETAK
//            { periode, responden } sejak 1 Desember tahun yang dinilai;
//            tidak menimpa isian yang dikirim pimpinan sendiri
//   GET  ?op=survei_pimpinan_hasil&tahun= → rekap (Kabag, Kasubbag, superadmin; termasuk PLH)
//   GET  ?op=survei_pimpinan_lembar&periode=&responden= → pindaian lembar asli dengan
//          tautan baca berlaku 1 jam (peran sama dengan rekap)
//   POST ?op=survei_pimpinan_lembar       → tautan unggah satu berkas (Kabag/PLH/superadmin)
//   DELETE ?op=survei_pimpinan_lembar&…&nama= → hapus satu berkas (Kabag/PLH/superadmin)
//
// Lembar memuat tanda tangan dan nilai yang tertutup, jadi disimpan di bucket
// PRIVAT `aset-ttd` (migrasi 2026-11-18) di bawah survei-pimpinan/, bukan di
// bucket undangan yang berkasnya dapat dibuka siapa pun yang memegang alamatnya.
//
// Yang diakui sebagai responden hanya pemilik akun berperan walikota /
// wakilwalikota (peran asli, bukan PLH), karena IKU 1 menilai kepuasan
// pimpinan sendiri.

import { punyaPeran, hariIniWita } from "../src/lib/plh.js";
import {
  RESPONDEN, KODE_BUTIR, SARAN, periksaJawaban, periodeTerbuka, masaBerikutnya, masaIsi, uraiPeriode, labelPeriode, kodeTahun, fmtTanggal, periksaLembar, LEMBAR_MAKS,
} from "../src/lib/surveiPimpinan.js";
import crypto from "node:crypto";
import basis from "./_basis.js";
const { fetchDB } = basis;

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY;
const H = (prefer) => ({
  "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}`,
  ...(prefer ? { Prefer: prefer } : {}),
});
async function sb(path, opsi = {}) {
  const r = await fetchDB(`${SUPA_URL}/rest/v1/${path}`, { ...opsi, headers: H(opsi.prefer) });
  if (!r.ok) throw new Error(await r.text());
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const tabelBelumAda = (e) => /PGRST205|Could not find the table/i.test(e?.message || "");
const PESAN_MIGRASI = "Survei pimpinan belum aktif — jalankan migrasi 2026-12-21_survei_pimpinan.sql.";
const KOLOM = "periode,responden,jawaban,saran,sumber,dikirim_at,diubah_at";
const PERAN_HASIL = ["kabag", "kasubbag_protokol", "kasubbag_komdokpim"];

function bersihkan(jawaban, saran) {
  const j = Object.fromEntries(KODE_BUTIR.map((k) => [k, jawaban[k]]));
  const s = Object.fromEntries(SARAN.map((x) => [x.kode, String(saran?.[x.kode] || "").trim()]));
  return { jawaban: j, saran: s };
}

async function bacaIsian(periode, responden) {
  return (await sb(`survei_pimpinan?periode=eq.${periode}&responden=eq.${responden}&select=${KOLOM}`))?.[0] || null;
}

async function simpan({ periode, responden, jawaban, saran, sumber, username, diinput_oleh }) {
  const ada = await bacaIsian(periode, responden);
  if (ada) {
    const r = await sb(`survei_pimpinan?periode=eq.${periode}&responden=eq.${responden}`, {
      method: "PATCH", prefer: "return=representation",
      body: JSON.stringify({ jawaban, saran, sumber, username, diinput_oleh, diubah_at: new Date().toISOString() }),
    });
    return r?.[0];
  }
  const r = await sb("survei_pimpinan", {
    method: "POST", prefer: "return=representation",
    body: JSON.stringify({ periode, responden, jawaban, saran, sumber, username, diinput_oleh }),
  });
  return r?.[0];
}

// ── Pindaian lembar asli ──────────────────────────────────────────
const BUCKET = "aset-ttd", BACA_DETIK = 3600;
const folderLembar = (periode, responden) => `survei-pimpinan/${uraiPeriode(periode).tahun}/${responden}`;
const NAMA_LEMBAR = /^\d{13}-[0-9a-f]{6}_[\w.-]{1,90}$/;
async function simpanan(jalur, isi, method = "POST") {
  const r = await fetchDB(`${SUPA_URL}/storage/v1/${jalur}`, { method, headers: H(), body: JSON.stringify(isi) });
  const d = await r.json().catch(() => null);
  if (r.ok) return d;
  const pesan = `${r.status} ${JSON.stringify(d).slice(0, 200)}`;
  throw Object.assign(new Error("penyimpanan: " + pesan), { tanpaBucket: /bucket not found/i.test(pesan) });
}
async function daftarLembar(folder) {
  const d = await simpanan(`object/list/${BUCKET}`, { prefix: folder, limit: 100, offset: 0, sortBy: { column: "name", order: "asc" } });
  return (d || []).filter((x) => NAMA_LEMBAR.test(x.name));
}
async function catat(u, action, target) {
  try { await sb("audit_log", { method: "POST", body: JSON.stringify({ actor: u.username, action, target }) }); }
  catch (e) { console.error("[survei_pimpinan] audit:", e?.message || e); }
}

async function tanganiLembar(req, res, u, lengkap) {
  const bolehUbah = u.role === "superadmin" || punyaPeran(lengkap, "kabag");
  if (!bolehUbah && !PERAN_HASIL.some((p) => punyaPeran(lengkap, p))) return res.status(403).json({ error: "Tidak berwenang." });
  const asal = req.method === "POST" ? req.body || {} : req.query;
  const periode = String(asal.periode || ""), responden = String(asal.responden || "");
  if (!uraiPeriode(periode) || !RESPONDEN.includes(responden)) return res.status(400).json({ error: "Periode atau responden tidak sah." });
  const folder = folderLembar(periode, responden);
  try {
    if (req.method === "GET") {
      const ada = await daftarLembar(folder);
      const tautan = ada.length ? await simpanan(`object/sign/${BUCKET}`, { expiresIn: BACA_DETIK, paths: ada.map((x) => `${folder}/${x.name}`) }) : [];
      return res.status(200).json({
        berkas: ada.map((x) => {
          const t = (tautan || []).find((y) => y.path === `${folder}/${x.name}`)?.signedURL;
          return { nama: x.name, judul: x.name.replace(/^[^_]*_/, ""), ukuran: x.metadata?.size ?? null, url: t ? `${SUPA_URL}/storage/v1${t}` : null };
        }),
        berlaku_ms: BACA_DETIK * 1000, bolehUbah,
      });
    }
    if (!bolehUbah) return res.status(403).json({ error: "Hanya Kabag yang dapat mengunggah atau menghapus lembar survei." });
    if (req.method === "POST") {
      const salah = periksaLembar({ jenis: asal.jenis, ukuran: asal.ukuran });
      if (salah) return res.status(400).json({ error: salah });
      if (!(await sb(`survei_pimpinan?periode=eq.${periode}&responden=eq.${responden}&select=responden`))?.length)
        return res.status(409).json({ error: "Masukkan jawaban kuesionernya lebih dahulu." });
      if ((await daftarLembar(folder)).length >= LEMBAR_MAKS)
        return res.status(409).json({ error: `Paling banyak ${LEMBAR_MAKS} berkas. Hapus salah satu lebih dahulu.` });
      const akhiran = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[asal.jenis];
      const pokok = String(asal.nama || "").replace(/\.[^.]*$/, "").replace(/[^a-zA-Z0-9-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 70) || "lembar";
      const nama = `${Date.now()}-${crypto.randomBytes(3).toString("hex")}_${pokok}.${akhiran}`;
      const d = await simpanan(`object/upload/sign/${BUCKET}/${folder}/${nama}`, {});
      if (!d?.url) throw new Error("penyimpanan: tautan unggah kosong");
      await catat(u, "survei_pimpinan.lembar_unggah", `${periode}/${responden}/${nama}`);
      return res.status(200).json({ upload_url: `${SUPA_URL}/storage/v1${d.url}`, nama });
    }
    if (req.method === "DELETE") {
      const nama = String(asal.nama || "");
      if (!NAMA_LEMBAR.test(nama)) return res.status(400).json({ error: "Berkas tidak dikenal." });
      await simpanan(`object/${BUCKET}`, { prefixes: [`${folder}/${nama}`] }, "DELETE");
      await catat(u, "survei_pimpinan.lembar_hapus", `${periode}/${responden}/${nama}`);
      return res.status(200).json({ ok: true });
    }
  } catch (e) {
    if (e?.tanpaBucket) return res.status(503).json({ error: "Tempat berkas privat belum ada — jalankan migrasi 2026-11-18_aset_ttd_privat.sql." });
    throw e;
  }
  return res.status(405).json({ error: "Method not allowed" });
}

/** Responden yang sudah mengisi untuk `periode`; null bila tabel belum ada/gagal dibaca. */
export async function sudahMengisi(periode) {
  try {
    const r = await sb(`survei_pimpinan?periode=eq.${periode}&select=responden`);
    return new Set((r || []).map((x) => x.responden));
  } catch { return null; }
}

export async function tanganiSurveiPimpinan(req, res, { verifySession }) {
  const { query, method } = req;
  const body = req.body || {};
  res.setHeader("Cache-Control", "no-store");
  try {
    const u = await verifySession(req);
    if (!u) return res.status(403).json({ error: "Sesi tidak valid — silakan login ulang." });
    const hari = hariIniWita();
    const pimpinan = RESPONDEN.includes(u.role);

    if (query.op === "survei_pimpinan" && method === "GET") {
      if (!pimpinan) return res.status(403).json({ error: "Formulir ini untuk Wali Kota dan Wakil Wali Kota." });
      const periode = periodeTerbuka(hari);
      const isian = periode ? await bacaIsian(periode.kode, u.role) : null;
      return res.status(200).json({ periode, isian, berikutnya: periode ? null : masaBerikutnya(hari), responden: u.role });
    }

    if (query.op === "survei_pimpinan" && method === "POST") {
      const salah = periksaJawaban(body.jawaban, body.saran);
      if (salah) return res.status(400).json({ error: salah });
      const { jawaban, saran } = bersihkan(body.jawaban, body.saran);

      if (pimpinan) {
        const periode = periodeTerbuka(hari);
        if (!periode) return res.status(409).json({ error: "Masa pengisian survei sedang tidak dibuka." });
        const baris = await simpan({ periode: periode.kode, responden: u.role, jawaban, saran, sumber: "aplikasi", username: u.username, diinput_oleh: null });
        return res.status(200).json({ ok: true, periode, isian: baris });
      }

      // Kabag memasukkan kuesioner cetak.
      const lengkap = (await sb(`users?username=eq.${encodeURIComponent(u.username)}&select=role,plh_untuk,plh_mulai,plh_selesai`))?.[0] || u;
      if (!(u.role === "superadmin" || punyaPeran(lengkap, "kabag")))
        return res.status(403).json({ error: "Tidak berwenang." });
      const periode = String(body.periode || ""), responden = String(body.responden || "");
      if (!uraiPeriode(periode) || !RESPONDEN.includes(responden))
        return res.status(400).json({ error: "Periode atau responden tidak sah." });
      const { cetak } = masaIsi(periode);
      if (cetak > hari)
        return res.status(409).json({ error: `Kuesioner cetak ${labelPeriode(periode)} dapat dimasukkan mulai ${fmtTanggal(cetak)}.` });
      const ada = await bacaIsian(periode, responden);
      if (ada && ada.sumber === "aplikasi")
        return res.status(409).json({ error: "Pimpinan sudah mengisi sendiri melalui aplikasi; isiannya tidak ditimpa." });
      const baris = await simpan({ periode, responden, jawaban, saran, sumber: "cetak", username: null, diinput_oleh: u.username });
      return res.status(200).json({ ok: true, isian: baris });
    }

    if (query.op === "survei_pimpinan_lembar") {
      const lengkap = (await sb(`users?username=eq.${encodeURIComponent(u.username)}&select=role,plh_untuk,plh_mulai,plh_selesai`))?.[0] || u;
      return await tanganiLembar(req, res, u, lengkap);
    }

    if (query.op === "survei_pimpinan_hasil" && method === "GET") {
      const lengkap = (await sb(`users?username=eq.${encodeURIComponent(u.username)}&select=role,plh_untuk,plh_mulai,plh_selesai`))?.[0] || u;
      if (!(u.role === "superadmin" || PERAN_HASIL.some((p) => punyaPeran(lengkap, p))))
        return res.status(403).json({ error: "Tidak berwenang." });
      const tahun = /^\d{4}$/.test(String(query.tahun || "")) ? String(query.tahun) : hari.slice(0, 4);
      const baris = await sb(`survei_pimpinan?periode=eq.${kodeTahun(tahun)}&select=${KOLOM}`);
      return res.status(200).json({
        baris: baris || [], terbuka: periodeTerbuka(hari),
        bolehInput: u.role === "superadmin" || punyaPeran(lengkap, "kabag"),
      });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    if (tabelBelumAda(e)) return res.status(503).json({ error: PESAN_MIGRASI });
    console.error("[survei_pimpinan]", e?.message || e);
    return res.status(500).json({ error: "Terjadi kesalahan pada peladen." });
  }
}
