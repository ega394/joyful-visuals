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
//   - api/notif-cron.mjs (type=grup): kirim otomatis bila aktif.
//
// CommonJS seperti _walog.js; tidak boleh mengimpor dari src/ (scripts/cek-api.mjs).

const { fmtJamDuaZona, epochMulai } = require("./_zona.js");
const { catatWA, hasilFonnte } = require("./_walog.js");
const { modeBaru } = require("./_struktur.js");
const { fetchDB, adalahGangguan } = require("./_basis.js");

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || "";
const H = (prefer) => ({
  "Content-Type": "application/json", apikey: SUPA_KEY,
  Authorization: "Bearer " + SUPA_KEY, ...(prefer ? { Prefer: prefer } : {}),
});

const KUNCI_SETELAN = "wa_grup_pagi";
const KUNCI_DAFTAR = "wa_grup_daftar";
const ID_GRUP = /^[\d-]{5,40}@g\.us$/;
// Pilihan jam kirim (WITA). Setiap jam punya cron sendiri di vercel.json
// (type=grup&jam=HHMM, dalam UTC = WITA − 8). Paket Hobby Vercel dapat
// menjalankan cron meleset sampai ±1 jam dari jadwal.
const JAM_PILIHAN = ["05:00", "05:30", "06:00", "06:30", "07:00", "07:30"];
const JAM_BAWAAN = "06:30";
const jamSetelan = (s) => (s && JAM_PILIHAN.includes(s.jam) ? s.jam : JAM_BAWAAN);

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

