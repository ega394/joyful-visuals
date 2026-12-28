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
//
// Yang diakui sebagai responden hanya pemilik akun berperan walikota /
// wakilwalikota (peran asli, bukan PLH), karena IKU 1 menilai kepuasan
// pimpinan sendiri.

import { punyaPeran, hariIniWita } from "../src/lib/plh.js";
import {
  RESPONDEN, KODE_BUTIR, SARAN, periksaJawaban, periodeTerbuka, masaBerikutnya, masaIsi, uraiPeriode, labelPeriode, kodeTahun, fmtTanggal,
} from "../src/lib/surveiPimpinan.js";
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
