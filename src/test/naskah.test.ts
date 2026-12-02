import { describe, it, expect, afterEach } from "vitest";
import { aturKasubbagGabungan } from "../lib/plh.js";
import {
  statusNaskah, naskahTerlihat, aksesNaskahFinal, timNaskah, bolehPeriksa, bolehPutuskan, bolehUnduhNaskah, catatanAktif, poinBelumSelesai,
  tenggatNaskah, sisaHari, daftarPengingatNaskah, perluNaskah,
  bolehSusun, bolehHapus, bolehAjukan, bolehTelaah, bolehTunjukPenyusun, bolehBukaKembali, bolehSunting, suntingPemeriksa, patchSunting,
  periksaLampiran, bersihkanPoin, patchNaskahBaru, patchAjukan, patchTeruskan, patchKembalikan, patchSahkan, patchBukaKembali,
  patchTandaiPoin, ringkasCatatan,
  // @ts-expect-error — modul JS tanpa berkas tipe
} from "../lib/naskah.js";

const U = (role: string, username = role, extra = {}) => ({ role, username, ...extra });
const kabag = U("kabag"), komdok = U("kasubbag_komdokpim"), timkom = U("timkom", "nanda"), wk = U("walikota"), ajudan = U("ajudan_walikota");
const staf = U("staf", "fajar"), protokol = U("kasubbag_protokol");
const ev = (o = {}) => ({ id: 1, sambutanFile: "https://x/naskah.pdf", sambutanNama: "naskah.pdf", ...o });
const T0 = "2026-11-28T02:00:00.000Z";

describe("status naskah", () => {
  it("tanpa berkas = kosong; disahkan = sah; status eksplisit dihormati", () => {
    expect(statusNaskah({})).toBe("kosong");
    expect(statusNaskah(ev({ sambutanSah: true, sambutanStatus: "diajukan" }))).toBe("sah");
    expect(statusNaskah(ev({ sambutanStatus: "draf" }))).toBe("draf");
    expect(statusNaskah(ev({ sambutanStatus: "diajukan" }))).toBe("diajukan");
    expect(statusNaskah(ev({ sambutanStatus: "perbaikan" }))).toBe("perbaikan");
  });
  it("naskah lama (diunggah sebelum alur ini, belum disahkan) = lama", () => {
    expect(statusNaskah(ev())).toBe("lama");
  });
});

