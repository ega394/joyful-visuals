/**
 * api/_data.mjs — akun, agenda, dan berkas untuk aplikasi.
 *
 * Peramban tidak berbicara langsung dengan basis data. Semua permintaan lewat
 * sini (/api/room-booking?op=akun_* | data_* | sa_*), diperiksa sesinya, dibatasi
 * menurut peran, dan hanya kolom yang perlu yang dikirim. Berawalan garis bawah =
 * modul, bukan fungsi Vercel (kuota 12 fungsi penuh).
 *
 *   akun_masuk, akun_sesi          masuk dengan sandi; memulihkan & memperpanjang sesi
 *   akun_profil, akun_sandi, akun_username   mengubah akun sendiri
 *   akun_daftar                    pendaftaran akun (publik, menunggu persetujuan)
 *   akun_pendaftaran/_setujui/_tolak, akun_simpan, akun_impor, akun_hapus,
 *   akun_paksa_keluar              pengelolaan akun (Kabag, PLH Kabag, superadmin)
 *   data_pengguna, data_jadwal, data_jadwal_simpan (baris utuh, untuk agenda baru),
 *   data_jadwal_ubah (bagian yang berubah saja), data_jadwal_hapus, data_unggah, data_berkas_hapus, data_setelan, data_mode (publik)
 *   sa_tabel, sa_hapus, sa_objek, sa_otorisasi, sa_audit   konsol superadmin
 */
import { randomBytes } from "node:crypto";
import { punyaPeran } from "../src/lib/plh.js";
import { ubahanSah, terapkanUbahan, keadaanLama } from "../src/lib/ubahAgenda.js";
import { bolehLihatAgenda, galatAkses, isTerbatas, untukPembaca, NAMA_SAMARAN } from "../src/lib/agendaTerbatas.js";
import mw from "./_middleware.js";
import basis from "./_basis.js";
import tokenSesi from "./_token.js";
import sandi from "./_sandi.js";
const { rateLimit, getIP } = mw;
const { fetchDB, adalahGangguan, PESAN_GANGGUAN } = basis;
const { buatHash, cocokSandi, bentukBaru, aksesPeladen, SANDI_MIN } = sandi;

const enc = encodeURIComponent;
const teks = (v, n = 200) => String(v ?? "").trim().slice(0, n);
const galat = (status, pesan) => Object.assign(new Error(pesan), { status, untukPengguna: true });

const PERAN = ["superadmin", "kabag", "kasubbag_protokol", "kasubbag_komdokpim", "admin_rk", "admin_undangan",
  "staf", "pramu_tamu", "timkom", "ajudan_walikota", "ajudan_wakilwalikota", "walikota", "wakilwalikota",
  "mitra_kerja", "walpri", "sespri_walikota", "sespri_wakilwalikota", "sekretaris_sekda"];
// Akun yang tidak pernah menyimpan agenda atau berkas.
const HANYA_LIHAT = ["mitra_kerja", "sekretaris_sekda"];
const NAMA_AKUN = /^[a-z0-9._@-]{2,60}$/;

// ── Kolom pengguna yang dikirim ke peramban ──────────────────
const RAHASIA = /^(password|passwd|pass|pin|sandi|konfirmasi|otp.*|.*token|session_expires|.*secret|.*_hash)$/i;
export function tanpaRahasia(v) {
  if (Array.isArray(v)) return v.map(tanpaRahasia);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).filter(([k]) => !RAHASIA.test(k)).map(([k, x]) => [k, tanpaRahasia(x)]));
  return v;
}
const KOLOM_REKAN = ["username", "nama", "jabatan", "role", "noWA", "disabled", "plh_untuk", "plh_mulai", "plh_selesai",
  "plh_dasar", "can_manage_rooms", "can_sahkan_naskah"];
const pengelolaAkun = (u) => u.role === "superadmin" || punyaPeran(u, "kabag");
/** Baris pengguna sebagaimana boleh dilihat `pembaca`. */
export function penggunaUntuk(pembaca, x) {
  if (x.username === pembaca.username || pengelolaAkun(pembaca)) return tanpaRahasia(x);
  const kolom = pembaca.role === "mitra_kerja" ? KOLOM_REKAN.filter((k) => k !== "noWA") : KOLOM_REKAN;
  return Object.fromEntries(kolom.filter((k) => k in x).map((k) => [k, x[k]]));
}

