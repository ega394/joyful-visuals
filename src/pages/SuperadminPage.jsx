// ============================================================
//  SuperadminPage.jsx — Halaman Super Administrator
//  Akses: domain/superadmin. Semua data lewat peladen (api/_data.mjs), yang
//  memeriksa peran superadmin dan mencatat tindakannya ke audit_log.
//
//  Fitur:
//   1. Manajemen User (CRUD, ubah role, reset password, force logout)
//   2. Manajemen Data (jadwal, tamu, pending_regs)
//   3. Backup & Restore (ZIP: DB + Storage) + Reset Storage — otorisasi ganda Kabag & Kasubbag Protokol
//   4. Audit Log (siapa-melakukan-apa)
//   5. Buku Pejabat (jabatan, nama, dan nomor WA pejabat yang dapat mewakili pimpinan)
//   6. Notifikasi & WA (pemakaian WA per jenis, status push per pengguna)
//   7. System Info (counts, koneksi, env masked)
// ============================================================

import React, { useState, useEffect, useCallback } from "react";
import JSZip from "jszip";
import PlhManagement from "../components/PlhManagement.jsx";
import BukuPejabat from "../components/BukuPejabat.jsx";
import StrukturOrganisasi from "../components/StrukturOrganisasi.jsx";
import { aturKasubbagGabungan, kasubbagGabungan } from "../lib/plh.js";
import { adminFetch, simpanTokenSesi, clearAdminToken } from "../roomAuth";
import { mintaPublik, mintaSebagai, pulihkanSesi } from "../lib/dataPeladen.js";
import { imporSegar } from "../lib/imporSegar.js";
const MonitorWA = React.lazy(() => imporSegar(() => import("../components/MonitorWA.jsx")));

const SUPA_URL = import.meta.env.VITE_SUPABASE_URL || "";

const ROLES = [
  "superadmin",
  "kabag", "kasubbag_protokol", "kasubbag_komdokpim",
  "admin_rk", "admin_undangan",
  "staf", "pramu_tamu", "timkom",
  "ajudan_walikota", "ajudan_wakilwalikota",
  "walikota", "wakilwalikota",
  "mitra_kerja", "walpri",
  "sespri_walikota", "sespri_wakilwalikota", "sekretaris_sekda",
];

// ──────────────────────────────────────────────────────────────
//  HELPERS
// ──────────────────────────────────────────────────────────────
const saAudit = (user, action, detail) => mintaSebagai(user, "sa_audit", { isi: { action, detail } })
  .catch((e) => console.warn("[audit] gagal:", e.message));
const fetchUsers = async (user) => (await mintaSebagai(user, "data_pengguna")).daftar;
/** Ubah akun. Bila mengenai akun sendiri, peladen mengganti token sesi ini. */
async function simpanAkun(user, isi) {
  const d = await mintaSebagai(user, "akun_simpan", { isi });
  if (d.token) simpanTokenSesi(user.username, d.token, d.ttl_ms);
  return d;
}
/** Baris sebuah tabel, berhalaman, paling banyak `batas` baris (null = semua). */
async function ambilTabel(user, t, params = {}, batas = null) {
  const baris = []; let total = null;
  for (;;) {
    const sisa = batas === null ? 400 : Math.min(400, batas - baris.length);
    const d = await mintaSebagai(user, "sa_tabel", { params: { t, ...params, limit: sisa, offset: baris.length } });
    if (d.total !== null) total = d.total;
    baris.push(...d.baris);
    if (!d.baris.length || (total !== null && baris.length >= total) || (batas !== null && baris.length >= batas)) break;
    if (baris.length > 200000) throw new Error("berhenti pada 200.000 baris");
  }
  return { baris, total };
}
const countTable = async (user, t) => {
  try { return (await mintaSebagai(user, "sa_tabel", { params: { t, limit: 1 } })).total ?? 0; } catch { return 0; }
};

// ──────────────────────────────────────────────────────────────
//  STYLES (inline tokens)
// ──────────────────────────────────────────────────────────────
const C = {
  bg: "#0F172A", card: "#FFFFFF", text: "#0F172A", muted: "#64748B",
  border: "#E2E8F0", primary: "#1E40AF", danger: "#B91C1C", warn: "#B45309",
  ok: "#047857", soft: "#F8FAFC",
};
const btn = (variant = "primary") => ({
  padding: "8px 14px", borderRadius: 8, border: "1px solid",
  cursor: "pointer", fontWeight: 700, fontSize: 13,
  ...(variant === "primary" ? { background: C.primary, color: "white", borderColor: C.primary } :
      variant === "danger"  ? { background: "white",   color: C.danger,  borderColor: C.danger } :
      variant === "warn"    ? { background: "white",   color: C.warn,    borderColor: C.warn } :
      variant === "ok"      ? { background: C.ok,      color: "white",   borderColor: C.ok } :
                              { background: "white",   color: C.text,    borderColor: C.border }),
});
const inp = { padding: "9px 12px", borderRadius: 8, border: "1px solid " + C.border, fontSize: 14, width: "100%", boxSizing: "border-box" };
const th  = { textAlign: "left", padding: "10px 12px", fontSize: 12, fontWeight: 700, color: C.muted, borderBottom: "2px solid " + C.border, background: C.soft };
const td  = { padding: "10px 12px", fontSize: 13, borderBottom: "1px solid " + C.border, verticalAlign: "top" };

