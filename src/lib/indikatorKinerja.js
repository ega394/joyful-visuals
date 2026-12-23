/**
 * src/lib/indikatorKinerja.js — Indikator Kinerja Bagian Prokopim
 *
 * Kinerja: Meningkatnya kualitas pelayanan keprotokolan dan komunikasi pimpinan.
 *
 *  IKU 1  Nilai kepuasan pimpinan atas layanan keprotokolan & komunikasi
 *         pimpinan — survei triwulanan WK/WWK (tahap berikutnya).
 *  IKU 2  Persentase kegiatan pimpinan yang dilayani sesuai standar
 *         keprotokolan — Kasubbag Protokol. Dihitung di standarProtokol.js.
 *  IKU 3  Persentase layanan komunikasi pimpinan yang diselesaikan tepat
 *         waktu — Kasubbag Komdokpim. Dihitung di berkas ini.
 *
 * Keputusan Kabag (22 Oktober 2026): target ketiganya 90; berita paling lambat
 * 24 jam sesudah acara; kegiatan yang diwakilkan ke pejabat lain tidak dihitung.
 * Keputusan Kabag (23 Desember 2026), berlaku untuk semua periode:
 *
 * IKU 3 — tiga satuan layanan. Yang diukur adalah saat pekerjaan selesai DI
 * TANGAN tim komunikasi, bukan lamanya menunggu pihak lain:
 *
 *  Naskah sambutan  setiap agenda tayang berjenis Sambutan. Selesai = saat versi
 *                   yang akhirnya disahkan diteruskan ke Kabag; tanpa catatan
 *                   itu, saat disahkan. Yang dipakai pengesahan PERTAMA: naskah
 *                   yang dibuka kembali karena acaranya berubah tidak menjadi
 *                   terlambat. Naskah di luar aplikasi dicatat dengan berkasnya
 *                   (`sambutanLuar`). Tenggat = 12 jam kerja sebelum acara. Untuk
 *                   kegiatan mendadak, atau jadwal yang baru disetujui kurang
 *                   dari 24 jam kerja sebelum acara: sebelum acara dimulai.
 *                   Naskah tetap dihitung bila pimpinan diwakilkan, dan tidak
 *                   ditagih bila pimpinan tidak hadir tanpa wakil.
 *  Berita kegiatan  setiap agenda tayang yang DIHADIRI WK atau WWK. Tenggat =
 *                   24 jam sesudah acara selesai. Selesai = saat bahannya
 *                   (caption atau rilis) disetujui, atau saat terbit, mana yang
 *                   lebih dulu. Jam terbit di akun resmi (lib/beritaInstagram.js)
 *                   atau yang dicatat manual (`beritaTerbit`) dilaporkan
 *                   tersendiri, karena akunnya dikelola pihak lain.
 *                   Kehadiran yang belum dikonfirmasi dianggap hadir bila berita
 *                   yang tertaut menyebut WK atau WWK. Catatan kehadiran di
 *                   agenda tidak diubah.
 *  Dokumentasi      agenda yang sama, sejak DOKUMENTASI_SEJAK. Terpenuhi bila
 *                   beritanya sudah ada, atau tautan foto/videonya dicatat
 *                   (`dokumentasi`) sampai batas pencatatan.
 *
 * "Belum tercatat" tidak sama dengan "terlambat": sampai akhir hari kerja
 * ketiga sesudah acara layanannya menunggu catatan dan tidak dihitung. Sesudah
 * itu barulah dihitung belum selesai.
 *
 * Pengecualian beralasan (`komunikasiKecuali[jenis]`) hanya ditetapkan Kabag:
 * "tidak_publikasi" (berita) atau "luar_kendali" (semua jenis).
 *
 * Tepat waktu   = tepat ÷ (tepat + terlambat + belum selesai) → nilai IKU 3.
 * Diselesaikan  = (tepat + terlambat) ÷ pembagi yang sama → dilaporkan.
 * Kegiatan mendadak ikut dihitung dan disebutkan tersendiri.
 */
import { epochMulai, epochSelesai } from "./zona.js";
import { akhirHariKerjaKe, jamKerjaAntara, kurangiJamKerja } from "./urgensi.js";
import { cocokkanBerita, menyebutPimpinan, KUAT } from "./beritaInstagram.js";

