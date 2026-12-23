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
 * Keputusan Kabag (23 Desember 2026): naskah sambutan paling lambat 12 JAM KERJA
 * sebelum acara, dan naskah untuk agenda yang masuk kurang dari 24 jam kerja
 * sebelum acara tidak dihitung. Berlaku untuk semua periode.
 *
 * IKU 3 — dua satuan layanan:
 *
 *  Naskah sambutan  setiap agenda tayang berjenis Sambutan. Selesai = saat
 *                   Kabag mengesahkan (`sambutanSelesaiAt`). Tenggat = 12 jam
 *                   kerja sebelum acara dimulai (jam dinas jamKerja.js; akhir
 *                   pekan dan hari libur dilewati). Naskah tetap dihitung bila pimpinan
 *                   akhirnya diwakilkan: naskahnya tetap harus siap.
 *  Berita kegiatan  setiap agenda tayang yang DIHADIRI WK atau WWK. Tenggat =
 *                   24 jam sesudah acara selesai. Selesai =
 *                   - bila akun Instagram resmi tersambung: saat postingan
 *                     yang cocok TERBIT di @humas_tarakan (lib/beritaInstagram.js);
 *                   - bila waktu terbitnya dicatat manual (`beritaTerbit`): waktu
 *                     itu yang dipakai, baik akun tersambung maupun belum;
 *                   - selain itu: saat caption berita atau rilis disetujui
 *                     Kasubbag Komdokpim (mana yang lebih dulu), dari `timeline`.
 *                   Kehadiran yang belum dikonfirmasi dianggap hadir bila berita
 *                   yang tertaut menyebut WK atau WWK (keputusan Kabag, 23
 *                   Desember 2026). Catatan kehadiran di agenda tidak diubah.
 *                   AI Newsroom hanya alat bantu: berita yang disusun di luar
 *                   aplikasi tetap terhitung lewat catatan terbitnya.
 *
 * Kegiatan mendadak: agenda yang pertama kali diinput kurang dari 24 jam kerja
 * sebelum dimulai. Naskahnya tidak masuk rumus, tetapi jumlah dan hasilnya
 * dilaporkan tersendiri; beritanya tetap dihitung.
 *
 * Persentase = tepat waktu ÷ (tepat waktu + terlambat). Layanan yang
 * tenggatnya belum lewat ("berjalan") belum dihitung; yang selesai tanpa
 * catatan waktu ("tak terukur") disisihkan dan ditampilkan apa adanya.
 */
import { epochMulai, epochSelesai } from "./zona.js";
import { jamKerjaAntara, kurangiJamKerja } from "./urgensi.js";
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

export const BATAS_MENDADAK_JAM_KERJA = 24;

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

function nilaiStatus(selesai, tenggat, sekarang) {
  if (selesai != null) return selesai <= tenggat ? "tepat" : "terlambat";
  return sekarang > tenggat ? "terlambat" : "berjalan";
}

