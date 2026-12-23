/**
 * src/lib/eksporInstagram.js — membaca berkas ekspor konten Meta Business Suite
 *
 * Pengganti sambungan otomatis ke Instagram (IKU 3): admin Humas mengunduh CSV
 * konten @humas_tarakan, lalu Kabag/Kasubbag mengunggahnya ke Indikator Kinerja.
 *
 * Judul kolom mengikuti bahasa akun, jadi kolom dikenali dari judul ATAU isinya.
 * Zona waktu dan urutan tanggal/bulan pada berkas tidak ditebak: nomor unik di
 * tautan setiap postingan memuat waktu pembuatannya, dan dari sanalah format
 * jam pada berkas dipastikan. Bila tidak bisa dipastikan, berkas ditolak.
 */

export const AKUN_RESMI = "humas_tarakan";
const MENIT = 60000, JAM = 3600000, HARI = 86400000;
const POLA_TAUTAN = /instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]{5,})/i;
const POLA_WAKTU = /^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})[ ,T]+(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([AP]M)?$/i;

/** Kode postingan dari tautan Instagram (…/p/KODE/), atau null (mis. Story). */
export const kodePostingan = (tautan) => (POLA_TAUTAN.exec(String(tautan || "")) || [])[1] || null;

/** Waktu pembuatan (epoch ms) yang terkandung di kode postingan, atau NaN. */
export function waktuDariKode(kode) {
  const huruf = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let n = 0n;
  for (const c of String(kode || "").slice(0, 11)) {
    const i = huruf.indexOf(c);
    if (i < 0) return NaN;
    n = n * 64n + BigInt(i);
  }
  return Number(n >> 23n) + 1314220021721;
}

/** Isi berkas menjadi teks. Meta memakai UTF-8 atau UTF-16. */
export function bacaTeks(buf) {
  const b = new Uint8Array(buf);
  const utf16 = b[0] === 0xff && b[1] === 0xfe ? "utf-16le" : b[0] === 0xfe && b[1] === 0xff ? "utf-16be" : null;
  return new TextDecoder(utf16 || "utf-8").decode(b).replace(/^\uFEFF/, "");
}

/** CSV → larik baris. Tanda kutip, baris baru di dalam kutipan, dan pemisah , ; tab. */
export function uraiCSV(teks) {
  const s = String(teks || "").replace(/^sep=.\r?\n/i, "");
  const awal = s.split(/\r?\n/, 1)[0];
  const pemisah = [",", ";", "\t"].sort((a, b) => awal.split(b).length - awal.split(a).length)[0];
  const baris = [];
  let sel = "", kini = [], kutip = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (kutip) {
      if (c !== '"') sel += c;
      else if (s[i + 1] === '"') { sel += '"'; i++; }
      else kutip = false;
    } else if (c === '"' && !sel) kutip = true;
    else if (c === pemisah) { kini.push(sel); sel = ""; }
    else if (c === "\n") { kini.push(sel.replace(/\r$/, "")); baris.push(kini); kini = []; sel = ""; }
    else sel += c;
  }
  if (sel || kini.length) { kini.push(sel.replace(/\r$/, "")); baris.push(kini); }
  return baris.filter((r) => r.some((x) => x.trim()));
}

// Selisih zona Pasifik (pusat Meta) terhadap UTC pada saat tertentu, dalam ms.
const fmtPasifik = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23",
  year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
function geserPasifik(t) {
  const p = Object.fromEntries(fmtPasifik.formatToParts(new Date(t)).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / MENIT) * MENIT;
}

/** Angka tanggal-jam di berkas sebagai epoch ms seolah-olah UTC. `urut`: "mdy" | "dmy". */
function jamDinding(m, urut) {
  let y, b, h;
  if (m[1].length === 4) [y, b, h] = [m[1], m[2], m[3]];
  else [y, b, h] = urut === "mdy" ? [m[3], m[1], m[2]] : [m[3], m[2], m[1]];
  y = Number(y); if (y < 100) y += 2000;
  let jam = Number(m[4]);
  if (m[6]) jam = (jam % 12) + (/p/i.test(m[6]) ? 12 : 0);
  const t = Date.UTC(y, b - 1, Number(h), jam, Number(m[5]));
  const d = new Date(t);
  return d.getUTCMonth() === b - 1 && d.getUTCDate() === Number(h) ? t : NaN;
}