// ──────────────────────────────────────────────────────────────
//  MAIN
// ──────────────────────────────────────────────────────────────
export default function SuperadminPage() {
  const [phase, setPhase] = useState("login"); // login | dashboard
  const [un, setUn] = useState("");
  const [pw, setPw] = useState("");
  const [user, setUser] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("users");
  const [toast, setToast] = useState(null);

  // Struktur organisasi aktif → label & pilihan PLH di konsol ikut menyesuaikan.
  const [, setModeStruktur] = useState(null);
  useEffect(() => {
    if (phase !== "dashboard") return;
    fetch("/api/room-booking?op=data_mode")
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then((d) => {
        const baru = d.mode === "bagian_umum";
        aturKasubbagGabungan(baru); setModeStruktur(baru);
      }).catch(() => {});
  }, [phase, tab]);

  const T = useCallback((msg, kind = "ok") => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 2800);
  }, []);

  // ── Restore session (max 30 menit) ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem("jp_sa_session");
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s.username || (Date.now() - s.at) > 30 * 60 * 1000) {
        localStorage.removeItem("jp_sa_session"); return;
      }
      pulihkanSesi({ username: s.username }).then(({ pengguna: u }) => {
        if (u.role === "superadmin") { setUser(u); setPhase("dashboard"); }
        else localStorage.removeItem("jp_sa_session");
      }).catch((e) => {
        if (e.status === 401) localStorage.removeItem("jp_sa_session");
        else setErr(e.message);
      });
    } catch {}
  }, []);

  const submitLogin = async () => {
    setErr(""); setBusy(true);
    try {
      const d = await mintaPublik("akun_masuk", { isi: { username: un, password: pw, konsol: true } });
      simpanTokenSesi(d.pengguna.username, d.token, d.ttl_ms);
      try { localStorage.setItem("jp_sa_session", JSON.stringify({ username: d.pengguna.username, at: Date.now() })); } catch {}
      setPw(""); setUser(d.pengguna); setPhase("dashboard");
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const logout = async () => {
    if (user) { await saAudit(user, "auth.logout_superadmin"); clearAdminToken(user.username); }
    try { localStorage.removeItem("jp_sa_session"); } catch {}
    try { localStorage.removeItem("jp_session"); } catch {}
    window.location.href = "/";
  };

  // ── LOGIN UI ──
  if (phase === "login") {
    return (
      <Shell title="Super Admin Login">
        <p style={{ fontSize: 13, color: C.muted, marginTop: 0 }}>
          Halaman terbatas. Hanya akun dengan role <b>superadmin</b>.
        </p>
        {err && <Banner kind="error">{err}</Banner>}
        <label style={{ fontSize: 12, fontWeight: 700, color: C.muted }}>USERNAME</label>
        <input style={inp} value={un} onChange={e => setUn(e.target.value)} autoFocus disabled={busy}
               onKeyDown={e => e.key === "Enter" && pw && submitLogin()} />
        <div style={{ height: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 700, color: C.muted }}>PASSWORD</label>
        <input style={inp} type="password" value={pw} onChange={e => setPw(e.target.value)} disabled={busy}
               onKeyDown={e => e.key === "Enter" && un && submitLogin()} />
        <div style={{ height: 18 }} />
        <button style={{ ...btn("primary"), width: "100%", padding: "11px" }}
                onClick={submitLogin} disabled={busy || !un || !pw}>
          {busy ? "Memproses..." : "Masuk Dashboard"}
        </button>
      </Shell>
    );
  }

  // ── DASHBOARD ──
  return (
    <div style={{ minHeight: "100vh", background: C.soft }}>
      {/* Header */}
      <div style={{ background: C.bg, padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", color: "white" }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 16 }}>SUPER ADMIN — Prokopim Hibot</div>
          <div style={{ fontSize: 12, opacity: 0.7 }}>{user?.nama || user?.username} · sesi 30 menit</div>
        </div>
        <button style={{ ...btn("ghost"), color: "white", borderColor: "rgba(255,255,255,0.3)", background: "transparent" }} onClick={logout}>
          Keluar
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, padding: "0 20px", borderBottom: "1px solid " + C.border, background: "white", overflowX: "auto" }}>
        {[
          ["users",  "Users"],
          ["data",   "Data"],
          ["backup", "Backup & Restore"],
          ["audit",  "Audit Log"],
          ["plh",    "Pelaksana Harian"],
          ["struktur", "Struktur Organisasi"],
          ["buku",   "Buku Pejabat"],
          ["notif",  "Notifikasi & WA"],
          ["system", "System Info"],
        ].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
                  style={{ padding: "12px 16px", border: "none", background: "transparent", flexShrink: 0, whiteSpace: "nowrap",
                           cursor: "pointer", fontSize: 13, fontWeight: 700,
                           color: tab === k ? C.primary : C.muted,
                           borderBottom: "3px solid " + (tab === k ? C.primary : "transparent") }}>
            {l}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: 20, maxWidth: 1200, margin: "0 auto" }}>
        {tab === "users"  && <UsersTab  user={user} T={T} />}
        {tab === "data"   && <DataTab   user={user} T={T} />}
        {tab === "backup" && <BackupTab user={user} T={T} />}
        {tab === "audit"  && <AuditTab  user={user} T={T} />}
        {/* Jalur kedua penetapan PLH: dipakai bila Kabag mendadak berhalangan
            dan belum sempat menunjuk pengampu sebelum cuti. */}
        {tab === "plh"    && <PlhManagement user={user} isMobile={false} />}
        {tab === "struktur" && <StrukturOrganisasi user={user} T={T} />}
        {tab === "buku"   && <BukuTab user={user} T={T} />}
        {tab === "notif"  && <NotifTab user={user} T={T} />}
        {tab === "system" && <SystemTab user={user} T={T} />}
      </div>

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: 24, right: 24, background: toast.kind === "error" ? C.danger : toast.kind === "warn" ? C.warn : C.ok,
                      color: "white", padding: "10px 16px", borderRadius: 9, fontSize: 13, fontWeight: 700, boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
//  Shell (login/otp wrapper)
// ──────────────────────────────────────────────────────────────
function Shell({ title, children }) {
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0A1628,#1B4080)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, width: "100%", maxWidth: 420, padding: 28, boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: C.danger, marginBottom: 6 }}>SUPER ADMIN</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: C.text, marginBottom: 18 }}>{title}</div>
        {children}
      </div>
    </div>
  );
}
function Banner({ kind, children }) {
  const bg = kind === "error" ? "#FEE2E2" : kind === "warn" ? "#FEF3C7" : "#D1FAE5";
  const fg = kind === "error" ? C.danger  : kind === "warn" ? C.warn    : C.ok;
  return <div style={{ background: bg, color: fg, padding: "10px 13px", borderRadius: 8, fontSize: 13, fontWeight: 600, marginBottom: 14 }}>{children}</div>;
}

// ──────────────────────────────────────────────────────────────
//  TAB 1: USERS
// ──────────────────────────────────────────────────────────────
function UsersTab({ user, T }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);    // user object atau "new"
  const [search, setSearch] = useState("");

  const reload = async () => {
    setLoading(true);
    try { setUsers(await fetchUsers(user)); }
    catch (e) { T(e.message, "error"); }
    setLoading(false);
  };
  useEffect(() => { reload(); }, []);

  const filtered = users.filter(u => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (u.username || "").toLowerCase().includes(q)
        || (u.nama || "").toLowerCase().includes(q)
        || (u.role || "").toLowerCase().includes(q);
  });

  const onDisable = async (u) => {
    if (u.username === user.username) { T("Tidak bisa menonaktifkan akun sendiri", "warn"); return; }
    if (!confirm("Nonaktifkan akun " + u.username + "? User tidak bisa login sampai diaktifkan kembali.")) return;
    try {
      await simpanAkun(user, { username: u.username, disabled: !u.disabled });
      T(u.disabled ? "Akun diaktifkan" : "Akun dinonaktifkan");
      reload();
    } catch (e) { T(e.message, "error"); }
  };

  const onForceLogout = async (u) => {
    if (!confirm("Paksa logout " + u.username + "? Semua perangkatnya harus masuk ulang.")) return;
    try {
      await mintaSebagai(user, "akun_paksa_keluar", { isi: { username: u.username } });
      T("Sesi " + u.username + " diakhiri");
      reload();
    } catch (e) { T(e.message, "error"); }
  };

  // Cabut passkey dan tautan Google milik seseorang (mis. HP hilang). Lewat
  // peladen, karena tabelnya tertutup untuk kunci publik. Sandi tidak berubah.
  const onCabutCaraMasuk = async (u) => {
    if (!confirm("Cabut semua cara masuk tanpa sandi (sidik jari/Face ID dan akun Google) milik " + u.username + "? Sandinya tetap berlaku.")) return;
    try {
      const r = await adminFetch(user, "/api/room-booking?op=masuk_cabut", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u.username }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Gagal mencabut (HTTP " + r.status + ")");
      T("Cara masuk tanpa sandi milik " + u.username + " dicabut");
    } catch (e) { T(e.message, "error"); }
  };

  const onResetPassword = async (u) => {
    const newPw = prompt("Password baru untuk " + u.username + " (min 6 karakter):", "");
    if (!newPw) return;
    if (newPw.length < 6) { T("Password minimal 6 karakter", "error"); return; }
    try {
      await simpanAkun(user, { username: u.username, sandi: newPw, must_change_pw: true });
      T("Password direset. Semua perangkatnya harus masuk ulang dengan password baru.");
      reload();
    } catch (e) { T(e.message, "error"); }
  };

  const onDelete = async (u) => {
    if (u.username === user.username) { T("Tidak bisa menghapus akun sendiri", "warn"); return; }
    if (!confirm("HAPUS PERMANEN akun " + u.username + "?\nTindakan tidak bisa dibatalkan.")) return;
    try {
      await mintaSebagai(user, "akun_hapus", { isi: { username: u.username } });
      T("Akun dihapus");
      reload();
    } catch (e) { T(e.message, "error"); }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Manajemen User ({users.length})</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={{ ...inp, width: 220 }} placeholder="Cari username/nama/role..."
                 value={search} onChange={e => setSearch(e.target.value)} />
          <button style={btn("primary")} onClick={() => setEditing("new")}>+ Tambah User</button>
          <button style={btn("ghost")} onClick={reload}>↻</button>
        </div>
      </div>

      {loading ? <div style={{ padding: 40, textAlign: "center", color: C.muted }}>Memuat...</div> : (
        <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>Username</th>
                <th style={th}>Nama</th>
                <th style={th}>Role</th>
                <th style={th}>WhatsApp</th>
                <th style={th}>Email</th>
                <th style={th}>Status</th>
                <th style={th}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u.username} style={{ background: u.disabled ? "#FEF2F2" : "white" }}>
                  <td style={td}>
                    <div style={{ fontWeight: 700 }}>{u.username}</div>
                    {u.role === "superadmin" && <div style={{ fontSize: 11, color: C.danger, fontWeight: 700 }}>SUPER ADMIN</div>}
                  </td>
                  <td style={td}>
                    <div>{u.nama || "—"}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>{u.jabatan || ""}</div>
                  </td>
                  <td style={td}><code style={{ fontSize: 12 }}>{u.role}</code></td>
                  <td style={td}>{u.noWA || "—"}</td>
                  <td style={{ ...td, fontSize: 12, wordBreak: "break-all", maxWidth: 200 }}>{u.email || "—"}</td>
                  <td style={td}>
                    {u.disabled ? <span style={{ color: C.danger, fontWeight: 700 }}>Nonaktif</span> :
                                   <span style={{ color: C.ok,     fontWeight: 700 }}>Aktif</span>}
                    {u.must_change_pw && <div style={{ fontSize: 11, color: C.warn }}>wajib ganti pw</div>}
                  </td>
                  <td style={td}>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <button style={{ ...btn("ghost"), padding: "5px 9px", fontSize: 12 }} onClick={() => setEditing(u)}>Edit</button>
                      <button style={{ ...btn("warn"),  padding: "5px 9px", fontSize: 12 }} onClick={() => onResetPassword(u)}>Reset PW</button>
                      <button style={{ ...btn("warn"),  padding: "5px 9px", fontSize: 12 }} onClick={() => onForceLogout(u)}>Force Logout</button>
                      <button style={{ ...btn("warn"),  padding: "5px 9px", fontSize: 12 }} title="Cabut sidik jari/Face ID dan akun Google" onClick={() => onCabutCaraMasuk(u)}>Cabut Passkey/Google</button>
                      <button style={{ ...btn("ghost"), padding: "5px 9px", fontSize: 12 }} onClick={() => onDisable(u)}>{u.disabled ? "Aktifkan" : "Nonaktifkan"}</button>
                      <button style={{ ...btn("danger"),padding: "5px 9px", fontSize: 12 }} onClick={() => onDelete(u)}>Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} style={{ ...td, textAlign: "center", color: C.muted, padding: 30 }}>Tidak ada user</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && <UserEditModal user={user} target={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} T={T} />}
    </div>
  );
}