export const TARGET = 90;
export const BATAS_SAMBUTAN_JAM_KERJA = 12;
export const BATAS_BERITA_JAM = 24;

// Waktu persetujuan caption/rilis baru dicatat sejak fitur ini dipasang.
// Berita untuk acara sebelum tanggal ini tidak punya catatan waktu, sehingga
// tidak dihitung sama sekali — bukan dianggap terlambat.
export const BERITA_DICATAT_SEJAK = "2026-10-23";

// Bila akun Instagram resmi tersambung, berita diukur dari JAM TERBIT
// postingan — yang bisa dibaca mundur. Dihitung mulai Triwulan IV 2026, kecuali
// untuk periode yang tercakup berkas ekspor: seluruh isi berkas dihitung.
export const BERITA_TERBIT_SEJAK = "2026-10-01";

// Dokumentasi dihitung sejak tautannya dapat dicatat di aplikasi.
export const DOKUMENTASI_SEJAK = "2026-12-24";

export const BATAS_MENDADAK_JAM_KERJA = 24;
export const BATAS_CATATAN_HARI_KERJA = 3;

export const JENIS_LAYANAN = { sambutan: "Naskah sambutan", berita: "Berita kegiatan", dokumentasi: "Dokumentasi" };
export const PENGECUALIAN = { tidak_publikasi: "Tidak untuk dipublikasikan", luar_kendali: "Di luar kendali Komdok" };

const JAM = 3600000;
const SAMBUTAN_JENIS = ["Sambutan", "Sambutan membuka acara"];

export function perluSambutan(ev) {
  return !!ev && SAMBUTAN_JENIS.includes(ev.jenisKegiatan);
}

/** "hadir" | "tidak" | "belum" — kehadiran WK/WWK sendiri pada agenda. */
export function kehadiranPimpinan(ev) {
  if (!ev) return "belum";
  if (ev.statusWK === "hadir" || ev.statusWWK === "hadir") return "hadir";
  const untukWK = (ev.untukPimpinan || []).includes("walikota");
  const untukWWK = (ev.untukPimpinan || []).includes("wakilwalikota") || !!ev.delegasiKeWWK;
  const belumWK = untukWK && !ev.delegasiKeWWK && !ev.statusWK;
  const belumWWK = untukWWK && !ev.statusWWK;
  return belumWK || belumWWK ? "belum" : "tidak";
}

/** Pimpinan memutuskan tidak hadir dan tidak ada yang mewakili. */
function tidakHadirTanpaWakil(ev) {
  const status = [];
  if ((ev.untukPimpinan || []).includes("walikota") && !ev.delegasiKeWWK) status.push(ev.statusWK);
  if ((ev.untukPimpinan || []).includes("wakilwalikota") || ev.delegasiKeWWK) status.push(ev.statusWWK);
  return status.length > 0 && status.every((x) => x === "tidak_hadir");
}

/** Waktu entri riwayat TERAKHIR dengan salah satu aksi, atau null. */
export function waktuTerakhir(ev, aksi) {
  const tl = Array.isArray(ev && ev.timeline) ? ev.timeline : [];
  let t = null;
  for (const e of tl) {
    if (!e || !aksi.includes(e.action)) continue;
    const at = Date.parse(e.at);
    if (!Number.isNaN(at) && (t === null || at > t)) t = at;
  }
  return t;
}

/**
 * Kegiatan mendadak menurut saat agenda PERTAMA KALI masuk ke aplikasi (dibuat
 * atau diajukan). Jadwal yang ditarik lalu ditayangkan ulang tidak menjadi
 * mendadak karenanya. Tanpa catatan waktu masuk, kegiatan dianggap biasa dan
 * tetap dihitung.
 */
const AKSI_MASUK = ["create", "submit", "forward_to_kabag", "publish"];
export function kegiatanMendadak(ev) {
  const mulai = epochMulai(ev || {});
  const masuk = Math.min(...(Array.isArray(ev?.timeline) ? ev.timeline : [])
    .filter((e) => e && AKSI_MASUK.includes(e.action)).map((e) => Date.parse(e.at)).filter((t) => !Number.isNaN(t)));
  if (Number.isNaN(mulai) || !Number.isFinite(masuk)) return false;
  return jamKerjaAntara(masuk, mulai) < BATAS_MENDADAK_JAM_KERJA;
}

