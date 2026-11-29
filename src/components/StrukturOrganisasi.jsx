/**
 * StrukturOrganisasi — tab konsol Superadmin untuk beralih antara struktur
 * Prokopim (dua Kasubbag) dan Bagian Umum (satu Kasubbag gabungan).
 *
 * Pratinjau dihitung di sini dengan aturan yang sama dengan peladen
 * (src/lib/struktur.js); peladen menghitung ulang dari data terkini saat
 * tombol ditekan, jadi pratinjau tidak dapat dipakai untuk memaksa hasil lain.
 */
import React, { useState, useEffect, useCallback, useRef } from "react";
import { adminFetch } from "../roomAuth";
import { hariIniWita } from "../lib/plh.js";
import {
  MODE_LAMA, MODE_BARU, LABEL_MODE, KUNCI_PENGATURAN, PERLAKUAN_LAIN, LABEL_KASUBBAG_GABUNGAN,
  modeDari, calonKasubbag, rencanaPeralihan, rencanaPemulihan, rencanaPengalihanTugas,
} from "../lib/struktur.js";

const SUPA_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const H = () => ({ apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY });

const C = { text: "#0F172A", muted: "#64748B", border: "#E2E8F0", soft: "#F8FAFC", primary: "#1E40AF", danger: "#B91C1C", warn: "#B45309", ok: "#047857" };
const LABEL_PERAN = {
  kasubbag_protokol: "Kasubbag Protokol", kasubbag_komdokpim: "Kasubbag Komdokpim",
  timkom: "Tim Komdokpim", staf: "Staf Protokol", kabag: "Kabag",
};
const keadaan = (s) => (s.disabled ? "Nonaktif" : LABEL_PERAN[s.role] || s.role);
const fmtPada = (iso) => {
  try { return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" }) + " WITA"; }
  catch { return iso || "-"; }
};

const SUSUNAN = {
  [MODE_LAMA]: {
    judul: "Bagian Protokol dan Komunikasi Pimpinan",
    unit: ["Kepala Bagian", "Kasubbag Protokol", "Kasubbag Komunikasi dan Dokumentasi Pimpinan"],
  },
  [MODE_BARU]: {
    judul: "Bagian Umum",
    unit: ["Kepala Bagian Umum", LABEL_KASUBBAG_GABUNGAN],
    belum: ["Subbag Rumah Tangga dan Perlengkapan", "Subbag Tata Usaha Pimpinan, Staf Ahli dan Kepegawaian"],
  },
};

const DAMPAK_BARU = [
  "Satu Kasubbag memverifikasi jadwal, menugaskan staf protokol dan Tim Komdokpim, serta mengelola naskah sambutan, caption, dan Newsroom.",
  "Persetujuan jadwal tetap dua tahap: Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan memverifikasi, Kabag menyetujui.",
  "Notifikasi untuk kedua Kasubbag lama diterima satu orang, tanpa ganda.",
  "Sebutan jabatan berganti: Kepala Bagian Umum (Kabag Umum) dan " + LABEL_KASUBBAG_GABUNGAN + ". Nama aplikasi tetap Prokopim Hibot.",
  "Lembar \"Diwakilkan\": Sekretaris Daerah, Asisten I, Asisten II, dan pejabat lain.",
  "Kop cetakan, pesan WA, PDF naskah sambutan, halaman publik, dan keterangan Google Calendar ikut memakai \"Bagian Umum\".",
  "Naskah dan penugasan mendatang yang masih atas nama akun Kasubbag yang dilepas dialihkan ke Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan (daftarnya di pratinjau).",
  "Riwayat lama tidak diubah. Mode dapat dikembalikan kapan saja; pengalihan naskah/penugasan tidak ikut dikembalikan.",
];

function KartuSusunan({ mode, aktif }) {
  const s = SUSUNAN[mode];
  return (
    <div style={{ flex: "1 1 280px", border: "2px solid " + (aktif ? C.primary : C.border), borderRadius: 12, padding: 16, background: aktif ? "#EFF6FF" : "white" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1, color: C.muted, textTransform: "uppercase" }}>Mode {LABEL_MODE[mode]}</div>
        {aktif && <span style={{ fontSize: 11, fontWeight: 800, color: "white", background: C.primary, borderRadius: 20, padding: "3px 10px" }}>AKTIF</span>}
      </div>
      <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 10 }}>{s.judul}</div>
      {s.unit.map((u, i) => (
        <div key={u} style={{ fontSize: 13, color: C.text, padding: "5px 0 5px " + (i ? 16 : 0) + "px", borderTop: i ? "1px dashed " + C.border : "none" }}>{i ? "└ " : ""}{u}</div>
      ))}
      {(s.belum || []).map((u) => (
        <div key={u} style={{ fontSize: 13, color: C.muted, padding: "5px 0 5px 16px", borderTop: "1px dashed " + C.border }}>└ {u} <i>(belum ada di aplikasi)</i></div>
      ))}
    </div>
  );
}