describe("siapa boleh melihat berkas naskah", () => {
  it("draf, diajukan, perbaikan: hanya tim naskah (Kabag, Kasubbag Komdokpim, timkom, penyusun)", () => {
    for (const st of ["draf", "diajukan", "perbaikan"]) {
      const e = ev({ sambutanStatus: st, sambutanPenyusun: "rina" });
      expect(naskahTerlihat(e, kabag)).toBe(true);
      expect(naskahTerlihat(e, komdok)).toBe(true);
      expect(naskahTerlihat(e, timkom)).toBe(true);
      expect(naskahTerlihat(e, U("staf", "rina"))).toBe(true);   // penyusun yang ditunjuk
      expect(naskahTerlihat(e, wk)).toBe(false);
      expect(naskahTerlihat(e, ajudan)).toBe(false);
      expect(naskahTerlihat(e, staf)).toBe(false);
      expect(naskahTerlihat(e, protokol)).toBe(false);
      expect(naskahTerlihat(e, null)).toBe(false);
    }
  });
  it("disahkan: Wali Kota, Wakil, ajudan, Kabag, para Kasubbag, Admin RK, dan staf bertugas", () => {
    const e = ev({ sambutanSah: true, sambutanStatus: "sah", personil: ["fajar"] });
    for (const u of [wk, U("wakilwalikota"), ajudan, U("ajudan_wakilwalikota"), kabag, protokol, komdok, U("admin_rk"), staf]) expect(naskahTerlihat(e, u)).toBe(true);
  });
  it("disahkan: staf yang tidak bertugas, timkom lain, admin, walpri, dan mitra TIDAK", () => {
    const e = ev({ sambutanSah: true, sambutanStatus: "sah", personil: ["fajar"], sambutanPenyusun: "nanda" });
    for (const u of [U("staf", "rina"), U("timkom", "agus"), U("admin_undangan"), U("walpri"), U("mitra_kerja"), U("pramu_tamu", "sri"), null])
      expect(naskahTerlihat(e, u)).toBe(false);
  });
  it("disahkan: penyusun naskah itu dan pengesah yang ditunjuk tetap bisa membuka", () => {
    const e = ev({ sambutanSah: true, sambutanStatus: "sah", sambutanPenyusun: "nanda" });
    expect(naskahTerlihat(e, timkom)).toBe(true);                       // nanda = penyusun
    expect(naskahTerlihat(e, U("kasubbag_protokol", "ksp", { can_sahkan_naskah: true }))).toBe(true);
    expect(naskahTerlihat(e, U("staf", "rina", { can_sahkan_naskah: true }))).toBe(false);   // wewenang lama di luar Kasubbag tidak berlaku
  });
  it("naskah lama: aturan akses final yang sama (pimpinan tetap melihat)", () => {
    for (const u of [wk, ajudan, kabag]) expect(naskahTerlihat(ev(), u)).toBe(true);
    expect(naskahTerlihat(ev(), U("staf", "rina"))).toBe(false);
  });
  it("PLH Kasubbag ikut berhak", () => {
    const plh = U("staf", "dewi", { plh_untuk: "kasubbag_protokol", plh_mulai: "2000-01-01", plh_selesai: "2999-12-31" });
    expect(aksesNaskahFinal(plh, ev())).toBe(true);
  });
  it("tanpa berkas: tidak terlihat siapa pun", () => {
    expect(naskahTerlihat({}, kabag)).toBe(false);
  });
  it("PLH Kabag ikut tim naskah dan boleh memeriksa", () => {
    const hari = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    const plh = U("staf", "dewi", { plh_untuk: "kabag", plh_mulai: "2000-01-01", plh_selesai: "2999-12-31" });
    expect(hari).toBeTruthy();
    expect(bolehPeriksa(plh)).toBe(true);
    expect(timNaskah(plh, ev())).toBe(true);
  });
});

describe("pengesah pengganti yang ditunjuk Kabag (hanya Kasubbag)", () => {
  const delegasi = U("kasubbag_komdokpim", "kdp", { can_sahkan_naskah: true });
  const protokolDelegasi = U("kasubbag_protokol", "ksp", { can_sahkan_naskah: true });
  const stafDelegasi = U("staf", "rina", { can_sahkan_naskah: true });
  it("Kasubbag yang ditunjuk boleh memeriksa dan mengesahkan, serta melihat naskah yang diajukan", () => {
    expect(bolehPeriksa(delegasi)).toBe(true);
    expect(bolehPeriksa(protokolDelegasi)).toBe(true);
    expect(naskahTerlihat(ev({ sambutanStatus: "diajukan" }), protokolDelegasi)).toBe(true);
  });
  it("wewenang lama pada peran selain Kasubbag tidak berlaku", () => {
    expect(bolehPeriksa(stafDelegasi)).toBe(false);
    expect(bolehPeriksa(U("timkom", "nanda", { can_sahkan_naskah: true }))).toBe(false);
    expect(naskahTerlihat(ev({ sambutanStatus: "diajukan" }), stafDelegasi)).toBe(false);
  });
  it("tanpa wewenang (false/kosong) tidak boleh", () => {
    expect(bolehPeriksa(U("kasubbag_komdokpim", "kdp", { can_sahkan_naskah: false }))).toBe(false);
    expect(bolehPeriksa(U("staf", "rina"))).toBe(false);
  });
  it("tidak boleh memutus naskah yang ia susun sendiri; Kabag tetap boleh untuk naskah orang lain", () => {
    expect(bolehPutuskan(delegasi, ev({ sambutanPenyusun: "kdp" }))).toBe(false);
    expect(bolehPutuskan(delegasi, ev({ sambutanPenyusun: "nanda" }))).toBe(true);
    expect(bolehPutuskan(kabag, ev({ sambutanPenyusun: "nanda" }))).toBe(true);
    expect(bolehPutuskan(kabag, ev({ sambutanPenyusun: "kabag" }))).toBe(false);
    expect(bolehPutuskan(staf, ev({ sambutanPenyusun: "nanda" }))).toBe(false);
  });
});

