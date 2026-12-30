/**
 * Basis data tiruan di memori yang menjawab fetch() seperti PostgREST/Storage,
 * sebatas kueri yang dipakai peladen. Dipakai uji api/_data.mjs dan demo
 * tangkapan layar (docs/lomba/build/tangkapan).
 */
const ambilJalur = (baris, jalur) => {
  const b = jalur.split(/->>?/); let v = baris;
  for (const k of b) v = v == null ? undefined : v[k];
  return v;
};
const cocok = (nilai, syarat) => {
  const i = syarat.indexOf("."), op = syarat.slice(0, i), x = syarat.slice(i + 1);
  const s = nilai === null || nilai === undefined ? null : String(nilai);
  const pola = () => new RegExp("^" + x.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", op === "ilike" ? "i" : "");
  switch (op) {
    case "eq": return s === x;
    case "neq": return s !== null && s !== x;
    case "gt": return s !== null && s > x;
    case "gte": return s !== null && s >= x;
    case "lt": return s !== null && s < x;
    case "lte": return s !== null && s <= x;
    case "is": return x === "null" ? s === null : s === x;
    case "in": return x.slice(1, -1).split(",").map((y) => y.replace(/^"|"$/g, "")).includes(s);
    case "like": case "ilike": return s !== null && pola().test(s);
    case "cs": { const c = JSON.parse(x); return Array.isArray(nilai) && c.every((y) => nilai.some((n) => (typeof y === "object" ? Object.entries(y).every(([k, v]) => n?.[k] === v) : n === y))); }
    case "not": return !cocok(nilai, x);
    default: throw new Error("syarat tidak dikenal: " + syarat);
  }
};
/** or=(jalur.op.nilai,jalur.op."nilai, berkoma") */
const salahSatu = (baris, v) => (v.slice(1, -1).match(/(?:"[^"]*"|[^,"])+/g) || []).some((x) => {
  const i = x.indexOf("."); return cocok(ambilJalur(baris, x.slice(0, i)), x.slice(i + 1).replace(/"/g, ""));
});
const KUNCI = { users: "username", pengaturan_aplikasi: "kunci", push_subscriptions: "endpoint", jawaban_disposisi: "kunci", buku_pejabat: "kunci" };

export function buatBasis(tabel, { url = "https://contoh.supabase.co", kunciLayanan = "layanan", tiada = ["sesi"], tanpaKolom = {} } = {}) {
  const st = { tabel, permintaan: [], berkas: new Map(), gangguan: false };
  let nomor = 1;
  const jawab = (isi, status = 200, headers = {}) =>
    new Response(status === 204 ? null : typeof isi === "string" ? isi : JSON.stringify(isi), { status, headers: { "content-type": "application/json", ...headers } });

  st.fetch = async (alamat, o = {}) => {
    const u = new URL(alamat), m = o.method || "GET", h = new Headers(o.headers || {});
    st.permintaan.push({ m, jalur: u.pathname + u.search });
    if (st.gangguan) return new Response("gangguan", { status: 522 });
    if (!alamat.startsWith(url)) return jawab({ status: true });
    if (m === "PUT" && u.pathname.includes("/upload/sign/") && u.searchParams.get("token") === "unggah") { st.berkas.set(u.pathname, m); return jawab({ Key: "x" }); }
    if (h.get("apikey") !== kunciLayanan) return jawab({ message: "permission denied" }, 401);
    if (u.pathname.startsWith("/storage/v1/object/upload/sign/"))
      return jawab({ url: u.pathname.replace("/storage/v1", "") + "?token=unggah" });
    if (u.pathname.startsWith("/storage/v1/object/list/")) {
      const awal = "/storage/v1/object/upload/sign/" + u.pathname.split("/").pop() + "/" + (JSON.parse(o.body || "{}").prefix || "").replace(/\/$/, "") + "/";
      return jawab([...st.berkas].filter(([j, x]) => x === "PUT" && j.startsWith(awal) && !j.slice(awal.length).includes("/"))
        .map(([j]) => ({ id: j, name: j.slice(awal.length), metadata: { size: 1000 } })).sort((a, b) => (a.name > b.name ? 1 : -1)));
    }
    if (m === "POST" && u.pathname.startsWith("/storage/v1/object/sign/"))
      return jawab(JSON.parse(o.body).paths.map((path) => ({ path, error: null, signedURL: "/object/sign/" + u.pathname.split("/").pop() + "/" + path + "?token=baca" })));
    if (m === "DELETE" && o.body && u.pathname.split("/").length === 5) { // hapus beberapa: { prefixes }
      for (const p of JSON.parse(o.body).prefixes) { st.berkas.delete("/storage/v1/object/upload/sign/" + u.pathname.split("/").pop() + "/" + p); }
      return jawab([]);
    }
    if (u.pathname.startsWith("/storage/")) { st.berkas.set(u.pathname, m); return jawab({}); }

    const nama = u.pathname.split("/").pop(), pk = KUNCI[nama] || "id";
    if (tiada.includes(nama)) return jawab({ code: "PGRST205", message: "Could not find the table 'public." + nama + "' in the schema cache" }, 404);
    const isi = (st.tabel[nama] ||= []);
    const saring = [...u.searchParams].filter(([k]) => !["select", "order", "limit", "offset", "on_conflict"].includes(k));
    let hasil = isi.filter((b) => saring.every(([k, v]) => (k === "or" ? salahSatu(b, v) : cocok(ambilJalur(b, k), v))));
    if (m === "GET" || m === "HEAD") {
      const total = hasil.length;
      const [kolom, arah] = (u.searchParams.get("order") || pk).split(",")[0].split(".");
      hasil = [...hasil].sort((a, b) => { const x = ambilJalur(a, kolom), y = ambilJalur(b, kolom); return (x > y ? 1 : x < y ? -1 : 0) * (arah === "desc" ? -1 : 1); });
      const dari = +(u.searchParams.get("offset") || 0), banyak = +(u.searchParams.get("limit") || 1000);
      if (dari > 0 && dari >= total && total > 0) return jawab({ message: "range" }, 416, { "content-range": "*/" + total });
      hasil = hasil.slice(dari, dari + banyak);
      const pilih = u.searchParams.get("select") || "*";
      if (pilih !== "*") hasil = hasil.map((b) => Object.fromEntries(pilih.split(",").map((k) => {
        const [alias, jalur] = k.includes(":") ? k.split(":") : [k, k]; return [alias, ambilJalur(b, jalur) ?? null];
      })));
      return jawab(hasil, /count=exact/.test(h.get("prefer") || "") && hasil.length < total ? 206 : 200, { "content-range": (hasil.length ? dari + "-" + (dari + hasil.length - 1) : "*") + "/" + total });
    }
    const badan = o.body ? JSON.parse(o.body) : null;
    const asing = badan && Object.keys([].concat(badan)[0] || {}).find((k) => (tanpaKolom[nama] || []).includes(k));   // migrasi belum dijalankan
    if (asing) return jawab({ code: "PGRST204", message: "Could not find the '" + asing + "' column of '" + nama + "' in the schema cache" }, 400);
    if (m === "POST") {
      for (const b of [].concat(badan)) {
        const baru = { ...b }; if (baru[pk] === undefined) baru[pk] = nomor++;
        const i = isi.findIndex((x) => String(x[pk]) === String(baru[pk]));
        if (i >= 0 && !/merge-duplicates/.test(h.get("prefer") || "")) return jawab({ code: "23505", message: "duplicate key" }, 409);
        if (nama === "jadwal") baru.updated_at = new Date().toISOString();
        if (i >= 0) isi[i] = { ...isi[i], ...baru }; else isi.push(baru);
      }
      return jawab(/representation/.test(h.get("prefer") || "") ? [].concat(badan) : "", 201);
    }
    if (m === "PATCH") { hasil.forEach((b) => Object.assign(b, badan, nama === "jadwal" ? { updated_at: new Date(Date.now() + nomor++).toISOString() } : {})); return jawab(hasil); }
    if (m === "DELETE") { st.tabel[nama] = isi.filter((b) => !hasil.includes(b)); return jawab(null, 204); }
    return jawab({}, 405);
  };
  return st;
}

/** Panggil handler Vercel. `kueri` objek, `isi` badan JSON. */
export async function panggil(handler, { kueri = {}, metode, isi, token, ip = "10.0.0.1" } = {}) {
  const res = { status_: 200, headers: {}, badan: undefined,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; return this; }, getHeader(k) { return this.headers[k.toLowerCase()]; },
    status(s) { this.status_ = s; return this; }, json(d) { this.badan = d; return this; }, send(d) { this.badan = d; return this; }, end(d) { if (d !== undefined) this.badan = d; return this; } };
  const req = { method: metode || (isi ? "POST" : "GET"), query: kueri, body: isi, url: "/api/room-booking?" + new URLSearchParams(kueri),
    headers: { "x-forwarded-for": ip, "x-real-ip": ip, host: "contoh", ...(token ? { authorization: "Bearer " + token } : {}) }, socket: { remoteAddress: ip } };
  await handler(req, res);
  const d = typeof res.badan === "string" ? (() => { try { return JSON.parse(res.badan); } catch { return res.badan; } })() : res.badan;
  return { status: res.status_, d, headers: res.headers };
}
