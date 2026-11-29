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
  modeDari, calonKasubbag, rencanaPeralihan, rencanaPemulihan,
} from "../lib/struktur.js";

const SUPA_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const H = () => ({ apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY });

const C = { text: "#0F172A", muted: "#64748B", border: "#E2E8F0", soft: "#F8FAFC", primary: "#1E40AF", danger: "#B91C1C", warn: "#B45309", ok: "#047857" };
const LABEL_PERAN = {
  kasubbag_protokol: "Kasubbag Protokol", kasubbag_komdokpim: "Kasubbag Komdokpim",
  timkom: "Tim Komdokpim", staf: "Staf Protokol",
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
  "Data dan riwayat lama tidak diubah. Mode dapat dikembalikan kapan saja.",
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
              <td style={{ ...td, color: C.muted }}>{c.ket}</td>
            </tr>
          ))}
        </tbody>
      </table>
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

  const segarkan = useCallback(async () => {
    setMuat(true); setGalat("");
    try {
      const [p, u] = await Promise.all([
        fetch(SUPA_URL + "/rest/v1/pengaturan_aplikasi?kunci=eq." + KUNCI_PENGATURAN + "&select=nilai", { headers: H() }).then((r) => (r.ok ? r.json() : [])),
        fetch(SUPA_URL + "/rest/v1/users?select=username,nama,role,disabled,plh_untuk,plh_mulai,plh_selesai&order=username", { headers: H() }).then((r) => r.json()),
      ]);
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

  const jalankan = async () => {
    setKirim(true);
    try {
      const r = await adminFetch(user, "/api/room-booking?op=set_struktur", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(keBaru ? { mode: MODE_BARU, kasubbag, lainnya } : { mode: MODE_LAMA }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
      T && T("Struktur organisasi: mode " + LABEL_MODE[keBaru ? MODE_BARU : MODE_LAMA] + " aktif");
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
        <div style={{ fontSize: 12, color: C.muted, marginTop: 10 }}>Akun yang berubah akan diminta masuk ulang.</div>

        {!rencana.galat && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid " + C.border }}>
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: C.text, cursor: "pointer", marginBottom: 12 }}>
              <input type="checkbox" checked={yakin} onChange={(e) => setYakin(e.target.checked)} style={{ marginTop: 2 }} />
              <span>{keBaru
                ? "Saya sudah memastikan susunan ini sesuai Peraturan Wali Kota dan penetapan pejabat yang berlaku."
                : "Saya memahami aplikasi akan kembali memakai dua Kasubbag (Protokol dan Komdokpim)."}</span>
            </label>
            <button type="button" disabled={!yakin || kirim} onClick={jalankan}
              style={{ padding: "11px 18px", borderRadius: 9, border: "none", fontWeight: 800, fontSize: 14, cursor: yakin && !kirim ? "pointer" : "default",
                background: yakin && !kirim ? (keBaru ? C.primary : C.warn) : "#CBD5E1", color: "white" }}>
              {kirim ? "Memproses…" : keBaru ? "Aktifkan Mode Bagian Umum" : "Kembali ke Mode Prokopim"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