function UserEditModal({ user, target, onClose, onSaved, T }) {
  const isNew = target === "new";
  const [form, setForm] = useState(isNew
    ? { username: "", nama: "", jabatan: "", noWA: "", email: "", role: "staf", _newPw: "", disabled: false, must_change_pw: true }
    : { ...target, email: target.email || "", _newPw: "" });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!form.username.trim()) { T("Username wajib", "error"); return; }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { T("Format email tidak valid", "error"); return; }
    if (isNew && (!form._newPw || form._newPw.length < 6)) { T("Password awal minimal 6 karakter", "error"); return; }
    setSaving(true);
    try {
      const username = form.username.toLowerCase().trim();
      const isi = {
        username, nama: form.nama || "", jabatan: form.jabatan || "", noWA: form.noWA || "", email: form.email || "",
        role: form.role, disabled: !!form.disabled, must_change_pw: !!form.must_change_pw,
      };
      if (form._newPw) isi.sandi = form._newPw;
      if (isNew) isi.baru = true;
      await simpanAkun(user, isi);
      T(isNew ? "User dibuat" : "User diperbarui");
      onSaved();
    } catch (e) { T(e.message, "error"); setSaving(false); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: "white", borderRadius: 14, width: "100%", maxWidth: 480, padding: 24 }}>
        <h3 style={{ margin: "0 0 14px", fontSize: 18 }}>{isNew ? "Tambah User Baru" : "Edit " + target.username}</h3>
        <Field label="Username (huruf kecil, tanpa spasi)">
          <input style={inp} value={form.username} disabled={!isNew}
                 onChange={e => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, "") })} />
        </Field>
        <Field label="Nama Lengkap">
          <input style={inp} value={form.nama || ""} onChange={e => setForm({ ...form, nama: e.target.value })} />
        </Field>
        <Field label="Jabatan">
          <input style={inp} value={form.jabatan || ""} onChange={e => setForm({ ...form, jabatan: e.target.value })} />
        </Field>
        <Field label="No. WhatsApp (mis. 081234567890)">
          <input style={inp} value={form.noWA || ""} onChange={e => setForm({ ...form, noWA: e.target.value })} />
        </Field>
        <Field label="Email (saluran cadangan / wajib untuk superadmin)">
          <input style={inp} type="email" value={form.email || ""} placeholder="nama@tarakankota.go.id"
                 onChange={e => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Role">
          <select style={inp} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
            {ROLES.filter(r => r !== "kasubbag_komdokpim" || form.role === r || !kasubbagGabungan()).map(r => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label={isNew ? "Password Awal (wajib)" : "Password Baru (kosongkan jika tidak ganti)"}>
          <input style={inp} type="password" value={form._newPw}
                 onChange={e => setForm({ ...form, _newPw: e.target.value })}
                 placeholder={isNew ? "min 6 karakter" : "biarkan kosong"} />
        </Field>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, fontSize: 13 }}>
          <input type="checkbox" checked={!!form.must_change_pw}
                 onChange={e => setForm({ ...form, must_change_pw: e.target.checked })} />
          Wajib ganti password pada login berikutnya
        </label>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 18 }}>
          <button style={btn("ghost")} onClick={onClose} disabled={saving}>Batal</button>
          <button style={btn("primary")} onClick={save} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={{ fontSize: 12, fontWeight: 700, color: C.muted, display: "block", marginBottom: 4 }}>{label}</label>
      {children}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