const waktuPertama = (ev, aksi) => Math.min(...(Array.isArray(ev?.timeline) ? ev.timeline : [])
  .filter((e) => e && e.action === aksi).map((e) => Date.parse(e.at)).filter((t) => !Number.isNaN(t)));

/** Jadwal pertama kali disetujui Kabag kurang dari 24 jam kerja sebelum dimulai. */
export function disetujuiMenjelang(ev) {
  const mulai = epochMulai(ev || {}), t = waktuPertama(ev, "publish");
  return !Number.isNaN(mulai) && Number.isFinite(t) && jamKerjaAntara(t, mulai) < BATAS_MENDADAK_JAM_KERJA;
}

/**
 * Saat naskah selesai di tangan tim: ms, null (belum), undefined (selesai tanpa
 * catatan waktu). Naskah yang masih di meja Kabag sudah terhitung; bila
 * dikembalikan, ia kembali menjadi belum selesai.
 */
export function saatNaskahSelesai(ev) {
  const luar = Date.parse(ev.sambutanLuar?.selesai_at || "");
  const calon = Number.isNaN(luar) ? [] : [luar];
  const r = (Array.isArray(ev.sambutanRiwayat) ? ev.sambutanRiwayat : []).filter((e) => e && !Number.isNaN(Date.parse(e.at)));
  const sah = r.findIndex((e) => e.aksi === "disahkan");
  let ada = false;
  if (ev.sambutanFile || ev.sambutanSah) {
    // Pengesahan pertama; yang belum pernah disahkan: naskah yang kini di meja Kabag.
    const batas = sah >= 0 ? sah : ev.sambutanStatus === "diajukan" ? r.length : -1;
    const serah = r.slice(0, Math.max(0, batas)).reverse().find((e) => e.aksi === "diteruskan" || (e.aksi === "diajukan" && e.ke === "kabag"));
    // Diteruskan lalu dikembalikan bukan versi yang disahkan.
    const kembali = serah && r.slice(r.indexOf(serah), batas).some((e) => e.aksi === "dikembalikan");
    if (serah && !kembali) calon.push(Date.parse(serah.at));
    else if (sah >= 0) calon.push(Date.parse(r[sah].at));
    else if (ev.sambutanSah) {
      ada = true;
      const t = Math.min(Date.parse(ev.sambutanSelesaiAt || "") || Infinity, waktuPertama(ev, "sambutan_disahkan"));
      if (Number.isFinite(t)) calon.push(t);
    }
  }
  return calon.length ? Math.min(...calon) : ada ? undefined : null;
}

function pelakuTerakhir(ev, aksi) {
  const tl = Array.isArray(ev && ev.timeline) ? ev.timeline : [];
  for (let i = tl.length - 1; i >= 0; i--) if (tl[i] && aksi.includes(tl[i].action)) return tl[i].actor || null;
  return null;
}

export function bacaEvaluasi(ev) {
  let d = ev && ev.evaluasi;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
  return d || {};
}

/** Catatan terbit manual pada agenda (`beritaTerbit`) bila waktunya sah, selain itu null. */
export function catatanTerbit(ev) {
  const c = ev && ev.beritaTerbit;
  return c && !Number.isNaN(Date.parse(c.terbit_at || "")) ? c : null;
}

/**
 * Memeriksa isian "Catat berita terbit". `lokal` = "YYYY-MM-DDTHH:mm" WITA.
 * Mengembalikan { galat } atau { terbit_at, permalink }. Rentangnya sama dengan
 * pencocokan otomatis: sejak 2 jam sebelum acara, dan tidak di masa depan.
 */
export function periksaCatatanTerbit(ev, { tautan, lokal }, sekarang = Date.now()) {
  let url = null;
  try { url = new URL(String(tautan || "").trim()); } catch { /* galat di bawah */ }
  if (!url || !["https:", "http:"].includes(url.protocol)) return { galat: "Tempel tautan berita yang lengkap, diawali https://" };
  const t = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(lokal || "") ? Date.parse(lokal + ":00+08:00") : NaN;
  if (Number.isNaN(t)) return { galat: "Isi tanggal dan jam terbit." };
  if (t > sekarang) return { galat: "Waktu terbit belum terjadi." };
  if (t < epochMulai(ev) - 2 * JAM) return { galat: "Waktu terbit lebih awal dari acaranya. Periksa tanggalnya." };
  return { terbit_at: new Date(t).toISOString(), permalink: url.href };
}

