/**
 * src/components/LayarPembuka.jsx — tampilan selama halaman dimuat.
 *
 * Isi dan gayanya ada di index.html (#pembuka) supaya logo sudah tampil
 * sebelum satu pun berkas aplikasi selesai diunduh. Komponen ini meneruskan
 * tampilan yang sama, sehingga tidak ada kedipan putih di antaranya.
 */
const awal = typeof document !== "undefined" ? document.getElementById("pembuka")?.innerHTML || "" : "";

export default function LayarPembuka() {
  return <div id="pembuka" role="status" aria-label="Memuat aplikasi" dangerouslySetInnerHTML={{ __html: awal }} />;
}
