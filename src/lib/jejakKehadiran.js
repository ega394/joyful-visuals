/**
 * src/lib/jejakKehadiran.js — jejak dan kabar perubahan kehadiran pimpinan
 *
 * Laporan Kabag 23 Oktober 2026 (Pembukaan Kemah Pramuka Madrasah): kartu
 * agenda menampilkan "Hadir: Asisten Pemerintahan dan Kesra", sedangkan
 * riwayat alur berhenti di "Wali Kota Diwakilkan — Sekda", dan tidak ada
 * yang dikabari. Penyebabnya:
 *   1. Riwayat hanya mencatat bila STATUS berubah. Mengganti pejabat yang
 *      mewakili (Sekda → Asisten) tidak mengubah status "diwakilkan",
 *      sehingga tidak tercatat.
 *   2. Pembatalan konfirmasi (status dikosongkan) tidak tercatat, sehingga
 *      "Tidak Hadir" tampak tercatat tiga kali berturut-turut.
 *   3. Catatan "Tidak Hadir" memakai nama perwakilan yang sudah usang.
 *   4. Kabar kepada Kabag/Kasubbag dikirim dari masing-masing tombol; sebagian
 *      layar (dasbor Wali Kota, pilihan pejabat, Admin RK) tidak mengirim apa pun.
 *
 * Berkas ini membandingkan keadaan kehadiran sebelum dan sesudah sebuah
 * perubahan — dari layar mana pun asalnya — untuk riwayat dan untuk kabar.
 */

import { zonaAcara } from "./zona.js";

const PIM = {
  wk:  { status: "statusWK",  wakil: "perwakilanWK",  label: "Wali Kota" },
  wwk: { status: "statusWWK", wakil: "perwakilanWWK", label: "Wakil Wali Kota" },
};

/** Keadaan kehadiran satu pimpinan: { status, wakil }. */
export function keadaanKehadiran(ev, pim) {
  const k = PIM[pim];
  const status = (ev && ev[k.status]) || "";
  let wakil = "";
  if (status === "diwakilkan") {
    wakil = pim === "wk" && ev.delegasiKeWWK ? "Wakil Wali Kota" : String(ev[k.wakil] || "").trim();
  }
  return { status, wakil };
}

/**
 * Jawaban Wakil Wali Kota atas acara yang didisposisikan Wali Kota kepadanya,
 * atau null bila acaranya tidak didisposisikan ke beliau.
 * status: "" | "hadir" | "tidak_hadir" | "diwakilkan"; wakil: pejabat yang beliau tunjuk;
 * waktu: kapan dicatat ("" bila riwayatnya tidak ada).
 */
export function jawabanWawali(ev) {
  if (!ev || !ev.delegasiKeWWK || ev.statusWK !== "diwakilkan") return null;
  const k = keadaanKehadiran(ev, "wwk");
  const catat = k.status && (ev.timeline || []).filter((t) => /^wwk_(hadir|tidak_hadir|diwakilkan|ganti_wakil)$/.test(String((t && t.action) || ""))).pop();
  return { ...k, waktu: (catat && catat.at) || "" };
}

/** Ringkasan untuk dibaca manusia, mis. "Diwakilkan kepada Sekda". */
export function labelKeadaan({ status, wakil }) {
  if (status === "hadir") return "Hadir";
  if (status === "tidak_hadir") return "Tidak Hadir";
  if (status === "diwakilkan") return wakil ? "Diwakilkan kepada " + wakil : "Diwakilkan (pejabat belum ditentukan)";
  return status ? status : "Belum dikonfirmasi";
}

/**
 * Bagian waktu yang berbeda antara dua keadaan agenda: "tanggal", "jam",
 * "zona waktu", gabungannya, atau "". Kesediaan hadir terikat pada waktu
 * acara. Bagian yang tidak disebut di `baru` dianggap tidak diubah: usulan
 * lama tidak memuat zona.
 */
export function bedaWaktu(lama, baru) {
  const a = lama || {}, b = baru || {};
  const beda = [["tanggal", "tanggal"], ["jam", "jam"]].filter(([k]) => b[k] !== undefined && String(a[k] || "") !== String(b[k] || "")).map(([, l]) => l);
  if (b.zona !== undefined && zonaAcara(a) !== zonaAcara(b)) beda.push("zona waktu");
  return beda.length > 1 ? beda.slice(0, -1).join(", ") + " dan " + beda[beda.length - 1] : beda[0] || "";
}

/**
 * Perubahan kehadiran antara dua keadaan agenda.
 * jenis: "status" (status berganti) | "ganti_wakil" (tetap diwakilkan,
 * pejabatnya berganti) | "batal" (konfirmasi dikosongkan; `sebab` terisi bila
 * dikosongkan karena waktu acaranya berubah, bukan dibatalkan orang).
 */
export function perubahanKehadiran(lama, baru) {
  const out = [];
  const sebab = bedaWaktu(lama, baru);
  for (const pim of ["wk", "wwk"]) {
    const a = keadaanKehadiran(lama || {}, pim);
    const b = keadaanKehadiran(baru || {}, pim);
    if (a.status === b.status && a.wakil === b.wakil) continue;
    if (!b.status) {
      if (a.status) out.push({ pim, jenis: "batal", dari: a, ke: b, ...(sebab ? { sebab } : {}) });
    } else if (b.status !== a.status) {
      out.push({ pim, jenis: "status", dari: a, ke: b });
    } else if (b.status === "diwakilkan" && b.wakil) {
      out.push({ pim, jenis: "ganti_wakil", dari: a, ke: b });
    }
  }
  return out;
}

const AKSI_STATUS = { hadir: "_hadir", tidak_hadir: "_tidak_hadir", diwakilkan: "_diwakilkan" };

