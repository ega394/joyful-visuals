// api/_instagram.mjs — membaca postingan akun Instagram resmi (@humas_tarakan)
//
// Untuk IKU 3 (komunikasi pimpinan tepat waktu): berita kegiatan dianggap
// selesai saat TERBIT di akun resmi, paling lambat 24 jam sesudah acara
// (keputusan Kabag 22 Oktober 2026). Pencocokan postingan dengan agenda
// dilakukan di peramban (src/lib/beritaInstagram.js); modul ini hanya
// mengambil dan menyimpan postingannya.
//
// Dua jalur resmi Meta, dikenali dari awalan tokennya:
//   - "EAA…" Unified login (aplikasi Meta yang dibuat sejak akhir 2026):
//     graph.facebook.com, dibaca lewat nomor akun, token tidak perlu diperpanjang.
//   - "EAA…" dari Facebook login: token pengelola Halaman Facebook yang tertaut
//     ke akun Instagram. Yang disimpan token Halamannya, karena tidak punya
//     tanggal habis bila berasal dari token pengelola yang sudah diperpanjang.
//   - lainnya: Instagram login (aplikasi lama): graph.instagram.com, 60 hari.
// Modul ini hanya membaca; tidak ada panggilan yang mengunggah atau menghapus.
//
// TOKEN
//   - Token awal diisi di Vercel sebagai IG_TOKEN (lihat docs/PANDUAN-INSTAGRAM.md).
//   - Jalur lama: masa berlakunya 60 hari. Jadwal harian (notif-cron) memperpanjangnya
//     sebelum habis; token hasil perpanjangan disimpan di tabel
//     `instagram_akun` (tertutup bagi kunci publik) dan diutamakan daripada
//     IG_TOKEN. Mengganti IG_TOKEN di Vercel dengan token baru tetap bisa:
//     token di tabel ditimpa bila IG_TOKEN berbeda dari yang terakhir dipasang.
//   - Token tidak pernah dikirim ke peramban dan tidak pernah dicatat di log.
//
// Tabel: supabase-migrations/2026-10-22_instagram.sql. Hanya kunci layanan.

// TANPA TOKEN: postingan juga dapat diisi dari berkas ekspor Meta Business Suite
// (simpanUnggahan). Rentang yang tercakup setiap unggahan dicatat sebagai baris
// "cakupan:…" di tabel yang sama, supaya acara di luar rentang itu tidak
// dianggap belum diberitakan.

import basis from "./_basis.js";
import { kodePostingan, gabungCakupan } from "../src/lib/eksporInstagram.js";
const { fetchDB } = basis;

const AKUN_RESMI = "humas_tarakan";
const terpadu = (token) => /^EAA/.test(token || "");
const alamat = (token) => (terpadu(token) ? "https://graph.facebook.com" : "https://graph.instagram.com");
const KOLOM = "id,caption,permalink,timestamp,media_type";
export const JEDA_SINKRON_MS = 15 * 60 * 1000;   // paling sering sekali per 15 menit
const PERPANJANG_BILA_SISA_HARI = 30;
const MAKS_HALAMAN = 20;                          // 20 × 100 postingan sekali jalan

const SUPA_URL = () => process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = () => process.env.SUPABASE_SERVICE_KEY || "";
const H = (prefer) => ({
  "Content-Type": "application/json", apikey: SUPA_KEY(), Authorization: "Bearer " + SUPA_KEY(),
  ...(prefer ? { Prefer: prefer } : {}),
});

export const instagramDisiapkan = () => !!(process.env.IG_TOKEN && SUPA_KEY());

// Sidik token: cukup untuk mengenali "IG_TOKEN sudah diganti" tanpa
// menyimpan atau membandingkan tokennya sendiri di mana-mana selain tabel.
function sidik(t) {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return String(t.length) + ":" + (h >>> 0).toString(36);
}