function TabelPerubahan({ perubahan }) {
  if (!perubahan.length) return <div style={{ fontSize: 13, color: C.muted }}>Tidak ada akun yang berubah.</div>;
  const th = { textAlign: "left", padding: "9px 10px", fontSize: 12, fontWeight: 700, color: C.muted, borderBottom: "2px solid " + C.border, background: C.soft };
  const td = { padding: "9px 10px", fontSize: 13, borderBottom: "1px solid " + C.border, verticalAlign: "top" };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={th}>Akun</th><th style={th}>Sekarang</th><th style={th}>Sesudah</th><th style={th}>Keterangan</th></tr></thead>
        <tbody>
          {perubahan.map((c) => (
            <tr key={c.username}>
              <td style={td}><b>{c.nama}</b><div style={{ fontSize: 12, color: C.muted }}>{c.username}</div></td>
              <td style={td}>{keadaan(c.dari)}</td>
              <td style={{ ...td, fontWeight: 700, color: c.ke.disabled ? C.danger : C.ok }}>{c.gabungan ? "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan" : keadaan(c.ke)}</td>
              <td style={{ ...td, color: C.muted }}>{c.ket}{c.jabatan && !String(c.ket).startsWith("Jabatan") && <div style={{ fontSize: 12 }}>Jabatan profil: {c.jabatan.ke || "(kosong)"}</div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


/** Layar kemajuan peralihan: menutupi konsol sampai selesai atau gagal. */
function LayarPeralihan({ proses, sibuk, onTutup, onLanjutkan, onBatalkan }) {
  const persen = Math.min(100, Math.round((proses.selesai / Math.max(1, proses.total)) * 100));
  const ikon = { menunggu: "○", jalan: "", selesai: "✓", gagal: "✕" };
  const warna = { menunggu: "#CBD5E1", jalan: C.primary, selesai: C.ok, gagal: C.danger };
  return (
    <div role="dialog" aria-modal="true" aria-label={proses.judul}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(15,23,42,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <style>{"@keyframes putarPeralihan{to{transform:rotate(360deg)}}@keyframes kilauPeralihan{0%{background-position:-200px 0}100%{background-position:200px 0}}"}</style>
      <div style={{ background: "white", borderRadius: 16, width: "100%", maxWidth: 480, padding: 24, boxShadow: "0 24px 64px rgba(0,0,0,0.35)" }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, color: C.muted, textTransform: "uppercase" }}>Struktur Organisasi</div>
        <div style={{ fontSize: 19, fontWeight: 800, color: C.text, margin: "4px 0 16px" }}>
          {proses.tuntas ? (proses.pesan && proses.judul) || (proses.dibatalkan ? "Peralihan dibatalkan" : "Peralihan selesai")
            : proses.galat ? (proses.dibatalkan ? "Pembatalan terhenti" : "Peralihan terhenti") : proses.judul}
        </div>

        <div aria-label={"Kemajuan " + persen + " persen"} style={{ height: 12, borderRadius: 6, background: "#E2E8F0", overflow: "hidden" }}>
          <div style={{
            width: persen + "%", height: "100%", borderRadius: 6, transition: "width 0.4s ease",
            background: proses.galat ? C.danger : proses.tuntas ? C.ok
              : "linear-gradient(90deg," + C.primary + " 0%,#60A5FA 50%," + C.primary + " 100%)",
            backgroundSize: "200px 100%", animation: proses.tuntas || proses.galat ? "none" : "kilauPeralihan 1.2s linear infinite",
          }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: C.muted, margin: "6px 0 16px" }}>
          <span>{proses.selesai} dari {proses.total} langkah</span><b style={{ color: C.text }}>{persen}%</b>
        </div>

        {proses.langkah.map((l) => (
          <div key={l.k} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "7px 0" }}>
            <span style={{ width: 22, height: 22, flexShrink: 0, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 13, fontWeight: 900, color: l.status === "menunggu" ? warna.menunggu : "white",
              background: l.status === "menunggu" ? "white" : l.status === "jalan" ? "white" : warna[l.status],
              border: "2px solid " + warna[l.status] }}>
              {l.status === "jalan"
                ? <span style={{ width: 12, height: 12, borderRadius: 6, border: "2px solid " + C.primary, borderTopColor: "transparent", animation: "putarPeralihan 0.8s linear infinite" }} />
                : ikon[l.status]}
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: l.status === "jalan" ? 800 : 600, color: l.status === "menunggu" ? C.muted : C.text }}>{l.label}</span>
              {l.detail && <span style={{ display: "block", fontSize: 12.5, color: l.status === "gagal" ? C.danger : C.muted, marginTop: 1 }}>{l.detail}</span>}
            </span>
          </div>
        ))}

        {!proses.tuntas && !proses.galat && (
          <div style={{ marginTop: 14, padding: "9px 12px", background: "#FEF3C7", color: C.warn, borderRadius: 8, fontSize: 12.5, fontWeight: 600 }}>
            Jangan menutup atau memuat ulang halaman ini sampai selesai.
          </div>
        )}
        {proses.tuntas && (
          <div style={{ marginTop: 14, padding: "10px 12px", background: "#ECFDF5", color: C.ok, borderRadius: 8, fontSize: 13, lineHeight: 1.5 }}>
            {proses.pesan || (proses.dibatalkan
              ? "Semua perubahan sudah dikembalikan ke keadaan sebelum peralihan. Akun yang perannya sempat berubah perlu masuk ulang."
              : proses.ringkas.akun + " akun diperbarui dan " + proses.ringkas.agenda + " agenda dialihkan. Akun yang perannya berubah perlu masuk ulang; pengguna lain melihat perubahan dalam beberapa menit atau saat membuka ulang aplikasi.")}
          </div>
        )}
        {proses.galat && (
          <div style={{ marginTop: 14, padding: "10px 12px", background: "#FEE2E2", color: C.danger, borderRadius: 8, fontSize: 13, lineHeight: 1.5 }}>
            {proses.galat}<br />
            {proses.tanpaAksi ? null : proses.dibatalkan
              ? <>Tekan <b>Batalkan &amp; kembalikan</b> lagi untuk meneruskan pembatalan.</>
              : <>Langkah yang sudah selesai tetap tersimpan. Pilih <b>Lanjutkan</b> untuk meneruskan dari tempat terhenti, atau <b>Batalkan &amp; kembalikan</b> untuk mengembalikan semuanya ke keadaan semula.</>}
          </div>
        )}

        {(proses.tuntas || proses.galat) && (
          <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
            {proses.galat && !proses.tanpaAksi && (
              <button type="button" disabled={sibuk} onClick={onBatalkan}
                style={{ padding: "10px 16px", borderRadius: 9, border: "1.5px solid " + C.danger, background: "white", color: C.danger, fontWeight: 800, cursor: "pointer" }}>Batalkan &amp; kembalikan</button>
            )}
            {proses.galat && !proses.dibatalkan && !proses.tanpaAksi && (
              <button type="button" disabled={sibuk} onClick={onLanjutkan}
                style={{ padding: "10px 16px", borderRadius: 9, border: "none", background: C.warn, color: "white", fontWeight: 800, cursor: "pointer" }}>Lanjutkan</button>
            )}
            <button type="button" disabled={sibuk} onClick={onTutup}
              style={{ padding: "10px 16px", borderRadius: 9, border: "none", background: proses.tuntas ? C.ok : "#E2E8F0", color: proses.tuntas ? "white" : C.text, fontWeight: 800, cursor: "pointer" }}>
              {proses.tuntas ? "Selesai" : "Tutup"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Nama & NIP Kepala Bagian yang tercetak di blok tanda tangan laporan. */
function KartuPenandatangan({ user, T, mode }) {
  const [nama, setNama] = useState("");
  const [nip, setNip] = useState("");
  const [tersimpan, setTersimpan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => {
    fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq.penandatangan&select=nilai", { headers: H() })
      .then((r) => (r.ok ? r.json() : [])).then((d) => {
        const v = (d && d[0] && d[0].nilai) || null;
        setTersimpan(v); setNama(v?.nama || ""); setNip(v?.nip || "");
      }).catch(() => {});
  }, []);
  const simpan = async () => {
    setSibuk(true);
    try {
      const r = await adminFetch(user, "/api/room-booking?op=set_penandatangan", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nama, nip }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
      setTersimpan(d.nilai); T && T("Penandatangan cetakan disimpan");
    } catch (e) { T && T("Gagal: " + e.message, "error"); }
    setSibuk(false);
  };
  const inp = { width: "100%", boxSizing: "border-box", padding: "9px 12px", borderRadius: 8, border: "1px solid " + C.border, fontSize: 14, marginTop: 4 };
  const berubah = nama !== (tersimpan?.nama || "") || nip !== (tersimpan?.nip || "");
  return (
    <div style={{ background: "white", border: "1px solid " + C.border, borderRadius: 12, padding: 18, marginBottom: 16 }}>
      <div style={{ fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 6 }}>Penandatangan cetakan</div>
      <div style={{ fontSize: 13, color: C.muted, marginBottom: 12, lineHeight: 1.55 }}>
        Nama dan NIP Kepala Bagian di blok tanda tangan rekap agenda, laporan kegiatan, dan bukti dukung kinerja.
        Jabatannya mengikuti mode struktur. Perbarui bila pejabatnya berganti.
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label style={{ flex: "2 1 260px", fontSize: 12, fontWeight: 700, color: C.muted }}>Nama lengkap dan gelar
          <input value={nama} onChange={(e) => setNama(e.target.value.slice(0, 120))} placeholder="mis. Nama Lengkap, S.H., M.Si." style={inp} /></label>
        <label style={{ flex: "1 1 200px", fontSize: 12, fontWeight: 700, color: C.muted }}>NIP
          <input value={nip} onChange={(e) => setNip(e.target.value.replace(/[^0-9 ]/g, "").slice(0, 30))} inputMode="numeric" placeholder="18 digit" style={inp} /></label>
      </div>
      <div style={{ marginTop: 12, padding: "12px 14px", background: C.soft, borderRadius: 10, textAlign: "center", fontSize: 13, color: C.text, maxWidth: 360 }}>
        <div style={{ fontWeight: 700 }}>{mode === MODE_BARU ? "Kepala Bagian Umum" : "Kepala Bagian Protokol dan Komunikasi Pimpinan"}</div>
        <div style={{ height: 30 }} />
        <div style={{ fontWeight: 900, textDecoration: "underline" }}>{nama || "(nama belum diisi — memakai bawaan)"}</div>
        <div style={{ color: C.muted, fontSize: 12 }}>NIP. {nip || "-"}</div>
      </div>
      <button type="button" disabled={sibuk || !berubah || (nama && !nip)} onClick={simpan}
        style={{ marginTop: 12, padding: "10px 16px", borderRadius: 9, border: "none", fontWeight: 800, fontSize: 14,
          background: sibuk || !berubah || (nama && !nip) ? "#CBD5E1" : C.primary, color: "white", cursor: sibuk || !berubah ? "default" : "pointer" }}>
        {sibuk ? "Menyimpan…" : "Simpan penandatangan"}
      </button>
    </div>
  );
}

export default function StrukturOrganisasi({ user, T }) {
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState("");
  const [nilai, setNilai] = useState(null);
  const [users, setUsers] = useState([]);
  const [kasubbag, setKasubbag] = useState("");
  const [lainnya, setLainnya] = useState("nonaktif");
  const [yakin, setYakin] = useState(false);
  const [kirim, setKirim] = useState(false);
  const [evs, setEvs] = useState([]);
  // Pengenal tab konsol ini (peladen hanya mengizinkan satu tab menjalankan
  // peralihan) dan run peralihan yang sedang dijalankan tab ini.
  const klienRef = useRef(null);
  if (!klienRef.current) klienRef.current = (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + "-" + Math.random();
  const runRef = useRef(null);
  const sibukRef = useRef(false);

  const bacaCatatan = async () => {
    const r = await fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + KUNCI_PENGATURAN + "&select=nilai", { headers: H() });
    if (!r.ok) throw new Error("catatan peralihan tidak terbaca (HTTP " + r.status + ")");
    const d = await r.json();
    return (Array.isArray(d) && d[0] && d[0].nilai) || null;
  };
  // Agenda mendatang, berhalaman (batas 1000 baris Supabase memotong diam-diam).
  const ambilJadwalMendatang = async () => {
    const out = [];
    for (let dari = 0; ; ) {
      const r = await fetch(SUPA_URL + "/rest/v1/jadwal?select=id,data&data->>tanggal=gte." + hariIniWita() + "&order=id&limit=1000&offset=" + dari, { headers: H() });
      if (!r.ok) throw new Error("agenda tidak terbaca (HTTP " + r.status + ")");
      const rows = await r.json();
      if (!Array.isArray(rows) || !rows.length) break;
      out.push(...rows.map((x) => ({ ...(x.data || {}), id: x.id ?? (x.data || {}).id })));
      dari += rows.length;
      if (dari > 200000) break;
    }
    return out;
  };

  const segarkan = useCallback(async () => {
    setMuat(true); setGalat("");
    try {
      const [p, u] = await Promise.all([
        bacaCatatan(),
        fetch(SUPA_URL + "/rest/v1/users?select=username,nama,role,disabled,jabatan,plh_untuk,plh_mulai,plh_selesai&order=username", { headers: H() }).then((r) => r.json()),
      ]);
      setNilai(p);
      setUsers(Array.isArray(u) ? u : []);
      const calon = calonKasubbag(Array.isArray(u) ? u : []);
      setKasubbag((k) => (calon.some((c) => c.username === k) ? k : calon[0]?.username || ""));
    } catch (e) {
      setGalat("Gagal memuat data: " + e.message);
    }
    try { setEvs(await ambilJadwalMendatang()); }
    catch (e) { setEvs([]); setGalat((g) => (g ? g + " · " : "") + "Daftar agenda gagal dimuat (" + e.message + "); pratinjau agenda tidak lengkap."); }
    setYakin(false);
    setMuat(false);
  }, []);
  useEffect(() => { segarkan(); }, [segarkan]);

  const mode = modeDari(nilai);
  const keBaru = mode === MODE_LAMA;
  const rencana = keBaru
    ? rencanaPeralihan(users, { kasubbag, lainnya }, hariIniWita())
    : rencanaPemulihan(users, nilai && nilai.perubahan);

  const tugas = keBaru && !rencana.galat ? rencanaPengalihanTugas(evs, rencana.perubahan, hariIniWita()) : [];
  const terhenti = nilai && nilai.status === "berjalan";
  // Sesudah peralihan selesai: agenda yang masih atas nama akun yang dilepas
  // (mis. tersimpan ulang dari aplikasi yang masih terbuka saat peralihan).
  const tertinggal = mode === MODE_BARU && nilai && nilai.status === "selesai"
    ? rencanaPengalihanTugas(evs, nilai.perubahan || [], hariIniWita()) : [];

  // ── Peralihan bertahap dengan layar kemajuan ──────────────────────────
  // Setiap tahap satu permintaan ke peladen, sehingga kemajuan yang tampil
  // adalah kemajuan sebenarnya. Tahap idempoten: yang gagal cukup dilanjutkan.
  const [proses, setProses] = useState(null);
  const kirimTahap = async (badan) => {
    const r = await adminFetch(user, "/api/room-booking?op=set_struktur", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...badan, klien: klienRef.current, run: runRef.current }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
    return d;
  };
  const mulaiSibuk = () => { if (sibukRef.current) return false; sibukRef.current = true; setKirim(true); return true; };
  const akhiriSibuk = () => { sibukRef.current = false; setKirim(false); };

  const jalankan = async (lanjutkan = false) => {
    if (!mulaiSibuk()) return;
    let st = {
      judul: lanjutkan ? "Melanjutkan peralihan" : keBaru ? "Beralih ke mode Bagian Umum" : "Kembali ke mode Prokopim",
      langkah: [
        { k: "mulai", label: lanjutkan ? "Membaca catatan peralihan" : "Mencatat rencana peralihan", status: "menunggu" },
        { k: "akun", label: "Mengubah akun", status: "menunggu" },
        { k: "agenda", label: "Mengalihkan agenda mendatang", status: "menunggu" },
        { k: "selesai", label: "Memverifikasi & menyelesaikan", status: "menunggu" },
      ],
      selesai: 0, total: 1, galat: "", tuntas: false, ringkas: { akun: 0, agenda: 0 }, run: proses && proses.run,
    };
    const ubah = (fn) => { st = fn(st); setProses(st); };
    const tandai = (k, status, detail) => ubah((x) => ({
      ...x, langkah: x.langkah.map((l) => (l.k === k ? { ...l, status, ...(detail !== undefined ? { detail } : {}) } : l)),
    }));
    const maju = (n = 1) => ubah((x) => ({ ...x, selesai: x.selesai + n }));
    setProses(st);
    let aktif = "mulai", target = keBaru ? MODE_BARU : MODE_LAMA;
    try {
      let nAkun, nAgenda = null, nama = [];
      tandai("mulai", "jalan");
      if (lanjutkan) {
        // Selalu berpijak pada catatan terbaru di peladen, bukan isi layar.
        const catatan = await bacaCatatan();
        if (!catatan || catatan.status !== "berjalan") {
          ubah((x) => ({ ...x, tanpaAksi: true }));
          throw new Error(catatan && catatan.status === "selesai"
            ? "Tidak ada peralihan yang tertunda: peralihan terakhir sudah selesai."
            : "Tidak ada peralihan yang tertunda. Tutup layar ini; bila perlu, mulai lagi dari tombol Aktifkan.");
        }
        runRef.current = catatan.run; target = modeDari(catatan);
        ubah((x) => ({ ...x, run: catatan.run, judul: "Melanjutkan peralihan ke mode " + LABEL_MODE[target] }));
        nama = (catatan.langkah || []).map((c) => c.nama || c.username); nAkun = nama.length;
        tandai("mulai", "selesai", "Rencana tercatat " + fmtPada(catatan.pada));
      } else {
        runRef.current = null;
        const d = await kirimTahap(target === MODE_BARU ? { mode: target, kasubbag, lainnya, tahap: "mulai" } : { mode: target, tahap: "mulai" });
        runRef.current = d.run; ubah((x) => ({ ...x, run: d.run }));
        nAkun = d.jumlahAkun || 0; nAgenda = d.jumlahAgenda || 0; nama = d.akun || [];
        tandai("mulai", "selesai", nAkun + " akun dan " + nAgenda + " agenda akan diproses");
      }
      ubah((x) => ({ ...x, total: 1 + nAkun + (nAgenda ?? 0) + 1, selesai: 1 }));

      aktif = "akun"; tandai("akun", "jalan");
      for (let i = 0; i < nAkun; i++) {
        tandai("akun", "jalan", (i + 1) + " dari " + nAkun + ": " + (nama[i] || ""));
        await kirimTahap({ mode: target, tahap: "akun", indeks: i });
        maju();
      }
      tandai("akun", "selesai", nAkun + " akun diperbarui");
      ubah((x) => ({ ...x, ringkas: { ...x.ringkas, akun: nAkun } }));

      aktif = "agenda"; tandai("agenda", "jalan");
      let dialihkan = 0, sisa = 1, putaran = 0;
      while (sisa > 0 && putaran < 500) {
        const d = await kirimTahap({ mode: target, tahap: "agenda", batas: 3 });
        if (nAgenda == null) { nAgenda = (d.dikerjakan || 0) + (d.sisa || 0); ubah((x) => ({ ...x, total: x.total + nAgenda })); }
        dialihkan += d.dikerjakan || 0; sisa = d.sisa || 0; putaran++;
        maju(d.dikerjakan || 0);
        tandai("agenda", "jalan", dialihkan + " dari " + Math.max(nAgenda, dialihkan) + " agenda");
        if (!d.dikerjakan) break;
      }
      tandai("agenda", "selesai", dialihkan ? dialihkan + " agenda dialihkan" : "Tidak ada agenda yang perlu dialihkan");
      ubah((x) => ({ ...x, ringkas: { ...x.ringkas, agenda: dialihkan } }));

      // Peladen memeriksa ulang bahwa semua akun & agenda sudah sesuai rencana.
      aktif = "selesai"; tandai("selesai", "jalan");
      await kirimTahap({ mode: target, tahap: "selesai" });
      maju();
      tandai("selesai", "selesai", "Mode " + LABEL_MODE[target] + " aktif");
      ubah((x) => ({ ...x, tuntas: true, selesai: x.total }));
    } catch (e) {
      tandai(aktif, "gagal");
      ubah((x) => ({ ...x, galat: e.message }));
    }
    akhiriSibuk();
  };

  // ── Pembatalan: mengembalikan akun, agenda, dan pengaturan ke keadaan
  // sebelum peralihan yang terhenti. Bertahap juga, dengan layar kemajuan.
  const batalkan = async () => {
    if (!mulaiSibuk()) return;
    const runIni = proses && proses.run;
    const info = (judul, pesan, dibatalkan = false) =>
      setProses({ judul, pesan, tuntas: true, dibatalkan, galat: "", langkah: [], selesai: 1, total: 1, ringkas: { akun: 0, agenda: 0 } });
    let catatan;
    try { catatan = await bacaCatatan(); }
    catch (e) {
      setProses((x) => ({ ...(x || { judul: "Membatalkan peralihan", langkah: [], selesai: 0, total: 1, ringkas: { akun: 0, agenda: 0 } }),
        tuntas: false, galat: "Gagal membaca catatan peralihan: " + e.message + ". Periksa koneksi, lalu coba lagi." }));
      akhiriSibuk(); return;
    }
    if (!catatan || catatan.status !== "berjalan") {
      if (catatan && runIni && catatan.run === runIni && catatan.status === "selesai")
        info("Peralihan sudah selesai", "Peralihan ini ternyata sudah tuntas di peladen, jadi tidak ada yang dibatalkan. Bila ingin kembali, gunakan tombol Kembali ke mode Prokopim.");
      else if (catatan && catatan.dibatalkan && runIni && catatan.dibatalkan.run === runIni)
        info("Peralihan dibatalkan", "Peralihan ini sudah dibatalkan sebelumnya; semua perubahan sudah dikembalikan.", true);
      else
        info("Tidak ada yang dibatalkan", "Belum ada perubahan yang tersimpan dari peralihan ini, jadi tidak ada yang perlu dikembalikan.", true);
      akhiriSibuk(); return;
    }
    if (!window.confirm("Kembalikan semua akun, agenda, dan pengaturan ke keadaan sebelum peralihan ini dimulai?")) { akhiriSibuk(); return; }
    runRef.current = catatan.run;
    const target = modeDari(catatan);
    const langkahAkun = catatan.langkah || [];
    let st = {
      judul: "Membatalkan peralihan", dibatalkan: true, run: catatan.run,
      langkah: [
        { k: "akun", label: "Mengembalikan akun", status: "menunggu" },
        { k: "agenda", label: "Mengembalikan agenda", status: "menunggu" },
        { k: "akhir", label: "Memverifikasi & memulihkan pengaturan", status: "menunggu" },
      ],
      selesai: 0, total: langkahAkun.length + 1, galat: "", tuntas: false, ringkas: { akun: 0, agenda: 0 },
    };
    const ubah = (fn) => { st = fn(st); setProses(st); };
    const tandai = (k, status, detail) => ubah((x) => ({
      ...x, langkah: x.langkah.map((l) => (l.k === k ? { ...l, status, ...(detail !== undefined ? { detail } : {}) } : l)),
    }));
    setProses(st);
    let aktif = "akun";
    try {
      tandai("akun", "jalan");
      for (let i = 0; i < langkahAkun.length; i++) {
        tandai("akun", "jalan", (i + 1) + " dari " + langkahAkun.length + ": " + (langkahAkun[i].nama || langkahAkun[i].username));
        await kirimTahap({ mode: target, tahap: "batal_akun", indeks: i });
        ubah((x) => ({ ...x, selesai: x.selesai + 1 }));
      }
      tandai("akun", "selesai", langkahAkun.length + " akun diperiksa dan dikembalikan");
      ubah((x) => ({ ...x, ringkas: { ...x.ringkas, akun: langkahAkun.length } }));

      aktif = "agenda"; tandai("agenda", "jalan");
      let n = 0, sisa = 1, putaran = 0, total = null;
      while (sisa > 0 && putaran < 500) {
        const d = await kirimTahap({ mode: target, tahap: "batal_agenda", batas: 3 });
        if (total == null) { total = (d.dikerjakan || 0) + (d.sisa || 0); ubah((x) => ({ ...x, total: x.total + total })); }
        n += d.dikerjakan || 0; sisa = d.sisa || 0; putaran++;
        ubah((x) => ({ ...x, selesai: x.selesai + (d.dikerjakan || 0) }));
        tandai("agenda", "jalan", n + " dari " + Math.max(total, n) + " agenda");
        if (!d.dikerjakan) break;
      }
      tandai("agenda", "selesai", n ? n + " agenda dikembalikan" : "Tidak ada agenda yang perlu dikembalikan");
      ubah((x) => ({ ...x, ringkas: { ...x.ringkas, agenda: n } }));

      aktif = "akhir"; tandai("akhir", "jalan");
      const d = await kirimTahap({ mode: target, tahap: "batal_selesai" });
      tandai("akhir", "selesai", "Mode " + LABEL_MODE[modeDari(d.nilai)] + " aktif kembali");
      ubah((x) => ({ ...x, tuntas: true, selesai: x.total }));
    } catch (e) {
      tandai(aktif, "gagal");
      ubah((x) => ({ ...x, galat: e.message }));
    }
    akhiriSibuk();
  };

  // ── Sesudah selesai: alihkan agenda yang tertinggal ──
  const periksaUlang = async () => {
    if (!mulaiSibuk()) return;
    let st = {
      judul: "Mengalihkan agenda yang tertinggal",
      langkah: [{ k: "agenda", label: "Mengalihkan agenda", status: "jalan" }],
      selesai: 0, total: Math.max(1, tertinggal.length), galat: "", tuntas: false, tanpaAksi: true,
      ringkas: { akun: 0, agenda: 0 },
    };
    const ubah = (fn) => { st = fn(st); setProses(st); };
    setProses(st);
    try {
      let n = 0, sisa = 1, putaran = 0;
      while (sisa > 0 && putaran < 500) {
        const d = await kirimTahap({ mode: MODE_BARU, tahap: "periksa_ulang", batas: 3 });
        n += d.dikerjakan || 0; sisa = d.sisa || 0; putaran++;
        ubah((x) => ({ ...x, selesai: Math.min(x.total, n), langkah: [{ k: "agenda", label: "Mengalihkan agenda", status: "jalan", detail: n + " agenda dialihkan" }] }));
        if (!d.dikerjakan) break;
      }
      ubah((x) => ({ ...x, tuntas: true, selesai: x.total, pesan: n + " agenda dialihkan ke Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan.",
        langkah: [{ k: "agenda", label: "Mengalihkan agenda", status: "selesai", detail: n + " agenda dialihkan" + (sisa ? "; " + sisa + " masih tertunda (coba lagi)" : "") }] }));
    } catch (e) {
      ubah((x) => ({ ...x, galat: e.message, langkah: [{ k: "agenda", label: "Mengalihkan agenda", status: "gagal" }] }));
    }
    akhiriSibuk();
  };

  const tutupProses = async () => {
    const berhasil = proses && proses.tuntas;
    setProses(null);
    if (berhasil) T && T("Struktur organisasi diperbarui");
    await segarkan();
  };

  // Cegah halaman tertutup di tengah peralihan.
  useEffect(() => {
    if (!kirim) return;
    const cegah = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", cegah);
    return () => window.removeEventListener("beforeunload", cegah);
  }, [kirim]);

  if (muat) return <div style={{ padding: 20, color: C.muted }}>Memuat…</div>;

  const kartu = { background: "white", border: "1px solid " + C.border, borderRadius: 12, padding: 18, marginBottom: 16 };
  const judul = { fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 10 };
  const pilihan = (aktif) => ({ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", borderRadius: 10, cursor: "pointer", marginBottom: 6, border: "1.5px solid " + (aktif ? C.primary : C.border), background: aktif ? "#EFF6FF" : "white" });

  return (
    <div style={{ maxWidth: 900 }}>
      {proses && <LayarPeralihan proses={proses} sibuk={kirim} onTutup={tutupProses} onLanjutkan={() => jalankan(true)} onBatalkan={batalkan} />}
      {galat && <div style={{ background: "#FEE2E2", color: C.danger, padding: 12, borderRadius: 8, marginBottom: 14, fontSize: 13 }}>{galat}</div>}
      {terhenti && (
        <div style={{ background: "#FEF3C7", border: "1.5px solid #F59E0B", color: C.warn, padding: 14, borderRadius: 10, marginBottom: 14, fontSize: 13, lineHeight: 1.55 }}>
          <b>Peralihan ke mode {LABEL_MODE[mode]} belum tuntas</b> (terputus di tengah proses). Sebagian akun atau agenda mungkin belum diubah.
          <div style={{ marginTop: 10 }}>
            <button type="button" disabled={kirim} onClick={() => jalankan(true)}
              style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: C.warn, color: "white", fontWeight: 800, cursor: kirim ? "default" : "pointer" }}>
              {kirim ? "Memproses…" : "Lanjutkan peralihan"}
            </button>
            <button type="button" disabled={kirim} onClick={batalkan}
              style={{ marginLeft: 8, padding: "9px 16px", borderRadius: 8, border: "1.5px solid " + C.danger, background: "white", color: C.danger, fontWeight: 800, cursor: kirim ? "default" : "pointer" }}>
              Batalkan &amp; kembalikan
            </button>
          </div>
        </div>
      )}

      <div style={kartu}>
        <div style={judul}>Struktur Organisasi</div>
        <div style={{ fontSize: 13, color: C.muted, marginBottom: 14, lineHeight: 1.55 }}>
          Menentukan susunan jabatan yang dipakai aplikasi untuk semua pengguna. Aplikasi hanya mencerminkan Peraturan Wali Kota yang berlaku;
          aktifkan mode Bagian Umum setelah peraturannya ditetapkan.
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <KartuSusunan mode={MODE_LAMA} aktif={mode === MODE_LAMA} />
          <KartuSusunan mode={MODE_BARU} aktif={mode === MODE_BARU} />
        </div>
        {nilai && nilai.pada && (
          <div style={{ fontSize: 12, color: C.muted, marginTop: 12 }}>
            Terakhir diubah {fmtPada(nilai.pada)} oleh {nilai.oleh}.
          </div>
        )}
        {nilai && nilai.dibatalkan && (
          <div style={{ fontSize: 12, color: C.warn, marginTop: 4 }}>
            Peralihan ke mode {LABEL_MODE[nilai.dibatalkan.mode] || nilai.dibatalkan.mode} dibatalkan {fmtPada(nilai.dibatalkan.pada)} oleh {nilai.dibatalkan.oleh}; semua perubahan sudah dikembalikan.
          </div>
        )}
      </div>

      {keBaru ? (
        <>
          <div style={kartu}>
            <div style={judul}>Yang berubah bila mode Bagian Umum diaktifkan</div>
            {DAMPAK_BARU.map((d) => (
              <div key={d} style={{ display: "flex", gap: 8, fontSize: 13, color: C.text, lineHeight: 1.6, marginBottom: 4 }}>
                <span style={{ color: C.primary, fontWeight: 900 }}>•</span><span>{d}</span>
              </div>
            ))}
          </div>

          <div style={kartu}>
            <div style={judul}>1. Akun yang menjadi Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan</div>
            <div style={{ fontSize: 13, color: C.muted, marginBottom: 10 }}>Pilih akun pejabat yang ditetapkan sebagai {LABEL_KASUBBAG_GABUNGAN}. Username, kata sandi, dan nomor WA-nya tetap.</div>
            {calonKasubbag(users).map((u) => (
              <label key={u.username} style={pilihan(kasubbag === u.username)}>
                <input type="radio" name="kasubbag" checked={kasubbag === u.username} onChange={() => { setKasubbag(u.username); setYakin(false); }} style={{ marginTop: 3 }} />
                <span><b style={{ fontSize: 14 }}>{u.nama || u.username}</b><span style={{ display: "block", fontSize: 12, color: C.muted }}>{u.username} · {LABEL_PERAN[u.role]}</span></span>
              </label>
            ))}
          </div>

          <div style={kartu}>
            <div style={judul}>2. Akun Kasubbag lainnya</div>
            {Object.entries(PERLAKUAN_LAIN).map(([k, l]) => (
              <label key={k} style={pilihan(lainnya === k)}>
                <input type="radio" name="lainnya" checked={lainnya === k} onChange={() => { setLainnya(k); setYakin(false); }} style={{ marginTop: 3 }} />
                <span style={{ fontSize: 14 }}>{l}{k === "nonaktif" && <span style={{ display: "block", fontSize: 12, color: C.muted }}>Disarankan bila pejabatnya tidak lagi bertugas di bagian ini. Riwayatnya tetap tersimpan.</span>}</span>
              </label>
            ))}
          </div>
        </>
      ) : (
        <div style={kartu}>
          <div style={judul}>Mode Bagian Umum sedang aktif</div>
          <div style={{ fontSize: 13, color: C.text, lineHeight: 1.6 }}>
            <div>Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan: <b>{(users.find((u) => u.username === nilai.kasubbag) || {}).nama || nilai.kasubbag}</b></div>
            <div style={{ color: C.muted, marginTop: 4 }}>Kembali ke mode Prokopim akan memulihkan akun-akun di bawah ini ke keadaan sebelum peralihan.</div>
          </div>
          {nilai && nilai.status === "selesai" && (tertinggal.length ? (
            <div style={{ marginTop: 12, padding: "10px 12px", background: "#FEF3C7", color: C.warn, borderRadius: 8, fontSize: 13, lineHeight: 1.55 }}>
              ⚠️ <b>{tertinggal.length} agenda mendatang</b> masih atas nama akun Kasubbag yang dilepas — kemungkinan tersimpan ulang dari aplikasi
              yang masih terbuka saat peralihan.
              <div style={{ marginTop: 8 }}>
                <button type="button" disabled={kirim} onClick={periksaUlang}
                  style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: C.warn, color: "white", fontWeight: 800, cursor: kirim ? "default" : "pointer" }}>
                  Alihkan sekarang
                </button>
              </div>
            </div>
          ) : (
            <div style={{ marginTop: 10, fontSize: 12.5, color: C.ok }}>✓ Tidak ada agenda mendatang yang masih atas nama akun Kasubbag yang dilepas.</div>
          ))}
        </div>
      )}

      <div style={kartu}>
        <div style={judul}>{keBaru ? "3. Pratinjau perubahan akun" : "Pratinjau pemulihan akun"}</div>
        {rencana.galat
          ? <div style={{ color: C.danger, fontSize: 13 }}>{rencana.galat}</div>
          : <TabelPerubahan perubahan={rencana.perubahan} />}
        {(rencana.peringatan || []).map((p) => (
          <div key={p} style={{ background: "#FEF3C7", color: C.warn, padding: "9px 12px", borderRadius: 8, marginTop: 10, fontSize: 13 }}>⚠️ {p}</div>
        ))}
        <div style={{ fontSize: 12, color: C.muted, marginTop: 10 }}>Akun yang perannya berubah akan diminta masuk ulang.</div>

        {keBaru && !rencana.galat && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: C.text, marginBottom: 6 }}>Agenda mendatang yang dialihkan ({tugas.length})</div>
            {tugas.length === 0
              ? <div style={{ fontSize: 13, color: C.muted }}>Tidak ada naskah atau penugasan yang masih atas nama akun Kasubbag yang dilepas.</div>
              : tugas.map((t) => (
                <div key={t.id} style={{ padding: "8px 10px", border: "1px solid " + C.border, borderRadius: 8, marginBottom: 6, fontSize: 13 }}>
                  <b>{t.namaAcara || "(tanpa nama)"}</b> <span style={{ color: C.muted }}>· {t.tanggal}</span>
                  {t.ket.map((k) => <div key={k} style={{ color: C.muted, fontSize: 12.5 }}>↪ {k}</div>)}
                </div>
              ))}
            {tugas.some((t) => t.ubah.personil) && (
              <div style={{ fontSize: 12, color: C.warn, marginTop: 4 }}>Periksa kembali kecukupan petugas agenda tersebut; agenda yang tidak lagi punya petugas muncul sebagai "tanpa petugas" di antrean Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan.</div>
            )}
          </div>
        )}

        {!rencana.galat && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid " + C.border }}>
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: C.text, cursor: "pointer", marginBottom: 12 }}>
              <input type="checkbox" checked={yakin} onChange={(e) => setYakin(e.target.checked)} style={{ marginTop: 2 }} />
              <span>{keBaru
                ? "Saya sudah memastikan susunan ini sesuai Peraturan Wali Kota dan penetapan pejabat yang berlaku."
                : "Saya memahami aplikasi akan kembali memakai dua Kasubbag (Protokol dan Komdokpim)."}</span>
            </label>
            <button type="button" disabled={!yakin || kirim || terhenti} onClick={() => jalankan(false)}
              style={{ padding: "11px 18px", borderRadius: 9, border: "none", fontWeight: 800, fontSize: 14, cursor: yakin && !kirim ? "pointer" : "default",
                background: yakin && !kirim ? (keBaru ? C.primary : C.warn) : "#CBD5E1", color: "white" }}>
              {kirim ? "Memproses…" : keBaru ? "Aktifkan Mode Bagian Umum" : "Kembali ke Mode Prokopim"}
            </button>
          </div>
        )}
      </div>

      <KartuPenandatangan user={user} T={T} mode={mode} />
    </div>
  );
}