/** Memeriksa isian "Catat naskah selesai": { galat } atau { selesai_at }. */
export function periksaCatatanNaskah(ev, { lokal, adaBerkas }, sekarang = Date.now()) {
  const t = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(lokal || "") ? Date.parse(lokal + ":00+08:00") : NaN;
  if (Number.isNaN(t)) return { galat: "Isi tanggal dan jam naskah selesai." };
  if (t > sekarang) return { galat: "Waktu selesai belum terjadi." };
  if (!adaBerkas) return { galat: "Lampirkan berkas naskahnya." };
  return { selesai_at: new Date(t).toISOString() };
}

/** Memeriksa tautan foto/video: { galat } atau { tautan }. */
export function periksaTautan(isi) {
  let url = null;
  try { url = new URL(String(isi || "").trim()); } catch { /* galat di bawah */ }
  return url && ["https:", "http:"].includes(url.protocol) ? { tautan: url.href } : { galat: "Tempel tautan yang lengkap, diawali https://" };
}

function nilaiStatus(selesai, tenggat, batasCatatan, sekarang) {
  if (selesai != null) return selesai <= tenggat ? "tepat" : "terlambat";
  return sekarang <= tenggat ? "berjalan" : sekarang < batasCatatan ? "menunggu_catatan" : "belum";
}

/** Satuan layanan komunikasi pimpinan dari satu agenda (0 sampai 3 butir). */
export function layananKomunikasi(ev, sekarang = Date.now(), terbitSemua = null, cakupan = null) {
  if (!ev || ev.alur !== "disetujui") return [];
  const mulai = epochMulai(ev);
  if (Number.isNaN(mulai)) return [];
  const akhir = epochSelesai(ev), out = [];
  const batasCatatan = akhirHariKerjaKe(akhir, BATAS_CATATAN_HARI_KERJA);
  const kecuali = ev.komunikasiKecuali || {};
  const tambah = (b) => out.push({ ev, batasCatatan, ...b, ...(kecuali[b.jenis] ? { status: "dikecualikan", kecuali: kecuali[b.jenis] } : {}) });
  // Data dari berkas unggahan hanya mencakup rentang tertentu. Acara di luar
  // rentang itu tidak boleh dianggap "belum terbit": dipakai cara biasa.
  const tercakup = !cakupan || cakupan.some((c) => c.dari <= mulai && akhir + BATAS_BERITA_JAM * JAM <= c.sampai);
  const terbit = terbitSemua && (tercakup || terbitSemua.get(ev.id)?.post) ? terbitSemua : null;

  if (perluSambutan(ev)) {
    const mendadak = kegiatanMendadak(ev), mepet = !mendadak && disetujuiMenjelang(ev);
    const tenggat = mendadak || mepet ? mulai : kurangiJamKerja(mulai, BATAS_SAMBUTAN_JAM_KERJA);
    const selesai = saatNaskahSelesai(ev);
    // Tanpa yang hadir maupun mewakili, penyusunannya dihentikan (JT-09 huruf A).
    if (selesai !== null || !tidakHadirTanpaWakil(ev)) tambah({
      jenis: "sambutan", tenggat, selesai: selesai ?? null, mendadak, mepet, luar: ev.sambutanLuar || null,
      status: selesai === undefined ? "tak_terukur" : nilaiStatus(selesai, tenggat, batasCatatan, sekarang),
      pj: ev.sambutanPenyusun || null,
    });
  }

  const dariBerkas = !!cakupan && tercakup && !!terbit;
  const hadir = kehadiranPimpinan(ev);
  if (!(dariBerkas || ev.tanggal >= (terbit ? BERITA_TERBIT_SEJAK : BERITA_DICATAT_SEJAK))) return out;
  if (!(hadir === "hadir" || (hadir === "belum" && sekarang > mulai))) return out;

  const ev2 = bacaEvaluasi(ev);
  const calon = [];
  let tanpaWaktu = false;
  for (const [ya, aksi] of [[ev.captionStatus === "disetujui", "caption_disetujui"], [ev2.news_status === "approved", "rilis_disetujui"]]) {
    if (!ya) continue;
    const t = waktuTerakhir(ev, [aksi]);
    t === null ? (tanpaWaktu = true) : calon.push(t);
  }
  const disetujui = calon.length ? Math.min(...calon) : null;
  // Postingan yang cocok, pilihan manual, atau catatan terbit.
  const h = terbit ? terbit.get(ev.id) || { post: null, kandidat: [] } : null;
  const dicatat = h ? null : catatanTerbit(ev);
  const postingan = h ? h.post : dicatat;
  const terbitAt = postingan ? Date.parse(postingan.terbit_at) : null;
  const selesai = [disetujui, terbitAt].filter((t) => t !== null).reduce((a, t) => (a === null ? t : Math.min(a, t)), null);
  const hadirDariBerita = !!h && hadir === "belum" && !!h.post && menyebutPimpinan(h.post.caption);
  const tenggat = akhir + BATAS_BERITA_JAM * JAM;
  // Kehadiran belum dikonfirmasi: belum tentu berita diperlukan, jadi tidak
  // dihitung — tetapi ditampilkan agar konfirmasinya dilengkapi.
  const dihitung = hadir === "hadir" || hadirDariBerita;
  const takTerukur = selesai === null && tanpaWaktu;
  tambah({
    jenis: "berita", tenggat, selesai, disetujui, terbitAt, hadirDariBerita,
    status: !dihitung ? "tanpa_kehadiran" : takTerukur ? "tak_terukur" : nilaiStatus(selesai, tenggat, batasCatatan, sekarang),
    pj: pelakuTerakhir(ev, ["caption_diajukan", "rilis_diajukan"]) || ev2.news_updated_by || null,
    ...(h ? {
      mirip: h.cara === "otomatis" && h.skor < KUAT ? h.skor : 0, bersama: !!h.bersama,
      postingan: h.post, cara: h.cara || null, kandidat: h.kandidat || [],
    } : {
      ...(dicatat ? { postingan: dicatat, cara: "manual" } : {}),
      ...(terbitSemua ? { belumTercakup: true, kandidat: terbitSemua.get(ev.id)?.kandidat || [] } : {}),
    }),
  });

  if (dihitung && ev.tanggal >= DOKUMENTASI_SEJAK) {
    // Berita yang sudah ada membuktikan liputannya, walaupun beritanya terlambat.
    const dariBerita = selesai !== null || takTerukur;
    const d = Date.parse(ev.dokumentasi?.pada || "");
    const dicatatAt = Number.isNaN(d) ? null : d;
    tambah({
      jenis: "dokumentasi", tenggat: batasCatatan, selesai: dicatatAt, dariBerita, dokumentasi: ev.dokumentasi || null,
      status: dariBerita ? "tepat" : nilaiStatus(dicatatAt, batasCatatan, batasCatatan, sekarang),
      pj: ev.dokumentasi?.oleh || null,
    });
  }
  return out;
}