async function sb(path, init = {}) {
  const r = await fetchDB(`${SUPA_URL()}/rest/v1/${path}`, { ...init, headers: { ...H(init.prefer), ...(init.headers || {}) } });
  const teks = await r.text();
  if (!r.ok) throw new Error(`supabase ${r.status}: ${teks.slice(0, 200)}`);
  // return=minimal membalas 201/204 tanpa isi.
  return teks ? JSON.parse(teks) : null;
}

async function bacaAkun() {
  const rows = await sb("instagram_akun?id=eq.1&select=*");
  return rows?.[0] || null;
}
async function simpanAkun(patch) {
  await sb("instagram_akun?on_conflict=id", {
    method: "POST", prefer: "resolution=merge-duplicates,return=minimal",
    body: JSON.stringify([{ id: 1, ...patch }]),
  });
}

// Tautan `paging.next` dari Meta sudah memuat token; buang token dan host,
// karena ig() memasangnya sendiri.
export function jalurBerikut(next) {
  const u = new URL(next);
  u.searchParams.delete("access_token");
  return u.pathname.replace(/^\/(v[\d.]+\/)?/, "") + (u.search ? u.search : "");
}

// Galat Graph API memuat pesan yang aman ditampilkan; token tidak pernah ikut.
async function ig(path, token, f = fetch) {
  const url = `${alamat(token)}/${path}${path.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(token)}`;
  const r = await f(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = new Error((j.error && j.error.message) || `Instagram ${r.status}`);
    e.kode = j.error && j.error.code;
    throw e;
  }
  return j;
}

/**
 * Jalur Halaman Facebook: akun Instagram resmi yang tertaut ke salah satu
 * Halaman milik pemegang token, berikut token Halamannya. Null bila tidak ada.
 */
async function lewatHalaman(token, f) {
  const tertaut = encodeURIComponent("instagram_business_account{id,username}");
  const milik = (x) => x?.instagram_business_account?.username === AKUN_RESMI;
  const daftar = (await ig(`me/accounts?fields=access_token,${tertaut}&limit=100`, token, f).catch(() => ({}))).data || [];
  let hal = daftar.find(milik);
  if (!hal) {   // yang dipasang mungkin sudah token Halaman
    const me = await ig(`me?fields=${tertaut}`, token, f).catch(() => null);
    if (!milik(me)) return null;
    hal = { ...me, access_token: token };
  }
  const t = hal.access_token || token;
  const habis = (await ig("debug_token?input_token=" + encodeURIComponent(t), token, f).catch(() => ({}))).data?.expires_at || 0;
  if (habis && habis * 1000 - Date.now() < 2 * 86400000)
    throw new Error("Token ini hanya berlaku sebentar. Perpanjang dulu di Access Token Debugger (Extend Access Token), lalu ganti IG_TOKEN.");
  const a = hal.instagram_business_account;
  return { id: String(a.id), username: a.username, token: t, kedaluwarsa: habis ? new Date(habis * 1000).toISOString() : null };
}

/**
 * Akun Instagram milik token. Pada Unified login "me" adalah pengguna sistem,
 * bukan akun Instagram, jadi akunnya dicari dari aset yang diberikan ke token.
 * Daftar itu bisa kosong bila aplikasi dan akun berada di portofolio yang sama;
 * karena itu cakupan izin token diperiksa sebagai cadangan.
 */
