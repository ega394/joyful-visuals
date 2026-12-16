// api/_grupPagi.js — agenda pimpinan hari ini, dikirim otomatis ke satu grup WhatsApp.
//
// Permintaan Kabag (Desember 2026): pesan pagi ke grup tidak perlu lagi
// dikirim manual. Nomor WA yang tersambung ke Fonnte harus menjadi anggota
// grup tujuan (admin bila grup diatur "hanya admin yang boleh kirim").
//
// Setelan disimpan di pengaturan_aplikasi:
//   "wa_grup_pagi"   { aktif, id, nama, diubah_oleh, diubah_pada }
//   "wa_grup_daftar" { grup: [{ id, nama }], diperbarui_pada }  ← tembolok daftar grup Fonnte
//
// Dipakai oleh:
//   - api/_monitorwa.js (Monitor WA): ambil daftar grup, simpan setelan, kirim uji;
//   - api/notif-cron.mjs (type=pagi, 07.30 WITA): kirim otomatis bila aktif.
//
// CommonJS seperti _walog.js; tidak boleh mengimpor dari src/ (scripts/cek-api.mjs).

const { fmtJamDuaZona, epochMulai } = require("./_zona.js");
const { catatWA, hasilFonnte } = require("./_walog.js");
const { namaBagian } = require("./_struktur.js");

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || "";
const H = (prefer) => ({
  "Content-Type": "application/json", apikey: SUPA_KEY,
  Authorization: "Bearer " + SUPA_KEY, ...(prefer ? { Prefer: prefer } : {}),
});

const KUNCI_SETELAN = "wa_grup_pagi";
const KUNCI_DAFTAR = "wa_grup_daftar";
const ID_GRUP = /^[\d-]{5,40}@g\.us$/;

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
  "Agustus", "September", "Oktober", "November", "Desember"];

