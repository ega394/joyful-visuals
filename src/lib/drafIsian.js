/**
 * src/lib/drafIsian.js — isian formulir yang belum dikirim tidak hilang.
 *
 * Disimpan di perangkat pengguna saja, per akun, paling lama 3 hari. Dihapus
 * saat isian terkirim, dikosongkan, atau pengguna keluar. Draf memuat `awal`,
 * yaitu keadaan sebelum diisi: bila data aslinya sudah berubah (jadwal diubah
 * orang lain, evaluasi terkirim dari perangkat lain), draf lama tidak dipakai.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const AWALAN = "prokopim_draf:";
export const UMUR_DRAF_MS = 3 * 24 * 3600 * 1000;

export const kunciDrafJadwal = (username, editId = null, usulan = false) =>
  "jadwal:" + username + ":" + (editId === null ? "baru" : (usulan ? "usulan-" : "edit-") + editId);
export const kunciDrafEvaluasi = (username, evId) => "evaluasi:" + username + ":" + evId;

export function hapusDraf(kunci) {
  try { localStorage.removeItem(AWALAN + kunci); } catch { /* penyimpanan terkunci */ }
}

/** { isi, awal, berkas, at } atau null. `awal` diperiksa hanya bila diberikan. */
export function bacaDraf(kunci, awal = null, kini = Date.now()) {
  try {
    const d = JSON.parse(localStorage.getItem(AWALAN + kunci) || "null");
    if (!d || !d.isi) return null;
    const umur = kini - d.at;
    if (!(umur >= 0 && umur <= UMUR_DRAF_MS) || (awal !== null && d.awal !== awal)) { hapusDraf(kunci); return null; }
    return d;
  } catch { return null; }
}

export function tulisDraf(kunci, isi, awal = "", berkas = false, kini = Date.now()) {
  try { localStorage.setItem(AWALAN + kunci, JSON.stringify({ isi, awal, berkas, at: kini })); } catch { /* penyimpanan penuh/terkunci */ }
}

/** Saat pengguna keluar: perangkat bisa dipakai bergantian. */
export function hapusSemuaDraf() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(AWALAN)) localStorage.removeItem(k);
  } catch { /* penyimpanan terkunci */ }
}

/** "hari ini 14.20" atau "23 Des 14.20" (WITA). */
export function waktuDraf(at, kini = Date.now()) {
  const wita = (t) => new Date(t + 8 * 3600000);
  const d = wita(at), jam = d.toISOString().slice(11, 16).replace(":", ".");
  if (d.toISOString().slice(0, 10) === wita(kini).toISOString().slice(0, 10)) return "hari ini " + jam;
  return d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][d.getUTCMonth()] + " " + jam;
}

/**
 * Bagian form jadwal yang disimpan. Berkas undangan yang belum terunggah (data:)
 * terlalu besar untuk penyimpanan perangkat, jadi hanya dicatat bahwa ada.
 */
export function ringkasJadwal(form) {
  const isi = {};
  for (const [k, v] of Object.entries(form || {})) if (!k.startsWith("_") || k === "_alasanEdit") isi[k] = v;
  const berkas = typeof isi.undanganFile === "string" && isi.undanganFile.startsWith("data:");
  if (berkas) { delete isi.undanganFile; delete isi.undanganNama; }
  return { isi, berkas };
}

/**
 * Simpan otomatis form jadwal selama layarnya terbuka, dan pulihkan saat dibuka
 * lagi. `putaran` dinaikkan setiap kali form baru dibuka.
 */
export function useDrafJadwal({ aktif, kunci, putaran, form, setForm }) {
  const sesi = useRef(null);                    // { kunci, awal, lewati }
  const [pulih, setPulih] = useState(null);     // { at, berkas } bila isian dipulihkan
  const baru = !!kunci && kunci.endsWith(":baru");

  useEffect(() => {
    if (!aktif || !kunci) { sesi.current = null; setPulih(null); return; }
    const awal = JSON.stringify(ringkasJadwal(form).isi);
    const d = bacaDraf(kunci, baru ? null : awal);
    const pakai = !!d && JSON.stringify(d.isi) !== awal;
    sesi.current = { kunci, awal, asal: form, lewati: pakai };
    if (pakai) setForm((p) => ({ ...p, ...d.isi }));
    setPulih(pakai ? { at: d.at, berkas: !!d.berkas } : null);
  }, [aktif, kunci, putaran]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const s = sesi.current;
    if (!aktif || !s || s.kunci !== kunci) return;
    if (s.lewati) { s.lewati = false; return; } // form masih keadaan awal; draf baru dipasang sesudah ini
    const { isi, berkas } = ringkasJadwal(form);
    if (JSON.stringify(isi) === s.awal && !berkas) hapusDraf(kunci);
    else tulisDraf(kunci, isi, s.awal, berkas);
  }, [form, aktif, kunci]);

  /** Buang draf dan kembalikan form ke keadaan sebelum diisi. */
  const kosongkan = useCallback(() => {
    const s = sesi.current;
    if (!s) return;
    hapusDraf(s.kunci);
    setPulih(null);
    setForm(s.asal);
  }, [setForm]);

  return { pulih, kosongkan };
}