describe("unduh & bagikan naskah", () => {
  it("siapa pun yang boleh mengakses naskahnya boleh mengunduh", () => {
    const e = ev({ sambutanSah: true, personil: ["fajar"] });
    for (const u of [wk, ajudan, kabag, protokol, komdok, staf]) expect(bolehUnduhNaskah(u, e)).toBe(true);
    expect(bolehUnduhNaskah(U("admin_rk"), e)).toBe(true);
    for (const u of [U("staf", "rina"), U("admin_undangan"), null]) expect(bolehUnduhNaskah(u, e)).toBe(false);
  });
});

describe("hak tindakan: satu pemegang per tahap", () => {
  const sa = U("superadmin");
  const rina = U("staf", "rina");
  it("tanpa wewenang tambahan, hanya Kabag yang memeriksa dan mengesahkan — superadmin tidak", () => {
    expect(bolehPeriksa(kabag)).toBe(true);
    for (const u of [komdok, timkom, wk, ajudan, staf, protokol, sa, null]) expect(bolehPeriksa(u)).toBe(false);
  });
  it("superadmin tetap dapat melihat naskah yang sedang diproses", () => {
    expect(naskahTerlihat(ev({ sambutanStatus: "telaah" }), sa)).toBe(true);
  });
  it("menunjuk penyusun: hanya Kasubbag Komdokpim, dan tidak saat diperiksa atau sudah sah", () => {
    for (const st of [{}, { sambutanStatus: "draf" }, { sambutanStatus: "perbaikan" }]) expect(bolehTunjukPenyusun(komdok, ev(st))).toBe(true);
    expect(bolehTunjukPenyusun(komdok, {})).toBe(true);                      // belum ada berkas
    for (const st of ["telaah", "diajukan"]) expect(bolehTunjukPenyusun(komdok, ev({ sambutanStatus: st }))).toBe(false);
    expect(bolehTunjukPenyusun(komdok, ev({ sambutanSah: true }))).toBe(false);
    for (const u of [kabag, timkom, sa, protokol]) expect(bolehTunjukPenyusun(u, {})).toBe(false);
  });
  it("mengunggah, mengganti, menandai poin: hanya penyusun yang ditunjuk, sebelum diajukan", () => {
    const e = (st?: string) => ev({ sambutanPenyusun: "rina", ...(st ? { sambutanStatus: st } : {}) });
    expect(bolehSusun(rina, { sambutanPenyusun: "rina" })).toBe(true);       // belum ada berkas
    expect(bolehSusun(rina, e("draf"))).toBe(true);
    expect(bolehSusun(rina, e("perbaikan"))).toBe(true);
    for (const st of ["telaah", "diajukan"]) expect(bolehSusun(rina, e(st))).toBe(false);   // terkunci
    expect(bolehSusun(rina, ev({ sambutanPenyusun: "rina", sambutanSah: true }))).toBe(false);
    for (const u of [timkom, komdok, kabag, sa]) expect(bolehSusun(u, e("draf"))).toBe(false);  // bukan penyusun
  });
  it("menghapus: hanya penyusun, hanya draf/perbaikan — tidak setelah diajukan atau disahkan", () => {
    const e = (o: object) => ev({ sambutanPenyusun: "rina", ...o });
    expect(bolehHapus(rina, e({ sambutanStatus: "draf" }))).toBe(true);
    expect(bolehHapus(rina, e({ sambutanStatus: "perbaikan" }))).toBe(true);
    for (const o of [{ sambutanStatus: "telaah" }, { sambutanStatus: "diajukan" }, { sambutanSah: true }]) expect(bolehHapus(rina, e(o))).toBe(false);
    for (const u of [kabag, komdok, sa]) expect(bolehHapus(u, e({ sambutanStatus: "draf" }))).toBe(false);
  });
  it("mengajukan: hanya penyusun", () => {
    expect(bolehAjukan(rina, ev({ sambutanPenyusun: "rina", sambutanStatus: "draf" }))).toBe(true);
    expect(bolehAjukan(komdok, ev({ sambutanPenyusun: "rina", sambutanStatus: "draf" }))).toBe(false);
  });
  it("menelaah: Kasubbag Komdokpim, bukan penyusunnya; Kabag tidak menelaah (tetapi boleh mengambil alih)", () => {
    const e = ev({ sambutanPenyusun: "rina", sambutanStatus: "telaah" });
    expect(bolehTelaah(komdok, e)).toBe(true);
    for (const u of [kabag, timkom, protokol, sa, rina]) expect(bolehTelaah(u, e)).toBe(false);
    expect(bolehTelaah(komdok, ev({ sambutanPenyusun: "rina", sambutanStatus: "diajukan" }))).toBe(false);
    expect(bolehPutuskan(kabag, e)).toBe(true);                               // ambil alih
  });
  it("membuka kembali naskah sah: hanya pemeriksa", () => {
    const e = ev({ sambutanPenyusun: "rina", sambutanSah: true });
    expect(bolehBukaKembali(kabag, e)).toBe(true);
    for (const u of [komdok, protokol, sa, rina, timkom]) expect(bolehBukaKembali(u, e)).toBe(false);
    expect(bolehBukaKembali(kabag, ev({ sambutanStatus: "diajukan" }))).toBe(false);
  });
});