const ZONA = [
  { nama: "Pasifik (Meta)", ke: (t) => t - geserPasifik(t + 8 * JAM) },
  ...[8, 7, 9, 0, 1, 2, 3, 4, 5, 6, 10, 11, 12, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10]
    .map((j) => ({ nama: j === 8 ? "WITA" : j === 7 ? "WIB" : j === 9 ? "WIT" : `UTC${j < 0 ? "" : "+"}${j}`, ke: (t) => t - j * JAM })),
];

/** Mengubah kolom waktu menjadi epoch ms, dengan format yang terbukti cocok. */
function pastikanWaktu(baris) {
  const lengkap = (s) => /(?:Z|[+-]\d{2}:?\d{2})$/.test(s) && /\d{4}-\d{2}-\d{2}T/.test(s) && !Number.isNaN(Date.parse(s));
  if (baris.every((r) => lengkap(r.waktu))) return { zona: "tertulis di berkas", ke: ZONA[0].ke, waktu: baris.map((r) => Date.parse(r.waktu)) };
  const cocok = baris.map((r) => POLA_WAKTU.exec(r.waktu));
  let terbaik = null;
  for (const urut of ["mdy", "dmy"]) for (const z of ZONA) {
    const dinding = cocok.map((m) => (m ? jamDinding(m, urut) : NaN));
    const waktu = dinding.map((t) => (Number.isNaN(t) ? NaN : z.ke(t)));
    // Terbit selalu sesudah dibuat; draf dan postingan terjadwal berselisih lama,
    // jadi yang dihitung cukup postingan yang langsung terbit.
    const n = waktu.filter((t, i) => { const s = t - baris[i].dibuat; return s > -3 * MENIT && s < 20 * MENIT; }).length;
    const mustahil = waktu.filter((t, i) => t - baris[i].dibuat < -10 * MENIT).length;
    if (!terbaik || n - mustahil > terbaik.nilai) terbaik = { nilai: n - mustahil, n, zona: z.nama, ke: z.ke, waktu };
  }
  return terbaik.nilai >= Math.max(1, baris.length * 0.2) ? terbaik : null;
}

const tglUTC = (t) => new Date(t).toISOString().slice(0, 10);

// Nama berkas Meta biasanya memuat rentangnya: Oct-01-2026_Dec-31-2026_….csv
function rentangNama(nama) {
  const B = "janfebmaraprmayjunjulaugsepoctnovdec";
  const t = [...String(nama || "").matchAll(/([A-Za-z]{3})-(\d{2})-(\d{4})/g)].map((m) => {
    const i = B.indexOf(m[1].toLowerCase());
    return i < 0 || i % 3 ? null : `${m[3]}-${String(i / 3 + 1).padStart(2, "0")}-${m[2]}`;
  }).filter(Boolean);
  return t.length === 2 && t[0] <= t[1] ? { dari: t[0], sampai: t[1] } : null;
}

/**
 * Teks CSV → { galat } atau { postingan, dari, sampai, zona, dilewati }.
 * `dari`/`sampai` adalah rentang ekspor: dari nama berkas Meta, atau dari postingan
 * pertama sampai terakhir bila namanya sudah diganti. Tanggalnya menurut zona
 * waktu berkas (Meta: Pasifik), dan `awalHari` mengubahnya ke epoch ms.
 */
