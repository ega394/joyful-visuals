// api/drive.js — sumber data untuk arsip di Google Drive kantor
//
// Aplikasi TIDAK mengunggah ke Drive. Cara lama memakai akun layanan Google,
// yang tidak punya ruang simpan sendiri, sehingga setiap unggahan ditolak.
// Kini arahnya dibalik: skrip di akun Google kantor (docs/arsip-drive) datang
// mengambil sendiri. Karena itu tidak ada kunci Google di peladen ini.
//
//   GET  ?action=berkas&jenis=undangan|sambutan&sejak=YYYY-MM-DD&offset=N
//   GET  ?action=tabel
//   GET  ?action=cadangan&tabel=X&offset=N&limit=N
//   POST ?action=lapor      catatan hasil terakhir, untuk ditampilkan di aplikasi
//   POST ?action=tautan     daftar tautan Drive tiap berkas yang sudah diarsipkan
//   GET  ?action=status     dibaca aplikasi (sesi Kabag, Admin RK, Superadmin)
//   GET  ?action=daftar_tautan  dibaca menu E-Kinerja (semua sesi yang sah):
//                           tautan Drive per berkas, untuk bukti dukung
//
// Semua kecuali `status` dan `daftar_tautan` wajib membawa KUNCI_ARSIP di kepala x-kunci-arsip.
// CommonJS: lihat kepala _sesi.js.

const crypto = require("crypto");
const { wajibSesi } = require("./_sesi.js");
const { fetchDB, adalahGangguan, PESAN_GANGGUAN } = require("./_basis.js");

const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
const KUNCI_STATUS = "arsip_drive";
const KUNCI_TAUTAN = "arsip_drive_tautan";
const BATAS_BALASAN = 4000000;   // batas jawaban fungsi Vercel 4,5 MB
const HALAMAN_BERKAS = 500;

// Tabel yang dicadangkan dan kolom pengurutnya. Sesi, tautan masuk, passkey,
// langganan notifikasi, dan akun Instagram sengaja tidak ikut: isinya kunci
// masuk, dan tidak diperlukan untuk memulihkan pekerjaan. Survei kepuasan
// pimpinan juga tidak ikut karena jawabannya tertutup.
const TABEL = {
  jadwal: "id", users: "username", rooms: "id", room_bookings: "id", permohonan_tamu: "id",
  survei_ruangan: "booking_code", news_drafts: "id", pending_regs: "id", buku_pejabat: "kunci",
  antrean_disposisi: "id", jawaban_disposisi: "kunci", pengaturan_aplikasi: "kunci",
  instagram_postingan: "id", audit_log: "id",
};
// Dibuang di setiap kedalaman (sama dengan cadangan di konsol Superadmin).
const RAHASIA = /^(password|passwd|pass|pin|sandi|konfirmasi|otp.*|.*token|session_.*|.*secret|.*_hash)$/i;

function tanpaRahasia(v) {
  if (Array.isArray(v)) return v.map(tanpaRahasia);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).filter(([k]) => !RAHASIA.test(k)).map(([k, x]) => [k, tanpaRahasia(x)]));
  }
  return v;
}