/** Entri riwayat (`timeline`) untuk perubahan di atas. `base` = {actor, actor_role, at, …}. */
export function entriJejakKehadiran(perubahan, base) {
  return perubahan.map(({ pim, jenis, dari, ke, sebab }) => {
    if (jenis === "batal") {
      return { ...base, action: pim + "_batal", from: dari.status, to: null, note: "sebelumnya: " + labelKeadaan(dari), ...(sebab ? { sebab } : {}) };
    }
    if (jenis === "ganti_wakil") {
      return { ...base, action: pim + "_ganti_wakil", from: dari.wakil || null, to: ke.wakil, note: (dari.wakil ? dari.wakil + " → " : "") + ke.wakil };
    }
    return { ...base, action: pim + (AKSI_STATUS[ke.status] || "_update"), from: dari.status || null, to: ke.status, note: ke.status === "diwakilkan" ? (ke.wakil || null) : null };
  });
}

/**
 * Sebab konfirmasi pada riwayat ke-`i` dikosongkan: "jam", "tanggal", … atau ""
 * bila memang dibatalkan. Riwayat lama tidak mencatat sebabnya, tetapi dikenali
 * dari usulan perubahan yang disetujui pada saat yang sama.
 */
export function sebabKosong(riwayat, i) {
  const e = (riwayat || [])[i];
  if (!e || !/^w?wk_batal$/.test(e.action || "")) return "";
  if (e.sebab) return e.sebab;
  return riwayat.some((t) => t && t.action === "usulan_edit_disetujui" && t.at === e.at && t.actor === e.actor) ? "waktu" : "";
}
export const labelDikosongkan = (pim, sebab) => "Kehadiran " + PIM[pim].label + " dikosongkan karena " + sebab + " acara berubah";

/**
 * Tambahkan entri baru ke riwayat. Penggantian pejabat oleh orang yang sama
 * dalam 3 menit digabung menjadi satu entri ("Sekda → Asisten …"), supaya
 * mengetik nama tidak meninggalkan satu baris per huruf.
 */
export function gabungkanJejak(lama, baru, jendelaMs = 3 * 60000) {
  const hasil = [...(lama || [])];
  for (const e of baru || []) {
    const akhir = hasil[hasil.length - 1];
    // "Diwakilkan" hanya digabung bila namanya belum diisi; nama yang sudah
    // tercatat tidak ditimpa, supaya pergantian pejabat tetap terbaca.
    const bolehGabung = akhir && (akhir.action.endsWith("_ganti_wakil") || (akhir.action.endsWith("_diwakilkan") && !akhir.note));
    const gabung = bolehGabung && e.action.endsWith("_ganti_wakil") &&
      akhir.action.split("_")[0] === e.action.split("_")[0] && akhir.actor === e.actor &&
      Date.parse(e.at) - Date.parse(akhir.at) <= jendelaMs;
    if (gabung) {
      // "Diwakilkan" yang namanya baru diisi sesudahnya: cukup lengkapi namanya.
      if (akhir.action.endsWith("_diwakilkan")) hasil[hasil.length - 1] = { ...akhir, note: e.to, at: e.at };
      else hasil[hasil.length - 1] = { ...akhir, to: e.to, note: (akhir.from ? akhir.from + " → " : "") + e.to, at: e.at };
    } else hasil.push(e);
  }
  return hasil;
}

/**
 * Isi kabar untuk satu perubahan. kanal: "wa" bila menyangkut persiapan di
 * lapangan dan acaranya dekat (ditentukan pemanggil), selain itu "push".
 */
export function isiKabarKehadiran(ev, { pim, jenis, dari, ke, sebab }) {
  const label = PIM[pim].label;
  if (jenis === "batal" && sebab) return { judul: "🕒 Kehadiran " + label + " perlu ditegaskan ulang", isi: labelDikosongkan(pim, sebab) + " (sebelumnya: " + labelKeadaan(dari) + ")" };
  if (jenis === "batal") return { judul: "↩️ Konfirmasi " + label + " dibatalkan", isi: label + " belum dikonfirmasi lagi (sebelumnya: " + labelKeadaan(dari) + ")" };
  if (jenis === "ganti_wakil") return { judul: dari.wakil ? "🔁 Perwakilan " + label + " berganti" : "⚠️ Kehadiran " + label, isi: label + " kini diwakilkan kepada " + ke.wakil + (dari.wakil ? " (sebelumnya: " + dari.wakil + ")" : "") };
  const ikon = ke.status === "hadir" ? "✅ " : "⚠️ ";
  return { judul: ikon + "Kehadiran " + label, isi: label + ": " + labelKeadaan(ke) + (dari.status ? " (sebelumnya: " + labelKeadaan(dari) + ")" : "") };
}

/**
 * Kabar untuk Wali Kota bila Wakil Wali Kota menjawab atau mengembalikan acara
 * yang beliau disposisikan: { judul, isi } atau null. `d` satu hasil perubahanKehadiran.
 */
export function kabarUntukWaliKota(lama, baru, d, peranPelaku) {
  if (peranPelaku === "walikota" || !jawabanWawali(lama)) return null;
  if (d.pim === "wwk" && jawabanWawali(baru)) return isiKabarKehadiran(baru, d);
  if (d.pim === "wk" && d.jenis === "batal" && /wakilwalikota$/.test(String(peranPelaku || "")))
    return { judul: "↩️ Disposisi dikembalikan", isi: "Wakil Wali Kota mengembalikan disposisi, mohon keputusan Bapak lagi" };
  return null;
}

export const LABEL_PIMPINAN = { wk: PIM.wk.label, wwk: PIM.wwk.label };