export function bacaEkspor(teks, { nama = "", sekarang = Date.now() } = {}) {
  if (/^PK\u0003/.test(teks)) return { galat: "Berkas ini berformat Excel atau ZIP. Unggah berkas CSV asli dari Meta Business Suite." };
  const [judul, ...isi] = uraiCSV(teks);
  if (!judul || !isi.length) return { galat: "Berkas kosong atau bukan CSV." };
  const kolom = judul.map((j, i) => ({ i, j: j.trim(), isi: isi.map((r) => (r[i] || "").trim()) }));
  const bagian = (k, uji) => { const ada = k.isi.filter(Boolean); return ada.length ? ada.filter(uji).length / ada.length : 0; };
  const cari = (pola, uji) => kolom.find((k) => pola.test(k.j) && (!uji || uji(k))) || null;

  const kTaut = kolom.find((k) => k.isi.some((x) => kodePostingan(x)) && bagian(k, (x) => /^https?:\/\//.test(x)) > 0.9);
  if (!kTaut) return { galat: "Tidak ada tautan postingan Instagram di berkas ini. Pastikan yang diekspor adalah Konten akun Instagram, bukan Facebook atau ringkasan akun." };
  const bertanggal = (k) => bagian(k, (x) => POLA_WAKTU.test(x) || !Number.isNaN(Date.parse(x)) && /\d{4}-\d{2}-\d{2}T/.test(x)) > 0.8;
  const kWaktu = cari(/publish time|(waktu|tanggal|jam).*(terbit|publikasi|posting|tayang|unggah)/i, bertanggal) || kolom.find(bertanggal);
  if (!kWaktu) return { galat: "Tidak ada kolom tanggal dan jam terbit di berkas ini." };
  const panjang = (k) => k.isi.reduce((n, x) => n + x.length, 0);
  const kTeks = cari(/^(description|deskripsi|caption|keterangan)$/i)
    || kolom.filter((k) => k !== kTaut && k !== kWaktu && bagian(k, (x) => /^https?:/.test(x)) < 0.5).sort((a, b) => panjang(b) - panjang(a))[0];
  const kAkun = cari(/username|nama pengguna/i) || kolom.find((k) => k !== kTeks && k.isi.some((x) => x.replace(/^@/, "").toLowerCase() === AKUN_RESMI));
  const kJenis = cari(/post type|(jenis|tipe) (postingan|konten)/i);

  const unik = new Map();
  let akunLain = 0;
  isi.forEach((_, n) => {
    const kode = kodePostingan(kTaut.isi[n]);
    if (!kode) return;
    if (kAkun && kAkun.isi[n] && kAkun.isi[n].replace(/^@/, "").toLowerCase() !== AKUN_RESMI) { akunLain++; return; }
    unik.set(kode, { kode, dibuat: waktuDariKode(kode), waktu: kWaktu.isi[n], caption: kTeks ? kTeks.isi[n] : "", media_type: kJenis ? kJenis.isi[n].slice(0, 40) : null });
  });
  const baris = [...unik.values()];
  if (!baris.length) return { galat: akunLain ? `Berkas ini berisi postingan akun lain, bukan @${AKUN_RESMI}.` : "Tidak ada postingan di berkas ini (Story tidak dihitung)." };

  const w = pastikanWaktu(baris);
  if (!w) return { galat: "Jam terbit di berkas ini tidak dapat dipastikan zona waktunya, jadi tidak dipakai. Kirimkan berkasnya untuk diperiksa." };
  const postingan = baris.map((r, i) => ({ t: w.waktu[i], r }))
    .filter(({ t }) => !Number.isNaN(t) && t <= sekarang + 5 * MENIT)
    .sort((a, b) => a.t - b.t)
    .map(({ t, r }) => ({ permalink: `https://www.instagram.com/p/${r.kode}/`, caption: r.caption.slice(0, 5000), terbit_at: new Date(t).toISOString(), media_type: r.media_type }));
  if (!postingan.length) return { galat: "Tidak ada postingan dengan jam terbit yang sah." };
  const awalHari = (tgl) => w.ke(Date.parse(tgl + "T00:00:00Z"));
  const tglBerkas = (t) => [tglUTC(t + HARI), tglUTC(t), tglUTC(t - HARI)].find((d) => awalHari(d) <= t);
  const awal = tglBerkas(Date.parse(postingan[0].terbit_at)), akhir = tglBerkas(Date.parse(postingan[postingan.length - 1].terbit_at));
  const rn = rentangNama(nama);
  return {
    postingan, zona: w.zona, dilewati: isi.length - postingan.length,
    dari: rn && rn.dari < awal ? rn.dari : awal,
    sampai: rn && rn.sampai > akhir ? [rn.sampai, tglBerkas(sekarang)].sort()[0] : akhir,
    awalHari,
  };
}

/**
 * Rentang yang benar-benar tercakup, dalam epoch ms. Ujungnya tidak melewati
 * saat berkas diunduh: postingan sesudahnya tidak mungkin ada di dalamnya.
 */
export function batasCakupan({ dari, sampai, awalHari, diunduh, sekarang = Date.now() }) {
  const besok = tglUTC(Date.parse(sampai + "T00:00:00Z") + HARI);
  return { dari: awalHari(dari), sampai: Math.min(awalHari(besok), diunduh || sekarang, sekarang) };
}

/** Gabungkan rentang [{dari, sampai}] (ms) yang bertumpuk atau bersambung. */
export function gabungCakupan(daftar) {
  const out = [];
  for (const c of [...(daftar || [])].filter((x) => x.dari < x.sampai).sort((a, b) => a.dari - b.dari)) {
    const u = out[out.length - 1];
    if (u && c.dari <= u.sampai) u.sampai = Math.max(u.sampai, c.sampai);
    else out.push({ dari: c.dari, sampai: c.sampai });
  }
  return out;
}
