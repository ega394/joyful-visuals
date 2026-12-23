import { describe, it, expect, vi, afterEach } from "vitest";
import { kataKunci, akarKata, tanggalDiCaption, skorKecocokan, cocokkanBerita, menyebutPimpinan, YAKIN, KUAT } from "../lib/beritaInstagram.js";
import { rekapKomunikasi } from "../lib/indikatorKinerja.js";
import { jalurBerikut, sinkronPostingan, perpanjangToken, bacaPostingan } from "../../api/_instagram.mjs";

const J = 3600000;
const SELESAI = Date.parse("2026-11-02T11:00:00+08:00");
const iso = (t: number) => new Date(t).toISOString();
const acara = (o: Record<string, unknown> = {}) => ({
  id: 1, alur: "disetujui", tanggal: "2026-11-02", jam: "09:00", jamSelesai: "11:00", zona: "WITA",
  namaAcara: "Peresmian Jembatan Gunung Lingkas", lokasi: "Kelurahan Gunung Lingkas", penyelenggara: "Dinas PUPR",
  untukPimpinan: ["walikota"], statusWK: "hadir", timeline: [], ...o,
});
const post = (id: string, caption: string, t: number) => ({ id, caption, permalink: "https://www.instagram.com/p/" + id + "/", terbit_at: iso(t) });