export function persen(tepat, terlambat) {
  const n = tepat + terlambat;
  return n ? Math.round((tepat / n) * 1000) / 10 : null;
}

function hitung(butir) {
  const c = { tepat: 0, terlambat: 0, belum: 0, menunggu_catatan: 0, berjalan: 0, tak_terukur: 0, tanpa_kehadiran: 0, dikecualikan: 0 };
  for (const b of butir) c[b.status]++;
  const diselesaikan = c.tepat + c.terlambat, dihitung = diselesaikan + c.belum;
  return { ...c, jumlah: butir.length, diselesaikan, dihitung, persen: persen(c.tepat, dihitung - c.tepat), persenSelesai: persen(diselesaikan, c.belum) };
}

/**
 * Rekap IKU 3 untuk agenda bertanggal [dari, sampai] (YYYY-MM-DD, inklusif).
 * Mengembalikan seluruh butir (untuk dirinci) dan hitungan per jenis.
 * `postingan`: daftar postingan akun resmi bila tersambung, selain itu null.
 * `cakupan`: [{dari, sampai}] (epoch ms) bila postingannya dari berkas unggahan.
 */
export function rekapKomunikasi(events, { dari, sampai, sekarang = Date.now(), postingan = null, cakupan = null } = {}) {
  const dipilih = (events || []).filter((ev) => ev && ev.tanggal && !(dari && ev.tanggal < dari) && !(sampai && ev.tanggal > sampai));
  // `postingan` diisi (walau kosong) = akun Instagram tersambung → mode terbit.
  const terbit = Array.isArray(postingan) ? cocokkanBerita(dipilih.filter((ev) => ev.alur === "disetujui"), postingan) : null;
  const butir = [];
  for (const ev of dipilih) butir.push(...layananKomunikasi(ev, sekarang, terbit, cakupan));
  butir.sort((a, b) => a.tenggat - b.tenggat);
  const naskah = hitung(butir.filter((b) => b.jenis === "sambutan" && b.mendadak));
  const berita = butir.filter((b) => b.jenis === "berita" && b.terbitAt !== null && b.status !== "tanpa_kehadiran");
  const tayang = dipilih.filter((ev) => ev.alur === "disetujui");
  const jumlahMendadak = tayang.filter(kegiatanMendadak).length;
  return {
    butir,
    // Ikut dihitung; disebutkan tersendiri supaya porsinya terlihat.
    mendadak: {
      kegiatan: jumlahMendadak, dari: tayang.length, porsi: persen(jumlahMendadak, tayang.length - jumlahMendadak),
      naskah: naskah.dihitung, tepat: naskah.tepat,
    },
    // Jam terbit di akun resmi: tidak memengaruhi nilai.
    terbit: { dari: berita.length, dalam24: berita.filter((b) => b.terbitAt <= b.tenggat).length },
    semua: hitung(butir),
    sambutan: hitung(butir.filter((b) => b.jenis === "sambutan")),
    berita: hitung(butir.filter((b) => b.jenis === "berita")),
    dokumentasi: hitung(butir.filter((b) => b.jenis === "dokumentasi")),
  };
}

