/**
 * MonitorWA — meteran dan arsip WA keluar (keputusan Kabag, Oktober 2026).
 *
 * Untuk Admin RK, Kasubbag Protokol, Kabag (+PLH), dan superadmin. Data dari
 * /api/whatsapp?op=monitor_wa (api/_monitorwa.js); peladen yang menentukan
 * lingkup: Admin RK hanya melihat WA ke pihak luar (pemohon audiensi dan
 * peminjam ruangan), yang lain melihat semua. Nomor selalu disamarkan.
 *
 * Prop `ambil(url, opsi)` → Promise<Response> yang membawa token sesi:
 * sesiFetch di aplikasi utama, adminFetch di konsol superadmin.
 */
import React, { useCallback, useEffect, useState } from "react";
import BukuPejabat, { SaklarDisposisi } from "./BukuPejabat.jsx";

const NAVY = "#0A1628";
const JENIS = {
  tamu_tanda_terima: "Tanda terima permohonan audiensi",
  tamu_keputusan_approved: "Audiensi disetujui",
  tamu_keputusan_rejected: "Audiensi ditolak",
  tamu_keputusan_disposed: "Audiensi didisposisikan",
  tamu_jadwal_diubah: "Jadwal audiensi diubah",
  tamu_kirim_ulang: "Kirim ulang ke pemohon",
  tamu_mendesak: "Permohonan tamu mendesak (internal)",
  tamu_disetujui_ajudan: "Audiensi disetujui (ke ajudan)",
  ruangan_tanda_terima: "Tanda terima peminjaman ruangan",
  ruangan_keputusan_approved: "Peminjaman ruangan disetujui",
  ruangan_keputusan_rejected: "Peminjaman ruangan ditolak",
  ruangan_keputusan_cancelled: "Peminjaman ruangan dibatalkan",
  ruangan_batal_ditolak: "Pembatalan ruangan ditolak",
  ruangan_pengajuan_baru: "Pengajuan ruangan baru (internal)",
  ruangan_minta_batal: "Permintaan batal ruangan (internal)",
  ruangan_survei: "Survei kepuasan ruangan",
  rekap_pagi_ajudan: "Rekap pagi ajudan",
  pengingat_naskah: "Pengingat naskah sambutan",
  pengingat_evaluasi: "Pengingat evaluasi kegiatan",
  rekap_ajudan_besok: "Rekap ajudan untuk besok",
  briefing_pimpinan: "Briefing pimpinan",
  ringkasan_sore: "Ringkasan sore",
  otp: "Kode OTP (isi tidak disimpan)",
  newsroom_review: "Draft berita untuk ditinjau",
  newsroom_revisi: "Draft berita perlu revisi",
  broadcast: "Pengumuman",
  penugasan: "Penugasan",
  kabar_lapangan: "Kabar lapangan",
  konfirmasi_kehadiran: "Konfirmasi kehadiran pimpinan",
  disposisi_penunjukan: "Penunjukan mewakili pimpinan (otomatis)",
  disposisi_pembatalan: "Pembatalan penunjukan (otomatis)",
  disposisi_acara_batal: "Kegiatan dibatalkan, ke pejabat yang mewakili (otomatis)",
  grup_agenda_pagi: "Agenda pagi ke grup",
  grup_agenda_uji: "Agenda ke grup (uji)",
};
const labelJenis = (j) => JENIS[j] || String(j || "-").replace(/_/g, " ");

/** Status kiriman → [label, warna]. */
function statusKiriman(r) {
  if (!r.berhasil) return ["❌ Gagal", "#DC2626"];
  const st = String(r.state || "").toLowerCase(), sk = String(r.status_kirim || "").toLowerCase();
  if (["read", "dibaca"].includes(st)) return ["✓✓ Dibaca", "#2563EB"];
  if (["delivered", "received", "diterima"].includes(st)) return ["✓✓ Sampai di HP", "#059669"];
  if (st === "0") return ["⚠️ Tidak sampai (dibatasi WhatsApp)", "#D97706"];
  if (sk === "sent") return ["✓ Terkirim", "#059669"];
  if (["pending", "processing", "waiting", "diterima", ""].includes(sk)) return ["⏳ Diterima Fonnte", "#64748B"];
  return [sk, "#64748B"];
}

