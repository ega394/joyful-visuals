/**
 * Teks baris "Pimpinan" pada kartu agenda yang dibagikan (gambar Bagikan).
 * Mengikuti rantai disposisi sampai ke orang yang benar-benar hadir:
 *   Wali Kota → Wakil Wali Kota → pejabat lain  ⇒ "Wali Kota · diwakilkan: <pejabat>"
 */
const NAMA_KOSONG = ["Perwakilan WK", "Perwakilan WWK"];
const isiNama = (n) => (n && !NAMA_KOSONG.includes(n) ? n : "");

function bagian(label, status, wakil, istri) {
  if (status === "diwakilkan" && wakil) return label + " · diwakilkan: " + wakil;
  if (status === "tidak_hadir") return label + " · berhalangan hadir";
  return label + (istri ? " (beserta Istri)" : "");
}

export function teksPimpinanKartu(ev) {
  const untuk = ev.untukPimpinan || [];
  const fWK = untuk.includes("walikota");
  const fWWK = untuk.includes("wakilwalikota") || ev.delegasiKeWWK;
  const bag = [];
  if (fWK) {
    if (ev.delegasiKeWWK) {
      // Wawali menerima disposisi; yang tampil adalah keputusan Wawali.
      const wakilWWK = isiNama(ev.perwakilanWWK);
      if (ev.statusWWK === "diwakilkan" && wakilWWK) bag.push("Wali Kota · diwakilkan: " + wakilWWK);
      else if (ev.statusWWK === "tidak_hadir") bag.push("Wali Kota · didelegasikan ke Wakil Wali Kota (berhalangan hadir)");
      else bag.push("Wali Kota · didelegasikan ke Wakil Wali Kota" + (ev.besertaIstriWWK ? " (beserta Istri)" : ""));
    } else {
      bag.push(bagian("Wali Kota", ev.statusWK, isiNama(ev.perwakilanWK), ev.besertaIstriWK));
    }
  }
  // Bila WK didelegasikan ke Wawali, kehadiran Wawali sudah tercakup di atas.
  if (fWWK && !ev.delegasiKeWWK) {
    bag.push(bagian("Wakil Wali Kota", ev.statusWWK, isiNama(ev.perwakilanWWK), ev.besertaIstriWWK));
  }
  return bag.join(" dan ");
}