describe("pencocokan postingan @humas_tarakan dengan agenda", () => {
  it("kata kunci membuang kata umum, tagar, dan tautan", () => {
    expect([...kataKunci("Wali Kota Tarakan meresmikan Jembatan #TarakanHibot https://x.y")]).toEqual(["meresmikan", "jembatan"]);
  });

  it("caption yang disetujui di aplikasi = cocok kuat", () => {
    const cap = "Wali Kota meresmikan jembatan penghubung Gunung Lingkas yang dibangun sejak 2025 dengan anggaran daerah.";
    const s = skorKecocokan(acara({ captionBerita: cap }), post("A", cap + " #TarakanHibot", SELESAI + J));
    expect(s).toBeGreaterThanOrEqual(0.9);
  });

  it("nama acara di caption = cukup untuk otomatis; postingan lain tidak", () => {
    const evs = [acara()];
    const posts = [
      post("B", "Hari ini dilaksanakan peresmian Jembatan Gunung Lingkas oleh Wali Kota.", SELESAI + 3 * J),
      post("C", "Vaksinasi massal di Puskesmas Juata.", SELESAI + 2 * J),
    ];
    const h = cocokkanBerita(evs, posts).get(1)!;
    expect(h.cara).toBe("otomatis");
    expect(h.post.id).toBe("B");
    expect(h.skor).toBeGreaterThanOrEqual(YAKIN);
  });

  it("di luar jendela waktu (lebih dari 7 hari) tidak dipertimbangkan", () => {
    const h = cocokkanBerita([acara()], [post("D", "Peresmian Jembatan Gunung Lingkas", SELESAI + 8 * 24 * J)]).get(1)!;
    expect(h.post).toBeNull();
  });

  it("yang mirip langsung ditautkan mulai 10 persen; yang hanya sama tempatnya tidak", () => {
    const mirip = cocokkanBerita([acara()], [post("E", "Peresmian jembatan baru di Tarakan", SELESAI + J)]).get(1);
    expect(mirip.post?.id).toBe("E");
    expect(mirip.skor).toBeLessThan(KUAT);
    const rapat = acara({ namaAcara: "Rapat Koordinasi Inflasi", lokasi: "", penyelenggara: "" });
    expect(cocokkanBerita([rapat], [post("F", "Rapat persiapan Porprov di Balai Kota", SELESAI + J)]).get(1).post?.id).toBe("F");
    const panjang = acara({ namaAcara: "Rapat satu dua tiga empat lima enam tujuh delapan", lokasi: "", penyelenggara: "" });
    expect(cocokkanBerita([panjang], [post("G", "Rapat persiapan Porprov", SELESAI + J)]).get(1)).toMatchObject({ cara: "otomatis", skor: expect.closeTo(0.1) });
    const tempat = cocokkanBerita([acara({ lokasi: "Gedung Serbaguna", penyelenggara: "" })], [post("H", "Vaksinasi massal di Gedung Serbaguna", SELESAI + J)]).get(1);
    expect(tempat.post).toBeNull();
    expect(tempat.kandidat.map((k: { post: { id: string } }) => k.post.id)).toEqual(["H"]);
  });

  it("kehadiran yang belum dikonfirmasi dianggap hadir bila berita menyebut Pimpinan", () => {
    const ev = acara({ statusWK: null });
    const hitung = (teks: string) => rekapKomunikasi([ev], { sekarang: SELESAI + 48 * J, postingan: [post("A", teks, SELESAI + J)] });
    expect(hitung("Wali Kota Tarakan menghadiri Peresmian Jembatan Gunung Lingkas").butir[0]).toMatchObject({ status: "tepat", hadirDariBerita: true });
    for (const teks of ["Peresmian Jembatan Gunung Lingkas berlangsung meriah", "Peresmian Jembatan Gunung Lingkas, Wali Kota Tarakan diwakili Sekretaris Daerah", "Sekda mewakili Wali Kota pada Peresmian Jembatan Gunung Lingkas"])
      expect(hitung(teks).berita).toMatchObject({ tepat: 0, tanpa_kehadiran: 1 });
    expect(menyebutPimpinan("Wakil Wali Kota mewakili Wali Kota menerima penghargaan")).toBe(true);
    // Pimpinan yang tercatat tidak hadir tetap tidak dihitung.
    expect(rekapKomunikasi([acara({ statusWK: "tidak_hadir" })], { sekarang: SELESAI + 48 * J, postingan: [post("A", "Wali Kota pada Peresmian Jembatan Gunung Lingkas", SELESAI)] }).berita.jumlah).toBe(0);
  });


  it("kata berimbuhan dan tanggal acara di caption dikenali", () => {
    expect(["peresmian", "meresmikan", "diresmikan"].map(akarKata)).toEqual(["resmi", "resmi", "resmi"]);
    expect(["pelantikan", "melantik", "penyerahan", "menyerahkan"].map(akarKata)).toEqual(["lanti", "lanti", "serah", "serah"]);
    expect([...tanggalDiCaption("Rabu (30/9/2026), Selasa (3/11), pukul 10/12", "2026")]).toEqual(["2026-09-30", "2026-11-03"]);
  });

  it("tanggal acara yang sama menguatkan; tanggal berbeda tidak pernah ditautkan otomatis", () => {
    const ev = acara({ statusWK: null, statusWWK: "hadir", namaAcara: "Pelantikan Pengurus Pemaaf dan Pembukaan MTQ Mualaf", lokasi: "", penyelenggara: "" });
    const teks = (tgl: string) => `Wakil Wali Kota melantik pengurus Persaudaraan Mualaf, Senin (${tgl}).`;
    expect(skorKecocokan(ev, post("A", teks("2/11/2026"), SELESAI))).toBeGreaterThanOrEqual(YAKIN);
    expect(skorKecocokan(ev, post("B", teks("2/11/2026").replace(/\(.*\)/, ""), SELESAI))).toBeLessThan(KUAT);
    expect(skorKecocokan(acara(), post("C", "Peresmian Jembatan Gunung Lingkas, Selasa (3/11/2026)", SELESAI))).toBeLessThan(YAKIN);
    // Caption hanya menyebut pimpinan lain → tidak ditautkan otomatis.
    expect(skorKecocokan(ev, post("E", teks("2/11/2026").replace("Wakil ", ""), SELESAI))).toBeLessThan(YAKIN);
    // Hanya tanggalnya yang sama: bukan bukti.
    expect(skorKecocokan(ev, post("D", "Panen raya di Juata, Senin (2/11/2026)", SELESAI))).toBeLessThan(0.3);
  });

  it("pilihan manual menang; postingan yang ditolak dilewati", () => {
    const manual = { id: "M", permalink: "https://www.instagram.com/p/M/", terbit_at: iso(SELESAI + 30 * J) };
    expect(cocokkanBerita([acara({ beritaTerbit: manual })], []).get(1)).toMatchObject({ cara: "manual", post: manual });
    const ditolak = cocokkanBerita([acara({ beritaTolak: ["B"] })], [post("B", "Peresmian Jembatan Gunung Lingkas", SELESAI)]).get(1)!;
    expect(ditolak.post).toBeNull();
  });

  it("satu postingan hanya untuk satu agenda (yang paling cocok)", () => {
    const a = acara({ id: 1 });
    const b = acara({ id: 2, namaAcara: "Rapat Koordinasi Jembatan Gunung Lingkas", jam: "13:00", jamSelesai: "14:00" });
    const m = cocokkanBerita([a, b], [post("P", "Peresmian Jembatan Gunung Lingkas oleh Wali Kota", SELESAI + J)]);
    expect(m.get(1)!.post?.id).toBe("P");
    expect(m.get(2)!.post).toBeNull();
  });
  it("satu berita untuk dua acara pada hari yang sama", () => {
    const a = acara({ id: 1 }), b = acara({ id: 2, namaAcara: "Panen Raya Juata", lokasi: "Juata", jam: "13:00", jamSelesai: "14:00" });
    const p = [post("P", "Wali Kota pada Peresmian Jembatan Gunung Lingkas, lalu Panen Raya di Juata", SELESAI + 5 * J)];
    const m = cocokkanBerita([a, b], p);
    expect([m.get(1)!.post?.id, m.get(2)!.post?.id]).toEqual(["P", "P"]);
    expect([!!m.get(1)!.bersama, !!m.get(2)!.bersama].sort()).toEqual([false, true]);
    // Hari lain tidak ikut memakainya.
    expect(cocokkanBerita([a, { ...b, tanggal: "2026-11-01" }], p).get(2)!.post).toBeNull();
  });
});