const H = (prefer) => ({ "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY, ...(prefer ? { Prefer: prefer } : {}) });
const angka = (x, bawaan, maks) => { const n = parseInt(x, 10); return Number.isFinite(n) && n >= 0 ? Math.min(n, maks) : bawaan; };
const hariIniWita = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

function kunciCocok(req) {
  const benar = process.env.KUNCI_ARSIP || "";
  const diberi = String(req.headers["x-kunci-arsip"] || "");
  if (benar.length < 24 || !diberi) return false;
  const sidik = (s) => crypto.createHash("sha256").update(s).digest();
  return crypto.timingSafeEqual(sidik(benar), sidik(diberi));
}

/** Undangan atau naskah sah dari kegiatan yang sudah lewat. */
async function daftarBerkas(q) {
  const sambutan = q.jenis === "sambutan";
  const kolom = sambutan ? "sambutanFile" : "undanganFile";
  const sejak = /^\d{4}-\d{2}-\d{2}$/.test(q.sejak || "") ? q.sejak : "2000-01-01";
  const offset = angka(q.offset, 0, 1000000);
  const r = await fetchDB(SUPA_URL + "/rest/v1/jadwal?select=id,tanggal:data->>tanggal,nama:data->>namaAcara,url:data->>" + kolom
    + "&data->>alur=eq.disetujui&data->>tanggal=gte." + sejak + "&data->>tanggal=lt." + hariIniWita()
    + "&or=(data->>terbatas.is.null,data->>terbatas.neq.true)"   // berkas agenda terbatas tidak diarsipkan
    + (sambutan ? "&data->>sambutanSah=eq.true" : "")
    + "&data->>" + kolom + "=like." + encodeURIComponent(SUPA_URL + "/storage/*")
    + "&order=id.asc&limit=" + HALAMAN_BERKAS + "&offset=" + offset, { headers: H() }, 20000);
  if (!r.ok) throw new Error("Daftar berkas tidak terbaca (" + r.status + ")");
  const berkas = await r.json();
  return { berkas, lanjut: berkas.length === HALAMAN_BERKAS ? offset + berkas.length : null };
}

/** Satu halaman tabel. Halaman yang terlalu besar diperkecil sampai muat. */
async function halamanTabel(q) {
  const tabel = String(q.tabel || "");
  const urut = Object.prototype.hasOwnProperty.call(TABEL, tabel) ? TABEL[tabel] : null;
  if (!urut) throw Object.assign(new Error("Tabel tidak dikenal."), { status: 400 });
  const offset = angka(q.offset, 0, 10000000);
  const r = await fetchDB(SUPA_URL + "/rest/v1/" + tabel + "?select=*&order=" + urut + ".asc&limit=" + (angka(q.limit, 200, 500) || 1) + "&offset=" + offset,
    { headers: H("count=exact") }, 25000);
  // Tabel yang migrasinya belum dijalankan dilewati, bukan menggagalkan cadangan.
  if (r.status === 404) return { tabel, baris: [], total: 0, lanjut: null, tiada: true };
  if (!r.ok && r.status !== 416) throw new Error("Tabel " + tabel + " tidak terbaca (" + r.status + ")");
  const total = Number((/\/(\d+)$/.exec(r.headers.get("content-range") || "") || [])[1] || 0);
  let baris = r.status === 416 ? [] : tanpaRahasia(await r.json());
  while (baris.length > 1 && Buffer.byteLength(JSON.stringify(baris)) > BATAS_BALASAN) baris = baris.slice(0, Math.floor(baris.length / 2));
  const sampai = offset + baris.length;
  return { tabel, baris, total, lanjut: baris.length && sampai < total ? sampai : null };
}

async function bacaStatus() {
  const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + KUNCI_STATUS + "&select=nilai", { headers: H() });
  return r.ok ? ((await r.json())[0] || {}).nilai || {} : {};
}

/** Hasil terakhir. Kegagalan tidak menimpa catatan keberhasilan sebelumnya. */
async function catatLaporan(b) {
  const jenis = b && b.jenis === "cadangan" ? "cadangan" : b && b.jenis === "berkas" ? "berkas" : null;
  if (!jenis) throw Object.assign(new Error("Jenis laporan tidak dikenal."), { status: 400 });
  const pada = new Date().toISOString();
  const lama = await bacaStatus();
  const bagian = b.ok === true
    ? { berhasil: pada, jumlah: angka(b.jumlah, 0, 1e9), total: angka(b.total, 0, 1e9), gagal: angka(b.gagal, 0, 1e9), tertunda: b.tertunda === true, galat: null }
    : { ...(lama[jenis] || {}), galat: { pada, pesan: String(b.pesan || "Gagal").slice(0, 200) } };
  const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?on_conflict=kunci", {
    method: "POST", headers: H("resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify({ kunci: KUNCI_STATUS, nilai: { ...lama, [jenis]: bagian }, diubah_oleh: "arsip-drive", diubah_pada: pada }),
  });
  if (!r.ok) throw new Error("Laporan tidak tersimpan (" + r.status + ")");
  return { ok: true };
}

