/**
 * src/components/PitaStatus.jsx — satu pita tipis di kepala layar untuk keadaan
 * yang perlu diketahui: tanpa sinyal, basis data terganggu, atau versi baru.
 * Menempel pada kepala layar supaya tidak menutupi kartu agenda.
 */
import { useVersiBaru, adaIsianBelumDikirim } from "../lib/versiAplikasi.js";
import { bacaSinkron } from "../lib/simpananJadwal.js";
import { muatUlangHalaman } from "../lib/kembali.js";
import { waktuDraf } from "../lib/drafIsian.js";

/** "data pukul 14.20", atau "data 26 Des 14.20" bila bukan hari ini. */
export function umurData(at, kini = Date.now()) {
  return at ? "data " + waktuDraf(at, kini).replace("hari ini", "pukul") : "";
}

const dasar = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", boxSizing: "border-box", border: "none", padding: "6px 14px", minHeight: 32, fontSize: 13, fontWeight: 700, lineHeight: 1.35, textAlign: "center", fontFamily: "inherit" };

function muatUlang(tanya) {
  const isian = adaIsianBelumDikirim();
  const jalan = () => muatUlangHalaman();
  if (!isian || !tanya) { jalan(); return; }
  tanya("Perbarui aplikasi sekarang?", isian === "draf"
    ? "Isian formulir Anda sudah tersimpan di perangkat ini dan akan muncul lagi saat formulirnya dibuka. Berkas yang dilampirkan perlu dipilih ulang."
    : "Ada isian di layar ini yang belum dikirim dan akan hilang. Kirim atau salin dulu bila masih diperlukan.", jalan, "Perbarui", "#1D4ED8");
}

export default function PitaStatus({ luring = false, galat = "", tanya, melayang = false }) {
  const versiBaru = useVersiBaru();
  const data = umurData(bacaSinkron());
  const pita = [];
  if (luring) {
    pita.push(<div key="luring" role="status" style={{ ...dasar, background: "#B45309", color: "white" }}>Tanpa sinyal{data ? ", " + data : ""}</div>);
  } else if (galat) {
    pita.push(<button key="galat" type="button" onClick={() => muatUlangHalaman()} style={{ ...dasar, background: "#B91C1C", color: "white", cursor: "pointer" }}>
      {galat === "tersimpan"
        ? "Basis data sedang terganggu. Yang tampil " + (data || "data terakhir") + ", perubahan belum tentu tersimpan. Ketuk untuk muat ulang."
        : "Gagal memuat data. Yang tampil mungkin data contoh. Ketuk untuk muat ulang."}
    </button>);
  }
  if (versiBaru && !luring) {
    pita.push(<button key="versi" type="button" onClick={() => muatUlang(tanya)} style={{ ...dasar, minHeight: 40, background: "#1D4ED8", color: "white", cursor: "pointer" }}>
      Versi baru tersedia, <span style={{ textDecoration: "underline", marginLeft: -4 }}>ketuk untuk memperbarui</span>
    </button>);
  }
  if (!pita.length) return null;
  return melayang
    ? <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 9998, paddingTop: "env(safe-area-inset-top,0px)", background: "#1D4ED8" }}>{pita}</div>
    : <>{pita}</>;
}