async function kenaliAkun(token, f) {
  if (!terpadu(token)) {
    const me = await ig("me?fields=user_id,username", token, f);
    return { id: String(me.user_id || me.id || ""), username: me.username };
  }
  let galat = null;
  const coba = (jalur) => ig(jalur, token, f).catch((e) => { galat = galat || e; return {}; });
  let akun = (await coba("me/assigned_instagram_accounts?fields=id,username&limit=100")).data || [];
  if (!akun.length) {
    const hal = await lewatHalaman(token, f);
    if (hal) return hal;
  }
  if (!akun.length) {
    const izin = (await coba("debug_token?input_token=" + encodeURIComponent(token))).data?.granular_scopes || [];
    const id = [...new Set(izin.filter((s) => /^instagram_/.test(s.scope)).flatMap((s) => s.target_ids || []))].slice(0, 10);
    akun = (await Promise.all(id.map((x) => coba(`${x}?fields=id,username`)))).filter((a) => a.username);
  }
  const pilih = akun.find((a) => a.username === AKUN_RESMI) || (akun.length === 1 ? akun[0] : null);
  if (pilih) return { id: String(pilih.id), username: pilih.username };
  if (akun.length) throw new Error(`Token memuat beberapa akun, tetapi bukan @${AKUN_RESMI}.`);
  throw new Error(galat ? galat.message : `Token belum diberi akses ke akun @${AKUN_RESMI}.`);
}

/** Token yang berlaku: dari tabel bila masih milik IG_TOKEN yang sama, selain itu IG_TOKEN. */
async function tokenBerlaku(akun) {
  const env = process.env.IG_TOKEN || "";
  if (akun?.token && akun.sumber_sidik === sidik(env)) return { token: akun.token, akun };
  // IG_TOKEN baru (atau pertama kali): pasang ulang dari awal.
  const baru = { token: env, sumber_sidik: sidik(env), token_kedaluwarsa: null, token_diperbarui: new Date().toISOString(), username: null, ig_user_id: null, galat: null, galat_perpanjang: null };
  await simpanAkun(baru);
  return { token: env, akun: { ...(akun || {}), ...baru } };
}

/** Perpanjang token bila sisa masa berlakunya kurang dari 30 hari (atau belum diketahui). */
export async function perpanjangToken({ f = fetch, sekarang = Date.now() } = {}) {
  if (!instagramDisiapkan()) return { nonaktif: true };
  const { token, akun } = await tokenBerlaku(await bacaAkun());
  if (terpadu(token)) return { diperpanjang: false };   // token pengguna sistem: tidak ada perpanjangan
  const habis = akun.token_kedaluwarsa ? Date.parse(akun.token_kedaluwarsa) : 0;
  const umur = sekarang - Date.parse(akun.token_diperbarui || 0);
  if (habis && habis - sekarang > PERPANJANG_BILA_SISA_HARI * 86400000) return { diperpanjang: false };
  if (umur < 24 * 3600000) return { diperpanjang: false };   // Meta: token minimal berumur 24 jam
  try {
    const j = await ig(`refresh_access_token?grant_type=ig_refresh_token`, token, f);
    await simpanAkun({
      token: j.access_token, token_kedaluwarsa: new Date(sekarang + (j.expires_in || 0) * 1000).toISOString(),
      token_diperbarui: new Date(sekarang).toISOString(), galat_perpanjang: null,
    });
    return { diperpanjang: true };
  } catch (e) {
    await simpanAkun({ galat_perpanjang: e.message.slice(0, 200) });
    return { diperpanjang: false, galat: e.message };
  }
}

/**
 * Ambil postingan terbaru dan simpan. Berhenti di postingan yang lebih tua
 * dari `sejak` (YYYY-MM-DD) atau yang sudah tersimpan sebelumnya.
 */