function hariIniWita() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
}
function fmtTanggal(t) {
  const d = new Date(t + "T00:00:00Z");
  return HARI[d.getUTCDay()] + ", " + d.getUTCDate() + " " + BULAN[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

// ── Baris pimpinan: salinan teksPimpinanKartu (src/lib/disposisi.js) ─────
// Ubah keduanya bersamaan; kesamaannya dijaga src/test/grupPagi.test.ts.
const NAMA_KOSONG = ["Perwakilan WK", "Perwakilan WWK"];
const isiNama = (n) => (n && !NAMA_KOSONG.includes(n) ? n : "");
function bagian(label, status, wakil, istri) {
  if (status === "diwakilkan" && wakil) return label + " · diwakilkan: " + wakil;
  if (status === "tidak_hadir") return label + " · berhalangan hadir";
  return label + (istri ? " (beserta Istri)" : "");
}
function teksPimpinan(ev) {
  const untuk = ev.untukPimpinan || [];
  const fWK = untuk.includes("walikota");
  const fWWK = untuk.includes("wakilwalikota") || ev.delegasiKeWWK;
  const bag = [];
  if (fWK) {
    if (ev.delegasiKeWWK) {
      const wakilWWK = isiNama(ev.perwakilanWWK);
      if (ev.statusWWK === "diwakilkan" && wakilWWK) bag.push("Wali Kota · diwakilkan: " + wakilWWK);
      else if (ev.statusWWK === "tidak_hadir") bag.push("Wali Kota · didelegasikan ke Wakil Wali Kota (berhalangan hadir)");
      else bag.push("Wali Kota · didelegasikan ke Wakil Wali Kota" + (ev.besertaIstriWWK ? " (beserta Istri)" : ""));
    } else {
      bag.push(bagian("Wali Kota", ev.statusWK, isiNama(ev.perwakilanWK), ev.besertaIstriWK));
    }
  }
  if (fWWK && !ev.delegasiKeWWK) {
    bag.push(bagian("Wakil Wali Kota", ev.statusWWK, isiNama(ev.perwakilanWWK), ev.besertaIstriWWK));
  }
  return bag.join(" dan ");
}

/**
 * Susun pesan grup. `jadwal` = agenda berstatus disetujui (boleh berisi hari
 * lain; yang dipakai hanya `tanggal`). Mengembalikan null bila tidak ada
 * agenda — kecuali `uji`, yang tetap mengirim pesan pendek.
 */
function susunPesanGrup(jadwal, tanggal, { bagian: namaBag = "Bagian Protokol dan Komunikasi Pimpinan", uji = false } = {}) {
  const evs = (jadwal || [])
    .filter((e) => e && e.tanggal === tanggal && e.alur === "disetujui")
    .sort((a, b) => (epochMulai(a) || 0) - (epochMulai(b) || 0));
  const kepala = (uji ? "🧪 _Uji coba kirim otomatis_\n\n" : "") +
    "📋 *AGENDA PIMPINAN HARI INI*\n" + fmtTanggal(tanggal);
  const kaki = "\n\n_" + namaBag + "_\n_Setda Kota Tarakan_";
  if (!evs.length) {
    return uji ? kepala + "\n\nBelum ada agenda pimpinan yang disetujui untuk hari ini." + kaki : null;
  }
  const isi = evs.map((e, i) => [
    `*${i + 1}. ${String(e.namaAcara || "Kegiatan").trim()}*`,
    e.jam ? "🕐 " + fmtJamDuaZona(e) : "",
    e.lokasi ? "📍 " + e.lokasi : "",
    teksPimpinan(e) ? "👤 " + teksPimpinan(e) : "",
    e.pakaian ? "👔 " + e.pakaian : "",
  ].filter(Boolean).join("\n")).join("\n\n");
  return kepala + " | " + evs.length + " kegiatan\n\n" + isi + kaki;
}

// ── Penyimpanan ──────────────────────────────────────────────────────────
async function bacaPengaturan(kunci) {
  try {
    const r = await fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + kunci + "&select=nilai", { headers: H() });
    if (!r.ok) return null;
    return ((await r.json()) || [])[0]?.nilai || null;
  } catch { return null; }
}
async function simpanPengaturan(kunci, nilai, oleh) {
  const r = await fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?on_conflict=kunci", {
    method: "POST", headers: H("resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify({ kunci, nilai, diubah_oleh: oleh || "sistem", diubah_pada: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error("Setelan tidak tersimpan (" + r.status + ")");
}
const bacaSetelan = () => bacaPengaturan(KUNCI_SETELAN);
const bacaDaftarTersimpan = () => bacaPengaturan(KUNCI_DAFTAR);

async function simpanSetelan({ aktif, id, nama }, oleh) {
  const idBersih = String(id || "").trim();
  if (idBersih && !ID_GRUP.test(idBersih)) throw Object.assign(new Error("ID grup tidak sah."), { status: 400 });
  if (aktif && !idBersih) throw Object.assign(new Error("Pilih grup dulu sebelum mengaktifkan."), { status: 400 });
  const nilai = { aktif: !!aktif, id: idBersih || null, nama: String(nama || "").slice(0, 120) || null,
    diubah_oleh: oleh || null, diubah_pada: new Date().toISOString() };
  await simpanPengaturan(KUNCI_SETELAN, nilai, oleh);
  return nilai;
}

// ── Fonnte ───────────────────────────────────────────────────────────────
async function panggilFonnte(jalur, body) {
  const token = process.env.FONNTE_TOKEN;
  if (!token) throw Object.assign(new Error("Token Fonnte belum diatur."), { status: 503 });
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch("https://api.fonnte.com/" + jalur, {
      method: "POST", signal: ctl.signal,
      headers: { Authorization: token, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const d = await r.json().catch(() => ({}));
    return { ok: r.ok && d.status !== false, d };
  } finally { clearTimeout(t); }
}
const alasan = (d) => String((d && (d.reason || d.detail || d.message)) || "Fonnte menolak permintaan").slice(0, 200);

/** Daftar grup dari Fonnte: [{ id, nama }]. Fonnte perlu "fetch-group" dulu agar daftarnya mutakhir. */
function bacaDaftarFonnte(d) {
  const data = Array.isArray(d && d.data) ? d.data : Array.isArray(d) ? d : [];
  return data
    .map((g) => ({ id: String(g.id || g.group_id || "").trim(), nama: String(g.name || g.subject || g.nama || "").slice(0, 120) }))
    .filter((g) => ID_GRUP.test(g.id));
}
async function segarkanDaftarGrup() {
  const ambil = await panggilFonnte("fetch-group");
  // Penyegaran dibatasi Fonnte; bila ditolak, daftar lama tetap dapat dibaca.
  const daftar = await panggilFonnte("get-whatsapp-group");
  if (!daftar.ok) {
    throw Object.assign(new Error("Fonnte: " + alasan(daftar.d) + (ambil.ok ? "" : " · penyegaran: " + alasan(ambil.d))), { status: 502 });
  }
  const grup = bacaDaftarFonnte(daftar.d);
  const nilai = { grup, diperbarui_pada: new Date().toISOString(), catatan: ambil.ok ? null : alasan(ambil.d) };
  await simpanPengaturan(KUNCI_DAFTAR, nilai).catch(() => {});
  return nilai;
}

async function kirimKeGrup(id, pesan, { jenis = "grup_agenda_pagi", sumber = "cron", nama = "" } = {}) {
  let h = { ok: false, detail: null };
  try {
    const { ok, d } = await panggilFonnte("send", { target: id, message: pesan });
    h = { ok, detail: d };
  } catch (e) { h = { ok: false, detail: { reason: e && e.message } }; }
  // Nomor dikosongkan: ID grup bukan nomor telepon (dan kirim ulang otomatis
  // hanya untuk nomor). ID grup disimpan sebagai rujukan.
  await catatWA({ jenis, sumber, peran: "grup", berhasil: h.ok, nama: "Grup: " + (nama || id),
    isi: pesan, rujukan: "grup:" + id, detail: h.detail });
  return { ok: h.ok, alasan: h.ok ? null : alasan(h.detail) };
}

async function jadwalHariIni(tanggal) {
  const r = await fetch(SUPA_URL + "/rest/v1/jadwal?select=data&data->>alur=eq.disetujui&data->>tanggal=eq." + tanggal + "&order=id", { headers: H() });
  if (!r.ok) throw new Error("Jadwal tidak terbaca (" + r.status + ")");
  return ((await r.json()) || []).map((x) => x.data).filter(Boolean);
}

/** Dipanggil cron pagi. `jadwal` boleh diberikan agar tidak membaca ulang. */
async function kirimAgendaPagiKeGrup(jadwal) {
  const s = await bacaSetelan();
  if (!s || !s.aktif || !s.id) return { dilewati: "tidak aktif" };
  const tanggal = hariIniWita();
  const pesan = susunPesanGrup(jadwal || await jadwalHariIni(tanggal), tanggal, { bagian: await namaBagian() });
  if (!pesan) return { dilewati: "tidak ada agenda" };
  return kirimKeGrup(s.id, pesan, { nama: s.nama });
}

/** Tombol "Kirim uji sekarang" di Monitor WA. */
async function kirimUjiKeGrup() {
  const s = await bacaSetelan();
  if (!s || !s.id) throw Object.assign(new Error("Pilih dan simpan grup tujuan dulu."), { status: 400 });
  const tanggal = hariIniWita();
  const pesan = susunPesanGrup(await jadwalHariIni(tanggal), tanggal, { bagian: await namaBagian(), uji: true });
  return kirimKeGrup(s.id, pesan, { jenis: "grup_agenda_uji", sumber: "monitor", nama: s.nama });
}

module.exports = {
  susunPesanGrup, teksPimpinan, bacaDaftarFonnte,
  bacaSetelan, simpanSetelan, bacaDaftarTersimpan, segarkanDaftarGrup,
  kirimAgendaPagiKeGrup, kirimUjiKeGrup,
};
