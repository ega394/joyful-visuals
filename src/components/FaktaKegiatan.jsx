import React from "react";
import { FAKTA } from "../lib/standarProtokol.js";

const NAVY = "#0A1628";

/** Tiga pertanyaan fakta evaluasi petugas protokol (dasar IKU 2). Tanpa jawaban bawaan. */
export default function FaktaKegiatan({ jawab, onJawab }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {FAKTA.map((f, i) => (
        <fieldset key={f.key} style={{ margin: 0, minWidth: 0, background: "#fafbff", borderRadius: 12, padding: "12px 14px 14px", border: "1px solid #e8edf4" }}>
          <legend style={{ float: "left", width: "100%", padding: 0, fontSize: 13.5, color: NAVY, fontWeight: 700, lineHeight: 1.45 }}>{i + 1}. {f.tanya}</legend>
          <div style={{ clear: "both", fontSize: 12, color: "#64748B", lineHeight: 1.5, padding: "3px 0 9px" }}>{f.ket}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {f.pilihan.map(([nilai, label]) => {
              const pilih = jawab[f.key] === nilai;
              return (
                <label key={nilai} style={{ display: "flex", alignItems: "center", gap: 7, minHeight: 40, boxSizing: "border-box", padding: "8px 12px", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700,
                  border: "1.5px solid " + (pilih ? NAVY : "#CBD5E1"), background: pilih ? NAVY : "white", color: pilih ? "white" : "#334155" }}>
                  <input type="radio" name={"fakta-" + f.key} checked={pilih} onChange={() => onJawab(f.key, nilai)} style={{ margin: 0, accentColor: "#C9A84C" }} />
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
