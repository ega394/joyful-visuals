/**
 * src/lib/simpananJadwal.js — memuat jadwal tanpa menarik ulang seluruh tabel.
 *
 * Dulu setiap kali aplikasi dibuka atau ditarik-untuk-segarkan, seluruh tabel
 * `jadwal` (±900 baris JSON) diambil lagi — kueri terberat aplikasi ini bagi
 * basis data. Kini salinannya disimpan di perangkat (IndexedDB) dan yang
 * diminta hanya:
 *   1. baris yang berubah sejak sinkron terakhir (updated_at), lalu
 *   2. daftar id saja, untuk mengenali baris yang dihapus.
 * Urutannya penting: agenda yang dibuat di antara keduanya tampak "ada di
 * peladen, belum ada di sini" → muat penuh; bila dibalik, agenda baru itu akan
 * dikira terhapus. Muat penuh tetap dilakukan sekali sehari dan setiap kali
 * ada kejanggalan.
 *
 * Salinan dihapus saat pengguna keluar.
 */
export const UMUR_PENUH_MS = 24 * 3600 * 1000;
const TUMPANG_MS = 10000;   // ambil ulang 10 detik terakhir: simpanan yang ditulis bersamaan bisa menyusul

const terbaru = (rows, awal) => rows.reduce((m, x) => (x.updated_at && x.updated_at > m ? x.updated_at : m), awal || "") || null;

// Kapan jadwal di perangkat ini terakhir cocok dengan peladen; ditampilkan saat tanpa sinyal.
const KUNCI_SINKRON = "prokopim_sinkron";
export function catatSinkron(kini = Date.now()) { try { localStorage.setItem(KUNCI_SINKRON, String(kini)); } catch { /* penyimpanan terkunci */ } }
export function bacaSinkron() { try { return Number(localStorage.getItem(KUNCI_SINKRON)) || 0; } catch { return 0; } }
export function lupakanSinkron() { try { localStorage.removeItem(KUNCI_SINKRON); } catch { /* penyimpanan terkunci */ } }

/**
 * @param ambil (kueri) → { ok, rows, res } — semua halaman tabel jadwal
 * @param tanda () → peran pembaca saat ini. Bila berganti (mis. mulai atau selesai menjadi PLH),
 *   semua dimuat ulang, karena isi yang boleh dilihat ikut berganti (lib/agendaTerbatas.js).
 * @param gudang { baca(), tulis(isi), hapus() } — simpanan perangkat
 */