describe("naskah tanpa penyusun (diunggah sebelum penunjukan diwajibkan)", () => {
  const e = ev({ sambutanStatus: "perbaikan" });     // tanpa sambutanPenyusun
  it("Kasubbag Komdokpim memegang tahap perbaikan: ganti, sunting, hapus, ajukan", () => {
    expect(bolehSusun(komdok, e)).toBe(true);
    expect(bolehHapus(komdok, e)).toBe(true);
    expect(bolehAjukan(komdok, e)).toBe(true);
    expect(patchAjukan(e, komdok, T0).sambutanStatus).toBe("diajukan");   // langsung ke Kabag
    expect(bolehTunjukPenyusun(komdok, e)).toBe(true);
  });
  it("yang lain tetap tidak, dan begitu penyusun ditunjuk hak pindah ke penyusun", () => {
    for (const u of [timkom, kabag, U("superadmin"), protokol]) expect(bolehSusun(u, e)).toBe(false);
    const ditunjuk = { ...e, sambutanPenyusun: "nanda" };
    expect(bolehSusun(timkom, ditunjuk)).toBe(true);
    expect(bolehSusun(komdok, ditunjuk)).toBe(false);
  });
});

describe("menyunting di editor aplikasi", () => {
  const rina = U("staf", "rina");
  const e = (o: object) => ev({ sambutanPenyusun: "rina", sambutanDocx: "https://x/n.docx", ...o });
  it("penyusun menyunting sebelum diajukan; pemeriksa saat naskah di mejanya", () => {
    expect(bolehSunting(rina, e({ sambutanStatus: "draf" }))).toBe(true);
    expect(suntingPemeriksa(rina, e({ sambutanStatus: "draf" }))).toBe(false);
    expect(bolehSunting(kabag, e({ sambutanStatus: "diajukan" }))).toBe(true);
    expect(suntingPemeriksa(kabag, e({ sambutanStatus: "diajukan" }))).toBe(true);
    expect(bolehSunting(kabag, e({}))).toBe(true);                         // naskah lama
  });
  it("tidak saat ditelaah, sudah sah, atau oleh yang tidak berwenang", () => {
    expect(bolehSunting(kabag, e({ sambutanStatus: "telaah" }))).toBe(false);
    expect(bolehSunting(kabag, e({ sambutanSah: true }))).toBe(false);
    expect(bolehSunting(rina, e({ sambutanStatus: "diajukan" }))).toBe(false);
    for (const u of [komdok, timkom, U("superadmin"), wk]) expect(bolehSunting(u, e({ sambutanStatus: "diajukan" }))).toBe(false);
  });
  it("suntingan pemeriksa tercatat dengan versi sebelumnya; naskah lama masuk antrean pengesahan", () => {
    const lama: any = e({ sambutanNama: "lama.pdf" });
    const p = patchSunting(lama, kabag, T0, { sambutanFile: "https://x/baru.pdf", sambutanBaku: true });
    expect(p.sambutanFile).toBe("https://x/baru.pdf");
    expect(p.sambutanStatus).toBe("diajukan");
    expect(p.sambutanRiwayat.at(-1)).toMatchObject({ aksi: "disunting", oleh: "kabag", sebelumnya: { url: "https://x/naskah.pdf", nama: "lama.pdf", docx: "https://x/n.docx" } });
    expect(patchSunting(e({ sambutanStatus: "diajukan" }), kabag, T0, {}).sambutanStatus).toBe("diajukan");
  });
});

