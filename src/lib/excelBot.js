/**
 * src/lib/excelBot.js — berkas Excel untuk "Bot e-Kinerja myASN" (versi 1.7.0).
 *
 * Susunan lembar dan judul kolom sama dengan tombol "Unduh berkas contoh" di
 * bot itu; bila contohnya berubah, sesuaikan KOLOM_RA dan KOLOM_KEGIATAN.
 * Tiga kolom hasil kerja dikosongkan: bot mencocokkannya di e-Kinerja, lalu
 * pegawai memeriksanya sebelum mulai.
 */
export const KOLOM_RA = ["no_hasil_kerja", "rencana_hasil_kerja", "indikator", "rencana_aksi", "target", "satuan", "jenis"];
export const KOLOM_KEGIATAN = ["tanggal", "jam_mulai", "jam_selesai", "rencana_aksi", "kegiatan", "kuantitas", "link_bukti"];
const LEBAR_RA = [16, 46, 46, 60, 10, 14, 18], LEBAR_KEGIATAN = [14, 12, 12, 60, 70, 12, 46];

/** Isi kedua lembar. `baris` hanya kegiatan yang sudah terlaksana (sudahTerlaksana). */
export function isiExcelBot({ rencanaAksi, baris }) {
  return {
    rencanaAksi: rencanaAksi.map((r) => ["", "", "", r.nama, r.target, r.satuan, r.jenis]),
    kegiatan: baris.map((b) => [b.tanggal.split("-").reverse().join("/"), b.mulai, b.selesai, b.raNama, b.aktivitas, b.kuantitas || "", b.bukti || ""]),
  };
}

const aman = (v) => String(v).replace(/\s+/g, " ").trim()
  .replace(/[\u0000-\u001F\uFFFE\uFFFF]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const sel = (v, k, b) => {
  const r = String.fromCharCode(65 + k) + b;
  if (v === "" || v === null || v === undefined) return "";
  if (typeof v === "number") return `<c r="${r}"><v>${v}</v></c>`;
  return `<c r="${r}" t="inlineStr"><is><t>${aman(v)}</t></is></c>`;
};
const KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const lembar = (tabel, lebar, pilihan) => KEPALA + `<worksheet xmlns="${MAIN}"><cols>`
  + lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("") + "</cols><sheetData>"
  + tabel.map((r, i) => `<row r="${i + 1}">${r.map((v, k) => sel(v, k, i + 1)).join("")}</row>`).join("")
  + `</sheetData><dataValidations count="1"><dataValidation type="list" allowBlank="1" sqref="${pilihan[0]}"><formula1>${pilihan[1]}</formula1></dataValidation></dataValidations></worksheet>`;

/** Berkas .xlsx sebagai Uint8Array. */
export async function berkasExcelBot(data) {
  const { default: JSZip } = await import("jszip");
  const { rencanaAksi, kegiatan } = isiExcelBot(data);
  const zip = new JSZip();
  zip.file("[Content_Types].xml", KEPALA + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + [1, 2].map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") + "</Types>");
  zip.file("_rels/.rels", KEPALA + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", KEPALA + `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="Rencana Aksi" sheetId="1" r:id="rId1"/><sheet name="Kegiatan Harian" sheetId="2" r:id="rId2"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", KEPALA + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + [1, 2].map((n) => `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`).join("") + "</Relationships>");
  zip.file("xl/worksheets/sheet1.xml", lembar([KOLOM_RA, ...rencanaAksi], LEBAR_RA, ["G2:G300", '"Non-Trajectory,Trajectory"']));
  zip.file("xl/worksheets/sheet2.xml", lembar([KOLOM_KEGIATAN, ...kegiatan], LEBAR_KEGIATAN, ["D2:D2000", "'Rencana Aksi'!$D$2:$D$300"]));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