export async function sinkronPostingan({ sejak, paksa = false, f = fetch, sekarang = Date.now() } = {}) {
  if (!instagramDisiapkan()) return { nonaktif: true };
  let { token, akun } = await tokenBerlaku(await bacaAkun());
  if (!paksa && akun.sinkron_at && sekarang - Date.parse(akun.sinkron_at) < JEDA_SINKRON_MS) {
    return { dilewati: true };
  }
  try {
    if (!akun.username || !akun.ig_user_id) {
      const a = await kenaliAkun(token, f);
      akun = { ...akun, username: a.username, ig_user_id: a.id };
      await simpanAkun({ username: a.username, ig_user_id: a.id, ...(a.token ? { token: a.token, token_kedaluwarsa: a.kedaluwarsa } : {}) });
      if (a.token) token = a.token;
    }
    // Cukup ambil yang belum tersimpan: berhenti begitu bertemu postingan
    // lama (kecuali `sejak` lebih awal dari isi tabel — pengisian awal).
    const terakhir = (await sb("instagram_postingan?select=terbit_at&id=not.like.cakupan:*&order=terbit_at.desc&limit=1"))?.[0]?.terbit_at;
    const tertua = (await sb("instagram_postingan?select=terbit_at&id=not.like.cakupan:*&order=terbit_at.asc&limit=1"))?.[0]?.terbit_at;
    const batasSejak = sejak ? Date.parse(sejak + "T00:00:00+08:00") : 0;
    const isiAwal = !tertua || (batasSejak && Date.parse(tertua) > batasSejak + 86400000);

    let url = `${terpadu(token) ? akun.ig_user_id : "me"}/media?fields=${KOLOM}&limit=${isiAwal ? 100 : 30}`;
    let baru = 0;
    for (let hal = 0; hal < MAKS_HALAMAN && url; hal++) {
      const j = await ig(url, token, f);
      const rows = (j.data || []).map((m) => ({
        id: String(m.id), caption: m.caption || "", permalink: m.permalink || null,
        terbit_at: m.timestamp ? new Date(m.timestamp).toISOString() : null, media_type: m.media_type || null,
        diambil_at: new Date(sekarang).toISOString(),
      })).filter((r) => r.terbit_at);
      if (rows.length) {
        await sb("instagram_postingan?on_conflict=id", {
          method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: JSON.stringify(rows),
        });
        baru += rows.length;
      }
      const paling = rows.length ? Date.parse(rows[rows.length - 1].terbit_at) : 0;
      const lewatSejak = batasSejak && paling && paling < batasSejak;
      const sudahAda = !isiAwal && terakhir && paling && paling < Date.parse(terakhir) - 3 * 86400000;
      const next = j.paging && j.paging.next;
      // Tautan `next` dari Meta sudah memuat token; ambil hanya bagian setelah host.
      url = !lewatSejak && !sudahAda && next ? jalurBerikut(next) : null;
    }
    await simpanAkun({ sinkron_at: new Date(sekarang).toISOString(), sinkron_ok_at: new Date(sekarang).toISOString(), galat: null });
    return { ok: true, diambil: baru };
  } catch (e) {
    await simpanAkun({ sinkron_at: new Date(sekarang).toISOString(), galat: e.message.slice(0, 300) });
    return { ok: false, galat: e.message };
  }
}

/**
 * Status sambungan dan postingan dalam rentang tanggal — untuk peramban.
 * Berhalaman, karena Supabase memotong satu jawaban pada 1.000 baris tanpa
 * pemberitahuan; postingan yang terpotong akan terhitung "belum terbit".
 */