/**
 * Isi berkas ekspor Instagram dirinci per bulan (WITA), untuk setiap bulan yang
 * tercakup: jumlah postingan, acara pimpinan yang dihitung, yang sudah
 * tertaut, yang baru punya kandidat, dan yang kehadirannya belum
 * dikonfirmasi (tidak dihitung).
 */
export function rincianPerBulan(events, { postingan, cakupan, sekarang = Date.now() }) {
  const bulan = (t) => new Date(t + 8 * JAM).toISOString().slice(0, 7);
  const out = new Map();
  for (const c of cakupan) {
    for (let b = bulan(c.dari); b <= bulan(c.sampai - 1);) {
      out.set(b, { bulan: b, postingan: 0, acara: 0, ketemu: 0, kandidat: 0, belumHadir: 0 });
      const [y, m] = b.split("-").map(Number);
      b = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    }
  }
  for (const p of postingan) { const r = out.get(bulan(Date.parse(p.terbit_at))); if (r) r.postingan++; }
  for (const x of rekapKomunikasi(events, { sekarang, postingan, cakupan }).butir) {
    if (x.jenis !== "berita" || x.belumTercakup) continue;
    const r = out.get(x.ev.tanggal.slice(0, 7));
    if (!r) continue;
    if (x.status === "tanpa_kehadiran") { r.belumHadir++; continue; }
    if (x.status === "dikecualikan") continue;
    r.acara++;
    if (x.postingan) r.ketemu++; else if (x.kandidat?.length) r.kandidat++;
  }
  return [...out.values()].sort((a, b) => a.bulan.localeCompare(b.bulan));
}

/** Pilihan periode terkecil yang memuat semua bulan itu: { jenis, acuan } atau null. */
export function periodePemuat(daftarBulan) {
  const b = [...daftarBulan].sort();
  if (!b.length) return null;
  const awal = b[0], acuan = b[b.length - 1] + "-01";
  const jenis = ["bulan", "triwulan"].find((j) => rentangPeriode(j, acuan).dari <= awal + "-01") || "tahun";
  return { jenis, acuan };
}

/** Rentang tanggal untuk pilihan periode. `acuan` = tanggal hari ini (YYYY-MM-DD). */
export function rentangPeriode(jenis, acuan) {
  const [y, m] = acuan.split("-").map(Number);
  const p2 = (n) => String(n).padStart(2, "0");
  const akhirBulan = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  if (jenis === "bulan") return { dari: `${y}-${p2(m)}-01`, sampai: `${y}-${p2(m)}-${p2(akhirBulan(y, m))}` };
  if (jenis === "triwulan") {
    const a = Math.floor((m - 1) / 3) * 3 + 1, b = a + 2;
    return { dari: `${y}-${p2(a)}-01`, sampai: `${y}-${p2(b)}-${p2(akhirBulan(y, b))}` };
  }
  return { dari: `${y}-01-01`, sampai: `${y}-12-31` };
}
