/**
 * LembarSurvei.jsx — pindaian kuesioner cetak yang ditandatangani Pimpinan,
 * bukti dukung IKU 1. Tersimpan privat; tautan bacanya dari peladen dan hanya
 * berlaku satu jam (api/_surveiPimpinan.mjs, op=survei_pimpinan_lembar).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { LEMBAR_JENIS, LEMBAR_MAKS, LABEL_RESPONDEN, periksaLembar } from "../lib/surveiPimpinan.js";
import { kirimKeTautan } from "../lib/dataPeladen.js";

const NAVY = "#0A1628", ABU = "#64748B", MERAH = "#B91C1C";
const ALAMAT = "/api/room-booking?op=survei_pimpinan_lembar";
const ukuranBaca = (n) => n == null ? "" : n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1).replace(".", ",")} MB`;
const gaya = { minHeight: 38, padding: "7px 14px", borderRadius: 9, border: "1px solid #CBD5E1", background: "white", color: NAVY, fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" };

export default function LembarSurvei({ ambil, periode, responden, cetak }) {
  const [data, setData] = useState(null);      // { berkas, bolehUbah, pada }
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState("");
  const [yakin, setYakin] = useState("");      // nama berkas yang menunggu konfirmasi hapus
  const pilih = useRef(null);
  const kueri = `&periode=${periode}&responden=${responden}`;

  const minta = useCallback(async (url, opsi) => {
    const r = await ambil(url, opsi);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Gagal menghubungi peladen.");
    return d;
  }, [ambil]);
  const muat = useCallback(async () => {
    const d = await minta(ALAMAT + kueri);
    setData({ ...d, pada: Date.now() });
  }, [minta, kueri]);
  useEffect(() => {
    let batal = false;
    minta(ALAMAT + kueri).then((d) => { if (!batal) setData({ ...d, pada: Date.now() }); }).catch((e) => { if (!batal) setGalat(e.message); });
    return () => { batal = true; };
  }, [minta, kueri]);

  const unggah = async (daftar) => {
    const berkas = [...daftar];
    if (!berkas.length) return;
    setGalat("");
    const salah = berkas.map((b) => { const p = periksaLembar(b); return p && `${b.name}: ${p}`; }).find(Boolean);
    if (salah) return setGalat(salah);
    if ((data?.berkas.length || 0) + berkas.length > LEMBAR_MAKS) return setGalat(`Paling banyak ${LEMBAR_MAKS} berkas per Pimpinan.`);
    try {
      for (let i = 0; i < berkas.length; i++) {
        setSibuk(berkas.length > 1 ? `Mengunggah ${i + 1} dari ${berkas.length}…` : "Mengunggah…");
        const b = berkas[i];
        const d = await minta(ALAMAT, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ periode, responden, nama: b.name, jenis: b.type, ukuran: b.size }),
        });
        await kirimKeTautan(d.upload_url, b, d.nama);
      }
    } catch (e) { setGalat(e.message); }
    // Muat ulang juga sesudah gagal: sebagian berkas mungkin sudah masuk.
    try { await muat(); } catch (e) { setGalat(e.message); }
    setSibuk("");
  };
  const hapus = async (nama) => {
    setSibuk("Menghapus…"); setGalat("");
    try { await minta(`${ALAMAT}${kueri}&nama=${encodeURIComponent(nama)}`, { method: "DELETE" }); await muat(); }
    catch (e) { setGalat(e.message); }
    setYakin(""); setSibuk("");
  };
  // Tautan yang hampir kedaluwarsa disegarkan dulu; ketukan berikutnya membukanya.
  const buka = (e) => {
    if (Date.now() - data.pada < data.berlaku_ms - 60000) return;
    e.preventDefault();
    setSibuk("Memperbarui tautan, ketuk lagi…");
    muat().catch((x) => setGalat(x.message)).finally(() => setSibuk(""));
  };

  if (!data && !galat) return null;
  const berkas = data?.berkas || [], bolehUnggah = !!data?.bolehUbah && cetak && berkas.length < LEMBAR_MAKS;
  if (!galat && !berkas.length && !cetak) return null;
  return (
    <div style={{ margin: "6px 0 8px", paddingLeft: 10 }}>
      <div style={{ fontWeight: 700, color: berkas.length ? NAVY : ABU }}>
        Lembar asli: {berkas.length ? `${berkas.length} berkas` : data ? "belum diunggah" : "gagal dimuat"}
      </div>
      {berkas.map((b) => (
        <div key={b.nama} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 38, marginTop: 6 }}>
          <a href={b.url || undefined} target="_blank" rel="noopener noreferrer" onClick={buka}
            style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#1D4ED8", fontWeight: 700, fontSize: 13, padding: "9px 0" }}>
            📎 {b.judul}</a>
          <span style={{ color: ABU, flexShrink: 0 }}>{ukuranBaca(b.ukuran)}</span>
          {data.bolehUbah && (
            <button type="button" disabled={!!sibuk} onClick={() => (yakin === b.nama ? hapus(b.nama) : setYakin(b.nama))}
              aria-label={yakin === b.nama ? `Yakin hapus ${b.judul}` : `Hapus ${b.judul}`}
              style={{ ...gaya, padding: "7px 10px", color: yakin === b.nama ? "white" : MERAH, background: yakin === b.nama ? MERAH : "white", flexShrink: 0 }}>
              {yakin === b.nama ? "Yakin hapus?" : "Hapus"}
            </button>
          )}
        </div>
      ))}
      {bolehUnggah && (
        <>
          <input ref={pilih} type="file" multiple accept={LEMBAR_JENIS.join(",")} hidden
            aria-label={`Lembar asli ${LABEL_RESPONDEN[responden]}`}
            onChange={(e) => { const f = [...e.target.files]; e.target.value = ""; unggah(f); }} />
          <button type="button" disabled={!!sibuk} onClick={() => pilih.current?.click()} style={{ ...gaya, marginTop: 4 }}>
            {sibuk || (berkas.length ? "Tambah berkas" : "Unggah lembar asli")}
          </button>
          {!berkas.length && <div style={{ color: ABU, marginTop: 4 }}>PDF atau foto, boleh beberapa sekaligus, paling besar 10 MB per berkas.</div>}
        </>
      )}
      {!bolehUnggah && sibuk && <div style={{ color: ABU }}>{sibuk}</div>}
      {galat && <div role="alert" style={{ color: MERAH, fontWeight: 700, marginTop: 4 }}>{galat}</div>}
    </div>
  );
}