// ── Teks Rekap WA: salinan teksRekapWA (src/lib/rekapWA.js) ─────────────
// Pesan grup sama persis dengan tombol Salin di menu "Rekap WA Hari Ini".
// Ubah keduanya bersamaan; kesamaannya dijaga src/test/grupPagi.test.ts.
// Catatan acuan penugasan, tepat di atas baris "Disiapkan oleh ...".
// "Minggu, 20 Desember 2026 pukul 05.03 WITA" — saat teks disusun/dikirim.
const waktuKirim = (ms) => {
  const d = new Date(ms);
  const tgl = d.toLocaleDateString("id-ID", { timeZone: "Asia/Makassar", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const jam = d.toLocaleTimeString("id-ID", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(":", ".");
  return tgl + " pukul " + jam + " WITA";
};
const catatanRekap = (bagian, waktu) => [
  "⚠️ *PERHATIAN*",
  "Pesan ini merupakan *acuan penugasan mewakili Pimpinan* dan dimonitor oleh " + bagian + " Setda Kota Tarakan. " +
    "Penugasan dan status kehadiran berlaku sesuai keadaan pada saat pesan ini dikirimkan dan *dapat berubah sewaktu-waktu*.",
  "_Dikirim: " + waktuKirim(waktu) + "_",
].join("\n");

function teksRekapWA(pub, { label, bagianSingkat, waktu = Date.now() }) {
  const baris = ["*AGENDA KEGIATAN PIMPINAN*", "*" + label + "*", ""];
  pub.forEach((ev, i) => {
    baris.push("*" + (i + 1) + ". " + ev.namaAcara + "*");
    baris.push(fmtJamDuaZona(ev) + (ev.lokasi ? " · " + ev.lokasi : ""));
    if (ev.penyelenggara) baris.push("Penyelenggara: " + ev.penyelenggara);
    const forWK = (ev.untukPimpinan || []).includes("walikota");
    const forWWK = (ev.untukPimpinan || []).includes("wakilwalikota") || ev.delegasiKeWWK;
    const hadir = [];
    const belum = [];
    if (forWK) {
      if (ev.statusWK === "hadir") hadir.push("Wali Kota" + (ev.besertaIstriWK ? " _beserta Istri_" : ""));
      else if (ev.delegasiKeWWK) { /* sisi WWK yang menentukan tampilan */ }
      else if (ev.statusWK === "diwakilkan" && ev.perwakilanWK) hadir.push("Wali Kota _diwakili oleh " + ev.perwakilanWK + "_");
      else if (ev.statusWK !== "tidak_hadir") belum.push("Wali Kota _(belum konfirmasi)_");
    }
    if (forWWK) {
      if (ev.statusWWK === "hadir") hadir.push("Wakil Wali Kota" + (ev.besertaIstriWWK ? " _beserta Istri_" : ""));
      else if (ev.statusWWK === "diwakilkan" && ev.perwakilanWWK) hadir.push("Wakil Wali Kota _diwakili oleh " + ev.perwakilanWWK + "_");
      else if (ev.statusWWK !== "tidak_hadir") belum.push("Wakil Wali Kota _(belum konfirmasi)_");
    }
    if (hadir.length === 0 && belum.length === 0) baris.push("⚠️ Tidak ada perwakilan Pimpinan");
    else {
      if (hadir.length) baris.push("✅ " + hadir.join(" & "));
      belum.forEach((x) => baris.push(x));
    }
    baris.push("");
  });
  baris.push(catatanRekap(bagianSingkat, waktu), "");
  baris.push("_Disiapkan oleh " + bagianSingkat + " Setda Kota Tarakan_");
  return baris.join("\n");
}

/**
 * Susun pesan grup = Rekap WA hari ini: agenda disetujui pada `tanggal`,
 * tanpa yang disembunyikan dari Rekap WA (`tersembunyi`), urut jam (WITA).
 * Null bila tidak ada agenda — kecuali `uji`, yang tetap mengirim pesan pendek.
 */
function susunPesanGrup(jadwal, tanggal, { bagianSingkat = "Protokol & Komunikasi Pimpinan", uji = false, waktu = Date.now() } = {}) {
  const pub = (jadwal || [])
    .filter((e) => e && e.tanggal === tanggal && e.alur === "disetujui" && !e.tersembunyi && e.terbatas !== true)
    .sort((a, b) => (Number.isNaN(epochMulai(a)) ? -Infinity : epochMulai(a)) - (Number.isNaN(epochMulai(b)) ? -Infinity : epochMulai(b)) || 0);
  const tanda = uji ? "🧪 _Uji coba kirim otomatis_\n\n" : "";
  if (!pub.length) {
    return uji ? tanda + "*AGENDA KEGIATAN PIMPINAN*\n*" + fmtTanggal(tanggal) + "*\n\nBelum ada agenda pimpinan yang disetujui untuk hari ini.\n\n_Disiapkan oleh " + bagianSingkat + " Setda Kota Tarakan_" : null;
  }
  return tanda + teksRekapWA(pub, { label: fmtTanggal(tanggal), bagianSingkat, waktu });
}


const bagianSingkat = async () => ((await modeBaru()) ? "Bagian Umum" : "Protokol & Komunikasi Pimpinan");

// ── Penyimpanan ──────────────────────────────────────────────────────────
// `ketat`: basis data yang tidak merespons dilaporkan sebagai galat, bukan
// dibaca sebagai "belum ada setelan". Dipakai cron, supaya dicoba lagi.
async function bacaPengaturan(kunci, ketat = false) {
  try {
    const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + kunci + "&select=nilai", { headers: H() });
    if (!r.ok) return null;
    return ((await r.json()) || [])[0]?.nilai || null;
  } catch (e) { if (ketat && adalahGangguan(e)) throw e; return null; }
}
async function simpanPengaturan(kunci, nilai, oleh) {
  const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?on_conflict=kunci", {
    method: "POST", headers: H("resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify({ kunci, nilai, diubah_oleh: oleh || "sistem", diubah_pada: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error("Setelan tidak tersimpan (" + r.status + ")");
}
const bacaSetelan = (ketat) => bacaPengaturan(KUNCI_SETELAN, ketat === true);
const bacaDaftarTersimpan = () => bacaPengaturan(KUNCI_DAFTAR);

async function simpanSetelan({ aktif, id, nama, jam }, oleh) {
  const idBersih = String(id || "").trim();
  if (idBersih && !ID_GRUP.test(idBersih)) throw Object.assign(new Error("ID grup tidak sah."), { status: 400 });
  if (aktif && !idBersih) throw Object.assign(new Error("Pilih grup dulu sebelum mengaktifkan."), { status: 400 });
  if (jam && !JAM_PILIHAN.includes(jam)) throw Object.assign(new Error("Jam kirim tidak tersedia."), { status: 400 });
  const nilai = { aktif: !!aktif, id: idBersih || null, nama: String(nama || "").slice(0, 120) || null, jam: jam || JAM_BAWAAN,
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
  const r = await fetchDB(SUPA_URL + "/rest/v1/jadwal?select=data&data->>alur=eq.disetujui&data->>tanggal=eq." + tanggal + "&order=id", { headers: H() });
  if (!r.ok) throw new Error("Jadwal tidak terbaca (" + r.status + ")");
  return ((await r.json()) || []).map((x) => x.data).filter(Boolean);
}

/**
 * Setelan bila rekap grup sudah waktunya dikirim pada slot cron "HHMM" ini,
 * atau null. Slot sesudah jam pilihan juga berlaku: bila pengiriman pada
 * jamnya gagal karena basis data macet, slot berikutnya yang mengirim (kunci
 * harian di notif-cron mencegah kiriman ganda).
 */
async function slotBerlaku(slot) {
  const s = await bacaSetelan(true);
  if (!s || !s.aktif || !s.id || !/^\d{4}$/.test(String(slot || ""))) return null;
  return jamSetelan(s).replace(":", "") <= String(slot) ? s : null;
}

/** Pesan grup hari ini untuk setelan `s`, dibaca SEBELUM kunci harian diambil. */
async function siapkanAgendaPagi(s) {
  const tanggal = hariIniWita();
  const pesan = susunPesanGrup(await jadwalHariIni(tanggal), tanggal, { bagianSingkat: await bagianSingkat() });
  return pesan ? { id: s.id, nama: s.nama, pesan } : null;
}
const kirimAgendaPagi = (p) => kirimKeGrup(p.id, p.pesan, { nama: p.nama });

/** Tombol "Kirim uji sekarang" di Monitor WA. */
async function kirimUjiKeGrup() {
  const s = await bacaSetelan();
  if (!s || !s.id) throw Object.assign(new Error("Pilih dan simpan grup tujuan dulu."), { status: 400 });
  const tanggal = hariIniWita();
  const pesan = susunPesanGrup(await jadwalHariIni(tanggal), tanggal, { bagianSingkat: await bagianSingkat(), uji: true });
  return kirimKeGrup(s.id, pesan, { jenis: "grup_agenda_uji", sumber: "monitor", nama: s.nama });
}

module.exports = {
  susunPesanGrup, teksRekapWA, bacaDaftarFonnte, catatanRekap, waktuKirim,
  bacaSetelan, simpanSetelan, bacaDaftarTersimpan, segarkanDaftarGrup,
  slotBerlaku, siapkanAgendaPagi, kirimAgendaPagi, kirimUjiKeGrup, jamSetelan, JAM_PILIHAN, JAM_BAWAAN,
};