describe("mode Bagian Umum: Kasubbag gabungan memegang tahap telaah", () => {
  afterEach(() => aturKasubbagGabungan(false));
  it("Kasubbag gabungan (kode kasubbag_protokol) menunjuk penyusun dan menelaah", () => {
    aturKasubbagGabungan(true);
    const e = ev({ sambutanPenyusun: "rina", sambutanStatus: "telaah" });
    expect(bolehTelaah(protokol, e)).toBe(true);
    expect(bolehTunjukPenyusun(protokol, {})).toBe(true);
  });
});

describe("alur: unggah → ajukan → telaah → periksa → sahkan", () => {
  it("menjalankan seluruh putaran dua tingkat dan merekam riwayat", () => {
    const rina = U("staf", "rina");
    let e: any = ev({ sambutanPenyusun: "rina", sambutanKasubbag: "kasubbag_komdokpim" });
    e = { ...e, ...patchNaskahBaru(e) };
    expect(statusNaskah(e)).toBe("draf");
    // penyusun mengajukan → telaah Kasubbag
    e = { ...e, ...patchAjukan(e, rina, T0) };
    expect(statusNaskah(e)).toBe("telaah");
    expect(e.sambutanRiwayat.at(-1)).toMatchObject({ aksi: "diajukan", ke: "kasubbag" });
    // Kasubbag mengembalikan
    e = { ...e, ...patchKembalikan(e, komdok, { catatan: "Perbaiki sapaan.", poin: ["Sapaan  pembuka ", "", "Data anggaran"], lampiran: { url: "u", nama: "cat.pdf" } }, T0) };
    expect(statusNaskah(e)).toBe("perbaikan");
    expect(naskahTerlihat(e, wk)).toBe(false);
    const c = catatanAktif(e);
    expect(c.poin.map((p: any) => p.teks)).toEqual(["Sapaan pembuka", "Data anggaran"]);
    expect(c.lampiran.nama).toBe("cat.pdf");
    expect(poinBelumSelesai(e)).toBe(2);
    e = { ...e, ...patchTandaiPoin(e, c.id, c.poin[0].id, true) };
    expect(poinBelumSelesai(e)).toBe(1);
    // unggah perbaikan: tetap perbaikan sampai diajukan ulang
    e = { ...e, ...patchNaskahBaru(e) };
    expect(statusNaskah(e)).toBe("perbaikan");
    e = { ...e, ...patchAjukan(e, rina, T0) };
    expect(statusNaskah(e)).toBe("telaah");
    // Kasubbag meneruskan dengan catatan untuk Kabag
    e = { ...e, ...patchTeruskan(e, komdok, T0, "Data anggaran sudah dicek ke BPKAD.") };
    expect(statusNaskah(e)).toBe("diajukan");
    expect(e.sambutanPenelaah).toBe("kasubbag_komdokpim");
    // Kabag mengesahkan
    e = { ...e, ...patchSahkan(e, kabag, T0, "Sudah baik.") };
    expect(statusNaskah(e)).toBe("sah");
    expect(e.sambutanKabag).toBe("kabag");
    expect(e.sambutanSelesaiAt).toBe(T0);
    expect(naskahTerlihat(e, wk)).toBe(true);
    expect(e.sambutanRiwayat.map((r: any) => r.aksi)).toEqual(["diajukan", "dikembalikan", "diajukan", "diteruskan", "disahkan"]);
    expect(new Set(e.sambutanRiwayat.map((r: any) => r.id)).size).toBe(5);
  });

  it("penyusun yang juga Kasubbag mengajukan langsung ke Kabag", () => {
    const e: any = ev({ sambutanPenyusun: "kasubbag_komdokpim", sambutanStatus: "draf" });
    const p = patchAjukan(e, komdok, T0);
    expect(p.sambutanStatus).toBe("diajukan");
    expect(p.sambutanRiwayat.at(-1).ke).toBe("kabag");
  });

  it("Kabag mengambil alih tahap telaah dan langsung mengesahkan", () => {
    let e: any = ev({ sambutanPenyusun: "rina", sambutanStatus: "telaah" });
    e = { ...e, ...patchSahkan(e, kabag, T0) };
    expect(statusNaskah(e)).toBe("sah");
  });

  it("buka kembali: alasan wajib, turun ke perbaikan, tersembunyi dari pimpinan", () => {
    const sah: any = ev({ sambutanSah: true, sambutanStatus: "sah", sambutanKabag: "kabag" });
    expect(patchBukaKembali(sah, kabag, "   ", T0)).toBeNull();
    const e = { ...sah, ...patchBukaKembali(sah, kabag, "Susunan acara berubah.", T0) };
    expect(statusNaskah(e)).toBe("perbaikan");
    expect(e.sambutanKabag).toBeNull();
    expect(naskahTerlihat(e, wk)).toBe(false);
    expect(catatanAktif(e)).toMatchObject({ dibuka: true, catatan: "Susunan acara berubah." });
  });

  it("naskah lama bisa dikembalikan: lalu tersembunyi dari pimpinan sampai disahkan", () => {
    const lama = ev();
    expect(naskahTerlihat(lama, wk)).toBe(true);
    const e = { ...lama, ...patchKembalikan(lama, kabag, { catatan: "Revisi.", poin: [] }, T0) };
    expect(naskahTerlihat(e, wk)).toBe(false);
  });
});