const HALAMAN_BACA = 1000;
export async function bacaPostingan({ sejak, sampai }) {
  if (!SUPA_KEY()) return { status: { tersambung: false, alasan: "Kunci layanan basis data belum diisi di Vercel." }, postingan: [] };
  const akun = instagramDisiapkan() ? await bacaAkun().catch(() => null) : null;
  const lewatToken = !!akun?.sinkron_ok_at && !akun.galat;
  const unggahan = lewatToken ? [] : await sb("instagram_postingan?select=caption,terbit_at,diambil_at&id=like.cakupan:*&order=diambil_at.desc&limit=500") || [];
  if (!lewatToken && !unggahan.length && !instagramDisiapkan())
    return { status: { tersambung: false, alasan: "Belum ada berkas ekspor Instagram yang diunggah." }, postingan: [] };
  const batas = sejak ? new Date(sejak + "T00:00:00+08:00").toISOString() : new Date(Date.now() - 400 * 86400000).toISOString();
  const akhir = sampai ? `&terbit_at=lt.${encodeURIComponent(new Date(Date.parse(sampai + "T00:00:00+08:00") + 86400000).toISOString())}` : "";
  const postingan = [];
  for (let offset = 0; offset < 20 * HALAMAN_BACA; offset += HALAMAN_BACA) {
    const rows = await sb(`instagram_postingan?select=id,caption,permalink,terbit_at,media_type&id=not.like.cakupan:*&terbit_at=gte.${encodeURIComponent(batas)}${akhir}`
      + `&order=terbit_at.desc,id.desc&limit=${HALAMAN_BACA}&offset=${offset}`) || [];
    postingan.push(...rows);
    if (rows.length < HALAMAN_BACA) break;
  }
  // Postingan yang sama dapat masuk lewat token dan lewat berkas.
  const terlihat = new Set();
  const unik = postingan.filter((p) => { const k = kodePostingan(p.permalink) || p.id; return !terlihat.has(k) && terlihat.add(k); });
  if (unggahan.length) {
    const c = unggahan.map((u) => ({ ...JSON.parse(u.caption || "{}"), sampai: Date.parse(u.terbit_at), pada: u.diambil_at }));
    return {
      status: { tersambung: true, sumber: "unggahan", username: AKUN_RESMI, sinkron_at: c[0].pada, oleh: c[0].oleh || null, cakupan: gabungCakupan(c), galat: null },
      postingan: unik,
    };
  }
  return {
    status: {
      tersambung: lewatToken,
      username: akun?.username || null,
      sinkron_at: akun?.sinkron_ok_at || null,
      token_kedaluwarsa: akun?.token_kedaluwarsa || null,
      galat: akun?.galat || akun?.galat_perpanjang || null,
    },
    postingan: unik,
  };
}

/**
 * Simpan postingan dari berkas ekspor. Peramban mengirimnya bertahap; `cakupan`
 * ({dari, sampai} epoch ms) hanya disertakan pada kiriman terakhir, sehingga
 * unggahan yang terputus tidak pernah dianggap lengkap.
 */
export async function simpanUnggahan({ postingan, cakupan, oleh, sekarang = Date.now() }) {
  const tolak = (pesan) => { throw Object.assign(new Error(pesan), { salahIsi: true }); };
  if (!Array.isArray(postingan) || postingan.length > 500) tolak("Isi unggahan tidak sah.");
  const pada = new Date(sekarang).toISOString();
  const rows = new Map(postingan.map((p) => {
    const kode = kodePostingan(p?.permalink), t = Date.parse(p?.terbit_at || "");
    if (!kode || !(t > Date.UTC(2010, 9, 1)) || t > sekarang + 10 * 60000) tolak("Ada postingan tanpa tautan atau jam terbit yang sah.");
    return ["kode:" + kode, {
      id: "kode:" + kode, caption: String(p.caption || "").slice(0, 5000), permalink: `https://www.instagram.com/p/${kode}/`,
      terbit_at: new Date(t).toISOString(), media_type: p.media_type ? String(p.media_type).slice(0, 40) : null, diambil_at: pada,
    }];
  }));
  if (cakupan) {
    const { dari, sampai } = cakupan;
    if (!(dari > 0) || !(sampai > dari) || sampai > sekarang + 10 * 60000 || sampai - dari > 370 * 86400000) tolak("Rentang tanggal unggahan tidak sah.");
    const id = `cakupan:${dari}-${sampai}`;
    rows.set(id, { id, caption: JSON.stringify({ dari, oleh }), permalink: null, terbit_at: new Date(sampai).toISOString(), media_type: "CAKUPAN", diambil_at: pada });
  }
  if (rows.size) await sb("instagram_postingan?on_conflict=id", {
    method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: JSON.stringify([...rows.values()]),
  });
  return { ok: true, disimpan: postingan.length };
}