//  TAB 2: DATA
// ──────────────────────────────────────────────────────────────
function DataTab({ user, T }) {
  const [sub, setSub] = useState("jadwal");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const reload = async () => {
    setLoading(true);
    try { setRows((await ambilTabel(user, sub, { baru: 1 }, 500)).baris); }
    catch (e) { T(e.message, "error"); setRows([]); }
    setLoading(false);
  };
  useEffect(() => { reload(); }, [sub]);

  const onDelete = async (id) => {
    if (!confirm("Hapus permanen record id=" + id + " dari " + sub + "?")) return;
    try {
      await mintaSebagai(user, "sa_hapus", { isi: { tabel: sub, id } });
      T("Record dihapus");
      reload();
    } catch (e) { T(e.message, "error"); }
  };

  const filtered = rows.filter(r => {
    if (!search) return true;
    const blob = JSON.stringify(r).toLowerCase();
    return blob.includes(search.toLowerCase());
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", gap: 6 }}>
          {["jadwal", "permohonan_tamu", "pending_regs"].map(k => (
            <button key={k} onClick={() => setSub(k)}
                    style={{ ...btn(sub === k ? "primary" : "ghost"), textTransform: "capitalize" }}>
              {k.replace("_", " ")}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={{ ...inp, width: 220 }} placeholder="Cari isi record..."
                 value={search} onChange={e => setSearch(e.target.value)} />
          <button style={btn("ghost")} onClick={reload}>↻</button>
        </div>
      </div>

      {loading ? <div style={{ padding: 40, textAlign: "center", color: C.muted }}>Memuat...</div> : (
        <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>ID</th>
                <th style={th}>Ringkasan</th>
                <th style={th}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id}>
                  <td style={{ ...td, fontFamily: "monospace", fontSize: 12 }}>{r.id}</td>
                  <td style={td}>
                    <DataSummary row={r} table={sub} />
                  </td>
                  <td style={td}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button style={{ ...btn("ghost"), padding: "5px 9px", fontSize: 12 }}
                              onClick={() => alert(JSON.stringify(r, null, 2))}>Lihat JSON</button>
                      <button style={{ ...btn("danger"), padding: "5px 9px", fontSize: 12 }}
                              onClick={() => onDelete(r.id)}>Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={3} style={{ ...td, textAlign: "center", color: C.muted, padding: 30 }}>Tidak ada data</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function DataSummary({ row, table }) {
  const d = row.data || {};
  if (table === "jadwal") {
    return (
      <div>
        <div style={{ fontWeight: 700 }}>{d.namaAcara || "(tanpa judul)"}</div>
        <div style={{ fontSize: 11, color: C.muted }}>
          {d.tanggal} · {d.jam} · {d.lokasi || "—"} · alur: <b>{d.alur || "—"}</b>
        </div>
      </div>
    );
  }
  if (table === "permohonan_tamu") {
    return (
      <div>
        <div style={{ fontWeight: 700 }}>{row.nama || "(tanpa nama)"}</div>
        <div style={{ fontSize: 11, color: C.muted }}>
          {row.instansi || "—"} · {row.tujuan_pejabat || ""} · {row.maksud_keperluan || ""} · status: <b>{row.status || "—"}</b>
        </div>
      </div>
    );
  }
  return <code style={{ fontSize: 11 }}>{JSON.stringify(row).slice(0, 120)}</code>;
}

// ──────────────────────────────────────────────────────────────
//  TAB 3: BACKUP & RESTORE (DB + Storage, otorisasi ganda)
// ──────────────────────────────────────────────────────────────

// Urutan PARENT → CHILD untuk insert; pembersihan jalan terbalik (child dulu).
// Tambah/kurangi sesuai skema. PK dipakai untuk delete per-baris.
const BACKUP_TABLES = [
  { table: "users",              pk: "username" },
  { table: "rooms",              pk: "id" },
  { table: "jadwal",             pk: "id" },
  { table: "pending_regs",       pk: "id" },
  { table: "audit_log",          pk: "id" },
  { table: "permohonan_tamu",    pk: "id" },
  { table: "room_bookings",      pk: "id" },
  { table: "push_subscriptions", pk: "endpoint" },
  { table: "drive_files",        pk: "id" },
  { table: "news_drafts",        pk: "id" },
];
// Kolom rahasia yang TIDAK ikut ke berkas cadangan (ZIP disimpan di perangkat).
const KOLOM_RAHASIA = ["password", "otp_code", "otp_expires", "session_token", "session_expires"];
// Disaring di SEMUA tabel dan di setiap kedalaman: entri audit_log versi lama
// menyimpan hash sandi pemberi otorisasi di detail.approvers, dan pending_regs
// versi lama menyimpan sandi polos di data.konfirmasi.
const KUNCI_RAHASIA = new Set([...KOLOM_RAHASIA, "konfirmasi", "pass", "pin", "token"]);
function tanpaRahasia(v) {
  if (Array.isArray(v)) return v.map(tanpaRahasia);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).filter(([k]) => !KUNCI_RAHASIA.has(k)).map(([k, x]) => [k, tanpaRahasia(x)]));
  }
  return v;
}
// Bucket yang dipakai aplikasi.
const BUCKET_DIKENAL = ["undangan", "sambutan", "room-documents"];

async function listObjectsAll(user, bucket, prefix = "") {
  const out = [];
  for (let off = 0; ;) {
    const { objek } = await mintaSebagai(user, "sa_objek", { isi: { bucket, prefix, offset: off } });
    if (!objek.length) break;
    // Objek tanpa id adalah subfolder: telusuri isinya. Hampir semua berkas
    // aplikasi tersimpan bersarang (undangan/<id>/..., booking-docs/...).
    for (const o of objek) {
      const jalur = prefix ? prefix + "/" + o.name : o.name;
      if (o.id) out.push(jalur);
      else out.push(...await listObjectsAll(user, bucket, jalur));
    }
    if (objek.length < 1000) break;
    off += objek.length;
  }
  return out;
}
async function downloadObject(bucket, name) {
  const r = await fetch(SUPA_URL + "/storage/v1/object/public/" + bucket + "/" + name.split("/").map(encodeURIComponent).join("/"));
  if (!r.ok) throw new Error("Download " + bucket + "/" + name + " gagal (" + r.status + ")");
  return r.blob();
}
// Otorisasi ganda: Kabag + Kasubbag Protokol harus login di layar yang sama
function DualAuthModal({ user, aksi, onConfirm, onCancel, busy }) {
  const [kabagUn, setKabagUn]   = useState("");
  const [kabagPw, setKabagPw]   = useState("");
  const [ksbgUn, setKsbgUn]     = useState("");
  const [ksbgPw, setKsbgPw]     = useState("");
  const [err, setErr]           = useState("");
  const [check, setCheck]       = useState(false);

  const submit = async () => {
    setErr(""); setCheck(true);
    try {
      if (!kabagUn || !kabagPw || !ksbgUn || !ksbgPw) {
        setErr("Lengkapi semua kolom."); setCheck(false); return;
      }
      const d = await mintaSebagai(user, "sa_otorisasi", {
        isi: { kabag: { username: kabagUn, password: kabagPw }, kasubbag: { username: ksbgUn, password: ksbgPw } },
      });
      setCheck(false);
      onConfirm({ kabag: d.kabag, kasubbag_protokol: d.kasubbag_protokol });
    } catch (e) { setErr(e.message); setCheck(false); }
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 9999,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
    }} onClick={e => e.target === e.currentTarget && !busy && !check && onCancel()}>
      <div style={{ background: "white", borderRadius: 12, padding: 22, maxWidth: 480, width: "100%" }}>
        <h3 style={{ margin: "0 0 4px", fontSize: 17, color: C.danger }}>Otorisasi Ganda — {aksi}</h3>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: C.muted }}>
          Tindakan ini perlu persetujuan <b>Kabag</b> dan <b>{kasubbagGabungan() ? "Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan" : "Kasubbag Protokol"}</b>.
          Keduanya login di layar ini.
        </p>

        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.primary, marginBottom: 6 }}>1 · Kabag</div>
          <input style={{ ...inp, marginBottom: 6 }} placeholder="Username Kabag"
            value={kabagUn} onChange={e => setKabagUn(e.target.value)} autoComplete="off" />
          <input style={inp} type="password" placeholder="Password Kabag"
            value={kabagPw} onChange={e => setKabagPw(e.target.value)} autoComplete="new-password" />
        </div>

        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.primary, marginBottom: 6 }}>2 · Kasubbag Protokol</div>
          <input style={{ ...inp, marginBottom: 6 }} placeholder="Username Kasubbag Protokol"
            value={ksbgUn} onChange={e => setKsbgUn(e.target.value)} autoComplete="off" />
          <input style={inp} type="password" placeholder="Password Kasubbag Protokol"
            value={ksbgPw} onChange={e => setKsbgPw(e.target.value)} autoComplete="new-password" />
        </div>

        {err && <div style={{ background: "#FEE2E2", color: C.danger, borderRadius: 8, padding: "8px 12px", fontSize: 13, marginBottom: 12 }}>{err}</div>}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button style={btn("ghost")} onClick={onCancel} disabled={busy || check}>Batal</button>
          <button style={btn("danger")} onClick={submit} disabled={busy || check}>
            {check ? "Memverifikasi..." : busy ? "Memproses..." : "Setujui & Jalankan"}
          </button>
        </div>
      </div>
    </div>
  );
}