const waktu = (t) => t ? new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

/**
 * Agenda pimpinan hari ini → satu grup WhatsApp, otomatis 07.30 WITA
 * (api/_grupPagi.js). Hanya untuk Kabag, Kasubbag Protokol, superadmin.
 */
// Sama dengan JAM_PILIHAN di api/_grupPagi.js (setiap jam punya cron di vercel.json).
const JAM_GRUP = ["05:00", "05:30", "06:00", "06:30", "07:00", "07:30"];
const JAM_GRUP_BAWAAN = "06:30";
const jamTitik = (j) => String(j || JAM_GRUP_BAWAAN).replace(":", ".");

function PanelGrupWA({ ambil, showT, kotak }) {
  const [setelan, setSetelan] = useState(null);
  const [jam, setJam] = useState(JAM_GRUP_BAWAAN);
  const [daftar, setDaftar] = useState(null);
  const [pilih, setPilih] = useState("");
  const [sibuk, setSibuk] = useState("");
  const [galat, setGalat] = useState("");

  const panggil = useCallback(async (op, body) => {
    const r = await ambil("/api/whatsapp?op=" + op, body === undefined ? undefined
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Gagal (HTTP " + r.status + ")");
    return d;
  }, [ambil]);

  useEffect(() => {
    panggil("wa_grup").then((d) => {
      setSetelan(d.setelan || { aktif: false }); setDaftar(d.daftar || null);
      setPilih((d.setelan && d.setelan.id) || "");
      setJam((d.setelan && JAM_GRUP.includes(d.setelan.jam) && d.setelan.jam) || JAM_GRUP_BAWAAN);
    }).catch((e) => setGalat(e.message));
  }, [panggil]);

  const jalan = async (kode, kerja, sukses) => {
    setSibuk(kode); setGalat("");
    try { await kerja(); if (sukses && showT) showT(sukses); }
    catch (e) { setGalat(e.message); }
    finally { setSibuk(""); }
  };
  const grup = (daftar && daftar.grup) || [];
  const namaDari = (id) => (grup.find((g) => g.id === id) || {}).nama || (setelan && setelan.id === id ? setelan.nama : "") || id;
  const simpan = (aktif) => jalan("simpan", async () => {
    const d = await panggil("wa_grup_simpan", { id: pilih, nama: namaDari(pilih), aktif, jam });
    setSetelan(d.setelan);
  }, !aktif ? "Kirim otomatis dimatikan" : setelan?.aktif ? "✅ Perubahan disimpan" : "✅ Kirim otomatis diaktifkan");
  const tombol = (warna, aktifkan = true) => ({
    padding: "8px 12px", borderRadius: 9, border: warna ? "none" : "1.5px solid #CBD5E1",
    background: aktifkan ? (warna || "white") : "#CBD5E1", color: warna ? "white" : "#334155",
    fontWeight: 700, fontSize: 12.5, cursor: aktifkan ? "pointer" : "not-allowed",
  });
  const jamTersimpan = (setelan && JAM_GRUP.includes(setelan.jam) && setelan.jam) || JAM_GRUP_BAWAAN;
  const berubah = setelan && (pilih !== (setelan.id || "") || jam !== jamTersimpan);

  return (
    <div style={{ ...kotak }}>
      <div style={{ fontSize: 14.5, fontWeight: 800, color: NAVY }}>📣 Agenda pagi ke grup WhatsApp</div>
      <div style={{ fontSize: 12.5, color: "#475569", marginTop: 4, lineHeight: 1.6 }}>
        Setiap pagi pada jam yang dipilih (bawaan 06.30 WITA), isi <b>Rekap WA Hari Ini</b> dikirim otomatis ke satu grup (agenda yang disembunyikan dari Rekap WA tidak ikut).
        Jadwal server dapat meleset hingga sekitar 1 jam.
        Nomor WA yang tersambung ke Fonnte harus menjadi anggota grup (admin bila grup hanya mengizinkan admin mengirim).
        Hari tanpa agenda dilewati.
      </div>
      {setelan && (
        <div style={{ fontSize: 13, marginTop: 8, fontWeight: 700, color: setelan.aktif ? "#15803D" : "#64748B" }}>
          {setelan.aktif ? "🟢 Aktif → " + (setelan.nama || setelan.id) + " · pukul " + jamTitik(jamTersimpan) + " WITA" : "⚪ Belum aktif" + (setelan.id ? " (grup tersimpan: " + (setelan.nama || setelan.id) + ")" : "")}
        </div>
      )}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8, alignItems: "center" }}>
        <select value={pilih} onChange={(e) => setPilih(e.target.value)} style={{ flex: 1, minWidth: 200, padding: "8px 10px", borderRadius: 9, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", background: "white" }}>
          <option value="">{grup.length ? "— Pilih grup —" : "— Ambil daftar grup dulu —"}</option>
          {setelan && setelan.id && !grup.some((g) => g.id === setelan.id) && <option value={setelan.id}>{setelan.nama || setelan.id}</option>}
          {grup.map((g) => <option key={g.id} value={g.id}>{g.nama || g.id}</option>)}
        </select>
        <button onClick={() => jalan("daftar", async () => { const d = await panggil("wa_grup_segarkan", {}); setDaftar(d.daftar); },
          null)} disabled={!!sibuk} style={tombol("")}>{sibuk === "daftar" ? "Mengambil…" : "↻ Ambil daftar grup"}</button>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, fontSize: 13, color: "#334155" }}>
        <span style={{ fontWeight: 700 }}>Jam kirim</span>
        <select value={jam} onChange={(e) => setJam(e.target.value)} style={{ padding: "7px 10px", borderRadius: 9, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", background: "white" }}>
          {JAM_GRUP.map((j) => <option key={j} value={j}>{jamTitik(j)} WITA{j === JAM_GRUP_BAWAAN ? " (bawaan)" : ""}</option>)}
        </select>
      </div>
      {daftar && <div style={{ fontSize: 11.5, color: "#94A3B8", marginTop: 4 }}>{grup.length} grup · diperbarui {waktu(daftar.diperbarui_pada)}{daftar.catatan ? " · " + daftar.catatan : ""}</div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
        {(!setelan?.aktif || berubah) && <button onClick={() => simpan(true)} disabled={!pilih || !!sibuk} style={tombol("#16A34A", !!pilih)}>{sibuk === "simpan" ? "Menyimpan…" : setelan?.aktif ? "💾 Simpan perubahan" : "✅ Aktifkan kirim otomatis"}</button>}
        {setelan?.aktif && !berubah && <button onClick={() => simpan(false)} disabled={!!sibuk} style={tombol("")}>⏸ Matikan</button>}
        <button onClick={() => {
          if (!setelan?.id || pilih !== setelan.id) { setGalat("Simpan grup tujuan dulu (tombol Aktifkan), baru kirim uji."); return; }
          if (!window.confirm("Kirim agenda hari ini ke grup \"" + (setelan.nama || setelan.id) + "\" sekarang? Pesan diberi tanda uji coba.")) return;
          jalan("uji", () => panggil("wa_grup_uji", {}), "✅ Pesan uji terkirim ke grup");
        }} disabled={!!sibuk} style={tombol(NAVY)}>{sibuk === "uji" ? "Mengirim…" : "🧪 Kirim uji sekarang"}</button>
      </div>
      {galat && <div style={{ fontSize: 12.5, color: "#B91C1C", marginTop: 8 }}>{galat}</div>}
    </div>
  );
}

export default function MonitorWA({ ambil, isMobile, showT }) {
  const [saring, setSaring] = useState("semua");
  const [q, setQ] = useState("");
  const [cari, setCari] = useState("");
  const [data, setData] = useState(null);
  const [arsip, setArsip] = useState([]);
  const [hal, setHal] = useState(0);
  const [galat, setGalat] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [buka, setBuka] = useState(null);
  const [sibuk, setSibuk] = useState(null);

  const muat = useCallback(async (halaman = 0, segarkan = false) => {
    setMemuat(true); setGalat("");
    try {
      const p = new URLSearchParams({ op: "monitor_wa", saring, hal: String(halaman) });
      if (cari) p.set("q", cari);
      if (segarkan) p.set("segarkan", "1");
      const r = await ambil("/api/whatsapp?" + p.toString());
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal memuat (HTTP " + r.status + ")");
      // Balasan yang tidak lengkap tidak boleh merobohkan seluruh layar.
      const arsipBaru = Array.isArray(d && d.arsip) ? d.arsip : [];
      setData(d || {}); setHal(halaman);
      setArsip((lama) => (halaman === 0 ? arsipBaru : [...(lama || []), ...arsipBaru]));
    } catch (e) { setGalat(e.message); }
    finally { setMemuat(false); }
  }, [ambil, saring, cari]);

  useEffect(() => { muat(0); }, [muat]);

  const kirimUlang = async (r) => {
    const id = String(r.rujukan || "").replace(/^tamu:/, "");
    if (!id) return;
    setSibuk(r.id);
    try {
      const kirim = async (pratinjau) => {
        const x = await ambil("/api/guest?action=kirim_ulang_wa", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, pratinjau }),
        });
        const d = await x.json().catch(() => ({}));
        if (!x.ok) throw new Error(d.error || "Gagal (HTTP " + x.status + ")");
        return d;
      };
      const pr = await kirim(true);
      if (pr.kuotaHabis) throw new Error("Sudah 3 kali dikirim ulang hari ini untuk permohonan ini.");
      if (pr.tungguMenit) throw new Error("Baru saja dikirim ulang. Coba lagi dalam " + pr.tungguMenit + " menit.");
      if (!window.confirm("Kirim ulang pemberitahuan terbaru kepada " + (r.nama_penerima || "pemohon") + "?\n\n" + String(pr.pesan || "").slice(0, 400))) return;
      await kirim(false);
      showT && showT("✅ Pemberitahuan dikirim ulang ke pemohon");
      muat(0);
    } catch (e) { showT ? showT("❌ " + e.message) : alert(e.message); }
    finally { setSibuk(null); }
  };

  // Kirim ulang semua WA yang gagal karena perangkat Fonnte terputus (48 jam
  // terakhir); peladen mengirim paling banyak 10 per ketukan dan menolak bila
  // perangkat masih terputus.
  const kirimUlangSemua = async () => {
    const n = data?.ulang?.jumlah || 0;
    if (!n || !window.confirm("Kirim ulang " + n + " WA yang gagal karena perangkat terputus?\n\nIsi pesannya sama persis dengan aslinya. Pastikan kabarnya masih relevan.")) return;
    setSibuk("ulang");
    try {
      let total = 0, gagal = 0, sisa = n;
      while (sisa > 0) {
        const x = await ambil("/api/whatsapp?op=wa_kirim_ulang_gagal", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const d = await x.json().catch(() => ({}));
        if (!x.ok) throw new Error(d.error || "Gagal (HTTP " + x.status + ")");
        total += d.terkirim || 0; gagal += d.gagal || 0;
        if ((d.terkirim || 0) + (d.gagal || 0) === 0) break;
        sisa = d.sisa || 0;
      }
      showT && showT(gagal ? "⚠️ " + total + " terkirim ulang, " + gagal + " masih gagal" : "✅ " + total + " WA terkirim ulang");
      muat(0);
    } catch (e) { showT ? showT("❌ " + e.message) : alert(e.message); }
    finally { setSibuk(null); }
  };

  const perangkat = data?.perangkat;
  const putus = perangkat?.status === "terputus";
  const kotak = { background: "white", border: "1px solid #E2E8F0", borderRadius: 12, padding: isMobile ? "12px 14px" : "14px 18px", marginBottom: 12 };
  const chip = (k, l) => (
    <button key={k} onClick={() => setSaring(k)} style={{
      padding: "6px 12px", borderRadius: 999, border: "1.5px solid " + (saring === k ? NAVY : "#CBD5E1"),
      background: saring === k ? NAVY : "white", color: saring === k ? "white" : "#475569", fontSize: 12.5, fontWeight: 700, cursor: "pointer",
    }}>{l}</button>
  );
  const angka = (judul, v) => (
    <div style={{ ...kotak, marginBottom: 0, flex: 1, minWidth: isMobile ? "30%" : 150 }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: 0.5 }}>{judul}</div>
      <div style={{ fontSize: isMobile ? 20 : 24, fontWeight: 800, color: NAVY }}>{(v?.ok || 0) + (v?.gagal || 0)}</div>
      <div style={{ fontSize: 12, color: "#64748B" }}>✓ {v?.ok || 0} · <span style={{ color: v?.gagal ? "#DC2626" : "#64748B" }}>✗ {v?.gagal || 0}</span></div>
    </div>
  );

  const kartuPerangkat = (pr, nama, tombol) => {
    const pt = pr.status === "terputus";
    return (
      <div style={{ ...kotak, background: pt ? "#FEF2F2" : "#F0FDF4", borderColor: pt ? "#FECACA" : "#BBF7D0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: pt ? "#B91C1C" : "#15803D", flex: 1, minWidth: 200 }}>
            {pt ? "⚠️ " + nama + " TERPUTUS — WA tidak akan terkirim" : pr.status === "tersambung" ? "🟢 " + nama + " tersambung" : nama + ": status belum diketahui"}
          </div>
          {tombol && <button onClick={() => muat(0, true)} disabled={memuat} style={{ border: "1.5px solid #CBD5E1", background: "white", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>↻ Periksa sekarang</button>}
        </div>
        <div style={{ fontSize: 12.5, color: "#475569", marginTop: 4, lineHeight: 1.6 }}>
          {pr.nomor && <>Nomor: <b>{String(pr.nomor)}</b> · </>}
          {pr.kuota !== null && pr.kuota !== undefined && <>Sisa kuota: <b>{String(pr.kuota)}</b> · </>}
          {pr.kedaluwarsa && <>Masa aktif: <b>{String(pr.kedaluwarsa)}</b> · </>}
          {pr.paket && <>Paket: {String(pr.paket)} · </>}
          {pr.diperbarui_pada && <>diperiksa {waktu(pr.diperbarui_pada)}</>}
          {pr.galat && <div style={{ color: "#B45309" }}>{pr.galat}</div>}
          {pt && <div style={{ marginTop: 4, color: "#991B1B" }}>Sambungkan ulang: buka dasbor fonnte.com → Device → Connect, lalu pindai kode QR dengan WhatsApp di HP nomor tersebut.</div>}
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: isMobile ? "12px" : "20px 24px", fontFamily: "var(--font-sans)", maxWidth: 980 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: isMobile ? 19 : 22, fontWeight: 800, color: NAVY }}>📊 Monitor WA</div>
        <div style={{ fontSize: 13, color: "#64748B" }}>
          Meteran dan arsip WhatsApp yang dikirim aplikasi
          {data?.lingkup === "eksternal" ? " · menampilkan WA ke pemohon audiensi dan peminjam ruangan" : data ? " · semua WA" : ""}
        </div>
      </div>

      {galat && <div style={{ ...kotak, background: "#FEF2F2", borderColor: "#FECACA", color: "#991B1B", fontSize: 13 }}>{galat}</div>}

      {perangkat && kartuPerangkat(perangkat, "Perangkat WhatsApp", true)}
      {data?.perangkatDisposisi && kartuPerangkat(data.perangkatDisposisi, "Perangkat WA khusus disposisi", false)}
      {data?.lingkup === "eksternal" && <SaklarDisposisi ambil={ambil} showT={showT} kotak={kotak} />}

      {data?.lingkup === "semua" && <PanelGrupWA ambil={ambil} showT={showT} kotak={kotak} />}
      {data?.lingkup === "semua" && <BukuPejabat ambil={ambil} showT={showT} kotak={kotak} isMobile={isMobile} />}

      {data?.ulang?.jumlah > 0 && (
        <div style={{ ...kotak, background: "#FFFBEB", borderColor: "#FDE68A" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#92400E" }}>🔁 {data.ulang.jumlah} WA gagal karena perangkat terputus (48 jam terakhir)</div>
          <div style={{ fontSize: 12.5, color: "#78350F", marginTop: 4, lineHeight: 1.6 }}>
            {(data.ulang.contoh || []).map((c, i) => <div key={i}>{waktu(c.waktu)} · {labelJenis(c.jenis)} · {c.nama_penerima || c.nomor}</div>)}
            {data.ulang.jumlah > (data.ulang.contoh || []).length && <div>dan {data.ulang.jumlah - (data.ulang.contoh || []).length} lainnya</div>}
          </div>
          <button onClick={kirimUlangSemua} disabled={sibuk === "ulang" || putus} style={{ marginTop: 8, padding: "9px 14px", borderRadius: 9, border: "none", background: putus ? "#CBD5E1" : "#D97706", color: "white", fontWeight: 800, fontSize: 13, cursor: putus ? "not-allowed" : "pointer" }}>
            {sibuk === "ulang" ? "Mengirim ulang…" : putus ? "Sambungkan perangkat dulu" : "🔁 Kirim ulang semua"}
          </button>
        </div>
      )}

      {data && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          {angka("Hari ini", data.ringkas?.hari)}
          {angka("7 hari", data.ringkas?.minggu)}
          {angka("30 hari", data.ringkas?.bulan)}
        </div>
      )}

      {data?.perJenis?.length > 0 && (
        <details style={{ ...kotak }}>
          <summary style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 800, color: NAVY }}>Rincian per jenis pesan (30 hari)</summary>
          <div style={{ marginTop: 8 }}>
            {data.perJenis.map((j) => (
              <div key={j.jenis} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "5px 0", borderTop: "1px solid #F1F5F9", fontSize: 13 }}>
                <span style={{ color: "#334155" }}>{labelJenis(j.jenis)}</span>
                <span style={{ whiteSpace: "nowrap", color: "#64748B" }}>{j.ok + j.gagal}{j.gagal ? <span style={{ color: "#DC2626" }}> · {j.gagal} gagal</span> : ""}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        {chip("semua", "Semua")}{chip("gagal", "❌ Gagal")}{chip("tamu", "Tamu")}{chip("ruangan", "Ruangan")}
        {data?.lingkup === "semua" && chip("internal", "Internal")}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); setCari(q.trim()); }} style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama penerima, jenis, atau kode…"
          style={{ flex: 1, padding: "9px 12px", borderRadius: 9, border: "1.5px solid #E2E8F0", fontSize: 14, fontFamily: "inherit" }} />
        <button type="submit" style={{ padding: "0 14px", borderRadius: 9, border: "none", background: NAVY, color: "white", fontWeight: 700, cursor: "pointer" }}>Cari</button>
      </form>

      {!data && !galat && <div style={{ color: "#94A3B8", fontSize: 13, padding: 20, textAlign: "center" }}>Memuat…</div>}
      {data && arsip.length === 0 && <div style={{ ...kotak, color: "#94A3B8", fontSize: 13, textAlign: "center" }}>Belum ada WA pada saringan ini.</div>}

      {arsip.map((r) => {
        const [lbl, warna] = statusKiriman(r);
        const terbuka = buka === r.id;
        const tamuId = /^tamu:/.test(String(r.rujukan || ""));
        return (
          <div key={r.id} style={{ ...kotak, padding: 0, overflow: "hidden", borderColor: r.berhasil ? "#E2E8F0" : "#FECACA" }}>
            <button onClick={() => setBuka(terbuka ? null : r.id)} style={{ width: "100%", textAlign: "left", background: "transparent", border: "none", padding: isMobile ? "10px 12px" : "11px 16px", cursor: "pointer", fontFamily: "inherit" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: "#1E293B" }}>{r.nama_penerima || r.peran || "Penerima"}{r.nomor ? <span style={{ fontWeight: 500, color: "#94A3B8" }}> · {r.nomor}</span> : null}</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: warna, whiteSpace: "nowrap" }}>{lbl}</span>
              </div>
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>{waktu(r.waktu)} · {labelJenis(r.jenis)}{r.rujukan ? " · " + r.rujukan : ""}</div>
            </button>
            {terbuka && (
              <div style={{ borderTop: "1px solid #F1F5F9", padding: isMobile ? "10px 12px" : "12px 16px", background: "#F8FAFC" }}>
                {!r.berhasil && r.catatan && <div style={{ fontSize: 12.5, color: "#B91C1C", marginBottom: 8 }}>Alasan gagal: {r.catatan}</div>}
                {r.isi
                  ? <div style={{ whiteSpace: "pre-wrap", fontSize: 12.5, lineHeight: 1.55, color: "#1E293B", background: "white", border: "1px solid #E2E8F0", borderRadius: 8, padding: "9px 11px", maxHeight: 260, overflowY: "auto" }}>{r.isi}</div>
                  : <div style={{ fontSize: 12.5, color: "#94A3B8" }}>{r.jenis === "otp" ? "Isi pesan OTP tidak disimpan." : "Isi pesan tidak tersimpan (pesan lama atau sudah lewat " + (data?.masaArsipHari || 90) + " hari)."}</div>}
                <div style={{ fontSize: 11.5, color: "#94A3B8", marginTop: 6 }}>
                  Status Fonnte: {r.status_kirim || "-"}{r.state ? " · state " + r.state : ""}{r.diperbarui_pada ? " · diperbarui " + waktu(r.diperbarui_pada) : ""}
                </div>
                {tamuId && (
                  <button onClick={() => kirimUlang(r)} disabled={sibuk === r.id} style={{ marginTop: 8, padding: "8px 12px", borderRadius: 9, border: "none", background: "#16A34A", color: "white", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                    {sibuk === r.id ? "Menyiapkan…" : "🔁 Kirim ulang pemberitahuan terbaru"}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {data?.lanjut && (
        <button onClick={() => muat(hal + 1)} disabled={memuat} style={{ width: "100%", padding: 11, borderRadius: 10, border: "1.5px dashed #CBD5E1", background: "white", color: "#475569", fontWeight: 700, cursor: "pointer" }}>
          {memuat ? "Memuat…" : "Muat lagi"}
        </button>
      )}

      {data?.webhook && (
        <details style={{ ...kotak, marginTop: 16 }}>
          <summary style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 800, color: NAVY }}>⚙️ Sambungan status dari Fonnte (sekali atur)</summary>
          <div style={{ fontSize: 12.5, color: "#475569", lineHeight: 1.6, marginTop: 8 }}>
            Supaya status <b>terkirim / sampai di HP / dibaca</b> dan <b>perangkat terputus</b> masuk otomatis, isikan dua alamat berikut di pengaturan perangkat pada dasbor fonnte.com, lalu aktifkan <b>Auto Read</b>. Alamat ini rahasia; jangan dibagikan.
            {data.webhook.perangkatDisposisi && <div style={{ marginTop: 6, color: "#92400E" }}>
              Ada <b>dua perangkat</b>. Pada perangkat utama isikan alamat 1 dan 2. Pada perangkat khusus disposisi isikan alamat 1 dan 3.
              Tanpa alamat 1, WA disposisi selamanya berstatus "diterima Fonnte" walaupun sudah sampai.
            </div>}
            {[["1. Webhook status pesan (update message status)", data.webhook.status], ["2. Webhook status perangkat utama (device status / connect)", data.webhook.perangkat],
              ...(data.webhook.perangkatDisposisi ? [["3. Webhook status perangkat khusus disposisi", data.webhook.perangkatDisposisi]] : [])].map(([j, url]) => (
              <div key={j} style={{ marginTop: 8 }}>
                <div style={{ fontWeight: 700 }}>{j}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input readOnly value={url} onFocus={(e) => e.target.select()} style={{ flex: 1, padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12, fontFamily: "monospace" }} />
                  <button onClick={() => { navigator.clipboard?.writeText(url); showT && showT("Alamat disalin"); }} style={{ padding: "0 10px", borderRadius: 8, border: "1px solid #CBD5E1", background: "white", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Salin</button>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      <div style={{ fontSize: 11.5, color: "#94A3B8", marginTop: 12, lineHeight: 1.6 }}>
        "Diterima Fonnte" berarti pesan sudah masuk antrean pengiriman; status sampai di HP dan dibaca muncul bila sambungan status dari Fonnte sudah diatur. Nomor, nama, dan isi pesan dihapus otomatis sesudah {data?.masaArsipHari || 90} hari.
      </div>
    </div>
  );
}
