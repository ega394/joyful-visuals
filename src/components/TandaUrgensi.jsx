import React, { useEffect, useState } from "react";
import { urgensi } from "../lib/urgensi.js";

/** Lencana tingkat urgensi dan batas keputusan (JT-02) pada kartu antrian. */
const RUPA = {
  biasa:    { label: "Biasa",    warna: "#475569", latar: "#F1F5F9", garis: "#CBD5E1" },
  mendesak: { label: "Mendesak", warna: "#92400E", latar: "#FFFBEB", garis: "#FCD34D" },
  segera:   { label: "Segera",   warna: "#B91C1C", latar: "#FEF2F2", garis: "#FCA5A5" },
};
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const wita = (t) => new Date(t + 8 * 3600000);

/** "14.30 WITA" bila hari ini, selain itu "Sen 4 Jan, 09.30 WITA". */
export function teksTenggat(t, sekarang = Date.now()) {
  const d = wita(t), jam = d.toISOString().slice(11, 16).replace(":", ".") + " WITA";
  return d.toISOString().slice(0, 10) === wita(sekarang).toISOString().slice(0, 10) ? jam : `${HARI[d.getUTCDay()]} ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}, ${jam}`;
}

export default function TandaUrgensi({ ev, jenis = "jadwal" }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(i); }, []);
  const u = urgensi(ev, jenis, now);
  if (!u) return null;
  const r = u.lewat ? RUPA.segera : RUPA[u.tingkat];
  return (
    <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 6, background: r.latar, border: "1.5px solid " + r.garis, color: r.warna, borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, lineHeight: 1.45, marginTop: 5 }}>
      <span>{u.tingkat === "biasa" ? "" : "⚡ "}{RUPA[u.tingkat].label}</span>
      <span style={{ fontWeight: 600 }}>{u.lewat ? "· lewat batas, seharusnya " : "· putuskan sebelum "}{teksTenggat(u.tenggat, now)}</span>
    </div>
  );
}