// Tautan Drive dari lembar Indeks Arsip. Dikirim utuh oleh skrip setiap malam,
// jadi isi lama diganti, bukan ditambah. Kuncinya alamat berkas sumber di
// aplikasi (undanganFile / sambutanFile), karena itulah yang dicatat indeks.
const POLA_DRIVE = /^https:\/\/(drive|docs)\.google\.com\/[A-Za-z0-9_\-\/?=&.]+$/;
async function simpanTautan(b) {
  const daftar = Array.isArray(b && b.tautan) ? b.tautan : null;
  if (!daftar) throw Object.assign(new Error("Daftar tautan tidak ada."), { status: 400 });
  const awalan = SUPA_URL + "/storage/";
  const tautan = {};
  let ditolak = 0;
  for (const t of daftar.slice(0, 20000)) {
    const sumber = String((t && t.s) || ""), drive = String((t && t.d) || ""), jenis = t && t.j === "sambutan" ? "sambutan" : "undangan";
    if (!sumber.startsWith(awalan) || !POLA_DRIVE.test(drive) || sumber.length > 600 || drive.length > 300) { ditolak++; continue; }
    tautan[sumber] = { d: drive, j: jenis, ...(t.bagi === true ? { bagi: true } : {}) };
  }
  const pada = new Date().toISOString();
  const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?on_conflict=kunci", {
    method: "POST", headers: H("resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify({ kunci: KUNCI_TAUTAN, nilai: { diperbarui: pada, tautan }, diubah_oleh: "arsip-drive", diubah_pada: pada }),
  }, 20000);
  if (!r.ok) throw new Error("Tautan tidak tersimpan (" + r.status + ")");
  return { ok: true, jumlah: Object.keys(tautan).length, ditolak };
}

async function bacaTautan() {
  const r = await fetchDB(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + KUNCI_TAUTAN + "&select=nilai", { headers: H() });
  return r.ok ? ((await r.json())[0] || {}).nilai || { tautan: {} } : { tautan: {} };
}

async function handler(req, res) {
  const q = req.query || {};
  const kunci = req.method + " " + (q.action || "");
  res.setHeader("Cache-Control", "no-store");
  try {
    if (kunci === "GET status") {
      const u = await wajibSesi(req, res, { peran: ["kabag", "admin_rk", "superadmin"] });
      if (!u) return;
      return res.status(200).json({ siap: (process.env.KUNCI_ARSIP || "").length >= 24, ...(await bacaStatus()) });
    }
    if (kunci === "GET daftar_tautan") {
      const u = await wajibSesi(req, res);
      if (!u) return;
      return res.status(200).json(await bacaTautan());
    }
    if (!kunciCocok(req)) return res.status(401).json({ error: "Kunci tidak sah." });
    if (kunci === "GET berkas") return res.status(200).json(await daftarBerkas(q));
    if (kunci === "GET tabel") return res.status(200).json({ tabel: Object.keys(TABEL) });
    if (kunci === "GET cadangan") return res.status(200).json(await halamanTabel(q));
    if (kunci === "POST lapor") return res.status(200).json(await catatLaporan(req.body || {}));
    if (kunci === "POST tautan") return res.status(200).json(await simpanTautan(req.body || {}));
    return res.status(400).json({ error: "Tindakan tidak dikenal." });
  } catch (e) {
    console.error("[arsip-drive]", e.message, e.sebab || "");
    if (adalahGangguan(e)) return res.status(503).json({ error: PESAN_GANGGUAN });
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Terjadi kesalahan di peladen." });
  }
}

module.exports = handler;