describe("lampiran catatan", () => {
  const f = (name: string, size: number, type = "") => ({ name, size, type });
  it("menerima PDF, Word, dan gambar di bawah 1 MB", () => {
    for (const n of ["a.pdf", "a.docx", "a.doc", "a.png", "a.jpg", "a.JPEG", "a.webp", "a.heic"]) expect(periksaLampiran(f(n, 1000))).toBeNull();
    expect(periksaLampiran(null)).toBeNull();
  });
  it("menolak format lain dan berkas di atas 1 MB", () => {
    expect(periksaLampiran(f("a.exe", 10))).toMatch(/PDF, Word, atau gambar/);
    expect(periksaLampiran(f("a.xlsx", 10))).toMatch(/PDF, Word, atau gambar/);
    expect(periksaLampiran(f("a.pdf", 1024 * 1024 + 1))).toMatch(/maksimal 1 MB/);
    expect(periksaLampiran(f("a.pdf", 1024 * 1024))).toBeNull();
  });
});

describe("poin dan ringkasan", () => {
  it("membersihkan spasi, membuang yang kosong, dan membatasi jumlah/panjang", () => {
    expect(bersihkanPoin([" a  b ", "", "  ", "c"])).toEqual(["a b", "c"]);
    expect(bersihkanPoin(Array.from({ length: 50 }, (_, i) => "p" + i))).toHaveLength(30);
    expect(bersihkanPoin(["x".repeat(500)])[0]).toHaveLength(300);
    expect(bersihkanPoin(null)).toEqual([]);
  });
  it("ringkasan memuat catatan dan poin, dipotong bila panjang", () => {
    const r = { catatan: "Perbaiki sapaan.", poin: [{ teks: "Sapaan" }, { teks: "Anggaran" }] };
    expect(ringkasCatatan(r)).toBe("Perbaiki sapaan. — 2 poin: Sapaan; Anggaran");
    expect(ringkasCatatan({ catatan: "x".repeat(400) }, 50)).toHaveLength(50);
    expect(ringkasCatatan(null)).toBe("");
  });
});

