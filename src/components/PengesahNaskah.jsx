/**
 * PengesahNaskah.jsx — Kabag menunjuk siapa saja yang boleh memeriksa dan
 * mengesahkan naskah sambutan selain dirinya (users.can_sahkan_naskah), mis.
 * Kasubbag Komdokpim saat Kabag berhalangan. Polanya sama dengan
 * RoomManagement (peninjau permohonan ruangan).
 *
 * Kabag dan PLH Kabag selalu berwenang dan tidak perlu ditunjuk. Pengganti
 * hanya dari para Kasubbag (alur dua tingkat, Desember 2026). Wewenang lama yang
 * pernah diberikan ke peran lain tidak berlaku lagi; akunnya tetap tampil agar
 * dapat dicabut. Pengesah tidak pernah memutus naskah yang ia susun sendiri
 * (lib/naskah.js → bolehPutuskan).
 */
import React, { useCallback, useEffect, useState } from "react";
import { sesiFetch } from "../roomAuth";
import { labelPeran } from "../lib/plh.js";

const SUPA_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const PERAN_LAYAK = ["kasubbag_komdokpim", "kasubbag_protokol"];
const LABEL_PERAN = {
  kasubbag_komdokpim: "Kasubbag Komdokpim",
  kasubbag_protokol: "Kasubbag Protokol",
  timkom: "Tim Komunikasi & Dokumentasi",
  staf: "Staf Protokol",
  admin_rk: "Admin Rencana Kegiatan",
  admin_undangan: "Admin Undangan",
};
const urutan = (r) => { const i = PERAN_LAYAK.indexOf(r); return i < 0 ? 99 : i; };

async function ambilCalon() {
  const r = await fetch(
    `${SUPA_URL}/rest/v1/users?or=(role.in.(${PERAN_LAYAK.join(",")}),can_sahkan_naskah.is.true)&disabled=neq.true&select=username,nama,role,can_sahkan_naskah&order=nama`,
    { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` } }
  );
  const t = await r.text();
  if (!r.ok) {
    if (/can_sahkan_naskah/.test(t)) throw new Error("Kolom wewenang belum ada. Jalankan SQL 2026-11-27_pengesah_naskah.sql di Supabase terlebih dahulu.");
    throw new Error(t.slice(0, 160));
  }
  return JSON.parse(t);
}

async function aturWewenang(username, value) {
  const r = await sesiFetch("/api/room-booking?op=set_pengesah_naskah", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target: username, value }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Gagal mengubah wewenang.");
  return d;
}

export default function PengesahNaskah({ showT }) {
  const [daftar, setDaftar] = useState([]);
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState(null);

  const ambil = useCallback(async () => {
    setMuat(true); setGalat("");
    try {
      const d = await ambilCalon();
      setDaftar((Array.isArray(d) ? d : []).sort((a, b) => urutan(a.role) - urutan(b.role) || String(a.nama).localeCompare(String(b.nama))));
    } catch (e) { setGalat(e.message); }
    setMuat(false);
  }, []);
  useEffect(() => { ambil(); }, [ambil]);

  const ubah = async (u) => {
    const baru = !u.can_sahkan_naskah;
    if (!window.confirm(baru
      ? `Beri ${u.nama} wewenang memeriksa dan mengesahkan naskah sambutan?`
      : `Cabut wewenang mengesahkan naskah dari ${u.nama}?`)) return;
    setProses(u.username); setGalat("");
    try {
      await aturWewenang(u.username, baru);
      setDaftar((l) => l.map((x) => (x.username === u.username ? { ...x, can_sahkan_naskah: baru } : x)));
      showT?.(baru ? `✍️ ${u.nama} kini dapat mengesahkan naskah` : `Wewenang ${u.nama} dicabut`, baru ? "ok" : "warn");
    } catch (e) { setGalat(e.message); }
    setProses(null);
  };

  const aktif = daftar.filter((u) => u.can_sahkan_naskah && PERAN_LAYAK.includes(u.role));
  return (
    <div>
      <div style={{ background: "#FAF5FF", border: "1.5px solid #E9D5FF", borderRadius: 12, padding: "12px 14px", marginBottom: 14, fontSize: 13, color: "#4C1D95", lineHeight: 1.6 }}>
        <div style={{ fontWeight: 800, marginBottom: 4 }}>✍️ Pengesah Naskah Sambutan</div>
        Kabag dan PLH Kabag selalu dapat memeriksa dan mengesahkan naskah. Bila Bapak berhalangan, tunjuk salah satu Kasubbag sebagai pengganti.
        Yang ditunjuk mendapat antrean "Naskah menunggu pemeriksaan" dan notifikasi saat naskah diteruskan, tetapi tidak dapat mengesahkan naskah yang ia susun sendiri.
        <div style={{ marginTop: 6, color: "#6D28D9" }}>Perubahan berlaku setelah aplikasi yang bersangkutan dibuka ulang.</div>
      </div>

      {aktif.length > 0 && (
        <div style={{ fontSize: 13, color: "#047857", fontWeight: 700, marginBottom: 10 }}>
          Berwenang saat ini: {aktif.map((u) => u.nama).join(", ")}
        </div>
      )}
      {galat && <div role="alert" style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", borderRadius: 9, padding: "9px 12px", fontSize: 13, marginBottom: 10 }}>{galat}</div>}
      {muat ? (
        <div style={{ textAlign: "center", padding: 20, color: "#94A3B8", fontSize: 13 }}>Memuat…</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {daftar.map((u) => { const layak = PERAN_LAYAK.includes(u.role); return (
            <div key={u.username} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 11, border: "1.5px solid " + (u.can_sahkan_naskah ? "#C4B5FD" : "#E2E8F0"), background: u.can_sahkan_naskah ? "#F5F3FF" : "white" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#0F172A" }}>{u.nama || u.username}</div>
                <div style={{ fontSize: 12, color: "#64748B" }}>{(layak ? labelPeran(u.role) : LABEL_PERAN[u.role]) || u.role}</div>
                {!layak && <div style={{ fontSize: 11.5, color: "#B45309", fontWeight: 600, marginTop: 2 }}>Wewenang lama — tidak berlaku lagi karena pengganti kini hanya dari Kasubbag. Silakan cabut.</div>}
              </div>
              <button type="button" onClick={() => ubah(u)} disabled={proses === u.username} aria-pressed={!!u.can_sahkan_naskah}
                style={{ minWidth: 92, minHeight: 38, borderRadius: 9, cursor: "pointer", fontSize: 12.5, fontWeight: 800, fontFamily: "inherit",
                  border: u.can_sahkan_naskah ? "1.5px solid #FCA5A5" : "none",
                  background: u.can_sahkan_naskah ? "white" : "linear-gradient(135deg,#7C3AED,#6D28D9)",
                  color: u.can_sahkan_naskah ? "#DC2626" : "white" }}>
                {proses === u.username ? "…" : u.can_sahkan_naskah ? "Cabut" : "Tunjuk"}
              </button>
            </div>
          ); })}
          {!daftar.length && !galat && <div style={{ textAlign: "center", padding: 20, color: "#94A3B8", fontSize: 13 }}>Tidak ada pengguna yang dapat ditunjuk.</div>}
        </div>
      )}
    </div>
  );
}