describe("IKU 3 mode Instagram: berita dihitung dari jam terbit", () => {
  const sekarang = SELESAI + 72 * J;
  it("terbit ≤ 24 jam sesudah acara = tepat, walau persetujuan caption terlambat", () => {
    const ev = acara({ captionStatus: "disetujui", timeline: [{ action: "caption_disetujui", at: iso(SELESAI + 40 * J) }] });
    const r = rekapKomunikasi([ev], { sekarang, postingan: [post("B", "Peresmian Jembatan Gunung Lingkas", SELESAI + 20 * J)] });
    expect(r.berita).toMatchObject({ tepat: 1, terlambat: 0 });
    expect(r.butir[0].postingan.permalink).toContain("/p/B/");
  });
  it("tidak ada postingan: menunggu catatan, lalu belum selesai", () => {
    expect(rekapKomunikasi([acara()], { sekarang, postingan: [] }).berita).toMatchObject({ menunggu_catatan: 1, dihitung: 0 });
    expect(rekapKomunikasi([acara()], { sekarang: SELESAI + 200 * J, postingan: [] }).berita).toMatchObject({ belum: 1, persen: 0 });
  });
  it("tanpa sambungan Instagram tetap memakai jam persetujuan", () => {
    const ev = acara({ captionStatus: "disetujui", timeline: [{ action: "caption_disetujui", at: iso(SELESAI + 2 * J) }] });
    expect(rekapKomunikasi([ev], { sekarang }).berita).toMatchObject({ tepat: 1 });
  });
  it("mode Instagram menghitung acara sejak 1 Oktober 2026", () => {
    const r = rekapKomunikasi([acara({ tanggal: "2026-10-05" })], { sekarang: Date.parse("2026-10-20T00:00:00Z"), postingan: [] });
    expect(r.berita.jumlah).toBe(1);
  });
});