export function buatPemuatJadwal({ ambil, gudang, kini = () => Date.now(), tanda = () => "" }) {
  let isi = null;             // { baris: Map(id → {id,data,updated_at}), terakhir, penuhPada }
  let adaUpdatedAt = null;    // null = belum diketahui (butuh migrasi 2026-08-06)
  let sudahBaca = false;
  let berjalan = null;
  let masa = 0;               // naik saat dikosongkan: jawaban yang datang sesudah pengguna keluar tidak disimpan

  const data = () => [...isi.baris.values()].map((b) => b.data);
  const catat = () => { gudang.tulis({ baris: [...isi.baris.values()], terakhir: isi.terakhir, penuhPada: isi.penuhPada, tanda: isi.tanda }); };

  async function bacaGudang() {
    if (sudahBaca || isi) return;
    sudahBaca = true;
    const m = masa;
    const g = await gudang.baca();
    if (isi || m !== masa || !g || !Array.isArray(g.baris) || !g.baris.length || !g.terakhir) return;
    isi = { baris: new Map(g.baris.map((b) => [String(b.id), b])), terakhir: g.terakhir, penuhPada: Number(g.penuhPada) || 0, tanda: g.tanda || tanda() };
  }

  async function penuh(m) {
    if (adaUpdatedAt !== false) {
      const h = await ambil("select=id,data,updated_at&order=id");
      if (h.ok) {
        adaUpdatedAt = true;
        const t = terbaru(h.rows);
        if (m === masa) {
          isi = t ? { baris: new Map(h.rows.map((b) => [String(b.id), b])), terakhir: t, penuhPada: kini(), tanda: tanda() } : null;
          if (isi) catat();
        }
        return h.rows.map((b) => b.data);
      }
      // Hanya "kolom tidak dikenal" (400) yang berarti migrasi belum dijalankan.
      if (h.res.status !== 400) throw new Error((await h.res.text()) || "HTTP " + h.res.status);
      adaUpdatedAt = false;
    }
    const h2 = await ambil("select=data&order=id");
    if (!h2.ok) throw new Error((await h2.res.text()) || "HTTP " + h2.res.status);
    return h2.rows.map((x) => x.data);
  }

  /** Terapkan baris yang berubah sejak `sejak`; null bila tidak bisa dipakai. */
  async function ambilBerubah(sejak, m) {
    const h = await ambil("select=id,data,updated_at&updated_at=gt." + encodeURIComponent(sejak) + "&order=updated_at.asc");
    // Peladen sedang sulit: jangan disusul muat penuh yang jauh lebih berat.
    if (!h.ok && h.res.status !== 400) throw new Error("HTTP " + h.res.status);
    if (!h.ok || !isi || m !== masa) return null;
    const baru = h.rows.filter((b) => (isi.baris.get(String(b.id)) || {}).updated_at !== b.updated_at);
    for (const b of baru) isi.baris.set(String(b.id), b);
    isi.terakhir = terbaru(baru, isi.terakhir);
    return baru;
  }

  async function hemat() {
    const m = masa;
    await bacaGudang();
    const umur = isi ? kini() - isi.penuhPada : Infinity;
    if (!isi || umur > UMUR_PENUH_MS || umur < 0 || (tanda() && isi.tanda !== tanda())) return penuh(m);
    const t = Date.parse(isi.terakhir);
    const baru = await ambilBerubah(Number.isFinite(t) ? new Date(t - TUMPANG_MS).toISOString() : isi.terakhir, m);
    if (!baru) return penuh(m);
    const h = await ambil("select=id&order=id");
    if (!h.ok) throw new Error("HTTP " + h.res.status);
    if (!isi || m !== masa) return penuh(m);
    const ada = new Set(h.rows.map((r) => String(r.id)));
    for (const id of ada) if (!isi.baris.has(id)) return penuh(m);
    let hilang = 0;
    for (const id of [...isi.baris.keys()]) if (!ada.has(id)) { isi.baris.delete(id); hilang++; }
    if (baru.length || hilang) catat();
    return data();
  }

  return {
    /** Seluruh jadwal terkini, dengan permintaan sehemat mungkin. Panggilan bersamaan berbagi hasil. */
    muat() {
      if (!berjalan) {
        const janji = hemat().finally(() => { if (berjalan === janji) berjalan = null; });
        berjalan = janji;
      }
      return berjalan;
    },
    /** Hanya baris yang berubah; null bila tidak bisa dipakai (pemanggil jatuh ke muat()). */
    async berubah() {
      if (!isi || adaUpdatedAt === false || (tanda() && isi.tanda !== tanda())) return null;
      const baru = await ambilBerubah(isi.terakhir, masa);
      if (!baru) return null;
      if (baru.length) catat();
      return baru.map((b) => b.data);
    },
    /** Salinan perangkat, untuk ditampilkan ketika basis data tidak merespons. */
    async tersimpan() { await bacaGudang(); return isi ? data() : null; },
    kosongkan() { masa++; isi = null; sudahBaca = true; berjalan = null; gudang.hapus(); },
  };
}

/** Simpanan IndexedDB satu berkas. Semua kegagalan (mode privat, kuota) dianggap "tidak ada simpanan". */
export function gudangPerangkat(nama = "prokopim-jadwal") {
  const buka = () => new Promise((ok, gagal) => {
    if (typeof indexedDB === "undefined") { gagal(new Error("tanpa IndexedDB")); return; }
    const p = indexedDB.open(nama, 1);
    p.onupgradeneeded = () => p.result.createObjectStore("isi");
    p.onsuccess = () => ok(p.result);
    p.onerror = () => gagal(p.error);
    p.onblocked = () => gagal(new Error("terkunci"));
  });
  const jalankan = async (mode, kerja) => {
    const db = await buka();
    try {
      return await new Promise((ok, gagal) => {
        const tx = db.transaction("isi", mode);
        const r = kerja(tx.objectStore("isi"));
        tx.oncomplete = () => ok(r.result);
        tx.onerror = () => gagal(tx.error);
        tx.onabort = () => gagal(tx.error);
      });
    } finally { db.close(); }
  };
  // Tulis dan hapus berurutan, supaya "hapus" saat keluar tidak disusul tulisan yang tertinggal.
  let antre = Promise.resolve();
  const urut = (f) => { antre = antre.then(f).catch(() => {}); return antre; };
  return {
    baca: () => Promise.race([
      jalankan("readonly", (s) => s.get("v1")).catch(() => null),
      new Promise((ok) => setTimeout(() => ok(null), 2000)),   // Safari kadang tidak menjawab
    ]),
    tulis: (isi) => urut(() => jalankan("readwrite", (s) => s.put(isi, "v1"))),
    hapus: () => urut(() => jalankan("readwrite", (s) => s.delete("v1"))),
  };
}