/** Satuan layanan komunikasi pimpinan dari satu agenda (0, 1, atau 2 butir). */
export function layananKomunikasi(ev, sekarang = Date.now(), terbitSemua = null, cakupan = null) {
  if (!ev || ev.alur !== "disetujui") return [];
  const mulai = epochMulai(ev);
  if (Number.isNaN(mulai)) return [];
  const out = [];
  // Data dari berkas unggahan hanya mencakup rentang tertentu. Acara di luar
  // rentang itu tidak boleh dianggap "belum terbit": dipakai cara biasa.
  const tercakup = !cakupan || cakupan.some((c) => c.dari <= mulai && epochSelesai(ev) + BATAS_BERITA_JAM * JAM <= c.sampai);
  const terbit = terbitSemua && (tercakup || terbitSemua.get(ev.id)?.post) ? terbitSemua : null;

  if (perluSambutan(ev)) {
    const tenggat = kurangiJamKerja(mulai, BATAS_SAMBUTAN_JAM_KERJA);
    const t = Date.parse(ev.sambutanSelesaiAt || "");
    const selesai = ev.sambutanSah ? (Number.isNaN(t) ? undefined : t) : null;
    const hasil = selesai === undefined ? "tak_terukur" : nilaiStatus(selesai, tenggat, sekarang);
    out.push({
      jenis: "sambutan", ev, tenggat, selesai: selesai ?? null, hasil,
      status: kegiatanMendadak(ev) ? "mendadak" : hasil,
      pj: ev.sambutanPenyusun || null,
    });
  }

  const dariBerkas = !!cakupan && tercakup && !!terbit;
  if (dariBerkas || ev.tanggal >= (terbit ? BERITA_TERBIT_SEJAK : BERITA_DICATAT_SEJAK)) {
    const hadir = kehadiranPimpinan(ev);
    const tenggat = epochSelesai(ev) + BATAS_BERITA_JAM * JAM;
    if (hadir === "hadir" || (hadir === "belum" && sekarang > mulai)) {
      const ev2 = bacaEvaluasi(ev);
      const calon = [];
      let tanpaWaktu = false;
      if (ev.captionStatus === "disetujui") {
        const t = waktuTerakhir(ev, ["caption_disetujui"]);
        t === null ? (tanpaWaktu = true) : calon.push(t);
      }
      if (ev2.news_status === "approved") {
        const t = waktuTerakhir(ev, ["rilis_disetujui"]);
        t === null ? (tanpaWaktu = true) : calon.push(t);
      }
      const disetujui = calon.length ? Math.min(...calon) : null;
      const pj = pelakuTerakhir(ev, ["caption_diajukan", "rilis_diajukan"]) || ev2.news_updated_by || null;
      if (terbit) {
        // Mode Instagram: yang dihitung jam terbit, bukan jam persetujuan.
        const h = terbit.get(ev.id) || { post: null, kandidat: [] };
        const selesai = h.post ? Date.parse(h.post.terbit_at) : null;
        const hadirDariBerita = hadir === "belum" && !!h.post && menyebutPimpinan(h.post.caption);
        out.push({
          jenis: "berita", ev, tenggat, selesai, disetujui, pj,
          status: hadir === "belum" && !hadirDariBerita ? "tanpa_kehadiran" : nilaiStatus(selesai, tenggat, sekarang),
          hadirDariBerita, mirip: h.cara === "otomatis" && h.skor < KUAT ? h.skor : 0,
          postingan: h.post, cara: h.cara || null, kandidat: h.kandidat || [],
        });
        return out;
      }
      const dicatat = catatanTerbit(ev);
      const selesai = dicatat ? Date.parse(dicatat.terbit_at) : disetujui;
      out.push({
        jenis: "berita", ev, tenggat, selesai,
        ...(dicatat ? { postingan: dicatat, cara: "manual" } : {}),
        // Kehadiran belum dikonfirmasi: belum tentu berita diperlukan, jadi
        // tidak dihitung — tetapi ditampilkan agar konfirmasinya dilengkapi.
        status: hadir === "belum" ? "tanpa_kehadiran"
          : selesai === null && tanpaWaktu ? "tak_terukur"
          : nilaiStatus(selesai, tenggat, sekarang),
        pj, ...(terbitSemua ? { belumTercakup: true, kandidat: terbitSemua.get(ev.id)?.kandidat || [] } : {}),
      });
    }
  }
  return out;
}

export function persen(tepat, terlambat) {
  const n = tepat + terlambat;
  return n ? Math.round((tepat / n) * 1000) / 10 : null;
}

function hitung(butir) {
  const c = { tepat: 0, terlambat: 0, berjalan: 0, tak_terukur: 0, tanpa_kehadiran: 0, mendadak: 0 };
  for (const b of butir) c[b.status]++;
  return { ...c, jumlah: butir.length, persen: persen(c.tepat, c.terlambat) };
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
  const naskah = butir.filter((b) => b.status === "mendadak");
  const tayang = dipilih.filter((ev) => ev.alur === "disetujui");
  const jumlahMendadak = tayang.filter(kegiatanMendadak).length;
  return {
    butir,
    // Dilaporkan tersendiri: porsi kegiatan mendadak, hasil naskahnya, dan
    // nilai IKU 3 seandainya naskah itu ikut dihitung.
    mendadak: {
      kegiatan: jumlahMendadak, dari: tayang.length, porsi: persen(jumlahMendadak, tayang.length - jumlahMendadak),
      naskah: naskah.length,
      tepat: naskah.filter((b) => b.hasil === "tepat").length,
      terlambat: naskah.filter((b) => b.hasil === "terlambat").length,
      persenTermasuk: hitung(butir.map((b) => (b.hasil ? { ...b, status: b.hasil } : b))).persen,
    },
    semua: hitung(butir),
    sambutan: hitung(butir.filter((b) => b.jenis === "sambutan")),
    berita: hitung(butir.filter((b) => b.jenis === "berita")),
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