function BackupTab({ user, T }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [pending, setPending] = useState(null); // {type:'backup'|'restore'|'reset', file?}

  const log = (msg) => setProgress(msg);

  // ── Backup: DB + Storage → ZIP ──
  // Setiap tabel diambil berhalaman dan jumlahnya dicocokkan; bila ada tabel
  // atau berkas yang gagal, cadangan DINYATAKAN TIDAK LENGKAP (dulu galat
  // ditelan menjadi tabel kosong dan tetap dilaporkan "berhasil").
  const doBackup = async (approvers) => {
    setBusy(true); setProgress("Mengambil tabel...");
    try {
      const zip = new JSZip();
      const dbDir = zip.folder("db");
      const storageDir = zip.folder("storage");

      const tabel = {};
      for (const { table } of BACKUP_TABLES) {
        log("Tabel: " + table);
        let rows = [], total = null, galat = null;
        try { ({ baris: rows, total } = await ambilTabel(user, table)); } catch (e) { galat = e.message; }
        const bersih = tanpaRahasia(rows);
        tabel[table] = { baris: rows.length, total, status: galat ? "gagal: " + galat
          : (total === null || rows.length === total ? "ok" : "jumlah tidak cocok") };
        dbDir.file(table + ".json", JSON.stringify(bersih, null, 2));
      }

      const berkas = {};
      for (const b of BUCKET_DIKENAL) {
        log("Bucket: " + b);
        let names = [], galatDaftar = null;
        try { names = await listObjectsAll(user, b); } catch (e) { galatDaftar = e.message; }
        const bucketDir = storageDir.folder(b);
        let gagal = 0;
        for (let i = 0; i < names.length; i++) {
          log("Unduh " + b + "/" + names[i] + " (" + (i + 1) + "/" + names.length + ")");
          try { bucketDir.file(names[i], await downloadObject(b, names[i])); } catch { gagal++; }
        }
        berkas[b] = { berkas: names.length, gagal, status: galatDaftar ? "gagal mendaftar: " + galatDaftar : (gagal ? gagal + " berkas gagal diunduh" : "ok") };
      }

      const masalah = [
        ...Object.entries(tabel).filter(([, v]) => v.status !== "ok").map(([k, v]) => "tabel " + k + " (" + v.status + ")"),
        ...Object.entries(berkas).filter(([, v]) => v.status !== "ok").map(([k, v]) => "bucket " + k + " (" + v.status + ")"),
      ];
      const manifest = {
        app: "Prokopim Hibot",
        kind: "full-backup-v3",
        exportedAt: new Date().toISOString(),
        exportedBy: user.username,
        source: SUPA_URL,
        approvers,
        lengkap: masalah.length === 0,
        masalah,
        catatan: "Kolom rahasia (" + [...KUNCI_RAHASIA].join(", ") + ") tidak disertakan di tabel mana pun.",
        tables: tabel,
        storage: berkas,
      };
      zip.file("manifest.json", JSON.stringify(manifest, null, 2));

      log("Mengompres ZIP...");
      const zblob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
      const url = URL.createObjectURL(zblob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "prokopim-backup-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".zip";
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);

      await saAudit(user, "backup.export_full", { lengkap: manifest.lengkap, masalah, tables: tabel, storage: berkas, approvers });
      if (manifest.lengkap) T("Backup LENGKAP diunduh (DB + Storage).");
      else T("Backup diunduh tetapi TIDAK LENGKAP: " + masalah.join("; "), "error");
    } catch (e) { T("Gagal backup: " + e.message, "error"); }
    setBusy(false); setProgress("");
  };

  const onAuthConfirm = (approvers) => {
    const type = pending?.type;
    setPending(null);
    if (type === "backup") doBackup(approvers);
  };

  const card = (border) => ({
    background: "white", borderRadius: 10, border: "1px solid " + border,
    padding: 20, marginBottom: 14,
  });

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>Backup & Restore</h2>

      <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 10, padding: "10px 14px", marginBottom: 14, fontSize: 13, color: "#1E40AF" }}>
        ⓘ Backup memerlukan persetujuan <b>Kabag dan Kasubbag Protokol</b>; sandi keduanya diperiksa peladen dan dicatat di Audit Log.
      </div>

      {/* Backup */}
      <div style={card(C.border)}>
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Backup Lengkap (DB + Storage)</h3>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>
          Mengunduh 1 file ZIP berisi tabel {BACKUP_TABLES.map(t => t.table).join(", ")} (berhalaman, tanpa kolom sandi) dan berkas
          Storage. Hasilnya dinyatakan <b>LENGKAP</b> atau <b>TIDAK LENGKAP</b> beserta rinciannya di manifest.json.
        </p>
        <button style={btn("primary")} onClick={() => setPending({ type: "backup" })} disabled={busy}>
          {busy && progress ? "Memproses..." : "↓ Backup Sekarang"}
        </button>
      </div>

      {/* Restore & Reset: dinonaktifkan sementara */}
      <div style={card(C.border)}>
        <h3 style={{ marginTop: 0, fontSize: 15, color: C.muted }}>Restore &amp; Reset Storage — dinonaktifkan sementara</h3>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 0 }}>
          Versi sebelumnya terbukti dapat mengosongkan seluruh akun (termasuk superadmin) saat restore, dan
          Reset Storage melapor selesai tanpa menghapus apa pun. Keduanya kembali setelah versi aman siap:
          pratinjau perubahan, dijalankan peladen dalam satu transaksi, dan disahkan dua orang.
          Pemulihan darurat sementara dilakukan lewat dasbor Supabase.
        </p>
      </div>

      {progress && (
        <div style={{ background: "#F3F4F6", border: "1px solid " + C.border, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: C.muted, fontFamily: "monospace" }}>
          {progress}
        </div>
      )}

      {pending && (
        <DualAuthModal user={user}
          aksi="Backup"
          busy={busy}
          onConfirm={onAuthConfirm}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
//  TAB 4: AUDIT LOG
// ──────────────────────────────────────────────────────────────
function AuditTab({ user, T }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterActor, setFilterActor] = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [limit, setLimit] = useState(200);

  const reload = async () => {
    setLoading(true);
    try {
      const p = { baru: 1 };
      if (filterActor)  p.actor = filterActor;
      if (filterAction) p.action = filterAction;
      if (filterDate)   p.tgl = filterDate;
      setRows((await ambilTabel(user, "audit_log", p, limit)).baris);
    } catch (e) { T(e.message, "error"); setRows([]); }
    setLoading(false);
  };
  useEffect(() => { reload(); }, [limit]);

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>Audit Log</h2>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <input style={{ ...inp, width: 180 }} placeholder="Actor (username)" value={filterActor} onChange={e => setFilterActor(e.target.value)} />
        <input style={{ ...inp, width: 180 }} placeholder="Action contains..." value={filterAction} onChange={e => setFilterAction(e.target.value)} />
        <input style={{ ...inp, width: 160 }} type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
        <button style={btn("primary")} onClick={reload}>Filter</button>
        <select style={{ ...inp, width: 120 }} value={limit} onChange={e => setLimit(Number(e.target.value))}>
          <option value={100}>100 baris</option>
          <option value={200}>200 baris</option>
          <option value={500}>500 baris</option>
          <option value={1000}>1000 baris</option>
        </select>
      </div>

      {loading ? <div style={{ padding: 40, textAlign: "center", color: C.muted }}>Memuat...</div> : (
        <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>Waktu</th>
                <th style={th}>Aktor</th>
                <th style={th}>Aksi</th>
                <th style={th}>Target</th>
                <th style={th}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td style={{ ...td, fontFamily: "monospace", fontSize: 12, whiteSpace: "nowrap" }}>
                    {new Date(r.at).toLocaleString("id-ID", { hour12: false })}
                  </td>
                  <td style={td}>
                    <div style={{ fontWeight: 700 }}>{r.actor}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>{r.actor_role || ""}</div>
                  </td>
                  <td style={td}><code style={{ fontSize: 12 }}>{r.action}</code></td>
                  <td style={td}>{r.target || "—"}</td>
                  <td style={{ ...td, fontSize: 11, color: C.muted, maxWidth: 320, wordBreak: "break-word" }}>
                    {r.detail ? <code>{JSON.stringify(r.detail)}</code> : "—"}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={5} style={{ ...td, textAlign: "center", color: C.muted, padding: 30 }}>Tidak ada catatan</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
//  TAB 5: SYSTEM INFO
// ──────────────────────────────────────────────────────────────
// ──────────────────────────────────────────────────────────────
//  TAB: NOTIFIKASI & WA
//  Dua hal yang perlu dipastikan sebelum/selama menghemat kuota Fonnte:
//  1. berapa WA terkirim per jenis pesan (tabel wa_log, tanpa nomor/isi);
//  2. siapa yang notifikasi aplikasinya (push) sudah aktif — memindahkan
//     pesan dari WA ke push sama dengan menghilangkannya bagi yang belum.
// ──────────────────────────────────────────────────────────────
// Peran yang notifikasinya paling menentukan alur kerja.
const PERAN_KUNCI = ["kabag", "kasubbag_protokol", "kasubbag_komdokpim", "admin_rk", "ajudan_walikota", "ajudan_wakilwalikota"];

/** Buku Pejabat: sama dengan yang ada di Monitor WA, dibuka langsung sebagai tab. */
function BukuTab({ user, T }) {
  const ambil = useCallback((url, o) => adminFetch(user, url, o), [user]);
  return (
    <div>
      <h2 style={{ marginTop: 0, marginBottom: 4, fontSize: 18 }}>Buku Pejabat</h2>
      <BukuPejabat ambil={ambil} showT={T} kotak={{}} halaman />
    </div>
  );
}

function NotifTab({ user, T }) {
  // Tetap sama antar-render: Monitor WA memuat ulang datanya bila fungsi ini berganti.
  const ambil = useCallback((url, o) => adminFetch(user, url, o), [user]);
  const [wa, setWa] = useState(null);       // { baris } | { galat }
  const [orang, setOrang] = useState(null); // { users, subs } | { galat }
  const [hari, setHari] = useState(30);

  useEffect(() => {
    setWa(null);
    (async () => {
      try {
        // wa_log kini tertutup untuk kunci publik (memuat arsip penerima & isi
        // pesan), jadi rekapnya diambil lewat peladen dengan sesi superadmin.
        const r = await adminFetch(user, "/api/whatsapp?op=monitor_wa&mentah=1&hari=" + hari);
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
        setWa({ baris: d.baris || [] });
      } catch (e) { setWa({ galat: e.message }); }
    })();
  }, [hari]);

  useEffect(() => {
    Promise.all([
      fetchUsers(user),
      ambilTabel(user, "push_subscriptions", { ringkas: 1 }).then((d) => d.baris),
    ]).then(([users, subs]) => setOrang({ users, subs }))
      .catch(e => setOrang({ galat: e.message }));
  }, []);

  // ── Ringkasan WA ──
  let ringkas = null;
  if (wa?.baris) {
    const perJenis = {};
    const perTanggal = {};
    for (const b of wa.baris) {
      const k = b.jenis + "|" + (b.sumber || "");
      perJenis[k] = perJenis[k] || { jenis: b.jenis, sumber: b.sumber || "-", jumlah: 0, gagal: 0 };
      perJenis[k].jumlah++;
      if (!b.berhasil) perJenis[k].gagal++;
      const tgl = new Date(new Date(b.waktu).getTime() + 8 * 3600000).toISOString().slice(0, 10);
      perTanggal[tgl] = (perTanggal[tgl] || 0) + 1;
    }
    const total = wa.baris.length;
    const gagal = wa.baris.filter(b => !b.berhasil).length;
    ringkas = {
      total, gagal,
      rata: (total / hari).toFixed(1),
      jenis: Object.values(perJenis).sort((a, b) => b.jumlah - a.jumlah),
      tanggal: Object.entries(perTanggal).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14),
    };
  }

  // ── Status notifikasi aplikasi per pengguna ──
  let daftar = null;
  if (orang?.users) {
    const n = {};
    for (const s of orang.subs || []) if (s.username) n[s.username] = (n[s.username] || 0) + 1;
    daftar = orang.users.filter(u => !u.disabled && u.role !== "superadmin").map(u => ({
      ...u, perangkat: n[u.username] || 0, kunci: PERAN_KUNCI.includes(u.role),
    })).sort((a, b) => (b.kunci - a.kunci) || (a.perangkat - b.perangkat) || String(a.role).localeCompare(String(b.role)));
  }
  const aktif = daftar ? daftar.filter(u => u.perangkat > 0).length : 0;
  const kunciBelum = daftar ? daftar.filter(u => u.kunci && !u.perangkat) : [];

  const kartu = (label, nilai, warna) => (
    <div style={{ background: "white", borderRadius: 10, padding: 16, border: "1px solid " + C.border }}>
      <div style={{ fontSize: 11, color: C.muted, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: warna || C.text }}>{nilai}</div>
    </div>
  );

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>Notifikasi & WhatsApp</h2>
      <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, marginBottom: 14 }}>
        <React.Suspense fallback={<div style={{ padding: 16, color: C.muted }}>Memuat Monitor WA…</div>}>
          <MonitorWA ambil={ambil} showT={T} />
        </React.Suspense>
      </div>

      <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, padding: 20, marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Pemakaian WA (Fonnte)</h3>
          <select value={hari} onChange={e => setHari(Number(e.target.value))} style={{ ...inp, width: "auto" }}>
            <option value={7}>7 hari terakhir</option>
            <option value={30}>30 hari terakhir</option>
            <option value={90}>90 hari terakhir</option>
          </select>
        </div>
        {!wa && <div style={{ color: C.muted }}>Memuat...</div>}
        {wa?.galat && <Banner kind="warn">Catatan WA belum tersedia ({wa.galat}). Jalankan migrasi <code>supabase-migrations/2026-10-10_wa_log.sql</code>; pencatatan dimulai sejak saat itu.</Banner>}
        {ringkas && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 14 }}>
            {kartu("Total WA", ringkas.total.toLocaleString("id-ID"))}
            {kartu("Rata-rata / hari", ringkas.rata)}
            {kartu("Gagal", ringkas.gagal, ringkas.gagal ? C.danger : C.ok)}
          </div>
          {ringkas.total === 0 ? <div style={{ color: C.muted, fontSize: 13 }}>Belum ada WA tercatat pada rentang ini.</div> :
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Jenis pesan</th><th style={th}>Sumber</th><th style={th}>Jumlah</th><th style={th}>Porsi</th><th style={th}>Gagal</th></tr></thead>
              <tbody>{ringkas.jenis.map(j => (
                <tr key={j.jenis + j.sumber}>
                  <td style={td}><code>{j.jenis}</code></td><td style={td}>{j.sumber}</td>
                  <td style={td}>{j.jumlah.toLocaleString("id-ID")}</td>
                  <td style={td}>{Math.round(j.jumlah * 100 / ringkas.total)}%</td>
                  <td style={{ ...td, color: j.gagal ? C.danger : C.muted }}>{j.gagal}</td>
                </tr>))}</tbody>
            </table>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 10 }}>
              Per hari (WITA): {ringkas.tanggal.map(([t, n]) => t.slice(5) + " · " + n).join("  |  ")}
            </div>
          </div>}
        </>}
      </div>

      <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, padding: 20 }}>
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Notifikasi aplikasi (push) per pengguna</h3>
        {!orang && <div style={{ color: C.muted }}>Memuat...</div>}
        {orang?.galat && <Banner kind="error">Gagal memuat: {orang.galat}</Banner>}
        {daftar && <>
          <Banner kind={kunciBelum.length ? "warn" : "ok"}>
            {aktif} dari {daftar.length} pengguna aktif sudah menyalakan notifikasi aplikasi.
            {kunciBelum.length ? " " + kunciBelum.length + " pejabat/petugas kunci belum — mereka hanya menerima kabar lewat WA atau saat membuka aplikasi. Minta mereka membuka aplikasi di HP, mengizinkan notifikasi, dan (iPhone) memasang aplikasi ke layar utama." : ""}
          </Banner>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Nama</th><th style={th}>Peran</th><th style={th}>No. WA</th><th style={th}>Notifikasi aplikasi</th></tr></thead>
              <tbody>{daftar.map(u => (
                <tr key={u.username} style={{ background: u.kunci && !u.perangkat ? "#FEF3C7" : undefined }}>
                  <td style={td}>{u.nama || u.username}</td>
                  <td style={td}>{u.role}</td>
                  <td style={td}>{u.noWA ? "ada" : <span style={{ color: C.muted }}>kosong</span>}</td>
                  <td style={{ ...td, fontWeight: 700, color: u.perangkat ? C.ok : C.danger }}>
                    {u.perangkat ? "✓ aktif (" + u.perangkat + " perangkat)" : "✗ belum aktif"}
                  </td>
                </tr>))}</tbody>
            </table>
          </div>
        </>}
      </div>
    </div>
  );
}