describe("api/_instagram.mjs", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("tautan halaman berikutnya dibersihkan dari token", () => {
    const j = jalurBerikut("https://graph.instagram.com/v23.0/1789/media?fields=id%2Ccaption&limit=100&access_token=RAHASIA&after=QVFI");
    expect(j).toBe("1789/media?fields=id%2Ccaption&limit=100&after=QVFI");
    expect(j).not.toContain("RAHASIA");
  });

  // Supabase dan Instagram tiruan dalam memori.
  function pasangTiruan() {
    const db: { akun: Record<string, unknown> | null; postingan: Map<string, Record<string, unknown>> } = { akun: null, postingan: new Map() };
    const igUrl: string[] = [];
    vi.stubEnv("IG_TOKEN", "TOKEN-AWAL");
    vi.stubEnv("SUPABASE_SERVICE_KEY", "kunci-layanan");
    vi.stubEnv("SUPABASE_URL", "https://sb.contoh");
    vi.stubGlobal("fetch", async (url: string, init: { method?: string; body?: string } = {}) => {
      const u = new URL(url);
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
      if (u.host === "sb.contoh") {
        const tabel = u.pathname.split("/").pop();
        if (tabel === "instagram_akun") {
          if (init.method === "POST") { db.akun = { ...(db.akun || {}), ...JSON.parse(init.body!)[0] }; return new Response(null, { status: 201 }); }
          return json(db.akun ? [db.akun] : []);
        }
        if (tabel === "instagram_postingan") {
          if (init.method === "POST") { for (const r of JSON.parse(init.body!)) db.postingan.set(r.id, r); return new Response(null, { status: 201 }); }
          const rows = [...db.postingan.values()].sort((a, b) => String(b.terbit_at).localeCompare(String(a.terbit_at)));
          return json(u.searchParams.get("order")?.endsWith("asc") ? rows.reverse() : rows);
        }
      }
      igUrl.push(url);
      if (u.pathname === "/me") return json({ user_id: "1789", username: "humas_tarakan" });
      if (u.pathname === "/me/media") return json({
        data: [{ id: "11", caption: "Peresmian jembatan", permalink: "https://www.instagram.com/p/11/", timestamp: "2026-11-02T05:00:00+0000", media_type: "IMAGE" }],
        paging: { next: "https://graph.instagram.com/v23.0/1789/media?limit=100&access_token=TOKEN-AWAL&after=X" },
      });
      if (u.pathname === "/1789/media") return json({ data: [{ id: "10", caption: "Lama", timestamp: "2026-09-01T00:00:00+0000" }] });
      if (u.pathname === "/refresh_access_token") return json({ access_token: "TOKEN-BARU", token_type: "bearer", expires_in: 5184000 });
      return json({ error: { message: "tak dikenal" } }, 400);
    });
    return { db, igUrl };
  }

  it("sinkron menyimpan postingan dan berhenti di batas tanggal", async () => {
    const { db, igUrl } = pasangTiruan();
    const r = await sinkronPostingan({ sejak: "2026-10-01" });
    expect(r).toMatchObject({ ok: true, diambil: 2 });
    expect([...db.postingan.keys()].sort()).toEqual(["10", "11"]);
    expect(db.akun).toMatchObject({ username: "humas_tarakan", galat: null });
    // Token dikirim tepat sekali per permintaan, tidak tergandakan dari paging.
    for (const u of igUrl) expect(u.match(/access_token=/g)).toHaveLength(1);
    const baca = await bacaPostingan({ sejak: "2026-10-01" });
    expect(baca.status).toMatchObject({ tersambung: true, username: "humas_tarakan" });
    expect(JSON.stringify(baca)).not.toContain("TOKEN");
  });

  it("sinkron berikutnya dalam 15 menit dilewati", async () => {
    pasangTiruan();
    const t = Date.parse("2026-11-03T00:00:00Z");
    await sinkronPostingan({ sekarang: t });
    expect(await sinkronPostingan({ sekarang: t + 5 * 60000 })).toEqual({ dilewati: true });
  });

  it("token baru dipasang tidak diperpanjang sebelum 24 jam; sesudahnya diperpanjang dan dipakai", async () => {
    const { db, igUrl } = pasangTiruan();
    const t = Date.now();
    expect(await perpanjangToken({ sekarang: t })).toEqual({ diperpanjang: false });
    expect(await perpanjangToken({ sekarang: t + 25 * J })).toEqual({ diperpanjang: true });
    expect(db.akun).toMatchObject({ token: "TOKEN-BARU" });
    await sinkronPostingan({ paksa: true });
    expect(igUrl[igUrl.length - 1]).toContain("access_token=TOKEN-BARU");
  });

  it("IG_TOKEN diganti di Vercel → token di tabel ditimpa", async () => {
    const { db } = pasangTiruan();
    await perpanjangToken({ sekarang: Date.now() + 25 * J });
    vi.stubEnv("IG_TOKEN", "TOKEN-GANTI");
    await sinkronPostingan({ paksa: true });
    expect(db.akun).toMatchObject({ token: "TOKEN-GANTI" });
  });

  // Aplikasi Meta baru (Unified login): host, akun, dan masa berlaku token berbeda.
  function pasangTerpadu(aset: unknown[], cakupan: unknown[] = []) {
    const { db } = pasangTiruan();
    vi.stubEnv("IG_TOKEN", "EAAtoken");
    const supabase = globalThis.fetch, url: string[] = [];
    vi.stubGlobal("fetch", async (alamat: string, init: RequestInit) => {
      const u = new URL(alamat);
      if (u.host === "sb.contoh") return supabase(alamat, init);
      url.push(u.host + u.pathname);
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
      if (u.pathname === "/me/assigned_instagram_accounts") return json({ data: aset });
      if (u.pathname === "/debug_token") return json({ data: { granular_scopes: cakupan } });
      if (u.pathname === "/1784") return json({ id: "1784", username: "humas_tarakan" });
      if (u.pathname === "/1784/media") return json({ data: [{ id: "21", caption: "Panen raya", timestamp: "2026-12-20T05:00:00+0000" }],
        paging: { next: "https://graph.facebook.com/v27.0/1784/media?limit=100&access_token=EAAtoken&after=X" } });
      return json({ error: { message: "tak dikenal " + u.pathname } }, 400);
    });
    return { db, url };
  }

  it("Unified login: akun resmi dipilih dari aset token, dibaca lewat graph.facebook.com", async () => {
    const { db, url } = pasangTerpadu([{ id: "9", username: "akun_lain" }, { id: "1784", username: "humas_tarakan" }]);
    // Halaman kedua sama dengan yang pertama; batas tanggal menghentikannya.
    expect(await sinkronPostingan({ sejak: "2026-12-21" })).toMatchObject({ ok: true, diambil: 1 });
    expect(db.akun).toMatchObject({ username: "humas_tarakan", ig_user_id: "1784", galat: null });
    expect(url).toEqual(["graph.facebook.com/me/assigned_instagram_accounts", "graph.facebook.com/1784/media"]);
    expect(await perpanjangToken({ sekarang: Date.now() + 90 * 24 * J })).toEqual({ diperpanjang: false });
    expect(url).toHaveLength(2);
  });

  it("Unified login: daftar aset kosong → akun dibaca dari cakupan izin", async () => {
    const { db } = pasangTerpadu([], [{ scope: "instagram_basic", target_ids: ["1784"] }, { scope: "pages_show_list", target_ids: ["5"] }]);
    expect(await sinkronPostingan({ sejak: "2026-12-21" })).toMatchObject({ ok: true });
    expect(db.akun).toMatchObject({ ig_user_id: "1784" });
  });

  it("Unified login: token tanpa akses akun memberi pesan yang jelas", async () => {
    pasangTerpadu([]);
    expect(await sinkronPostingan({})).toEqual({ ok: false, galat: "Token belum diberi akses ke akun @humas_tarakan." });
  });

  // Facebook login: token pengelola Halaman yang tertaut ke akun Instagram.
  function pasangHalaman({ habis = 0, tokenHalaman = false } = {}) {
    const { db } = pasangTiruan();
    vi.stubEnv("IG_TOKEN", tokenHalaman ? "EAAhalaman" : "EAApengelola");
    const supabase = globalThis.fetch, media: string[] = [];
    const taut = { instagram_business_account: { id: "1784", username: "humas_tarakan" } };
    vi.stubGlobal("fetch", async (alamat: string, init: RequestInit) => {
      const u = new URL(alamat), json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
      if (u.host === "sb.contoh") return supabase(alamat, init);
      if (u.pathname === "/me/accounts" && !tokenHalaman) return json({ data: [{ id: "4", access_token: "EAAlain" }, { id: "5", access_token: "EAAhalaman", ...taut }] });
      if (u.pathname === "/me" && tokenHalaman) return json({ id: "5", ...taut });
      if (u.pathname === "/debug_token") return json({ data: { expires_at: habis } });
      if (u.pathname === "/1784/media") { media.push(u.searchParams.get("access_token")!); return json({ data: [{ id: "31", caption: "Apel", timestamp: "2026-12-20T05:00:00+0000" }] }); }
      return json({ error: { message: "tak dikenal " + u.pathname } }, 400);
    });
    return { db, media };
  }

  it("Halaman Facebook: token Halaman disimpan dan dipakai, bukan token pengelola", async () => {
    const { db, media } = pasangHalaman();
    expect(await sinkronPostingan({ sejak: "2026-10-01" })).toMatchObject({ ok: true, diambil: 1 });
    expect(db.akun).toMatchObject({ username: "humas_tarakan", ig_user_id: "1784", token: "EAAhalaman", token_kedaluwarsa: null, galat: null });
    await sinkronPostingan({ paksa: true });
    expect(media).toEqual(["EAAhalaman", "EAAhalaman"]);
  });

  it("Halaman Facebook: token Halaman yang dipasang langsung juga dikenali", async () => {
    const { db } = pasangHalaman({ tokenHalaman: true });
    expect(await sinkronPostingan({ sejak: "2026-10-01" })).toMatchObject({ ok: true });
    expect(db.akun).toMatchObject({ ig_user_id: "1784", token: "EAAhalaman" });
  });

  it("Halaman Facebook: token yang belum diperpanjang ditolak dengan petunjuk", async () => {
    const { db, media } = pasangHalaman({ habis: Math.floor(Date.now() / 1000) + 3600 });
    const r = await sinkronPostingan({ sejak: "2026-10-01" });
    expect(r).toMatchObject({ ok: false });
    expect(r.galat).toContain("Extend Access Token");
    expect(media).toEqual([]);
    expect(db.akun).toMatchObject({ token: "EAApengelola", ig_user_id: null });
  });

  it("membaca lebih dari 1.000 postingan tanpa terpotong, dalam rentang yang diminta", async () => {
    pasangTiruan();
    const lama = globalThis.fetch, diminta: URLSearchParams[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const u = new URL(url);
      if (!u.pathname.endsWith("/instagram_postingan")) return lama(url, init);
      if (u.searchParams.get("id") === "like.cakupan:*") return new Response("[]", { status: 200 });
      diminta.push(u.searchParams);
      const dari = Number(u.searchParams.get("offset")), n = Math.max(0, Math.min(1000, 1200 - dari));
      return new Response(JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: String(dari + i) }))), { status: 200 });
    });
    const { postingan } = await bacaPostingan({ sejak: "2027-01-01", sampai: "2027-12-31" });
    expect(new Set(postingan.map((p: { id: string }) => p.id)).size).toBe(1200);
    expect(diminta).toHaveLength(2);
    expect(diminta[0].getAll("terbit_at")).toEqual(["gte.2026-12-31T16:00:00.000Z", "lt.2027-12-31T16:00:00.000Z"]);
  });
});