describe("tenggat naskah", () => {
  const H = "2026-10-06";
  it("label menurut sisa hari", () => {
    expect(sisaHari({ tanggal: "2026-10-08" }, H)).toBe(2);
    expect(tenggatNaskah({ tanggal: "2026-10-06" }, H)).toEqual({ teks: "Acara hari ini", nada: "merah" });
    expect(tenggatNaskah({ tanggal: "2026-10-07" }, H)).toEqual({ teks: "Acara besok", nada: "jingga" });
    expect(tenggatNaskah({ tanggal: "2026-10-09" }, H)).toEqual({ teks: "H-3", nada: "kuning" });
    expect(tenggatNaskah({ tanggal: "2026-10-10" }, H)).toBeNull();
    expect(tenggatNaskah({ tanggal: "x" }, H)).toBeNull();
  });
});

describe("pengingat naskah tertahan (cron)", () => {
  const H = "2026-10-06";
  const users = [
    U("kabag"), U("kasubbag_komdokpim", "kdp"), U("timkom", "nanda"), U("timkom", "agus"),
    U("kasubbag_protokol", "ksp", { can_sahkan_naskah: true }), U("staf", "rina", { can_sahkan_naskah: true }),
    U("timkom", "mati", { disabled: true }),
  ];
  const ag = (o: object) => ({ id: Math.random(), alur: "disetujui", jenisKegiatan: "Sambutan", tanggal: "2026-10-07", ...o });
  const siapa = (d: any[]) => Object.fromEntries(d.map((x) => [x.user.username, x.butir.map((b: any) => b.tugas)]));
  it("menentukan pemegang tahap", () => {
    const j = [
      ag({ namaAcara: "A", sambutanFile: "f", sambutanStatus: "telaah", sambutanPenyusun: "nanda" }),
      ag({ namaAcara: "B", sambutanFile: "f", sambutanStatus: "diajukan", sambutanPenyusun: "agus" }),
      ag({ namaAcara: "C", sambutanFile: "f", sambutanStatus: "perbaikan", sambutanPenyusun: "nanda" }),
      ag({ namaAcara: "D" }),                                            // belum ada penyusun
      ag({ namaAcara: "E", sambutanPenyusun: "agus" }),                  // ditunjuk, belum unggah
    ];
    expect(siapa(daftarPengingatNaskah(j, users, H))).toEqual({
      kdp: ["telaah", "tunjuk"],
      kabag: ["periksa"], ksp: ["periksa"],       // pengesah pengganti Kasubbag; staf lama tidak
      nanda: ["susun"], agus: ["susun"],
    });
  });
  it("melewatkan yang sah, naskah lama, bukan sambutan, terlalu jauh, sudah lewat, akun nonaktif", () => {
    const j = [
      ag({ sambutanFile: "f", sambutanSah: true }),
      ag({ sambutanFile: "f" }),                                          // lama
      ag({ jenisKegiatan: "Menghadiri" }),
      ag({ tanggal: "2026-10-09" }),                                     // H-3
      ag({ tanggal: "2026-10-05" }),
      ag({ sambutanPenyusun: "mati" }),
      ag({ alur: "menunggu_kabag" }),
    ];
    expect(daftarPengingatNaskah(j, users, H)).toEqual([]);
  });
  it("penyusun tidak diingatkan memeriksa naskahnya sendiri", () => {
    const j = [ag({ sambutanFile: "f", sambutanStatus: "diajukan", sambutanPenyusun: "ksp" })];
    expect(siapa(daftarPengingatNaskah(j, users, H))).toEqual({ kabag: ["periksa"] });
  });
  it("jenis kegiatan bersambutan", () => {
    expect(perluNaskah({ jenisKegiatan: "Sambutan membuka acara" })).toBe(true);
    expect(perluNaskah({ jenisKegiatan: "Pengarahan" })).toBe(false);
  });
});
