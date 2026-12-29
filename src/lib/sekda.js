/**
 * src/lib/sekda.js — akun Sekretaris Sekda (peran `sekretaris_sekda`).
 *
 * Akun ini melihat seluruh agenda pimpinan yang sudah tayang, dan menjawab
 * kehadiran hanya untuk acara yang diwakili Sekretaris Daerah; tidak mengubah
 * agenda maupun disposisi. Sekda dan sekretarisnya
 * mengisi satu jawaban yang sama: yang lebih dulu tercatat, dan jawaban Sekda
 * sendiri yang terakhir berlaku. Aturan yang sama diperiksa peladen
 * (api/_disposisi.js, disamakan lewat src/test/sekretarisSekda.test.ts).
 */
import { keadaanKehadiran } from "./jejakKehadiran.js";

export const PERAN_SEKRETARIS_SEKDA = "sekretaris_sekda";
/** "Sekda", "Sekretaris Daerah", termasuk Plt./Plh./Pj. dan "Kota Tarakan"; bukan Sekretaris DPRD atau Asisten Sekda. */
export const adalahSekda = (s) =>
  /^(?:(?:plt|plh|pjs?)\.? ?)?(?:sekretaris (?:daerah|kota)|sekda|sekkot)(?: kota)?(?: tarakan)?$/.test(String(s || "").toLowerCase().replace(/\s+/g, " ").trim());

/** Pimpinan yang diwakili Sekda pada agenda `ev`: [], ["wk"], ["wwk"], atau keduanya. */
export const sisiSekda = (ev) => ["wk", "wwk"].filter((pim) => adalahSekda(keadaanKehadiran(ev, pim).wakil));
export const agendaSekda = (ev) => ev.alur === "disetujui" && sisiSekda(ev).length > 0;

/** WA ke Sekda belum terkirim dan masih akan dikirim: tombol jawaban menunggu dulu, paling lama 15 menit. */
export const TUNGGU_WA_MS = 15 * 60000;
export const menungguWA = (t, sekarang = Date.now()) =>
  ["tenang", "menunggu"].includes(t.kode) && sekarang < (t.tenangPada || 0) + TUNGGU_WA_MS;
