/**
 * StrukturOrganisasi — tab konsol Superadmin untuk beralih antara struktur
 * Prokopim (dua Kasubbag) dan Bagian Umum (satu Kasubbag gabungan).
 *
 * Pratinjau dihitung di sini dengan aturan yang sama dengan peladen
 * (src/lib/struktur.js); peladen menghitung ulang dari data terkini saat
 * tombol ditekan, jadi pratinjau tidak dapat dipakai untuk memaksa hasil lain.
 */
import React, { useState, useEffect, useCallback } from "react";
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
  "Persetujuan jadwal tetap dua tahap: Kasubbag gabungan memverifikasi, Kabag menyetujui.",
  "Notifikasi untuk kedua Kasubbag lama diterima satu orang, tanpa ganda.",
  "Sebutan jabatan berganti (Kepala Bagian Umum, " + LABEL_KASUBBAG_GABUNGAN + "). Nama aplikasi tetap Prokopim Hibot.",
  "Lembar \"Diwakilkan\": Sekretaris Daerah, Asisten I, Asisten II, dan pejabat lain.",
  "Kop cetakan, pesan WA, PDF naskah sambutan, halaman publik, dan keterangan Google Calendar ikut memakai \"Bagian Umum\".",
  "Naskah dan penugasan mendatang yang masih atas nama akun Kasubbag yang dilepas dialihkan ke Kasubbag gabungan (daftarnya di pratinjau).",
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
              <td style={{ ...td, fontWeight: 700, color: c.ke.disabled ? C.danger : C.ok }}>{c.gabungan ? "Kasubbag gabungan" : keadaan(c.ke)}</td>
              <td style={{ ...td, color: C.muted }}>{c.ket}{c.jabatan && !String(c.ket).startsWith("Jabatan") && <div style={{ fontSize: 12 }}>Jabatan profil: {c.jabatan.ke || "(kosong)"}</div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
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

  const segarkan = useCallback(async () => {
    setMuat(true); setGalat("");
    try {
      const [p, u, j] = await Promise.all([
        fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + KUNCI_PENGATURAN + "&select=nilai", { headers: H() }).then((r) => (r.ok ? r.json() : [])),
        fetch(SUPA_URL + "/rest/v1/users?select=username,nama,role,disabled,jabatan,plh_untuk,plh_mulai,plh_selesai&order=username", { headers: H() }).then((r) => r.json()),
        fetch(SUPA_URL + "/rest/v1/jadwal?select=id,data&order=id", { headers: H() }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      ]);
      setEvs((Array.isArray(j) ? j : []).map((r) => ({ ...(r.data || {}), id: r.id ?? (r.data || {}).id })));
      setNilai((p && p[0] && p[0].nilai) || null);
      setUsers(Array.isArray(u) ? u : []);
      const calon = calonKasubbag(Array.isArray(u) ? u : []);
      setKasubbag((k) => (calon.some((c) => c.username === k) ? k : calon[0]?.username || ""));
    } catch (e) {
      setGalat("Gagal memuat data: " + e.message);
    }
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

  const jalankan = async (lanjutkan = false) => {
    setKirim(true);
    try {
      const r = await adminFetch(user, "/api/room-booking?op=set_struktur", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lanjutkan ? { mode, lanjutkan: true } : keBaru ? { mode: MODE_BARU, kasubbag, lainnya } : { mode: MODE_LAMA }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
      T && T(lanjutkan ? "Peralihan dituntaskan" : "Struktur organisasi: mode " + LABEL_MODE[keBaru ? MODE_BARU : MODE_LAMA] + " aktif");
      await segarkan();
    } catch (e) {
      T && T("Gagal: " + e.message, "error");
    }
    setKirim(false);
  };

  if (muat) return <div style={{ padding: 20, color: C.muted }}>Memuat…</div>;

  const kartu = { background: "white", border: "1px solid " + C.border, borderRadius: 12, padding: 18, marginBottom: 16 };
  const judul = { fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 10 };
  const pilihan = (aktif) => ({ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", borderRadius: 10, cursor: "pointer", marginBottom: 6, border: "1.5px solid " + (aktif ? C.primary : C.border), background: aktif ? "#EFF6FF" : "white" });

  return (
    <div style={{ maxWidth: 900 }}>
      {galat && <div style={{ background: "#FEE2E2", color: C.danger, padding: 12, borderRadius: 8, marginBottom: 14, fontSize: 13 }}>{galat}</div>}
      {terhenti && (
        <div style={{ background: "#FEF3C7", border: "1.5px solid #F59E0B", color: C.warn, padding: 14, borderRadius: 10, marginBottom: 14, fontSize: 13, lineHeight: 1.55 }}>
          <b>Peralihan ke mode {LABEL_MODE[mode]} belum tuntas</b> (terputus di tengah proses). Sebagian akun atau agenda mungkin belum diubah.
          <div style={{ marginTop: 10 }}>
            <button type="button" disabled={kirim} onClick={() => jalankan(true)}
              style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: C.warn, color: "white", fontWeight: 800, cursor: kirim ? "default" : "pointer" }}>
              {kirim ? "Memproses…" : "Lanjutkan peralihan"}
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
            <div style={judul}>1. Akun yang menjadi Kasubbag gabungan</div>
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
            <div>Kasubbag gabungan: <b>{(users.find((u) => u.username === nilai.kasubbag) || {}).nama || nilai.kasubbag}</b></div>
            <div style={{ color: C.muted, marginTop: 4 }}>Kembali ke mode Prokopim akan memulihkan akun-akun di bawah ini ke keadaan sebelum peralihan.</div>
          </div>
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
              <div style={{ fontSize: 12, color: C.warn, marginTop: 4 }}>Periksa kembali kecukupan petugas agenda tersebut; agenda yang tidak lagi punya petugas muncul sebagai "tanpa petugas" di antrean Kasubbag gabungan.</div>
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
