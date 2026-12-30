import React from "react";
import { arahanAgenda } from "../lib/arahanPimpinan.js";

/** Catatan Wali Kota/Wakil Wali Kota untuk tim, ditulis utuh. */
export default function ArahanPimpinan({ ev, gaya }) {
  const a = arahanAgenda(ev);
  if (!a) return null;
  return <div style={{ background: "#EEF2FF", border: "1px solid #C7D2FE", borderRadius: 8, padding: "6px 10px", fontSize: 13, lineHeight: 1.45, color: "#3730A3", fontWeight: 600, overflowWrap: "anywhere", whiteSpace: "normal", ...gaya }}>
    💬 Arahan {a.dari}: {a.isi}
  </div>;
}