// ── Kueri agenda yang diizinkan ──────────────────────────────
const PILIH_JADWAL = ["id,data,updated_at", "id,data", "data", "id"];
const HAL_DATA = 400, HAL_ID = 1000;
const BATAS_BALASAN = 3800000; // batas jawaban fungsi Vercel 4,5 MB
export function kueriJadwal(q, pembaca) {
  const select = String(q.select || "id,data,updated_at");
  if (!PILIH_JADWAL.includes(select)) throw galat(400, "Permintaan agenda tidak dikenal.");
  const bagian = ["select=" + select];
  if (q.sejak !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/.test(String(q.sejak))) throw galat(400, "Waktu tidak sah.");
    bagian.push("updated_at=gt." + enc(q.sejak), "order=updated_at.asc,id");
  } else bagian.push("order=id");
  if (q.mulai !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(q.mulai))) throw galat(400, "Tanggal tidak sah.");
    bagian.push("data->>tanggal=gte." + q.mulai);
  }
  // Mitra kerja dan Sekretaris Sekda hanya melihat agenda yang sudah disetujui.
  if (HANYA_LIHAT.includes(pembaca.role)) bagian.push("data->>alur=eq.disetujui");
  // Mitra kerja (pihak luar) tidak menerima agenda terbatas, juga samarannya.
  if (pembaca.role === "mitra_kerja") bagian.push("or=(data->>terbatas.is.null,data->>terbatas.neq.true)");
  const dari = Math.min(Math.max(parseInt(q.offset, 10) || 0, 0), 200000);
  bagian.push("limit=" + (select === "id" ? HAL_ID : HAL_DATA), "offset=" + dari);
  return bagian.join("&");
}
/** Samarkan agenda terbatas yang tidak boleh dilihat `pembaca`. Halaman tanpa agenda terbatas diteruskan apa adanya. */
export function saringTerbatas(isi, pembaca) {
  if (!/"terbatas"\s*:\s*true/.test(isi)) return isi;
  return JSON.stringify(JSON.parse(isi).map((b) => (b && b.data ? { ...b, data: untukPembaca(pembaca, b.data) } : b)));
}
const PESAN_TERBATAS = "Agenda ini terbatas. Anda tidak termasuk yang boleh melihat atau mengubahnya.";
/** Potong halaman yang melebihi batas jawaban; pemanggil melanjutkan dari baris terakhir yang diterima. */
export function muatkan(isi, batas = BATAS_BALASAN) {
  if (Buffer.byteLength(isi) <= batas) return isi;
  const muat = []; let besar = 2;
  for (const b of JSON.parse(isi)) {
    const s = JSON.stringify(b);
    besar += Buffer.byteLength(s) + 1;
    if (besar > batas && muat.length) break;
    muat.push(s);
  }
  return "[" + muat.join(",") + "]";
}

// ── Berkas ───────────────────────────────────────────────────
const BUCKET_TULIS = ["undangan", "sambutan"];
const JENIS_BERKAS = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif|gif)|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/octet-stream)$/;
const BERKAS_MAKS = 25 * 1024 * 1024;
const KOLOM_BERKAS = ["data->>undanganFile", "data->usulanEdit->>undanganFile", "data->>sambutanFile", "data->>sambutanDocx"];
const jalurSah = (j) => /^[\w./()-]{1,300}$/.test(j) && !j.split("/").some((b) => b === "" || b === "." || b === "..");

// ── Konsol superadmin ────────────────────────────────────────
const TABEL_SA = { users: "username", rooms: "id", jadwal: "id", pending_regs: "id", audit_log: "id", permohonan_tamu: "id",
  room_bookings: "id", push_subscriptions: "endpoint", drive_files: "id", news_drafts: "id" };
const HAPUS_SA = ["jadwal", "permohonan_tamu", "pending_regs"];
const BUCKET_SA = ["undangan", "sambutan", "room-documents"];

const MENIT = 60 * 1000;
const PESAN_SALAH = "Username atau password tidak sesuai. Silakan coba lagi.";