function SystemTab({ user, T }) {
  const [counts, setCounts] = useState(null);
  const [supaPing, setSupaPing] = useState(null);
  const [pinging, setPinging] = useState(false);

  useEffect(() => {
    Promise.all([
      countTable(user, "users"), countTable(user, "jadwal"),
      countTable(user, "permohonan_tamu"),  countTable(user, "pending_regs"),
      countTable(user, "audit_log"),
    ]).then(([u, j, t, p, a]) =>
      setCounts({ users: u, jadwal: j, tamu: t, pending_regs: p, audit_log: a })
    );
  }, []);

  const testSupabase = async () => {
    setPinging(true);
    const t0 = performance.now();
    try {
      const r = await adminFetch(user, "/api/room-booking?op=sa_tabel&t=users&limit=1");
      setSupaPing({ ok: r.ok, status: r.status, ms: Math.round(performance.now() - t0) });
    } catch (e) { setSupaPing({ ok: false, error: e.message }); }
    setPinging(false);
  };

  const mask = (s, head = 8, tail = 4) => {
    if (!s) return "(belum diset)";
    if (s.length <= head + tail) return "***";
    return s.slice(0, head) + "..." + s.slice(-tail);
  };

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>System Info</h2>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 18 }}>
        {counts ? Object.entries(counts).map(([k, v]) => (
          <div key={k} style={{ background: "white", borderRadius: 10, padding: 16, border: "1px solid " + C.border }}>
            <div style={{ fontSize: 11, color: C.muted, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>{k}</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: C.text }}>{v.toLocaleString("id-ID")}</div>
          </div>
        )) : <div style={{ color: C.muted }}>Memuat...</div>}
      </div>

      <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, padding: 20, marginBottom: 14 }}>
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Konfigurasi (masked)</h3>
        <table style={{ fontSize: 13 }}>
          <tbody>
            <tr><td style={{ padding: 4, color: C.muted, fontWeight: 700 }}>VITE_SUPABASE_URL</td>
                <td style={{ padding: 4 }}><code>{mask(SUPA_URL, 30, 8)}</code></td></tr>
            <tr><td style={{ padding: 4, color: C.muted, fontWeight: 700 }}>User-Agent</td>
                <td style={{ padding: 4, fontSize: 11 }}>{(navigator.userAgent || "").slice(0, 90)}</td></tr>
            <tr><td style={{ padding: 4, color: C.muted, fontWeight: 700 }}>Timezone</td>
                <td style={{ padding: 4 }}>{Intl.DateTimeFormat().resolvedOptions().timeZone}</td></tr>
          </tbody>
        </table>
      </div>

      <div style={{ background: "white", borderRadius: 10, border: "1px solid " + C.border, padding: 20 }}>
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Test Koneksi</h3>
        <button style={btn("primary")} onClick={testSupabase} disabled={pinging}>
          {pinging ? "Testing..." : "Ping Supabase"}
        </button>
        {supaPing && (
          <div style={{ marginTop: 10, fontSize: 13, color: supaPing.ok ? C.ok : C.danger }}>
            {supaPing.ok ? "✓ OK · HTTP " + supaPing.status + " · " + supaPing.ms + "ms" : "✗ Gagal: " + (supaPing.error || supaPing.status)}
          </div>
        )}
      </div>
    </div>
  );
}