export async function tanganiData(req, res, alat) {
  const { sbGet, sbPost, sbPatch, sbDelete, verifySession, terbitkanSesi, SUPA_URL, SUPA_KEY, H } = alat;
  const { method, query } = req;
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const op = String(query.op || "");
  const ip = getIP(req);
  res.setHeader("Cache-Control", "no-store");

  const audit = (pelaku, action, target, detail) =>
    sbPost("audit_log", {
      actor: pelaku?.username || "-", actor_role: pelaku?.role || null, action, target: target || null,
      detail: detail || null, ip, user_agent: teks(req.headers["user-agent"], 200),
    }).catch((e) => console.warn("[data] audit gagal:", e.message));
  const wajib = (m) => { if (method !== m) throw galat(405, "Method not allowed"); };
  const sesi = async () => {
    const u = await verifySession(req);
    if (!u) throw galat(401, "Sesi Anda sudah berakhir. Silakan masuk kembali.");
    return u;
  };
  const pengelola = async () => {
    const u = await sesi();
    if (!pengelolaAkun(u)) throw galat(403, "Hanya Kabag atau superadmin yang dapat mengelola akun.");
    return u;
  };
  const superadmin = async () => {
    const u = await sesi();
    if (u.role !== "superadmin") throw galat(403, "Hanya superadmin.");
    return u;
  };
  const ambilAkun = async (username) => (await sbGet("users?username=eq." + enc(username) + "&select=*"))?.[0] || null;
  const daftarUntuk = async (u) => ((await sbGet("users?select=*&order=username")) || []).map((x) => penggunaUntuk(u, x));
  const versiNaik = (u) => (Number(u.session_version) || 0) + 1;
  const sandiSah = (s) => {
    if (typeof s !== "string" || s.length < SANDI_MIN || s.length > 200) throw galat(400, "Password minimal " + SANDI_MIN + " karakter.");
    return s;
  };
  /** Periksa sandi dengan batas percobaan. Mengembalikan baris akun lengkap. */
  const periksaSandi = async (username, isi) => {
    const un = teks(username, 60).toLowerCase();
    if (!un || typeof isi !== "string" || !isi || isi.length > 200) throw galat(400, "Silakan isi username dan password Anda.");
    // Penyimpan batasnya memori per proses: penahan dasar, bukan mutlak.
    if (!rateLimit("sandi-akun-ip:" + un + ":" + ip, 10, 5 * MENIT).allowed || !rateLimit("sandi-akun:" + un, 40, 10 * MENIT).allowed ||
        !rateLimit("sandi-ip:" + ip, 60, 10 * MENIT).allowed)
      throw galat(429, "Terlalu banyak percobaan. Silakan tunggu 5 menit lagi.");
    const u = NAMA_AKUN.test(un) || !/[,()"\\*]/.test(un) ? await ambilAkun(un) : null;
    if (!(await cocokSandi(isi, u?.password))) {
      if (u) audit({ username: un, role: u.role }, "login.sandi_gagal", un);
      return null;
    }
    // Bentuk simpanan lama ditingkatkan saat pemiliknya masuk.
    if (!bentukBaru(u.password) && (await aksesPeladen(SUPA_URL, SUPA_KEY)))
      await sbPatch("users?username=eq." + enc(un), { password: await buatHash(isi, SUPA_URL, SUPA_KEY) }).catch((e) => console.warn("[data]", e.message));
    return u;
  };
  /** Batasan bersama saat mengubah akun orang lain. */
  const bolehKelola = (u, tgt, peranBaru) => {
    if (u.role === "superadmin") return;
    if (tgt?.role === "superadmin" || peranBaru === "superadmin") throw galat(403, "Akun dan peran superadmin hanya dapat dikelola dari konsol superadmin.");
    if (u.role !== "kabag" && (tgt?.role === "kabag" || peranBaru === "kabag")) throw galat(403, "PLH tidak dapat mengubah akun Kabag.");
  };

  const aksi = {
    // ── Akun: masuk dan sesi ────────────────────────────────
    async akun_masuk() {
      wajib("POST");
      const u = await periksaSandi(body.username, body.password);
      if (!u) throw galat(401, PESAN_SALAH);
      if (u.disabled) throw galat(403, "Akun Anda dinonaktifkan oleh Administrator. Hubungi admin untuk informasi lebih lanjut.");
      if (body.konsol && u.role !== "superadmin") throw galat(403, "Akses ditolak — akun ini bukan super admin.");
      const s = await terbitkanSesi(u);
      audit(u, body.konsol ? "auth.login_superadmin" : "login.sandi", u.username);
      return { ok: true, token: s.token, ttl_ms: s.ttl_ms, pengguna: tanpaRahasia(u), daftar: await daftarUntuk(u) };
    },
    async akun_sesi() {
      wajib("GET");
      const s = await sesi();
      const daftar = await daftarUntuk(s);
      const u = daftar.find((x) => x.username === s.username);
      const hasil = { ok: true, pengguna: u, daftar };
      // Perpanjang paling sering sekali sehari. Sesi superadmin tidak diperpanjang.
      const auth = String(req.headers.authorization || "").replace(/^Bearer /, "");
      const t = tokenSesi.bacaToken(auth);
      if (u.role !== "superadmin" && tokenSesi.tokenSiap() && (!t || Date.now() - t.terbit > 24 * 60 * MENIT)) {
        const baru = await terbitkanSesi(u);
        hasil.token = baru.token; hasil.ttl_ms = baru.ttl_ms;
      }
      return hasil;
    },
    async akun_profil() {
      wajib("PUT");
      const s = await sesi();
      if (s.role === "superadmin") throw galat(403, "Akun superadmin hanya dapat diubah dari konsol /superadmin.");
      const nama = teks(body.nama, 120), email = teks(body.email, 120);
      if (!nama) throw galat(400, "Nama wajib diisi.");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw galat(400, "Format email tidak valid.");
      await sbPatch("users?username=eq." + enc(s.username), { nama, jabatan: teks(body.jabatan, 200), noWA: teks(body.noWA, 30), email });
      return { ok: true, pengguna: tanpaRahasia(await ambilAkun(s.username)) };
    },
    async akun_sandi() {
      wajib("PUT");
      const s = await sesi();
      if (s.role === "superadmin") throw galat(403, "Akun superadmin hanya dapat diubah dari konsol /superadmin.");
      const baru = sandiSah(body.baru);
      const u = await periksaSandi(s.username, body.lama);
      if (!u) throw galat(400, "Password lama salah.");
      // Perangkat lain yang memakai sandi lama ikut keluar; perangkat ini mendapat sesi baru.
      const session_version = versiNaik(u);
      await sbPatch("users?username=eq." + enc(u.username), { password: await buatHash(baru, SUPA_URL, SUPA_KEY), must_change_pw: false, session_version });
      audit(s, "akun.ganti_sandi", u.username);
      const t = await terbitkanSesi({ ...u, session_version });
      return { ok: true, token: t.token, ttl_ms: t.ttl_ms };
    },
    async akun_username() {
      wajib("PUT");
      const s = await sesi();
      if (s.role === "superadmin") throw galat(403, "Akun superadmin hanya dapat diubah dari konsol /superadmin.");
      const baru = teks(body.username, 60).toLowerCase();
      if (!NAMA_AKUN.test(baru)) throw galat(400, "Username baru 2–60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.");
      const u = await periksaSandi(s.username, body.password);
      if (!u) throw galat(400, "Password tidak cocok.");
      if (baru !== u.username && (await ambilAkun(baru))) throw galat(409, "Username sudah dipakai.");
      // Riwayat agenda, penugasan, dan kinerja dicatat menurut username.
      const saya = enc(JSON.stringify([u.username])), jejak = enc(JSON.stringify([{ actor: u.username }]));
      const pakai = await Promise.all(["data->personil=cs." + saya, "data->>submittedBy=eq." + enc(u.username), "data->timeline=cs." + jejak]
        .map((k) => sbGet("jadwal?select=id&" + k + "&limit=1")));
      if (pakai.some((d) => d?.length))
        throw galat(409, "Username ini sudah tercatat di riwayat agenda. Bila diganti, data kinerja Anda terputus dari akun ini. Ubah nama tampilan di tab Profil saja.");
      try { await sbPatch("users?username=eq." + enc(u.username), { username: baru, session_version: versiNaik(u) }); }
      catch (e) {
        if (/23503|foreign key/i.test(e.message)) throw galat(409, "Username ini sudah dipakai di data lain sehingga tidak dapat diganti.");
        throw e;
      }
      audit(s, "akun.ganti_username", baru, { dari: u.username });
      return { ok: true };
    },

    // ── Pendaftaran akun ────────────────────────────────────
    async akun_daftar() {
      wajib("POST");
      if (!rateLimit("daftar-ip:" + ip, 5, 60 * MENIT).allowed) throw galat(429, "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.");
      const username = teks(body.username, 60).toLowerCase();
      const isi = { nama: teks(body.nama, 120), jabatan: teks(body.jabatan, 200), noWA: teks(body.noWA, 30), alasan: teks(body.alasan, 500) };
      if (!isi.nama || !isi.jabatan) throw galat(400, "Nama, jabatan, username & password wajib diisi.");
      if (!NAMA_AKUN.test(username)) throw galat(400, "Username 2–60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.");
      sandiSah(body.password);
      if (await ambilAkun(username)) throw galat(409, "Username sudah digunakan.");
      const antre = await sbGet("pending_regs?select=id&data->>username=eq." + enc(username) + "&limit=1");
      if (antre?.length) throw galat(409, "Username sudah pernah didaftarkan, menunggu persetujuan.");
      const id = Date.now();
      await sbPost("pending_regs", { id, data: { ...isi, id, username, role: "pending", tanggal: new Date().toISOString(),
        password: await buatHash(body.password, SUPA_URL, SUPA_KEY) } });
      return { ok: true };
    },
    async akun_pendaftaran() {
      wajib("GET"); await pengelola();
      return { daftar: ((await sbGet("pending_regs?select=data&order=id")) || []).map((x) => tanpaRahasia(x.data)) };
    },
    async akun_setujui() {
      wajib("POST");
      const s = await pengelola();
      const peran = PERAN.includes(body.role) ? body.role : "staf";
      bolehKelola(s, null, peran);
      const reg = (await sbGet("pending_regs?id=eq." + enc(body.id) + "&select=data"))?.[0]?.data;
      if (!reg) throw galat(404, "Pendaftaran tidak ditemukan. Muat ulang daftar.");
      if (await ambilAkun(reg.username)) throw galat(409, "Username " + reg.username + " sudah dipakai akun lain — pendaftaran tidak bisa disetujui.");
      // Pendaftaran versi lama menyimpan sidik sandi tanpa penandanya.
      const password = /^[0-9a-f]{64}$/.test(reg.password || "") ? "$sha256$" + reg.password : reg.password;
      if (!password) throw galat(400, "Pendaftaran ini tidak memuat sandi. Tolak, lalu buat akunnya lewat tab Tambah.");
      await sbPost("users", { username: reg.username, password, nama: teks(reg.nama, 120), jabatan: teks(reg.jabatan, 200), role: peran, noWA: teks(reg.noWA, 30) });
      await sbDelete("pending_regs?id=eq." + enc(body.id));
      audit(s, "user.approve", reg.username, { role: peran });
      return { ok: true, daftar: await daftarUntuk(s) };
    },
    async akun_tolak() {
      wajib("POST");
      const s = await pengelola();
      await sbDelete("pending_regs?id=eq." + enc(body.id));
      audit(s, "user.reject", String(body.id));
      return { ok: true };
    },

    // ── Pengelolaan akun ────────────────────────────────────
    async akun_simpan() {
      wajib("POST");
      const s = await pengelola();
      const username = teks(body.username, 60).toLowerCase();
      if (!username) throw galat(400, "Username wajib diisi.");
      if (body.role !== undefined && !PERAN.includes(body.role)) throw galat(400, "Peran tidak dikenal.");
      const ada = await ambilAkun(username);
      bolehKelola(s, ada, body.role);
      const isi = {};
      for (const [k, n] of [["nama", 120], ["jabatan", 200], ["noWA", 30], ["email", 120]]) if (body[k] !== undefined) isi[k] = teks(body[k], n);
      if (body.role !== undefined) isi.role = body.role;
      for (const k of ["disabled", "must_change_pw"]) if (body[k] !== undefined) isi[k] = !!body[k];
      if (body.sandi) isi.password = await buatHash(sandiSah(body.sandi), SUPA_URL, SUPA_KEY);
      if (isi.nama === "") throw galat(400, "Nama wajib diisi.");
      if (body.baru) {
        if (ada) throw galat(409, "Username sudah ada.");
        if (!NAMA_AKUN.test(username)) throw galat(400, "Username 2–60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.");
        if (!isi.password || !isi.nama) throw galat(400, "Username, password & nama wajib.");
        await sbPost("users", { jabatan: "", noWA: "", role: "staf", ...isi, username });
      } else {
        if (!ada) throw galat(404, "Akun tidak ditemukan.");
        if (username === s.username && ((isi.role && isi.role !== ada.role) || isi.disabled))
          throw galat(400, "Peran dan status akun sendiri tidak dapat diubah dari sini.");
        // Sandi atau status berubah → semua perangkat akun itu keluar.
        if (isi.password || (isi.disabled && !ada.disabled)) isi.session_version = versiNaik(ada);
        await sbPatch("users?username=eq." + enc(username), isi);
      }
      audit(s, body.baru ? "user.create" : "user.update", username, { kolom: Object.keys(isi).filter((k) => k !== "session_version"),
        ...(isi.role && isi.role !== ada?.role ? { role: isi.role, dari: ada?.role || null } : {}) });
      const hasil = { ok: true, daftar: await daftarUntuk(s) };
      if (username === s.username && isi.session_version) Object.assign(hasil, await tokenSendiri(ada, isi.session_version));
      return hasil;
    },
    async akun_impor() {
      wajib("POST");
      const s = await pengelola();
      const baris = Array.isArray(body.baris) ? body.baris.slice(0, 200) : [];
      const ada = new Set(((await sbGet("users?select=username")) || []).map((u) => u.username));
      const dibuat = [], dilewati = [];
      for (const b of baris) {
        const username = teks(b?.username, 60).toLowerCase(), nama = teks(b?.nama, 120);
        if (!nama || !NAMA_AKUN.test(username) || ada.has(username)) { dilewati.push(username || nama || "-"); continue; }
        const awal = sandiAwal();
        await sbPost("users", { username, nama, jabatan: teks(b.jabatan, 200), noWA: teks(b.noWA, 30),
          role: PERAN.includes(b.role) && b.role !== "superadmin" && (b.role !== "kabag" || ["kabag", "superadmin"].includes(s.role)) ? b.role : "staf",
          password: await buatHash(awal, SUPA_URL, SUPA_KEY), must_change_pw: true });
        ada.add(username); dibuat.push({ username, nama, sandi: awal });
      }
      if (dibuat.length) audit(s, "user.import", null, { jumlah: dibuat.length });
      return { ok: true, dibuat, dilewati, daftar: await daftarUntuk(s) };
    },
    async akun_hapus() {
      wajib("POST");
      const s = await pengelola();
      const username = teks(body.username, 60);
      if (username === s.username) throw galat(400, "Tidak bisa menghapus akun sendiri.");
      const ada = await ambilAkun(username);
      if (!ada) throw galat(404, "Akun tidak ditemukan.");
      bolehKelola(s, ada);
      await sbDelete("users?username=eq." + enc(username));
      audit(s, "user.delete", username, { nama: ada.nama, role: ada.role });
      return { ok: true, daftar: await daftarUntuk(s) };
    },
    async akun_paksa_keluar() {
      wajib("POST");
      const s = await superadmin();
      const ada = await ambilAkun(teks(body.username, 60));
      if (!ada) throw galat(404, "Akun tidak ditemukan.");
      await sbPatch("users?username=eq." + enc(ada.username), { session_version: versiNaik(ada) });
      audit(s, "user.force_logout", ada.username);
      return { ok: true };
    },

    // ── Data bersama ────────────────────────────────────────
    async data_pengguna() { wajib("GET"); return { daftar: await daftarUntuk(await sesi()) }; },
    async data_jadwal() {
      wajib("GET");
      const u = await sesi();
      const r = await fetchDB(SUPA_URL + "/rest/v1/jadwal?" + kueriJadwal(query, u), { headers: { ...H(), Prefer: "count=exact" } }, 20000);
      const isi = await r.text();
      const cr = r.headers.get("content-range");
      if (cr) res.setHeader("Content-Range", cr);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      // 400 (kolom updated_at belum ada) dan 416 (melewati baris terakhir) dikenali pemanggil.
      if (!r.ok) {
        console.warn("[data_jadwal]", r.status, isi.slice(0, 160));
        res.status([400, 416].includes(r.status) ? r.status : 502).send(JSON.stringify({ error: "Agenda belum dapat dimuat." }));
        return undefined;
      }
      res.status(200).send(muatkan(saringTerbatas(isi, u)));
      return undefined;
    },
    async data_jadwal_simpan() {
      wajib("POST");
      const u = await sesi();
      if (HANYA_LIHAT.includes(u.role)) throw galat(403, "Akun ini hanya dapat melihat agenda.");
      const { id, data } = body;
      if (!/^[\w-]{1,40}$/.test(String(id ?? "")) || !data || typeof data !== "object" || Array.isArray(data))
        throw galat(400, "Data agenda tidak sah.");
      const ada = (await sbGet("jadwal?id=eq." + enc(id) + "&select=data"))?.[0]?.data || {};
      if (data.tertutup || !bolehLihatAgenda(u, ada)) throw galat(403, PESAN_TERBATAS);
      const tolak = galatAkses(u, ada, data);
      if (tolak) throw galat(403, tolak);
      const r = await fetchDB(SUPA_URL + "/rest/v1/jadwal", {
        method: "POST", headers: { ...H(), Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ id, data }),
      }, 20000);
      if (!r.ok) throw new Error("simpan agenda: " + r.status + " " + (await r.text()).slice(0, 160));
      return { ok: true };
    },
    // Perubahan diterapkan pada isi terbaru, dan hanya disimpan bila isi itu
    // belum disunting orang lain sejak dibaca; bila sudah, dibaca ulang.
    async data_jadwal_ubah() {
      wajib("POST");
      const u = await sesi();
      if (HANYA_LIHAT.includes(u.role)) throw galat(403, "Akun ini hanya dapat melihat agenda.");
      const ubahan = { ubah: body.ubah || {}, hapus: body.hapus || [], lapis: body.lapis || {}, catatan: body.catatan || [] };
      if (!/^[\w-]{1,40}$/.test(String(body.id ?? "")) || !ubahanSah(ubahan)) throw galat(400, "Data agenda tidak sah.");
      const alamat = "jadwal?id=eq." + enc(body.id);
      const pelaku = { actor: u.username, actor_role: u.role, at: new Date().toISOString() };
      for (let coba = 0; coba < 6; coba++) {
        if (coba) await new Promise((r) => setTimeout(r, 40 * coba + Math.random() * 60));
        const baris = (await sbGet(alamat + "&select=data,updated_at"))?.[0];
        if (!baris) throw galat(404, "Agenda ini sudah dihapus. Muat ulang aplikasi untuk melihat daftar terbaru.");
        const kini = baris.data || {};
        if (!bolehLihatAgenda(u, kini)) throw galat(403, PESAN_TERBATAS);
        const data = terapkanUbahan(kini, ubahan, pelaku);
        const tolak = galatAkses(u, kini, data);
        if (tolak) throw galat(403, tolak);
        const hasil = await sbPatch(alamat + "&updated_at=eq." + enc(baris.updated_at) + "&select=id", { data });
        if (Array.isArray(hasil) && hasil.length) return { ok: true, data: untukPembaca(u, data), sebelum: keadaanLama(kini) };
      }
      throw galat(409, "Agenda ini sedang disimpan oleh beberapa orang sekaligus. Coba lagi sebentar.");
    },
    async data_jadwal_hapus() {
      wajib("POST");
      const u = await sesi();
      if (!/^[\w-]{1,40}$/.test(String(body.id ?? ""))) throw galat(400, "Nomor agenda tidak sah.");
      const ev = (await sbGet("jadwal?id=eq." + enc(body.id) + "&select=data"))?.[0]?.data;
      if (!ev) return { ok: true };
      if (!bolehLihatAgenda(u, ev)) throw galat(403, PESAN_TERBATAS);
      const boleh = ["kabag", "kasubbag_protokol", "kasubbag_komdokpim", "admin_rk", "superadmin"].some((p) => punyaPeran(u, p));
      if (!boleh && ev.submittedBy !== u.username) throw galat(403, "Hanya pengusul, Admin RK, Kasubbag, atau Kabag yang dapat menghapus agenda ini.");
      await sbDelete("jadwal?id=eq." + enc(body.id));
      audit(u, "jadwal.hapus", String(body.id), { namaAcara: isTerbatas(ev) ? NAMA_SAMARAN : teks(ev.namaAcara, 200), tanggal: ev.tanggal || null, alur: ev.alur || null });
      return { ok: true };
    },
    async data_unggah() {
      wajib("POST");
      const u = await sesi();
      if (HANYA_LIHAT.includes(u.role)) throw galat(403, "Tidak berwenang.");
      const { bucket } = body;
      const jenis = String(body.jenis || "application/octet-stream"), ukuran = Number(body.ukuran || 0);
      if (!BUCKET_TULIS.includes(bucket)) throw galat(400, "Tempat berkas tidak dikenal.");
      if (!JENIS_BERKAS.test(jenis)) throw galat(400, "Jenis berkas tidak didukung. Pakai PDF, Word, atau gambar.");
      if (!(ukuran > 0) || ukuran > BERKAS_MAKS) throw galat(400, "Ukuran berkas maksimal 25 MB.");
      const rapi = (s, n) => teks(s, n).replace(/[^a-zA-Z0-9._-]/g, "_");
      const folder = teks(body.folder, 80).split("/").map((b) => rapi(b, 60)).filter((b) => b && !/^\.+$/.test(b)).join("/") || "lain";
      // Berkas agenda terbatas diberi nama acak: alamatnya tidak dapat ditebak dan tidak menyebut isinya.
      const akhiran = (/\.[a-z0-9]{2,5}$/i.exec(rapi(body.nama, 120)) || [""])[0].toLowerCase();
      const jalur = folder + "/" + (body.terbatas === true ? randomBytes(16).toString("hex") + akhiran : Date.now() + "_" + (rapi(body.nama, 120) || "berkas"));
      const r = await fetchDB(SUPA_URL + "/storage/v1/object/upload/sign/" + bucket + "/" + jalur, { method: "POST", headers: H(), body: "{}" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) { console.error("[data_unggah]", r.status, JSON.stringify(d).slice(0, 200)); throw galat(502, "Layanan unggah berkas sedang bermasalah. Coba lagi beberapa saat."); }
      return { upload_url: SUPA_URL + "/storage/v1" + d.url, public_url: SUPA_URL + "/storage/v1/object/public/" + bucket + "/" + jalur };
    },
    async data_berkas_hapus() {
      wajib("POST");
      const u = await sesi();
      if (HANYA_LIHAT.includes(u.role)) throw galat(403, "Tidak berwenang.");
      let jalur = ""; try { jalur = decodeURIComponent(teks(body.jalur, 400)); } catch { /* ditolak di bawah */ }
      if (!BUCKET_TULIS.includes(body.bucket) || !jalurSah(jalur)) throw galat(400, "Berkas tidak dikenal.");
      // Berkas yang masih dirujuk agenda mana pun tidak dihapus. Bila pemeriksaan
      // ini gagal, galatnya menghentikan penghapusan.
      const pola = enc('"*/object/public/' + body.bucket + "/" + teks(body.jalur, 400) + '*"');
      const dipakai = await sbGet("jadwal?select=id&limit=1&or=(" + KOLOM_BERKAS.map((k) => k + ".like." + pola).join(",") + ")");
      if (dipakai?.length) return { ok: true, masih_dipakai: true };
      const r = await fetchDB(SUPA_URL + "/storage/v1/object/" + body.bucket + "/" + jalur, { method: "DELETE", headers: H() });
      if (!r.ok && r.status !== 404 && r.status !== 400) throw new Error("hapus berkas: " + r.status);
      audit(u, "berkas.hapus", body.bucket + "/" + jalur);
      return { ok: true };
    },
    async data_setelan() {
      wajib("GET"); const u = await sesi();
      if (query.kunci === "struktur_organisasi") {
        if (u.role !== "superadmin") throw galat(403, "Hanya superadmin.");
        return { nilai: (await sbGet("pengaturan_aplikasi?kunci=eq.struktur_organisasi&select=nilai"))?.[0]?.nilai || null };
      }
      return { daftar: await sbGet("pengaturan_aplikasi?kunci=in.(kata_hari_ini,kutipan_putaran,penandatangan,struktur_organisasi)" +
        "&select=kunci,mode:nilai->>mode,teks:nilai->>teks,daftar:nilai->daftar,nama:nilai->>nama,nip:nilai->>nip,oleh:nilai->>oleh,pada:nilai->>pada") };
    },
    // Sebutan bagian yang berlaku, untuk halaman tanpa login.
    async data_mode() {
      wajib("GET");
      const d = await sbGet("pengaturan_aplikasi?kunci=eq.struktur_organisasi&select=mode:nilai->>mode");
      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
      return { mode: d?.[0]?.mode === "bagian_umum" ? "bagian_umum" : "prokopim" };
    },

    // ── Konsol superadmin ───────────────────────────────────
    async sa_tabel() {
      wajib("GET"); await superadmin();
      const pk = TABEL_SA[query.t];
      if (!pk) throw galat(400, "Tabel tidak dikenal.");
      const lim = Math.min(Math.max(parseInt(query.limit, 10) || 400, 1), 1000), dari = Math.max(parseInt(query.offset, 10) || 0, 0);
      const kolom = query.t === "push_subscriptions" && query.ringkas ? "username" : "*";
      let k = query.t + "?select=" + kolom + "&limit=" + lim + "&offset=" + dari + "&order=" + (query.t === "audit_log" && query.baru ? "at.desc" : pk + (query.baru ? ".desc" : ".asc"));
      if (query.t === "audit_log") {
        if (query.actor) k += "&actor=eq." + enc(teks(query.actor, 60));
        if (query.action) k += "&action=ilike." + enc("*" + teks(query.action, 60).replace(/[*%]/g, "") + "*");
        if (/^\d{4}-\d{2}-\d{2}$/.test(query.tgl || "")) k += "&at=gte." + query.tgl + "T00:00:00&at=lte." + query.tgl + "T23:59:59";
      }
      const r = await fetchDB(SUPA_URL + "/rest/v1/" + k, { headers: { ...H(), Prefer: "count=exact" } }, 20000);
      if (r.status === 416) return { baris: [], total: null };
      if (!r.ok) throw galat(502, "Tabel " + query.t + " tidak terbaca (HTTP " + r.status + ").");
      const total = parseInt((r.headers.get("content-range") || "").split("/")[1], 10);
      const baris = JSON.parse(muatkan(JSON.stringify(tanpaRahasia(await r.json()))));
      return { baris, total: Number.isFinite(total) ? total : null };
    },
    async sa_hapus() {
      wajib("POST");
      const u = await superadmin();
      if (!HAPUS_SA.includes(body.tabel) || !/^[\w-]{1,60}$/.test(String(body.id ?? ""))) throw galat(400, "Data tidak dikenal.");
      await sbDelete(body.tabel + "?id=eq." + enc(body.id));
      audit(u, "data.delete", body.tabel + ":" + body.id);
      return { ok: true };
    },
    async sa_objek() {
      wajib("POST"); await superadmin();
      if (!BUCKET_SA.includes(body.bucket)) throw galat(400, "Bucket tidak dikenal.");
      const r = await fetchDB(SUPA_URL + "/storage/v1/object/list/" + body.bucket, {
        method: "POST", headers: H(),
        body: JSON.stringify({ prefix: teks(body.prefix, 400), limit: 1000, offset: Math.max(Number(body.offset) || 0, 0), sortBy: { column: "name", order: "asc" } }),
      }, 20000);
      if (!r.ok) throw galat(502, "Daftar berkas " + body.bucket + " gagal (HTTP " + r.status + ").");
      return { objek: ((await r.json()) || []).filter(Boolean).map((o) => ({ name: o.name, id: o.id || null })) };
    },
    // Persetujuan dua orang untuk pencadangan: sandi keduanya diperiksa di sini.
    async sa_otorisasi() {
      wajib("POST");
      const s = await superadmin();
      const satu = async (x, peran, sebutan) => {
        const u = await periksaSandi(x?.username, x?.password);
        if (!u || u.disabled || u.role !== peran) throw galat(400, "Akun atau password " + sebutan + " tidak sesuai.");
        return u.username;
      };
      const kabag = await satu(body.kabag, "kabag", "Kabag");
      const kasubbag_protokol = await satu(body.kasubbag, "kasubbag_protokol", "Kasubbag Protokol");
      audit(s, "backup.otorisasi", null, { kabag, kasubbag_protokol });
      return { ok: true, kabag, kasubbag_protokol };
    },
    async sa_audit() {
      wajib("POST");
      const u = await superadmin();
      if (!["auth.logout_superadmin", "backup.export_full"].includes(body.action)) throw galat(400, "Catatan tidak dikenal.");
      await audit(u, body.action, null, tanpaRahasia(body.detail || null));
      return { ok: true };
    },
  };
  const tokenSendiri = async (u, session_version) => { const t = await terbitkanSesi({ ...u, session_version }); return { token: t.token, ttl_ms: t.ttl_ms }; };

  if (!Object.hasOwn(aksi, op)) return res.status(400).json({ error: "Permintaan tidak dikenal." });
  try {
    const hasil = await aksi[op]();
    if (hasil !== undefined) return res.status(200).json(hasil);
    return undefined;
  } catch (e) {
    if (e.untukPengguna) return res.status(e.status).json({ error: e.message });
    if (adalahGangguan(e)) return res.status(503).json({ error: PESAN_GANGGUAN });
    console.error("[data]", op, String(e.message || e).slice(0, 300));
    return res.status(500).json({ error: "Terjadi kesalahan di peladen. Coba lagi beberapa saat." });
  }
}

/** Sandi awal acak yang mudah dibacakan (tanpa huruf/angka yang mirip). */
function sandiAwal() {
  const h = "abcdefghjkmnpqrstuvwxyz23456789";
  return [...randomBytes(10)].map((b) => h[b % h.length]).join("");
}
