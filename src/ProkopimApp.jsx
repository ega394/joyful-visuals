import React, { useState, useRef, useEffect, useCallback } from "react";
import { ZenModeView, AjudanView, StafView, MitraView, SkeletonLoader, EmptyState, useDynamicTheme } from "./JoyfulInterface.jsx";
import { ZenDashboard } from "./ZenModeUI.jsx";
import { AgendaPimpinan, BerandaPimpinan, SaringPimpinan } from "./components/LayarPimpinan.jsx";
import { belumDiputuskan, sisiPimpinan } from "./lib/agendaPimpinan.js";
import { PERAN_SEKRETARIS_SEKDA, agendaSekda } from "./lib/sekda.js";
import { arahanUntuk, arahanBaru } from "./lib/arahanPimpinan.js";
import ArahanPimpinan from "./components/ArahanPimpinan.jsx";
import UndanganGenerator from "./UndanganGenerator.jsx";
// Lazy load modul tamu (publik + dashboard) → bundle awal lebih ringan
const TamuPage       = React.lazy(() => imporSegar(() => import("./TamuPage.jsx")));
const GuestDashboard = React.lazy(() => imporSegar(() => import("./GuestDashboard.jsx")));
const RoomCalendarView = React.lazy(() => imporSegar(() => import("./components/RoomCalendarView.jsx")));
const DaftarHadirAdmin = React.lazy(() => imporSegar(() => import("./components/DaftarHadirAdmin.jsx")));
const MonitorWA = React.lazy(() => imporSegar(() => import("./components/MonitorWA.jsx")));
const LayarSekretarisSekda = React.lazy(() => imporSegar(() => import("./components/LayarSekretarisSekda.jsx")));
const SurveiKepuasan = React.lazy(() => imporSegar(() => import("./components/SurveiKepuasan.jsx")));
const SurveiPimpinan = React.lazy(() => imporSegar(() => import("./components/SurveiPimpinan.jsx")));
const AjakanSurveiPimpinan = React.lazy(() => imporSegar(() => import("./components/SurveiPimpinan.jsx").then((m) => ({ default: m.AjakanSurveiPimpinan }))));
const _LazyFallback  = () => (
  <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>Memuat…</div>
);
import KontakActions from "./components/KontakActions.jsx";
import TautanPublik from "./components/TautanPublik.jsx";
import LogoHUT from "./components/LogoHUT.jsx";
import { HUT, hutAktif } from "./lib/hut.js";
import { hitungLencana, pasangLencana } from "./lib/lencana.js";
import { useTombolKembali, useJejakTab, bersihkanAlamat } from "./lib/kembali.js";
import { alamatNotif, bacaTujuan, tabAgenda } from "./lib/arahNotif.js";
import { useCaraPasang, pasangSekarang } from "./lib/pasangAplikasi.js";
import PitaStatus from "./components/PitaStatus.jsx";
import PasangAplikasi, { LembarPasang } from "./components/PasangAplikasi.jsx";
import { imporSegar } from "./lib/imporSegar.js";
import RekapPenugasanBulanan from "./RekapPenugasanBulanan.jsx"
import KinerjaHarianGenerator from "./KinerjaHarianGenerator.jsx"
import { isTerbatas, bolehLihatAgenda, catatanAkses, susunAkses, daftarBawaan, samarkanWA, untukPesan, ISI_NOTIFIKASI } from "./lib/agendaTerbatas.js";
import { TandaTerbatas, KartuTertutup, BlokTerbatas, AturTerbatas, LayarTerbatas } from "./components/AksesTerbatas.jsx";
import { agendaTerdekat, saringRentang, tanggalPanjang, hariIniWita, besokWita, bacaTampilan, simpanTampilan, kelompokkanMenu } from "./lib/agendaStaf.js"
import { useDrafJadwal, bacaDraf, tulisDraf, hapusDraf, hapusSemuaDraf, waktuDraf, kunciDrafJadwal, kunciDrafEvaluasi } from "./lib/drafIsian.js"
import IndikatorKinerja from "./components/IndikatorKinerja.jsx";
import WaliKotaAudiensiDashboard from "./WaliKotaAudiensiDashboard.jsx"
import NewsroomDashboard from "./NewsroomDashboard.jsx";
import BookingDashboard from "./components/BookingDashboard.jsx";
import RoomManagement from "./components/RoomManagement.jsx";
import PengesahNaskah from "./components/PengesahNaskah.jsx";
const PlhManagement = React.lazy(() => imporSegar(() => import("./components/PlhManagement.jsx")));
const JamKerjaTim = React.lazy(() => imporSegar(() => import("./components/JamKerjaTim.jsx")));
// Editor naskah sambutan (membawa TipTap) — dimuat hanya saat dibuka.
const EditorNaskah = React.lazy(() => imporSegar(() => import("./components/EditorNaskah.jsx")));
import { clearAdminToken, adminFetch, sesiFetch, setPenggunaSesi, getPenggunaSesi, simpanTokenSesi } from "./roomAuth";
import { undanganDitinggalkan, berkasTersimpan } from "./lib/berkasAgenda.js";
import { mintaPeladen, mintaPublik, pulihkanSesi, ambilJadwal, simpanJadwal, ubahJadwal, hapusJadwal, unggahBerkas, hapusBerkas, PESAN_SAMBUNGAN } from "./lib/dataPeladen.js";
import { passkeyDidukung, dibatalkan, konfigMasuk, masukPasskey, daftarPasskey, daftarCaraMasuk, hapusPasskey, putuskanGoogle, pasangTombolGoogle } from "./lib/caraMasuk.js";
import { JADWAL_STATUS } from "./lib/statusColors.js";
import { tanpaBatal, sudahBatal, batalkan, pulihkan } from "./lib/jadwalBatal.js";
import TandaUrgensi from "./components/TandaUrgensi.jsx";
import { bolehDiambilAlih } from "./lib/urgensi.js";
import ArsipDrive from "./components/ArsipDrive.jsx";
import ArsipBatal from "./components/ArsipBatal.jsx";
import { peranEfektif, peranDipegang, plhAktif, punyaPeran, jejakPlh, bolehMemutus, LABEL_PERAN, aturKasubbagGabungan, samaPeran } from "./lib/plh.js";
import { MODE_BARU, KUNCI_PENGATURAN as KUNCI_STRUKTUR, modeDari } from "./lib/struktur.js";
import { namaBagian, namaBagianSingkat, namaBagianPendek, jabatanKabag, kabagSingkat, pejabatPerwakilan, kopBagian, penandatangan, aturPenandatangan, KUNCI_PENANDATANGAN, sebutKasubbagProtokol } from "./lib/sebutan.js";
import { PANDUAN, bukaPanduan } from "./lib/panduan.js";
import { acaraDekat, kunciNomor, penerimaUnik, perubahanMaterial, kanalKehadiran, perluWALapangan } from "./lib/aturanWA.js";
import { bolehSantai, barisNuansa, KUTIPAN, TEKS_MEMUAT, TEKS_KOSONG, BAITUL_ARSIP, KEJUTAN } from "./lib/nuansa.js";
import { umurUsulan, bandingUsulan } from "./lib/usulan.js";
import { perubahanKehadiran, entriJejakKehadiran, gabungkanJejak, isiKabarKehadiran, kabarUntukWaliKota, LABEL_PIMPINAN, keadaanKehadiran, labelKeadaan, bedaWaktu, sebabKosong, labelDikosongkan } from "./lib/jejakKehadiran.js";
import { yangBerbeda, susunUbahan, susunSelisih, berurutan, masihAntre } from "./lib/ubahAgenda.js";
import { PIM_SESPRI, pesanPenunjukan, pesanPencabutan, tautanWA, kabarSespri, aksiTerusan } from "./lib/teruskanDisposisi.js";
import { buatPemuatJadwal, gudangPerangkat, catatSinkron, lupakanSinkron } from "./lib/simpananJadwal.js";
import { segarkanStatus, segarkanBilaBasi, kirimOtomatis, kabarAcaraBatal, useStatusDisposisi, sebutanBuku, kabarAgenda, bacaStatus, ambilTautanKonfirmasi, jawabanDisposisi, useJawabanBaru, useJumlahKeterangan } from "./lib/statusDisposisi.js";
import { KonteksAgenda } from "./lib/tugasPejabat.js";
import { daftarkanPush, adaLangganan } from "./lib/push.js";
import { TombolNaskah, TombolBerkas, PembacaBerkas, jenisBerkas, PilBerkasKartu } from "./components/NaskahSambutan.jsx";
import { KonfirmasiKehadiran, LembarPerwakilan, KeteranganTugas, BarisJawabanWakil, jawabanWakil } from "./components/PilihPerwakilan.jsx";
import DaftarPejabat from "./components/DaftarPejabat.jsx";
import { teksPimpinanKartu } from "./lib/disposisi.js";
import { createPortal } from "react-dom";
import { AlurNaskah, HalamanNaskah, hitungAksiNaskah } from "./components/PemeriksaanNaskah.jsx";
import { naskahTerlihat, timNaskah, patchNaskahBaru, ringkasCatatan, statusNaskah, bolehSusun, bolehHapus, patchSunting, bolehPeriksa } from "./lib/naskah.js";
import { blobDari } from "./lib/naskahEditor.js";
import { teksRekapWA } from "./lib/rekapWA.js";
import { DAFTAR_ZONA, zonaAcara, zonaPerangkat, jamMenurut, fmtJamZona, fmtJamDuaZona, epochMulai, epochSelesai, sudahSelesai, sedangBerlangsung, urutAcara, waktuBertumpuk, tebakZonaLokasi } from "./lib/zona.js";
import { pengisiEvaluasi, faktaEvaluasi, galatFakta } from "./lib/standarProtokol.js";
import { hitungCPI, KRITERIA } from "./lib/rekapEvaluasi.js";
import FaktaKegiatan from "./components/FaktaKegiatan.jsx";
import { JENIS_LAYANAN, PENGECUALIAN } from "./lib/indikatorKinerja.js";

// ═══════════════════════════════════════════════════════
// PENDAFTARAN AKUN (Register → Menunggu Persetujuan Kabag)
// ═══════════════════════════════════════════════════════
const REG_KEY="pending_registrations";
function loadPendingRegs(){try{return JSON.parse(localStorage.getItem(REG_KEY)||"[]");}catch{return[];}}
function savePendingRegs(regs){localStorage.setItem(REG_KEY,JSON.stringify(regs));}

// ═══════════════════════════════════════════════════════
// KEAMANAN: Rate Limiter Login (anti brute-force)
// ═══════════════════════════════════════════════════════
const LOGIN_MAX_ATTEMPTS=5;
const LOGIN_LOCKOUT_MS=3*60*1000;
function getLoginAttempts(){try{return JSON.parse(sessionStorage.getItem("jp_login_attempts")||'{"count":0,"firstAt":0,"lockedUntil":0}');}catch{return{count:0,firstAt:0,lockedUntil:0};}}
function recordLoginAttempt(success){
  if(success){sessionStorage.removeItem("jp_login_attempts");return;}
  const a=getLoginAttempts();const now=Date.now();
  if(now-a.firstAt>LOGIN_LOCKOUT_MS){a.count=1;a.firstAt=now;a.lockedUntil=0;}else{a.count++;}
  if(a.count>=LOGIN_MAX_ATTEMPTS)a.lockedUntil=now+LOGIN_LOCKOUT_MS;
  sessionStorage.setItem("jp_login_attempts",JSON.stringify(a));
}
function isLoginLocked(){const a=getLoginAttempts();if(a.lockedUntil&&Date.now()<a.lockedUntil)return Math.ceil((a.lockedUntil-Date.now())/1000);return 0;}

// ═══════════════════════════════════════════════════════
// KEAMANAN: Session Timeout (auto-logout 12 jam idle)
// ═══════════════════════════════════════════════════════
const SESSION_TIMEOUT_MS=12*60*60*1000;
let _lastActivity=Date.now();
function touchActivity(){_lastActivity=Date.now();}
// Provider AI yang dipakai untuk OCR & newsroom. Dipilih user via Profil.
// Default: gemini. Alternatif: groq.
function getAIProvider(){ try{return localStorage.getItem("ai_provider")||"gemini";}catch{return "gemini";} }
// Saat kartu antrian sedang dibuka/dibaca, polling realtime ditahan
// agar tampilan tidak ter-refresh & posisi baca tidak hilang.
let _readingFocus=false;
// Penghitung, bukan boolean: beberapa layar bisa aktif bersamaan (mis. kartu
// agenda terbuka + modal penugasan). Dengan boolean, layar yang tutup duluan
// akan melepas penahan milik layar lain yang masih terbuka.
let _holdCount=0;
function useHoldRefresh(active){
  React.useEffect(()=>{
    if(!active)return;
    _holdCount++; _readingFocus=true;
    return()=>{ _holdCount=Math.max(0,_holdCount-1); _readingFocus=_holdCount>0; };
  },[active]);
}

// Bandingkan satu jadwal tanpa bergantung pada urutan kunci — objek hasil
// upd() lokal ({...e,...patch}) bisa punya urutan kunci berbeda dari server.
function sameEvent(a,b){
  if(a===b)return true;
  if(!a||!b)return false;
  const ka=Object.keys(a),kb=Object.keys(b);
  if(ka.length!==kb.length)return false;
  for(const k of ka){
    const va=a[k],vb=b[k];
    if(va===vb)continue;
    if(va&&vb&&typeof va==="object"&&typeof vb==="object"){
      if(JSON.stringify(va)!==JSON.stringify(vb))return false;
    }else return false;
  }
  return true;
}

// Gabungkan hasil polling TANPA mengganti seluruh array: jadwal yang isinya
// tidak berubah dipertahankan objek lamanya, sehingga React tidak merender
// ulang barisnya dan posisi baca tidak melompat. Bila tidak ada perubahan
// sama sekali, `prev` dikembalikan apa adanya agar tidak memicu render.
// Gabungkan HANYA baris yang berubah (hasil dbLoadChanged). Penghapusan tidak
// terdeteksi lewat jalur ini — baris yang dihapus baru lenyap pada muat penuh
// berikutnya (aplikasi dibuka / pull-to-refresh). Pertukaran yang disengaja:
// muat penuh tiap menit itulah yang menghabiskan egress.
function mergeChanged(prev,rows){
  if(!rows||!rows.length)return prev;
  const next=(prev||[]).slice();
  let berubah=false;
  for(const r of rows){
    const i=next.findIndex(e=>String(e.id)===String(r.id));
    if(sudahBatal(r)){if(i>=0){next.splice(i,1);berubah=true;}}   // dibatalkan pengguna lain
    else if(i<0){next.push(r);berubah=true;}
    else if(!sameEvent(next[i],r)){next[i]=r;berubah=true;}
  }
  return berubah?next:prev;
}

function mergeEvents(prev,rows){
  const lama=new Map((prev||[]).map(e=>[String(e.id),e]));
  let berubah=(prev||[]).length!==rows.length;
  const next=rows.map(r=>{
    const old=lama.get(String(r.id));
    if(old&&sameEvent(old,r))return old;
    berubah=true;
    return r;
  });
  return berubah?next:prev;
}

// ═══════════════════════════════════════════════════════
// KEAMANAN: Input Sanitizer (anti XSS)
// ═══════════════════════════════════════════════════════
function sanitize(str){if(typeof str!=="string")return str;return str.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");}

// ═══════════════════════════════════════════════════════
// UX: Global Toast Bridge (agar komponen tanpa prop showT bisa tampilkan notifikasi)
// ═══════════════════════════════════════════════════════
const _toast={fn:null};
function globalToast(msg,type="error"){if(_toast.fn)_toast.fn(msg,type);else console.warn("[Toast]",msg);}

// ═══════════════════════════════════════════════════════
// UX: Waktu Relatif ("Hari Ini", "Besok", "3 hari lagi")
// ═══════════════════════════════════════════════════════
function relativeDate(dateStr){
  if(!dateStr)return"";
  const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const target=new Date(dateStr+"T00:00:00");
  const diffDays=Math.round((target-today)/(1000*60*60*24));
  if(diffDays===0)return"Hari Ini";if(diffDays===1)return"Besok";if(diffDays===-1)return"Kemarin";
  if(diffDays>1&&diffDays<=7)return diffDays+" hari lagi";if(diffDays>7&&diffDays<=14)return"Minggu depan";
  if(diffDays<-1&&diffDays>=-7)return Math.abs(diffDays)+" hari lalu";if(diffDays<-7&&diffDays>=-14)return"Minggu lalu";
  return"";
}

// ═══════════════════════════════════════════════════════
// UX: Haptic Feedback (getaran ringan di mobile)
// ═══════════════════════════════════════════════════════
function haptic(ms=50){try{navigator?.vibrate?.(ms);}catch{}}

// ═══════════════════════════════════════════════════════
// iOS Push Support Helper
// ═══════════════════════════════════════════════════════
// PushManager tidak ada di window di iOS Safari — harus cek via SW registration
async function checkPushSupported(){
  if(!("serviceWorker" in navigator)||!("Notification" in window))return false;
  try{const reg=await navigator.serviceWorker.ready;return!!reg.pushManager;}
  catch{return false;}
}
function isStandalonePWA(){
  return window.navigator.standalone===true||
    window.matchMedia("(display-mode: standalone)").matches||
    window.matchMedia("(display-mode: fullscreen)").matches;
}

// ═══════════════════════════════════════════════════════
// UTIL: Teks ringkas siapa pimpinan yang hadir
// ═══════════════════════════════════════════════════════
function hadirOleh(ev, multiLine){
  const fWK  = (ev.untukPimpinan||[]).includes("walikota");
  const fWWK = (ev.untukPimpinan||[]).includes("wakilwalikota")||ev.delegasiKeWWK;
  const wkL  = (()=>{
    if(!fWK||ev.delegasiKeWWK) return null;
    if(ev.statusWK==="hadir")       return "Wali Kota"+(ev.besertaIstriWK?" (beserta Istri)":"");
    if(ev.statusWK==="diwakilkan")  return ev.perwakilanWK||"Perwakilan WK";
    return null;
  })();
  const wwkL = (()=>{
    if(!fWWK) return null;
    if(ev.statusWWK==="hadir")      return "Wakil Wali Kota"+(ev.besertaIstriWWK?" (beserta Istri)":"");
    if(ev.statusWWK==="diwakilkan") return ev.perwakilanWWK||"Perwakilan WWK";
    return null;
  })();
  if(fWK && fWWK && multiLine){
    return [wkL||null, wwkL||null].filter(Boolean).join("\n");
  }
  return [wkL||null, wwkL||null].filter(Boolean).join(", ");
}

// ═══════════════════════════════════════════════════════
// UX: Undo Toast (batal aksi destruktif selama 5 detik)
// ═══════════════════════════════════════════════════════
let _undoTimer=null;let _undoCallback=null;
function clearUndo(){if(_undoTimer){clearTimeout(_undoTimer);_undoTimer=null;}_undoCallback=null;}
function triggerUndo(){if(_undoCallback){_undoCallback();clearUndo();}}

// ═══════════════════════════════════════════════════════
// UX: Password Strength Meter
// ═══════════════════════════════════════════════════════
function getPasswordStrength(pw){
  if(!pw)return{score:0,label:"",color:"#E2E8F0"};
  let s=0;if(pw.length>=6)s++;if(pw.length>=10)s++;
  if(/[A-Z]/.test(pw))s++;if(/[0-9]/.test(pw))s++;if(/[^A-Za-z0-9]/.test(pw))s++;
  if(s<=1)return{score:20,label:"Lemah",color:"#EF4444"};
  if(s===2)return{score:40,label:"Cukup",color:"#F59E0B"};
  if(s===3)return{score:60,label:"Sedang",color:"#EAB308"};
  if(s===4)return{score:80,label:"Kuat",color:"#22C55E"};
  return{score:100,label:"Sangat Kuat",color:"#059669"};
}
function PasswordStrengthBar({password}){
  const s=getPasswordStrength(password);
  if(!password)return null;
  return <div style={{marginTop:6}}>
    <div style={{height:4,borderRadius:4,background:"#F1F5F9",overflow:"hidden",marginBottom:3}}>
      <div style={{height:"100%",width:s.score+"%",background:s.color,borderRadius:4,transition:"all 0.4s cubic-bezier(0.34,1.56,0.64,1)"}}/>
    </div>
    <div style={{fontSize:12,fontWeight:700,color:s.color,textAlign:"right"}}>{s.label}</div>
  </div>;
}

// ── CaptchaBox: CAPTCHA matematika sederhana, tanpa layanan eksternal ──
function CaptchaBox({onValid}){
  const gen=()=>{
    const ops=["+","-","×"];
    const op=ops[Math.floor(Math.random()*ops.length)];
    let a=Math.floor(Math.random()*9)+1, b=Math.floor(Math.random()*9)+1;
    if(op==="-"&&b>a){const t=a;a=b;b=t;} // pastikan hasil positif
    const ans=op==="+"?a+b:op==="-"?a-b:a*b;
    return {soal:`${a} ${op} ${b}`,ans};
  };
  const[q,setQ]=React.useState(gen);
  const[val,setVal]=React.useState("");
  const[status,setStatus]=React.useState("idle"); // idle|ok|err
  const NAVY="#0A1628";

  const cek=()=>{
    if(parseInt(val,10)===q.ans){setStatus("ok");onValid(true);}
    else{setStatus("err");setVal("");onValid(false);setTimeout(()=>{setQ(gen());setStatus("idle");},900);}
  };

  return <div style={{marginBottom:16}}>
    <label style={{display:"block",fontSize:12,fontWeight:700,color:"#475569",marginBottom:6}}>
      Verifikasi Anti-Bot
    </label>
    <div style={{display:"flex",alignItems:"center",gap:8}}>
      {/* Kotak soal */}
      <div style={{
        padding:"10px 16px",borderRadius:10,fontWeight:800,fontSize:16,letterSpacing:2,
        background:status==="ok"?"#DCFCE7":status==="err"?"#FEE2E2":"#F1F5F9",
        color:status==="ok"?"#166534":status==="err"?"#991B1B":NAVY,
        border:"1.5px solid "+(status==="ok"?"#86EFAC":status==="err"?"#FECACA":"#CBD5E1"),
        minWidth:90,textAlign:"center",fontFamily:"monospace",transition:"all 0.2s",userSelect:"none",
      }}>
        {status==="ok"?"✓ OK":status==="err"?"✗":q.soal+" = ?"}
      </div>
      {/* Input jawaban */}
      {status!=="ok"&&<input
        type="number" value={val} placeholder="Jawaban"
        onChange={e=>{setVal(e.target.value);setStatus("idle");onValid(false);}}
        onKeyDown={e=>e.key==="Enter"&&cek()}
        style={{width:80,padding:"10px 12px",borderRadius:10,border:"1.5px solid "+(status==="err"?"#FECACA":"#e2e8f0"),
          fontSize:14,textAlign:"center",outline:"none",boxSizing:"border-box"}}
      />}
      {status!=="ok"&&<button type="button" onClick={cek}
        style={{padding:"10px 14px",borderRadius:10,border:"none",background:NAVY,color:"white",
          cursor:"pointer",fontSize:12,fontWeight:700,whiteSpace:"nowrap"}}>
        Cek ✓
      </button>}
      {/* Refresh soal */}
      {status!=="ok"&&<button type="button" onClick={()=>{setQ(gen());setVal("");setStatus("idle");onValid(false);}}
        title="Ganti soal" style={{padding:"10px",borderRadius:10,border:"1.5px solid #e2e8f0",
          background:"white",cursor:"pointer",fontSize:13,color:"#64748B"}}>
        🔄
      </button>}
    </div>
    {status==="err"&&<div style={{fontSize:13,color:"#DC2626",marginTop:4}}>Jawaban salah, soal diganti otomatis.</div>}
    {status==="ok"&&<div style={{fontSize:13,color:"#166534",marginTop:4}}>✓ Verifikasi berhasil.</div>}
  </div>;
}

// Baris superadmin hanya ditulis dari konsol /superadmin (lihat bolehKelola di api/_data.mjs).
// Teks layar pemuatan dipilih sekali per pembukaan aplikasi.
const _memuatKe=Math.floor(Math.random()*TEKS_MEMUAT.length);
const SA_DIKELOLA_KONSOL="Akun superadmin hanya dapat diubah dari konsol /superadmin.";

function RegisterModal({onClose, onSuccess}){
  useTombolKembali(onClose);
  const NAVY="#0A1628",GOLD="#C9A84C";

  const [form,setForm]=React.useState({nama:"",jabatan:"",noWA:"",username:"",password:"",konfirmasi:"",role:"pending",alasan:""});
  const [err,setErr]=React.useState("");
  const [sent,setSent]=React.useState(false);
  const [mengirim,setMengirim]=React.useState(false);
  const [captchaOK,setCaptchaOK]=React.useState(false);
  // ROLE_OPTS dihapus — role ditetapkan Kabag saat approval
  const inp={width:"100%",padding:"10px 13px",borderRadius:10,border:"1.5px solid #e2e8f0",fontSize:14,outline:"none",background:"white",boxSizing:"border-box"};
  const submit=async()=>{
    setErr("");
    if(!captchaOK)return setErr("Selesaikan verifikasi anti-bot terlebih dahulu.");
    if(!form.nama||!form.username||!form.password||!form.jabatan)return setErr("Nama, jabatan, username & password wajib diisi.");
    if(form.password!==form.konfirmasi)return setErr("Konfirmasi password tidak cocok.");
    if(form.password.length<6)return setErr("Password minimal 6 karakter.");
    const username=form.username.toLowerCase().trim();
    // `konfirmasi` adalah sandi polos — tidak boleh ikut tersimpan.
    const{konfirmasi:_k,...isian}=form;
    if(SUPA_OK){
      if(mengirim)return;
      setMengirim(true);
      try{await mintaPublik("akun_daftar",{isi:{...isian,username}});}
      catch(e){return setErr(e.message);}
      finally{setMengirim(false);}
    }else{
      const pending=loadPendingRegs();
      if(loadUsers().some(u=>u.username===username))return setErr("Username sudah digunakan.");
      if(pending.some(r=>r.username===username))return setErr("Username sudah pernah didaftarkan, menunggu persetujuan.");
      savePendingRegs([...pending,{...isian,username,password:await hashPassword(form.password),id:Date.now(),tanggal:new Date().toISOString()}]);
    }
    setSent(true);
  };
  if(sent)return(
    <div style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div style={{background:"white",borderRadius:20,padding:"36px 28px",maxWidth:380,textAlign:"center",boxShadow:"0 20px 60px rgba(0,0,0,0.3)"}}>
        <div style={{fontSize:52,marginBottom:12}}>✅</div>
        <div style={{fontSize:18,fontWeight:800,color:NAVY,marginBottom:8}}>Pendaftaran Terkirim</div>
        <div style={{fontSize:13,color:"#64748B",lineHeight:1.6,marginBottom:20}}>Permohonan akun Anda sedang menunggu persetujuan {jabatanKabag()}. Anda akan dihubungi setelah akun diaktifkan.</div>
        <button onClick={onClose} style={{padding:"12px 32px",borderRadius:10,border:"none",background:"linear-gradient(135deg,"+NAVY+",#1B4080)",color:"white",cursor:"pointer",fontWeight:700,fontSize:14}}>Tutup</button>
      </div>
    </div>
  );
  return(
    <div style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(0,0,0,0.55)",backdropFilter:"blur(4px)",overflowY:"auto",display:"flex",alignItems:"flex-start",justifyContent:"center",padding:"20px 0 40px"}}>
      <div style={{background:"white",borderRadius:20,width:"100%",maxWidth:440,margin:"0 16px",boxShadow:"0 20px 60px rgba(0,0,0,0.3)"}}>
        <div style={{background:"linear-gradient(135deg,"+NAVY+",#1B4080)",padding:"20px",borderRadius:"20px 20px 0 0"}}>
          <div style={{color:GOLD,fontSize:13,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase"}}>Prokopim Tarakan</div>
          <div style={{color:"white",fontSize:18,fontWeight:800,marginTop:3}}>Daftar Akun Baru</div>
          <div style={{color:"rgba(255,255,255,0.6)",fontSize:12,marginTop:3}}>Perlu persetujuan Kabag sebelum aktif</div>
        </div>
        <div style={{padding:"20px"}}>
          {err&&<div style={{background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:9,padding:"10px 13px",marginBottom:14,color:"#991B1B",fontSize:13}}>{err}</div>}
          {[
            {l:"Nama Lengkap",k:"nama",ph:"Nama sesuai NIP/SK"},
            {l:"Jabatan",k:"jabatan",ph:"Contoh: Staf Protokol"},
            {l:"No. WhatsApp",k:"noWA",ph:"08xxxx (opsional)"},
            {l:"Username",k:"username",ph:"Huruf kecil, tanpa spasi"},
          ].map(f=>(
            <div key={f.k} style={{marginBottom:12}}>
              <label style={{display:"block",fontSize:12,fontWeight:700,color:"#475569",marginBottom:4}}>{f.l}</label>
              <input value={form[f.k]} onChange={e=>setForm(p=>({...p,[f.k]:e.target.value}))} placeholder={f.ph} style={inp}/>
            </div>
          ))}
          <div style={{marginBottom:12,background:"#F0F9FF",borderRadius:10,padding:"10px 13px",border:"1px solid #BAE6FD"}}>
            <div style={{fontSize:12,fontWeight:700,color:"#0369A1",marginBottom:2}}>ℹ️ Hak Akses / Role</div>
            <div style={{fontSize:12,color:"#0369A1",lineHeight:1.6}}>Role/hak akses akan ditetapkan oleh <strong>Kabag Prokopim</strong> saat permohonan Anda disetujui.</div>
          </div>
          {[{l:"Password",k:"password"},{l:"Konfirmasi Password",k:"konfirmasi"}].map(f=>(
            <div key={f.k} style={{marginBottom:12}}>
              <label style={{display:"block",fontSize:12,fontWeight:700,color:"#475569",marginBottom:4}}>{f.l}</label>
              <input type="password" value={form[f.k]} onChange={e=>setForm(p=>({...p,[f.k]:e.target.value}))} style={inp}/>
              {f.k==="password"&&<PasswordStrengthBar password={form.password}/>}
            </div>
          ))}
          <div style={{marginBottom:18}}>
            <label style={{display:"block",fontSize:12,fontWeight:700,color:"#475569",marginBottom:4}}>Alasan Mendaftar (opsional)</label>
            <textarea value={form.alasan} onChange={e=>setForm(p=>({...p,alasan:e.target.value}))} rows={2} placeholder="Contoh: Staf baru Kasubbag Protokol..." style={{...inp,resize:"none"}}/>
          </div>
          <CaptchaBox onValid={ok=>setCaptchaOK(ok)}/>
          <div style={{display:"flex",gap:8}}>
            <button onClick={onClose} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #e2e8f0",background:"white",color:"#64748B",cursor:"pointer",fontWeight:600,fontSize:13}}>Batal</button>
            <button onClick={submit} style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:"linear-gradient(135deg,"+NAVY+",#1B4080)",color:"white",cursor:"pointer",fontWeight:800,fontSize:14}}>Kirim Permohonan</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==================== CONSTANTS ====================
const NAVY="#0A1628", GOLD="#D4AF5A", GREEN="#0D6B4F";
const C={
  navy:"#0A1628", navyMid:"#142238", navyLight:"#1E3254",
  gold:"#D4AF5A", goldLight:"rgba(212,175,90,0.15)",
  green:"#0D6B4F", greenBg:"#ECFDF5",
  red:"#DC2626", redBg:"#FEF2F2",
  amber:"#D97706", amberBg:"#FFFBEB",
  surface:"#F0F4FA", surfaceCard:"#FFFFFF",
  border:"#E4EAF2", borderLight:"rgba(0,0,0,0.06)",
  text:"#0F1C2E", textMid:"#4A5568", textLight:"#94A3B8",
  glass:"rgba(255,255,255,0.08)", glassBorder:"rgba(255,255,255,0.14)",
};
const ALL_ROLE_DEFS=[
  {key:"superadmin",         label:"Super Administrator",           icon:"check"},
  {key:"walikota",           label:"Wali Kota",                     icon:"circle"},
  {key:"wakilwalikota",      label:"Wakil Wali Kota",               icon:"circle2"},
  {key:"ajudan_walikota",    label:"Ajudan Wali Kota",              icon:"clip"},
  {key:"ajudan_wakilwalikota",label:"Ajudan Wakil Wali Kota",       icon:"clip"},
  {key:"timkom",             label:"Tim Komunikasi & Dokumentasi",  icon:"attach"},
  {key:"staf",               label:"Staf Protokol",                 icon:"pencil"},
  {key:"pramu_tamu",         label:"Pramu Tamu",                    icon:"pencil"},
  {key:"admin_rk",           label:"Admin Rencana Kegiatan",        icon:"pencil"},
  {key:"admin_undangan",    label:"Admin Generator Undangan",       icon:"document"},
  {key:"kasubbag_protokol",  label:"Kasubbag Protokol",             icon:"search"},
  {key:"kasubbag_komdokpim", label:"Kasubbag Komdokpim",            icon:"search"},
  {key:"kabag",              label:"Kabag Prokopim",                icon:"check"},
  {key:"mitra_kerja",        label:"Mitra Kerja Pemkot",            icon:"eye"},
  {key:"walpri",             label:"Walpri",                        icon:"eye"},
  {key:"sespri_walikota",    label:"Sespri Wali Kota",              icon:"eye"},
  {key:"sespri_wakilwalikota",label:"Sespri Wakil Wali Kota",       icon:"eye"},
  {key:"sekretaris_sekda",   label:"Sekretaris Sekda",              icon:"eye"},
];
// Peran yang boleh ditetapkan dari aplikasi utama (panel Kelola Pengguna milik
// Kabag). Superadmin hanya diberikan dan dikelola dari konsol /superadmin:
// kalau Kabag bisa membuat atau mengubah superadmin, siapa pun yang menguasai
// akun Kabag ikut menguasai seluruh sistem.
const PERAN_PANEL_KABAG=ALL_ROLE_DEFS.filter(r=>r.key!=="superadmin");
// Mode Bagian Umum: peran Kasubbag Komdokpim tidak lagi diberikan (kecuali
// untuk menampilkan peran akun yang memang masih memegangnya).
const peranPanel=(kini)=>PERAN_PANEL_KABAG.filter(r=>r.key!=="kasubbag_komdokpim"||kini==="kasubbag_komdokpim"||!samaPeran("kasubbag_protokol","kasubbag_komdokpim"));
// Workflow status jadwal — warna & label diambil dari sumber tunggal
// di src/lib/statusColors.js agar selaras dengan GuestDashboard.
const WF = JADWAL_STATUS;
// Label display per role
const ROLE_LABEL={
  superadmin:"Super Administrator",
  walikota:"Wali Kota",wakilwalikota:"Wakil Wali Kota",
  kabag:"Kabag Prokopim",
  kasubbag_protokol:"Kasubbag Protokol",kasubbag_komdokpim:"Kasubbag Komdokpim",
  ajudan:"Ajudan",
  staf:"Staf Protokol",admin_rk:"Admin Rencana Kegiatan",
  timkom:"Staf Komunikasi & Dokumentasi",
  mitra_kerja:"Mitra Kerja Pemkot",
  walpri:"Walpri",
  sespri_walikota:"Sespri Wali Kota",sespri_wakilwalikota:"Sespri Wakil Wali Kota",
  sekretaris_sekda:"Sekretaris Sekda",
};
// Peran petugas lapangan yang tugasnya sama persis. Pramu Tamu dibuat sebagai
// peran tersendiri hanya karena satu pembatasan: ia tidak boleh ditugaskan pada
// Sabtu/Minggu kecuali untuk audiensi tamu. Selain itu identik dengan Staf
// Protokol — karena itu setiap daftar kemampuan di bawah memakai tetapan ini,
// bukan menyebut "staf" satu per satu dan berisiko ada yang terlewat.
const PERAN_PETUGAS=["staf","pramu_tamu"];
// Sespri pimpinan: hanya melihat agenda pimpinannya, menerima push yang sama
// dengan ajudannya (api/_sespri.js), tanpa WhatsApp.
const PERAN_SESPRI=["sespri_walikota","sespri_wakilwalikota"];
// Pemantau kabar disposisi ke pejabat (WA otomatis / diteruskan Sespri).
const PERAN_PANTAU_DISPOSISI=["kabag","kasubbag_protokol","kasubbag_komdokpim","admin_rk"];
const agendaSespri=(e,role)=>role==="sespri_walikota"
  ?(e.untukPimpinan||[]).includes("walikota")
  :((e.untukPimpinan||[]).includes("wakilwalikota")||!!e.delegasiKeWWK);

// ── Pembatasan akhir pekan bagi Pramu Tamu ───────────────────
//
// Pramu Tamu tidak ditugaskan pada Sabtu/Minggu, KECUALI pada agenda yang
// memang audiensi tamu. Penandanya `created_from: "guest_module"` — dipasang
// saat permohonan tamu dikonversi menjadi agenda, baik dari aplikasi maupun
// dari api/guest.js.
//
// Konsekuensi yang disengaja: audiensi yang diketik manual oleh Admin RK tidak
// bertanda, sehingga ikut tertahan. Untuk itulah ada jalur penembusan dengan
// alasan tertulis — bukan melonggarkan aturannya diam-diam.
//
// Hari libur nasional BELUM ikut dihitung; aplikasi tidak punya data hari
// libur, dan menaruhnya sebagai daftar tetap di dalam kode akan basi sendiri
// tiap pergantian tahun tanpa ada yang menyadarinya. Sementara ini hari libur
// ditangani lewat jalur penembusan yang sama.
const akhirPekan=(tgl)=>{const h=tgl?new Date(tgl+"T00:00:00").getDay():-1;return h===0||h===6;};
const audiensiTamu=(ev)=>ev?.created_from==="guest_module";
const pramuTertahan=(ev)=>akhirPekan(ev?.tanggal)&&!audiensiTamu(ev);

// Tanggal jadwal dapat bergeser SESUDAH penugasan dibuat. Bila geserannya jatuh
// ke akhir pekan sementara Pramu Tamu masih tertugas, keadaan itu DITANDAI —
// bukan dicabut diam-diam: yang bersangkutan mungkin sudah diberi tahu dan
// sudah mengatur harinya. Kasubbag yang memutuskan.
const pramuTamuMelanggar=(ev)=>{
  if(!pramuTertahan(ev))return [];
  const semua=loadUsers();
  return (ev?.personil||[]).filter(un=>semua.find(u=>u.username===un)?.role==="pramu_tamu");
};

// Role hierarchy untuk penugasan: siapa bisa menugaskan siapa
const ASSIGN_ROLES={
  kasubbag_protokol:[...PERAN_PETUGAS,"admin_rk","kasubbag_protokol"],
  kasubbag_komdokpim:["timkom","kasubbag_komdokpim"],
  kabag:[...PERAN_PETUGAS,"admin_rk","timkom","ajudan_walikota","ajudan_wakilwalikota","kasubbag_protokol","kasubbag_komdokpim"],
  timkom:["timkom"],
  admin_rk:["admin_rk"],
};

// ── Struktur organisasi aktif (src/lib/struktur.js) ──────────────────────
// Superadmin dapat beralih ke struktur Bagian Umum: satu Kasubbag gabungan
// (kode peran kasubbag_protokol) memegang kewenangan Kasubbag Komdokpim juga.
// Peta label & penugasan di atas disesuaikan di tempat agar seluruh pemakainya
// ikut berganti tanpa disentuh satu per satu. Mode terakhir disimpan di
// perangkat supaya tampilan pertama sudah benar sebelum pengaturan terbaca.
const STRUKTUR_LS="jp_struktur_mode";
const ROLE_LABEL_UTAMA=ROLE_LABEL;   // dipakai komponen yang punya peta ROLE_LABEL lokal
const _asliStruktur={
  label:{kabag:ROLE_LABEL.kabag,kasubbag_protokol:ROLE_LABEL.kasubbag_protokol,kasubbag_komdokpim:ROLE_LABEL.kasubbag_komdokpim},
  def:Object.fromEntries(ALL_ROLE_DEFS.map(r=>[r.key,r.label])),
  plh:{...LABEL_PERAN},
  assign:[...ASSIGN_ROLES.kasubbag_protokol],
};
function terapkanStruktur(mode){
  const baru=mode===MODE_BARU;
  aturKasubbagGabungan(baru);
  const ganti={
    kabag:baru?"Kabag Umum":null,
    kasubbag_protokol:baru?"Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan":null,
    kasubbag_komdokpim:baru?"Kasubbag Komdokpim (struktur lama)":null,
  };
  for(const k of Object.keys(ganti)){
    ROLE_LABEL[k]=ganti[k]||_asliStruktur.label[k];
    if(k in _asliStruktur.plh)LABEL_PERAN[k]=ganti[k]||_asliStruktur.plh[k];
    const d=ALL_ROLE_DEFS.find(r=>r.key===k);if(d)d.label=ganti[k]||_asliStruktur.def[k];
  }
  ASSIGN_ROLES.kasubbag_protokol=baru?[...new Set([..._asliStruktur.assign,...ASSIGN_ROLES.kasubbag_komdokpim])]:[..._asliStruktur.assign];
}
try{terapkanStruktur(localStorage.getItem(STRUKTUR_LS));}catch{/* penyimpanan tidak tersedia → mode lama */}

// Inject CSS animasi untuk SambutanBlock loading state
if(typeof document!=="undefined"&&!document.getElementById("prokopim-anim")){
  const s=document.createElement("style");
  s.id="prokopim-anim";
  s.textContent=`
    @keyframes prokopim-spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
    @keyframes prokopim-slide{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
    @keyframes prokopim-pulse{0%,100%{opacity:1}50%{opacity:0.5}}
    .prokopim-spin{animation:prokopim-spin 1s linear infinite}
    .prokopim-pulse{animation:prokopim-pulse 1.5s ease infinite}
    .prokopim-slide{animation:prokopim-slide 1.8s ease infinite}
  `;
  document.head.appendChild(s);
}

const PAKAIAN=["PDH","PDH Batik Tarakan","Batik Lengan Panjang","Batik Korpri","Pakaian Muslim","PSL","PSR","PSH","PDUB","Pakaian Lapangan","Olahraga","Bebas Rapi","Lainnya"];
const JENIS=["Menghadiri","Sambutan","Sambutan membuka acara","Pengarahan"];

// ── Sambutan: deteksi acara butuh naskah & kredit kinerja ──
const SAMBUTAN_JENIS=["Sambutan","Sambutan membuka acara"];
function needsSambutan(ev){return SAMBUTAN_JENIS.includes(ev&&ev.jenisKegiatan);}
// Daftar username unik yang dikreditkan untuk satu naskah yang DISAHKAN
// (penyusun, kasubbag, kabag — dedup bila satu orang merangkap).
function sambutanKredit(ev){
  if(!ev||!ev.sambutanSah)return [];
  const out=[];
  [ev.sambutanPenyusun,ev.sambutanKasubbag,ev.sambutanKabag].forEach(u=>{if(u&&out.indexOf(u)===-1)out.push(u);});
  return out;
}
// Peran seseorang pada sebuah naskah (untuk label bukti)
function sambutanPeran(ev,username){
  const p=[];
  if(ev.sambutanPenyusun===username)p.push("Penyusun");
  if(ev.sambutanKasubbag===username)p.push("Penyelia");
  if(ev.sambutanKabag===username)p.push("Pengesah");
  return p.join(" & ");
}
// ── Alur pemeriksaan naskah: pemberitahuan, unggah lampiran, konteks bersama ──
// Hanya pemegang tahap berikutnya yang diberi kabar: Kasubbag saat penyusun
// mengajukan; Kabag & pengesah pengganti saat diteruskan (atau diajukan
// langsung oleh Kasubbag); penyusun dan penunjuknya saat dikembalikan atau
// disahkan. Pimpinan dan ajudan tidak diberi kabar (mereka baru melihat
// naskahnya setelah disahkan).
function kabarNaskah(jenis,ev,entri){
  const tag="naskah-"+jenis+"-"+ev.id;
  const nama=ev.namaAcara;
  if(jenis==="diajukan"&&entri&&entri.ke==="kasubbag"){
    // peranTujuan di peladen mengalihkan ke Kasubbag gabungan di mode Bagian Umum
    sendPush({targetRole:"kasubbag_komdokpim",title:"📝 Naskah menunggu telaah",body:nama+" — "+ev.tanggal,url:"/",tag});
    return;
  }
  if(jenis==="diajukan"||jenis==="diteruskan"){
    sendPush({targetRole:"kabag",title:"📝 Naskah menunggu diperiksa",body:nama+" — "+ev.tanggal,url:"/",tag});
    loadUsers().filter(u=>u.can_sahkan_naskah===true&&!u.disabled&&KASUBBAG_ROLES.includes(u.role)&&u.username!==ev.sambutanPenyusun)
      .forEach(u=>sendPush({targetUser:u.username,title:"📝 Naskah menunggu diperiksa",body:nama+" — "+ev.tanggal,url:"/",tag}));
    return;
  }
  const un=[ev.sambutanPenyusun,ev.sambutanKasubbag].filter((u,i,a)=>u&&a.indexOf(u)===i);
  const penerima=loadUsers().filter(u=>!u.disabled&&un.includes(u.username));
  if(jenis==="dikembalikan"){
    const ringkas=ringkasCatatan(entri,140);
    if(!un.length)sendPush({targetRole:"kasubbag_komdokpim",title:"↩ Naskah dikembalikan untuk diperbaiki",body:nama+(ringkas?": "+ringkas:""),url:"/",tag});
    un.forEach(u=>sendPush({targetUser:u,title:"↩ Naskah dikembalikan untuk diperbaiki",body:nama+(ringkas?": "+ringkas:""),url:"/",tag}));
    kirimWAUnik(penerima,{...infoWA(ev),event:"naskah_dikembalikan",catatanNaskah:ringkasCatatan(entri,500),jabatanPengirim:jabatanKabag()});
    return;
  }
  if(jenis==="disunting"){
    if(ev.sambutanPenyusun)sendPush({targetUser:ev.sambutanPenyusun,title:"✏️ Naskah Anda disunting langsung",body:nama+" — buka riwayat untuk melihat versi sebelumnya",url:"/",tag});
    return;
  }
  if(jenis==="disahkan"){
    un.forEach(u=>sendPush({targetUser:u,title:"✅ Naskah sambutan disahkan",body:nama+" — naskah final tercatat sebagai kinerja",url:"/",tag}));
  }
}
async function unggahLampiranNaskah(evId,file){
  const url=await storageUpload("sambutan",evId,file);
  if(!url)throw new Error("Lampiran gagal diunggah. Periksa sambungan internet, lalu coba lagi.");
  return {url,nama:file.name};
}
function kandidatPenyusun(){
  const arr=loadUsers().filter(u=>u.role==="timkom"&&!u.disabled);
  const self=loadUsers().find(u=>!u.disabled&&samaPeran(u.role,"kasubbag_komdokpim"));
  if(self&&!arr.find(u=>u.username===self.username))arr.push(self);
  return arr;
}
const PEJABAT_LAMA=["Sekda","Asisten Pemerintahan dan Kesra","Asisten Perekonomian dan Pembangunan","Asisten Administrasi Umum"];
// Daftar pejabat perwakilan mengikuti struktur: mode Bagian Umum memakai Asisten I/II.
// Pilihan pejabat perwakilan: isi Buku Pejabat bila sudah diisi (sebutannya
// sama persis dengan yang dicocokkan WA otomatis), selain itu daftar bawaan.
const daftarPejabat=()=>{const b=sebutanBuku();return b.length?b:samaPeran("kasubbag_protokol","kasubbag_komdokpim")?pejabatPerwakilan():PEJABAT_LAMA;};
const ROLES_WITH_REPORT=[...PERAN_PETUGAS,"admin_rk","kasubbag_protokol","kasubbag_komdokpim","kabag","timkom"];
const STAF_ROLES=[...PERAN_PETUGAS,"admin_rk","timkom"];
const KASUBBAG_ROLES=["kasubbag_protokol","kasubbag_komdokpim"];
// Peran yang boleh membuka rekap kinerja DIRINYA SENDIRI + cetak bukti dukung.
// Staf hanya melihat datanya sendiri — papan peringkat tim tetap milik Kabag/Kasubbag.
// Staf yang boleh melihat kalender peminjaman ruangan (lihat saja).
// Hanya staf Protokol — staf Komdokpim tidak memakai akses ini.
const KALENDER_RUANGAN_ROLES=[...PERAN_PETUGAS];
// Peran yang boleh membuat & mengelola acara daftar hadir digital.
const DAFTAR_HADIR_ROLES=["kabag","kasubbag_protokol","kasubbag_komdokpim",...PERAN_PETUGAS,"admin_rk"];
const REKAP_SAYA_ROLES=[...PERAN_PETUGAS,"admin_rk","timkom","kasubbag_protokol","kasubbag_komdokpim","kabag",
  "ajudan_walikota","ajudan_wakilwalikota"];

// ==================== USERS ====================
// ══ HASH ENGINE (SHA-256 via Web Crypto, tidak butuh library) ══
async function sha256(str){
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
}
// Hanya mode lokal (tanpa basis data); di produksi sandi diperiksa peladen.
async function verifyPassword(plain,hash){
  // Support legacy plaintext selama masa transisi
  if(!hash.startsWith("$sha256$"))return plain===hash;
  return ("$sha256$"+await sha256(plain))===hash;
}
async function hashPassword(plain){
  return "$sha256$"+await sha256(plain);
}
// Daftar akun datang dari peladen sesudah masuk, tanpa sandi atau token.
const tanpaSandi=u=>{const{password,otp_code,otp_expires,session_token,session_expires,...x}=u;return x;};
function loadUsers(){
  if(_usersCache)return _usersCache;
  try{
    const s=localStorage.getItem("jp_users");
    if(!s)return [];
    return SUPA_OK?JSON.parse(s).map(tanpaSandi):JSON.parse(s);
  }catch{return [];}
}
/** Pasang daftar akun terbaru; salinannya dipakai saat perangkat luring. */
function saveUsers(u){
  _usersCache=SUPA_OK?u.map(tanpaSandi):u;
  try{localStorage.setItem("jp_users",JSON.stringify(_usersCache));}catch{}
}
/** Buang sisa sandi (bentuk acak) yang disimpan versi lama di perangkat ini. */
function bersihkanSimpananLama(){
  if(!SUPA_OK)return;
  try{
    const u=localStorage.getItem("jp_users");
    if(u&&u.includes('"password"'))localStorage.setItem("jp_users",JSON.stringify(JSON.parse(u).map(tanpaSandi)));
    const r=loadPendingRegs();
    if(r.some(x=>x.password))savePendingRegs(r.map(tanpaSandi));
    if(typeof caches!=="undefined")caches.delete("supabase-cache").catch(()=>{});
  }catch{/* simpanan rusak: diabaikan */}
}

// ==================== BIOMETRIC (WebAuthn) ====================
function bioKey(username){return "jp_bio_"+username;}
// Biometrik lama (WebAuthn tanpa pemeriksaan peladen) sudah diganti passkey
// yang diverifikasi peladen — lihat src/lib/caraMasuk.js. bioKey tetap ada
// untuk membersihkan sisa penanda lama di localStorage.
const isNativeApp=()=>{try{return!!window.Capacitor?.isNativePlatform?.();}catch{return false;}};

// ==================== SUPABASE ====================
const SUPA_URL=import.meta.env.VITE_SUPABASE_URL||"";
// Penanda bahwa aplikasi terhubung ke peladen. Datanya diambil lewat
// src/lib/dataPeladen.js, bukan langsung dari basis data.
const SUPA_OK=!!(SUPA_URL&&import.meta.env.VITE_SUPABASE_ANON_KEY);
const forDB=ev=>{const d={...ev};if(d.sambutanFile?.startsWith("data:"))d.sambutanFile=null;if(d.sambutanDocx?.startsWith("blob:")||d.sambutanDocx?.startsWith("data:"))d.sambutanDocx=null;if(d.undanganFile?.startsWith("data:"))d.undanganFile=null;return d;};
// ── Sinkronisasi hemat egress ────────────────────────────────
// Basis data hanya ~30 MB tetapi egress menembus 6 GB/bulan: isi tabel
// terkirim ulang ratusan kali karena polling selalu menarik SELURUH tabel.
// Solusinya menarik hanya baris yang berubah sejak sinkron terakhir.
// Salinan di perangkat dan penggabungannya: src/lib/simpananJadwal.js.

// ── Pengambilan berhalaman ───────────────────────────────────
//
// Supabase memasang batas "Max rows" pada API-nya (bawaannya 1000). Permintaan
// tanpa halaman TIDAK menghasilkan galat bila melewatinya — ia hanya
// mengembalikan sebagian, diam-diam. Karena `id` jadwal berasal dari
// `Date.now()` dan urutannya menaik, yang terpotong justru jadwal PALING BARU:
// gejalanya jadwal atau usulan yang baru dibuat seperti tidak pernah ada,
// sementara yang lama baik-baik saja. Tidak ada pesan galat sama sekali.
//
// Karena itu seluruh isi tabel diambil per halaman sampai halaman kosong.
// Berhenti pada halaman yang "kurang dari yang diminta" tidak cukup: bila
// batas peladen lebih kecil daripada ukuran halaman kita, potongannya justru
// tidak terdeteksi. Satu permintaan tambahan di akhir jauh lebih murah
// daripada data yang hilang tanpa disadari.
//
// Jumlah seluruh baris diminta sekalian (Content-Range), jadi halaman kosong
// penutup hanya ditarik bila jumlahnya tidak diketahui. Lihat ambilJadwal()
// di src/lib/dataPeladen.js.
let _tandaAkses="";   // peran yang sedang dipegang; berganti saat PLH mulai atau selesai
const pemuatJadwal=buatPemuatJadwal({ambil:ambilJadwal,gudang:gudangPerangkat(),tanda:()=>_tandaAkses});
// Agenda terbatas yang dikenal perangkat ini, supaya kabar WA dan notifikasinya
// (sendWA, sendPush) tidak memuat isinya dan hanya sampai ke yang berhak.
const _agendaTerbatas=new Map();
const catatTerbatas=ev=>{if(isTerbatas(ev))_agendaTerbatas.set(String(ev.id),ev);else if(ev)_agendaTerbatas.delete(String(ev.id));};
// Seluruh jadwal terkini; biasanya hanya menarik yang berubah.
// Jadwal yang sudah dibatalkan tidak pernah masuk ke layar (lib/jadwalBatal.js).
const dbLoadAll=async()=>{if(!SUPA_OK)return null;const rows=await pemuatJadwal.muat();catatSinkron();return tanpaBatal(rows);};
const dbLoadArsipBatal=async()=>(SUPA_OK?(await pemuatJadwal.muat()).filter(sudahBatal):[]);
// Hanya baris yang berubah. Mengembalikan null bila tidak bisa dipakai,
// supaya pemanggil jatuh kembali ke dbLoadAll().
const dbLoadChanged=async()=>{if(!SUPA_OK)return null;const rows=await pemuatJadwal.berubah();if(rows)catatSinkron();return rows;};
// Galat dilempar pemanggilnya: perubahan yang tidak tersimpan tidak boleh
// tampak berhasil di layar.
const _belumTersimpan=new Set();   // agenda baru yang belum pernah berhasil disimpan
async function dbUpsert(ev){
  catatTerbatas(ev);
  if(!SUPA_OK)return;
  _belumTersimpan.add(String(ev.id));
  await berurutan(ev.id,async()=>{await simpanJadwal(ev.id,forDB(ev));_belumTersimpan.delete(String(ev.id));});
}
// Agenda yang sudah ada: hanya bagian yang berubah yang dikirim, supaya jawaban
// pimpinan yang belum dimuat layar ini tidak tertimpa. `ev` = isi utuh di layar.
async function dbUbah(ev,ubahan){
  catatTerbatas(ev);
  if(!SUPA_OK)return null;
  return berurutan(ev.id,async()=>{
    if(_belumTersimpan.has(String(ev.id))){await simpanJadwal(ev.id,forDB(ev));_belumTersimpan.delete(String(ev.id));return null;}
    return ubahJadwal(ev.id,{...ubahan,ubah:forDB(ubahan.ubah)});
  });
}
const GALAT_SIMPAN="⚠ Gagal menyimpan ke server — perubahan mungkin belum tersimpan. Periksa koneksi.";
const kabarGagalSimpan=e=>{console.error(e);if(_toast.fn)_toast.fn([404,409].includes(e?.status)?"⚠ "+e.message:GALAT_SIMPAN,"error");};
async function dbDelete(id){if(SUPA_OK)await hapusJadwal(id);}

async function storageUpload(bucket,evId,file,hintNama,terbatas=false){
  if(!SUPA_OK)return null;
  // Tangani File dan Blob — Blob tidak punya .name
  const rawName = hintNama || file.name || "berkas";
  const nama = rawName + (rawName.includes(".") ? "" : (file.type==="application/pdf"?".pdf":".jpg"));
  try { return await unggahBerkas(bucket,evId,file,nama,terbatas||_agendaTerbatas.has(String(evId).split("/")[0])); }
  catch(e) { console.warn("[storageUpload] gagal:",e.message); return null; }
}
// Hasil editor naskah (PDF + Word format baku dari peladen) → penyimpanan.
// Word hasil editor menjadi sumber suntingan berikutnya (impor ulangnya persis
// sama), ditandai sambutanBaku. Mengembalikan patch berkas untuk agenda.
const DOCX_MIME_NASKAH="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
async function unggahHasilEditor(evId,hasil){
  const pdfName=hasil.fileName+".pdf",docxName=hasil.fileName+".docx";
  const pdf=new File([blobDari(hasil.pdfBase64,"application/pdf")],pdfName,{type:"application/pdf"});
  const docx=new File([blobDari(hasil.docxBase64,DOCX_MIME_NASKAH)],docxName,{type:DOCX_MIME_NASKAH});
  const [pdfUrl,docxUrl]=await Promise.all([storageUpload("sambutan",evId+"/pdf",pdf),storageUpload("sambutan",evId+"/docx",docx)]);
  if(!pdfUrl||!docxUrl){
    if(SUPA_OK){
      [pdfUrl,docxUrl].forEach(u=>{if(u)storageDelete("sambutan",u).catch(()=>{});});
      throw new Error("Naskah gagal diunggah. Periksa sambungan internet, lalu coba lagi.");
    }
    return {sambutanFile:"data:application/pdf;base64,"+hasil.pdfBase64,sambutanNama:pdfName,sambutanDocx:null,sambutanDocxNama:"",sambutanBaku:false};
  }
  return {sambutanFile:pdfUrl,sambutanNama:pdfName,sambutanDocx:docxUrl,sambutanDocxNama:docxName,sambutanBaku:true};
}
// Kompresi file ke maks 1MB sebelum upload
// - Gambar: iterasi turunkan kualitas JPEG sampai ≤1MB
// - PDF  : tidak bisa dikompres di browser, upload apa adanya
async function compressFileTo1MB(file){
  const MAX=1*1024*1024;
  if(file.type==="application/pdf"){
    // PDF tak bisa dikompres di browser — kembalikan apa adanya
    return file;
  }
  return new Promise(resolve=>{
    const img=new Image();
    const url=URL.createObjectURL(file);
    img.onload=()=>{
      URL.revokeObjectURL(url);
      // Scale-down dimensi jika sangat besar
      const MAX_DIM=2560;
      let w=img.width,h=img.height;
      if(w>MAX_DIM||h>MAX_DIM){
        if(w>h){h=Math.round(h*MAX_DIM/w);w=MAX_DIM;}
        else{w=Math.round(w*MAX_DIM/h);h=MAX_DIM;}
      }
      const canvas=document.createElement("canvas");
      canvas.width=w;canvas.height=h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      // Iterasi turunkan kualitas sampai ≤ 1MB
      const toFile=(dataUrl)=>{
        const arr=dataUrl.split(","),mime="image/jpeg";
        const bstr=atob(arr[1]);const n=bstr.length;
        const u8=new Uint8Array(n);
        for(let i=0;i<n;i++)u8[i]=bstr.charCodeAt(i);
        return new File([u8],file.name.replace(/\.[^.]+$/,"")+"_compressed.jpg",{type:mime});
      };
      const tryQ=(q)=>{
        const dataUrl=canvas.toDataURL("image/jpeg",q);
        // estimasi ukuran dari base64 length
        const est=Math.round((dataUrl.length-dataUrl.indexOf(",")-1)*3/4);
        if(est<=MAX||q<=0.08){resolve(toFile(dataUrl));}
        else{tryQ(parseFloat((q-0.08).toFixed(2)));}
      };
      tryQ(0.82);
    };
    img.onerror=()=>resolve(file);
    img.src=url;
  });
}

async function storageDelete(bucket,url){
  if(SUPA_OK&&url)await hapusBerkas(bucket,url);
}

// ==================== DAFTAR AKUN ====================
let _usersCache = null; // module-level cache
const PESAN_GANGGUAN = "Basis data sedang terganggu, jadi login belum bisa diproses. Silakan coba lagi beberapa menit lagi.";

// ==================== HELPERS ====================
const HARI_ID=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const getHari=d=>d?HARI_ID[new Date(d+"T00:00:00").getDay()]:"";
const fmt=d=>d?new Date(d+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}):"--";
const localDateStr=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const fmtShort=d=>d?new Date(d+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"--";
const toMin=t=>{if(!t)return 0;const[h,m]=t.split(":").map(Number);return h*60+m;};
const todayStr=()=>localDateStr();
const tomorrowStr=()=>{const d=new Date();d.setDate(d.getDate()+1);return localDateStr(d);};
const weekStart=()=>{const d=new Date();d.setDate(d.getDate()-d.getDay()+1);return localDateStr(d);};
const weekEnd=()=>{const d=new Date();d.setDate(d.getDate()-d.getDay()+7);return localDateStr(d);};
const monthStart=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-01";};
const monthEnd=()=>{const _d=new Date();return localDateStr(new Date(_d.getFullYear(),_d.getMonth()+1,0));};
// ==================== WAKTU MULAI & SELESAI ====================
// Agenda menyimpan `jam` (wajib) dan `jamSelesai` (opsional, boleh kosong bila
// penyelenggara belum memberi informasi). Agenda lama tidak punya `jamSelesai`
// sama sekali, jadi semua helper di bawah harus aman terhadap nilai kosong.
// Jam ditulis menurut waktu setempat acara; zonanya di `zona` (WIB/WITA/WIT,
// kosong = WITA). Konversi, urutan, dan benturan ada di lib/zona.js.

// Jam selesai dianggap sah hanya bila lebih besar dari jam mulai (acara yang
// melewati tengah malam ditolak di validasi form, jadi tak perlu ditangani).
const jamSelesaiValid=ev=>!!(ev&&ev.jam&&ev.jamSelesai&&toMin(ev.jamSelesai)>toMin(ev.jam));

// "09:00 – 11:00" bila jam selesai diketahui, selain itu "09:00".
// Rentang jam untuk layar, menurut zona perangkat: "09:00 – 11:00". Acara di
// zona lain diberi jam setempatnya: "10:00 WITA (09:00 WIB setempat)".
const fmtJam=ev=>{if(!ev||!ev.jam)return "";const ke=zonaPerangkat();return zonaAcara(ev)===ke?jamMenurut(ev,ke).teks:fmtJamZona(ev,ke);};
// Jam mulai saja, untuk tempat sempit: "10:00", atau "10:00 (09:00 WIB)".
const jamLayar=ev=>{if(!ev||!ev.jam)return "";const ke=zonaPerangkat(),z=zonaAcara(ev),m=jamMenurut(ev,ke).mulai;return z===ke?m:m+" ("+ev.jam+" "+z+")";};
// Keterangan zona di bawah jam pada cetakan: jam setempat + padanan WITA.
const zonaCetak=ev=>{const z=zonaAcara(ev);return z==="WITA"?"WITA":z+" (= "+jamMenurut(ev,"WITA").teks+" WITA)";};
// Versi berzona untuk layar: menurut zona perangkat pengguna, ditambah jam
// setempat bila acaranya di zona lain — "10:00 WITA (09:00 WIB setempat)".
// Untuk pesan yang dikirim ke orang lain pakai fmtJamDuaZona (lib/zona.js).
const fmtJamWita=ev=>fmtJamZona(ev,zonaPerangkat());
// Saat mulai acara sebagai Date, memperhitungkan zona acara (bukan jam HP).
// `jamCadangan` dipakai bila jam kosong, mengikuti perilaku lama tiap layar.
const tglAcara=(ev,jamCadangan)=>new Date(epochMulai(ev&&!ev.jam&&jamCadangan?{...ev,jam:jamCadangan}:ev));
// Untuk kolom sempit (kalender, timeline, tabel): jam mulai di baris atas dan
// jam selesai di baris kecil di bawahnya, agar rentang tidak memaksa kolom
// melebar. Bila jam selesai kosong, tampilannya persis seperti sebelumnya.
// Jam ditampilkan menurut zona perangkat; acara di zona lain diberi baris
// kecil berisi jam setempatnya ("09:00 WIB").
const JamRingkas=({ev})=>{
  const ke=zonaPerangkat(),z=zonaAcara(ev),j=jamMenurut(ev,ke);
  const kecil={display:"block",fontSize:10,fontWeight:600,opacity:0.75,whiteSpace:"nowrap"};
  return <>{j.mulai}{j.selesai&&<span style={kecil}>{"s.d. "+j.selesai}</span>}{z!==ke&&ev&&ev.jam&&<span style={kecil} title={"Waktu setempat "+z}>{ev.jam+" "+z}</span>}</>;
};

// `untukPimpinan` dibungkus `||[]` karena sejak daftar periksa Kabag fungsi ini
// dipanggil saat render, bukan hanya saat submit: satu jadwal lama tanpa kolom
// itu cukup untuk melempar galat dan memblankan layar persetujuan.
// Waktu dibandingkan dalam waktu nyata, jadi 09.00 WIB tidak dianggap
// berbenturan dengan 09.00 WITA (keduanya terpaut satu jam).
const hasConflict=(events,ev)=>(events||[]).some(e=>e.id!==ev.id&&e.alur==="disetujui"&&(e.untukPimpinan||[]).some(p=>(ev.untukPimpinan||[]).includes(p))&&waktuBertumpuk(e,ev));

// ==================== USULAN PERUBAHAN JADWAL TERBIT ====================
// Jadwal yang sudah terbit tidak boleh langsung diubah. Admin RK mengajukan
// usulan, Kasubbag Protokol meninjau, lalu Kabag menyetujui — barulah nilai
// baru ditimpakan ke jadwal.
//
// Selama usulan berjalan `alur` TETAP "disetujui" sehingga jadwal tidak hilang
// dari tampilan publik, dan nilai yang tampil tetap nilai LAMA. Nilai usulan
// menumpang di `usulanEdit` sampai disetujui. Polanya meniru `alurHapus`
// (pengajuan pembatalan) yang sudah lebih dulu ada.
//
// Field baru semuanya menumpang di blob JSON kolom `data`, jadi tidak perlu
// migrasi basis data dan jadwal lama tetap sah apa adanya:
//   alurEdit           null | "menunggu_kasubbag" | "menunggu_kabag"
//   usulanEdit         objek berisi nilai form yang diusulkan
//   alasanEdit         alasan dari Admin RK (wajib)
//   catatanEditKasubbag / catatanEditKabag   alasan penolakan
const FIELD_USULAN=[
  {k:"tanggal",        l:"Tanggal"},
  {k:"jam",            l:"Jam Mulai"},
  {k:"jamSelesai",     l:"Jam Selesai"},
  {k:"zona",           l:"Zona Waktu"},
  {k:"namaAcara",      l:"Nama Acara"},
  {k:"penyelenggara",  l:"Penyelenggara"},
  {k:"kontak",         l:"Narahubung"},
  {k:"buktiUndangan",  l:"No. Surat"},
  {k:"lokasi",         l:"Lokasi"},
  {k:"pakaian",        l:"Pakaian"},
  {k:"jenisKegiatan",  l:"Jenis Kegiatan"},
  {k:"catatan",        l:"Catatan"},
  {k:"untukPimpinan",  l:"Untuk Pimpinan"},
  {k:"besertaIstriWK", l:"Beserta Istri (Wali Kota)"},
  {k:"besertaIstriWWK",l:"Beserta Istri (Wakil Wali Kota)"},
  {k:"undanganNama",   l:"Berkas Undangan", cmp:"undanganFile"},
];

// Perubahan tanggal, jam, atau zona membatalkan kesediaan hadir yang sudah
// dikonfirmasi, karena kesediaan itu terikat pada waktu acara (`bedaWaktu`).
// Jadwal lama tidak punya `zona` — kosong dan "WITA" bernilai sama.
const nilaiField=(obj,k)=>k==="zona"?zonaAcara(obj):(obj||{})[k];

const _labelNilai=(k,v)=>{
  if(k==="untukPimpinan"){
    const nama={walikota:"Wali Kota",wakilwalikota:"Wakil Wali Kota"};
    const arr=Array.isArray(v)?v:[];
    return arr.length?arr.map(x=>nama[x]||x).join(", "):"—";
  }
  if(k==="besertaIstriWK"||k==="besertaIstriWWK")return v?"Ya":"Tidak";
  if(k==="zona")return v||"WITA";
  const s=String(v==null?"":v).trim();
  return s||"—";
};

// Daftar field yang benar-benar berubah, untuk ditampilkan ke penyetuju.
// Tanpa ini Kasubbag dan Kabag harus menebak apa yang diubah Admin RK.
//
// Sebagian field dibandingkan lewat field lain (`cmp`): berkas undangan
// dinilai dari tautannya, bukan namanya, supaya penggantian berkas dengan
// nama file yang kebetulan sama tetap terdeteksi.
function hitungDiffUsulan(ev,usulanAsli){
  if(!ev||!usulanAsli)return [];
  // Usulan yang dibuat sebelum zona ikut dikirim: zonanya tidak diubah.
  const usulan=usulanAsli.zona===undefined?{...usulanAsli,zona:ev.zona}:usulanAsli;
  return FIELD_USULAN
    .map(({k,l,cmp})=>({
      key:k,
      label:l,
      berubah:String((cmp?ev[cmp]:nilaiField(ev,k))||"")!==String((cmp?usulan[cmp]:nilaiField(usulan,k))||""),
      dari:_labelNilai(k,nilaiField(ev,k)),
      ke:_labelNilai(k,nilaiField(usulan,k)),
    }))
    .filter(d=>d.berubah||d.dari!==d.ke)
    .map(({key,label,dari,ke})=>({key,label,dari,ke}));
}

// Membuang undangan yang tidak lagi dirujuk agenda. Dipanggil SESUDAH agenda
// tersimpan (lihat src/lib/berkasAgenda.js). Kegagalan hapus sengaja tidak
// menghentikan alur: berkas menganggur jauh lebih ringan akibatnya.
function buangUndanganLama(lama,baru){
  undanganDitinggalkan(lama,baru).forEach(url=>storageDelete("undangan",url).catch(e=>console.warn("Sisa berkas undangan:",e?.message||e)));
}

/**
 * Lencana umur usulan perubahan — aturannya di `src/lib/usulan.js`.
 * Tidak menghasilkan apa pun bila belum perlu ditandai.
 */
function UmurUsulan({ev,rapat,pantau}){
  const u=umurUsulan(ev);
  if(!u)return null;
  const ikon=u.tingkat==="merah"?"⏰":u.tingkat==="kuning"?"⏳":"\u{1f5c3}";
  return <div style={{display:"inline-flex",alignItems:"center",gap:6,
    background:u.bg,border:"1.5px solid "+u.garis,color:u.warna,
    borderRadius:8,padding:rapat?"5px 10px":"4px 10px",
    fontSize:rapat?11.5:12,fontWeight:700,lineHeight:1.45,marginTop:rapat?0:5}}>
    <span aria-hidden="true">{ikon}</span><span>{pantau&&u.labelPantau?u.labelPantau:u.label}</span>
  </div>;
}

/**
 * Kartu PANTAU usulan perubahan yang masih berada di tahap sebelumnya.
 *
 * Kabag perlu mengetahui usulan yang belum sampai ke mejanya — untuk tahu
 * apa yang sedang berjalan dan berapa lama sudah menunggu. Tanpa ini, usulan
 * yang masih di Kasubbag hanya tampak sebagai jadwal biasa bertanda
 * "disetujui", tanpa petunjuk apa pun bahwa ada perubahan yang sedang
 * diajukan atasnya.
 *
 * SENGAJA TANPA TOMBOL KEPUTUSAN. Ini jendela, bukan pintu: urutan
 * kewenangannya tetap Kasubbag lebih dulu, baru Kabag. Menaruh tombol di sini
 * akan melangkahi tahap yang belum selesai — dan itu justru yang tidak
 * dikehendaki.
 */
function UsulanPantau({ev,labelTahap}){
  return <div style={{background:"white",borderRadius:12,marginBottom:10,border:"1.5px solid #E2E8F0",overflow:"hidden",opacity:0.94}}>
    <div style={{background:"#F8FAFC",padding:"10px 14px",borderBottom:"1px solid #E2E8F0"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:3}}>
        <span style={{fontSize:11,fontWeight:800,letterSpacing:.6,textTransform:"uppercase",
          background:"#E2E8F0",color:"#475569",borderRadius:6,padding:"2px 7px"}}>Pantau</span>
        <span style={{fontSize:13,fontWeight:800,color:"#334155"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</span>
      </div>
      <div style={{fontSize:13,color:"#64748B"}}>🕐 {fmtJamWita(ev)} · 📅 {ev.tanggal}</div>
      <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>
        Diusulkan oleh: {(loadUsers().find(u=>u.username===(ev.usulanEditOleh||ev.submittedBy))||{}).nama
          ||(ev.usulanEditOleh||ev.submittedBy||"—")}
      </div>
      <UmurUsulan ev={ev} pantau/>
    </div>
    <div style={{padding:"11px 14px"}}>
      <div style={{background:"#FFFBEB",border:"1.5px solid #FDE68A",borderRadius:9,padding:"8px 11px",
        fontSize:12,color:"#78350F",fontWeight:600,lineHeight:1.55,marginBottom:9}}>
        ⏳ Masih menunggu {labelTahap}. Keputusan Anda tersedia setelah usulannya diteruskan.
      </div>
      <DiffUsulan ev={ev} rapat/>
    </div>
  </div>;
}

// Kartu perbandingan "nilai lama → nilai baru" untuk peninjau.
function DiffUsulan({ev,rapat}){
  const diff=hitungDiffUsulan(ev,ev&&ev.usulanEdit);
  const ubahWaktu=!!ev.usulanEdit&&!!bedaWaktu(ev,ev.usulanEdit);
  const sudahKonfirmasi=!!(ev.statusWK||ev.statusWWK);
  return <div style={{borderRadius:9,border:"1.5px solid #BFDBFE",overflow:"hidden",background:"white"}}>
    <div style={{background:"#EFF6FF",padding:"8px 12px",fontSize:12,fontWeight:800,color:"#1D4ED8"}}>
      {"✏️ Usulan Perubahan — "+diff.length+" field"}
    </div>
    {ev.alasanEdit&&<div style={{padding:"8px 12px",fontSize:12,color:"#475569",borderBottom:"1px solid #E2E8F0",lineHeight:1.5}}>
      <span style={{fontWeight:700,color:"#334155"}}>Alasan: </span>{ev.alasanEdit}
    </div>}
    {diff.length===0
      ?<div style={{padding:"10px 12px",fontSize:12,color:"#94A3B8"}}>Tidak ada field yang berubah.</div>
      :<div style={{padding:rapat?"6px 10px":"8px 12px"}}>
        {diff.map((d,i)=>(
          <div key={d.label} style={{display:"flex",gap:8,alignItems:"flex-start",padding:"5px 0",borderTop:i===0?"none":"1px dashed #E2E8F0"}}>
            <div style={{fontSize:12,fontWeight:700,color:"#475569",minWidth:100,flexShrink:0}}>{d.label}</div>
            <div style={{flex:1,minWidth:0,fontSize:12,lineHeight:1.5}}>
              <span style={{color:"#94A3B8",textDecoration:"line-through",wordBreak:"break-word"}}>{d.dari}</span>
              <span style={{color:"#94A3B8",margin:"0 6px"}}>→</span>
              <span style={{color:"#0F172A",fontWeight:700,wordBreak:"break-word"}}>{d.ke}</span>
              {/* Pergantian dokumen tidak boleh disetujui tanpa melihat isinya. */}
              {d.key==="undanganNama"&&<span style={{display:"flex",gap:8,marginTop:4}}>
                {ev.undanganFile&&<TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas undangan lama" subjudul={ev.namaAcara}
                  style={{fontSize:12,fontWeight:700,color:"#64748B",background:"white",border:"1px solid #E2E8F0",borderRadius:6,padding:"2px 8px"}}>
                  Buka berkas lama
                </TombolBerkas>}
                {(ev.usulanEdit||{}).undanganFile&&<TombolBerkas url={ev.usulanEdit.undanganFile} nama={ev.usulanEdit.undanganNama} judul="Berkas undangan usulan" subjudul={ev.namaAcara}
                  style={{fontSize:12,fontWeight:700,color:"#1D4ED8",border:"1px solid #BFDBFE",background:"#EFF6FF",borderRadius:6,padding:"2px 8px"}}>
                  Buka berkas usulan
                </TombolBerkas>}
              </span>}
            </div>
          </div>
        ))}
      </div>}
    {ubahWaktu&&sudahKonfirmasi&&<div style={{padding:"8px 12px",background:"#FFFBEB",borderTop:"1px solid #FDE68A",fontSize:12,color:"#92400E",fontWeight:600,lineHeight:1.5}}>
      ⚠ Tanggal/jam berubah — konfirmasi kehadiran pimpinan akan direset dan perlu ditegaskan ulang.
    </div>}
  </div>;
}

// ==================== TIMELINE AUDIT JADWAL ====================
// Setiap transisi alur (dan event penting seperti delegasi, upload berkas)
// dicatat di ev.timeline sebagai array. UI menampilkan ini di kartu antrian
// agar admin_rk, kasubbag, dan kabag bisa periksa "siapa-melakukan-apa-kapan".

function inferTimelineAction(from, to, prevEv, patch) {
  if (from === "draft"             && to === "menunggu_kasubbag") return "submit";
  if (from === "menunggu_kasubbag" && to === "menunggu_kabag")    return "forward_to_kabag";
  if (from === "menunggu_kasubbag" && to === "ditolak")           return "return_by_kasubbag";
  if (from === "menunggu_kabag"    && to === "disetujui")         return "publish";
  if (from === "menunggu_kabag"    && to === "ditolak")           return "reject_by_kabag";
  if (from === "menunggu_kabag"    && to === "menunggu_kasubbag") return "recall_by_kabag";
  if (from === "disetujui"         && to === "menunggu_kasubbag") return "recall_published";
  if (from === "ditolak"           && to === "menunggu_kasubbag") return "resubmit";
  if (to === "draft")                                              return "back_to_draft";
  return "update_alur";
}

const namaAkun = un => loadUsers().find(u => u.username === un)?.nama || un;
function appendTimelineEntries(prevEv, patch, actor) {
  if (!actor || !prevEv) return null;
  const at = new Date().toISOString();
  // actor_role sengaja peran ASLI, bukan peran yang diampu. Bila PLH dicatat
  // begitu saja sebagai "kabag", pembaca jejak setahun kemudian akan mengira
  // Kabag sendiri yang memutus. Pendelegasiannya dilekatkan di sebelahnya.
  const base = { actor: actor.username, actor_role: actor.role, at, ...(jejakPlh(actor) || {}) };
  const out = [];

  // 1. Perubahan alur (workflow transition)
  if (patch.alur !== undefined && patch.alur !== prevEv.alur) {
    out.push({
      ...base,
      action: inferTimelineAction(prevEv.alur, patch.alur, prevEv, patch),
      from:   prevEv.alur,
      to:     patch.alur,
      // Ringkasan daftar periksa dilekatkan bila ada. Inilah satu-satunya
      // hal yang tersimpan dari centang itu — centangnya sendiri sesaat.
      note:   patch.catatanTolak || patch.catatanKabag || patch.catatanKasubbag || patch._periksa || null,
    });
  }

  // 1z. Agenda terbatas: ditandai, daftarnya diubah, atau dibuka kembali.
  if ("terbatas" in patch || "bolehLihat" in patch)
    out.push(...catatanAkses(prevEv, { ...prevEv, ...patch }, base, namaAkun));

  // 1a. Permintaan pembatalan: diajukan → diteruskan Kasubbag → ditolak.
  //     Persetujuannya dicatat lib/jadwalBatal.js.
  if (patch.alurHapus !== undefined && (patch.alurHapus || null) !== (prevEv.alurHapus || null)) {
    const ke = patch.alurHapus || null;
    out.push({
      ...base,
      action: !ke ? "batal_ditolak" : prevEv.alurHapus ? "batal_diteruskan" : "batal_diajukan",
      note: ke && !prevEv.alurHapus ? patch.alasanHapus || null : null,
    });
  }

  // 1b. Sespri menandai disposisi kehadiran sudah diteruskan ke pejabat.
  //     Penanda gugur sendiri bila kehadiran berubah lagi (lib/teruskanDisposisi.js).
  const dt = patch._diteruskan;
  if (dt && (dt.pim === "wk" || dt.pim === "wwk") && dt.ke) {
    out.push({ ...base, action: aksiTerusan(dt.pim, dt.jenis), to: String(dt.ke) });
  }

  // 2. Disposisi / delegasi WK ke WWK
  if (patch.delegasiKeWWK === true && !prevEv.delegasiKeWWK) {
    out.push({ ...base, action: "delegasi_to_wwk" });
  }
  if (patch.delegasiKeWWK === false && prevEv.delegasiKeWWK) {
    out.push({ ...base, action: "cancel_delegasi" });
  }

  // 3. Upload berkas
  if (patch.undanganFile && patch.undanganFile !== prevEv.undanganFile) {
    // `mengganti`: berkasnya sudah ada sebelumnya (dibaca IKU 2).
    out.push({ ...base, action: "upload_undangan", note: patch.undanganNama || "", ...(prevEv.undanganFile ? { mengganti: true } : {}) });
  }
  if (patch.sambutanFile && patch.sambutanFile !== prevEv.sambutanFile) {
    out.push({ ...base, action: "upload_sambutan", note: patch.sambutanNama || "" });
  }

  // ── FASE PELAKSANAAN (setelah disetujui) ──────────────────────
  // 4. Kehadiran WK / WWK: status, pergantian pejabat yang mewakili, dan
  //    pembatalan konfirmasi (lib/jejakKehadiran.js). Dulu hanya perubahan
  //    status yang tercatat, sehingga "Sekda → Asisten" tidak terlihat.
  out.push(...entriJejakKehadiran(perubahanKehadiran(prevEv, { ...prevEv, ...patch }), base));

  // 5. Disposisi WWK ke jajaran
  if (patch.delegasiWWKJajaran === true && !prevEv.delegasiWWKJajaran) {
    out.push({ ...base, action: "delegasi_jajaran" });
  }

  // 6. Penugasan personil
  if (patch.personil !== undefined &&
      JSON.stringify(patch.personil || []) !== JSON.stringify(prevEv.personil || [])) {
    // Alasan penembusan aturan akhir pekan ikut dicatat. Tanpa itu, kelonggaran
    // A3 tidak berbeda dari tidak ada aturan sama sekali — tidak ada yang bisa
    // ditanyai setahun kemudian mengapa Pramu Tamu bertugas di hari Minggu.
    var _catatanTugas = (patch.personil || []).length + " personil";
    if (patch._alasanAkhirPekan) {
      _catatanTugas += " · Pramu Tamu di akhir pekan: " + patch._alasanAkhirPekan;
    }
    // Nama dicatat supaya IKU 2 tahu sejak kapan petugas protokol ditugaskan.
    out.push({ ...base, action: "penugasan_personil", note: _catatanTugas, personil: patch.personil || [] });
  }

  // 7. Naskah sambutan disahkan, dibatalkan, atau dihapus
  if (patch.sambutanSah === true && !prevEv.sambutanSah) {
    out.push({ ...base, action: "sambutan_disahkan" });
  }
  // Alur pemeriksaan: diajukan dan dikembalikan (dengan ringkasan catatan)
  // Penyusun mengajukan (ke telaah Kasubbag, atau langsung ke Kabag bila
  // penyusunnya Kasubbag); Kasubbag meneruskan hasil telaah ke Kabag.
  if (patch.sambutanStatus === "telaah" && prevEv.sambutanStatus !== "telaah") {
    out.push({ ...base, action: "sambutan_diajukan" });
  }
  if (patch.sambutanStatus === "diajukan" && prevEv.sambutanStatus !== "diajukan") {
    out.push({ ...base, action: prevEv.sambutanStatus === "telaah" ? "sambutan_diteruskan" : "sambutan_diajukan" });
  }
  const _bukaKembali = patch.sambutanStatus === "perbaikan" && prevEv.sambutanSah;
  if (patch.sambutanStatus === "perbaikan" && prevEv.sambutanStatus !== "perbaikan") {
    out.push({ ...base, action: _bukaKembali ? "sambutan_dibuka_kembali" : "sambutan_dikembalikan", note: ringkasCatatan((patch.sambutanRiwayat || []).slice(-1)[0], 160) });
  }
  const _entriAkhir = (patch.sambutanRiwayat || []).slice(-1)[0];
  if (_entriAkhir && _entriAkhir.aksi === "disunting" && patch.sambutanFile && patch.sambutanFile !== prevEv.sambutanFile) {
    out.push({ ...base, action: "sambutan_disunting" });
  }
  if (patch.sambutanFile === null && prevEv.sambutanFile) {
    out.push({ ...base, action: "sambutan_dihapus", note: prevEv.sambutanNama || "" });
  } else if (patch.sambutanSah === false && prevEv.sambutanSah && !_bukaKembali) {
    out.push({ ...base, action: "sambutan_dibatalkan" });
  }

  // 8. Evaluasi pasca kegiatan. Rilis berita Newsroom menumpang di objek yang
  //    sama (news_*), tetapi dicatat sebagai langkahnya sendiri di bawah.
  const bacaObj = (o) => {
    let d = o || {};
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
    return d || {};
  };
  const tanpaRilis = (o) => {
    const salin = { ...bacaObj(o) };
    Object.keys(salin).forEach(k => { if (k.startsWith("news_")) delete salin[k]; });
    return salin;
  };
  if (patch.evaluasi !== undefined &&
      JSON.stringify(tanpaRilis(patch.evaluasi)) !== JSON.stringify(tanpaRilis(prevEv.evaluasi))) {
    out.push({ ...base, action: "evaluasi_diisi" });
  }

  // 8d. Supervisi lapangan yang dicatat sendiri oleh pegawai (mis. Kabag
  //     turun mengawasi kegiatan tanpa tercantum sebagai personel). Hanya
  //     catatan milik pelaku yang dibandingkan, karena hanya itu yang boleh ia ubah.
  if (patch.supervisi !== undefined) {
    const milik = (o) => { let d = o || {}; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } } return (d || {})[actor.username] || null; };
    const lama = milik(prevEv.supervisi), baru = milik(patch.supervisi);
    if (baru && !lama) out.push({ ...base, action: "supervisi_dicatat", note: [baru.jamTiba, baru.jamSelesai].filter(Boolean).join("–") || null });
    else if (!baru && lama) out.push({ ...base, action: "supervisi_dibatalkan" });
  }

  // 8c. Arahan pimpinan untuk tim. Dulu tersimpan diam-diam: tidak tercatat
  //     di riwayat dan tidak dikabarkan kepada siapa pun.
  if (patch.catatanPimpinan !== undefined && String(patch.catatanPimpinan || "").trim() !== String(prevEv.catatanPimpinan || "").trim()) {
    const isi = String(patch.catatanPimpinan || "").trim();
    out.push({ ...base, action: isi ? "arahan_pimpinan" : "arahan_dihapus", note: isi ? isi.slice(0, 300) : null });
  }

  // 8b. Caption berita dan rilis (Newsroom). Waktunya menjadi dasar IKU 3 —
  //     berita paling lambat 24 jam sesudah acara (lib/indikatorKinerja.js).
  const LANGKAH_CAPTION = { menunggu: "caption_diajukan", disetujui: "caption_disetujui", revisi: "caption_revisi" };
  if (patch.captionStatus !== undefined && patch.captionStatus !== prevEv.captionStatus && LANGKAH_CAPTION[patch.captionStatus]) {
    out.push({ ...base, action: LANGKAH_CAPTION[patch.captionStatus], note: patch.captionStatus === "revisi" ? (patch.captionCatatan || null) : null });
  }
  // Pilihan manual postingan Instagram mengubah angka IKU 3, jadi dicatat.
  if (patch.beritaTerbit !== undefined && JSON.stringify(patch.beritaTerbit) !== JSON.stringify(prevEv.beritaTerbit || null)) {
    out.push({ ...base, action: patch.beritaTerbit ? (patch.beritaTerbit.dicatat ? "berita_dicatat" : "berita_dipilih") : "berita_pilihan_dibatalkan", note: patch.beritaTerbit ? patch.beritaTerbit.permalink : null });
  }
  if (patch.beritaTolak !== undefined && (patch.beritaTolak || []).length > (prevEv.beritaTolak || []).length) {
    out.push({ ...base, action: "berita_ditolak", note: (patch.beritaTolak || []).slice(-1)[0] || null });
  }
  // Catatan naskah di luar aplikasi dan pengecualian IKU 3.
  if (patch.sambutanLuar !== undefined && JSON.stringify(patch.sambutanLuar) !== JSON.stringify(prevEv.sambutanLuar || null)) {
    const n = patch.sambutanLuar;
    out.push({ ...base, action: n ? "naskah_dicatat" : "naskah_catatan_dibatalkan", note: n ? "Selesai " + fmtTimelineAt(n.selesai_at) + (n.nama ? " · " + n.nama : "") : null });
  }
  if (patch.komunikasiKecuali !== undefined) {
    const baru = patch.komunikasiKecuali || {}, lama = prevEv.komunikasiKecuali || {};
    Object.keys(JENIS_LAYANAN).forEach(j => {
      if (JSON.stringify(baru[j]) === JSON.stringify(lama[j])) return;
      out.push({ ...base, action: baru[j] ? "layanan_dikecualikan" : "layanan_kecuali_dibatalkan",
        note: JENIS_LAYANAN[j] + (baru[j] ? " · " + PENGECUALIAN[baru[j].jenis] + ": " + baru[j].alasan : "") });
    });
  }
  // Pengecualian dan catatan evaluasi IKU 2 dari Kasubbag Protokol/Kabag (lib/standarProtokol.js).
  if (patch.standarProtokol !== undefined && JSON.stringify(patch.standarProtokol) !== JSON.stringify(prevEv.standarProtokol || null)) {
    const t = patch.standarProtokol;
    out.push({ ...base, action: !t ? "standar_tanda_dibatalkan" : t.jenis === "penyimpangan" ? "standar_penyimpangan" : "standar_tanpa_pendamping", note: t ? t.alasan : null });
  }
  if (patch.ujiPetik !== undefined && JSON.stringify(patch.ujiPetik) !== JSON.stringify(prevEv.ujiPetik || null)) {
    const p = patch.ujiPetik;
    out.push({ ...base, action: p ? "uji_petik" : "uji_petik_dihapus", note: p ? (p.cocok ? "Cocok" : "Tidak cocok") + (p.alasan ? ": " + p.alasan : "") : null });
  }
  const LANGKAH_RILIS = { review: "rilis_diajukan", approved: "rilis_disetujui", revisi: "rilis_revisi" };
  const rilisBaru = patch.evaluasi !== undefined ? bacaObj(patch.evaluasi).news_status : undefined;
  const rilisLama = bacaObj(prevEv.evaluasi).news_status;
  if (rilisBaru !== undefined && rilisBaru !== rilisLama && LANGKAH_RILIS[rilisBaru]) {
    out.push({ ...base, action: LANGKAH_RILIS[rilisBaru] });
  }

  // 9. Usulan perubahan jadwal terbit (jalur paralel `alurEdit`)
  if (patch.alurEdit !== undefined && patch.alurEdit !== prevEv.alurEdit) {
    if (patch.alurEdit === "menunggu_kasubbag") {
      const ringkas = hitungDiffUsulan(prevEv, patch.usulanEdit).map(d => d.label).join(", ");
      out.push({ ...base, action: "usulan_edit_diajukan", note: ringkas || patch.alasanEdit || null });
    } else if (patch.alurEdit === "menunggu_kabag") {
      out.push({ ...base, action: "usulan_edit_ke_kabag", note: patch.catatanEditKasubbag || null });
    } else if (patch.alurEdit === null) {
      // Diterima bila nilai usulan ikut ditimpakan; ditolak bila hanya dibuang.
      const ditolak = !!(patch.catatanEditKasubbag || patch.catatanEditKabag);
      out.push({
        ...base,
        action: ditolak ? "usulan_edit_ditolak" : "usulan_edit_disetujui",
        note: patch.catatanEditKabag || patch.catatanEditKasubbag || null,
      });
    }
  }

  return out.length ? out : null;
}

// Label Indonesia untuk setiap action (dipakai oleh TimelineView)
const TIMELINE_LABEL = {
  create:             { label: "Jadwal dibuat",                      color: "#475569", icon: "✏️" },
  submit:             { label: "Diajukan ke Kasubbag",               color: "#1E40AF", icon: "📤" },
  resubmit:           { label: "Diajukan ulang setelah revisi",      color: "#1E40AF", icon: "🔁" },
  forward_to_kabag:   { label: "Diverifikasi & diteruskan ke Kabag", color: "#7C3AED", icon: "➡️" },
  return_by_kasubbag: { label: "Dikembalikan oleh Kasubbag",         color: "#B45309", icon: "↩️" },
  publish:            { label: "Disetujui & ditayangkan oleh Kabag", color: "#047857", icon: "✅" },
  reject_by_kabag:    { label: "Ditolak oleh Kabag",                 color: "#B91C1C", icon: "❌" },
  recall_by_kabag:    { label: "Ditarik ke Kasubbag oleh Kabag",     color: "#B45309", icon: "↩️" },
  recall_published:   { label: "Ditarik dari publikasi",             color: "#B45309", icon: "🔙" },
  back_to_draft:      { label: "Dikembalikan ke draft",              color: "#475569", icon: "📝" },
  usulan_edit_diajukan:  { label: "Usulan perubahan diajukan",          color: "#1D4ED8", icon: "✏️" },
  usulan_edit_ke_kabag:  { label: "Usulan diteruskan ke Kabag",         color: "#1D4ED8", icon: "➡️" },
  usulan_edit_disetujui: { label: "Usulan perubahan disetujui Kabag",   color: "#047857", icon: "✅" },
  usulan_edit_ditolak:   { label: "Usulan perubahan ditolak",           color: "#B91C1C", icon: "❌" },
  delegasi_to_wwk:    { label: "Didisposisi ke Wakil Wali Kota",     color: "#7C3AED", icon: "🎯" },
  cancel_delegasi:    { label: "Disposisi dibatalkan",               color: "#B45309", icon: "↩️" },
  batal_diajukan:     { label: "Pembatalan diajukan",                color: "#B45309", icon: "⚠️" },
  batal_diteruskan:   { label: "Permintaan pembatalan diteruskan ke Kabag", color: "#B45309", icon: "➡️" },
  batal_ditolak:      { label: "Permintaan pembatalan ditolak",      color: "#475569", icon: "↩️" },
  dibatalkan:         { label: "Pembatalan disetujui Kabag",         color: "#B91C1C", icon: "🚫" },
  dipulihkan:         { label: "Dipulihkan dari arsip oleh Kabag",   color: "#1D4ED8", icon: "♻️" },
  upload_undangan:    { label: "Berkas undangan diunggah",           color: "#1E40AF", icon: "📎" },
  upload_sambutan:    { label: "Berkas sambutan diunggah",           color: "#1E40AF", icon: "📄" },
  update_alur:        { label: "Status alur diperbarui",             color: "#475569", icon: "•" },
  // ── Fase pelaksanaan ──
  wk_hadir:           { label: "Wali Kota dikonfirmasi Hadir",       color: "#047857", icon: "✅" },
  wk_tidak_hadir:     { label: "Wali Kota Tidak Hadir",              color: "#B91C1C", icon: "🚫" },
  wk_diwakilkan:      { label: "Wali Kota Diwakilkan",               color: "#7C3AED", icon: "👥" },
  wk_update:          { label: "Kehadiran Wali Kota diperbarui",     color: "#475569", icon: "•" },
  wk_ganti_wakil:     { label: "Perwakilan Wali Kota berganti",      color: "#7C3AED", icon: "🔁" },
  wk_batal:           { label: "Konfirmasi Wali Kota dibatalkan",    color: "#B45309", icon: "↩" },
  wwk_hadir:          { label: "Wakil Wali Kota dikonfirmasi Hadir", color: "#047857", icon: "✅" },
  wwk_tidak_hadir:    { label: "Wakil Wali Kota Tidak Hadir",        color: "#B91C1C", icon: "🚫" },
  wwk_diwakilkan:     { label: "Wakil Wali Kota Diwakilkan",         color: "#7C3AED", icon: "👥" },
  wwk_update:         { label: "Kehadiran Wakil WK diperbarui",      color: "#475569", icon: "•" },
  wwk_ganti_wakil:    { label: "Perwakilan Wakil Wali Kota berganti", color: "#7C3AED", icon: "🔁" },
  wwk_batal:          { label: "Konfirmasi Wakil Wali Kota dibatalkan", color: "#B45309", icon: "↩" },
  wk_diteruskan:      { label: "Penunjukan mewakili Wali Kota diteruskan Sespri", color: "#166534", icon: "📨" },
  wwk_diteruskan:     { label: "Penunjukan mewakili Wakil Wali Kota diteruskan Sespri", color: "#166534", icon: "📨" },
  wk_pembatalan_diteruskan:  { label: "Pembatalan penunjukan (Wali Kota) diteruskan Sespri", color: "#991B1B", icon: "⛔" },
  wwk_pembatalan_diteruskan: { label: "Pembatalan penunjukan (Wakil Wali Kota) diteruskan Sespri", color: "#991B1B", icon: "⛔" },
  delegasi_jajaran:   { label: "Didisposisi ke jajaran",            color: "#7C3AED", icon: "🎯" },
  penugasan_personil: { label: "Penugasan personil",                color: "#1E40AF", icon: "👤" },
  sambutan_disahkan:  { label: "Naskah sambutan disahkan",          color: "#047857", icon: "🎤" },
  sambutan_diajukan:  { label: "Naskah sambutan diajukan untuk diperiksa", color: "#1D4ED8", icon: "📤" },
  sambutan_dikembalikan: { label: "Naskah sambutan dikembalikan untuk diperbaiki", color: "#B45309", icon: "↩" },
  sambutan_diteruskan:{ label: "Naskah sambutan ditelaah & diteruskan ke Kabag", color: "#4338CA", icon: "➡" },
  sambutan_disunting:{ label: "Naskah sambutan disunting langsung oleh pemeriksa", color: "#7C3AED", icon: "✏️" },
  sambutan_dibuka_kembali:{ label: "Naskah sambutan yang sah dibuka kembali", color: "#B45309", icon: "↩" },
  sambutan_dibatalkan:{ label: "Pengesahan naskah sambutan dibatalkan", color: "#B45309", icon: "↩" },
  sambutan_dihapus:   { label: "Naskah sambutan dihapus",           color: "#B91C1C", icon: "🗑" },
  arahan_pimpinan:    { label: "Arahan pimpinan untuk tim",         color: "#4338CA", icon: "💬" },
  arahan_dihapus:     { label: "Arahan pimpinan dihapus",           color: "#475569", icon: "💬" },
  evaluasi_diisi:     { label: "Evaluasi pasca kegiatan diisi",     color: "#0D6B4F", icon: "📝" },
  supervisi_dicatat:  { label: "Supervisi lapangan dicatat",        color: "#0F766E", icon: "🧭" },
  supervisi_dibatalkan:{ label: "Catatan supervisi lapangan dihapus", color: "#475569", icon: "🧭" },
  caption_diajukan:   { label: "Caption berita diajukan",           color: "#1E40AF", icon: "📰" },
  caption_disetujui:  { label: "Caption berita disetujui",          color: "#047857", icon: "📰" },
  caption_revisi:     { label: "Caption berita dikembalikan",       color: "#B45309", icon: "↩" },
  rilis_diajukan:     { label: "Rilis berita diajukan",             color: "#1E40AF", icon: "🗞" },
  rilis_disetujui:    { label: "Rilis berita disetujui",            color: "#047857", icon: "🗞" },
  rilis_revisi:       { label: "Rilis berita dikembalikan",         color: "#B45309", icon: "↩" },
  berita_dipilih:     { label: "Postingan berita dipilih manual",   color: "#047857", icon: "📸" },
  berita_dicatat:     { label: "Berita terbit dicatat manual",        color: "#1E40AF", icon: "🔗" },
  berita_pilihan_dibatalkan: { label: "Pilihan postingan berita dibatalkan", color: "#B45309", icon: "↩" },
  standar_penyimpangan: { label: "Catatan evaluasi keprotokolan diberikan", color: "#1E40AF", icon: "📝" },
  naskah_dicatat:    { label: "Naskah selesai di luar aplikasi dicatat", color: "#1E40AF", icon: "📄" },
  naskah_catatan_dibatalkan: { label: "Catatan naskah selesai dibatalkan", color: "#475569", icon: "↩" },
  dokumentasi_dicatat: { label: "Tautan dokumentasi dicatat",         color: "#1E40AF", icon: "📷" },
  dokumentasi_dihapus: { label: "Tautan dokumentasi dihapus",         color: "#475569", icon: "↩" },
  layanan_dikecualikan: { label: "Dikecualikan dari IKU 3",           color: "#92400E", icon: "➖" },
  layanan_kecuali_dibatalkan: { label: "Pengecualian IKU 3 dibatalkan", color: "#475569", icon: "↩" },
  uji_petik:         { label: "Uji petik evaluasi keprotokolan",   color: "#1E40AF", icon: "🔍" },
  uji_petik_dihapus: { label: "Uji petik keprotokolan dihapus",    color: "#475569", icon: "↩" },
  standar_tanpa_pendamping: { label: "Ditandai tanpa pendampingan protokol", color: "#475569", icon: "🚫" },
  standar_tanda_dibatalkan: { label: "Tanda atau catatan keprotokolan dibatalkan", color: "#475569", icon: "↩" },
  akses_terbatas:     { label: "Dijadikan agenda terbatas",          color: "#9A3412", icon: "🔒" },
  akses_daftar:       { label: "Daftar yang boleh melihat diubah",   color: "#9A3412", icon: "🔒" },
  akses_dibuka:       { label: "Dibuka kembali untuk semua pegawai", color: "#475569", icon: "🔓" },
  berita_ditolak:     { label: "Tautan postingan otomatis ditolak", color: "#B45309", icon: "🚫" },
};

// Action yang termasuk FASE PELAKSANAAN (setelah agenda disetujui)
const TIMELINE_PELAKSANAAN = {
  wk_hadir:1, wk_tidak_hadir:1, wk_diwakilkan:1, wk_update:1, wk_ganti_wakil:1, wk_batal:1,
  wwk_hadir:1, wwk_tidak_hadir:1, wwk_diwakilkan:1, wwk_update:1, wwk_ganti_wakil:1, wwk_batal:1,
  wk_diteruskan:1, wwk_diteruskan:1, wk_pembatalan_diteruskan:1, wwk_pembatalan_diteruskan:1,
  delegasi_to_wwk:1, cancel_delegasi:1, delegasi_jajaran:1,
  penugasan_personil:1, sambutan_disahkan:1, sambutan_diajukan:1, sambutan_dikembalikan:1, sambutan_diteruskan:1, sambutan_disunting:1, sambutan_dibuka_kembali:1, sambutan_dibatalkan:1, sambutan_dihapus:1, evaluasi_diisi:1, supervisi_dicatat:1, supervisi_dibatalkan:1,
  arahan_pimpinan:1, arahan_dihapus:1,
  caption_diajukan:1, caption_disetujui:1, caption_revisi:1, rilis_diajukan:1, rilis_disetujui:1, rilis_revisi:1,
  berita_dicatat:1, berita_dipilih:1, berita_pilihan_dibatalkan:1, berita_ditolak:1,
  naskah_dicatat:1, naskah_catatan_dibatalkan:1, dokumentasi_dicatat:1, dokumentasi_dihapus:1, layanan_dikecualikan:1, layanan_kecuali_dibatalkan:1,
  uji_petik:1, uji_petik_dihapus:1, standar_penyimpangan:1, standar_tanpa_pendamping:1, standar_tanda_dibatalkan:1,
};

function fmtTimelineAt(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    const tgl = d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
    const jam = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false });
    return tgl + " · " + jam + " " + zonaPerangkat();
  } catch { return iso; }
}

// Komponen tampilan timeline (vertical list). Hanya dipakai oleh peran yang
// terlibat dalam alur (admin_rk, kasubbag_protokol, kabag).
function AuditTimeline({ ev, compact }) {
  const items = Array.isArray(ev?.timeline) ? ev.timeline : [];
  if (items.length === 0) {
    return (
      <div style={{ fontSize: 12, color: "#94A3B8", fontStyle: "italic", padding: "8px 0" }}>
        Belum ada riwayat alur untuk jadwal ini.
      </div>
    );
  }
  const ROLE_LBL = {
    admin_rk: "Admin RK", kasubbag_protokol: "Kasubbag Protokol",
    kasubbag_komdokpim: "Kasubbag Komdokpim", kabag: "Kabag",
    walikota: "Wali Kota", wakilwalikota: "Wakil Wali Kota",
    ajudan_walikota: "Ajudan WK", ajudan_wakilwalikota: "Ajudan WWK",
    sespri_walikota: "Sespri WK", sespri_wakilwalikota: "Sespri WWK", sekretaris_sekda: "Sekretaris Sekda",
    staf: "Staf Protokol", timkom: "Tim Komdok", superadmin: "Super Admin",
  };
  const namaActor = (un) => {
    try { return loadUsers().find(u => u.username === un)?.nama || un; } catch { return un; }
  };

  return (
    <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 9, padding: compact ? "8px 10px" : "10px 12px" }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: "#475569", letterSpacing: 0.5, marginBottom: 6 }}>
        🕓 RIWAYAT ALUR ({items.length})
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {(() => { const firstExecIdx = items.findIndex(x => TIMELINE_PELAKSANAAN[x.action]); return items.map((it, i) => {
          const sebab = sebabKosong(items, i);
          const meta = sebab ? { label: labelDikosongkan(it.action.split("_")[0], sebab), color: "#B45309", icon: "🕒" } : TIMELINE_LABEL[it.action] || TIMELINE_LABEL.update_alur;
          return (
            <React.Fragment key={i}>
            {i === firstExecIdx && (
              <div style={{ display:"flex", alignItems:"center", gap:8, margin:"4px 0 2px" }}>
                <div style={{ flex:1, height:1, background:"#E2E8F0" }}/>
                <div style={{ fontSize:9.5, fontWeight:800, color:"#94A3B8", letterSpacing:1, textTransform:"uppercase" }}>Fase Pelaksanaan</div>
                <div style={{ flex:1, height:1, background:"#E2E8F0" }}/>
              </div>
            )}
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <div style={{ fontSize: 14, lineHeight: "18px", flexShrink: 0, width: 18, textAlign: "center" }}>{meta.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: meta.color }}>{meta.label}</div>
                <div style={{ fontSize: 11, color: "#64748B" }}>
                  {fmtTimelineAt(it.at)} · {namaActor(it.actor)}
                  {it.actor_role ? " (" + (ROLE_LBL[it.actor_role] || it.actor_role) + ")" : ""}
                </div>
                {it.note && (
                  <div style={{ fontSize: 11, color: "#475569", marginTop: 2, background: "white", padding: "4px 7px", borderRadius: 6, border: "1px solid #E2E8F0" }}>
                    📝 {it.note}
                  </div>
                )}
              </div>
            </div>
            </React.Fragment>
          );
        }); })()}
      </div>
    </div>
  );
}

function useWindowWidth(){const[w,setW]=useState(typeof window!=="undefined"?window.innerWidth:1280);useEffect(()=>{const h=()=>setW(window.innerWidth);window.addEventListener("resize",h);return()=>window.removeEventListener("resize",h);},[]);return w;}

// ==================== SEED ====================
const T=todayStr(),TMR=tomorrowStr();
const mkEv=o=>({alur:"disetujui",catatanTolak:"",catatanKasubbag:"",catatanKabag:"",statusWK:null,statusWWK:null,perwakilanWK:"",perwakilanWWK:"",delegasiKeWWK:false,delegasiWWKJajaran:false,besertaIstriWK:false,besertaIstriWWK:false,sambutanFile:null,sambutanNama:"",sambutanDocx:null,sambutanDocxNama:"",undanganFile:null,undanganNama:"",catatanPimpinan:"",tersembunyi:false,alurHapus:null,alurEdit:null,usulanEdit:null,lokasi:"",personil:[],catatanPenugasan:"",evaluasi:{},...o});
const seed=[
  mkEv({id:1,tanggal:T,jam:"09:00",namaAcara:"Rapat Koordinasi Infrastruktur",penyelenggara:"Dinas PUPR",kontak:"Budi 0812-3456-7890",buktiUndangan:"No.045/PUPR/2025",pakaian:"PDH",lokasi:"Ruang Rapat Lt.3 Kantor Wali Kota Tarakan",jenisKegiatan:"Sambutan",catatan:"Ruang Rapat Lt.3",untukPimpinan:["walikota","wakilwalikota"]}),
  mkEv({id:2,tanggal:T,jam:"14:00",namaAcara:"Peresmian Taman Kota Baru",penyelenggara:"Dinas LH",kontak:"Sari 0813-9876-5432",buktiUndangan:"No.023/DLH/2025",pakaian:"Batik Lengan Panjang",lokasi:"Taman Kota Baru Tarakan",jenisKegiatan:"Sambutan",catatan:"Outdoor, bawa payung.",untukPimpinan:["walikota"],statusWK:"hadir"}),
  mkEv({id:3,tanggal:TMR,jam:"10:00",namaAcara:"Audiensi DPRD - Pembahasan APBD",penyelenggara:"Sekretariat DPRD",kontak:"Ahmad 0811-2222-3333",buktiUndangan:"No.110/DPRD/2025",pakaian:"PSH",lokasi:"Gedung DPRD Kota Tarakan",jenisKegiatan:"Pengarahan",catatan:"Bawa dokumen APBD",untukPimpinan:["walikota","wakilwalikota"],alur:"menunggu_kasubbag"}),
  mkEv({id:4,tanggal:TMR,jam:"08:00",namaAcara:"Apel Pagi Gabungan",penyelenggara:"Sekretariat Daerah",kontak:"Hendra 0815-1111-2222",buktiUndangan:"Memo No.5/2025",pakaian:"PDH",lokasi:"Halaman Kantor Wali Kota Tarakan",jenisKegiatan:"Menghadiri",catatan:"",untukPimpinan:["walikota"],alur:"menunggu_kabag"}),
];
// Isian formulir dari agenda yang sudah ada. Satu tempat untuk semua tombol
// ubah: zona yang tidak ikut terisi dulu terbaca sebagai perubahan ke WITA.
const isianAgenda=ev=>({tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai||"",zona:zonaAcara(ev),namaAcara:ev.namaAcara,
  penyelenggara:ev.penyelenggara||"",kontak:ev.kontak||"",buktiUndangan:ev.buktiUndangan||"",pakaian:ev.pakaian,jenisKegiatan:ev.jenisKegiatan,
  catatan:ev.catatan||"",lokasi:ev.lokasi||"",untukPimpinan:ev.untukPimpinan||[],besertaIstriWK:ev.besertaIstriWK||false,
  besertaIstriWWK:ev.besertaIstriWWK||false,undanganFile:ev.undanganFile||null,undanganNama:ev.undanganNama||"",
  ...(isTerbatas(ev)?{terbatas:true,bolehLihat:ev.bolehLihat||[]}:{})});
const emptyForm={tanggal:"",jam:"",jamSelesai:"",zona:"WITA",namaAcara:"",penyelenggara:"",kontak:"",buktiUndangan:"",pakaian:"PDH",jenisKegiatan:"Menghadiri",catatan:"",lokasi:"",untukPimpinan:["walikota"],besertaIstriWK:false,besertaIstriWWK:false,undanganFile:null,undanganNama:"",personil:[],catatanPenugasan:""};

// ==================== SMALL COMPONENTS ====================
const StatusPill=({alur,hapus,usulan})=>{
  if(hapus)return <span style={{fontSize:13,fontWeight:700,padding:"3px 9px",borderRadius:20,background:"#fff1f2",color:"#e11d48",whiteSpace:"nowrap"}}>Minta Hapus</span>;
  // Jadwal tetap "Disetujui" saat ada usulan perubahan berjalan; penanda ini
  // agar statusnya terbaca dari daftar tanpa harus membuka kartunya.
  if(usulan)return <span style={{fontSize:13,fontWeight:700,padding:"3px 9px",borderRadius:20,background:"#eff6ff",color:"#1d4ed8",whiteSpace:"nowrap"}}>Usulan Ubah</span>;
  const c=WF[alur]||WF.draft;
  return <span style={{fontSize:13,fontWeight:700,padding:"3px 9px",borderRadius:20,background:c.bg,color:c.color,whiteSpace:"nowrap"}}>{c.label}</span>;
};
const JenisBadge=({j})=>{const m={Sambutan:{bg:"#fdf4ff",c:"#9333ea"},Pengarahan:{bg:"#eff6ff",c:"#2563eb"},Menghadiri:{bg:"#f0fdf4",c:"#16a34a"}};const x=m[j]||{bg:"#f1f5f9",c:"#64748b"};return <span style={{fontSize:13,fontWeight:700,padding:"2px 8px",borderRadius:20,background:x.bg,color:x.c}}>{j}</span>;};
// ── GlobalLoadingBar — bar tipis di atas layar saat ada operasi async ──
function GlobalLoadingBar({active}){
  if(!active)return null;
  return <div style={{position:"fixed",top:0,left:0,right:0,height:3,zIndex:9999,background:"linear-gradient(90deg,#C9A84C,#0A1628,#C9A84C)",backgroundSize:"200% 100%",animation:"loadbar 1.2s linear infinite"}}
    aria-hidden="true"/>;
}

// ── Jam WITA berjalan untuk panel login ──
// Dipasang di tingkat modul, bukan di dalam blok login, supaya intervalnya
// tidak dimulai ulang setiap kali pengguna mengetik di formulir.
function JamWITA({color,muted}){
  const [now,setNow]=React.useState(()=>new Date());
  React.useEffect(()=>{
    const t=setInterval(()=>setNow(new Date()),1000);
    return ()=>clearInterval(t);
  },[]);
  const opsi={timeZone:"Asia/Makassar"};
  const jam=now.toLocaleTimeString("id-ID",{...opsi,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
  const tgl=now.toLocaleDateString("id-ID",{...opsi,weekday:"long",day:"numeric",month:"long",year:"numeric"});
  return <div style={{display:"flex",alignItems:"baseline",gap:10,flexWrap:"wrap"}}>
    <div style={{color,fontSize:26,fontWeight:800,letterSpacing:"-0.5px",fontVariantNumeric:"tabular-nums"}}>{jam}</div>
    <div style={{color:muted,fontSize:12,fontWeight:600}}>WITA</div>
    <div style={{color:muted,fontSize:12,marginLeft:"auto"}}>{tgl}</div>
  </div>;
}

// ── Spinner kecil inline ──
function SpinnerInline({size=14,color="white"}){
  return <span style={{width:size,height:size,borderRadius:"50%",border:"2px solid rgba(255,255,255,0.3)",borderTopColor:color,display:"inline-block",animation:"spin 0.7s linear infinite",flexShrink:0}} aria-hidden="true"/>;
}

function Toast({msg,type}){
  const bg=type==="error"?"rgba(220,38,38,0.96)":type==="warn"?"rgba(217,119,6,0.96)":"rgba(10,22,40,0.95)";
  const icon=type==="error"?"⚠️":type==="warn"?"⚡":"✓";
  const dur=type==="error"?"5s":type==="warn"?"4s":"3s";
  return <div role="alert" aria-live="assertive" style={{position:"fixed",top:"env(safe-area-inset-top,20px)",marginTop:20,left:"50%",transform:"translateX(-50%)",zIndex:9999,padding:"12px 20px",borderRadius:16,background:bg,backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",color:"white",boxShadow:"0 8px 32px rgba(0,0,0,0.28)",fontSize:13,fontWeight:600,whiteSpace:"pre-wrap",display:"flex",alignItems:"center",gap:8,animation:"toastIn 0.35s cubic-bezier(0.34,1.56,0.64,1)",maxWidth:"calc(100vw - 40px)",textAlign:"center",lineHeight:1.4,overflow:"hidden"}}>
    <span style={{fontSize:15,flexShrink:0}}>{icon}</span><span style={{flex:1}}>{msg}</span>
    <div style={{position:"absolute",bottom:0,left:12,right:12,height:2,borderRadius:2,overflow:"hidden"}}><div style={{height:"100%",background:"rgba(255,255,255,0.35)",borderRadius:2,animation:"toastProgress "+dur+" linear forwards"}}/></div>
  </div>;
}

// ==================== DELEGATE MODAL ====================
// Isian nama pejabat yang mewakili. Disimpan saat kolom ditinggalkan atau
// Enter ditekan — dulu setiap huruf langsung disimpan (dan disinkronkan),
// sehingga "Asisten" tercatat sebagai A, As, Asi, ….
// Nama yang diketik bebas tidak ada di Buku Pejabat, sehingga tidak bernomor:
// WA penunjukan tidak terkirim otomatis dan Sespri harus meneruskannya manual.
function PeringatanLuarBuku({nama}){
  const st=useStatusDisposisi();
  const v=String(nama||"").replace(/\s+/g," ").trim().toLowerCase();
  if(!v||!st.dimuat||!st.buku.length)return null;
  const b=st.buku.find(x=>String(x.sebutan).replace(/\s+/g," ").trim().toLowerCase()===v);
  if(b&&b.ada_nomor)return null;
  return <div style={{fontSize:11.5,color:"#B45309",background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:8,padding:"6px 9px",lineHeight:1.5}}>
    ⚠️ {b?"Pejabat ini belum bernomor di Buku Pejabat":"Nama ini tidak ada di Buku Pejabat"} — WA penunjukan <b>tidak terkirim otomatis</b>; Sespri meneruskan manual. Pilih dari daftar di atas bila pejabatnya ada.
  </div>;
}
function IsianWakil({nilai,onSimpan,...rest}){
  const[isi,setIsi]=useState(nilai||"");
  useEffect(()=>{setIsi(nilai||"");},[nilai]);
  const simpan=()=>{const v=isi.trim();if(v!==(nilai||"").trim())onSimpan(v);};
  return <><input {...rest} value={isi} onChange={e=>setIsi(e.target.value)} onBlur={simpan}
    onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}}}/>
    <PeringatanLuarBuku nama={nilai}/></>;
}
function DelegateModal({ev,label,onConfirm,onCancel}){
  return <LembarPerwakilan ev={ev} subjudul={"Mewakili "+label} onPilih={onConfirm} onTutup={onCancel} peringatan={n=><PeringatanLuarBuku nama={n}/>}/>;
}

// ==================== PDF/IMAGE VIEWER MODAL ====================
// Pratinjau berkas (undangan) di pembaca layar penuh yang sama dengan naskah:
// pdf.js, panah Kembali, dan tombol Kembali perangkat menutupnya.
function FileViewModal({file,nama,onClose}){
  return createPortal(<PembacaBerkas url={file} nama={nama||"berkas"} jenis={jenisBerkas(nama,file)} judul={nama||"Berkas"} onTutup={onClose}/>,document.body);
}

// ==================== UNDANGAN UPLOAD ====================
function UndanganBlock({ev,canEdit,onUpload,onRemove}){
  const ref=useRef();const[load,setL]=useState(false);const[view,setV]=useState(false);
  const handleFile=f=>{
    if(!f)return;
    const ok=f.type==="application/pdf"||f.type.startsWith("image/");
    if(!ok){globalToast("Hanya file PDF atau gambar (JPG/PNG) yang didukung.");return;}
    if(f.size>15*1024*1024){globalToast("Ukuran file maksimal 15MB.");return;}
    setL(true);onUpload(f,f.name).finally(()=>setL(false));
  };
  const isImg=ev.undanganNama?.match(/\.(jpg|jpeg|png|webp)$/i);
  if(ev.undanganFile){
    // Jika hanya menampilkan (bukan edit) → tidak perlu tampil, tombol sudah di baris aksi bawah
    if(!canEdit) return null;
    // Admin RK mode edit — tampilkan ringkas: nama file + Ganti + Hapus
    return <>
      {view&&<FileViewModal file={ev.undanganFile} nama={ev.undanganNama||"Berkas Undangan"} onClose={()=>setV(false)}/>}
      <div style={{background:"#f0f9ff",borderRadius:10,padding:"9px 11px",border:"1.5px solid #bae6fd",display:"flex",alignItems:"center",gap:8}}>
        <span style={{fontSize:15}}>{isImg?"🖼️":"📄"}</span>
        <div style={{flex:1,minWidth:0,fontSize:12,fontWeight:600,color:"#0c4a6e",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ev.undanganNama||"Berkas Undangan"}</div>
        <button onClick={()=>setV(true)} style={{padding:"5px 9px",borderRadius:7,border:"1.5px solid #0284c7",background:"white",color:"#0284c7",cursor:"pointer",fontSize:13,fontWeight:700,flexShrink:0}}>Lihat</button>
        <input ref={ref} type="file" accept="application/pdf,image/*" onChange={e=>{handleFile(e.target.files[0]);e.target.value="";}} style={{display:"none"}}/>
        <button onClick={()=>ref.current.click()} disabled={load} style={{padding:"5px 9px",borderRadius:7,border:"1.5px solid #94a3b8",background:"white",color:"#64748b",cursor:load?"default":"pointer",fontSize:13,fontWeight:700,flexShrink:0}}>{load?"...":"Ganti"}</button>
        <button onClick={onRemove} style={{padding:"5px 9px",borderRadius:7,border:"1.5px solid #fca5a5",background:"white",color:"#ef4444",cursor:"pointer",fontSize:13,fontWeight:700,flexShrink:0}}>Hapus</button>
      </div>
    </>;
  }
  if(!canEdit)return <div style={{padding:"8px 10px",background:"#fef9c3",borderRadius:8,fontSize:12,color:"#92400e",fontWeight:600}}>Berkas undangan belum diupload</div>;
  return <div style={{background:"#fafafa",borderRadius:10,padding:11,border:"1.5px dashed #7dd3fc"}}>
    <div style={{fontSize:12,color:"#64748b",fontWeight:700,marginBottom:6}}>Upload Berkas Undangan (Opsional)</div>
    <input ref={ref} type="file" accept="application/pdf,image/*" onChange={e=>{handleFile(e.target.files[0]);e.target.value="";}} style={{display:"none"}}/>
    <button onClick={()=>ref.current.click()} disabled={load} style={{width:"100%",padding:"11px",borderRadius:8,border:"1.5px dashed #0284c7",background:load?"#f1f5f9":"white",color:"#0284c7",cursor:load?"default":"pointer",fontSize:13,fontWeight:700}}>{load?"Mengunggah...":"Upload PDF / Foto Undangan"}</button>
  </div>;
}

// ==================== SAMBUTAN BLOCK (DOCX→PDF) ====================
// Naskah sambutan di kartu agenda: unggah PDF, tulis/sunting di editor
// (Word diimpor dan dirapikan ke format baku), ganti, dan hapus.
function SambutanBlock(props){
  const[editor,setEditor]=React.useState(null);   // null | sumber editor
  const {ev,onSimpanEditor}=props;
  return <>
    <SambutanBlockInti {...props} bukaEditor={setEditor}/>
    {editor&&<React.Suspense fallback={<_LazyFallback/>}>
      <EditorNaskah ev={ev} sumber={editor} peran="penyusun" showT={globalToast}
        onSimpan={async(hasil)=>{await onSimpanEditor(hasil);globalToast("✅ Naskah tersimpan dalam format baku","ok");}}
        onTutup={()=>setEditor(null)}/>
    </React.Suspense>}
  </>;
}
function SambutanBlockInti({ev,pimpinan,canUpload,canHapus,onUploadPdf,onRemove,onCommit,onDiscard,bukaEditor}){
  const NAVY_="#0A1628",GREEN_="#0D6B4F",GOLD_="#C9A84C";
  const ref=useRef();
  const[step,setStep]=React.useState("idle");
  const[progress,setProgress]=React.useState("");
  const[pdfPreview,setPdfPreview]=React.useState(null);
  const[errMsg,setErrMsg]=React.useState("");
  const[drag,setDrag]=React.useState(false);
  // Naskah yang sudah diproses tapi BELUM dicatat ke agenda — menunggu
  // konfirmasi "Simpan Naskah" dari pengunggah.
  const[pending,setPending]=React.useState(null);
  const[saving,setSaving]=React.useState(false);

  const DOCX_MIME="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const PDF_MIME="application/pdf";
  const MAKS_SAMBUTAN=1*1024*1024;   // 1MB — naskah sambutan berupa teks, tidak perlu besar

  const handleFile=async(f)=>{
    if(!f)return;
    const isDocx=f.type===DOCX_MIME||f.name.toLowerCase().endsWith(".docx");
    const isPdf=f.type===PDF_MIME||f.name.toLowerCase().endsWith(".pdf");
    if(!isDocx&&!isPdf){globalToast("Format tidak didukung. Gunakan file .docx atau .pdf.");return;}
    if(f.size>MAKS_SAMBUTAN){
      globalToast("Ukuran naskah maksimal 1MB. Berkas Anda "+(f.size/1048576).toFixed(1)+"MB — kecilkan dulu (mis. kompres gambar di dalamnya).");
      return;
    }
    // Word dibuka di editor: isinya dirapikan ke format baku, penyusun memeriksa,
    // lalu PDF + Word format baku dibuat saat disimpan.
    if(isDocx){bukaEditor({docx:f});return;}
    if(isPdf){
      setStep("processing");setErrMsg("");setProgress("Mengupload PDF...");
      try{
        const res=await onUploadPdf(f,f.name);
        setPdfPreview(res?.pdfUrl||null);
        setPending({patch:res?.patch,nama:f.name});
        setStep("review");setProgress("");
      }
      catch(e){setStep("error");setErrMsg(e.message||"Gagal upload PDF");}
      return;
    }
  };

  // Konfirmasi: baru di sinilah naskah tercatat di agenda
  const simpanNaskah=async()=>{
    if(!pending?.patch)return;
    setSaving(true);
    try{
      await onCommit(pending.patch);
      setPending(null);setStep("done");
      globalToast("✅ Naskah sambutan tersimpan");
    }catch(e){setStep("error");setErrMsg(e.message||"Gagal menyimpan naskah");}
    finally{setSaving(false);}
  };

  const batalNaskah=async()=>{
    const p=pending;
    setPending(null);setPdfPreview(null);setStep("idle");
    if(ref.current)ref.current.value="";
    if(p?.patch&&onDiscard)onDiscard(p.patch);
  };

  const handleDrop=e=>{e.preventDefault();setDrag(false);handleFile(e.dataTransfer.files[0]);};

  const sedangGanti=step==="processing"||step==="review"||step==="error";
  if(ev.sambutanFile&&naskahTerlihat(ev,getPenggunaSesi())&&!(canUpload&&sedangGanti)){
    // Satu baris yang membuka pembaca layar penuh. Unduh, bagikan, cetak, dan DOCX
    // asli ada DI DALAM pembaca — tidak lagi diulang di kartu ini. Tindakan
    // pengelolaan (ganti/hapus) hanya untuk penyusun sebelum naskah diajukan,
    // sebagai tautan teks yang tenang. Membuka kembali naskah sah ada di panel
    // Alur Naskah (khusus pemeriksa, dengan alasan).
    const aksi={background:"none",border:"none",padding:"8px 2px",cursor:"pointer",fontSize:12.5,fontWeight:600,fontFamily:"inherit"};
    const adaAksi=canUpload||canHapus;
    return <div>
      <TombolNaskah ev={ev} varian="baris"/>
      {adaAksi&&<div style={{display:"flex",gap:16,flexWrap:"wrap",marginTop:2,paddingLeft:56}}>
        {canUpload&&ev.sambutanDocx&&!String(ev.sambutanDocx).startsWith("blob:")&&<button onClick={()=>bukaEditor({docx:ev.sambutanDocx,baku:!!ev.sambutanBaku})} style={{...aksi,fontSize:12.5,color:"#6D28D9"}}>✏️ Sunting</button>}
        {canUpload&&!ev.sambutanSah&&<><button onClick={()=>{if(ref.current)ref.current.click();}} style={{...aksi,fontSize:12.5,color:"#475569"}}>Ganti berkas</button><input ref={ref} type="file" accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf" onChange={e=>{handleFile(e.target.files[0]);e.target.value="";}} style={{display:"none"}}/></>}
        {canHapus&&<button onClick={onRemove} style={{...aksi,fontSize:12.5,color:"#DC2626"}}>Hapus</button>}
      </div>}
    </div>;
  }

  if(canUpload){
    const isProcessing=step==="processing";
    return <div
      onDragOver={e=>{e.preventDefault();setDrag(true);}}
      onDragLeave={()=>setDrag(false)}
      onDrop={handleDrop}
      style={{borderRadius:12,border:"2px dashed "+(drag?"#6366F1":isProcessing?"#A5B4FC":"#C4B5FD"),background:drag?"#F5F3FF":isProcessing?"#F8F7FF":"#FAFAFA",padding:"20px 16px",transition:"all 0.2s"}}>
      <input ref={ref} type="file" accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf" onChange={e=>{handleFile(e.target.files[0]);e.target.value="";}} style={{display:"none"}}/>
      <div style={{textAlign:"center"}}>
        {isProcessing
          ?<>
            <div style={{fontSize:28,marginBottom:8}}>⚙️</div>
            <div style={{fontSize:13,fontWeight:700,color:"#4F46E5",marginBottom:4}}>Memproses...</div>
            <div style={{fontSize:13,color:"#818CF8"}}>{progress}</div>
            <div style={{marginTop:12,height:4,background:"#E0E7FF",borderRadius:4,overflow:"hidden"}}>
              <div style={{height:"100%",background:"linear-gradient(90deg,#6366F1,#A5B4FC)",borderRadius:4}}/>
            </div>
          </>
          :step==="error"
          ?<>
            <div style={{fontSize:28,marginBottom:6}}>❌</div>
            <div style={{fontSize:13,fontWeight:700,color:"#DC2626",marginBottom:4}}>{errMsg}</div>
            <button onClick={()=>{setStep("idle");setErrMsg("");}} style={{padding:"8px 18px",borderRadius:8,border:"1.5px solid #94A3B8",background:"white",color:"#475569",cursor:"pointer",fontSize:12,fontWeight:600}}>Coba Lagi</button>
          </>
          :step==="review"
          ?<>
            <div style={{fontSize:28,marginBottom:6}}>👀</div>
            <div style={{fontSize:13,fontWeight:800,color:"#4F46E5",marginBottom:3}}>Periksa Naskah Sebelum Disimpan</div>
            <div style={{fontSize:12,color:"#6B7280",marginBottom:10,wordBreak:"break-all"}}>{pending?.nama}</div>
            {pdfPreview&&<div style={{height:260,borderRadius:10,overflow:"hidden",border:"1.5px solid #C7D2FE",marginBottom:10,background:"#1a1a2e"}}>
              <iframe src={pdfPreview+"#toolbar=1&navpanes=0"} title="Pratinjau Naskah" style={{width:"100%",height:"100%",border:"none"}}/>
            </div>}
            <div style={{fontSize:11.5,color:"#92400E",background:"#FEF9C3",borderRadius:8,padding:"7px 10px",marginBottom:10,fontWeight:600}}>
              ⚠ Naskah belum tercatat. Tekan <b>Simpan Naskah</b> untuk mengonfirmasi.
            </div>
            <div style={{display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
              <button onClick={batalNaskah} disabled={saving}
                style={{padding:"10px 18px",borderRadius:9,border:"1.5px solid #CBD5E1",background:"white",color:"#475569",cursor:saving?"default":"pointer",fontSize:13,fontWeight:700}}>Batal</button>
              <button onClick={simpanNaskah} disabled={saving}
                style={{padding:"10px 24px",borderRadius:9,border:"none",background:saving?"#94A3B8":"linear-gradient(135deg,#059669,#047857)",color:"white",cursor:saving?"default":"pointer",fontSize:13,fontWeight:800,boxShadow:"0 3px 10px rgba(5,150,105,0.3)"}}>
                {saving?"Menyimpan...":"💾 Simpan Naskah"}
              </button>
            </div>
          </>
          :<>
            <div style={{fontSize:32,marginBottom:8}}>📝</div>
            <div style={{fontSize:13,fontWeight:700,color:"#4F46E5",marginBottom:6}}>Upload Naskah Sambutan</div>
            <div style={{display:"flex",gap:8,justifyContent:"center",marginBottom:12,flexWrap:"wrap"}}>
              <span style={{fontSize:12,padding:"3px 9px",borderRadius:10,background:"#EDE9FE",color:"#5B21B6",fontWeight:700}}>📝 Word → format baku</span>
              <span style={{fontSize:12,padding:"3px 9px",borderRadius:10,background:"#E0F2FE",color:"#0369A1",fontWeight:700}}>📄 PDF Langsung</span>
            </div>
            <div style={{display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
              <button onClick={()=>ref.current.click()} style={{padding:"10px 22px",borderRadius:9,border:"none",background:"linear-gradient(135deg,#6366F1,#4F46E5)",color:"white",cursor:"pointer",fontSize:13,fontWeight:700,boxShadow:"0 3px 10px rgba(99,102,241,0.35)"}}>Pilih File</button>
              <button onClick={()=>bukaEditor({})} style={{padding:"10px 18px",borderRadius:9,border:"1.5px solid #C4B5FD",background:"white",color:"#6D28D9",cursor:"pointer",fontSize:13,fontWeight:800}}>✏️ Tulis di aplikasi</button>
            </div>
            <div style={{fontSize:12,color:"#9CA3AF",marginTop:8}}>Word atau PDF · Maks 1MB · atau seret & lepas di sini</div>
          </>
        }
      </div>
    </div>;
  }
  // Bagi pimpinan cukup kabar bahwa naskah sedang disiapkan; "belum diupload"
  // adalah urusan tim.
  // Naskah final ada, tetapi pengguna ini tidak termasuk yang berhak mengaksesnya.
  const stN=statusNaskah(ev);
  if(stN==="sah"||stN==="lama")return <div style={{padding:"9px 12px",background:"#F1F5F9",borderRadius:8,fontSize:12,color:"#475569",fontWeight:600,lineHeight:1.5}}>🔒 Naskah final hanya dapat diakses pimpinan, ajudan, Kabag, para Kasubbag, Admin RK, dan staf yang bertugas.</div>;
  return <div style={{padding:"9px 12px",background:"#FEF9C3",borderRadius:8,fontSize:12,color:"#92400E",fontWeight:600}}>{ev.sambutanFile||pimpinan?"⏳ Naskah sambutan sedang disiapkan tim":"⏳ Naskah sambutan belum diupload"}</div>;
}
// ==================== AI MODAL ====================
function AIModal({onFill,onClose}){
  useTombolKembali(onClose);
  const[zonaAsal,setZonaAsal]=useState("");
  const ref=useRef();const undanganRef=useRef();const[drag,setDrag]=useState(false);const[loading,setLoading]=useState(false);const[result,setResult]=useState(null);const[edited,setEdited]=useState(null);const[err,setErr]=useState("");const[undanganFile,setUndanganFile]=useState(null);const[undanganNama,setUndanganNama]=useState("");const[validErr,setValidErr]=useState("");
  const REQUIRED_FIELDS=["namaAcara","tanggal","jam","penyelenggara","kontak","buktiUndangan","pakaian","jenisKegiatan","lokasi"];
  // Kompres gambar ke maks 1024px & kualitas 0.75 sebelum kirim ke API
  const compressImage=async(file)=>{
    return new Promise((resolve)=>{
      const img=new Image();
      const url=URL.createObjectURL(file);
      img.onload=()=>{
        URL.revokeObjectURL(url);
        const MAX=1024;
        let w=img.width,h=img.height;
        if(w>MAX||h>MAX){if(w>h){h=Math.round(h*MAX/w);w=MAX;}else{w=Math.round(w*MAX/h);h=MAX;}}
        const canvas=document.createElement("canvas");
        canvas.width=w;canvas.height=h;
        canvas.getContext("2d").drawImage(img,0,0,w,h);
        const compressed=canvas.toDataURL("image/jpeg",0.75);
        resolve(compressed.split(",")[1]);
      };
      img.onerror=()=>{
        // Gagal kompres, pakai original
        const r=new FileReader();
        r.onload=e=>resolve(e.target.result.split(",")[1]);
        r.readAsDataURL(file);
      };
      img.src=url;
    });
  };

  const analyze=async f=>{
    setLoading(true);setErr("");setResult(null);setEdited(null);
    try{
      const isPdf=f.type==="application/pdf";
      let b64,mimeType;
      if(isPdf){
        // PDF: baca langsung, cek ukuran max 4MB
        if(f.size>4*1024*1024){setErr("PDF terlalu besar (maks 4MB). Coba PDF yang lebih kecil.");setLoading(false);return;}
        b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=e=>res(e.target.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(f);});
        mimeType="application/pdf";
      } else {
        // Gambar: kompres dulu ke maks 1024px / JPEG 75%
        b64=await compressImage(f);
        mimeType="image/jpeg";
      }
      const PROMPT='Balas HANYA JSON ini tanpa penjelasan. Tanggal: YYYY-MM-DD, Jam: HH:MM. Isi "jamSelesai" HANYA bila undangan menyebut jam berakhir/selesai secara eksplisit, selain itu kosongkan. Tulis jam PERSIS seperti di undangan, jangan dikonversi; isi "zona" dengan WIB, WITA, atau WIT HANYA bila zona itu tertulis di undangan, selain itu kosongkan: {"namaAcara":"","tanggal":"","jam":"","jamSelesai":"","zona":"","penyelenggara":"","kontak":"","pakaian":"","jenisKegiatan":"","catatan":"","buktiUndangan":"","lokasi":"","untukPimpinan":["walikota"]}';
      const bodyContent=isPdf
        ?[{type:"document",source:{type:"base64",media_type:mimeType,data:b64}},{type:"text",text:PROMPT}]
        :[{type:"image",source:{type:"base64",media_type:mimeType,data:b64}},{type:"text",text:PROMPT}];
      // Call via /api/ai proxy (Vercel serverless function) to avoid CORS & hide API key
      const resp=await fetch("/api/ai",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          provider: getAIProvider(),
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          messages:[{role:"user",content:bodyContent}]
        })
      });
      const data=await resp.json().catch(()=>null);
      if(!resp.ok){
        const errMsg=data&&data.error?(typeof data.error==="string"?data.error:JSON.stringify(data.error)):"Server error HTTP "+resp.status+" — cek Vercel Function Logs";
        throw new Error(errMsg);
      }
      if(data&&data.error){const em=typeof data.error==="string"?data.error:JSON.stringify(data.error);throw new Error(em);}
      if(!data||!data.content){throw new Error("Respons tidak valid: "+(data?JSON.stringify(data).slice(0,200):"null"));}
      const txt=(data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
      const cleaned=txt.replace(/```(?:json)?\s*/gi,"").replace(/```/g,"").trim();
      const m=cleaned.match(/{[\s\S]*}/);
      if(!m)throw new Error("AI tidak mengembalikan JSON. Respons: "+cleaned.slice(0,120));
      const parsed=JSON.parse(m[0]);
      // Zona: yang tertulis di undangan, lalu tebakan dari kota di lokasi,
      // terakhir WITA. Selain yang tertulis, Admin RK diminta memastikan.
      const zAI=String(parsed.zona||"").toUpperCase().trim();
      const zTertulis=DAFTAR_ZONA.includes(zAI)?zAI:null;
      const zLokasi=tebakZonaLokasi(parsed.lokasi);
      parsed.zona=zTertulis||zLokasi||"WITA";
      setZonaAsal(zTertulis?"undangan":zLokasi&&zLokasi!=="WITA"?"lokasi":"bawaan");
      setResult(parsed);
      setEdited({...emptyForm,...parsed});
    }catch(e){
      if(e.message.includes("Failed to fetch")||e.message.includes("NetworkError")){
        setErr("Koneksi gagal. Periksa: (1) File api/ai.js sudah ada di GitHub, (2) GEMINI_API_KEY sudah diset di Vercel Environment Variables, (3) Klik Redeploy di Vercel setelah menambah env variable.");
      } else {
        setErr(typeof e.message==="string"?e.message:JSON.stringify(e.message));
      }
    }
    setLoading(false);
  };
  const handleFile=f=>{if(!f)return;if(!f.type.match(/pdf|image/)){setErr("Gunakan PDF atau gambar.");return;}setUndanganFile(f);setUndanganNama(f.name);analyze(f);};
  const inp={width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:14,background:"white",color:"#1e293b"};
  return <div style={{position:"fixed",inset:0,zIndex:8100,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:520,maxHeight:"90vh",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 20px 12px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10}}>
        <div style={{flex:1}}><div style={{fontSize:16,fontWeight:700,color:NAVY}}>Analisa Undangan AI</div><div style={{fontSize:12,color:"#64748b"}}>Upload PDF/foto undangan, form terisi otomatis</div></div>
        <button onClick={onClose} style={{background:"#f1f5f9",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13,fontWeight:700,color:"#64748b"}}>Tutup</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 20px"}}>
        {!result&&!loading&&<>
          <input ref={ref} type="file" accept="application/pdf,image/*" onChange={e=>{handleFile(e.target.files[0]);e.target.value="";}} style={{display:"none"}}/>
          <div onClick={()=>ref.current.click()} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);handleFile(e.dataTransfer.files[0]);}} style={{border:"2px dashed "+(drag?"#6366f1":"#c7d2fe"),borderRadius:12,padding:"36px 20px",textAlign:"center",cursor:"pointer",background:drag?"#eef2ff":"#f8faff"}}>
            <div style={{fontSize:36,marginBottom:10}}>Unggah</div>
            <div style={{fontSize:15,fontWeight:700,color:NAVY,marginBottom:4}}>Seret atau klik untuk upload</div>
            <div style={{fontSize:13,color:"#64748b"}}>PDF, JPG, atau PNG undangan</div>
          </div>
          {err&&<div style={{marginTop:12,padding:"10px 12px",background:"#fee2e2",borderRadius:8,fontSize:13,color:"#991b1b"}}>{err}</div>}
        </>}
        {loading&&<div style={{textAlign:"center",padding:"40px 20px"}}>
          <div style={{width:48,height:48,border:"4px solid #e0e7ff",borderTopColor:"#6366f1",borderRadius:"50%",animation:"spin 0.9s linear infinite",margin:"0 auto 16px"}}/>
          <div style={{fontSize:14,fontWeight:700,color:NAVY,marginBottom:6}}>{result?"⚙️ Mengompresi file...":"🤖 AI sedang membaca dokumen..."}</div>
          <div style={{fontSize:12,color:"#64748b"}}>{result?"Kompres ke maks 1 MB — file akan diunggah ke Supabase saat Anda klik Simpan":"Menganalisa isi undangan, mohon tunggu sebentar"}</div>
          <style dangerouslySetInnerHTML={{__html:"@keyframes spin{to{transform:rotate(360deg)}}@keyframes loadbar{0%{background-position:200% 0}100%{background-position:-200% 0}}"}}/>
        </div>}
        {edited&&<>
          <div style={{background:"#d1fae5",borderRadius:9,padding:"9px 12px",marginBottom:14,fontSize:13,color:GREEN,fontWeight:700}}>Analisa selesai. Periksa dan edit sebelum digunakan.</div>
          {[{k:"namaAcara",l:"Nama Acara *"},{k:"tanggal",l:"Tanggal *",t:"date"},{k:"jam",l:"Jam *",t:"time"},{k:"jamSelesai",l:"Jam Selesai (opsional)",t:"time"},{k:"penyelenggara",l:"Penyelenggara *"},{k:"kontak",l:"Kontak *"},{k:"buktiUndangan",l:"No. Surat *"},{k:"lokasi",l:"Lokasi *"},{k:"catatan",l:"Catatan"}].map(f=><React.Fragment key={f.k}><div style={{marginBottom:9}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>{f.l}</label><input type={f.t||"text"} value={edited[f.k]||""} onChange={e=>setEdited(p=>({...p,[f.k]:e.target.value}))} style={inp}/></div>
          {f.k==="jamSelesai"&&<div data-zona-ai style={{marginBottom:9}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Zona Waktu *</label>
            <div style={{display:"flex",gap:6}}>{DAFTAR_ZONA.map(z=><button key={z} type="button" onClick={()=>{setEdited(p=>({...p,zona:z}));setZonaAsal("undangan");}} style={{flex:1,padding:"7px 0",borderRadius:7,cursor:"pointer",fontSize:13,fontWeight:800,border:"1.5px solid "+((edited.zona||"WITA")===z?NAVY:"#e2e8f0"),background:(edited.zona||"WITA")===z?NAVY:"white",color:(edited.zona||"WITA")===z?"white":"#64748b"}}>{z}</button>)}</div>
            {zonaAsal==="lokasi"&&<div style={{fontSize:12,color:"#92400E",marginTop:4}}>⚠ Undangan tidak menyebut zona; {edited.zona} ditebak dari lokasi. Mohon dipastikan.</div>}
            {zonaAsal==="undangan"&&(edited.zona||"WITA")!=="WITA"&&edited.jam&&<div style={{fontSize:12,color:"#0B2545",fontWeight:700,marginTop:4}}>🕐 {fmtJamDuaZona(edited)}</div>}
          </div>}</React.Fragment>)}
          <div style={{marginBottom:9}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Pakaian *</label><select value={edited.pakaian||"PDH"} onChange={e=>setEdited(p=>({...p,pakaian:e.target.value}))} style={{...inp,WebkitAppearance:"none"}}>{PAKAIAN.map(x=><option key={x}>{x}</option>)}</select></div>
          <div style={{marginBottom:9}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Jenis Kegiatan *</label><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{JENIS.map(j=><button key={j} type="button" onClick={()=>setEdited(p=>({...p,jenisKegiatan:j}))} style={{padding:"6px 12px",borderRadius:8,border:"1.5px solid "+(edited.jenisKegiatan===j?NAVY:"#e2e8f0"),background:edited.jenisKegiatan===j?NAVY:"white",color:edited.jenisKegiatan===j?"white":"#64748b",cursor:"pointer",fontSize:12,fontWeight:700}}>{j}</button>)}</div></div>
          <div style={{marginBottom:9}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Berkas Undangan</label>
            <input ref={undanganRef} type="file" accept="application/pdf,image/*" onChange={e=>{const f=e.target.files[0];if(f){setUndanganFile(f);setUndanganNama(f.name);}e.target.value="";}} style={{display:"none"}}/>
            {undanganFile
              ?<div style={{borderRadius:9,overflow:"hidden",border:"1.5px solid #86efac"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",background:"#f0fdf4"}}>
                    <span style={{fontSize:13}}>✅</span>
                    <span style={{fontSize:13,color:"#15803d",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontWeight:600}}>{undanganNama}</span>
                    <button type="button" onClick={()=>{setUndanganFile(null);setUndanganNama("");}} style={{background:"none",border:"none",color:"#ef4444",cursor:"pointer",fontSize:13,fontWeight:700}}>✕</button>
                  </div>
                  <div style={{display:"flex",gap:0}}>
                    <button type="button" onClick={()=>undanganRef.current.click()} style={{flex:1,padding:"6px 8px",border:"none",borderTop:"1px solid #bbf7d0",background:"#f8fffe",color:"#15803d",cursor:"pointer",fontSize:13,fontWeight:600}}>🔄 Ganti File</button>
                  </div>
                </div>
              :<button type="button" onClick={()=>undanganRef.current.click()} style={{width:"100%",padding:"9px",borderRadius:8,border:"2px dashed #c7d2fe",background:"#f8faff",color:NAVY,cursor:"pointer",fontSize:12,fontWeight:600}}>📎 Klik untuk upload berkas undangan</button>}
          </div>
          {validErr&&<div style={{padding:"8px 12px",background:"#fee2e2",borderRadius:8,fontSize:12,color:"#991b1b",marginBottom:8}}>{validErr}</div>}
          <div style={{display:"flex",gap:8,marginTop:16}}>
            <button onClick={()=>{setResult(null);setEdited(null);setErr("");setUndanganFile(null);setUndanganNama("");setValidErr("");}} style={{flex:1,padding:"11px",borderRadius:9,border:"1.5px solid #e2e8f0",background:"white",cursor:"pointer",fontSize:13,fontWeight:600,color:"#64748b"}}>Ulangi</button>
            <button onClick={async()=>{
              const missing=REQUIRED_FIELDS.filter(k=>!edited[k]||!String(edited[k]).trim());
              if(missing.length>0){setValidErr("Wajib diisi: "+missing.map(k=>({namaAcara:"Nama Acara",tanggal:"Tanggal",jam:"Jam",penyelenggara:"Penyelenggara",kontak:"Kontak",buktiUndangan:"No. Surat",pakaian:"Pakaian",jenisKegiatan:"Jenis Kegiatan",lokasi:"Lokasi"})[k]).join(", "));return;}
              if(edited.jamSelesai&&toMin(edited.jamSelesai)<=toMin(edited.jam)){setValidErr("Jam selesai harus lebih besar dari jam mulai — kosongkan bila tidak diketahui.");return;}
              setValidErr("");
              let finalUndanganFile=null;let finalUndanganNama=undanganNama;
              if(undanganFile){
                setLoading(true);
                try{
                  // Kompres ke maks 1 MB — hasil dikirim ke submit() sebagai base64
                  // submit() yang akan upload ke Supabase dengan evId asli (bukan tempId)
                  const compressed=await compressFileTo1MB(undanganFile);
                  finalUndanganNama=compressed.name||undanganNama;
                  // Konversi ke base64 untuk diteruskan via form state
                  finalUndanganFile=await new Promise((res,rej)=>{
                    const r=new FileReader();
                    r.onload=e=>res(e.target.result); // "data:image/jpeg;base64,..."
                    r.onerror=rej;
                    r.readAsDataURL(compressed);
                  });
                  console.log("[AIModal] Kompresi selesai, ukuran:",Math.round(compressed.size/1024),"KB → diserahkan ke submit()");
                }catch(e){
                  console.error("[AIModal] Gagal kompres file:",e);
                  // Fallback: kirim file asli sebagai base64
                  try{
                    finalUndanganFile=await new Promise((res,rej)=>{
                      const r=new FileReader();r.onload=e=>res(e.target.result);r.onerror=rej;
                      r.readAsDataURL(undanganFile);
                    });
                  }catch(e2){console.error("[AIModal] Fallback base64 gagal:",e2);}
                }
                setLoading(false);
              }
              onFill({...edited,undanganFile:finalUndanganFile,undanganNama:finalUndanganNama});
            }} style={{flex:2,padding:"11px",borderRadius:9,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:13,fontWeight:700}}>Gunakan Data Ini</button>
          </div>
        </>}
      </div>
    </div>
  </div>;
}

// ==================== SUMMARY MODAL ====================
// ==================== KALENDER BERSAMA — pengaturan tampil ====================
// Kabag dan Kasubbag Komdokpim memutuskan agenda mana yang TIDAK ditampilkan
// pada Google Calendar bersama (mis. kegiatan tertutup). Penandanya
// `sembunyiKalender`, sengaja terpisah dari `tersembunyi` milik Rekap WA:
// Rekap WA dapat dibuka hampir semua peran, sedangkan keputusan tampil di
// kalender yang dilanggani publik dibatasi pada dua jabatan ini.
// Perubahan disimpan lewat upd(), yang memicu sinkron kalender seketika.
function KalenderBersamaView({events,upd,showT,isMobile}){
  const NAVY="#0A1628";
  const [q,setQ]=React.useState("");
  const [saring,setSaring]=React.useState("semua");
  const hariIni=todayStr();
  const daftar=events
    .filter(e=>e.alur==="disetujui"&&e.tanggal>=hariIni)
    .filter(e=>saring==="semua"||(saring==="sembunyi"?e.sembunyiKalender:!e.sembunyiKalender))
    .filter(e=>!q.trim()||((e.namaAcara||"")+" "+(e.lokasi||"")+" "+(e.penyelenggara||"")).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a,b)=>urutAcara(a,b));
  const jumlahSembunyi=events.filter(e=>e.alur==="disetujui"&&e.tanggal>=hariIni&&e.sembunyiKalender).length;
  const alih=(ev)=>{
    const jadi=!ev.sembunyiKalender;
    upd(ev.id,{sembunyiKalender:jadi});
    showT(jadi?"Tidak ditampilkan di kalender bersama":"Ditampilkan kembali di kalender bersama",jadi?"warn":"ok");
  };
  const fmtTgl=t=>new Date(t+"T00:00:00").toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  let tglSebelum=null;
  return <div style={{padding:isMobile?"12px 14px":"20px 24px",maxWidth:880,margin:"0 auto"}}>
    <div style={{fontSize:18,fontWeight:800,color:NAVY,marginBottom:4}}>📆 Tampilan Kalender Bersama</div>
    <div style={{fontSize:13,color:"#64748B",lineHeight:1.6,marginBottom:14}}>
      Agenda yang disetujui otomatis tampil di Google Calendar bersama. Tandai agenda yang <b>tidak</b> perlu
      terlihat oleh pelanggan kalender, misalnya kegiatan tertutup. Perubahan berlaku dalam beberapa detik;
      agenda tetap ada di aplikasi seperti biasa.
    </div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama acara, lokasi, penyelenggara…"
        style={{flex:"2 1 220px",padding:"9px 12px",borderRadius:9,border:"1.5px solid #E2E8F0",fontSize:13}}/>
      <select value={saring} onChange={e=>setSaring(e.target.value)}
        style={{flex:"1 1 160px",padding:"9px 12px",borderRadius:9,border:"1.5px solid #E2E8F0",fontSize:13,background:"white"}}>
        <option value="semua">Semua agenda</option>
        <option value="tampil">Tampil di kalender</option>
        <option value="sembunyi">Tidak ditampilkan ({jumlahSembunyi})</option>
      </select>
    </div>
    {daftar.length===0&&<div style={{background:"#F8FAFC",borderRadius:12,padding:32,textAlign:"center",color:"#94A3B8",fontSize:13}}>Tidak ada agenda yang cocok.</div>}
    {daftar.map(ev=>{
      const judulTgl=ev.tanggal!==tglSebelum?fmtTgl(ev.tanggal):null; tglSebelum=ev.tanggal;
      const sembunyi=!!ev.sembunyiKalender;
      return <React.Fragment key={ev.id}>
        {judulTgl&&<div style={{fontSize:12,fontWeight:800,color:"#64748B",textTransform:"uppercase",letterSpacing:.6,margin:"14px 2px 6px"}}>{judulTgl}</div>}
        <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:11,marginBottom:7,
          background:sembunyi?"#F8FAFC":"white",border:"1.5px solid "+(sembunyi?"#CBD5E1":"#E2E8F0"),opacity:sembunyi?.8:1}}>
          <div style={{minWidth:46,fontSize:13,fontWeight:800,color:NAVY}}>{jamLayar(ev)||"—"}</div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:700,color:"#0F172A",textDecoration:sembunyi?"line-through":"none"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:12,color:"#64748B",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ev.lokasi||ev.penyelenggara||""}</div>
          </div>
          <button onClick={()=>alih(ev)} style={{flexShrink:0,padding:"7px 12px",borderRadius:9,cursor:"pointer",fontSize:12,fontWeight:700,
            border:"1.5px solid "+(sembunyi?"#94A3B8":"#0D6B4F"),background:sembunyi?"white":"#ECFDF5",color:sembunyi?"#475569":"#065F46"}}>
            {sembunyi?"🚫 Tidak ditampilkan":"✅ Tampil di kalender"}
          </button>
        </div>
      </React.Fragment>;
    })}
  </div>;
}

function SummaryModal({events,onToggleHide,onClose}){
  useTombolKembali(onClose);
  const NAVY="#0A1628";
  const[mode,setMode]=React.useState("today");
  const[from,setFrom]=React.useState(todayStr());
  const[to,setTo]=React.useState(tomorrowStr());
  const filtered=events.filter(e=>{
    if(e.alur!=="disetujui")return false;
    if(mode==="today")return e.tanggal===todayStr();
    if(mode==="tomorrow")return e.tanggal===tomorrowStr();
    if(mode==="range")return e.tanggal>=from&&e.tanggal<=to;
    return false;
  }).sort((a,b)=>urutAcara(a,b));
  const pub=filtered.filter(e=>!e.tersembunyi);
  const modeLabel=mode==="today"?getHari(todayStr())+", "+fmt(todayStr()):mode==="tomorrow"?getHari(tomorrowStr())+", "+fmt(tomorrowStr()):fmt(from)+" s/d "+fmt(to);
  // Teks salin: src/lib/rekapWA.js (sama dengan pesan pagi otomatis ke grup WA).
  const shareText=teksRekapWA(pub,{label:modeLabel,rentang:mode==="range",bagianSingkat:namaBagianSingkat()});
  const copy=()=>{navigator.clipboard.writeText(shareText).catch(()=>{const ta=document.createElement("textarea");ta.value=shareText;document.body.appendChild(ta);ta.select();document.execCommand("copy");document.body.removeChild(ta);});};
  const doCetak=(ukuran)=>{
    const _now=new Date();
    const printDate=_now.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
    const printTime=_now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
    const pageSize=ukuran==="f4"?"330mm 210mm landscape":"A4 landscape";
    const _byTgl={};
    pub.forEach(ev=>{if(!_byTgl[ev.tanggal])_byTgl[ev.tanggal]=[];_byTgl[ev.tanggal].push(ev);});
    let _nomor=0;
    const rows=Object.keys(_byTgl).sort().flatMap(tgl=>{
      return _byTgl[tgl].map((ev,iG)=>{
        _nomor++;
        const hadir=hadirOleh(ev,true);
        const jC=ev.jenisKegiatan==="Sambutan"?"u":ev.jenisKegiatan==="Pengarahan"?"b":"g";
        return (iG===0?"<tr class='ds'>":"<tr>")
          +"<td class='c'>"+_nomor+"</td>"
          +"<td class='nw'><b>"+getHari(tgl)+"</b><br><span class='sub'>"+fmtShort(tgl)+"</span></td>"
          +"<td class='c'><b>"+(ev.jam||"")+"</b>"+(jamSelesaiValid(ev)?"<br><span class='sub'>s.d. "+ev.jamSelesai+"</span>":"")+"<br><span class='sub'>"+zonaCetak(ev)+"</span></td>"
          +"<td><b class='acara'>"+ev.namaAcara+"</b><br><span class='sub'>"+(ev.penyelenggara||"")+"</span></td>"
          +"<td class='c "+jC+"'>"+ev.jenisKegiatan+"</td>"
          +"<td>"+(ev.lokasi||"<em class='nil'>-</em>")+"</td>"
          +"<td class='sub'>"+(ev.kontak||"<em class='nil'>-</em>")+"</td>"
          +"<td class='c'>"+ev.pakaian+"</td>"
          +"<td>"+(hadir||"<em class='nil'>-</em>")+"</td>"
          +"<td class='cat'></td>"
          +"</tr>";
      });
    }).join("");
    const w=window.open("","_blank");
    w.document.write("<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Agenda Kegiatan Pimpinan</title><style>@page{size:"+pageSize+";margin:1.2cm 1.5cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;font-size:10pt;color:#1a1a1a;margin:0}.kop{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0B2545;padding-bottom:8px;margin-bottom:8px}.kop-logo{width:58px;height:58px;object-fit:contain;flex-shrink:0}.kop-logo-app{width:52px;height:52px;object-fit:contain;flex-shrink:0;border-radius:10px}.kop-teks{flex:1}.kop h1{font-size:12pt;font-weight:900;color:#0B2545;margin:0 0 1px}.kop h2{font-size:9pt;font-weight:700;color:#0B2545;margin:0 0 2px}.kop p{font-size:8pt;color:#475569;margin:0}.jdl{text-align:center;margin:6px 0 8px}.jdl h3{font-size:13pt;font-weight:900;color:#0B2545;margin:0;text-transform:uppercase;letter-spacing:1px}.jdl p{font-size:9pt;color:#475569;margin:3px 0 0}.info{font-size:8pt;color:#64748b;text-align:right;margin-bottom:5px}table{width:100%;border-collapse:collapse}thead th{background:#0B2545;color:#fff;padding:8px 9px;text-align:left;font-size:9.5pt;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}thead th.c{text-align:center}tbody td{padding:8px 9px;border:1px solid #d1d9ef;vertical-align:top;line-height:1.55;font-size:10pt}tbody tr:nth-child(even) td{background:#f3f6fb}.c{text-align:center}.nw{white-space:nowrap}.acara{font-size:11pt}.sub{font-size:8.5pt;color:#4b5563}.nil{color:#cbd5e1}.ds td{border-top:2.5px solid #0B2545!important}.cat{min-width:80px}.u{color:#7c3aed;font-weight:700}.b{color:#2563eb;font-weight:700}.g{color:#065f46;font-weight:700}.foot{margin-top:8px;font-size:7.5pt;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:5px}</style></head><body><div class='kop'><img src='/logo_tarakan.png' class='kop-logo' alt='Logo Pemkot Tarakan' onerror=\"this.style.display='none'\" /><div class='kop-teks'><h1>PEMERINTAH KOTA TARAKAN</h1><h2>"+kopBagian()+"</h2><p>Sekretariat Daerah Kota Tarakan</p></div><img src='/icon-192x192.png' class='kop-logo-app' alt='Prokopim Hibot' onerror=\"this.style.display='none'\" /></div><div class='jdl'><h3>AGENDA KEGIATAN PIMPINAN</h3><p>"+modeLabel+" &bull; Total: <b>"+pub.length+" agenda</b></p></div><div class='info'>Dicetak: "+printDate+" pukul "+printTime+" WITA</div><table><thead><tr><th class='c' style='width:26px'>No</th><th style='width:100px'>Hari/Tanggal</th><th class='c' style='width:56px'>Pukul</th><th>Nama Acara / Penyelenggara</th><th class='c' style='width:68px'>Jenis</th><th style='width:130px'>Tempat/Lokasi</th><th style='width:90px'>Contact Person</th><th class='c' style='width:76px'>Pakaian</th><th style='width:105px'>Dihadiri Oleh</th><th style='width:82px'>Catatan<br>Kepala Daerah</th></tr></thead><tbody>"+rows+"</tbody></table><p class='foot'>Sistem Terpadu Jadwal dan Agenda Kegiatan Pimpinan &bull; "+namaBagian()+" Setda Kota Tarakan &bull; #TarakanHibot</p></body></html>");
    w.document.close();w.print();
  };
  const printF4L=()=>doCetak("f4");
  return <div style={{position:"fixed",inset:0,zIndex:8100,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:500,maxHeight:"88vh",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 20px 12px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10}}>
        <div style={{flex:1}}><div style={{fontSize:16,fontWeight:700,color:NAVY}}>Rekap Agenda WA</div><div style={{fontSize:12,color:"#94A3B8",marginTop:2}}>{pub.length} agenda aktif</div></div>
        <button onClick={onClose} aria-label="Tutup" style={{background:"#f1f5f9",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13}}>&#x2715;</button>
      </div>
      <div style={{padding:"12px 20px",borderBottom:"1px solid #f1f5f9",display:"flex",gap:6,flexWrap:"wrap"}}>
        {[{k:"today",l:"Hari Ini"},{k:"tomorrow",l:"Besok"},{k:"range",l:"Rentang"}].map(m=>(
          <button key={m.k} onClick={()=>setMode(m.k)} style={{padding:"6px 14px",borderRadius:20,border:"none",background:mode===m.k?NAVY:"#f1f5f9",color:mode===m.k?"white":"#334155",fontSize:12,fontWeight:mode===m.k?700:400,cursor:"pointer"}}>
            {m.l}
          </button>
        ))}
        {mode==="range"&&<div style={{display:"flex",gap:6,alignItems:"center",width:"100%",marginTop:6}}>
          <input type="date" value={from} onChange={e=>setFrom(e.target.value)} style={{flex:1,padding:"7px 10px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:12}}/>
          <span style={{color:"#94a3b8",fontSize:12}}>s/d</span>
          <input type="date" value={to} onChange={e=>setTo(e.target.value)} style={{flex:1,padding:"7px 10px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:12}}/>
        </div>}
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"14px 20px 20px"}}>
        {filtered.length===0?<div style={{textAlign:"center",padding:"30px",color:"#94a3b8",fontSize:14}}>Tidak ada agenda pada periode ini</div>:
        <>{filtered.map(ev=><div key={ev.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:10,marginBottom:8,background:ev.tersembunyi?"#f8fafc":"white",border:"1px solid #f1f5f9",opacity:ev.tersembunyi?0.5:1}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:700,color:"#0F2040",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748b"}}>{mode==="range"?fmt(ev.tanggal)+" · ":""}{fmtJamWita(ev)} | {ev.penyelenggara}</div>
          </div>
          <button onClick={()=>onToggleHide(ev.id)} style={{flexShrink:0,padding:"5px 10px",borderRadius:8,border:"1.5px solid "+(ev.tersembunyi?"#94a3b8":NAVY),background:ev.tersembunyi?"#f1f5f9":"white",color:ev.tersembunyi?"#94a3b8":NAVY,cursor:"pointer",fontSize:13,fontWeight:600}}>
            {ev.tersembunyi?"Tampilkan":"Sembunyikan"}
          </button>
        </div>)}
        {pub.length>0&&<>
          <div style={{background:"#f8fafc",borderRadius:10,padding:12,border:"1px solid #e2e8f0",marginTop:6,marginBottom:12}}><textarea readOnly value={shareText} style={{width:"100%",border:"none",background:"transparent",resize:"none",fontSize:12,color:"#334155",fontFamily:"inherit",lineHeight:1.7,outline:"none",height:"auto",minHeight:120}} rows={shareText.split("\n").length}/></div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <button onClick={copy} style={{padding:"12px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontWeight:700,fontSize:13}}>Salin Teks WA</button>
            <div style={{display:"flex",gap:6}}>
              <button onClick={()=>doCetak("a4")} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid "+NAVY,background:"white",color:NAVY,cursor:"pointer",fontWeight:700,fontSize:13}}>🖨️ Cetak A4</button>
              <button onClick={()=>doCetak("f4")} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid "+NAVY,background:"white",color:NAVY,cursor:"pointer",fontWeight:700,fontSize:13}}>🖨️ Cetak F4</button>
            </div>
          </div>
        </>}</>}
      </div>
    </div>
  </div>;
}

// Helper: label tujuan pimpinan detail
function tujuanPimpinanLabel(ev){
  const parts=[];
  const forWK=(ev.untukPimpinan||[]).includes("walikota");
  const forWWK=(ev.untukPimpinan||[]).includes("wakilwalikota")||ev.delegasiKeWWK;
  if(forWK){
    if(ev.besertaIstriWK) parts.push("Wali Kota dan Istri");
    else parts.push("Wali Kota");
  }
  if(forWWK){
    if(ev.delegasiKeWWK){
      if(ev.besertaIstriWWK) parts.push("Wakil Wali Kota dan Istri (Delegasi)");
      else parts.push("Wakil Wali Kota (Delegasi)");
    } else {
      if(ev.besertaIstriWWK) parts.push("Wakil Wali Kota dan Istri");
      else parts.push("Wakil Wali Kota");
    }
  }
  return parts.join(", ")||"-";
}
const TujuanBadge=({ev})=>{
  const label=tujuanPimpinanLabel(ev);
  return <div style={{fontSize:13,color:"#1E40AF",background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:8,padding:"3px 9px",fontWeight:700,display:"inline-flex",alignItems:"center",gap:4}}>
    <span style={{fontSize:12}}>🎯</span> {label}
  </div>;
};


// ==================== BROADCAST MODAL ====================
function BroadcastModal({onClose,showT,senderNama}){
  useTombolKembali(onClose);
  const NAVY="#0A1628";
  // Bawaannya kosong: teks lama (pengumuman pindah domain) sudah usang, dan
  // menekan Kirim tanpa mengubahnya menghamburkan kuota WA.
  const DEFAULT_MSG="";

  const[pesan,setPesan]=React.useState(DEFAULT_MSG);
  const[status,setStatus]=React.useState("idle"); // idle|sending|done|error
  const[log,setLog]=React.useState([]);
  const[errMsg,setErrMsg]=React.useState("");

  // Kandidat = seluruh pengguna yang punya nomor WA. Penerima dipilih sendiri
  // oleh pengirim — bawaannya KOSONG, bukan semua, agar pengumuman tidak
  // pernah tersiar ke seluruh orang hanya karena tombol tertekan.
  const kandidat=React.useMemo(
    ()=>loadUsers().filter(u=>!u.disabled&&u.noWA&&u.noWA.trim()),[]);
  const[dipilih,setDipilih]=React.useState(()=>new Set());
  // Satu nomor dikirimi sekali walau terdaftar di beberapa akun (mis. PLH).
  const targets=kandidat.filter(u=>dipilih.has(u.username))
    .filter((u,i,a)=>a.findIndex(x=>kunciNomor(x.noWA)===kunciNomor(u.noWA))===i);

  // Dikelompokkan per peran — cara paling wajar memilih ("semua Kasubbag")
  const perPeran=React.useMemo(()=>{
    const m=new Map();
    kandidat.forEach(u=>{
      const r=u.role||"lainnya";
      if(!m.has(r))m.set(r,[]);
      m.get(r).push(u);
    });
    return [...m.entries()];
  },[kandidat]);
  const labelPeran=(r)=>ALL_ROLE_DEFS.find(x=>x.key===r)?.label||r;

  const toggleOrang=(un)=>setDipilih(p=>{
    const n=new Set(p); n.has(un)?n.delete(un):n.add(un); return n;
  });
  const togglePeran=(anggota)=>setDipilih(p=>{
    const n=new Set(p);
    const semuaTerpilih=anggota.every(u=>n.has(u.username));
    anggota.forEach(u=>semuaTerpilih?n.delete(u.username):n.add(u.username));
    return n;
  });

  const kirim=async()=>{
    if(!pesan.trim()){showT("Pesan tidak boleh kosong","warn");return;}
    if(targets.length===0){showT("Pilih dulu siapa yang menerima pengumuman","warn");return;}
    if(!window.confirm("Pengumuman ini akan memakai "+targets.length+" pesan WhatsApp (kuota Fonnte). Lanjutkan?"))return;
    setStatus("sending");setLog([]);setErrMsg("");
    const results=[];
    for(const u of targets){
      try{
        const resp=await sesiFetch("/api/whatsapp",{
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({to:u.noWA,pesan,event:"broadcast",jenis:"pengumuman"})
        });
        const ok=resp.ok;
        results.push({nama:u.nama||u.username,ok});
      }catch(e){
        results.push({nama:u.nama||u.username,ok:false});
      }
      setLog([...results]);
      await new Promise(r=>setTimeout(r,350)); // jeda antar kirim
    }
    const berhasil=results.filter(r=>r.ok).length;
    setStatus("done");
    showT(`Pengumuman terkirim ke ${berhasil}/${results.length} pengguna`,"ok");
  };

  const berhasil=log.filter(r=>r.ok).length;
  const gagal=log.filter(r=>!r.ok).length;

  return <div style={{position:"fixed",inset:0,zIndex:8100,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:520,maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden"}}>
      {/* Header */}
      <div style={{padding:"16px 20px 12px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10,background:"linear-gradient(135deg,#0A1628,#1B4080)",borderRadius:"16px 16px 0 0"}}>
        <div style={{flex:1}}>
          <div style={{fontSize:16,fontWeight:700,color:"white"}}>📢 Kirim Pengumuman</div>
          <div style={{fontSize:12,color:"#93C5FD",marginTop:2}}>
            {targets.length>0
              ? `Terpilih ${targets.length} dari ${kandidat.length} pengguna`
              : `Pilih penerima — tersedia ${kandidat.length} pengguna`}
          </div>
        </div>
        <button onClick={onClose} style={{background:"rgba(255,255,255,0.15)",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13,color:"white",fontWeight:700}}>✕</button>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 20px"}}>
        {status==="idle"&&<>
          {/* Pilih penerima */}
          <div style={{marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,flexWrap:"wrap"}}>
              <div style={{fontSize:12,fontWeight:700,color:"#475569",flex:1}}>
                Penerima — terpilih {targets.length} orang
              </div>
              <button onClick={()=>setDipilih(new Set(kandidat.map(u=>u.username)))}
                style={{padding:"5px 10px",borderRadius:8,border:"1.5px solid #CBD5E1",background:"white",color:"#334155",cursor:"pointer",fontSize:11,fontWeight:700}}>
                Pilih Semua
              </button>
              <button onClick={()=>setDipilih(new Set())}
                style={{padding:"5px 10px",borderRadius:8,border:"1.5px solid #CBD5E1",background:"white",color:"#334155",cursor:"pointer",fontSize:11,fontWeight:700}}>
                Kosongkan
              </button>
            </div>

            {kandidat.length===0
              ?<div style={{padding:"10px",background:"#fef3c7",borderRadius:8,fontSize:12,color:"#92400e"}}>⚠️ Belum ada pengguna dengan nomor WA terdaftar</div>
              :<div style={{maxHeight:240,overflowY:"auto",border:"1.5px solid #E2E8F0",borderRadius:10,padding:"8px 10px"}}>
                {perPeran.map(([peran,anggota])=>{
                  const semua=anggota.every(u=>dipilih.has(u.username));
                  const sebagian=!semua&&anggota.some(u=>dipilih.has(u.username));
                  return <div key={peran} style={{marginBottom:10}}>
                    <button onClick={()=>togglePeran(anggota)}
                      style={{display:"flex",alignItems:"center",gap:7,width:"100%",padding:"4px 0",border:"none",background:"transparent",cursor:"pointer",textAlign:"left"}}>
                      <span style={{width:16,height:16,borderRadius:4,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,
                        border:"1.5px solid "+(semua||sebagian?NAVY:"#CBD5E1"),
                        background:semua?NAVY:sebagian?"#DBEAFE":"white",
                        color:semua?"white":NAVY}}>{semua?"✓":sebagian?"–":""}</span>
                      <span style={{fontSize:11.5,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:0.4}}>
                        {labelPeran(peran)} ({anggota.length})
                      </span>
                    </button>
                    <div style={{display:"flex",flexWrap:"wrap",gap:5,paddingLeft:23,marginTop:3}}>
                      {anggota.map(u=>{
                        const on=dipilih.has(u.username);
                        return <button key={u.username} onClick={()=>toggleOrang(u.username)}
                          title={u.noWA}
                          style={{fontSize:12,padding:"3px 9px",borderRadius:10,cursor:"pointer",fontWeight:600,
                            border:"1.5px solid "+(on?"#1D4ED8":"#E2E8F0"),
                            background:on?"#EFF6FF":"white",
                            color:on?"#1D4ED8":"#94A3B8"}}>
                          {on?"✓ ":""}{u.nama||u.username}
                        </button>;
                      })}
                    </div>
                  </div>;
                })}
              </div>}
          </div>

          {/* Isi pesan */}
          <div style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:12,fontWeight:700,color:"#475569",marginBottom:6}}>Isi Pengumuman</label>
            <textarea value={pesan} onChange={e=>setPesan(e.target.value)} rows={14} placeholder="📢 *PENGUMUMAN*&#10;&#10;Tulis isi pengumuman di sini…"
              style={{width:"100%",padding:"10px 12px",borderRadius:10,border:"1.5px solid #e2e8f0",fontSize:12,fontFamily:"monospace",lineHeight:1.6,resize:"vertical",boxSizing:"border-box",color:"#1e293b"}}/>
            <div style={{fontSize:12,color:"#94a3b8",marginTop:4,textAlign:"right"}}>{pesan.length} karakter</div>
          </div>

          <button onClick={kirim} disabled={targets.length===0}
            style={{width:"100%",padding:"14px",borderRadius:12,border:"none",
              background:targets.length>0?"linear-gradient(135deg,#0A1628,#1B4080)":"#E2E8F0",
              color:targets.length>0?"white":"#94A3B8",cursor:targets.length>0?"pointer":"default",
              fontWeight:700,fontSize:14}}>
            {targets.length>0
              ? `📤 Kirim ke ${targets.length} Penerima Terpilih`
              : "Pilih penerima terlebih dahulu"}
          </button>
        </>}

        {status==="sending"&&<>
          <div style={{textAlign:"center",padding:"12px 0 18px"}}>
            <div style={{width:48,height:48,border:"4px solid #e0e7ff",borderTopColor:NAVY,borderRadius:"50%",animation:"spin 0.9s linear infinite",margin:"0 auto 14px"}}/>
            <div style={{fontSize:14,fontWeight:700,color:NAVY,marginBottom:4}}>Mengirim pengumuman...</div>
            <div style={{fontSize:12,color:"#64748b"}}>{log.length} / {targets.length} terkirim</div>
            <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>
          </div>
          {/* Progress bar */}
          <div style={{height:6,background:"#e2e8f0",borderRadius:4,overflow:"hidden",marginBottom:14}}>
            <div style={{height:"100%",background:"linear-gradient(90deg,#0A1628,#3B82F6)",borderRadius:4,width:(log.length/targets.length*100)+"%",transition:"width 0.3s"}}/>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            {log.map((r,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 10px",borderRadius:8,background:r.ok?"#f0fdf4":"#fef2f2"}}>
              <span style={{fontSize:13}}>{r.ok?"✅":"❌"}</span>
              <span style={{fontSize:12,color:r.ok?"#15803d":"#b91c1c",fontWeight:600}}>{r.nama}</span>
            </div>)}
          </div>
        </>}

        {status==="done"&&<>
          <div style={{textAlign:"center",padding:"20px 0 16px"}}>
            <div style={{fontSize:42,marginBottom:10}}>🎉</div>
            <div style={{fontSize:16,fontWeight:800,color:NAVY,marginBottom:4}}>Pengumuman Terkirim!</div>
            <div style={{fontSize:13,color:"#64748b"}}>
              <span style={{color:"#15803d",fontWeight:700}}>{berhasil} berhasil</span>
              {gagal>0&&<> · <span style={{color:"#b91c1c",fontWeight:700}}>{gagal} gagal</span></>}
            </div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5,marginBottom:16}}>
            {log.map((r,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 10px",borderRadius:8,background:r.ok?"#f0fdf4":"#fef2f2"}}>
              <span style={{fontSize:13}}>{r.ok?"✅":"❌"}</span>
              <span style={{fontSize:12,color:r.ok?"#15803d":"#b91c1c",fontWeight:600}}>{r.nama}</span>
            </div>)}
          </div>
          <button onClick={onClose} style={{width:"100%",padding:"13px",borderRadius:12,border:"none",background:NAVY,color:"white",fontWeight:700,fontSize:14,cursor:"pointer"}}>Tutup</button>
        </>}
      </div>
    </div>
  </div>;
}


function ReportingModal({events,onClose,kabagNama,cetakOleh}){
  useTombolKembali(onClose);
  const[mode,setMode]=useState("today");const[from,setFrom]=useState(todayStr());const[to,setTo]=useState(todayStr());const[printMode,setPrintMode]=useState("a4");
  const modeLabel={today:"Hari Ini",tomorrow:"Besok",week:"Minggu Ini",month:"Bulan Ini",range:"Rentang"};
  const filtered=events.filter(e=>{
    if(mode==="today")return e.tanggal===todayStr();if(mode==="tomorrow")return e.tanggal===tomorrowStr();
    if(mode==="week")return e.tanggal>=weekStart()&&e.tanggal<=weekEnd();if(mode==="month")return e.tanggal>=monthStart()&&e.tanggal<=monthEnd();
    if(mode==="range")return e.tanggal>=from&&e.tanggal<=to;return true;
  }).filter(e=>e.alur==="disetujui").sort((a,b)=>urutAcara(a,b));
  const rangeLabel=()=>{if(mode==="today")return fmt(todayStr());if(mode==="tomorrow")return fmt(tomorrowStr());if(mode==="week")return fmt(weekStart())+" s.d. "+fmt(weekEnd());if(mode==="month"){const d=new Date();return d.toLocaleDateString("id-ID",{month:"long",year:"numeric"});}if(mode==="range"&&from&&to)return fmt(from)+" s.d. "+fmt(to);return "-";};
  const printPDF=()=>{
    const w=window.open("","_blank");
    const _now=new Date();
    const printDate=_now.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
    const printTime=_now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
    // Group by tanggal — no rowspan, each row shows its own date (same as F4)
    const byTgl={};
    filtered.forEach(ev=>{if(!byTgl[ev.tanggal])byTgl[ev.tanggal]=[];byTgl[ev.tanggal].push(ev);});
    let nomor=0;
    const rows=Object.keys(byTgl).sort().flatMap(tgl=>{
      return byTgl[tgl].map((ev,iInGroup)=>{
        nomor++;
        const hadir=hadirOleh(ev,true);
        return (iInGroup===0?"<tr class=\'ds\'>":"<tr>")
          +"<td class=\'c\'>"+nomor+"</td>"
          +"<td class=\'nw\'><b>"+getHari(tgl)+"</b><br><span class=\'sub\'>"+fmtShort(tgl)+"</span></td>"
          +"<td class=\'c\'><b>"+(ev.jam||"")+"</b>"+(jamSelesaiValid(ev)?"<br><span class=\'sub\'>s.d. "+ev.jamSelesai+"</span>":"")+"<br><span class=\'sub\'>"+zonaCetak(ev)+"</span></td>"
          +"<td><b class=\'acara\'>"+ev.namaAcara+"</b><br><span class=\'sub\'>"+(ev.penyelenggara||"")+"</span></td>"
          +"<td class=\'c "+(ev.jenisKegiatan==="Sambutan"?"u":ev.jenisKegiatan==="Pengarahan"?"b":"g")+"\'>"+ev.jenisKegiatan+"</td>"
          +"<td>"+(ev.lokasi||"<em class=\'nil\'>-</em>")+"</td>"
          +"<td class=\'sub\'>"+(ev.kontak||"<em class=\'nil\'>-</em>")+"</td>"
          +"<td class=\'c\'>"+ev.pakaian+"</td>"
          +"<td>"+(hadir||"<em class=\'nil\'>-</em>")+"</td>"
          +"<td class=\'cat\'></td>"
          +"</tr>";
      });
    }).join("");
    w.document.write("<!DOCTYPE html><html><head><meta charset=\'UTF-8\'><title>Rekap Agenda Kegiatan Pimpinan</title><style>@page{size:A4 landscape;margin:1.2cm 1.5cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;font-size:10pt;color:#1a1a1a;margin:0}.kop{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0B2545;padding-bottom:8px;margin-bottom:8px}.kop-logo{width:58px;height:58px;object-fit:contain;flex-shrink:0}.kop-logo-app{width:52px;height:52px;object-fit:contain;flex-shrink:0;border-radius:10px}.kop-teks{flex:1}.kop h1{font-size:12pt;font-weight:900;color:#0B2545;margin:0 0 1px}.kop h2{font-size:9pt;font-weight:700;color:#0B2545;margin:0 0 2px}.kop p{font-size:8pt;color:#475569;margin:0}.jdl{text-align:center;margin:6px 0 8px}.jdl h3{font-size:13pt;font-weight:900;color:#0B2545;margin:0;text-transform:uppercase;letter-spacing:1px}.jdl p{font-size:9pt;color:#475569;margin:3px 0 0}.info{font-size:8pt;color:#64748b;text-align:right;margin-bottom:5px}table{width:100%;border-collapse:collapse}thead th{background:#0B2545;color:#fff;padding:8px 9px;text-align:left;font-size:9.5pt;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}thead th.c{text-align:center}tbody td{padding:8px 9px;border:1px solid #d1d9ef;vertical-align:top;line-height:1.55;font-size:10pt}tbody tr:nth-child(even) td{background:#f3f6fb}.c{text-align:center}.nw{white-space:nowrap}.acara{font-size:11pt}.sub{font-size:8.5pt;color:#4b5563}.nil{color:#cbd5e1}.ds td{border-top:2.5px solid #0B2545!important}.cat{min-width:80px}.u{color:#7c3aed;font-weight:700}.b{color:#2563eb;font-weight:700}.g{color:#065f46;font-weight:700}.ttd{margin-top:20px;display:flex;justify-content:space-between;align-items:flex-end}.ttd-info{font-size:8pt;color:#64748b;line-height:1.9}.ttd-info b{color:#1a1a1a}.ttd-box{text-align:center;min-width:240px}.ttd-box .ld{font-size:8.5pt;color:#334155;margin:0 0 3px}.ttd-box .jab{font-size:9pt;font-weight:700;color:#0B2545;margin:0 0 54px;line-height:1.4}.ttd-box p{margin:0;border:none;padding:0}.ttd-box .nm{font-size:10pt;font-weight:900;color:#0B2545;margin:0 0 2px}.ttd-box .nip{font-size:8pt;color:#64748b}.foot{margin-top:8px;font-size:7.5pt;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:5px}</style></head><body><div class=\'kop\'><img src=\'/logo_tarakan.png\' class=\'kop-logo\' alt=\'Logo Pemkot Tarakan\' onerror=\"this.style.display=\'none\'\" /><div class=\'kop-teks\'><h1>PEMERINTAH KOTA TARAKAN</h1><h2>"+kopBagian()+"</h2><p>Sekretariat Daerah Kota Tarakan</p></div><img src=\'/icon-192x192.png\' class=\'kop-logo-app\' alt=\'Prokopim Hibot\' onerror=\"this.style.display=\'none\'\" /></div><div class=\'jdl\'><h3>REKAP AGENDA KEGIATAN PIMPINAN</h3><p>Periode: "+rangeLabel()+" &bull; Total: <b>"+filtered.length+" kegiatan</b></p></div><div class=\'info\'>Dicetak: "+printDate+" pukul "+printTime+" WITA</div><table><thead><tr><th class=\'c\' style=\'width:26px\'>No</th><th style=\'width:100px\'>Hari/Tanggal</th><th class=\'c\' style=\'width:56px\'>Pukul</th><th>Nama Acara / Penyelenggara</th><th class=\'c\' style=\'width:68px\'>Jenis</th><th style=\'width:130px\'>Tempat/Lokasi</th><th style=\'width:90px\'>Contact Person</th><th class=\'c\' style=\'width:76px\'>Pakaian</th><th style=\'width:105px\'>Dihadiri Oleh</th><th style=\'width:82px\'>Catatan<br>Kepala Daerah</th></tr></thead><tbody>"+rows+"</tbody></table><div class=\'ttd\'><div class=\'ttd-info\'><b>Dicetak oleh:</b> "+cetakOleh+"<br><b>Sistem:</b> "+namaBagian()+" Setda Kota Tarakan</div><div class=\'ttd-box\'><p class=\'ld\'>Tarakan, "+printDate+"</p><p class=\'jab\'>"+jabatanKabag()+"</p><p class=\'nm\'>"+penandatangan().nama+"</p><p class=\'nip\'>NIP. "+penandatangan().nip+"</p></div></div><p class=\'foot\'>Sistem Terpadu Jadwal dan Agenda Kegiatan Pimpinan &bull; "+namaBagian()+" Setda Kota Tarakan &bull; #TarakanHibot</p></body></html>");
    w.document.close();w.focus();setTimeout(()=>w.print(),500);
  };
const printF4L=()=>{
    const _now=new Date();
    const printDate=_now.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
    const printTime=_now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
    const printDateTime=printDate+" pukul "+printTime+" "+zonaPerangkat();
    const byTgl={};
    filtered.forEach((ev,i)=>{if(!byTgl[ev.tanggal])byTgl[ev.tanggal]=[];byTgl[ev.tanggal].push({...ev,_idx:i});});
    let nomor=0;
    const rows=Object.keys(byTgl).sort().flatMap(tgl=>{
      return byTgl[tgl].map((ev,iG)=>{
        nomor++;
        const hadir=hadirOleh(ev,true);
        const pkn=ev.pakaian==="Lainnya"?(ev.pakaianLainnya||"Lainnya"):ev.pakaian||"-";
        return (iG===0?"<tr class='ds'>":"<tr>")
          +"<td class='c'>"+nomor+"</td>"
          +"<td class='nw'><b>"+getHari(tgl)+"</b><br><span class='sub'>"+fmtShort(tgl)+"</span></td>"
          +"<td class='c'><b>"+(ev.jam||"")+"</b>"+(jamSelesaiValid(ev)?"<br><span class='sub'>s.d. "+ev.jamSelesai+"</span>":"")+"<br><span class='sub'>"+zonaCetak(ev)+"</span></td>"
          +"<td><b class='acara'>"+ev.namaAcara+"</b><br><span class='sub'>"+(ev.penyelenggara||"")+"</span></td>"
          +"<td class='c "+(ev.jenisKegiatan==="Sambutan"?"u":ev.jenisKegiatan==="Pengarahan"?"b":"g")+"'>"+ev.jenisKegiatan+"</td>"
          +"<td>"+(ev.lokasi||"<em class='nil'>-</em>")+"</td>"
          +"<td class='sub'>"+(ev.kontak||"<em class='nil'>-</em>")+"</td>"
          +"<td class='c'>"+pkn+"</td>"
          +"<td>"+(hadir||"<em class='nil'>-</em>")+"</td>"
          +"<td class='cat'></td>"
          +"</tr>";
      });
    }).join("");
    const w=window.open("","_blank");
    w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Rekap Agenda F4</title>
<style>
@page{size:330mm 210mm landscape;margin:1.2cm 1.8cm}
*{box-sizing:border-box}
body{font-family:Arial,sans-serif;font-size:8.5pt;color:#1a1a1a;margin:0}
.kop{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0B2545;padding-bottom:10px;margin-bottom:8px}
.kop-logo{width:58px;height:58px;object-fit:contain;flex-shrink:0}.kop-logo-app{width:52px;height:52px;object-fit:contain;flex-shrink:0;border-radius:10px}.kop-teks{flex:1}
.kop h1{font-size:12pt;font-weight:900;color:#0B2545;margin:0 0 1px}
.kop h2{font-size:9pt;font-weight:700;color:#0B2545;margin:0 0 2px}
.kop p{font-size:7.5pt;color:#475569;margin:0}
.jdl{text-align:center;margin:8px 0}
.jdl h3{font-size:12pt;font-weight:900;color:#0B2545;margin:0;text-transform:uppercase;letter-spacing:1px}
.jdl p{font-size:8.5pt;color:#475569;margin:3px 0 0}
table{width:100%;border-collapse:collapse;font-size:8pt}
thead th{background:#0B2545;color:#FFFFFF;padding:6px 5px;text-align:left;font-size:7.5pt;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
thead th.c{text-align:center}
tbody td{padding:5px;border:1px solid #dde4ef;vertical-align:top;line-height:1.4}
tbody tr:nth-child(even) td:not(.nw){background:#f8fafc}
.c{text-align:center}.nw{white-space:nowrap}.acara{font-size:9pt}.sub{font-size:7.5pt;color:#4b5563}.nil{color:#cbd5e1}.ds td{border-top:2.5px solid #0B2545!important}.cat{min-width:80px}.u{color:#7c3aed;font-weight:700}.b{color:#2563eb;font-weight:700}.g{color:#065f46;font-weight:700}
.ttd{margin-top:20px;display:flex;justify-content:space-between;align-items:flex-end}
.ttd-info{font-size:7.5pt;color:#64748b;line-height:1.8}
.ttd-info b{color:#1a1a1a;font-size:8pt}
.ttd-box{text-align:center;min-width:200px}
.ttd-box .loc-date{font-size:8pt;color:#334155;margin:0 0 4px}
.ttd-box .jab{font-size:8pt;font-weight:700;color:#0B2545;margin:0 0 54px;line-height:1.4}
.ttd-box p{margin:0;border:none;padding:0}
.ttd-box .nm{font-size:9pt;font-weight:900;color:#0B2545;margin:0 0 2px}
.ttd-box .nip{font-size:7.5pt;color:#64748b}
.foot{margin-top:8px;font-size:7pt;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:5px}
</style></head><body>
<div class="kop">
  <img src="/logo_tarakan.png" class="kop-logo" alt="Logo Pemkot Tarakan" onerror="this.style.display='none'"/>
  <div class="kop-teks">
    <h1>PEMERINTAH KOTA TARAKAN</h1>
    <h2>${kopBagian()}</h2>
    <p>Sekretariat Daerah Kota Tarakan</p>
  </div>
  <img src="/icon-192x192.png" class="kop-logo-app" alt="Prokopim Hibot" onerror="this.style.display='none'"/>
</div>
<div class="jdl">
  <h3>Rekap Agenda Kegiatan Pimpinan</h3>
  <p>Periode: ${rangeLabel()} &bull; Dicetak: ${printDateTime} &bull; Total: <strong>${filtered.length} kegiatan</strong></p>
</div>
<table>
  <thead><tr>
    <th class="c" style="width:20px">No</th>
    <th style="width:80px">Hari/Tanggal</th>
    <th class="c" style="width:44px">Pukul</th>
    <th>Nama Acara / Penyelenggara</th>
    <th class="c" style="width:62px">Jenis</th>
    <th style="width:110px">Tempat/Lokasi</th>
    <th style="width:80px">Contact Person</th>
    <th class="c" style="width:65px">Pakaian</th>
    <th style="width:90px">Dihadiri Oleh</th>
    <th style="width:72px">Catatan<br>Kepala Daerah</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<div class="ttd">
  <div class="ttd-info"><b>Dicetak oleh:</b> ${cetakOleh}<br><b>Sistem:</b> ${namaBagian()} Setda Kota Tarakan</div>
  <div class="ttd-box">
    <p class="loc-date">Tarakan, ${printDate}</p>
    <p class="jab">${jabatanKabag()}</p>
    <p class="nm">${penandatangan().nama}</p>
    <p class="nip">NIP. ${penandatangan().nip}</p>
  </div>
</div>
<p class="foot">Sistem Terpadu Jadwal dan Agenda Kegiatan Pimpinan #TarakanHibot</p>
</body></html>`);
    w.document.close();w.print();
  };

  return <div style={{position:"fixed",inset:0,zIndex:8100,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:500,maxHeight:"88vh",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 20px 12px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10}}>
        <div style={{flex:1}}><div style={{fontSize:16,fontWeight:700,color:NAVY}}>Rekap Kegiatan</div><div style={{fontSize:12,color:"#64748b"}}>Cetak PDF A4 Landscape + TTD Kabag</div></div>
        <button onClick={onClose} style={{background:"#f1f5f9",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13,fontWeight:700,color:"#64748b"}}>Tutup</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"14px 20px 20px"}}>
        <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:14}}>
          {["today","tomorrow","week","month","range"].map(m=><button key={m} onClick={()=>setMode(m)} style={{padding:"6px 14px",borderRadius:20,border:"1.5px solid "+(mode===m?NAVY:"#e2e8f0"),background:mode===m?NAVY:"white",color:mode===m?"white":"#475569",cursor:"pointer",fontSize:12,fontWeight:700}}>{modeLabel[m]}</button>)}
        </div>
        {mode==="range"&&<div style={{display:"flex",gap:8,marginBottom:14,alignItems:"center"}}>
          <div style={{flex:1}}><label style={{fontSize:13,color:"#64748b",fontWeight:600,display:"block",marginBottom:2}}>Dari</label><input type="date" value={from} onChange={e=>setFrom(e.target.value)} style={{width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:14}}/></div>
          <span style={{color:"#94a3b8",marginTop:14}}>s.d.</span>
          <div style={{flex:1}}><label style={{fontSize:13,color:"#64748b",fontWeight:600,display:"block",marginBottom:2}}>Sampai</label><input type="date" value={to} onChange={e=>setTo(e.target.value)} style={{width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:14}}/></div>
        </div>}
        <div style={{background:"#f8fafc",borderRadius:10,padding:"10px 14px",marginBottom:12,border:"1.5px solid #e2e8f0"}}>
          <div style={{fontSize:13,fontWeight:700,color:NAVY}}>{filtered.length} kegiatan tayang</div>
          <div style={{fontSize:13,color:"#64748b",marginTop:2}}>Periode: {rangeLabel()}</div>
        </div>
        <div style={{background:"#EBF0FA",borderRadius:10,padding:"10px 14px",marginBottom:16,border:"1.5px solid "+NAVY,fontSize:12,color:NAVY,lineHeight:1.8}}>
          Isi PDF: kop surat &bull; lokasi acara &bull; kolom catatan kepala daerah &bull; TTD {kabagSingkat()}
        </div>
        <div style={{display:"flex",gap:4,marginBottom:12,background:"#f1f5f9",borderRadius:10,padding:4}}>
          {[{k:"a4",l:"A4 Landscape (297×210mm)"},{k:"f4",l:"F4 Landscape (330×210mm)"}].map(o=>
            <button key={o.k} onClick={()=>setPrintMode(o.k)} style={{flex:1,padding:"8px",borderRadius:8,border:"none",cursor:"pointer",fontWeight:700,fontSize:12,
              background:printMode===o.k?NAVY:"transparent",color:printMode===o.k?"white":"#64748b",transition:"all 0.15s"}}>{o.l}</button>
          )}
        </div>
        <button onClick={printMode==="a4"?printPDF:printF4L} disabled={filtered.length===0} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:filtered.length?NAVY:"#e2e8f0",color:filtered.length?"white":"#94a3b8",cursor:filtered.length?"pointer":"default",fontSize:14,fontWeight:700}}>🖨️ Cetak {printMode==="a4"?"A4":"F4"} Landscape</button>
      </div>
    </div>
  </div>;
}

// ==================== LAPORAN MINGGUAN/BULANAN ====================
function LaporanModal({events,onClose,kabagNama,cetakOleh}){
  useTombolKembali(onClose);
  const[mode,setMode]=useState("week");const[selYear,setSelYear]=useState(new Date().getFullYear());const[selMonth,setSelMonth]=useState(new Date().getMonth());const[printModeL,setPrintModeL]=useState("a4");const[selWeek,setSelWeek]=useState(weekStart());
  const years=Array.from({length:3},(_,i)=>new Date().getFullYear()-1+i);
  const months=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const getRange=()=>{
    if(mode==="week"){const ws=selWeek;const we=new Date(ws);we.setDate(we.getDate()+6);return{from:ws,to:localDateStr(we),label:"Minggu "+fmt(ws)+" s.d. "+fmt(localDateStr(we))};}
    const ym=selYear+"-"+String(selMonth+1).padStart(2,"0");const ms=ym+"-01";const me=localDateStr(new Date(selYear,selMonth+1,0));return{from:ms,to:me,label:"Bulan "+months[selMonth]+" "+selYear};
  };
  const range=getRange();
  const filtered=events.filter(e=>e.alur==="disetujui"&&e.tanggal>=range.from&&e.tanggal<=range.to).sort((a,b)=>urutAcara(a,b));
  const byDay=filtered.reduce((acc,ev)=>{(acc[ev.tanggal]=acc[ev.tanggal]||[]).push(ev);return acc;},{});
  const stats={total:filtered.length,wk:filtered.filter(e=>e.untukPimpinan.includes("walikota")).length,wwk:filtered.filter(e=>e.untukPimpinan.includes("wakilwalikota")||e.delegasiKeWWK).length,sambutan:filtered.filter(e=>e.jenisKegiatan==="Sambutan").length,pengarahan:filtered.filter(e=>e.jenisKegiatan==="Pengarahan").length,menghadiri:filtered.filter(e=>e.jenisKegiatan==="Menghadiri").length};
  const printPDF=()=>{
    const w=window.open("","_blank");
    const _now=new Date();
    const printDate=_now.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
    const printTime=_now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
    const printDateTime=printDate+" pukul "+printTime+" "+zonaPerangkat();
    const kabag=kabagNama||jabatanKabag();
    const rows=Object.keys(byDay).sort().flatMap(tgl=>byDay[tgl].map((ev,i)=>(i===0?"<tr class='ds'>":"<tr>")+(i===0?"<td class='c' rowspan='"+byDay[tgl].length+"' style='background:#EBF0FA;font-weight:700;color:#0B2545'>"+getHari(tgl)+"<br><span style='font-size:7pt'>"+fmtShort(tgl)+"</span></td>":"")+"<td class='c'><strong>"+(ev.jam||"")+"</strong>"+(jamSelesaiValid(ev)?"<br><strong>s.d. "+ev.jamSelesai+"</strong>":"")+"<br><span style='font-size:7pt;color:#64748b'>"+zonaCetak(ev)+"</span></td><td><strong>"+ev.namaAcara+"</strong><br><span style='font-size:7.5pt;color:#64748b'>"+ev.penyelenggara+"</span></td><td class='c "+(ev.jenisKegiatan==="Sambutan"?"u":ev.jenisKegiatan==="Pengarahan"?"b":"g")+"'>"+ev.jenisKegiatan+"</td><td>"+(ev.lokasi||"<em style='color:#cbd5e1'>-</em>")+"</td><td class='c' style='font-size:7pt'>"+ev.pakaian+"</td><td class='c'>"+(function(e){var l=[];var wk=(e.untukPimpinan||[]).includes("walikota");var wwk=(e.untukPimpinan||[]).includes("wakilwalikota")||e.delegasiKeWWK;if(wk&&!e.delegasiKeWWK){if(e.statusWK==="hadir")l.push("Wali Kota"+(e.besertaIstriWK?" (beserta Istri)":""));else if(e.statusWK==="diwakilkan"&&e.perwakilanWK)l.push(e.perwakilanWK);else if(e.statusWK==="diwakilkan")l.push("Perwakilan WK");}if(wwk){if(e.statusWWK==="hadir")l.push("Wakil Wali Kota"+(e.besertaIstriWWK?" (beserta Istri)":""));else if(e.statusWWK==="diwakilkan"&&e.perwakilanWWK)l.push(e.perwakilanWWK);else if(e.statusWWK==="diwakilkan")l.push("Perwakilan WWK");}return l.join(", ");})(ev)+"</td></tr>")).join("");
    const statRow="<div style='display:flex;gap:10px;margin:8px 0;flex-wrap:wrap'>"+[["Total",stats.total,"#0B2545"],["Wali Kota",stats.wk,"#1B4080"],["Wakil WK",stats.wwk,"#065f46"],["Sambutan",stats.sambutan,"#7c3aed"],["Pengarahan",stats.pengarahan,"#2563eb"],["Menghadiri",stats.menghadiri,"#16a34a"]].map(([l,v,c])=>"<div style='background:"+c+";color:white;border-radius:8px;padding:6px 12px;font-size:10pt;font-weight:700;text-align:center'><div style='font-size:8pt;font-weight:400;opacity:0.8'>"+l+"</div>"+v+"</div>").join("")+"</div>";
    w.document.write("<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Laporan Kegiatan</title><style>@page{size:A4 landscape;margin:1.5cm 1.8cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;font-size:8.5pt;color:#1a1a1a}.kop{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0B2545;padding-bottom:10px;margin-bottom:8px}.kop-logo{width:58px;height:58px;object-fit:contain;flex-shrink:0}.kop-logo-app{width:52px;height:52px;object-fit:contain;flex-shrink:0;border-radius:10px}.kop-teks{flex:1}.kop h1{font-size:12pt;font-weight:900;color:#0B2545;margin:0 0 1px}.kop h2{font-size:9pt;font-weight:700;color:#0B2545;margin:0 0 2px}.kop p{font-size:7.5pt;color:#475569;margin:0}.jdl{text-align:center;margin:8px 0}.jdl h3{font-size:12pt;font-weight:900;color:#0B2545;margin:0;text-transform:uppercase;letter-spacing:1px}.jdl p{font-size:8.5pt;color:#475569;margin:3px 0 0}table{width:100%;border-collapse:collapse;font-size:8pt}thead th{background:#0B2545;color:#FFFFFF;padding:7px 6px;text-align:left;font-size:7.5pt;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}thead th.c{text-align:center}tbody td{padding:6px;border:1px solid #dde4ef;vertical-align:middle;line-height:1.4}tbody tr:nth-child(even) td:not(.nw){background:#f8fafc}.c{text-align:center}.ds td{border-top:2.5px solid #0B2545!important}.cat{min-width:80px}.u{color:#7c3aed;font-weight:700}.b{color:#2563eb;font-weight:700}.g{color:#065f46;font-weight:700}.ttd{margin-top:22px;display:flex;justify-content:space-between;align-items:flex-end}.ttd-info{font-size:7.5pt;color:#64748b;line-height:1.8}.ttd-info b{color:#1a1a1a;font-size:8pt}.ttd-box{text-align:center;min-width:240px}.ttd-box .loc-date{font-size:8pt;color:#334155;margin:0 0 4px}.ttd-box .jab{font-size:8.5pt;font-weight:700;color:#0B2545;margin:0 0 56px;line-height:1.4}.ttd-box p{margin:0;border:none;padding:0}.ttd-box .nm{font-size:9pt;font-weight:900;color:#0B2545;margin:0 0 2px;letter-spacing:-0.2px;border:none}.ttd-box .nip{font-size:7.5pt;color:#64748b;display:flex;align-items:center;justify-content:center;gap:4px}.ttd-box .nip-line{display:inline-block;border-bottom:1px solid #94a3b8;width:160px;height:12px}.foot{margin-top:8px;font-size:7pt;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:5px}</style></head><body><div class='kop'><img src='/logo_tarakan.png' class='kop-logo' alt='Logo Pemkot Tarakan' onerror=\"this.style.display='none'\"/><div class='kop-teks'><h1>PEMERINTAH KOTA TARAKAN</h1><h2>"+kopBagian()+"</h2><p>Sekretariat Daerah Kota Tarakan</p></div><img src='/icon-192x192.png' class='kop-logo-app' alt='Prokopim Hibot' onerror=\"this.style.display='none'\"/></div><div class='jdl'><h3>LAPORAN KEGIATAN PIMPINAN</h3><p>"+range.label+" &bull; Dicetak: "+printDateTime+"</p></div>"+statRow+"<table><thead><tr><th style='width:80px'>Hari/Tgl</th><th class='c' style='width:52px'>Pukul<br>(WITA)</th><th style='width:200px'>Nama Acara</th><th class='c' style='width:62px'>Jenis</th><th style='width:130px'>Tempat/Lokasi</th><th class='c' style='width:78px'>Pakaian</th><th style='width:110px'>Dihadiri Oleh</th></tr></thead><tbody>"+rows+"</tbody></table><div class='ttd'><div class='ttd-info'><b>Dicetak oleh:</b> "+cetakOleh+"<br><b>Sistem:</b> "+namaBagian()+" Setda Kota Tarakan</div><div class='ttd-box'><p class='loc-date'>Tarakan, "+printDate+"</p><p class='jab'>"+jabatanKabag()+"</p><p class='nm'>"+penandatangan().nama+"</p><p class='nip'>NIP. "+penandatangan().nip+"</p></div></div><p class='foot'>Sistem Terpadu Jadwal dan Agenda Kegiatan Pimpinan #TarakanHibot</p></body></html>");
    w.document.close();w.focus();setTimeout(()=>w.print(),500);
  }
const printF4L_lap=()=>{
    const w=window.open("","_blank");
    const _now=new Date();
    const printDate=_now.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
    const printTime=_now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
    const printDateTime=printDate+" pukul "+printTime+" "+zonaPerangkat();
    const kabag=kabagNama||jabatanKabag();
    const rows=Object.keys(byDay).sort().flatMap(tgl=>byDay[tgl].map((ev,i)=>(i===0?"<tr class='ds'>":"<tr>")+(i===0?"<td class='c' rowspan='"+byDay[tgl].length+"' style='background:#EBF0FA;font-weight:700;color:#0B2545'>"+getHari(tgl)+"<br><span style='font-size:7pt'>"+fmtShort(tgl)+"</span></td>":"")+"<td class='c'><strong>"+(ev.jam||"")+"</strong>"+(jamSelesaiValid(ev)?"<br><strong>s.d. "+ev.jamSelesai+"</strong>":"")+"<br><span style='font-size:7pt;color:#64748b'>"+zonaCetak(ev)+"</span></td><td><strong>"+ev.namaAcara+"</strong><br><span style='font-size:7.5pt;color:#64748b'>"+ev.penyelenggara+"</span></td><td class='c "+(ev.jenisKegiatan==="Sambutan"?"u":ev.jenisKegiatan==="Pengarahan"?"b":"g")+"'>"+ev.jenisKegiatan+"</td><td>"+(ev.lokasi||"<em style='color:#cbd5e1'>-</em>")+"</td><td class='c' style='font-size:7pt'>"+ev.pakaian+"</td><td class='c'>"+(function(e){var l=[];var wk=(e.untukPimpinan||[]).includes("walikota");var wwk=(e.untukPimpinan||[]).includes("wakilwalikota")||e.delegasiKeWWK;if(wk&&!e.delegasiKeWWK){if(e.statusWK==="hadir")l.push("Wali Kota"+(e.besertaIstriWK?" (beserta Istri)":""));else if(e.statusWK==="diwakilkan"&&e.perwakilanWK)l.push(e.perwakilanWK);}if(wwk){if(e.statusWWK==="hadir")l.push("Wakil Wali Kota"+(e.besertaIstriWWK?" (beserta Istri)":""));else if(e.statusWWK==="diwakilkan"&&e.perwakilanWWK)l.push(e.perwakilanWWK);}return l.join(", ");})(ev)+"</td><td class='cat'></td></tr>")).join("");
    const statRow="<div style='display:flex;gap:10px;margin:8px 0;flex-wrap:wrap'>"+[["Total",stats.total,"#0B2545"],["Wali Kota",stats.wk,"#1B4080"],["Wakil WK",stats.wwk,"#065f46"],["Sambutan",stats.sambutan,"#7c3aed"],["Pengarahan",stats.pengarahan,"#2563eb"],["Menghadiri",stats.menghadiri,"#16a34a"]].map(([l,v,c])=>"<div style='background:"+c+";color:white;border-radius:8px;padding:6px 12px;font-size:10pt;font-weight:700;text-align:center'><div style='font-size:8pt;font-weight:400;opacity:0.8'>"+l+"</div>"+v+"</div>").join("")+"</div>";
    w.document.write("<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Laporan Kegiatan</title><style>@page{size:330mm 210mm;margin:1.5cm 1.8cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;font-size:8.5pt;color:#1a1a1a}.kop{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0B2545;padding-bottom:10px;margin-bottom:8px}.kop-logo{width:58px;height:58px;object-fit:contain;flex-shrink:0}.kop-logo-app{width:52px;height:52px;object-fit:contain;flex-shrink:0;border-radius:10px}.kop-teks{flex:1}.kop h1{font-size:12pt;font-weight:900;color:#0B2545;margin:0 0 1px}.kop h2{font-size:9pt;font-weight:700;color:#0B2545;margin:0 0 2px}.kop p{font-size:7.5pt;color:#475569;margin:0}.jdl{text-align:center;margin:8px 0}.jdl h3{font-size:12pt;font-weight:900;color:#0B2545;margin:0;text-transform:uppercase;letter-spacing:1px}.jdl p{font-size:8.5pt;color:#475569;margin:3px 0 0}table{width:100%;border-collapse:collapse;font-size:8pt}thead th{background:#0B2545;color:#FFFFFF;padding:7px 6px;text-align:left;font-size:7.5pt;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}thead th.c{text-align:center}tbody td{padding:6px;border:1px solid #dde4ef;vertical-align:middle;line-height:1.4}tbody tr:nth-child(even) td:not(.nw){background:#f8fafc}.c{text-align:center}.ds td{border-top:2.5px solid #0B2545!important}.cat{min-width:80px}.u{color:#7c3aed;font-weight:700}.b{color:#2563eb;font-weight:700}.g{color:#065f46;font-weight:700}.ttd{margin-top:22px;display:flex;justify-content:space-between;align-items:flex-end}.ttd-info{font-size:7.5pt;color:#64748b;line-height:1.8}.ttd-info b{color:#1a1a1a;font-size:8pt}.ttd-box{text-align:center;min-width:240px}.ttd-box .loc-date{font-size:8pt;color:#334155;margin:0 0 4px}.ttd-box .jab{font-size:8.5pt;font-weight:700;color:#0B2545;margin:0 0 56px;line-height:1.4}.ttd-box p{margin:0;border:none;padding:0}.ttd-box .nm{font-size:9pt;font-weight:900;color:#0B2545;margin:0 0 2px;letter-spacing:-0.2px;border:none}.ttd-box .nip{font-size:7.5pt;color:#64748b;display:flex;align-items:center;justify-content:center;gap:4px}.ttd-box .nip-line{display:inline-block;border-bottom:1px solid #94a3b8;width:160px;height:12px}.foot{margin-top:8px;font-size:7pt;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:5px}</style></head><body><div class='kop'><img src='/logo_tarakan.png' class='kop-logo' alt='Logo Pemkot Tarakan' onerror=\"this.style.display='none'\"/><div class='kop-teks'><h1>PEMERINTAH KOTA TARAKAN</h1><h2>"+kopBagian()+"</h2><p>Sekretariat Daerah Kota Tarakan</p></div><img src='/icon-192x192.png' class='kop-logo-app' alt='Prokopim Hibot' onerror=\"this.style.display='none'\"/></div><div class='jdl'><h3>LAPORAN KEGIATAN PIMPINAN</h3><p>"+range.label+" &bull; Dicetak: "+printDateTime+"</p></div>"+statRow+"<table><thead><tr><th style='width:80px'>Hari/Tgl</th><th class='c' style='width:52px'>Pukul<br>(WITA)</th><th style='width:200px'>Nama Acara</th><th class='c' style='width:62px'>Jenis</th><th style='width:130px'>Tempat/Lokasi</th><th class='c' style='width:78px'>Pakaian</th><th style='width:110px'>Dihadiri Oleh</th><th style='width:80px'>Catatan<br>Kepala Daerah</th></tr></thead><tbody>"+rows+"</tbody></table><div class='ttd'><div class='ttd-info'><b>Dicetak oleh:</b> "+cetakOleh+"<br><b>Sistem:</b> "+namaBagian()+" Setda Kota Tarakan</div><div class='ttd-box'><p class='loc-date'>Tarakan, "+printDate+"</p><p class='jab'>"+jabatanKabag()+"</p><p class='nm'>"+penandatangan().nama+"</p><p class='nip'>NIP. "+penandatangan().nip+"</p></div></div><p class='foot'>Sistem Terpadu Jadwal dan Agenda Kegiatan Pimpinan #TarakanHibot</p></body></html>");
    w.document.close();w.focus();setTimeout(()=>w.print(),500);
  }
;
  const inp={borderRadius:8,border:"1.5px solid #e2e8f0",padding:"8px 10px",fontSize:13};
  return <div style={{position:"fixed",inset:0,zIndex:8100,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:520,maxHeight:"90vh",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 20px 12px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10}}>
        <div style={{flex:1}}><div style={{fontSize:16,fontWeight:700,color:NAVY}}>Laporan Mingguan / Bulanan</div><div style={{fontSize:12,color:"#64748b"}}>Rekap agenda kegiatan pimpinan</div></div>
        <button onClick={onClose} style={{background:"#f1f5f9",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13,fontWeight:700,color:"#64748b"}}>Tutup</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"14px 20px 20px"}}>
        <div style={{display:"flex",gap:0,marginBottom:16,borderRadius:10,overflow:"hidden",border:"1.5px solid #e2e8f0"}}>
          {["week","month"].map(m=><button key={m} onClick={()=>setMode(m)} style={{flex:1,padding:"11px",border:"none",background:mode===m?NAVY:"white",color:mode===m?"white":"#475569",cursor:"pointer",fontSize:13,fontWeight:700}}>{m==="week"?"Mingguan":"Bulanan"}</button>)}
        </div>
        {mode==="week"&&<div style={{marginBottom:14}}>
          <label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Pilih Minggu (isi tanggal hari Senin)</label>
          <input type="date" value={selWeek} onChange={e=>setSelWeek(e.target.value)} style={{...inp,width:"100%"}}/>
          <div style={{fontSize:13,color:"#64748b",marginTop:4}}>{range.label}</div>
        </div>}
        {mode==="month"&&<div style={{display:"flex",gap:8,marginBottom:14}}>
          <div style={{flex:2}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Bulan</label><select value={selMonth} onChange={e=>setSelMonth(parseInt(e.target.value))} style={{...inp,width:"100%"}}>{months.map((m,i)=><option key={i} value={i}>{m}</option>)}</select></div>
          <div style={{flex:1}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Tahun</label><select value={selYear} onChange={e=>setSelYear(parseInt(e.target.value))} style={{...inp,width:"100%"}}>{years.map(y=><option key={y}>{y}</option>)}</select></div>
        </div>}
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:14}}>
          {[["Total",stats.total,NAVY],["Wali Kota",stats.wk,"#1B4080"],["Wakil WK",stats.wwk,GREEN],["Sambutan",stats.sambutan,"#7c3aed"],["Pengarahan",stats.pengarahan,"#2563eb"],["Menghadiri",stats.menghadiri,"#16a34a"]].map(([l,v,c])=><div key={l} style={{background:c,borderRadius:10,padding:"10px 12px",textAlign:"center"}}><div style={{color:"rgba(255,255,255,0.7)",fontSize:12,marginBottom:2}}>{l}</div><div style={{color:"white",fontSize:20,fontWeight:900}}>{v}</div></div>)}
        </div>
        <div style={{background:"#f8fafc",borderRadius:10,padding:"10px 14px",marginBottom:16,border:"1px solid #e2e8f0",maxHeight:200,overflowY:"auto"}}>
          {filtered.length===0?<div style={{textAlign:"center",color:"#94a3b8",fontSize:13,padding:"16px"}}>Tidak ada kegiatan pada periode ini</div>:
          filtered.map((ev,i)=><div key={ev.id} style={{display:"flex",gap:10,padding:"7px 0",borderBottom:i<filtered.length-1?"1px solid #f1f5f9":"none"}}>
            <div style={{width:44,flexShrink:0,textAlign:"center"}}><div style={{fontSize:12,fontWeight:700,color:NAVY}}>{getHari(ev.tanggal).slice(0,3)}</div><div style={{fontSize:12,fontWeight:800,color:"#334155"}}>{ev.tanggal.slice(8)}</div><div style={{fontSize:12,color:"#94a3b8"}}><JamRingkas ev={ev}/></div></div>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:700,color:"#1e293b",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div><div style={{fontSize:13,color:"#64748b"}}>{ev.penyelenggara}</div></div>
          </div>)}
        </div>
        <div style={{display:"flex",gap:4,marginBottom:12,background:"#f1f5f9",borderRadius:10,padding:4}}>
          {[{k:"a4",l:"A4 Landscape"},{k:"f4",l:"F4 Landscape"}].map(o=>
            <button key={o.k} onClick={()=>setPrintModeL(o.k)} style={{flex:1,padding:"8px",borderRadius:8,border:"none",cursor:"pointer",fontWeight:700,fontSize:12,background:printModeL===o.k?NAVY:"transparent",color:printModeL===o.k?"white":"#64748b"}}>📄 {o.l}</button>
          )}
        </div>
        <button onClick={printModeL==="a4"?printPDF:printF4L_lap} disabled={filtered.length===0} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:filtered.length?NAVY:"#e2e8f0",color:filtered.length?"white":"#94a3b8",cursor:filtered.length?"pointer":"default",fontSize:14,fontWeight:700}}>🖨️ Cetak {printModeL==="a4"?"A4":"F4"} Landscape</button>
        
      </div>
    </div>
  </div>;
}

// ==================== NOTIF TAB ====================
// Tab pengaturan provider AI (untuk OCR undangan & AI Newsroom).
// Pilihan disimpan di localStorage agar bisa di-switch kapan saja
// tanpa redeploy. Otomatis dipakai oleh semua pemanggilan /api/ai
// dan /api/ai-newsroom (via getAIProvider()).
function AIProviderTab({ showT }) {
  const NAVY = "#0A1628";
  const [val, setVal] = React.useState(() => {
    try { return localStorage.getItem("ai_provider") || "gemini"; } catch { return "gemini"; }
  });
  const save = (p) => {
    setVal(p);
    try { localStorage.setItem("ai_provider", p); } catch {}
    showT("Provider AI: " + (p === "groq" ? "Groq" : "Gemini"));
  };
  const Card = ({ k, title, desc, kuota }) => (
    <div onClick={() => save(k)} style={{
      border: "2px solid " + (val === k ? NAVY : "#E2E8F0"),
      background: val === k ? "#EFF6FF" : "white",
      borderRadius: 12, padding: "14px 16px", cursor: "pointer",
      marginBottom: 10, transition: "all 0.15s",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: NAVY }}>{title}</div>
        {val === k && <span style={{ background: NAVY, color: "white", borderRadius: 12, padding: "2px 9px", fontSize: 10, fontWeight: 700 }}>AKTIF</span>}
      </div>
      <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.5 }}>{desc}</div>
      <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>{kuota}</div>
    </div>
  );
  return (
    <div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 12, lineHeight: 1.6 }}>
        Pilih layanan AI yang dipakai untuk <b>memindai undangan dari foto/PDF</b> dan <b>generator berita di AI Newsroom</b>. Pengaturan ini disimpan di perangkat Anda dan langsung berlaku — tidak perlu logout.
      </div>
      <Card
        k="gemini"
        title="🟢 Google Gemini (default)"
        desc="Kualitas tinggi untuk OCR dan penulisan formal. Bahasa Indonesia sangat baik."
        kuota="Gratis ~15 permintaan/menit · 1.500/hari dari Google AI Studio."
      />
      <Card
        k="groq"
        title="⚡ Groq (cadangan, cepat)"
        desc="Sangat cepat. Cocok bila kuota Gemini habis. Hanya gambar — PDF otomatis dialihkan ke Gemini."
        kuota="Gratis dengan limit harian dari Groq."
      />
      <Card
        k="openrouter"
        title="🌐 OpenRouter (kuota terpisah, dukung PDF)"
        desc="Routing ke model Gemini Flash via OpenRouter — kuota terhitung terpisah dari key Gemini Anda. Mendukung gambar & PDF."
        kuota="Gratis dengan limit harian dari OpenRouter."
      />
      <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 10, padding: "10px 12px", background: "#F1F5F9", borderRadius: 8 }}>
        💡 Server perlu ENV: <code>GEMINI_API_KEY</code> (Gemini), <code>GROQ_API_KEY</code> (Groq), <code>OPENROUTER_API_KEY</code> (OpenRouter). Model dapat diganti via ENV <code>GROQ_VISION_MODEL</code> / <code>GROQ_TEXT_MODEL</code> / <code>OPENROUTER_MODEL</code>.
      </div>
    </div>
  );
}

function NotifTab({user,showT}){
  const NAVY="#0A1628";
  const[isNativeApp,setIsNativeApp]=useState(false);
  const[fcmToken,setFcmToken]=useState(()=>{try{return localStorage.getItem('fcm_token')||"";}catch{return"";}});
  const[status,setStatus]=useState(()=>{if(!("Notification" in window))return "unsupported";return Notification.permission;});
  const[subbed,setSubbed]=useState(false);
  const[loading,setLoading]=useState(false);
  const[msg,setMsg]=useState("");
  const[pushReady,setPushReady]=useState(null); // iOS fix: async PushManager check

  // Deteksi native vs browser
  useEffect(()=>{
    (async()=>{
      try{
        const{isNative}=await import('./lib/capacitor-native');
        const native=isNative();
        setIsNativeApp(native);
        if(native){
          // Di APK: cek token FCM yang sudah tersimpan
          const token=localStorage.getItem('fcm_token')||"";
          setFcmToken(token);
        }
      }catch{}
    })();
  },[]);

  // Status langganan Web Push: dibaca langsung dari perangkat, TIDAK bergantung
  // pada impor modul lain (dulu bila impor itu gagal, status tak pernah terbaca
  // dan tombol tampak "belum diklik"), dan dibaca ulang tiap aplikasi kembali
  // ke layar.
  useEffect(()=>{
    let batal=false;
    const cek=()=>adaLangganan().then(v=>{if(!batal)setSubbed(v);});
    cek();
    const saatTampil=()=>{if(document.visibilityState==="visible")cek();};
    document.addEventListener("visibilitychange",saatTampil);
    return()=>{batal=true;document.removeEventListener("visibilitychange",saatTampil);};
  },[]);

  // iOS Push Support check (async) — PushManager tidak ada di window di iOS
  useEffect(()=>{
    if(!("serviceWorker" in navigator)||!("Notification" in window)){setPushReady(false);return;}
    navigator.serviceWorker.ready
      .then(reg=>setPushReady(!!reg.pushManager))
      .catch(()=>setPushReady(false));
  },[]);

  // Aktifkan FCM native
  const activateNative=async()=>{
    setLoading(true);setMsg("");
    try{
      const{initNativePush}=await import('./lib/capacitor-native');
      await initNativePush((token)=>{
        try{localStorage.setItem('fcm_token',token);}catch{}
        setFcmToken(token);
        showT("Notifikasi FCM berhasil diaktifkan ✓");
      });
    }catch(e){setMsg("Gagal mengaktifkan: "+e.message);}
    setLoading(false);
  };

  // Aktifkan Web Push (browser/PWA)
  const activateWeb=async()=>{
    setLoading(true);setMsg("");
    try{
      const _swReg=await navigator.serviceWorker.ready.catch(()=>null);
      if(!_swReg||!_swReg.pushManager){
        setMsg("Browser ini tidak mendukung push notification.");setLoading(false);return;
      }
      const perm=await Notification.requestPermission();
      setStatus(perm);
      if(perm!=="granted"){setMsg("Izin ditolak.");setLoading(false);return;}
      // Izin sudah diminta di atas (harus dari ketukan ini); di sini tinggal mendaftar.
      const h=await registerPush(user.username,user.role,{bolehMinta:false});
      const nyata=await adaLangganan();
      setSubbed(nyata);
      if(!h.ok||!nyata){setMsg("Belum berhasil: "+(h.alasan||"perangkat belum terdaftar. Tutup lalu buka lagi aplikasi, kemudian coba kembali."));setLoading(false);return;}
      showT("Notifikasi berhasil diaktifkan ✓");
    }catch(e){setMsg("Gagal: "+e.message);}
    setLoading(false);
  };

  const deactivateWeb=async()=>{
    setLoading(true);
    try{
      const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.getSubscription();
      if(sub){await fetch("/api/webpush",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"unsubscribe",subscription:sub})});await sub.unsubscribe();}
      setSubbed(false);setStatus("default");
      showT("Notifikasi dinonaktifkan","warn");
    }catch(e){setMsg("Gagal: "+e.message);}
    setLoading(false);
  };

  // ── Tampilan untuk APK (Capacitor native) ──
  if(isNativeApp){
    const aktif=!!fcmToken;
    return <div>
      <div style={{borderRadius:12,padding:"14px 16px",marginBottom:16,
        background:aktif?"#f0fdf4":"#f0f9ff",
        border:"1px solid "+(aktif?"#bbf7d0":"#bae6fd")}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <span style={{fontSize:28}}>{aktif?"🔔":"🔔"}</span>
          <div>
            <div style={{fontWeight:700,fontSize:14,color:aktif?"#166534":"#0284c7"}}>
              {aktif?"Notifikasi FCM Aktif":"Notifikasi Belum Diaktifkan"}
            </div>
            <div style={{fontSize:12,color:"#64748b",marginTop:2}}>
              {aktif?"Perangkat ini terdaftar menerima push notification via Firebase.":"Tap tombol di bawah untuk mengaktifkan."}
            </div>
          </div>
        </div>
      </div>
      {aktif
        ?<><div style={{background:"#f0f9ff",borderRadius:10,padding:"10px 13px",marginBottom:12,border:"1px solid #bae6fd",fontSize:13,color:"#0284c7",wordBreak:"break-all"}}>
            <div style={{fontWeight:700,marginBottom:4}}>FCM Token (untuk testing):</div>
            <div style={{fontFamily:"monospace",fontSize:12}}>{fcmToken.slice(0,40)}...</div>
          </div>
          <button onClick={()=>{try{localStorage.removeItem('fcm_token');}catch{}setFcmToken("");showT("Token FCM dihapus","warn");}} style={{width:"100%",padding:"12px",borderRadius:11,border:"1.5px solid #fca5a5",background:"white",color:"#ef4444",cursor:"pointer",fontSize:13,fontWeight:700}}>
            🔕 Nonaktifkan Notifikasi
          </button></>
        :<button onClick={activateNative} disabled={loading} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:loading?"#e2e8f0":"linear-gradient(135deg,#0A1628,#1B4080)",color:loading?"#94a3b8":"white",cursor:loading?"default":"pointer",fontSize:14,fontWeight:700,marginBottom:10}}>
          {loading?"Mengaktifkan...":"🔔 Aktifkan Notifikasi FCM"}
        </button>}
      {msg&&<div style={{marginTop:10,background:"#fee2e2",borderRadius:8,padding:"9px 12px",fontSize:13,color:"#991b1b"}}>{msg}</div>}
      <div style={{marginTop:14,padding:"10px 13px",background:"#f8fafc",borderRadius:9,border:"1px solid #e2e8f0",fontSize:13,color:"#64748b",lineHeight:1.8}}>
        <div style={{fontWeight:700,color:"#475569",marginBottom:4}}>ℹ️ Push Notification di APK</div>
        <div>✅ Menggunakan Firebase Cloud Messaging (FCM)</div>
        <div>✅ Berjalan di background tanpa membuka app</div>
        <div>✅ Notifikasi approval jadwal & penugasan</div>
      </div>
    </div>;
  }

  // ── Tampilan untuk Browser / PWA (Web Push) ──
  const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||
    (/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1); // iPad iOS 13+
  const iosVer=(()=>{const m=navigator.userAgent.match(/OS (\d+)_(\d+)/);return m?parseFloat(m[1]+"."+m[2]):0;})();
  const isStandalone=window.navigator.standalone===true||
    window.matchMedia("(display-mode: standalone)").matches||
    window.matchMedia("(display-mode: fullscreen)").matches;
  const hasSW="serviceWorker" in navigator;
  // ✅ iOS: PushManager tidak ada di window — pakai pushReady (async via serviceWorker.ready)
  // pushReady: null=sedang cek, true=didukung, false=tidak didukung
  const hasPush=pushReady===true||("PushManager" in window); // fallback Android
  const hasNotif="Notification" in window;
  // Selama pushReady masih null (loading), jangan anggap tidak didukung
  const checking=pushReady===null&&hasSW&&hasNotif;
  const supported=hasSW&&hasNotif&&hasPush;

  return <div>
    <div style={{borderRadius:12,padding:"14px 16px",marginBottom:16,
      background:status==="granted"?"#f0fdf4":status==="denied"?"#fef2f2":"#f0f9ff",
      border:"1px solid "+(status==="granted"?"#bbf7d0":status==="denied"?"#fecaca":"#bae6fd")}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <span style={{fontSize:28}}>{status==="denied"?"🔕":"🔔"}</span>
        <div>
          <div style={{fontWeight:700,fontSize:14,color:status==="granted"?"#166534":status==="denied"?"#991b1b":"#0284c7"}}>
            {status==="granted"?"Notifikasi Aktif":status==="denied"?"Notifikasi Diblokir":"Notifikasi Belum Diaktifkan"}
          </div>
          <div style={{fontSize:12,color:"#64748b",marginTop:2}}>
            {status==="granted"&&subbed?"Perangkat terdaftar dan akan menerima notifikasi.":
             status==="granted"&&!subbed?"Izin diberikan tapi belum terdaftar. Klik Aktifkan.":
             status==="denied"?"Izin diblokir. Lihat panduan di bawah.":
             "Tap tombol di bawah untuk mengaktifkan."}
          </div>
        </div>
      </div>
    </div>
    {supported&&status!=="denied"&&!subbed&&
      <button onClick={activateWeb} disabled={loading} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:loading?"#e2e8f0":"linear-gradient(135deg,#0A1628,#1B4080)",color:loading?"#94a3b8":"white",cursor:loading?"default":"pointer",fontSize:14,fontWeight:700,marginBottom:10}}>
        {loading?"Mengaktifkan...":"🔔 Aktifkan Notifikasi"}
      </button>}
    {supported&&status==="granted"&&subbed&&
      <button onClick={deactivateWeb} disabled={loading} style={{width:"100%",padding:"12px",borderRadius:11,border:"1.5px solid #fca5a5",background:"white",color:"#ef4444",cursor:"pointer",fontSize:13,fontWeight:700,marginBottom:10}}>
        {loading?"Memproses...":"🔕 Nonaktifkan Notifikasi"}
      </button>}
    {status==="denied"&&<div style={{background:"#fef9c3",borderRadius:10,padding:"12px 14px",fontSize:12,color:"#92400e",border:"1px solid #fde68a",lineHeight:1.7,marginBottom:10}}>
      <div style={{fontWeight:700,marginBottom:6}}>Cara mengaktifkan kembali:</div>
      <div><strong>iPhone:</strong> Pengaturan (Settings) → Notifikasi (Notifications) → Prokopim → nyalakan Izinkan Notifikasi. Lalu buka lagi aplikasi ini.</div>
      <div style={{marginTop:6}}><strong>Android, aplikasi terpasang:</strong> tekan lama ikon Prokopim → Info aplikasi → Notifikasi → nyalakan.</div>
      <div style={{marginTop:6}}><strong>Android, lewat Chrome:</strong> ketuk ikon di kiri alamat situs → Izin → Notifikasi → Izinkan.</div>
    </div>}
    {checking&&<div style={{background:"#f0f9ff",borderRadius:10,padding:"13px 14px",marginBottom:12,
      border:"1px solid #bae6fd",fontSize:13,color:"#0284c7",display:"flex",alignItems:"center",gap:10}}>
      <div style={{width:18,height:18,border:"3px solid #bae6fd",borderTopColor:"#0284c7",
        borderRadius:"50%",flexShrink:0,animation:"prokopim-spin 0.9s linear infinite"}}/>
      Memeriksa dukungan notifikasi...
    </div>}
    {!supported&&!checking&&<div>
      <div style={{background:"#f8fafc",borderRadius:10,padding:"13px 14px",marginBottom:12,border:"1px solid #e2e8f0",fontSize:12,color:"#475569",lineHeight:2}}>
        <div style={{fontWeight:700,color:"#0A1628",marginBottom:4}}>🔍 Diagnostik Perangkat</div>
        <div>Mode standalone (PWA): <strong style={{color:isStandalone?"#166534":"#991b1b"}}>{isStandalone?"✅ Ya":"❌ Tidak"}</strong></div>
        <div>Platform: <strong>{isIOS?"iOS "+iosVer:"Android/Lainnya"}</strong></div>
        <div>Service Worker: <strong style={{color:hasSW?"#166534":"#991b1b"}}>{hasSW?"✅ Didukung":"❌ Tidak"}</strong></div>
        <div>Push Manager: <strong style={{color:hasPush?"#166534":"#991b1b"}}>{hasPush?"✅ Terdeteksi":(pushReady===null?"⏳ Memeriksa...":"❌ Tidak")}</strong></div>
        <div>Notification API: <strong style={{color:hasNotif?"#166534":"#991b1b"}}>{hasNotif?"✅ Didukung":"❌ Tidak"}</strong></div>
      </div>
      {isIOS&&!isStandalone&&<div style={{background:"#fef3c7",borderRadius:12,padding:"14px",border:"1px solid #fde68a",fontSize:13,color:"#92400e"}}>
        <div style={{fontWeight:800,marginBottom:8}}>📱 Pasang aplikasinya dulu</div>
        <div style={{lineHeight:2}}>
          <div>1. Di Safari, ketuk tombol <strong>Bagikan</strong></div>
          <div>2. Pilih <strong>Tambah ke Layar Utama</strong> (Add to Home Screen)</div>
          <div>3. Buka Prokopim dari ikonnya di layar utama</div>
          <div>4. Masuk lagi, lalu aktifkan notifikasi</div>
        </div>
      </div>}
      {isIOS&&isStandalone&&iosVer>0&&iosVer<16.4&&<div style={{background:"#fee2e2",borderRadius:12,padding:"14px",border:"1px solid #fecaca",fontSize:13,color:"#991b1b"}}>
        <div style={{fontWeight:800,marginBottom:6}}>⚠️ iOS {iosVer} — Perlu Update</div>
        <div>Push notification membutuhkan minimal <strong>iOS 16.4</strong>.</div>
      </div>}
      {isIOS&&isStandalone&&iosVer>=16.4&&<div style={{background:"#fef3c7",borderRadius:12,padding:"14px",border:"1px solid #fde68a",fontSize:13,color:"#92400e"}}>
        <div style={{fontWeight:800,marginBottom:6}}>⚠️ iOS {iosVer} — Coba Langkah Ini</div>
        <div style={{lineHeight:1.8}}>• Pengaturan → Notifikasi → Prokopim → Izinkan Notifikasi<br/>• Mulai ulang iPhone, lalu buka lagi aplikasinya<br/>• Bila belum berhasil, hapus ikon Prokopim lalu pasang ulang</div>
      </div>}
      {!isIOS&&<div style={{background:"#fef3c7",borderRadius:10,padding:"12px 14px",fontSize:13,color:"#92400e",border:"1px solid #fde68a"}}>
        Push notification membutuhkan Android Chrome 90+ atau iOS 16.4+.
      </div>}
    </div>}
    {supported&&status!=="denied"&&!subbed&&checking===false&&
      <div style={{fontSize:12,color:"#64748b",textAlign:"center",marginBottom:8}}>
        {isIOS&&isStandalone?"✅ Perangkat siap. Tap tombol di atas untuk mengaktifkan.":""}
      </div>}
    {msg&&<div style={{marginTop:10,background:"#fee2e2",borderRadius:8,padding:"9px 12px",fontSize:13,color:"#991b1b"}}>{msg}</div>}
    <div style={{marginTop:14,padding:"10px 13px",background:"#f8fafc",borderRadius:9,border:"1px solid #e2e8f0",fontSize:13,color:"#64748b",lineHeight:1.8}}>
      <div style={{fontWeight:700,color:"#475569",marginBottom:4}}>Syarat push notification (PWA):</div>
      <div>✅ App sudah di-install ke Home Screen</div>
      <div>✅ Dibuka dari ikon Home Screen (bukan browser)</div>
      <div>✅ iOS 16.4+ atau Android Chrome 90+</div>
      <div>✅ Koneksi internet aktif saat pertama aktivasi</div>
    </div>
  </div>;
}

// ==================== PROFILE MODAL (ganti username & password) ====================
function ProfileModal({user,onClose,showT,kata,onKataBerubah,putaran,onPutaranBerubah}){
  useTombolKembali(()=>onClose());
  const[tabP,setTabP]=useState("profile");
  // Kata-kata Hari Ini: hanya Kabag (atau PLH Kabag) yang menulis.
  const bolehKata=punyaPeran(user,"kabag");
  const[kataTeks,setKataTeks]=useState(kata?.teks||"");
  const[kataSimpan,setKataSimpan]=useState(false);
  const simpanNuansa=async(isi)=>{
    setErr("");setKataSimpan(true);
    try{
      const r=await sesiFetch("/api/room-booking?op=kata_hari_ini",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(isi)});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(d.error||"Gagal menyimpan");
      return d.nilai||null;
    }catch(e){setErr(e.message);return undefined;}
    finally{setKataSimpan(false);}
  };
  const simpanKata=async(teks)=>{
    const nilai=await simpanNuansa({teks});
    if(nilai===undefined)return;
    onKataBerubah&&onKataBerubah(nilai);
    setKataTeks(nilai?.teks||"");
    showT(nilai?"Kata-kata hari ini tayang untuk tim ✓":"Kata-kata hari ini dihapus","ok");
  };
  // Kalimat putaran harian: daftar milik Kabag, atau bawaan aplikasi bila belum diatur.
  const[putDaftar,setPutDaftar]=useState(()=>[...(putaran?.daftar?.length?putaran.daftar:KUTIPAN)]);
  const simpanPutaran=async(daftar)=>{
    const nilai=await simpanNuansa({putaran:daftar});
    if(nilai===undefined)return;
    onPutaranBerubah&&onPutaranBerubah(nilai);
    setPutDaftar([...(nilai?.daftar?.length?nilai.daftar:KUTIPAN)]);
    showT(nilai?"Kalimat putaran disimpan ✓":"Kalimat putaran kembali ke bawaan","ok");
  };
  const[form,setForm]=useState({nama:user.nama,jabatan:user.jabatan,noWA:user.noWA||"",email:user.email||""});
  const[pw,setPw]=useState({old:"",next:"",confirm:""});
  const[uname,setUname]=useState({newUsername:"",pwConfirm:""});
  const[err,setErr]=useState("");
  const inp={width:"100%",padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",fontSize:14,background:"white",color:"#1e293b"};

  const saveProfile=async()=>{
    setErr("");if(user.role==="superadmin")return setErr(SA_DIKELOLA_KONSOL);if(!form.nama.trim())return setErr("Nama wajib diisi.");
    if(form.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))return setErr("Format email tidak valid.");
    let baru={nama:form.nama,jabatan:form.jabatan,noWA:form.noWA,email:form.email};
    if(SUPA_OK){try{baru=(await mintaPeladen("akun_profil",{metode:"PUT",isi:baru})).pengguna;}catch(e){return setErr(e.message);}}
    saveUsers(loadUsers().map(u=>u.username===user.username?{...u,...baru}:u));
    showT("Profil disimpan ✓");onClose({...user,...baru});
  };
  const changePassword=async()=>{
    setErr("");if(user.role==="superadmin")return setErr(SA_DIKELOLA_KONSOL);
    if(!pw.old||!pw.next||!pw.confirm)return setErr("Semua kolom wajib diisi.");
    if(pw.next.length<6)return setErr("Password minimal 6 karakter.");
    if(pw.next!==pw.confirm)return setErr("Konfirmasi tidak cocok.");
    if(SUPA_OK){
      try{const d=await mintaPeladen("akun_sandi",{metode:"PUT",isi:{lama:pw.old,baru:pw.next}});simpanTokenSesi(user.username,d.token,d.ttl_ms);}
      catch(e){return setErr(e.message);}
    }else{
      const users=loadUsers();const cur=users.find(u=>u.username===user.username);
      if(!cur)return setErr("Akun tidak ditemukan.");
      if(!(await verifyPassword(pw.old,cur.password)))return setErr("Password lama salah.");
      const hashed=await hashPassword(pw.next);
      saveUsers(users.map(u=>u.username===user.username?{...u,password:hashed}:u));
    }
    setPw({old:"",next:"",confirm:""});showT(SUPA_OK?"Password berhasil diubah ✓ Perangkat lain perlu masuk ulang.":"Password berhasil diubah ✓");
  };
  const changeUsername=async()=>{
    setErr("");if(user.role==="superadmin")return setErr(SA_DIKELOLA_KONSOL);
    if(!uname.newUsername.trim())return setErr("Username baru wajib diisi.");
    const un=uname.newUsername.toLowerCase().trim();
    if(SUPA_OK){
      try{await mintaPeladen("akun_username",{metode:"PUT",isi:{username:un,password:uname.pwConfirm}});}
      catch(e){return setErr(e.message);}
      clearAdminToken(user.username);
    }else{
      const users=loadUsers();const cur=users.find(u=>u.username===user.username);
      if(!cur)return setErr("Akun tidak ditemukan.");
      if(!(await verifyPassword(uname.pwConfirm,cur.password)))return setErr("Password tidak cocok.");
      if(users.find(u=>u.username===un&&u.username!==user.username))return setErr("Username sudah dipakai.");
      saveUsers(users.map(u=>u.username===user.username?{...u,username:un}:u));
    }
    localStorage.removeItem(bioKey(user.username));
    showT("Username diubah. Silakan login ulang.","warn");
    setTimeout(()=>{localStorage.removeItem("jp_session");window.location.reload();},1800);
  };
  const tabs=[{k:"profile",l:"Profil"},...(bolehKata?[{k:"kata",l:"💬 Kata Hari Ini"}]:[]),{k:"password",l:"Ganti Password"},{k:"username",l:"Ganti Username"},{k:"biometric",l:"🔐 Cara Masuk"},{k:"notif",l:"🔔 Notifikasi"},{k:"ai",l:"🤖 AI"}];
  return <div style={{position:"fixed",inset:0,zIndex:8200,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:480,maxHeight:"90vh",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 20px 0",borderBottom:"1px solid #f1f5f9",flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
          <div style={{flex:1,fontSize:16,fontWeight:700,color:NAVY}}>Pengaturan Akun</div>
          <button onClick={()=>onClose(null)} style={{background:"#f1f5f9",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13,fontWeight:700,color:"#64748b"}}>Tutup</button>
        </div>
        <div style={{display:"flex",gap:0,overflowX:"auto"}}>
          {tabs.map(t=><button key={t.k} onClick={()=>{setTabP(t.k);setErr("");}} style={{padding:"9px 14px",border:"none",background:"transparent",color:tabP===t.k?NAVY:"#94a3b8",fontWeight:tabP===t.k?700:500,fontSize:12,cursor:"pointer",borderBottom:tabP===t.k?"2.5px solid "+NAVY:"2.5px solid transparent",whiteSpace:"nowrap"}}>{t.l}</button>)}
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 20px"}}>
        {err&&<div style={{background:"#fee2e2",borderRadius:8,padding:"9px 12px",marginBottom:12,fontSize:13,color:"#991b1b"}}>{err}</div>}
        {tabP==="profile"&&<><div style={{marginBottom:12}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Nama Lengkap</label><input value={form.nama} onChange={e=>setForm(p=>({...p,nama:e.target.value}))} style={inp}/></div><div style={{marginBottom:12}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Jabatan</label><input value={form.jabatan} onChange={e=>setForm(p=>({...p,jabatan:e.target.value}))} style={inp}/></div><div style={{marginBottom:12}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>No. WhatsApp</label><input value={form.noWA} onChange={e=>setForm(p=>({...p,noWA:e.target.value}))} placeholder="08123456789" style={inp}/><div style={{fontSize:13,color:"#94a3b8",marginTop:3}}>📱 Saluran utama OTP reset password</div></div><div style={{marginBottom:16}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Email</label><input value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))} placeholder="nama@tarakankota.go.id" type="email" style={inp}/><div style={{fontSize:13,color:"#94a3b8",marginTop:3}}>✉️ Saluran cadangan OTP (dipakai bila WhatsApp tidak tersedia)</div></div><button onClick={saveProfile} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:14,fontWeight:700}}>Simpan Profil</button></>}
        {tabP==="password"&&<><div style={{marginBottom:12}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Password Lama</label><input type="password" value={pw.old} onChange={e=>setPw(p=>({...p,old:e.target.value}))} style={inp}/></div><div style={{marginBottom:12}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Password Baru (min. 6 karakter)</label><input type="password" value={pw.next} onChange={e=>setPw(p=>({...p,next:e.target.value}))} style={inp}/><PasswordStrengthBar password={pw.next}/></div><div style={{marginBottom:16}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Konfirmasi Password Baru</label><input type="password" value={pw.confirm} onChange={e=>setPw(p=>({...p,confirm:e.target.value}))} style={inp}/></div><button onClick={changePassword} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:GREEN,color:"white",cursor:"pointer",fontSize:14,fontWeight:700}}>Ubah Password</button></>}
        {tabP==="username"&&<><div style={{background:"#fef3c7",borderRadius:9,padding:"9px 12px",marginBottom:14,fontSize:13,color:"#92400e",border:"1px solid #fde68a"}}>Setelah ubah username, Anda akan diminta login ulang.</div><div style={{marginBottom:12}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Username Baru</label><input value={uname.newUsername} onChange={e=>setUname(p=>({...p,newUsername:e.target.value}))} autoCapitalize="none" style={inp}/></div><div style={{marginBottom:16}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Konfirmasi dengan Password Anda</label><input type="password" value={uname.pwConfirm} onChange={e=>setUname(p=>({...p,pwConfirm:e.target.value}))} style={inp}/></div><button onClick={changeUsername} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:"#d97706",color:"white",cursor:"pointer",fontSize:14,fontWeight:700}}>Ubah Username</button></>}
        {tabP==="biometric"&&<CaraMasukTab user={user} showT={showT}/>}
        {tabP==="notif"&&<NotifTab user={user} showT={showT}/>}
        {tabP==="kata"&&bolehKata&&<div>
          <div style={{fontSize:13,color:"#475569",lineHeight:1.6,marginBottom:10}}>
            Tulis pesan singkat untuk tim. Pesan tampil di bawah judul halaman bagi semua pegawai (Wali Kota & Wakil tidak melihatnya), sampai Bapak ganti atau hapus. Selama kosong, yang tampil kalimat putaran harian biasa.
          </div>
          <textarea value={kataTeks} onChange={e=>setKataTeks(e.target.value.slice(0,160))} rows={3}
            placeholder="Mis. Besok apel gabungan jam 07.30, jangan telat ya."
            style={{...inp,resize:"vertical",fontFamily:"inherit",lineHeight:1.5}}/>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:12,color:"#94a3b8",margin:"4px 0 12px"}}>
            <span>{kata?.teks?"Sedang tayang · ditulis "+(kata.nama||kata.oleh||"")+(kata.pada?" · "+new Date(kata.pada).toLocaleString("id-ID",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):""):"Belum ada pesan yang tayang"}</span>
            <span>{kataTeks.length}/160</span>
          </div>
          {kataTeks.trim()&&<div style={{background:"#F8FAFC",border:"1px dashed #CBD5E1",borderRadius:9,padding:"8px 12px",fontSize:12.5,color:"#64748B",fontStyle:"italic",marginBottom:12}}>Pratinjau: 💬 {kataTeks.trim()}</div>}
          <div style={{display:"flex",gap:8}}>
            <button disabled={kataSimpan||!kataTeks.trim()} onClick={()=>simpanKata(kataTeks)} style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:kataTeks.trim()?NAVY:"#94A3B8",color:"white",cursor:kataTeks.trim()?"pointer":"default",fontSize:14,fontWeight:700}}>{kataSimpan?"Menyimpan…":"Tayangkan"}</button>
            {kata?.teks&&<button disabled={kataSimpan} onClick={()=>simpanKata("")} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #FCA5A5",background:"white",color:"#DC2626",cursor:"pointer",fontSize:14,fontWeight:700}}>Hapus</button>}
          </div>
          <div style={{borderTop:"1px solid #E2E8F0",margin:"20px 0 14px"}}/>
          <div style={{fontSize:14,fontWeight:700,color:NAVY,marginBottom:4}}>🔄 Kalimat Putaran Harian</div>
          <div style={{fontSize:12.5,color:"#64748B",lineHeight:1.6,marginBottom:10}}>
            Tampil bila Kata Hari Ini kosong: satu kalimat per hari, bergiliran. Pada jam sapaan (siang, sore, Senin pagi, menjelang Jumatan, malam) sapaan itu yang didahulukan.
          </div>
          {putDaftar.map((k,i)=><div key={i} style={{display:"flex",gap:6,marginBottom:6}}>
            <input value={k} maxLength={160} onChange={e=>{const v=e.target.value;setPutDaftar(p=>p.map((x,j)=>j===i?v:x));}} placeholder="Tulis kalimat…" style={{...inp,flex:1,padding:"8px 10px",fontSize:13}}/>
            <button aria-label="Hapus kalimat" onClick={()=>setPutDaftar(p=>p.filter((_,j)=>j!==i))} style={{border:"1.5px solid #FCA5A5",background:"white",color:"#DC2626",borderRadius:8,padding:"0 10px",cursor:"pointer",fontWeight:700}}>✕</button>
          </div>)}
          {putDaftar.length<30&&<button onClick={()=>setPutDaftar(p=>[...p,""])} style={{width:"100%",padding:"8px",borderRadius:8,border:"1.5px dashed #CBD5E1",background:"#F8FAFC",color:"#475569",cursor:"pointer",fontSize:13,fontWeight:600,marginBottom:8}}>+ Tambah kalimat</button>}
          <div style={{fontSize:12,color:"#94a3b8",marginBottom:10}}>
            {putaran?.daftar?.length?"Diatur "+(putaran.nama||putaran.oleh||"")+(putaran.pada?" · "+new Date(putaran.pada).toLocaleString("id-ID",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):""):"Memakai kalimat bawaan aplikasi"}
          </div>
          <div style={{display:"flex",gap:8}}>
            <button disabled={kataSimpan||!putDaftar.some(x=>x.trim())} onClick={()=>simpanPutaran(putDaftar)} style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:putDaftar.some(x=>x.trim())?NAVY:"#94A3B8",color:"white",cursor:putDaftar.some(x=>x.trim())?"pointer":"default",fontSize:14,fontWeight:700}}>{kataSimpan?"Menyimpan…":"Simpan Kalimat Putaran"}</button>
            {putaran?.daftar?.length>0&&<button disabled={kataSimpan} onClick={()=>simpanPutaran([])} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #CBD5E1",background:"white",color:"#475569",cursor:"pointer",fontSize:13,fontWeight:700}}>Kembalikan Bawaan</button>}
          </div>
        </div>}
        {tabP==="ai"&&<AIProviderTab showT={showT}/>}
      </div>
    </div>
  </div>;
}

// ── Profil → Cara Masuk: passkey (sidik jari/Face ID) dan akun Google ──
// Hanya pegawai yang sedang masuk yang dapat menautkan cara masuk tambahan;
// tidak ada pendaftaran akun lewat jalur ini (lihat api/_masuk.mjs).
// Tombol masuk tanpa sandi di layar login. Tampil hanya bila didukung:
// passkey (peramban mendukung + domain sah), Google (GOOGLE_CLIENT_ID diisi).
function CaraMasukLain({native,sibuk,onPasskey,onNative,onGoogle,onGalat,onProses}){
  const[k,setK]=useState(null);
  useEffect(()=>{let hidup=true;konfigMasuk().then(x=>{if(hidup)setK(x);});return()=>{hidup=false;};},[]);
  const pk=!native&&passkeyDidukung()&&!!k?.passkey;
  if(!native&&!pk&&!k?.google)return null;
  const gaya={width:"100%",height:44,borderRadius:12,fontSize:13.5,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginBottom:8};
  return <>
    <div style={{display:"flex",alignItems:"center",gap:10,margin:"6px 0 10px",color:"hsla(215,20%,70%,0.7)",fontSize:12}}>
      <div style={{flex:1,height:1,background:"hsla(215,20%,60%,0.25)"}}/>atau masuk tanpa sandi<div style={{flex:1,height:1,background:"hsla(215,20%,60%,0.25)"}}/>
    </div>
    {native&&<button className="login-btn-outline" onClick={onNative} disabled={sibuk} style={gaya}><span style={{fontSize:18}}>🔐</span>{sibuk?"Memproses...":"Biometrik Perangkat"}</button>}
    {pk&&<button className="login-btn-outline" onClick={onPasskey} disabled={sibuk} style={gaya}><span style={{fontSize:18}}>👆</span>{sibuk?"Memproses...":"Sidik Jari / Face ID"}</button>}
    {k?.google&&!native&&<TombolGoogle mode="masuk" tema="filled_black" onHasil={onGoogle} onGalat={onGalat} onProses={onProses}/>}
  </>;
}

function TombolGoogle({mode,tema="outline",onHasil,onGalat,onProses}){
  const ref=useRef(null);const[galat,setGalat]=useState("");
  const cb=useRef({});cb.current={onHasil,onGalat,onProses};
  useEffect(()=>{
    let hidup=true;const el=ref.current;
    pasangTombolGoogle(el,{mode,tema,lebar:el?.offsetWidth||300,
      onHasil:d=>hidup&&cb.current.onHasil&&cb.current.onHasil(d),
      onGalat:e=>hidup&&cb.current.onGalat&&cb.current.onGalat(e),
      onProses:p=>hidup&&cb.current.onProses&&cb.current.onProses(p)})
      .catch(e=>{if(hidup)setGalat(e.message||"Layanan Google tidak dapat dihubungi");});
    return()=>{hidup=false;};
  },[mode,tema]);
  return <div style={{marginBottom:8}}>
    <div ref={ref} data-uji="tombol-google" style={{display:"flex",justifyContent:"center",minHeight:44}}/>
    {galat&&<div style={{fontSize:12,color:"#94a3b8",textAlign:"center",marginTop:4}}>{galat}</div>}
  </div>;
}

function CaraMasukTab({user,showT}){
  const[data,setData]=useState(null);const[galat,setGalat]=useState("");const[sibuk,setSibuk]=useState("");
  const muat=useCallback(()=>{setGalat("");daftarCaraMasuk().then(setData).catch(e=>setGalat(e.message));},[]);
  useEffect(()=>{muat();},[muat]);
  const tgl=t=>t?new Date(t).toLocaleString("id-ID",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"belum pernah";
  const google=(data?.tautan||[]).find(t=>t.penyedia==="google");
  const tambah=async()=>{
    setSibuk("passkey");setGalat("");
    try{const d=await daftarPasskey();showT("Passkey "+d.nama_perangkat+" terdaftar ✓");muat();}
    catch(e){if(!dibatalkan(e))setGalat(/excluded|InvalidStateError/i.test(e.name+e.message)?"Perangkat ini sudah terdaftar.":e.message);}
    setSibuk("");
  };
  const hapus=async(k)=>{
    if(!window.confirm("Hapus passkey "+(k.nama_perangkat||"perangkat ini")+"? Perangkat tersebut tidak bisa lagi dipakai untuk masuk."))return;
    setSibuk(k.id);try{await hapusPasskey(k.id);showT("Passkey dihapus","warn");muat();}catch(e){setGalat(e.message);}setSibuk("");
  };
  const putus=async()=>{
    if(!window.confirm("Putuskan akun Google "+(google?.email||"")+" dari akun Prokopim Anda?"))return;
    setSibuk("google");try{await putuskanGoogle();showT("Akun Google diputuskan","warn");muat();}catch(e){setGalat(e.message);}setSibuk("");
  };
  const kotak={background:"white",border:"1px solid #e2e8f0",borderRadius:12,padding:"14px 16px",marginBottom:12};
  const judul={fontSize:14,fontWeight:800,color:NAVY,marginBottom:4};
  const ket={fontSize:12.5,color:"#64748b",lineHeight:1.6,marginBottom:10};
  const tbl=(warna,isi)=>({width:"100%",padding:"11px",borderRadius:10,border:isi?"none":"1.5px solid "+warna,background:isi?warna:"white",color:isi?"white":warna,cursor:"pointer",fontSize:13.5,fontWeight:700});
  if(isNativeApp())return <div style={{...kotak,fontSize:13,color:"#475569"}}>Di aplikasi terpasang (APK), masuk biometrik memakai fitur bawaan perangkat dari layar login.</div>;
  return <div>
    {galat&&<div style={{background:"#fee2e2",borderRadius:8,padding:"9px 12px",marginBottom:12,fontSize:13,color:"#991b1b"}}>{galat}</div>}
    {!data&&!galat&&<div style={{textAlign:"center",padding:20,color:"#94a3b8",fontSize:13}}>Memuat…</div>}
    {data&&<>
      <div style={kotak}>
        <div style={judul}>👆 Sidik Jari / Face ID (passkey)</div>
        <div style={ket}>Masuk tanpa sandi memakai kunci layar perangkat. Data sidik jari dan wajah tidak pernah keluar dari perangkat; peladen hanya menyimpan kunci publik.</div>
        {data.passkey.length===0&&<div style={{fontSize:13,color:"#94a3b8",marginBottom:10}}>Belum ada perangkat terdaftar.</div>}
        {data.passkey.map(k=><div key={k.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderTop:"1px solid #f1f5f9"}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13.5,fontWeight:700,color:"#1e293b"}}>{k.nama_perangkat||"Perangkat"}{k.dicadangkan?" ☁️":""}</div>
            <div style={{fontSize:12,color:"#94a3b8"}}>Didaftarkan {tgl(k.dibuat_pada)} · terakhir dipakai {tgl(k.terakhir_dipakai)}</div>
          </div>
          <button onClick={()=>hapus(k)} disabled={!!sibuk} style={{border:"1.5px solid #fca5a5",background:"white",color:"#dc2626",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:12,fontWeight:700}}>Hapus</button>
        </div>)}
        {passkeyDidukung()
          ?<button onClick={tambah} disabled={!!sibuk} style={{...tbl(NAVY,true),marginTop:8}}>{sibuk==="passkey"?"Menunggu sidik jari / Face ID…":"+ Daftarkan perangkat ini"}</button>
          :<div style={{fontSize:12.5,color:"#92400e",background:"#fef3c7",borderRadius:8,padding:"8px 10px",marginTop:8}}>Peramban ini belum mendukung passkey.</div>}
      </div>
      <div style={kotak}>
        <div style={judul}>🟢 Akun Google</div>
        {google
          ?<><div style={ket}>Terhubung dengan <b>{google.email||"akun Google"}</b> sejak {tgl(google.dibuat_pada)}. Terakhir dipakai masuk: {tgl(google.terakhir_dipakai)}.</div>
            <button onClick={putus} disabled={!!sibuk} style={tbl("#dc2626",false)}>Putuskan akun Google</button></>
          :data.google
            ?<><div style={ket}>Hubungkan akun Google pribadi Anda supaya bisa masuk dengan satu ketukan. Akun Google yang belum dihubungkan ke akun pegawai selalu ditolak.</div>
              <TombolGoogle mode="hubungkan" onHasil={d=>{showT("Akun Google "+(d.email||"")+" terhubung ✓");muat();}} onGalat={e=>setGalat(e.message)}/></>
            :<div style={ket}>Masuk dengan Google belum diaktifkan oleh Administrator.</div>}
      </div>
      <div style={{...kotak,background:"#f8fafc"}}>
        <div style={judul}>Akun Apple</div>
        <div style={{...ket,marginBottom:0}}>Menyusul. Pengguna iPhone sudah dapat memakai Face ID lewat passkey di atas.</div>
      </div>
      <div style={{fontSize:12,color:"#94a3b8",lineHeight:1.6}}>Sandi tetap berlaku sebagai cadangan. Bila HP hilang, hapus perangkatnya di sini dari perangkat lain, atau minta Administrator mencabut semua cara masuk tambahan Anda.</div>
    </>}
  </div>;
}

// ==================== INPUT & DRAFT PROGRESS VIEW (Admin RK / Staf) ====================
// Jadwal yang menuntut tindakan Admin RK: draft yang belum dikirim, dan yang
// dikembalikan untuk diperbaiki. Inilah yang paling sering dicari sehari-hari.
const _perluTindakan=e=>e.alur==="draft"||e.alur==="ditolak";

function DraftProgressView({events,user,upd,showT,askConfirm,setTab,isMobile,setForm,setEditId,deleteAndSync,onAddNew,bukaId,onTerbuka}){
  const NAVY="#0A1628",GOLD="#C9A84C";
  // sendingId: id event yang sedang di-"Kirim ke Kasubbag" (cegah dobel klik)
  const[sendingId,setSendingId]=React.useState(null);
  const[q,setQ]=React.useState("");
  const[filter,setFilter]=React.useState("perlu");
  // Kartu tertutup secara bawaan. `null` berarti pengguna belum menyentuh
  // apa pun — saat itu kartu yang perlu tindakan terbuka sendiri. Begitu
  // pengguna mengetuk satu kartu, himpunan ini yang berlaku sepenuhnya.
  const[openSet,setOpenSet]=React.useState(null);
  // Polling ditahan HANYA setelah pengguna sengaja membuka kartu. Kalau
  // ditahan sejak awal karena kartu "perlu tindakan" terbuka otomatis,
  // data tidak akan pernah menyegar selama pekerjaan belum bersih.
  useHoldRefresh(openSet!==null&&openSet.size>0);
  // Dibuka dari notifikasi atau tombol Pending: tampilkan dan buka kartu itu.
  React.useEffect(()=>{
    if(!bukaId)return;
    setQ("");setFilter("semua");setOpenSet(new Set([bukaId]));onTerbuka?.();
  },[bukaId]);

  const mine=events.filter(e=>e.submittedBy===user?.username);
  const steps=[
    {key:"draft",label:"Draft",color:"#64748b"},
    {key:"menunggu_kasubbag",label:"Kasubbag",color:"#d97706"},
    {key:"menunggu_kabag",label:"Kabag",color:"#7c3aed"},
    {key:"disetujui",label:"Tayang",color:"#16a34a"},
  ];
  const getStep=(alur)=>steps.findIndex(s=>s.key===alur);
  const fmt=d=>{if(!d)return"";const[y,m,dd]=d.split("-");const M=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];return dd+" "+M[parseInt(m)-1]+" "+y;};

  const cocokFilter=(e,f)=>
    f==="perlu"   ? _perluTindakan(e)
  : f==="menunggu"? e.alur==="menunggu_kasubbag"||e.alur==="menunggu_kabag"
  : f==="tayang"  ? e.alur==="disetujui"
  : true;

  const jml={
    perlu:    mine.filter(e=>cocokFilter(e,"perlu")).length,
    menunggu: mine.filter(e=>cocokFilter(e,"menunggu")).length,
    tayang:   mine.filter(e=>cocokFilter(e,"tayang")).length,
    semua:    mine.length,
  };

  // Bawaannya "Perlu Tindakan". Bila kebetulan kosong, jatuh ke "Semua" agar
  // halaman tidak terlihat seperti rusak saat pekerjaan sedang bersih.
  const filterAktif=(filter==="perlu"&&jml.perlu===0)?"semua":filter;

  const cari=q.trim().toLowerCase();
  const terlihat=mine.filter(e=>{
    if(!cocokFilter(e,filterAktif))return false;
    if(!cari)return true;
    return [e.namaAcara,e.penyelenggara,e.lokasi,e.buktiUndangan]
      .some(v=>String(v||"").toLowerCase().includes(cari));
  });

  // Urutan: yang perlu tindakan dulu, lalu jadwal mendatang dari yang terdekat,
  // baru yang sudah lewat dari yang terbaru. Sebelumnya murni tanggal menurun,
  // sehingga acara terjauh justru menempati puncak daftar.
  const hariIni=todayStr();
  const urut=(a,b)=>{
    const pa=_perluTindakan(a)?0:1, pb=_perluTindakan(b)?0:1;
    if(pa!==pb)return pa-pb;
    const la=(a.tanggal||"")<hariIni?1:0, lb=(b.tanggal||"")<hariIni?1:0;
    if(la!==lb)return la-lb;
    return la
      ? (b.tanggal||"").localeCompare(a.tanggal||"")   // lampau: terbaru dulu
      : (a.tanggal||"").localeCompare(b.tanggal||"");  // mendatang: terdekat dulu
  };
  const daftar=[...terlihat].sort(urut);

  // Sebelum pengguna menyentuh apa pun, yang terbuka adalah kartu yang
  // menuntut tindakan. Sesudahnya, murni pilihan pengguna.
  const terbukaSet=openSet??new Set(mine.filter(_perluTindakan).map(e=>e.id));
  const toggleKartu=id=>{
    const s=new Set(terbukaSet);
    if(s.has(id))s.delete(id);else s.add(id);
    setOpenSet(s);
  };

  if(mine.length===0)return (
    <div style={{padding:40,textAlign:"center",color:"#94a3b8",fontSize:14}}>
      <div style={{fontSize:32,marginBottom:12}}>📝</div>
      <div>Belum ada jadwal yang Anda ajukan.</div>
      <button onClick={onAddNew} style={{marginTop:16,padding:"10px 24px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:14,fontWeight:700}}>+ Input Jadwal Baru</button>
    </div>
  );

  return (
    <div style={{padding:isMobile?"12px":"20px",maxWidth:680,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontSize:15,fontWeight:800,color:NAVY}}>✏️ Input & Pantau Jadwal</div>
        <button onClick={onAddNew} style={{minHeight:42,padding:"0 16px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:13.5,fontWeight:700,boxShadow:"0 4px 12px rgba(10,22,40,0.2)"}}>
          {bacaDraf(kunciDrafJadwal(user.username))?"↩ Lanjutkan isian":"+ Input Baru"}
        </button>
      </div>

      {/* ── Cari & saring ── */}
      <div style={{position:"relative",marginBottom:10}}>
        <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",fontSize:14,color:"#94A3B8",pointerEvents:"none"}}>🔍</span>
        <input
          value={q} onChange={e=>setQ(e.target.value)}
          placeholder="Cari nama acara, penyelenggara, lokasi, atau no. surat…"
          style={{width:"100%",padding:"10px 34px 10px 34px",borderRadius:10,border:"1.5px solid #e2e8f0",
            fontSize:13,color:"#1e293b",background:"white",boxSizing:"border-box"}}/>
        {q&&<button onClick={()=>setQ("")} aria-label="Bersihkan pencarian"
          style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",border:"none",background:"#f1f5f9",
            borderRadius:"50%",width:20,height:20,cursor:"pointer",color:"#64748b",fontSize:12,lineHeight:1,padding:0}}>×</button>}
      </div>

      <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
        {[{k:"perlu",l:"Perlu Tindakan",n:jml.perlu,c:"#DC2626"},
          {k:"menunggu",l:"Menunggu",n:jml.menunggu,c:"#D97706"},
          {k:"tayang",l:"Tayang",n:jml.tayang,c:"#16A34A"},
          {k:"semua",l:"Semua",n:jml.semua,c:NAVY}].map(t=>{
          const aktif=filterAktif===t.k;
          return <button key={t.k} onClick={()=>{setFilter(t.k);setOpenSet(null);}}
            style={{minHeight:40,padding:"0 12px",borderRadius:20,cursor:"pointer",fontSize:13,fontWeight:700,
              border:"1.5px solid "+(aktif?t.c:"#e2e8f0"),background:aktif?t.c:"white",color:aktif?"white":"#475569"}}>
            {t.l}
            <span style={{marginLeft:5,opacity:aktif?0.85:0.6,fontWeight:800}}>{t.n}</span>
          </button>;
        })}
      </div>

      {daftar.length===0&&<div style={{textAlign:"center",padding:"36px 20px",color:"#94A3B8"}}>
        <div style={{fontSize:30,marginBottom:8}}>{cari?"🔍":"✅"}</div>
        <div style={{fontSize:13,fontWeight:600}}>
          {cari?"Tidak ada jadwal yang cocok dengan pencarian":"Tidak ada jadwal pada kategori ini"}
        </div>
      </div>}

      {daftar.map(ev=>{
        const stepIdx=getStep(ev.alur);
        const isDraft=ev.alur==="draft";
        const isDitolak=ev.alur==="ditolak";
        const isDisetujui=ev.alur==="disetujui";
        // Yang menuntut tindakan terbuka sendiri; sisanya tertutup sampai
        // diketuk, supaya daftar tetap pendek dan mudah ditelusuri.
        const terbuka=terbukaSet.has(ev.id);
        const statusRingkas=isDraft?{l:"Draft",bg:"#F1F5F9",c:"#475569"}
          :isDitolak?{l:"Perlu Diperbaiki",bg:"#FEE2E2",c:"#991B1B"}
          :isDisetujui?{l:ev.alurEdit?"Usulan Ubah":ev.alurHapus?"Minta Batal":"Tayang",bg:ev.alurEdit||ev.alurHapus?"#EFF6FF":"#D1FAE5",c:ev.alurEdit||ev.alurHapus?"#1D4ED8":"#065F46"}
          :ev.alur==="menunggu_kabag"?{l:"Di Kabag",bg:"#EDE9FE",c:"#5B21B6"}
          :{l:"Di Kasubbag",bg:"#FEF3C7",c:"#92400E"};
        return (
          <div key={ev.id} id={"ev-"+ev.id} style={{background:"white",borderRadius:14,padding:terbuka?"14px 16px":"11px 14px",marginBottom:terbuka?14:8,boxShadow:"0 2px 8px rgba(0,0,0,0.07)",border:"1.5px solid "+(isDitolak?"#fca5a5":isDraft?"#e2e8f0":isDisetujui?"#86efac":"#e2e8f0")}}>
            {/* Baris ringkas — selalu tampil, sekaligus tombol buka/tutup */}
            <div onClick={()=>toggleKartu(ev.id)}
              role="button" tabIndex={0} aria-expanded={terbuka}
              onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleKartu(ev.id);}}}
              style={{display:"flex",alignItems:"flex-start",gap:10,cursor:"pointer",marginBottom:terbuka?10:0}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,fontWeight:700,color:"#0F2040",marginBottom:3,overflowWrap:"anywhere"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                <div style={{fontSize:12,color:"#64748b",overflowWrap:"anywhere"}}>{fmt(ev.tanggal)} · {fmtJamWita(ev)}{ev.penyelenggara?" · "+ev.penyelenggara:""}</div>
                {ev.alur==="disetujui"&&!sudahSelesai(ev,Date.now())&&<TandaTerusan ev={ev}/>}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
                <span style={{fontSize:11,fontWeight:800,padding:"3px 8px",borderRadius:20,background:statusRingkas.bg,color:statusRingkas.c,whiteSpace:"nowrap"}}>{statusRingkas.l}</span>
                <span style={{fontSize:13,color:"#94A3B8",transform:terbuka?"rotate(90deg)":"none",transition:"transform 0.15s"}}>›</span>
              </div>
            </div>

            {terbuka&&<>
            {!isDraft&&!isDitolak&&<div style={{display:"flex",alignItems:"center",gap:0,marginBottom:12}}>
              {steps.map((s,i)=>(
                <React.Fragment key={s.key}>
                  <div style={{display:"flex",flexDirection:"column",alignItems:"center",minWidth:0,flex:1}}>
                    <div style={{width:24,height:24,borderRadius:"50%",background:i<=stepIdx?s.color:"#e2e8f0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:"white",fontWeight:700}}>{i<stepIdx?"✓":i===stepIdx?"●":"○"}</div>
                    <div style={{fontSize:12,color:i<=stepIdx?s.color:"#94a3b8",marginTop:2,textAlign:"center",fontWeight:i===stepIdx?700:400}}>{s.label}</div>
                  </div>
                  {i<steps.length-1&&<div style={{flex:1,height:2,background:i<stepIdx?s.color:"#e2e8f0",minWidth:8,marginBottom:14}}/>}
                </React.Fragment>
              ))}
            </div>}

            {isDraft&&!ev.catatanKasubbag&&!ev.catatanKabag&&<div style={{background:"#f1f5f9",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#64748b",marginBottom:10}}>Status: Draft — belum dikirim</div>}
            {isDitolak&&<div style={{background:"#fff1f2",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#dc2626",marginBottom:10}}><div style={{fontWeight:700,marginBottom:2}}>❌ Alasan Ditolak (perlu Anda perbaiki):</div>{ev.catatanTolak||"(tidak ada catatan)"}</div>}
            {ev.catatanKasubbag&&<div style={{background:"#fffbeb",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#92400e",marginBottom:8}}><div style={{fontWeight:700,marginBottom:2}}>📝 Catatan dari Kasubbag (untuk Anda perbaiki):</div>{ev.catatanKasubbag}</div>}
            {ev.catatanKabag&&<div style={{background:"#faf5ff",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#6d28d9",marginBottom:8}}><div style={{fontWeight:700,marginBottom:2}}>📝 Catatan dari Kabag (untuk Anda perbaiki):</div>{ev.catatanKabag}</div>}
            {isDisetujui&&<>
              <div style={{background:"#f0fdf4",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#16a34a",fontWeight:700,marginBottom:10}}>✅ Disetujui & Tayang</div>
              {/* Konfirmasi kehadiran manual oleh Admin RK */}
              <AdminRKKehadiran ev={ev} upd={upd} showT={showT} setDelegTarget={()=>{}}/>
            </>}

            {/* Riwayat alur (audit) — Admin RK dapat memeriksa siapa-melakukan-apa-kapan */}
            <div style={{marginBottom:10}}><AuditTimeline ev={ev} compact/></div>

            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {(isDraft||isDitolak)&&<button onClick={()=>{
                 setForm(isianAgenda(ev));
                 setEditId(ev.id);
                 setTab("form");
              }} style={{padding:"7px 14px",borderRadius:8,border:"1.5px solid "+NAVY,background:"white",color:NAVY,cursor:"pointer",fontSize:12,fontWeight:600}}>✏️ Edit</button>}

              {(isDraft||isDitolak)&&<button onClick={()=>{
                askConfirm("Hapus Draft?","Jadwal akan dihapus permanen.",() => {deleteAndSync(ev.id); showT("Draft dihapus", "warn");},"Hapus","#DC2626");
              }} style={{padding:"7px 14px",borderRadius:8,border:"1.5px solid #FCA5A5",background:"white",color:"#EF4444",cursor:"pointer",fontSize:12,fontWeight:600}}>🗑️ Hapus</button>}

              {isDraft&&<button disabled={sendingId===ev.id} title="Kirim ke Kasubbag untuk diverifikasi" onClick={()=>{
  if(sendingId===ev.id)return;setSendingId(ev.id);
  upd(ev.id,{alur:"menunggu_kasubbag"});
  showT("Dikirim ke Kasubbag — menunggu verifikasi","ok");
  loadUsers().filter(u=>(u.role==="kasubbag_protokol")&&u.noWA).forEach(u=>sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"submit",submittedBy:user?.nama}));
  sendPush({targetRole:"kasubbag_protokol",title:"📋 Jadwal Baru Masuk",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"submit-"+ev.id});
  sendPush({targetRole:"kasubbag_komdokpim",title:"📋 Jadwal Baru Masuk",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"submit-"+ev.id});
  setTimeout(()=>setSendingId(null),1500);
}} style={{padding:"7px 14px",borderRadius:8,border:"none",background:sendingId===ev.id?"#94A3B8":NAVY,color:"white",cursor:sendingId===ev.id?"default":"pointer",fontSize:12,fontWeight:700,opacity:sendingId===ev.id?0.7:1}}>{sendingId===ev.id?"Mengirim…":"Kirim ke Kasubbag →"}</button>}
            </div>
            </>}
          </div>
        );
      })}
    </div>
  );
}

// ==================== RIWAYAT ALUR (Audit) ============================
// Halaman khusus untuk audit timeline jadwal. Bisa diakses oleh
// admin_rk, kasubbag_protokol, dan kabag. Untuk admin_rk hanya jadwal
// yang dia ajukan; untuk kasubbag/kabag semua jadwal.
function AuditPage({events,user,role,isMobile,embedded}){
  const NAVY="#0A1628";
  const [q,setQ]=React.useState("");
  const [filterAction,setFilterAction]=React.useState("");
  const [filterDate,setFilterDate]=React.useState("");
  const [openId,setOpenId]=React.useState(null);
  useHoldRefresh(openId!=null);   // tahan polling selama entri riwayat dibuka

  // Admin RK hanya melihat jadwalnya sendiri; kasubbag & kabag lihat semua.
  const visible=React.useMemo(()=>{
    let list=events.filter(e=>!e.tersembunyi);
    if(role==="admin_rk")list=list.filter(e=>e.submittedBy===user?.username);
    return list;
  },[events,role,user]);

  // Hitung waktu transisi terakhir untuk sort
  const lastAt=ev=>{
    const tl=ev.timeline||[];
    if(!tl.length)return "";
    return tl[tl.length-1].at||"";
  };

  const filtered=visible.filter(ev=>{
    const tl=ev.timeline||[];
    if(tl.length===0)return false; // sembunyikan jadwal yg belum punya riwayat sama sekali
    if(q.trim()){
      const needle=q.toLowerCase();
      if(!String(ev.namaAcara??"").toLowerCase().includes(needle)
        && !String(ev.penyelenggara??"").toLowerCase().includes(needle)
        && !String(ev.lokasi??"").toLowerCase().includes(needle)
        && !(String(ev.submittedBy??"").toLowerCase().includes(needle))) return false;
    }
    if(filterAction){
      if(!tl.some(t=>t.action===filterAction)) return false;
    }
    if(filterDate){
      if(!tl.some(t=>(t.at||"").startsWith(filterDate))) return false;
    }
    return true;
  }).sort((a,b)=>(lastAt(b)||"").localeCompare(lastAt(a)||""));

  // Statistik total events
  const stats=React.useMemo(()=>{
    const counts={};
    visible.forEach(ev=>(ev.timeline||[]).forEach(t=>{counts[t.action]=(counts[t.action]||0)+1;}));
    return counts;
  },[visible]);

  const ACTION_OPTIONS=Object.keys(TIMELINE_LABEL);

  const fmtRingkas=(iso)=>{
    if(!iso)return "—";
    try{
      const d=new Date(iso);
      return d.toLocaleDateString("id-ID",{day:"numeric",month:"short"})+" "+d.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false});
    }catch{return iso;}
  };

  const namaActor=(un)=>{
    try{return loadUsers().find(u=>u.username===un)?.nama||un;}catch{return un;}
  };

  return (
    <div style={{padding:embedded?0:(isMobile?"12px":"20px"),maxWidth:900,margin:"0 auto"}}>
      {!embedded&&<div style={{marginBottom:10}}>
        <div style={{fontSize:18,fontWeight:800,color:NAVY,marginBottom:3}}>🕓 Riwayat Alur Jadwal</div>
        <div style={{fontSize:13,color:"#64748B"}}>
          Catatan audit setiap perubahan alur jadwal — kapan diajukan, diteruskan, disetujui, atau ditarik, beserta nama pelaku.
        </div>
      </div>}

      {/* Statistik singkat */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))",gap:8,marginBottom:14}}>
        {[
          {k:"submit",     l:"Diajukan"},
          {k:"forward_to_kabag",l:"Ke Kabag"},
          {k:"publish",    l:"Disetujui"},
          {k:"return_by_kasubbag",l:"Dikembalikan"},
          {k:"reject_by_kabag",l:"Ditolak"},
          {k:"recall_by_kabag",l:"Ditarik"},
        ].map(s=>(
          <div key={s.k} style={{background:"white",border:"1px solid #E2E8F0",borderRadius:9,padding:"8px 12px"}}>
            <div style={{fontSize:11,color:"#94A3B8",fontWeight:700,textTransform:"uppercase",letterSpacing:0.4}}>{s.l}</div>
            <div style={{fontSize:18,fontWeight:800,color:NAVY}}>{stats[s.k]||0}</div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div style={{background:"white",border:"1px solid #E2E8F0",borderRadius:11,padding:10,marginBottom:14,display:"flex",gap:8,flexWrap:"wrap"}}>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama acara, lokasi, pengaju..."
          style={{flex:"2 1 240px",padding:"8px 12px",borderRadius:8,border:"1.5px solid #E2E8F0",fontSize:13}}/>
        <select value={filterAction} onChange={e=>setFilterAction(e.target.value)}
          style={{flex:"1 1 160px",padding:"8px 12px",borderRadius:8,border:"1.5px solid #E2E8F0",fontSize:13,background:"white"}}>
          <option value="">Semua jenis aksi</option>
          {ACTION_OPTIONS.map(k=>(<option key={k} value={k}>{TIMELINE_LABEL[k].label}</option>))}
        </select>
        <input type="date" value={filterDate} onChange={e=>setFilterDate(e.target.value)}
          style={{flex:"1 1 150px",padding:"8px 12px",borderRadius:8,border:"1.5px solid #E2E8F0",fontSize:13}}/>
        {(q||filterAction||filterDate)&&(
          <button onClick={()=>{setQ("");setFilterAction("");setFilterDate("");}}
            style={{padding:"8px 14px",borderRadius:8,border:"1.5px solid #E2E8F0",background:"white",cursor:"pointer",fontSize:12,fontWeight:700,color:"#64748B"}}>Reset</button>
        )}
      </div>

      <div style={{fontSize:12,color:"#94A3B8",marginBottom:10}}>
        Menampilkan {filtered.length} jadwal {visible.length>filtered.length?"(dari "+visible.length+")":""}
      </div>

      {filtered.length===0&&(
        <div style={{background:"#F8FAFC",borderRadius:12,padding:40,textAlign:"center",color:"#94A3B8"}}>
          <div style={{fontSize:32,marginBottom:8}}>🕓</div>
          <div style={{fontSize:14,fontWeight:600}}>Belum ada jadwal dengan riwayat alur</div>
          <div style={{fontSize:12,marginTop:4}}>Setiap aksi baru (kirim, verifikasi, setujui, tarik) akan tercatat di sini.</div>
        </div>
      )}

      {filtered.map(ev=>{
        const tl=ev.timeline||[];
        const last=tl[tl.length-1];
        const first=tl[0];
        const open=openId===ev.id;
        const lastMeta=last?TIMELINE_LABEL[last.action]||TIMELINE_LABEL.update_alur:null;
        return (
          <div key={ev.id} style={{background:"white",border:"1px solid #E2E8F0",borderRadius:12,marginBottom:10,overflow:"hidden",boxShadow:"0 1px 3px rgba(15,23,42,0.04)"}}>
            <div onClick={()=>setOpenId(open?null:ev.id)}
              style={{padding:"12px 14px",cursor:"pointer",display:"flex",gap:12,alignItems:"flex-start"}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:800,color:"#0F172A",marginBottom:2}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                <div style={{fontSize:12,color:"#64748B",marginBottom:4}}>
                  {ev.tanggal} · {fmtJamWita(ev)} · {ev.penyelenggara||"—"}
                </div>
                {last&&(
                  <div style={{fontSize:12,color:lastMeta?.color||"#475569"}}>
                    <b>Terakhir:</b> {lastMeta?.icon} {lastMeta?.label} — {fmtRingkas(last.at)} oleh {namaActor(last.actor)}
                  </div>
                )}
                {first&&first!==last&&(
                  <div style={{fontSize:11,color:"#94A3B8",marginTop:2}}>
                    Diajukan: {fmtRingkas(first.at)} oleh {namaActor(first.actor)}
                  </div>
                )}
              </div>
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4}}>
                <span style={{fontSize:11,padding:"2px 8px",borderRadius:10,background:"#F1F5F9",color:"#475569",fontWeight:700}}>{tl.length} aksi</span>
                <span style={{fontSize:13,color:"#94A3B8"}}>{open?"▲":"▼"}</span>
              </div>
            </div>
            {open&&(
              <div style={{padding:"4px 14px 14px",background:"#FAFBFF",borderTop:"1px solid #E2E8F0"}}>
                <AuditTimeline ev={ev}/>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
//  DAFTAR PERIKSA SEBELUM PERSETUJUAN
// ══════════════════════════════════════════════════════════════
//
// Daftar centang mudah berubah menjadi ritual: dalam dua minggu orang
// mencentangnya tanpa membaca, dan jejaknya justru berbunyi "sudah diperiksa".
// Itu lebih buruk daripada tidak ada. Karena itu butirnya dipisah dua jenis:
//
//   auto:"klik"     tercentang sendiri ketika undangan BENAR-BENAR dibuka —
//                   bukti perbuatan, bukan pengakuan. Tombolnya karena itu
//                   berada di dalam komponen ini, bukan di luar.
//   auto:"otomatis" fakta yang dihitung aplikasi (tidak ada bentrok jadwal)
//   tanpa auto      pernyataan sadar, dan jumlahnya ditekan sesedikit mungkin
//                   supaya tetap bermakna.
//
// Butirnya berbeda antara Kasubbag dan Kabag karena keduanya memutus hal yang
// berbeda: Kasubbag memeriksa kelengkapan dan kebenaran, Kabag memutus
// kelayakan kehadiran pimpinan.
//
// Centangnya SESAAT — hidup selama kartu terbuka, tidak disimpan. Yang masuk
// ke jejak audit adalah satu entri saat persetujuan diberikan, memuat butir
// yang dikonfirmasi. Karena centang dan persetujuan terjadi dalam satu duduk,
// tidak ada keadaan "jadwalnya diubah sesudah dicentang" yang perlu diurus.
function DaftarPeriksa({ ev, tahap, events, onBerubah }) {
  const adaUndangan = !!ev.undanganFile;
  const bentrok = tahap === "kabag" ? hasConflict(events || [], ev) : false;

  const butir = React.useMemo(() => {
    const undangan = adaUndangan
      ? { k: "undangan", l: "Undangan sudah dibuka", auto: "klik" }
      : { k: "undangan", l: "Saya mengetahui undangan belum dilampirkan dan tetap melanjutkan", awas: true };
    if (tahap === "kabag") return [
      undangan,
      bentrok
        ? { k: "bentrok", l: "Bentrok dengan agenda pimpinan lain — saya tetap melanjutkan", awas: true }
        : { k: "bentrok", l: "Tidak bentrok dengan agenda pimpinan", auto: "otomatis" },
      { k: "kelayakan", l: "Kehadiran pimpinan pada acara ini layak" },
    ];
    return [
      undangan,
      { k: "data",       l: "Tanggal, jam, dan lokasi sesuai undangan" },
      { k: "atribut",    l: "Pakaian dan jenis kegiatan sudah benar" },
      { k: "narahubung", l: "Narahubung dapat dihubungi" },
    ];
  }, [tahap, adaUndangan, bentrok]);

  const [centang, setCentang] = React.useState(() => new Set());
  // Butir yang berupa fakta terhitung dicentang sejak awal — ia bukan klaim.
  React.useEffect(() => {
    setCentang(prev => {
      const n = new Set(prev); let ubah = false;
      for (const b of butir) if (b.auto === "otomatis" && !n.has(b.k)) { n.add(b.k); ubah = true; }
      return ubah ? n : prev;
    });
  }, [butir]);

  const semua = butir.every(b => centang.has(b.k));
  const ringkasan = butir.filter(b => centang.has(b.k))
    .map(b => (b.awas ? "\u26a0 " : "") + b.l).join(" \u00b7 ");
  React.useEffect(() => { if (onBerubah) onBerubah({ siap: semua, ringkasan }); }, [semua, ringkasan]);

  const alih = (k) => setCentang(p => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <div style={{ background:"#F8FAFC", border:"1.5px solid #E2E8F0", borderRadius:11,
      padding:"11px 13px", marginBottom:11 }}>
      <div style={{ fontSize:11.5, fontWeight:800, letterSpacing:.7, textTransform:"uppercase",
        color:"#64748B", marginBottom:8 }}>
        Periksa sebelum {tahap === "kabag" ? "menyetujui" : "meneruskan"}
      </div>

      {adaUndangan && (
        <div style={{ display:"flex", gap:7, marginBottom:9, flexWrap:"wrap" }}>
          <TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara}
            onBuka={() => setCentang(p => new Set(p).add("undangan"))}
            style={{ flex:1, minWidth:130, padding:"8px", borderRadius:8, border:"none",
              background:"#0284c7", color:"white", textAlign:"center",
              fontSize:12, fontWeight:700 }}>📄 Lihat Undangan</TombolBerkas>
          <a href={ev.undanganFile} download={ev.undanganNama || "undangan"}
            style={{ flex:1, minWidth:105, padding:"8px", borderRadius:8, border:"1.5px solid #0284c7",
              background:"white", color:"#0284c7", textDecoration:"none", textAlign:"center",
              fontSize:12, fontWeight:700 }}>⬇ Unduh</a>
        </div>
      )}

      {bentrok && (
        <div style={{ background:"#FEF2F2", border:"1.5px solid #FCA5A5", color:"#991B1B",
          borderRadius:9, padding:"8px 11px", marginBottom:9, fontSize:12, fontWeight:600, lineHeight:1.55 }}>
          ⚡ Jadwal ini beririsan waktu dengan agenda pimpinan lain pada hari yang sama.
        </div>
      )}

      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
        {butir.map(b => {
          const ok = centang.has(b.k);
          const terkunci = b.auto === "otomatis";
          return (
            <label key={b.k}
              onClick={(e) => { if (terkunci) e.preventDefault(); }}
              style={{ display:"flex", gap:9, alignItems:"flex-start",
                cursor: terkunci ? "default" : "pointer", opacity: terkunci ? .75 : 1 }}>
              <input type="checkbox" checked={ok} readOnly={terkunci}
                onChange={() => { if (!terkunci) alih(b.k); }}
                style={{ width:17, height:17, marginTop:1, flexShrink:0, accentColor:"#0D6B4F" }}/>
              <span style={{ fontSize:12.5, lineHeight:1.5,
                color: ok ? (b.awas ? "#92400E" : "#0F172A") : "#64748B",
                fontWeight: ok ? 600 : 400 }}>
                {b.l}
                {b.auto === "klik" && !ok && <span style={{ color:"#94A3B8" }}> — tercentang saat undangan dibuka</span>}
                {terkunci && <span style={{ color:"#94A3B8" }}> — diperiksa aplikasi</span>}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

// ==================== APPROVAL QUEUE VIEW (Kasubbag / Kabag) ====================
function ApprovalQueueView({events,role,user,upd,showT,askConfirm,batalkanJadwal,isMobile}){
  const NAVY="#0A1628",GOLD="#C9A84C";
  // Per jadwal, sebab layar ini menampilkan seluruh kartu antrian sekaligus
  // dengan zona aksinya masing-masing.
  const[periksa,setPeriksa]=React.useState({});
  const setP=(id,v)=>setPeriksa(p=>(p[id]&&p[id].siap===v.siap&&p[id].ringkasan===v.ringkasan)?p:{...p,[id]:v});
  const[rejectTexts,setRT]=React.useState({});
  // busyId: id event yang sedang diproses (anti dobel-klik untuk Verifikasi/Publikasi)
  const[busyId,setBusy]=React.useState(null);
  // LocalTextarea: simpan state lokal agar tidak re-render list saat mengetik
  function LocalTextarea({evId,placeholder,rows,onCommit}){
    const[v,setV]=React.useState(rejectTexts[evId]||"");
    React.useEffect(()=>{setV(rejectTexts[evId]||"");},[evId]);
    return <textarea placeholder={placeholder} value={v} rows={rows||2}
      style={{width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:12,resize:"vertical",boxSizing:"border-box",marginBottom:10}}
      onChange={e=>setV(e.target.value)}
      onBlur={e=>onCommit(evId,e.target.value)}/>;
  }
  const KASUBBAG_ROLES=["kasubbag_protokol","kasubbag_komdokpim"];
  const isKasubbag=KASUBBAG_ROLES.includes(role);
  // Tahap yang menjadi tanggung jawab pemakai layar ini, dipakai oleh ketiga
  // antrian di bawah agar semuanya menyaring hal yang sama.
  const tahap=isKasubbag?"menunggu_kasubbag":"menunggu_kabag";
  const pending=events.filter(e=>e.alur===tahap)
    .sort((a,b)=>a.tanggal.localeCompare(b.tanggal));
  // Usulan perubahan dan permintaan pembatalan menumpang pada jadwal yang
  // `alur`-nya sudah "disetujui". Selama layar ini hanya menyaring `alur`,
  // keduanya tidak pernah muncul sebagai antrian — padahal lencana merah
  // "Pending Approval" menghitungnya, sehingga angkanya tidak pernah cocok
  // dengan isi layar dan usulan yang menunggu keputusan tersamar sebagai
  // jadwal biasa yang sudah tayang.
  // Usulan perubahan hanya ditinjau Kasubbag PROTOKOL — Komdokpim tidak
  // berwenang memutusnya, jadi jangan dimunculkan sebagai antriannya.
  // Permintaan pembatalan berlaku bagi kedua Kasubbag.
  const bolehPutusUsulan=role==="kasubbag_protokol"||role==="kabag";
  const usulanUbah=bolehPutusUsulan?events.filter(e=>e.alurEdit===tahap).sort(bandingUsulan):[];
  const permintaanBatal=events.filter(e=>e.alurHapus===tahap)
    .sort((a,b)=>(a.tanggal||"").localeCompare(b.tanggal||""));
  const totalAntrian=pending.length+usulanUbah.length+permintaanBatal.length;
  // Usulan yang belum sampai ke meja Kabag — untuk dipantau, bukan diputus.
  // Tidak ikut dihitung pada `totalAntrian` karena tidak menuntut tindakan.
  const usulanTahapSebelum=role==="kabag"
    ?events.filter(e=>e.alurEdit==="menunggu_kasubbag").sort(bandingUsulan):[];
  const todayForRecent = new Date().toISOString().slice(0,10);
  // Jadwal yang sedang menunggu keputusan di atas dikeluarkan dari "Riwayat
  // Terkini" — menampilkannya di sana sebagai "✅ Disetujui" justru menutupi
  // kenyataan bahwa ia sedang menunggu tindakan.
  const menungguKeputusan=new Set([...usulanUbah,...permintaanBatal,...usulanTahapSebelum].map(e=>e.id));
  const recent = events.filter(e => e.alur==="disetujui" && e.tanggal >= todayForRecent && !menungguKeputusan.has(e.id))
  .sort((a,b) => a.tanggal.localeCompare(b.tanggal));
  const fmt=d=>{if(!d)return"";const[y,m,dd]=d.split("-");const M=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];return dd+" "+M[parseInt(m)-1]+" "+y;};
  return <div style={{padding:isMobile?"12px":"20px",maxWidth:700,margin:"0 auto"}}>
    <div style={{fontSize:15,fontWeight:700,color:NAVY,marginBottom:4}}>
      {isKasubbag?"🔍 Antrian Verifikasi Kasubbag":"✅ Antrian Persetujuan Kabag"}
    </div>
    <div style={{fontSize:12,color:"#94a3b8",marginBottom:16}}>
      {totalAntrian} hal menunggu tindakan Anda
      {totalAntrian>0&&(usulanUbah.length>0||permintaanBatal.length>0)&&
        " — "+[pending.length&&pending.length+" jadwal baru",
               usulanUbah.length&&usulanUbah.length+" usulan perubahan",
               permintaanBatal.length&&permintaanBatal.length+" permintaan pembatalan"].filter(Boolean).join(" · ")}
    </div>
    {totalAntrian===0&&<div style={{background:"#f8fafc",borderRadius:12,padding:24,textAlign:"center",color:"#94a3b8",fontSize:13,marginBottom:20}}>
      <div style={{fontSize:28,marginBottom:8}}>✅</div>
      {/* Candaan "kalau Kabag tanya" hanya untuk Kasubbag, bukan untuk Kabag sendiri. */}
      {isKasubbag?TEKS_KOSONG.antrean:"Tidak ada yang menunggu persetujuan Anda."}
    </div>}
    {pending.map(ev=>{
      const BULAN=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
      const tglFmt=()=>{if(!ev.tanggal)return"";const[y,m,dd]=ev.tanggal.split("-");return dd+" "+BULAN[parseInt(m)-1]+" "+y;};
      const hari=new Date(ev.tanggal).toLocaleDateString("id-ID",{weekday:"long"});
      return <div key={ev.id} id={"ev-"+ev.id} style={{background:"white",borderRadius:16,marginBottom:16,boxShadow:"0 3px 16px rgba(0,0,0,0.08)",border:"1.5px solid #E2E8F0",overflow:"hidden"}}>
        {/* Stripe atas */}
        <div style={{height:4,background:"linear-gradient(90deg,#0A1628,#1E3A5F)"}}/>
        {/* Info acara — selalu terlihat */}
        <div style={{padding:"16px 18px 0"}}>
          {/* Tanggal + hari */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
            <div style={{background:"#EFF6FF",borderRadius:10,padding:"6px 12px",textAlign:"center",flexShrink:0}}>
              <div style={{fontSize:12,fontWeight:800,color:"#1D4ED8",textTransform:"uppercase",letterSpacing:1}}>{hari.slice(0,3)}</div>
              <div style={{fontSize:20,fontWeight:900,color:"#0A1628",lineHeight:1.1}}>{ev.tanggal?.slice(8)}</div>
              <div style={{fontSize:12,color:"#64748B"}}>{BULAN[parseInt(ev.tanggal?.slice(5,7))-1]}</div>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:15,fontWeight:800,color:"#0F172A",marginBottom:4,lineHeight:1.3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
              <div style={{fontSize:12,color:"#475569",display:"flex",flexWrap:"wrap",gap:"4px 10px"}}>
                <span>🕐 {fmtJamWita(ev)}</span>
                {ev.penyelenggara&&<span>🏢 {ev.penyelenggara}</span>}
              </div>
            </div>
          </div>
          {/* Detail lengkap */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"6px 12px",marginBottom:10}}>
            {ev.lokasi&&<div style={{fontSize:13,color:"#475569",display:"flex",gap:4,alignItems:"flex-start",gridColumn:"1/-1"}}>
              <span style={{flexShrink:0}}>📍</span><span>{ev.lokasi}</span>
            </div>}
            {ev.jenisKegiatan&&<div style={{fontSize:13,color:"#475569"}}><span style={{color:"#94A3B8",fontWeight:600}}>Jenis: </span>{ev.jenisKegiatan}</div>}
            {ev.pakaian&&<div style={{fontSize:13,color:"#475569"}}><span style={{color:"#94A3B8",fontWeight:600}}>Pakaian: </span>{ev.pakaian}</div>}
            {ev.kontak&&<div style={{fontSize:13,color:"#475569",display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><span style={{minWidth:0,overflowWrap:"anywhere"}}><span style={{color:"#94A3B8",fontWeight:600}}>Kontak: </span>{ev.kontak}</span><KontakActions kontak={ev.kontak}/></div>}
            {ev.buktiUndangan&&<div style={{fontSize:13,color:"#475569"}}><span style={{color:"#94A3B8",fontWeight:600}}>No. Surat: </span>{ev.buktiUndangan}</div>}
            {ev.catatan&&<div style={{fontSize:13,color:"#475569",gridColumn:"1/-1"}}><span style={{color:"#94A3B8",fontWeight:600}}>Catatan: </span>{ev.catatan}</div>}
          </div>
          {/* Pimpinan & pengaju */}
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10,alignItems:"center"}}>
            <TujuanBadge ev={ev}/><TandaUrgensi ev={ev}/>
            {ev.besertaIstriWK&&<span title="Wali Kota hadir bersama istri" style={{fontSize:12,padding:"2px 8px",borderRadius:10,background:"#F1F5F9",border:"1px solid #CBD5E1",color:"#334155",fontWeight:600}}>Wali Kota beserta Istri</span>}
            {ev.besertaIstriWWK&&<span title="Wakil Wali Kota hadir bersama istri" style={{fontSize:12,padding:"2px 8px",borderRadius:10,background:"#F1F5F9",border:"1px solid #CBD5E1",color:"#334155",fontWeight:600}}>Wakil Wali Kota beserta Istri</span>}
            {ev.submittedBy&&<span style={{fontSize:12,color:"#94A3B8"}}>· Diajukan: {getNamaByUsername(ev.submittedBy)}</span>}
          </div>
          {/* Naskah sambutan */}
          <TombolNaskah ev={ev} varian="baris" jarak={{marginBottom:12}}/>
          {/* Catatan recall */}
          {ev._kabagRecall&&<div style={{background:"#FEF2F2",border:"1.5px solid #FECACA",borderRadius:9,padding:"9px 12px",marginBottom:10,fontSize:12,color:"#991B1B",fontWeight:600}}>
  ↩ Jadwal ini ditarik Kabag — periksa, edit, atau ajukan ulang
  {ev.catatanKabag&&<div style={{marginTop:6,padding:"6px 10px",background:"white",borderRadius:7,border:"1px solid #FECACA",fontSize:12,color:"#7C2D12",fontWeight:500,lineHeight:1.5}}>
    <div style={{fontWeight:700,marginBottom:2}}>📝 Alasan Kabag menarik (perlu ditindaklanjuti):</div>{ev.catatanKabag}
  </div>}
</div>}
          {/* Riwayat alur (audit) */}
          <div style={{marginBottom:10}}><AuditTimeline ev={ev}/></div>
        </div>
        {/* Zona aksi — selalu terlihat */}
        <div style={{padding:"0 18px 16px"}}>
          <div style={{height:1,background:"#F1F5F9",margin:"10px 0"}}/>
          {!bolehMemutus(user,ev)?<div style={{background:"#FFFBEB",border:"1.5px solid #FCD34D",borderRadius:9,padding:"10px 13px",fontSize:12,color:"#78350F",lineHeight:1.6}}>
            🛡️ Jadwal ini Anda sendiri yang mengajukan. Selama bertindak sebagai PLH, pengajuan dan pemeriksaan tidak boleh berada pada satu orang. Mintakan kepada Kabag — beliau dapat mengambil alih tahap ini.
          </div>:<>
          <DaftarPeriksa ev={ev} tahap={isKasubbag?"kasubbag":"kabag"} events={events}
            onBerubah={v=>setP(ev.id,v)}/>
          <LocalTextarea evId={ev.id} placeholder="Catatan (wajib diisi bila mengembalikan ke staf)..." rows={2} onCommit={(id,v)=>setRT(p=>({...p,[id]:v}))}/>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button onClick={()=>askConfirm("Kembalikan untuk Diperbaiki?","Jadwal dikembalikan ke Admin RK dengan catatan di atas. Admin RK dapat mengedit ulang dan mengajukan kembali — tidak perlu input dari awal.",()=>{upd(ev.id,{alur:"ditolak",catatanTolak:rejectTexts[ev.id]||"Perlu perbaikan",_requiresEdit:true});showT("Dikembalikan ke Admin RK untuk diperbaiki","warn");const _ur=loadUsers().find(u=>u.username===ev.submittedBy);if(_ur?.noWA)sendWA({to:_ur.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,event:"rejected",catatanTolak:rejectTexts[ev.id]||"",submittedBy:getNamaByUsername(ev.submittedBy)});sendPush({targetUser:ev.submittedBy,title:"↩ Jadwal Perlu Diperbaiki",body:ev.namaAcara+": "+(rejectTexts[ev.id]||"Perlu diperbaiki"),url:"/",tag:"rejected-"+ev.id});},"Ya, Kembalikan","#92400E")}
              style={{flex:1,padding:"10px 14px",borderRadius:10,border:"1.5px solid #D97706",background:"#FFFBEB",color:"#92400E",cursor:"pointer",fontSize:12,fontWeight:700}}>
              ↩ Kembalikan untuk Diperbaiki
            </button>
            {isKasubbag&&<button disabled={busyId===ev.id||!periksa[ev.id]?.siap} onClick={()=>askConfirm(
              "Verifikasi & Teruskan ke Kabag?",
              "Jadwal '"+ev.namaAcara+"' akan diteruskan ke "+kabagSingkat()+" untuk persetujuan akhir. Pastikan dokumen undangan, lokasi, dan pakaian sudah benar — Anda tetap bisa menarik kembali sebelum Kabag memproses.",
              ()=>{
                if(busyId===ev.id)return;setBusy(ev.id);
                upd(ev.id,{alur:"menunggu_kabag",_kabagRecall:false,_periksa:periksa[ev.id]?.ringkasan});showT("Diteruskan ke Kabag ✓","ok");
                loadUsers().filter(u=>u.role==="kabag"&&u.noWA).forEach(u=>sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"kasubbag_approve"}));
                sendPush({targetRole:"kabag",title:"✅ Menunggu Persetujuan Anda",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"approve-"+ev.id});
                setTimeout(()=>setBusy(null),1500);
              },
              "Ya, Teruskan","#0A1628"
            )}
              style={{flex:2,padding:"10px 14px",borderRadius:10,border:"none",background:(busyId===ev.id||!periksa[ev.id]?.siap)?"#94A3B8":"#0A1628",color:"white",cursor:busyId===ev.id?"default":"pointer",fontSize:12,fontWeight:800,opacity:busyId===ev.id?0.7:1}}>
              {busyId===ev.id?"Memproses…":periksa[ev.id]?.siap?"✅ Verifikasi & Teruskan ke Kabag →":"Lengkapi daftar periksa di atas"}
            </button>}
            {!isKasubbag&&<button disabled={busyId===ev.id||!periksa[ev.id]?.siap} onClick={()=>askConfirm(
              "Setujui & Tayangkan ke Pimpinan?",
              "Jadwal '"+ev.namaAcara+"' akan langsung TAYANG di dashboard Wali Kota / Wakil. Ajudan menerima notifikasi aplikasi (dan WhatsApp bila acaranya hari ini/besok). Pastikan data sudah benar — Anda masih bisa menarik kembali dari menu 'Riwayat Terkini'.",
              ()=>{
                if(busyId===ev.id)return;setBusy(ev.id);
                upd(ev.id,{alur:"disetujui",_periksa:periksa[ev.id]?.ringkasan});showT("Jadwal disetujui & tayang!","ok");
                sendPush({targetUser:ev.submittedBy,title:"✅ Jadwal Disetujui",body:ev.namaAcara+" sudah dipublikasi",url:"/",tag:"approved-"+ev.id});
                kabarLapangan(ev,"disetujui");
                setTimeout(()=>setBusy(null),1500);
              },
              "Ya, Tayangkan Sekarang","#059669"
            )}
              style={{flex:2,padding:"10px 14px",borderRadius:10,border:"none",background:(busyId===ev.id||!periksa[ev.id]?.siap)?"#94A3B8":"#059669",color:"white",cursor:busyId===ev.id?"default":"pointer",fontSize:13,fontWeight:800,opacity:busyId===ev.id?0.7:1}}>
              {busyId===ev.id?"Memproses…":periksa[ev.id]?.siap?"✅ Setujui & Publikasi":"Lengkapi daftar periksa di atas"}
            </button>}
          </div>
          </>}
        </div>
      </div>;
    })}
    {/* ── Usulan perubahan jadwal terbit ── */}
    {usulanUbah.length>0&&<>
      <div style={{fontSize:13,fontWeight:800,color:NAVY,marginTop:18,marginBottom:4}}>
        ✏️ Usulan Perubahan Jadwal Terbit ({usulanUbah.length})
      </div>
      <div style={{fontSize:12,color:"#64748b",marginBottom:10,lineHeight:1.55}}>
        Jadwal ini <b>tetap tayang dengan data lama</b> selama usulannya belum diputus.
      </div>
      {usulanUbah.map(ev=>
        <div key={"u"+ev.id} id={"ev-"+ev.id} style={{background:"white",borderRadius:14,marginBottom:12,border:"2px solid #BFDBFE",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
          <div style={{background:"#EFF6FF",padding:"10px 14px",borderBottom:"1px solid #BFDBFE"}}>
            <div style={{fontSize:13,fontWeight:800,color:"#1D4ED8"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B",marginTop:2}}>🕐 {fmtJamWita(ev)} · 📅 {fmt(ev.tanggal)}</div>
            <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>Diusulkan oleh: {getNamaByUsername(ev.usulanEditOleh||ev.submittedBy)}</div>
            <UmurUsulan ev={ev}/><TandaUrgensi ev={ev} jenis="usulan"/>
          </div>
          <div style={{padding:"12px 14px"}}>
            {isKasubbag
              ?<UsulanEditKasubbag ev={ev} upd={upd} showT={showT} askConfirm={askConfirm} rejectTexts={rejectTexts} setRT={setRT} user={user}/>
              :<UsulanEditKabag    ev={ev} upd={upd} showT={showT} askConfirm={askConfirm} rejectTexts={rejectTexts} setRT={setRT} user={user}/>}
          </div>
        </div>
      )}
    </>}

    {/* ── Permintaan pembatalan jadwal terbit ── */}
    {permintaanBatal.length>0&&<>
      <div style={{fontSize:13,fontWeight:800,color:"#B91C1C",marginTop:18,marginBottom:10}}>
        🚫 Permintaan Pembatalan Jadwal ({permintaanBatal.length})
      </div>
      {permintaanBatal.map(ev=>
        <div key={"b"+ev.id} id={"ev-"+ev.id} style={{background:"white",borderRadius:14,marginBottom:12,border:"2px solid #FECDD3",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
          <div style={{background:"#FFF1F2",padding:"10px 14px",borderBottom:"1px solid #FECDD3"}}>
            <div style={{fontSize:13,fontWeight:800,color:"#B91C1C"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B",marginTop:2}}>🕐 {fmtJamWita(ev)} · 📅 {fmt(ev.tanggal)}</div>
            <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>Diajukan oleh: {getNamaByUsername(ev.submittedBy)}</div>
          </div>
          <div style={{padding:"12px 14px"}}>
            <KeputusanBatal ev={ev} tahap={tahap} upd={upd} showT={showT} askConfirm={askConfirm}
              batalkanJadwal={batalkanJadwal} rejectTexts={rejectTexts} setRT={setRT} user={user}/>
          </div>
        </div>
      )}
    </>}

    {/* ── Pantau: usulan yang belum sampai ke meja Kabag ── */}
    {usulanTahapSebelum.length>0&&<>
      <div style={{fontSize:13,fontWeight:800,color:"#475569",marginTop:18,marginBottom:4}}>
        👁️ Masih di Kasubbag Protokol ({usulanTahapSebelum.length})
      </div>
      <div style={{fontSize:12,color:"#94A3B8",marginBottom:10,lineHeight:1.55}}>
        Ditampilkan agar Anda mengetahui apa yang sedang berjalan. <b>Belum dapat diputus</b> —
        keputusan Anda tersedia setelah Kasubbag Protokol meneruskannya.
      </div>
      {usulanTahapSebelum.map(ev=>
        <UsulanPantau key={"p"+ev.id} ev={ev} labelTahap={"tinjauan "+sebutKasubbagProtokol()}/>
      )}
    </>}

    {recent.length>0&&<><div style={{fontSize:13,fontWeight:700,color:"#64748b",marginTop:8,marginBottom:10}}>Riwayat Terkini</div>
    {recent.map(ev=><div key={ev.id} style={{background:"#f8fafc",borderRadius:10,padding:"10px 14px",marginBottom:8}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <span style={{fontSize:14}}>{ev.alur==="disetujui"?"✅":"❌"}</span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:12,fontWeight:600,color:"#0F2040",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
          <div style={{fontSize:12,color:"#94a3b8"}}>{fmt(ev.tanggal)} · {ev.alur==="disetujui"?"Disetujui":"Ditolak"}</div>
        </div>
      </div>
      {!isKasubbag&&ev.alur==="disetujui"&&<div style={{marginTop:8,display:"flex",gap:6,alignItems:"center"}}>
        <textarea placeholder="Catatan perbaikan..." value={rejectTexts[ev.id+"_recall"]||""} onChange={e=>setRT(p=>({...p,[ev.id+"_recall"]:e.target.value}))} rows={1} style={{flex:1,padding:"6px 10px",borderRadius:7,border:"1.5px solid #fde68a",fontSize:13,resize:"none",boxSizing:"border-box"}}/>
        <button onClick={()=>askConfirm("Tarik dari Publikasi?","Jadwal akan DITARIK dari tampilan publik dan dikembalikan ke Kasubbag untuk diperbaiki. Jadwal TIDAK dihapus — bisa diajukan ulang setelah revisi.",()=>{upd(ev.id,{alur:"menunggu_kasubbag",catatanKabag:rejectTexts[ev.id+"_recall"]||"Perlu perbaikan",_kabagRecall:true,alurEdit:null,usulanEdit:null,alasanEdit:""});showT("Jadwal ditarik — dikembalikan ke Kasubbag","warn");kabarDitarik(ev,rejectTexts[ev.id+"_recall"]||"");},"Ya, Tarik","#f59e0b")} style={{padding:"6px 12px",borderRadius:7,border:"1.5px solid #f59e0b",background:"white",color:"#b45309",cursor:"pointer",fontSize:13,fontWeight:700,whiteSpace:"nowrap"}}>↩ Tarik dari Publikasi</button>
      </div>}
      {isKasubbag&&ev.alur==="menunggu_kasubbag"&&ev.catatanKabag&&<div style={{marginTop:6,padding:"5px 10px",background:ev._kabagRecall?"#FEF2F2":"#fffbeb",borderRadius:7,fontSize:13,color:ev._kabagRecall?"#991B1B":"#b45309",border:"1px solid "+(ev._kabagRecall?"#FECACA":"#fde68a"),fontWeight:600}}>{ev._kabagRecall?"↩ Alasan Kabag menarik (perlu ditindaklanjuti): ":"📝 Catatan Kabag (perlu ditindaklanjuti): "}{ev.catatanKabag}</div>}
    </div>)}</>}
  </div>;
}

// ==================== IMPORT USERS TAB ====================
function ImportUsersTab({users,onDaftar,showT}){
  const NAVY="#0A1628";
  const[preview,setPreview]=React.useState([]);
  const[loading,setLoading]=React.useState(false);
  const[done,setDone]=React.useState(null);
  const ROLES=[...PERAN_PETUGAS,"admin_rk","kasubbag_protokol","kasubbag_komdokpim","kabag","ajudan_walikota","ajudan_wakilwalikota","timkom","walikota","wakilwalikota","mitra_kerja","walpri","sespri_walikota","sespri_wakilwalikota","sekretaris_sekda"];
  const parseCSV=(text)=>{
    const lines=text.trim().split('\n').filter(Boolean);
    if(lines.length<2)return[];
    const header=lines[0].split(',').map(h=>h.trim().toLowerCase().replace(/[^a-z]/g,''));
    const colIdx={nama:header.findIndex(h=>h.includes('nama')),nip:header.findIndex(h=>h.includes('nip')||h.includes('username')),jabatan:header.findIndex(h=>h.includes('jabatan')||h.includes('jabat')),wa:header.findIndex(h=>h.includes('wa')||h.includes('hp')||h.includes('telp'))};
    return lines.slice(1).map(line=>{const cols=line.split(',').map(c=>c.trim().replace(/^"|"$/g,''));return{nama:colIdx.nama>=0?cols[colIdx.nama]:'',nip:colIdx.nip>=0?cols[colIdx.nip]:'',jabatan:colIdx.jabatan>=0?cols[colIdx.jabatan]:'',noWA:colIdx.wa>=0?cols[colIdx.wa]:'',role:'staf'};}).filter(r=>r.nama);
  };
  const loadXLSX=(file)=>{
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload=()=>{
        const r=new FileReader();
        r.onload=e=>{
          try{const wb=XLSX.read(e.target.result,{type:'binary'});const ws=wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_csv(ws);resolve(parseCSV(rows));}catch(err){reject(err);}
        };
        r.readAsBinaryString(file);
      };
      s.onerror=reject;
      if(!window.XLSX)document.head.appendChild(s);else{const r=new FileReader();r.onload=e=>{try{const wb=XLSX.read(e.target.result,{type:'binary'});const ws=wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_csv(ws);resolve(parseCSV(rows));}catch(err){reject(err);}};r.readAsBinaryString(file);}
    });
  };
  const handleFile=async(e)=>{
    const file=e.target.files[0];if(!file)return;
    setLoading(true);
    try{
      let rows;
      if(file.name.endsWith('.csv')){const text=await file.text();rows=parseCSV(text);}
      else{rows=await loadXLSX(file);}
      setPreview(rows);setDone(null);
    }catch(err){showT("Gagal baca file: "+err.message,"err");}
    setLoading(false);
  };
  const doImport=async()=>{
    setLoading(true);
    const toAdd=preview.filter(r=>r.nama&&r.nip&&!users.find(u=>u.username===r.nip.toLowerCase()));
    try{
      const d=await mintaPeladen("akun_impor",{isi:{baris:toAdd.map(r=>({username:r.nip,nama:r.nama,jabatan:r.jabatan,noWA:r.noWA,role:r.role}))},tunggu:55000});
      onDaftar(d.daftar);setDone(d.dibuat);
      showT(`${d.dibuat.length} pengguna berhasil diimport ✓`);
    }catch(e){showT("Import gagal: "+e.message,"error");}
    setLoading(false);
  };
  const teksSandi=()=>done.map(d=>d.nama+" | "+d.username+" | "+d.sandi).join("\n");
  return <div>
    <div style={{fontSize:13,color:"#64748b",marginBottom:12}}>Upload file Excel (.xlsx, .xls) atau CSV dengan kolom: Nama, NIP, Jabatan, No WA. Tiap akun mendapat password awal yang berbeda; daftarnya tampil sekali sesudah import.</div>
    <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} style={{marginBottom:12,width:"100%"}}/>
    {loading&&<div style={{textAlign:"center",padding:16,color:"#64748b"}}>Memproses...</div>}
    {preview.length>0&&!done&&<>
      <div style={{fontSize:12,fontWeight:700,color:NAVY,marginBottom:8}}>{preview.length} baris ditemukan</div>
      <div style={{overflowX:"auto",marginBottom:12}}>
        <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
          <thead><tr style={{background:"#f1f5f9"}}><th style={{padding:"6px 8px",textAlign:"left"}}>Nama</th><th style={{padding:"6px 8px",textAlign:"left"}}>NIP/Username</th><th style={{padding:"6px 8px",textAlign:"left"}}>Jabatan</th><th style={{padding:"6px 8px",textAlign:"left"}}>Role</th></tr></thead>
          <tbody>{preview.map((r,i)=><tr key={i} style={{borderBottom:"1px solid #f1f5f9"}}>
            <td style={{padding:"6px 8px"}}>{r.nama}</td>
            <td style={{padding:"6px 8px",color:users.find(u=>u.username===r.nip.toLowerCase())?"#ef4444":"#16a34a"}}>{r.nip}{users.find(u=>u.username===r.nip.toLowerCase())&&" (sudah ada)"}</td>
            <td style={{padding:"6px 8px"}}>{r.jabatan}</td>
            <td style={{padding:"4px 8px"}}><select value={r.role} onChange={e=>setPreview(p=>p.map((x,j)=>j===i?{...x,role:e.target.value}:x))} style={{fontSize:13,padding:"3px 6px",borderRadius:6,border:"1px solid #e2e8f0"}}>{ROLES.map(ro=><option key={ro}>{ro}</option>)}</select></td>
          </tr>)}</tbody>
        </table>
      </div>
      <button onClick={doImport} disabled={loading} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontWeight:700,fontSize:13}}>Import {preview.filter(r=>!users.find(u=>u.username===r.nip.toLowerCase())).length} Pengguna Baru</button>
    </>}
    {done&&<div style={{background:"#f0fdf4",borderRadius:10,padding:"12px 16px",color:"#166534",fontSize:13}}>
      <div style={{fontWeight:700,marginBottom:6}}>✅ Import selesai. Salin password awal ini sekarang; tidak akan ditampilkan lagi.</div>
      {done.map(d=><div key={d.username} style={{padding:"3px 0",overflowWrap:"anywhere"}}>{d.nama} · {d.username} · <b style={{fontFamily:"monospace"}}>{d.sandi}</b></div>)}
      {done.length>0&&<button onClick={()=>navigator.clipboard.writeText(teksSandi()).then(()=>showT("Daftar disalin ✓")).catch(()=>showT("Gagal menyalin","error"))} style={{marginTop:8,width:"100%",padding:"10px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontWeight:700,fontSize:13}}>Salin daftar</button>}
    </div>}
  </div>;
}

// ==================== MITRA KERJA VIEW ====================
function MitraKerjaView({events,isMobile}){
  const NAVY="#0A1628",GOLD="#C9A84C";
  const fmt=t=>new Date(t).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const fmtShort=t=>new Date(t).toLocaleDateString("id-ID",{day:"numeric",month:"short"});
  const todayStr=()=>new Date().toLocaleDateString("id-ID",{timeZone:"Asia/Makassar"}).split("/").reverse().map((v,i)=>i===1?v.padStart(2,"0"):v.padStart(2,"0")).join("-");
  const today=new Date().toISOString().slice(0,10);

  const [filter,setFilter]=React.useState("upcoming");
  const [search,setSearch]=React.useState("");
  const [expandedMitraId,setExpandedMitra]=React.useState(null);
  useHoldRefresh(expandedMitraId!=null);

  const visible=events
    .filter(e=>e.alur==="disetujui")
    .filter(e=>{
      if(filter==="today")return e.tanggal===today;
      if(filter==="upcoming")return e.tanggal>=today;
      return true;
    })
    .filter(e=>!search||e.namaAcara?.toLowerCase().includes(search.toLowerCase())||e.penyelenggara?.toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>urutAcara(a,b));

  const hadir=(ev)=>{
    const list=[];
    if((ev.untukPimpinan||[]).includes("walikota")){
      if(ev.statusWK==="diwakilkan")list.push("Wali Kota (diwakili "+( ev.perwakilanWK||"…")+")"+(ev.besertaIstriWK?" & Istri":""));
      else if(ev.delegasiKeWWK)list.push("Wali Kota → Delegasi ke Wakil WK");
      else list.push("Wali Kota"+(ev.besertaIstriWK?" & Istri":""));
    }
    if((ev.untukPimpinan||[]).includes("wakilwalikota")){
      if(ev.statusWWK==="diwakilkan")list.push("Wakil WK (diwakili "+(ev.perwakilanWWK||"…")+")"+(ev.besertaIstriWWK?" & Istri":""));
      else list.push("Wakil Wali Kota"+(ev.besertaIstriWWK?" & Istri":""));
    }
    if(ev.delegasiKeWWK&&!(ev.untukPimpinan||[]).includes("wakilwalikota"))list.push("Wakil Wali Kota (delegasi)");
    return list;
  };

  const tim=(ev)=>(ev.personil||[]).map(un=>{
    const u=loadUsers().find(x=>x.username===un);
    return u?.nama||un;
  });

  return <div style={{maxWidth:720,margin:"0 auto",padding:isMobile?"12px 8px":"20px 0"}}>
    {/* Search & filter bar */}
    <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
      <input value={search} onChange={e=>setSearch(e.target.value)}
        placeholder="🔍 Cari nama acara atau penyelenggara…"
        style={{flex:1,minWidth:180,padding:"10px 14px",borderRadius:10,border:"1.5px solid #e2e8f0",fontSize:13,outline:"none"}}/>
      {["upcoming","today","all"].map(f=>(
        <button key={f} onClick={()=>setFilter(f)}
          style={{padding:"9px 14px",borderRadius:10,border:"1.5px solid "+(filter===f?NAVY:"#e2e8f0"),
            background:filter===f?NAVY:"white",color:filter===f?"white":"#475569",
            cursor:"pointer",fontSize:12,fontWeight:700}}>
          {f==="upcoming"?"Mendatang":f==="today"?"Hari Ini":"Semua"}
        </button>
      ))}
    </div>

    {visible.length===0&&<div style={{textAlign:"center",padding:"60px 24px",background:"white",borderRadius:16,boxShadow:"0 2px 12px rgba(0,0,0,0.06)"}}>
      <div style={{fontSize:42,marginBottom:10}}>📭</div>
      <div style={{fontSize:15,fontWeight:700,color:"#334155"}}>Tidak ada agenda ditemukan</div>
      <div style={{fontSize:12,color:"#94A3B8",marginTop:4}}>Coba ubah filter atau kata kunci pencarian</div>
    </div>}

    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      {visible.map(ev=>{
        const hadirList=hadir(ev);
        const timList=tim(ev);
        const isToday=ev.tanggal===today;
        const expM=expandedMitraId===ev.id;
        return <div key={ev.id} style={{background:"white",borderRadius:14,overflow:"hidden",
          boxShadow:expM?"0 4px 20px rgba(10,22,40,0.13)":"0 2px 12px rgba(0,0,0,0.07)",
          border:"1.5px solid "+(isToday?"#93C5FD":expM?"#93C5FD":"#F1F5F9"),transition:"all 0.2s"}}>
          {isToday&&<div style={{height:3,background:"linear-gradient(90deg,"+NAVY+",#3B82F6)"}}/>}
          {/* Header kartu — klik untuk expand */}
          <div onClick={()=>setExpandedMitra(expM?null:ev.id)} style={{padding:"14px 16px",cursor:"pointer",userSelect:"none"}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
              <div style={{background:isToday?"#EFF6FF":"#F8FAFC",border:"1px solid "+(isToday?"#BFDBFE":"#E2E8F0"),
                borderRadius:8,padding:"4px 10px",fontSize:13,fontWeight:700,color:isToday?"#1D4ED8":"#64748B",whiteSpace:"nowrap"}}>
                {isToday?"🔵 HARI INI":fmtShort(ev.tanggal)}
              </div>
              <div style={{fontSize:12,color:"#64748B",fontWeight:600}}>⏰ {fmtJamWita(ev)}</div>
              {ev.jenisKegiatan&&<div style={{fontSize:12,padding:"2px 7px",borderRadius:6,background:"#F1F5F9",color:"#64748B",fontWeight:600}}>{ev.jenisKegiatan}</div>}
              <span style={{marginLeft:"auto",fontSize:13,color:"#94A3B8"}}>{expM?"▲":"▼"}</span>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:NAVY,marginBottom:4,lineHeight:1.3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:10,fontSize:12,color:"#64748B"}}>
              {ev.penyelenggara&&<span>🏢 {ev.penyelenggara}</span>}
              {ev.lokasi&&<span>📍 {ev.lokasi}</span>}
            </div>
          </div>
          {/* Detail — expand saat diklik */}
          {expM&&<div style={{borderTop:"1px solid #F1F5F9",padding:"12px 16px",background:"#FAFBFF"}}>
            {hadirList.length>0&&<div style={{background:"#F0F9FF",borderRadius:9,padding:"8px 12px",marginBottom:8}}>
              <div style={{fontSize:12,fontWeight:700,color:"#0369A1",marginBottom:4,textTransform:"uppercase",letterSpacing:0.8}}>Pimpinan yang Hadir</div>
              {hadirList.map((h,i)=><div key={i} style={{fontSize:12,color:"#0C4A6E",fontWeight:600,display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:14}}>👤</span>{h}
              </div>)}
            </div>}
            {timList.length>0&&<div style={{background:"#F0FDF4",borderRadius:9,padding:"8px 12px",marginBottom:8}}>
              <div style={{fontSize:12,fontWeight:700,color:"#15803D",marginBottom:4,textTransform:"uppercase",letterSpacing:0.8}}>Tim Bertugas ({timList.length} orang)</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                {timList.map((n,i)=><span key={i} style={{fontSize:13,padding:"3px 8px",borderRadius:8,background:"#DCFCE7",color:"#166534",fontWeight:600}}>🟢 {n}</span>)}
              </div>
            </div>}
            {[{l:"Pakaian",v:ev.pakaian},{l:"Catatan",v:ev.catatan},{l:"Kontak",v:ev.kontak}].filter(f=>f.v).map(f=>(
              <div key={f.l} style={{display:"flex",gap:8,padding:"4px 0",fontSize:12,alignItems:"center",flexWrap:"wrap"}}>
                <span style={{minWidth:70,flexShrink:0,color:"#94A3B8",fontWeight:600}}>{f.l}</span>
                <span style={{color:"#1E293B",flex:"1 1 120px",minWidth:0,overflowWrap:"anywhere"}}>{f.v}</span>
                {f.l==="Kontak"&&<KontakActions kontak={ev.kontak}/>}
              </div>
            ))}
            {timList.length===0&&hadirList.length===0&&<div style={{fontSize:13,color:"#CBD5E1",fontStyle:"italic",marginBottom:8}}>Belum ada data kehadiran & penugasan</div>}
            {(ev.undanganFile||ev.sambutanFile)&&<div style={{display:"flex",gap:6,marginTop:10,flexWrap:"wrap"}}>
              {ev.undanganFile&&<TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara}
                style={{display:"flex",alignItems:"center",gap:5,padding:"7px 12px",borderRadius:8,background:"#EFF6FF",border:"1.5px solid #BFDBFE",color:"#1D4ED8",fontSize:12,fontWeight:700}}>
                📄 Undangan</TombolBerkas>}
              <TombolNaskah ev={ev} varian="chip"/>
            </div>}
          </div>}
        </div>;
      })}
    </div>
  </div>;
}

// ==================== ADMIN MODAL ====================
function AdminModal({onClose, showT, events, updAndSync, tabAwal}) {
  useTombolKembali(onClose);
  const [users, setUsers] = React.useState(loadUsers);
  const [tabA, setTabA] = React.useState(tabAwal || "users");
  const [pendRegs, setPendRegs] = React.useState(() => loadPendingRegs());
  
  // 1. STATE PINDAHAN (Agar layar tidak blank saat klik tab Pendaftaran)
  const [approveRoles, setApproveRoles] = React.useState({});
  

  // Daftar pendaftaran dari peladen; salinan tanpa sandi di perangkat hanya
  // untuk angka di menu.
  const refreshPendRegs = async () => {
    if (!SUPA_OK) return setPendRegs(loadPendingRegs());
    try { const { daftar } = await mintaPeladen("akun_pendaftaran"); savePendingRegs(daftar); setPendRegs(daftar); }
    catch (e) { console.warn("Pendaftaran:", e.message); }
  };
  const terimaDaftar = d => { saveUsers(d); setUsers(loadUsers()); };

  React.useEffect(() => {
    refreshPendRegs();
    const iv = setInterval(() => { if (!document.hidden) refreshPendRegs(); }, 60000);
    const onStorage = () => refreshPendRegs();
    window.addEventListener("storage", onStorage);
    return () => { clearInterval(iv); window.removeEventListener("storage", onStorage); };
  }, []);

  React.useEffect(() => { if(tabA === "pendaftaran") refreshPendRegs(); }, [tabA]);

  const [editUser, setEditUser] = React.useState(null);
  const [newUser, setNewUser] = React.useState({username: "", password: "", nama: "", jabatan: "", role: "staf", noWA: ""});
  const [err, setErr] = React.useState("");
  const jalankan = async (op, isi) => {
    if (!SUPA_OK) { setErr("Pengelolaan akun memerlukan sambungan ke basis data."); return null; }
    try { const d = await mintaPeladen(op, { isi }); if (d.daftar) terimaDaftar(d.daftar); return d; }
    catch (e) { setErr(e.message); showT(e.message, "error"); return null; }
  };

  const doAdd = async () => {
    setErr("");
    if (!newUser.username || !newUser.password || !newUser.nama) return setErr("Username, password & nama wajib.");
    if (newUser.role === "superadmin") return setErr("Peran superadmin hanya dapat diberikan dari konsol superadmin.");
    const { password, ...isi } = newUser;
    if (!(await jalankan("akun_simpan", { ...isi, sandi: password, baru: true }))) return;
    setNewUser({username: "", password: "", nama: "", jabatan: "", role: "staf", noWA: ""});
    showT("Pengguna ditambahkan ✓");
  };

  const doDelete = async un => {
    if (users.find(u => u.username === un)?.role === "superadmin") return setErr("Akun superadmin hanya dapat dikelola dari konsol superadmin.");
    if (await jalankan("akun_hapus", { username: un })) showT("Pengguna dihapus");
  };

  const doSaveEdit = async () => {
    setErr("");
    if (!editUser.nama) return setErr("Nama wajib.");
    const lama = users.find(u => u.username === editUser.username) || {};
    if (editUser.role === "superadmin" || lama.role === "superadmin")
      return setErr("Akun dan peran superadmin hanya dapat dikelola dari konsol superadmin.");
    // Hanya yang diubah yang dikirim, supaya tidak menimpa perubahan dari perangkat lain.
    const isi = { username: editUser.username };
    for (const k of ["nama", "jabatan", "noWA", "email", "role"]) if ((editUser[k] || "") !== (lama[k] || "")) isi[k] = editUser[k] || "";
    if (editUser._newPw) isi.sandi = editUser._newPw;
    const d = await jalankan("akun_simpan", isi);
    if (!d) return;
    if (d.token) simpanTokenSesi(editUser.username, d.token, d.ttl_ms);
    setEditUser(null);
    showT("Data disimpan ✓");
  };

  const doApprove = async (r) => {
    const chosenRole = approveRoles[r.id] === "superadmin" ? "staf" : (approveRoles[r.id] || "staf");
    if (!(await jalankan("akun_setujui", { id: r.id, role: chosenRole }))) return;
    refreshPendRegs();
    showT("Akun " + r.username + " diaktifkan sebagai " + (ALL_ROLE_DEFS.find(x => x.key === chosenRole)?.label || "Staf") + " ✓");
  };
  const doTolak = async (r) => {
    if (!(await jalankan("akun_tolak", { id: r.id }))) return;
    refreshPendRegs();
    showT("Permohonan ditolak", "warn");
  };

  const inp = {width: "100%", padding: "9px 11px", borderRadius: 8, border: "1.5px solid #e2e8f0", fontSize: 13, background: "white", color: "#1e293b"};

  return (
    <div style={{position: "fixed", inset: 0, zIndex: 8200, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16}}>
      <div style={{background: "white", borderRadius: 16, width: "100%", maxWidth: 560, maxHeight: "90vh", display: "flex", flexDirection: "column"}}>
        <div style={{padding: "16px 20px 0", borderBottom: "1px solid #f1f5f9", flexShrink: 0}}>
          <div style={{display: "flex", alignItems: "center", gap: 10, marginBottom: 12}}>
            <div style={{flex: 1, fontSize: 16, fontWeight: 700, color: "#0A1628"}}>Panel Admin</div>
            <button onClick={onClose} style={{background: "#f1f5f9", border: "none", borderRadius: 7, padding: "6px 10px", cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#64748b"}}>Tutup</button>
          </div>
          
          {/* 4. MENU RESPONSIVE (Mencegah menu ngumpet) */}
          <div style={{display: "flex", gap: 5, flexWrap: "wrap", paddingBottom: "10px"}}>
            {[{k: "users", l: "Pengguna"}, {k: "pendaftaran", l: "Pendaftaran" + (pendRegs.length > 0 ? " (" + pendRegs.length + ")" : "")}, {k: "add", l: "Tambah"}, {k: "ruangan", l: "🏛️ Peninjau Permohonan"}, {k: "naskah", l: "✍️ Pengesah Naskah"}, {k: "pw", l: "Reset PW"}, {k: "import", l: "Import"}, {k: "export", l: "📦 Backup"}].map(t => (
              <button key={t.k} onClick={() => { setTabA(t.k); setErr(""); }} style={{padding: "8px 12px", border: "none", background: tabA === t.k ? "#0A1628" : "#f1f5f9", color: tabA === t.k ? "white" : (t.k === "pendaftaran" && pendRegs.length > 0 ? "#DC2626" : "#64748b"), borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: "pointer", whiteSpace: "nowrap"}}>{t.l}</button>
            ))}
          </div>
        </div>
        
        <div style={{flex: 1, overflowY: "auto", padding: "16px 20px 20px"}}>
          {err && <div style={{background: "#fee2e2", borderRadius: 8, padding: "9px 12px", marginBottom: 12, fontSize: 13, color: "#991b1b"}}>{err}</div>}
          
          {tabA === "users" && (
            <>
              {users.map(u => (
                <div key={u.username} style={{display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 10, marginBottom: 7, border: "1.5px solid #e2e8f0", background: "#f8fafc"}}>
                  <div style={{flex: 1, minWidth: 0}}>
                    <div style={{fontSize: 13, fontWeight: 700, color: "#1e293b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{u.nama}</div>
                    <div style={{fontSize: 13, color: "#64748b"}}>{u.username} | {ALL_ROLE_DEFS.find(r => r.key === u.role)?.label || u.role}</div>
                  </div>
                  {u.role === "superadmin"
                    ? <span style={{fontSize: 12, color: "#64748b", fontStyle: "italic"}}>Dikelola dari konsol superadmin</span>
                    : <>
                  <button onClick={() => setEditUser({...u, _newPw: ""})} style={{padding: "5px 10px", borderRadius: 7, border: "1.5px solid #0A1628", background: "white", color: "#0A1628", cursor: "pointer", fontSize: 13, fontWeight: 700}}>Edit</button>
                  <button onClick={() => doDelete(u.username)} style={{padding: "5px 10px", borderRadius: 7, border: "1.5px solid #fca5a5", background: "white", color: "#ef4444", cursor: "pointer", fontSize: 13, fontWeight: 700}}>Hapus</button>
                    </>}
                </div>
              ))}
              {/* ── Form Edit User ── */}
              {editUser && (
                <div style={{
                  marginTop: 12, padding: "14px 16px",
                  background: "#F0F6FF", borderRadius: 12,
                  border: "2px solid #3B82F6",
                }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#1D4ED8", marginBottom: 12 }}>
                    ✏️ Edit Pengguna: {editUser.username}
                  </div>

                  {[
                    { k: "nama",    l: "Nama Lengkap *" },
                    { k: "jabatan", l: "Jabatan" },
                    { k: "noWA",    l: "No WhatsApp (62xxx)" },
                  ].map(f => (
                    <div key={f.k} style={{ marginBottom: 10 }}>
                      <label style={{ display: "block", fontSize: 13, color: "#475569", fontWeight: 600, marginBottom: 3 }}>
                        {f.l}
                      </label>
                      <input
                        value={editUser[f.k] || ""}
                        onChange={e => setEditUser(p => ({ ...p, [f.k]: e.target.value }))}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1.5px solid #BFDBFE", fontSize: 13, background: "white", color: "#1e293b", boxSizing: "border-box" }}
                      />
                    </div>
                  ))}

                  <div style={{ marginBottom: 10 }}>
                    <label style={{ display: "block", fontSize: 13, color: "#475569", fontWeight: 600, marginBottom: 3 }}>
                      Role / Hak Akses
                    </label>
                    <select
                      value={editUser.role || "staf"}
                      onChange={e => setEditUser(p => ({ ...p, role: e.target.value }))}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1.5px solid #BFDBFE", fontSize: 13, background: "white", color: "#1e293b", WebkitAppearance: "none", boxSizing: "border-box" }}
                    >
                      {peranPanel(editUser.role).map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
                    </select>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: "block", fontSize: 13, color: "#475569", fontWeight: 600, marginBottom: 3 }}>
                      Password Baru <span style={{ color: "#94A3B8", fontWeight: 400 }}>(kosongkan jika tidak ingin mengganti)</span>
                    </label>
                    <input
                      type="password"
                      value={editUser._newPw || ""}
                      onChange={e => setEditUser(p => ({ ...p, _newPw: e.target.value }))}
                      placeholder="Isi untuk ganti password"
                      style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1.5px solid #BFDBFE", fontSize: 13, background: "white", color: "#1e293b", boxSizing: "border-box" }}
                    />
                  </div>

                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={doSaveEdit}
                      style={{ flex: 2, padding: "10px", borderRadius: 9, border: "none", background: "#1D4ED8", color: "white", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                    >
                      💾 Simpan Perubahan
                    </button>
                    <button
                      onClick={() => { setEditUser(null); setErr(""); }}
                      style={{ flex: 1, padding: "10px", borderRadius: 9, border: "1.5px solid #CBD5E1", background: "white", color: "#64748B", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {tabA === "add" && (
             <>
             {[{k: "username", l: "Username *"}, {k: "nama", l: "Nama Lengkap *"}, {k: "jabatan", l: "Jabatan"}].map(f => (
               <div key={f.k} style={{marginBottom: 10}}><label style={{display: "block", fontSize: 12, color: "#64748b", fontWeight: 600, marginBottom: 3}}>{f.l}</label><input value={newUser[f.k] || ""} onChange={e => setNewUser(p => ({...p, [f.k]: e.target.value}))} autoCapitalize="none" style={inp}/></div>
             ))}
             <div style={{marginBottom: 10}}><label style={{display: "block", fontSize: 12, color: "#64748b", fontWeight: 600, marginBottom: 3}}>Password *</label><input type="password" value={newUser.password || ""} onChange={e => setNewUser(p => ({...p, password: e.target.value}))} style={inp}/></div>
             <div style={{marginBottom: 16}}><label style={{display: "block", fontSize: 12, color: "#64748b", fontWeight: 600, marginBottom: 3}}>Role / Hak Akses</label><select value={newUser.role} onChange={e => setNewUser(p => ({...p, role: e.target.value}))} style={{...inp, WebkitAppearance: "none"}}>{peranPanel(null).map(r => <option key={r.key} value={r.key}>{r.label}</option>)}</select></div>
             <button onClick={doAdd} style={{width: "100%", padding: "12px", borderRadius: 10, border: "none", background: "#0A1628", color: "white", cursor: "pointer", fontSize: 14, fontWeight: 700}}>Tambahkan Pengguna</button>
           </>
          )}

          {tabA === "pendaftaran" && (
            <div>
              {pendRegs.length === 0 ? (
                <div style={{textAlign: "center", padding: "30px 10px", color: "#94a3b8"}}><div style={{fontSize: 36, marginBottom: 8}}>📭</div><div style={{fontWeight: 700}}>Tidak ada permohonan</div></div>
              ) : pendRegs.map(r => (
                <div key={r.id} style={{background: "#FAFAFA", borderRadius: 10, border: "1.5px solid #E2E8F0", marginBottom: 12, padding: "12px 14px"}}>
                  <div style={{marginBottom: 10}}>
                    <div style={{fontWeight: 800, color: "#0A1628", fontSize: 14}}>{r.nama}</div>
                    <div style={{fontSize: 13, color: "#64748B", marginTop: 2}}>{r.jabatan}</div>
                    <div style={{fontSize: 13, color: "#94A3B8", marginTop: 1}}>@{r.username}{r.noWA ? " · " + r.noWA : ""}</div>
                    {r.alasan && <div style={{fontSize: 13, color: "#475569", fontStyle: "italic", marginTop: 5, background: "#F0F4FF", borderRadius: 6, padding: "5px 8px", lineHeight: 1.5}}>💬 {r.alasan}</div>}
                  </div>
                  <div style={{background: "#FFFBEB", border: "1.5px solid #FDE68A", borderRadius: 9, padding: "10px 12px", marginBottom: 10}}>
                    <div style={{fontSize: 13, fontWeight: 700, color: "#92400E", marginBottom: 6}}>⚙️ Tetapkan Role / Hak Akses</div>
                    <select value={approveRoles[r.id] || "staf"} onChange={e => setApproveRoles(p => ({...p, [r.id]: e.target.value}))} style={{width: "100%", padding: "8px 10px", borderRadius: 8, border: "1.5px solid #FCD34D", fontSize: 13, fontWeight: 600, color: "#0A1628", background: "white", outline: "none", WebkitAppearance: "none"}}>
                      {peranPanel(null).map(rd => <option key={rd.key} value={rd.key}>{rd.label}</option>)}
                    </select>
                  </div>
                  <div style={{display: "flex", gap: 8}}>
                    <button onClick={() => doApprove(r)} style={{flex: 2, padding: "9px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#059669,#047857)", color: "white", cursor: "pointer", fontSize: 12, fontWeight: 700}}>✓ Setujui & Aktifkan</button>
                    <button onClick={() => doTolak(r)} style={{flex: 1, padding: "9px", borderRadius: 9, border: "1.5px solid #FECACA", background: "white", color: "#EF4444", cursor: "pointer", fontSize: 12, fontWeight: 700}}>✕ Tolak</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tabA === "ruangan" && <RoomManagement user={getPenggunaSesi()} isMobile={false}/>}
          {tabA === "naskah" && <PengesahNaskah showT={showT}/>}

          {tabA === "pw" && <div style={{background: "#fef3c7", borderRadius: 10, padding: "12px 14px", fontSize: 13, color: "#92400e"}}>Untuk reset password pengguna, gunakan tab <b>Pengguna</b> lalu klik Edit pada akun yang bersangkutan, dan isi bagian Password Baru.</div>}
          
          {tabA === "import" && <ImportUsersTab users={users} onDaftar={terimaDaftar} showT={showT}/>}

          {tabA === "export" && (
            <div>
              {/* TOMBOL BACKUP JSON */}
              <button onClick={() => {/* Logika export JSON biarkan seperti sebelumnya */ showT("Gunakan backup database jika perlu", "ok"); }} style={{ width: "100%", padding: "12px", borderRadius: 10, border: "1.5px solid #0A1628", background: "white", color: "#0A1628", cursor: "pointer", fontSize: 13, fontWeight: 700, marginBottom: 24 }}>Unduh Backup Lokal (JSON)</button>

              <div style={{ marginTop: 14 }}><ArsipDrive ambil={sesiFetch}/></div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ==================== FORM UNDANGAN UPLOAD (inline, for FormView) ====================
function FormUndanganUpload({onFile,compact,label}){
  const ref=useRef();
  const[load,setLoad]=useState(false);
  const handle=f=>{
    if(!f)return;
    if(!f.type.match(/pdf|image/)){globalToast("Hanya file PDF atau gambar yang didukung.");return;}
    if(f.size>15*1024*1024){globalToast("Ukuran file maksimal 15MB.");return;}
    setLoad(true);
    const reader=new FileReader();
    reader.onload=e=>{onFile(f,f.name,e.target.result);setLoad(false);};
    reader.onerror=()=>setLoad(false);
    reader.readAsDataURL(f);
  };
  if(compact){
    return <div style={{flex:1}}>
      <input ref={ref} type="file" accept="application/pdf,image/*"
        onChange={e=>{handle(e.target.files[0]);e.target.value="";}}
        style={{display:"none"}}/>
      <button type="button" onClick={()=>ref.current.click()} disabled={load}
        style={{width:"100%",padding:"7px",borderRadius:8,border:"1.5px solid #0284c7",
          background:"white",color:"#0284c7",cursor:load?"default":"pointer",fontSize:12,fontWeight:700}}>
        {load?"Memuat...":(label||"📎 Upload")}
      </button>
    </div>;
  }
  return(
    <div style={{background:"#f8fafc",borderRadius:10,padding:11,border:"1.5px dashed #7dd3fc"}}>
      <input ref={ref} type="file" accept="application/pdf,image/*"
        onChange={e=>{handle(e.target.files[0]);e.target.value="";}}
        style={{display:"none"}}/>
      <button type="button" onClick={()=>ref.current.click()} disabled={load}
        style={{width:"100%",padding:"11px",borderRadius:8,border:"1.5px dashed #0284c7",
          background:load?"#f1f5f9":"white",color:"#0284c7",
          cursor:load?"default":"pointer",fontSize:13,fontWeight:700,
          display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
        <span style={{fontSize:16}}>📎</span>
        {load?"Memuat...":"Upload PDF / Foto Undangan"}
      </button>
    </div>
  );
}

// ==================== FORM VIEW (top-level - prevents re-mount on every keystroke) ====================

// ═══════════════════════════════════════════════════════
// PENUGASAN PERSONIL MODAL
// ═══════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════
// EVALUASI PASCA KEGIATAN MODAL
// ═══════════════════════════════════════════════════════
const EVAL_KOMDOK=[
  "Pengambilan foto/video menangkap momen penting",
  "Koordinasi dengan tim protokol terkait momen penting",
  "Kesiapan peralatan dokumentasi & komunikasi",
  "Kecepatan penyiapan bahan publikasi pasca kegiatan",
  "Kelayakan hasil dokumentasi untuk publikasi pimpinan",
];

/** Pemberitahuan bahwa isian yang belum dikirim dipulihkan. */
function PitaDraf({at,teks,onKosong}){
  return(
    <div role="status" style={{display:"flex",alignItems:"center",gap:10,background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:10,padding:"9px 12px",marginBottom:14}}>
      <div style={{flex:1,minWidth:0,fontSize:13,color:"#1E3A8A",lineHeight:1.45}}>
        <b>{teks}</b><div style={{fontSize:12,color:"#475569"}}>Tersimpan {waktuDraf(at)} WITA di perangkat ini</div>
      </div>
      <button type="button" onClick={onKosong} style={{flexShrink:0,minHeight:40,padding:"0 12px",borderRadius:9,border:"1.5px solid #93C5FD",background:"white",color:"#1D4ED8",cursor:"pointer",fontSize:12.5,fontWeight:700}}>Mulai ulang</button>
    </div>
  );
}

function EvaluasiModal({ev, onClose, onSave, currentUser}){
  useTombolKembali(onClose);
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";
  // Kasubbag gabungan (Bagian Umum) mengisi butir protokol, dasar IKU 2.
  const isKominfo=["timkom","kasubbag_komdokpim"].includes(currentUser.role);
  const pertanyaan=EVAL_KOMDOK;
  const tipeTugas=isKominfo?"Komdok":"Protokol";

  // Load existing eval jika ada
  const existing=(ev.evaluasi||{})[currentUser.username]||{};
  // Jawaban yang belum dikirim disimpan di perangkat, jadi menutup formulir tidak menghapusnya.
  const kunciDraf=kunciDrafEvaluasi(currentUser.username,ev.id);
  const awalDraf=String(existing.savedAt||"");
  const[draf,setDraf]=React.useState(()=>bacaDraf(kunciDraf,awalDraf));
  const skorAwal=()=>Object.fromEntries(pertanyaan.map((_,i)=>[i, existing["s"+i]!==undefined?existing["s"+i]:60]));
  const[scores,setScores]=React.useState(()=>draf?.isi.scores||skorAwal());
  // Petugas protokol menjawab fakta, bukan angka, dan tanpa jawaban bawaan.
  const faktaAwal=()=>existing.submitted?faktaEvaluasi(existing):{};
  const[fakta,setFakta]=React.useState(()=>draf?.isi.fakta||faktaAwal());
  const[galat,setGalat]=React.useState("");
  const[catatan,setCatatan]=React.useState(draf?draf.isi.catatan||"":existing.catatan||"");
  const[submitted,setSubmitted]=React.useState(!!existing.submitted);
  const jawabanTersimpan=React.useRef(JSON.stringify([scores,fakta,catatan]));
  React.useEffect(()=>{
    const kini=JSON.stringify([scores,fakta,catatan]);
    if(kini===jawabanTersimpan.current)return;
    jawabanTersimpan.current=kini;
    tulisDraf(kunciDraf,{scores,fakta,catatan},awalDraf);
  },[scores,fakta,catatan]); // eslint-disable-line react-hooks/exhaustive-deps
  const mulaiUlang=()=>{
    const s=skorAwal(),f=faktaAwal(),c=existing.catatan||"";
    jawabanTersimpan.current=JSON.stringify([s,f,c]);
    setScores(s);setFakta(f);setCatatan(c);setGalat("");setDraf(null);hapusDraf(kunciDraf);
  };

  const scoreLabel=(v)=>{
    if(v<=20)return{text:"Sangat Kurang",color:"#dc2626"};
    if(v<=40)return{text:"Kurang",color:"#ea580c"};
    if(v<=60)return{text:"Cukup",color:"#d97706"};
    if(v<=80)return{text:"Baik",color:"#16a34a"};
    return{text:"Sangat Baik",color:"#0d6b4f"};
  };

  const avgScore=Math.round(Object.values(scores).reduce((a,b)=>a+b,0)/pertanyaan.length);
  const avgLabel=scoreLabel(avgScore);

  const handleSave=()=>{
    const g=isKominfo?null:galatFakta(fakta,catatan);
    setGalat(g||"");
    if(g)return;
    const entry={...(isKominfo?Object.fromEntries(Object.entries(scores).map(([i,v])=>["s"+i,v])):{fakta}),catatan,submitted:true,tipe:tipeTugas,savedAt:new Date().toISOString()};
    onSave(entry);
    hapusDraf(kunciDraf);setDraf(null);
    setSubmitted(true);
  };

  const inp={width:"100%",padding:"10px 12px",borderRadius:10,border:"1.5px solid #e2e8f0",fontSize:14,outline:"none",background:"#f8fafc",resize:"vertical"};

  return(
    <div data-draf="" style={{position:"fixed",inset:0,zIndex:3100,background:"rgba(0,0,0,0.6)",backdropFilter:"blur(4px)",display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{background:"white",borderRadius:"20px 20px 0 0",width:"100%",maxWidth:600,maxHeight:"94vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 -8px 40px rgba(0,0,0,0.25)"}}>

        {/* Header */}
        <div style={{background:"linear-gradient(135deg,"+NAVY+",#1B4080)",padding:"18px 20px 14px",flexShrink:0}}>
          <div style={{width:36,height:4,background:"rgba(255,255,255,0.3)",borderRadius:4,margin:"0 auto 14px"}}/>
          <div style={{color:GOLD,fontSize:13,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase",marginBottom:4}}>Evaluasi Pasca Kegiatan · {tipeTugas}</div>
          <div style={{color:"white",fontSize:16,fontWeight:800,lineHeight:1.3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
          <div style={{color:"rgba(255,255,255,0.6)",fontSize:12,marginTop:3}}>{ev.tanggal} · {fmtJamWita(ev)}</div>
        </div>

        {/* Info header */}
        <div style={{background:"#f8fafc",padding:"10px 16px",borderBottom:"1px solid #e2e8f0",display:"flex",gap:16,flexShrink:0}}>
          <div><div style={{fontSize:12,color:"#94a3b8",fontWeight:700,letterSpacing:1,textTransform:"uppercase"}}>Nama</div><div style={{fontSize:13,fontWeight:700,color:NAVY}}>{currentUser.nama}</div></div>
          <div><div style={{fontSize:12,color:"#94a3b8",fontWeight:700,letterSpacing:1,textTransform:"uppercase"}}>Jabatan</div><div style={{fontSize:13,fontWeight:700,color:NAVY}}>{currentUser.jabatan}</div></div>
          {isKominfo&&avgScore>0&&<div style={{marginLeft:"auto",textAlign:"right"}}>
            <div style={{fontSize:12,color:"#94a3b8",fontWeight:700,letterSpacing:1,textTransform:"uppercase"}}>Rata-rata</div>
            <div style={{fontSize:20,fontWeight:900,color:avgLabel.color}}>{avgScore}<span style={{fontSize:13,fontWeight:500}}>&nbsp;{"/"}100</span></div>
          </div>}
        </div>

        <div style={{overflowY:"auto",flex:1,padding:"16px"}}>
          {submitted&&<div style={{background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:10,padding:"10px 14px",marginBottom:14,display:"flex",gap:8,alignItems:"center",fontSize:13,color:"#166534",fontWeight:600}}>
            <span>✅</span> Evaluasi sudah dikirim. Anda masih bisa mengedit dan mengirim ulang.
          </div>}

          {draf&&<PitaDraf at={draf.at} teks="Jawaban Anda sebelumnya dipulihkan. Belum dikirim." onKosong={mulaiUlang}/>}
          {!isKominfo&&<FaktaKegiatan jawab={fakta} onJawab={(k,v)=>{setFakta(p=>({...p,[k]:v}));setGalat("");}}/>}
          {/* Pertanyaan slider */}
          {isKominfo&&<div style={{display:"flex",flexDirection:"column",gap:18}}>
            {pertanyaan.map((q,i)=>{
              const v=scores[i];
              const lbl=scoreLabel(v);
              return(
                <div key={i} style={{background:"#fafbff",borderRadius:12,padding:"14px",border:"1px solid #e8edf4"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10,gap:8}}>
                    <div style={{fontSize:12,color:"#334155",fontWeight:600,lineHeight:1.5,flex:1}}>
                      <span style={{color:GOLD,fontWeight:800,marginRight:6}}>{i+1}.</span>{q}
                    </div>
                    <div style={{textAlign:"center",flexShrink:0,minWidth:64}}>
                      <div style={{fontSize:22,fontWeight:900,color:lbl.color,lineHeight:1}}>{v}</div>
                      <div style={{fontSize:12,color:lbl.color,fontWeight:700}}>{lbl.text}</div>
                    </div>
                  </div>
                  {/* Slider */}
                  <div style={{position:"relative",height:36,display:"flex",alignItems:"center"}}>
                    <style>{`
                      .eval-slider-${i}{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:8px;outline:none;cursor:pointer;}
                      .eval-slider-${i}::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:${lbl.color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);cursor:pointer;}
                      .eval-slider-${i}::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:${lbl.color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);cursor:pointer;}
                    `}</style>
                    <input type="range" min={0} max={100} step={20}
                      value={v}
                      onChange={e=>setScores(p=>({...p,[i]:Number(e.target.value)}))}
                      className={"eval-slider-"+i}
                      style={{background:`linear-gradient(to right, ${lbl.color} ${v}%, #e2e8f0 ${v}%)`}}
                    />
                  </div>
                  {/* Tick marks */}
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:3}}>
                    {[0,20,40,60,80,100].map(n=><span key={n} style={{fontSize:12,color:v===n?lbl.color:"#cbd5e1",fontWeight:v===n?800:400,transition:"color 0.2s"}}>{n}</span>)}
                  </div>
                </div>
              );
            })}
          </div>}

          {/* Catatan */}
          <div style={{marginTop:16,marginBottom:4}}>
            <label htmlFor="catatan-evaluasi" style={{display:"block",fontSize:12,color:"#475569",fontWeight:700,marginBottom:6,letterSpacing:0.5}}>{!isKominfo&&Object.values(fakta).includes("luar")?"CATATAN (wajib: apa yang di luar kendali protokol)":"CATATAN / SARAN (Opsional)"}</label>
            <textarea id="catatan-evaluasi" value={catatan} onChange={e=>{setCatatan(e.target.value);setGalat("");}} rows={3} placeholder="Catatan penting terkait pelaksanaan acara, kendala, atau saran perbaikan..." style={inp}/>
          </div>
        </div>

        {galat&&<div role="alert" style={{padding:"10px 16px 0",fontSize:13,fontWeight:700,color:"#B91C1C",background:"white"}}>{galat}</div>}
        {/* Footer */}
        <div style={{padding:"12px 16px",borderTop:"1px solid #e2e8f0",display:"flex",gap:8,flexShrink:0,background:"white"}}>
          <button onClick={onClose} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #e2e8f0",background:"white",color:"#64748b",cursor:"pointer",fontSize:13,fontWeight:600}}>Tutup</button>
          <button onClick={handleSave} style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:"linear-gradient(135deg,"+NAVY+",#1B4080)",color:"white",cursor:"pointer",fontSize:14,fontWeight:800}}>
            {submitted?"✓ Kirim Ulang Evaluasi":"Kirim Evaluasi"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PenugasanModal({ev, onClose, onSave, currentUser, allUsers, allEvents}){
  useTombolKembali(onClose);
  // Guard: penugasan hanya boleh untuk jadwal yang sudah disetujui
  if(ev && ev.alur !== "disetujui") return(
    <div style={{position:"fixed",inset:0,zIndex:9500,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(10,22,40,0.6)",padding:16}}>
      <div style={{background:"white",borderRadius:18,padding:"28px 24px",maxWidth:340,width:"100%",textAlign:"center"}}>
        <div style={{fontSize:36,marginBottom:12}}>🔒</div>
        <div style={{fontSize:16,fontWeight:800,color:"#0A1628",marginBottom:8}}>Belum Bisa Ditugaskan</div>
        <div style={{fontSize:13,color:"#64748B",marginBottom:20}}>Penugasan personil hanya dapat dilakukan setelah jadwal <strong>disetujui & dipublikasi</strong> oleh Kepala Bagian.</div>
        <button onClick={onClose} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:"#0A1628",color:"white",cursor:"pointer",fontSize:14,fontWeight:700}}>Mengerti</button>
      </div>
    </div>
  );
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";

  // Peran EFEKTIF, bukan peran asli: PLH menugaskan personil atas nama jabatan
  // yang diampunya. Dengan peran asli, staf pengampu jatuh ke daftar cadangan
  // yang salah dan Timkom pengampu Kasubbag Komdokpim hanya melihat rekannya
  // sendiri.
  const peranPenugas=peranEfektif(currentUser);
  // Hanya staf, admin_rk, kasubbag, timkom yang bisa ditugaskan
  const eligibleForAssigner=ASSIGN_ROLES[peranPenugas]||[...PERAN_PETUGAS,"admin_rk","timkom"];
  // Kasubbag — termasuk yang dijabat PLH — bisa menugaskan diri sendiri juga
  const isKasubbag=["kasubbag_protokol","kasubbag_komdokpim"].includes(peranPenugas);
  const candidates=allUsers.filter(u=>eligibleForAssigner.includes(u.role)||(isKasubbag&&u.username===currentUser.username));

  const[selected,setSelected]=React.useState(ev.personil||[]);
  const[catatan,setCatatan]=React.useState(ev.catatanPenugasan||"");
  // Penembusan aturan akhir pekan: terbuka hanya setelah alasan tertulis diisi.
  // Tanpa alasan yang tercatat, penembusan tidak berbeda dari tidak ada aturan.
  const[bukaTembus,setBukaTembus]=React.useState(false);
  const[alasanTembus,setAlasanTembus]=React.useState("");
  const tertahan=pramuTertahan(ev);
  const tembusSah=!!alasanTembus.trim();
  const terkunci=(u)=>tertahan&&u.role==="pramu_tamu"&&!tembusSah;

  // Cek konflik jadwal untuk satu personil (dalam 2 jam)
  function getConflicts(username){
    const evDate=tglAcara(ev);
    return allEvents.filter(e=>
      e.id!==ev.id &&
      e.alur==="disetujui" &&
      (e.personil||[]).includes(username)
    ).filter(e=>{
      const d=tglAcara(e);
      return Math.abs(d-evDate)<90*60*1000; // dalam 90 menit
    });
  }

  // Cek deadline 12 jam
  const evDateTime=tglAcara(ev);
  const now=new Date();
  const hoursLeft=(evDateTime-now)/(1000*60*60);
  const past12h=hoursLeft<12;

  const toggle=(username)=>{
    setSelected(p=>p.includes(username)?p.filter(x=>x!==username):[...p,username]);
  };

  const inp={width:"100%",padding:"10px 12px",borderRadius:10,border:"1.5px solid #e2e8f0",fontSize:14,outline:"none",background:"#f8fafc",resize:"vertical"};

  return(
    <div style={{position:"fixed",inset:0,zIndex:3000,background:"rgba(0,0,0,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{background:"white",borderRadius:"20px 20px 0 0",width:"100%",maxWidth:600,maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 -8px 40px rgba(0,0,0,0.2)"}}>
        {/* Header */}
        <div style={{background:"linear-gradient(135deg,"+NAVY+",#1B4080)",padding:"18px 20px 14px",flexShrink:0}}>
          <div style={{width:36,height:4,background:"rgba(255,255,255,0.3)",borderRadius:4,margin:"0 auto 14px"}}/>
          <div style={{color:GOLD,fontSize:13,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase",marginBottom:4}}>Penugasan Personil</div>
          <div style={{color:"white",fontSize:16,fontWeight:800,lineHeight:1.3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
          <div style={{color:"rgba(255,255,255,0.6)",fontSize:12,marginTop:4}}>{ev.tanggal} · {fmtJamWita(ev)} · {ev.lokasi||"-"}</div>
        </div>

        {/* Warning 12 jam */}
        {past12h&&<div style={{background:"#fff7ed",padding:"9px 16px",borderBottom:"1px solid #fed7aa",display:"flex",gap:8,alignItems:"center",fontSize:12,color:"#9a3412"}}>
          <span>⚠️</span><span><strong>Kurang dari 12 jam</strong> sebelum acara. Penugasan sebaiknya diselesaikan segera.</span>
        </div>}

        <div style={{overflowY:"auto",flex:1,padding:"16px"}}>
          {/* List kandidat */}
          <div style={{marginBottom:14}}>
            <div style={{fontSize:12,color:"#475569",fontWeight:700,marginBottom:8,letterSpacing:0.5}}>PILIH PERSONIL BERTUGAS</div>
            <div style={{display:"flex",flexDirection:"column",gap:6}}>
              {candidates.map(u=>{
                const conflicts=getConflicts(u.username);
                const isMe=u.username===currentUser.username;
                const checked=selected.includes(u.username);
                const kunci=terkunci(u);
                return(
                  <div key={u.username} onClick={()=>{ if(!kunci) toggle(u.username); }}
                    style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:10,border:"1.5px solid "+(kunci?"#FCD34D":checked?"#0A1628":"#e2e8f0"),background:kunci?"#FFFBEB":checked?"#EEF2FF":"#fafafa",opacity:kunci?0.7:1,cursor:kunci?"not-allowed":"pointer",transition:"all 0.15s"}}>
                    <div style={{width:22,height:22,borderRadius:6,border:"2px solid "+(checked?NAVY:"#cbd5e1"),background:checked?NAVY:"white",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.15s"}}>
                      {checked&&<span style={{color:"white",fontSize:13,lineHeight:1}}>✓</span>}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:13,fontWeight:700,color:NAVY,display:"flex",alignItems:"center",gap:6}}>
                        {u.nama}{isMe&&<span style={{fontSize:12,background:"#dbeafe",color:"#1d4ed8",borderRadius:4,padding:"1px 6px",fontWeight:600}}>Saya</span>}
                      </div>
                      <div style={{fontSize:13,color:"#64748b"}}>{u.jabatan}</div>
                      {kunci&&<div style={{fontSize:12,color:"#B45309",marginTop:2,fontWeight:600}}>
                        🔒 Akhir pekan — hanya untuk audiensi tamu
                      </div>}
                    </div>
                    {conflicts.length>0&&<div style={{fontSize:12,background:"#fef2f2",border:"1px solid #fecaca",color:"#dc2626",borderRadius:6,padding:"2px 8px",fontWeight:700,flexShrink:0}}>
                      ⚡ {conflicts.length} acara berdekatan
                    </div>}
                  </div>
                );
              })}
              {candidates.length===0&&<div style={{textAlign:"center",color:"#94a3b8",fontSize:13,padding:20}}>Belum ada akun staf terdaftar</div>}
            </div>
          </div>

          {/* Catatan penugasan */}
          <div style={{marginBottom:16}}>
            <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:700,marginBottom:6}}>CATATAN UNTUK PERSONIL</label>
            <textarea value={catatan} onChange={e=>setCatatan(e.target.value)} rows={3} placeholder="Catatan khusus, persiapan, atau arahan untuk personil bertugas..." style={inp}/>
          </div>

          {/* Summary terpilih */}
          {selected.length>0&&<div style={{background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:10,padding:"10px 12px",marginBottom:16}}>
            <div style={{fontSize:13,color:"#166534",fontWeight:700,marginBottom:6}}>✓ {selected.length} PERSONIL DITUGASKAN</div>
            {selected.map(un=>{
              const u=candidates.find(x=>x.username===un);
              const cf=getConflicts(un);
              return <div key={un} style={{fontSize:12,color:"#15803d",display:"flex",justifyContent:"space-between"}}>
                <span>• {u?.nama||un}</span>
                {cf.length>0&&<span style={{color:"#dc2626",fontWeight:600}}>⚡ berdekatan dengan {cf.length} acara</span>}
              </div>;
            })}
          </div>}
        </div>

          {tertahan&&<div style={{margin:"0 16px 14px",background:"#FFFBEB",border:"1.5px solid #FCD34D",
            borderRadius:11,padding:"11px 13px"}}>
            <div style={{fontSize:12.5,color:"#78350F",lineHeight:1.6,fontWeight:600}}>
              🔒 Jadwal ini jatuh pada akhir pekan dan bukan audiensi tamu, sehingga Pramu Tamu tidak dapat ditugaskan.
            </div>
            {!bukaTembus
              ? <button onClick={()=>setBukaTembus(true)}
                  style={{marginTop:9,padding:"7px 13px",borderRadius:8,border:"1.5px solid #B45309",
                    background:"white",color:"#B45309",cursor:"pointer",fontSize:12.5,fontWeight:700}}>
                  Tetap tugaskan dengan alasan
                </button>
              : <div style={{marginTop:9}}>
                  <textarea value={alasanTembus} onChange={e=>setAlasanTembus(e.target.value)} rows={2}
                    placeholder="Alasan menugaskan Pramu Tamu di akhir pekan — tercatat pada jejak audit"
                    style={{width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #FCD34D",
                      fontSize:13,boxSizing:"border-box",resize:"vertical",outline:"none"}}/>
                  <div style={{fontSize:11.5,color:tembusSah?"#0D6B4F":"#92400E",marginTop:5,fontWeight:600}}>
                    {tembusSah ? "✓ Pramu Tamu sudah dapat dipilih" : "Alasan wajib diisi sebelum dapat dipilih"}
                  </div>
                </div>}
          </div>}
        {/* Footer */}
        <div style={{padding:"12px 16px",borderTop:"1px solid #e2e8f0",display:"flex",gap:8,flexShrink:0}}>
          <button onClick={onClose} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #e2e8f0",background:"white",color:"#64748b",cursor:"pointer",fontSize:13,fontWeight:600}}>Batal</button>
          <button onClick={()=>onSave(selected,catatan,tembusSah?alasanTembus.trim():"")} style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:14,fontWeight:800}}>
            Simpan Penugasan ({selected.length})
          </button>
        </div>
      </div>
    </div>
  );
}

function FormView({form,setForm,editId,usulanMode=false,isMobile,onSubmit,onCancel,onOpenAI,onUndanganUpload,showT,canUploadUndangan=false,drafPulih=null,onKosongkanDraf,user=null,tersimpan=null}){
  const todayMin=new Date().toISOString().split("T")[0];
  // Batas 180 hari ke depan agar jadwal pimpinan tidak bisa diinput untuk jangka terlalu jauh
  const maxMax=new Date(Date.now()+180*86400000).toISOString().split("T")[0];
const fld=(k,l,type="text",full=false)=>(
  <div key={k} style={{marginBottom:12,gridColumn:full?"1 / -1":"auto"}}>
    <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>{l}</label>
    <input
      type={type}
      value={form[k]||""}
      onChange={e=>setForm(p=>({...p,[k]:e.target.value}))}
      {...(type==="date"&&k==="tanggal"?{min:todayMin,max:maxMax}:{})}
      style={{width:"100%",padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",
        color:"#1e293b",background:"white",fontSize:14,boxSizing:"border-box"}}
    />
      {k==="tanggal"&&<div style={{marginTop:4,fontSize:12,color:form.tanggal?"#0B2545":"#94A3B8",fontWeight:form.tanggal?700:500}}>
        {form.tanggal
          ? <>📅 {getHari(form.tanggal)}, {fmt(form.tanggal)}</>
          : <>Format: DD/MM/YYYY — minimum hari ini, maksimum 180 hari ke depan</>}
      </div>}
    </div>
  );
  const QUICK_TIMES=["07:00","08:00","09:00","10:00","13:00","14:00","15:00","16:00"];
  const JENIS_COLORS={Sambutan:{bg:"#fdf4ff",a:"#9333ea"},Pengarahan:{bg:"#eff6ff",a:"#2563eb"},Menghadiri:{bg:"#f0fdf4",a:"#16a34a"}};
  const NAVY2="#0B2545",GOLD2="#C9A84C";
  const [wizStep, setWizStep] = React.useState(editId?2:1);
  // Jam selesai opsional, tapi bila diisi harus lebih besar dari jam mulai.
  const jamSelesaiSalah = !!(form.jam && form.jamSelesai && toMin(form.jamSelesai)<=toMin(form.jam));
  const step1Valid = form.tanggal && form.jam && form.namaAcara && form.untukPimpinan.length>0 && !jamSelesaiSalah;
  // Zona waktu acara. Jadwal lama tanpa `zona` = WITA. Bila lokasi menyebut
  // kota di zona lain, sarankan menggantinya — insiden Oktober 2026: acara
  // di Jakarta (WIB) terinput dan tampil sebagai WITA.
  const zonaForm=zonaAcara(form);
  const saranZona=tebakZonaLokasi(form.lokasi);
  const blokSaranZona=saranZona&&saranZona!==zonaForm?(
    <div data-saran-zona style={{marginTop:6,padding:"8px 10px",borderRadius:9,background:"#FFFBEB",border:"1px solid #FCD34D",fontSize:12.5,color:"#92400E",display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
      <span style={{flex:1,minWidth:180}}>⚠ Lokasi tampaknya di zona <b>{saranZona}</b>, sedangkan jam diisi dalam <b>{zonaForm}</b>. Pastikan sesuai undangan.</span>
      <button type="button" onClick={()=>setForm(p=>({...p,zona:saranZona}))} style={{padding:"5px 10px",borderRadius:7,border:"none",background:"#92400E",color:"white",fontWeight:700,fontSize:12,cursor:"pointer"}}>Pakai {saranZona}</button>
    </div>
  ):null;
  // Di bawah kolom lokasi: saran di atas, atau — bila zonanya bukan WITA —
  // pengingat jam setempat dan padanannya, karena kolom jam ada di langkah lain.
  const blokZonaLokasi=blokSaranZona||(zonaForm!=="WITA"&&form.jam?(
    <div data-zona-lokasi style={{marginTop:6,fontSize:12.5,color:"#0B2545",fontWeight:700}}>🕐 {fmtJamDuaZona(form)}</div>
  ):null);

  const StepDot = ({n, label}) => (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
      <div style={{width:28,height:28,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
        fontWeight:800,fontSize:13,
        background:wizStep>=n?NAVY2:"#E2E8F0",
        color:wizStep>=n?"white":"#94A3B8",
        boxShadow:wizStep===n?"0 0 0 3px rgba(11,37,69,0.2)":"none",
        transition:"all 0.2s"}}>
        {wizStep>n?"✓":n}
      </div>
      <div style={{fontSize:12,fontWeight:600,color:wizStep>=n?NAVY2:"#94A3B8",whiteSpace:"nowrap"}}>{label}</div>
    </div>
  );

  // Blok unggah berkas undangan. Sebelumnya hanya dirender di langkah 2
  // wizard jadwal baru, sehingga saat mengedit atau mengajukan usulan
  // perubahan tidak ada satu pun tombol untuk mengganti berkasnya.
  const blokUndangan = canUploadUndangan ? (
        <div style={{marginBottom:16}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:6}}>
            Berkas Undangan <span style={{color:"#94a3b8",fontWeight:400}}>(Opsional)</span>
          </label>
          {form.undanganFile
            ?<div style={{background:"#f0fdf4",borderRadius:10,padding:11,border:"1.5px solid #86efac"}}>
              {form._undanganFromAI&&<div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8,padding:"5px 8px",background:"linear-gradient(90deg,#ede9fe,#ddd6fe)",borderRadius:7,fontSize:13,fontWeight:700,color:"#5b21b6"}}>
                <span>🤖</span> Berkas ini otomatis tersimpan dari AI Auto-Isi
              </div>}
              <div style={{display:"flex",alignItems:"center",gap:8,background:"white",borderRadius:8,padding:"8px 10px",border:"1px solid #bbf7d0",marginBottom:7}}>
                <span style={{fontSize:18,flexShrink:0}}>{form.undanganNama?.match(/\.(jpg|jpeg|png|webp)$/i)?"🖼️":"📄"}</span>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:12,fontWeight:700,color:"#15803d",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{form.undanganNama||"Berkas Undangan"}</div>
                  <div style={{fontSize:12,color:"#64748b",marginTop:1}}>✓ Siap diunggah bersama jadwal</div>
                </div>
              </div>
              <div style={{display:"flex",gap:6}}>
                <FormUndanganUpload label="🔄 Ganti File" compact onFile={(file,name,b64)=>{setForm(p=>({...p,undanganFile:b64,undanganNama:name,_undanganFromAI:false}));}}/>
                <button type="button" onClick={()=>setForm(p=>({...p,undanganFile:null,undanganNama:"",_undanganFromAI:false}))}
                  style={{flex:1,padding:"7px",borderRadius:8,border:"1.5px solid #fca5a5",background:"white",color:"#ef4444",cursor:"pointer",fontSize:12,fontWeight:700}}>
                  Hapus Berkas
                </button>
              </div>
            </div>
            :<FormUndanganUpload onFile={(file,name,b64)=>{setForm(p=>({...p,undanganFile:b64,undanganNama:name,_undanganFromAI:false}));}}/>
          }
    </div>
  ) : null;
  return(
    <div style={{background:"white",borderRadius:12,padding:isMobile?"14px":"24px",
      boxShadow:"0 2px 12px rgba(0,0,0,0.07)",border:"1.5px solid "+GOLD2}}>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
        <h2 style={{margin:0,color:NAVY2,fontSize:isMobile?15:18,fontWeight:800}}>
          {usulanMode?"Ajukan Perubahan Jadwal":(form.terbatas?"🔒 ":"")+(editId?"Edit Jadwal":form.terbatas?"Input Agenda Terbatas":"Input Jadwal Baru")}
        </h2>
        {!editId&&!form.terbatas&&<button type="button" onClick={onOpenAI}
          style={{padding:"8px 14px",borderRadius:9,border:"none",
            background:"linear-gradient(135deg,#6366f1,#8b5cf6)",color:"white",
            cursor:"pointer",fontSize:12,fontWeight:700,display:"flex",alignItems:"center",gap:6,
            boxShadow:"0 4px 14px rgba(99,102,241,0.35)"}}>
          <span style={{fontSize:15}}>&#x1F916;</span>{isMobile?"AI":"AI Auto-Isi"}
        </button>}
      </div>
      {drafPulih&&<PitaDraf at={drafPulih.at} onKosong={()=>{onKosongkanDraf();if(!editId)setWizStep(1);}}
        teks={"Isian Anda sebelumnya dipulihkan."+(drafPulih.berkas?" Berkas undangan perlu dipilih lagi.":"")}/>}

      {/* Wizard steps indicator */}
      {!editId&&<div style={{display:"flex",alignItems:"center",marginBottom:20,gap:0}}>
        <StepDot n={1} label="Pokok"/>
        <div style={{flex:1,height:2,background:wizStep>1?NAVY2:"#E2E8F0",margin:"0 6px",marginBottom:14,transition:"background 0.3s"}}/>
        <StepDot n={2} label="Detail"/>
      </div>}

      {/* ── Langkah 1: Data pokok ── */}
      {(wizStep===1||editId)&&<>
        <div style={{background:"#EFF6FF",borderRadius:10,padding:"10px 14px",marginBottom:16,
          border:"1px solid #BFDBFE",fontSize:12,color:"#1D4ED8",fontWeight:600}}>
          📝 Isi informasi utama — tanggal, jam, nama acara, dan untuk pimpinan yang mana
        </div>
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:"0 20px"}}>
          {fld("tanggal","Tanggal *","date")}
          <div style={{marginBottom:12}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:4}}>
              <label style={{fontSize:12,color:"#475569",fontWeight:600}}>Jam * <span style={{fontSize:12,fontWeight:400,color:"#94a3b8"}}>(waktu setempat, sesuai undangan)</span></label>
              <div role="radiogroup" aria-label="Zona waktu" style={{display:"flex",background:"#F1F5F9",borderRadius:8,padding:2,flexShrink:0}}>
                {DAFTAR_ZONA.map(z=><button key={z} type="button" role="radio" aria-checked={zonaForm===z} onClick={()=>setForm(p=>({...p,zona:z}))}
                  style={{padding:"4px 9px",borderRadius:6,border:"none",cursor:"pointer",fontSize:12,fontWeight:800,
                    background:zonaForm===z?NAVY2:"transparent",color:zonaForm===z?"white":"#64748B"}}>{z}</button>)}
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <input type="time" value={form.jam||""} onChange={e=>setForm(p=>({...p,jam:e.target.value}))}
                style={{flex:1,minWidth:0,padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",
                  color:"#1e293b",background:"white",fontSize:15,fontWeight:700,boxSizing:"border-box"}}/>
              <span style={{fontSize:14,color:"#94a3b8",fontWeight:700,flexShrink:0}}>s.d.</span>
              <input type="time" value={form.jamSelesai||""} onChange={e=>setForm(p=>({...p,jamSelesai:e.target.value}))}
                style={{flex:1,minWidth:0,padding:"10px 12px",borderRadius:9,
                  border:"1.5px solid "+(jamSelesaiSalah?"#FCA5A5":"#e2e8f0"),
                  color:"#1e293b",background:jamSelesaiSalah?"#FFF5F5":"white",fontSize:15,fontWeight:700,boxSizing:"border-box"}}/>
            </div>
            <div style={{fontSize:12,color:jamSelesaiSalah?"#DC2626":"#94a3b8",marginTop:4,fontWeight:jamSelesaiSalah?600:400}}>
              {jamSelesaiSalah?"⚠ Jam selesai harus lebih besar dari jam mulai (acara lintas hari belum didukung)":"Jam selesai opsional — isi bila informasinya sudah ada"}
            </div>
            {zonaForm!=="WITA"&&form.jam&&<div data-padanan-wita style={{fontSize:12.5,color:"#0B2545",marginTop:4,fontWeight:700}}>
              🕐 {fmtJamDuaZona(form)}
            </div>}
            {blokSaranZona}
            <div style={{display:"flex",gap:4,marginTop:6,flexWrap:"wrap"}}>
              {QUICK_TIMES.map(t=>(
                <button key={t} type="button" onClick={()=>setForm(p=>({...p,jam:t}))}
                  style={{padding:"3px 8px",borderRadius:14,
                    border:"1.5px solid "+(form.jam===t?NAVY2:"#e2e8f0"),
                    background:form.jam===t?NAVY2:"white",
                    color:form.jam===t?"white":"#475569",cursor:"pointer",fontSize:12,fontWeight:700}}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          {fld("namaAcara","Nama Acara *","text",true)}
        </div>
        {/* Untuk Pimpinan — di step 1 karena wajib */}
        <div style={{marginBottom:16,padding:form.untukPimpinan.length===0?"10px":"0",borderRadius:10,border:form.untukPimpinan.length===0?"2px solid #FCA5A5":"none",background:form.untukPimpinan.length===0?"#FFF5F5":"transparent",transition:"all 0.2s"}}>
          <label style={{display:"flex",alignItems:"center",gap:6,fontSize:12,fontWeight:700,marginBottom:6,color:form.untukPimpinan.length===0?"#DC2626":"#475569"}}>Untuk Pimpinan&nbsp;{form.untukPimpinan.length===0?<span style={{fontSize:12,background:"#FEE2E2",color:"#DC2626",padding:"1px 6px",borderRadius:4,fontWeight:700}}>wajib dipilih</span>:<span style={{fontSize:12,background:"#DCFCE7",color:"#16a34a",padding:"1px 6px",borderRadius:4,fontWeight:700}}>✓</span>}</label>
          <div style={{display:"flex",gap:10}}>
            {[{key:"walikota",label:"🏛 Wali Kota",istriKey:"besertaIstriWK"},{key:"wakilwalikota",label:"🏛 Wakil Wali Kota",istriKey:"besertaIstriWWK"}].map(p=>{
              const aktif=form.untukPimpinan.includes(p.key);
              return <div key={p.key} style={{flex:1,display:"flex",flexDirection:"column",gap:6}}>
                <label style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,
                  padding:"12px 8px",borderRadius:10,cursor:"pointer",
                  border:aktif?"2px solid "+NAVY2:"2px solid #e2e8f0",
                  background:aktif?"#EBF0FA":"white",
                  fontSize:12,fontWeight:700,color:aktif?NAVY2:"#94a3b8"}}>
                  <input type="checkbox" checked={aktif} style={{display:"none"}}
                    onChange={e=>{const v=e.target.checked?[...form.untukPimpinan,p.key]:form.untukPimpinan.filter(x=>x!==p.key);
                      setForm(prev=>({...prev,untukPimpinan:v,...(!e.target.checked?{[p.istriKey]:false}:{})}));}}/>
                  {aktif?"✓ ":"○ "}{p.label}
                </label>
                {aktif&&<label style={{display:"flex",alignItems:"center",gap:7,padding:"7px 10px",borderRadius:8,cursor:"pointer",
                  border:form[p.istriKey]?"1.5px solid #db2777":"1.5px solid #fce7f3",
                  background:form[p.istriKey]?"#fdf2f8":"#fff9fc",fontSize:13,fontWeight:600,
                  color:form[p.istriKey]?"#be185d":"#f9a8d4"}}>
                  <input type="checkbox" checked={!!form[p.istriKey]} style={{display:"none"}}
                    onChange={e=>setForm(prev=>({...prev,[p.istriKey]:e.target.checked}))}/>
                  <span style={{fontSize:15}}>{form[p.istriKey]?"💑":"👤"}</span>
                  {form[p.istriKey]?"✓ Beserta Istri":"+ Beserta Istri"}
                </label>}
              </div>;
            })}
          </div>
        </div>
        {!editId&&<button type="button" onClick={()=>{if(!step1Valid){globalToast(jamSelesaiSalah?"Jam selesai harus lebih besar dari jam mulai":"Lengkapi dulu: Tanggal, Jam, Nama Acara, dan pilih Pimpinan","warn");return;}setWizStep(2);}}
          style={{width:"100%",padding:"14px",borderRadius:12,border:"none",
            background:step1Valid?"linear-gradient(135deg,"+NAVY2+",#1E3254)":"#E2E8F0",
            color:step1Valid?"white":"#94A3B8",cursor:step1Valid?"pointer":"default",
            fontSize:14,fontWeight:800,marginBottom:8,transition:"all 0.2s"}}>
          Lanjut ke Detail →
        </button>}
        {!editId&&<button type="button" onClick={()=>{if(!step1Valid){globalToast(jamSelesaiSalah?"Jam selesai harus lebih besar dari jam mulai":"Lengkapi dulu field wajib sebelum menyimpan","warn");return;}onSubmit();}}
          style={{width:"100%",padding:"11px",borderRadius:12,border:"1.5px dashed #CBD5E1",
            background:"white",color:"#64748B",cursor:"pointer",fontSize:13,fontWeight:600}}>
          Simpan Draft Cepat (tanpa detail)
        </button>}
      </>}

      {/* ── Langkah 2: Detail opsional ── */}
      {wizStep===2&&!editId&&<>
        <button onClick={()=>setWizStep(1)} style={{display:"flex",alignItems:"center",gap:6,
          background:"none",border:"none",color:"#64748B",cursor:"pointer",fontSize:12,fontWeight:600,marginBottom:14,padding:0}}>
          ← Kembali ke Data Pokok
        </button>
        <div style={{background:"#F0FDF4",borderRadius:10,padding:"10px 14px",marginBottom:16,
          border:"1px solid #BBFAFE",fontSize:12,color:"#065F46",fontWeight:600}}>
          ✅ Data pokok sudah tersimpan. Lengkapi detail berikut — bertanda * wajib diisi
        </div>
        {fld("penyelenggara","Penyelenggara")}
        {fld("kontak","Kontak / Narahubung *")}
        {fld("buktiUndangan","No. Surat / Bukti Undangan")}
        {/* Jenis Kegiatan */}
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Jenis Kegiatan</label>
          <div style={{display:"flex",gap:6}}>
            {["Sambutan","Pengarahan","Menghadiri"].map(j=>(
              <button key={j} type="button" onClick={()=>setForm(p=>({...p,jenisKegiatan:j}))}
                style={{flex:1,padding:"9px 4px",borderRadius:8,
                  border:"1.5px solid "+(form.jenisKegiatan===j?JENIS_COLORS[j].a:"#e2e8f0"),
                  background:form.jenisKegiatan===j?JENIS_COLORS[j].bg:"white",
                  color:form.jenisKegiatan===j?JENIS_COLORS[j].a:"#64748b",
                  cursor:"pointer",fontSize:12,fontWeight:700}}>
                {j}
              </button>
            ))}
          </div>
        </div>
        {/* Pakaian */}
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Pakaian</label>
          <select value={form.pakaian||"PDH"} onChange={e=>setForm(p=>({...p,pakaian:e.target.value}))}
            style={{width:"100%",padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",
              background:"white",color:"#1e293b",fontSize:14,WebkitAppearance:"none",boxSizing:"border-box"}}>
            {PAKAIAN.map(x=><option key={x}>{x}</option>)}
          </select>
          {(form.pakaian==="Lainnya")&&<input type="text" placeholder="Tulis nama pakaian..." value={form.pakaianLainnya||""} onChange={e=>setForm(p=>({...p,pakaianLainnya:e.target.value}))} style={{width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:13,marginTop:6}}/>}
        </div>
        {/* Lokasi */}
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Lokasi Acara</label>
          <div style={{display:"flex",gap:8}}>
            <input type="text" value={form.lokasi||""} onChange={e=>setForm(p=>({...p,lokasi:e.target.value}))}
              placeholder="Nama tempat / alamat"
              style={{flex:1,padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",
                color:"#1e293b",background:"white",fontSize:14,boxSizing:"border-box"}}/>
            {form.lokasi&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(form.lokasi)}
              target="_blank" rel="noopener noreferrer"
              style={{padding:"10px 14px",borderRadius:9,background:"#1a73e8",color:"white",
                textDecoration:"none",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",flexShrink:0}}>Maps</a>}
          </div>
          {blokZonaLokasi}
        </div>
        {/* Catatan */}
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Catatan Penting</label>
          <textarea value={form.catatan||""} onChange={e=>setForm(p=>({...p,catatan:e.target.value}))} rows={2}
            style={{width:"100%",padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",
              color:"#1e293b",resize:"vertical",background:"white",fontSize:14,boxSizing:"border-box"}}/>
        </div>
        {blokUndangan}
        {!usulanMode&&<BlokTerbatas form={form} setForm={setForm} users={loadUsers()} user={user} tersimpan={tersimpan}/>}
        <div style={{display:"flex",gap:10}}>
          <button type="button" onClick={onCancel}
            style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #e2e8f0",
              background:"white",cursor:"pointer",fontSize:13,fontWeight:600,color:"#64748b"}}>
            Batal
          </button>
          <button type="button" onClick={onSubmit}
            style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:NAVY2,
              color:"white",cursor:"pointer",fontSize:13,fontWeight:700}}>
            {editId?"Simpan Perubahan":"Simpan sebagai Draft"}
          </button>
        </div>
      </>}

      {/* Edit mode: tampilkan semua sekaligus + tombol simpan */}
      {editId&&<>
        {fld("penyelenggara","Penyelenggara")}
        {fld("kontak","Kontak / Narahubung *")}
        {fld("buktiUndangan","No. Surat")}
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Jenis Kegiatan</label>
          <div style={{display:"flex",gap:6}}>
            {["Sambutan","Pengarahan","Menghadiri"].map(j=>(
              <button key={j} type="button" onClick={()=>setForm(p=>({...p,jenisKegiatan:j}))}
                style={{flex:1,padding:"9px 4px",borderRadius:8,
                  border:"1.5px solid "+(form.jenisKegiatan===j?JENIS_COLORS[j].a:"#e2e8f0"),
                  background:form.jenisKegiatan===j?JENIS_COLORS[j].bg:"white",
                  color:form.jenisKegiatan===j?JENIS_COLORS[j].a:"#64748b",cursor:"pointer",fontSize:12,fontWeight:700}}>
                {j}
              </button>
            ))}
          </div>
        </div>
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Pakaian</label>
          <select value={form.pakaian||"PDH"} onChange={e=>setForm(p=>({...p,pakaian:e.target.value}))}
            style={{width:"100%",padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",
              background:"white",color:"#1e293b",fontSize:14,WebkitAppearance:"none",boxSizing:"border-box"}}>
            {PAKAIAN.map(x=><option key={x}>{x}</option>)}
          </select>
          {(form.pakaian==="Lainnya")&&<input type="text" placeholder="Tulis nama pakaian..." value={form.pakaianLainnya||""} onChange={e=>setForm(p=>({...p,pakaianLainnya:e.target.value}))} style={{width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:13,marginTop:6}}/>}
        </div>
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Lokasi</label>
          <div style={{display:"flex",gap:8}}>
            <input type="text" value={form.lokasi||""} onChange={e=>setForm(p=>({...p,lokasi:e.target.value}))}
              style={{flex:1,padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",color:"#1e293b",background:"white",fontSize:14,boxSizing:"border-box"}}/>
            {form.lokasi&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(form.lokasi)} target="_blank" rel="noopener noreferrer"
              style={{padding:"10px 14px",borderRadius:9,background:"#1a73e8",color:"white",textDecoration:"none",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",flexShrink:0}}>Maps</a>}
          </div>
          {blokZonaLokasi}
        </div>
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:600,marginBottom:4}}>Catatan</label>
          <textarea value={form.catatan||""} onChange={e=>setForm(p=>({...p,catatan:e.target.value}))} rows={2}
            style={{width:"100%",padding:"10px 12px",borderRadius:9,border:"1.5px solid #e2e8f0",color:"#1e293b",resize:"vertical",background:"white",fontSize:14,boxSizing:"border-box"}}/>
        </div>
        {blokUndangan}
        {!usulanMode&&<BlokTerbatas form={form} setForm={setForm} users={loadUsers()} user={user} tersimpan={tersimpan}/>}
        {/* Alasan wajib — hanya untuk usulan perubahan jadwal terbit */}
        {usulanMode&&<div style={{marginBottom:12,borderRadius:10,border:"1.5px solid #BFDBFE",overflow:"hidden"}}>
          <div style={{background:"#EFF6FF",padding:"8px 12px",fontSize:12,fontWeight:800,color:"#1D4ED8"}}>
            Alasan Perubahan (wajib)
          </div>
          <div style={{padding:"10px 12px",background:"white"}}>
            <textarea value={form._alasanEdit||""} onChange={e=>setForm(p=>({...p,_alasanEdit:e.target.value}))} rows={2}
              placeholder="Contoh: Penyelenggara memundurkan acara ke pukul 14.00 lewat surat susulan..."
              style={{width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid "+((form._alasanEdit||"").trim()?"#BFDBFE":"#FCA5A5"),
                color:"#1e293b",resize:"vertical",background:"white",fontSize:13,boxSizing:"border-box"}}/>
            <div style={{fontSize:12,color:"#64748B",marginTop:6,lineHeight:1.5}}>
              Jadwal tetap tayang dengan data lama sampai Kasubbag Protokol dan Kabag menyetujui usulan ini.
            </div>
          </div>
        </div>}
        <div style={{display:"flex",gap:10}}>
          <button type="button" onClick={onCancel}
            style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #e2e8f0",background:"white",cursor:"pointer",fontSize:13,fontWeight:600,color:"#64748b"}}>
            Batal
          </button>
          <button type="button" onClick={onSubmit}
            style={{flex:2,padding:"12px",borderRadius:10,border:"none",background:NAVY2,color:"white",cursor:"pointer",fontSize:13,fontWeight:700}}>
            {usulanMode?"Ajukan Perubahan →":"Simpan Perubahan"}
          </button>
        </div>
      </>}
    </div>
  );
}

// ==================== MAIN APP ====================
// Rahasia peladen tidak boleh ikut bundel peramban (semua VITE_* terbaca
// publik). Endpoint dijaga dengan token sesi lewat sesiFetch.
const apiHeaders = () => ({"Content-Type": "application/json"});

// ==================== LUPA PASSWORD MODAL ====================
function ForgotPasswordModal({onClose}){
  useTombolKembali(onClose);
  const[step,setStep]=useState("username"); // username → otp → success
  const[un,setUn]=useState("");
  const[otp,setOtp]=useState("");
  const[pw1,setPw1]=useState("");
  const[pw2,setPw2]=useState("");
  const[masked,setMasked]=useState("");
  const[nama,setNama]=useState("");
  const[loading,setLoading]=useState(false);
  const[err,setErr]=useState("");
  const[captchaOK,setCaptchaOK]=useState(false);
  const inp={width:"100%",padding:"12px 14px",borderRadius:10,border:"1.5px solid #e2e8f0",fontSize:14,background:"#f8fafc",color:"#1e293b",boxSizing:"border-box",outline:"none"};

  const[channel,setChannel]=useState("wa");
  const[screenCode,setScreenCode]=useState("");

  // Map status HTTP + pesan server → teks ramah user (tanpa bocor detail teknis)
  const friendlyOtpError=(status,serverMsg)=>{
    if(status===404) return "Username tidak ditemukan. Periksa ejaan atau hubungi admin Prokopim.";
    if(status===400 && /OTP/i.test(serverMsg||"")) return serverMsg; // "OTP salah"/"kedaluwarsa"/dll
    if(status===400) return serverMsg || "Data yang Anda masukkan belum lengkap.";
    if(status>=500) return "Layanan sedang sibuk. Coba lagi dalam beberapa menit.";
    return serverMsg || "Terjadi kesalahan. Coba lagi.";
  };

  const requestOTP=async(viaChannel)=>{
    setErr("");
    if(!captchaOK)return setErr("Selesaikan verifikasi anti-bot terlebih dahulu.");
    if(!un.trim())return setErr("Masukkan username terlebih dahulu.");
    setLoading(true);
    try{
      const r=await fetch("/api/otp",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"request",username:un.toLowerCase().trim(),channel:viaChannel||"auto"})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){setErr(friendlyOtpError(r.status,d.error));setLoading(false);return;}
      setNama(d.nama);setChannel(d.channel);
      if(d.channel==="screen"){setScreenCode(d.code);setOtp(d.code);}
      else{setMasked(d.masked);}
      setStep("otp");
    }catch{setErr("Tidak bisa terhubung ke server. Periksa koneksi internet Anda.");}
    setLoading(false);
  };

  const verifyOTP=async()=>{
    setErr("");
    if(!otp.trim())return setErr("Masukkan kode OTP 6 digit yang Anda terima.");
    if(!pw1)return setErr("Masukkan password baru.");
    if(pw1.length<6)return setErr("Password minimal 6 karakter.");
    if(pw1!==pw2)return setErr("Konfirmasi password tidak cocok.");
    setLoading(true);
    try{
      const r=await fetch("/api/otp",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"verify",username:un.toLowerCase().trim(),otp,newPassword:pw1})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){setErr(friendlyOtpError(r.status,d.error));setLoading(false);return;}
      setStep("success");
    }catch{setErr("Tidak bisa terhubung ke server. Periksa koneksi internet Anda.");}
    setLoading(false);
  };

  return <div style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(0,0,0,0.65)",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div style={{background:"white",borderRadius:20,width:"100%",maxWidth:400,overflow:"hidden",boxShadow:"0 24px 64px rgba(0,0,0,0.35)"}}>
      {/* Header */}
      <div style={{background:"linear-gradient(135deg,#0A1628,#1B4080)",padding:"20px 24px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div>
          <div style={{color:"white",fontWeight:800,fontSize:16}}>🔑 Lupa Password</div>
          <div style={{color:"rgba(255,255,255,0.6)",fontSize:12,marginTop:2}}>
            {step==="username"?"Masukkan username akun Anda":step==="otp"?"Masukkan kode OTP & password baru":"Password berhasil direset"}
          </div>
        </div>
        <button onClick={onClose} style={{background:"rgba(255,255,255,0.12)",border:"none",borderRadius:8,padding:"6px 10px",cursor:"pointer",color:"white",fontSize:13,fontWeight:700}}>✕</button>
      </div>

      <div style={{padding:"24px"}}>
        {err&&<div style={{background:"#fee2e2",borderRadius:9,padding:"10px 13px",marginBottom:14,fontSize:13,color:"#991b1b",fontWeight:600}}>{err}</div>}

        {/* Step 1: Username */}
        {step==="username"&&<>
          <div style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:700,marginBottom:5}}>USERNAME</label>
            <input value={un} onChange={e=>setUn(e.target.value)} onKeyDown={e=>e.key==="Enter"&&requestOTP("auto")} placeholder="Masukkan username" autoCapitalize="none" style={inp}/>
          </div>
          <div style={{background:"#f0f9ff",borderRadius:9,padding:"10px 13px",marginBottom:14,fontSize:12,color:"#0284c7",border:"1px solid #bae6fd"}}>
            Kode akan dikirim ke <b>WhatsApp</b> jika nomor terdaftar. Bila WhatsApp tidak tersedia, kode dikirim ke <b>Email</b> sebagai cadangan.
          </div>
          <CaptchaBox onValid={ok=>setCaptchaOK(ok)}/>
          <button onClick={()=>requestOTP("auto")} disabled={loading} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:loading?"#e2e8f0":"linear-gradient(135deg,#0A1628,#1B4080)",color:loading?"#94a3b8":"white",cursor:loading?"default":"pointer",fontSize:14,fontWeight:700,marginTop:4}}>
            {loading?"Mengirim...":"Kirim Kode OTP"}
          </button>
          <div style={{display:"flex",gap:8,marginTop:8,fontSize:12}}>
            <button onClick={()=>requestOTP("wa")} disabled={loading} style={{flex:1,padding:"7px",border:"1px solid #e2e8f0",background:"white",color:"#475569",borderRadius:8,cursor:"pointer",fontWeight:600}}>📱 Paksa WhatsApp</button>
            <button onClick={()=>requestOTP("email")} disabled={loading} style={{flex:1,padding:"7px",border:"1px solid #e2e8f0",background:"white",color:"#475569",borderRadius:8,cursor:"pointer",fontWeight:600}}>✉️ Paksa Email</button>
          </div>
        </>}

        {/* Step 2: OTP + password baru */}
        {step==="otp"&&<>
          {channel==="wa"
            ?<div style={{background:"#f0fdf4",borderRadius:9,padding:"10px 13px",marginBottom:16,fontSize:12,color:"#166534",border:"1px solid #bbf7d0"}}>
              ✅ Kode OTP dikirim ke WhatsApp <strong>{masked}</strong> atas nama <strong>{nama}</strong>. Berlaku 10 menit.
            </div>
          :channel==="email"
            ?<div style={{background:"#eff6ff",borderRadius:9,padding:"10px 13px",marginBottom:16,fontSize:12,color:"#1e40af",border:"1px solid #bfdbfe"}}>
              ✅ Kode OTP dikirim ke email <strong>{masked}</strong> atas nama <strong>{nama}</strong>. Berlaku 10 menit. Periksa folder Spam jika tidak terlihat.
            </div>
            :<div style={{background:"#fef3c7",borderRadius:9,padding:"14px",marginBottom:16,border:"1px solid #fde68a",textAlign:"center"}}>
              <div style={{fontSize:13,color:"#92400e",fontWeight:700,marginBottom:6}}>⚠️ Saluran tidak aktif — Kode OTP Anda:</div>
              <div style={{fontSize:36,fontWeight:900,color:"#0A1628",letterSpacing:8,fontFamily:"monospace"}}>{screenCode}</div>
              <div style={{fontSize:13,color:"#92400e",marginTop:6}}>Berlaku 10 menit. Salin kode ini dan masukkan di bawah.</div>
            </div>
          }
          <div style={{marginBottom:12}}>
            <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:700,marginBottom:5}}>KODE OTP (6 digit)</label>
            <input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="123456" inputMode="numeric" style={{...inp,letterSpacing:8,fontSize:20,textAlign:"center",fontWeight:800}}/>
          </div>
          <div style={{marginBottom:12}}>
            <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:700,marginBottom:5}}>PASSWORD BARU</label>
            <input type="password" value={pw1} onChange={e=>setPw1(e.target.value)} placeholder="Min. 6 karakter" style={inp}/>
          </div>
          <div style={{marginBottom:16}}>
            <label style={{display:"block",fontSize:12,color:"#475569",fontWeight:700,marginBottom:5}}>KONFIRMASI PASSWORD</label>
            <input type="password" value={pw2} onChange={e=>setPw2(e.target.value)} onKeyDown={e=>e.key==="Enter"&&verifyOTP()} placeholder="Ulangi password baru" style={inp}/>
          </div>
          <button onClick={verifyOTP} disabled={loading} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:loading?"#e2e8f0":"#0D6B4F",color:loading?"#94a3b8":"white",cursor:loading?"default":"pointer",fontSize:14,fontWeight:700,marginBottom:8}}>
            {loading?"Memverifikasi...":"Reset Password"}
          </button>
          <button onClick={()=>{setStep("username");setOtp("");setPw1("");setPw2("");setErr("");}} style={{width:"100%",padding:"10px",borderRadius:11,border:"1.5px solid #e2e8f0",background:"white",color:"#64748b",cursor:"pointer",fontSize:13,fontWeight:600}}>
            ← Ganti Username
          </button>
        </>}

        {/* Step 3: Sukses */}
        {step==="success"&&<div style={{textAlign:"center",padding:"16px 0"}}>
          <div style={{fontSize:56,marginBottom:12}}>✅</div>
          <div style={{fontSize:17,fontWeight:800,color:"#0D6B4F",marginBottom:6}}>Password Berhasil Direset!</div>
          <div style={{fontSize:13,color:"#64748b",marginBottom:20}}>Silakan login dengan password baru Anda.</div>
          <button onClick={onClose} style={{width:"100%",padding:"13px",borderRadius:11,border:"none",background:"linear-gradient(135deg,#0A1628,#1B4080)",color:"white",cursor:"pointer",fontSize:14,fontWeight:700}}>
            Kembali ke Login
          </button>
        </div>}
      </div>
    </div>
  </div>;
}

// ── WhatsApp Notifikasi Helper ──
// ── Helper: username → nama display ──
function getNamaByUsername(username){
  if(!username)return "-";
  try{
    const u=loadUsers().find(u=>u.username===username);
    return u?.nama||username;
  }catch{return username;}
}

// ============================================================
//  Kontrol global per kategori notifikasi — DIPISAH PER KANAL.
//  Set ke false untuk menonaktifkan TANPA harus ubah call site.
//  Kategori dideteksi otomatis dari `params.event` (sendWA) atau
//  prefix `tag` (sendPush).
//
//  Dulu satu flag mengendalikan push DAN WhatsApp sekaligus, sehingga
//  mematikan blast WA ikut mematikan notifikasi PWA — padahal push tidak
//  memakan kuota Fonnte dan justru kanal yang paling cepat sampai.
//  Sekarang keduanya terpisah: push boleh hidup meski WA tetap mati.
// ============================================================
const NOTIF_PUSH = {
  penugasan:        true,  // "Anda Ditugaskan"
  persetujuan:      true,  // alur submit/teruskan/setujui/tolak/tarik
  kehadiran:        true,  // konfirmasi kehadiran pimpinan
  pembatalan:       true,  // permintaan batal tayang
  delegasi:         true,  // WK delegasi ke WWK
  pending_reminder: true,  // pengingat antrian persetujuan (cron 16:00 WITA)
  lainnya:          true,  // event lain yang belum diklasifikasi
};
const NOTIF_WA = {
  penugasan:        false, // dimatikan — hemat kuota Fonnte, cukup lewat push
  persetujuan:      false, // dimatikan — hemat kuota Fonnte, cukup lewat push
  kehadiran:        true,
  pembatalan:       true,
  delegasi:         true,
  pending_reminder: true,
  usulan:           true,  // usulan perubahan jadwal; WA hanya bila acara dekat/material
  lapangan:         true,  // ajudan & petugas, hanya acara hari ini/besok
  lainnya:          true,
};

const WA_EVENT_CATEGORY = {
  submit:               "persetujuan",
  kasubbag_approve:     "persetujuan",
  approved:             "persetujuan",
  rejected:             "persetujuan",
  recalled:             "persetujuan",
  jadwal_diubah:        "persetujuan",
  konfirmasi_kehadiran: "kehadiran",
  arahan_pimpinan:      "kehadiran",
  delegasi_wwk:         "delegasi",
  // Nama event harus sama persis dengan yang dikirim. Dulu kategori
  // pembatalan memakai nama yang tidak pernah dipakai, dan event usulan
  // perubahan tidak terdaftar, sehingga saklar di atas tidak berlaku.
  ajukan_batal:         "pembatalan",
  batal_ke_kabag:       "pembatalan",
  batal_disetujui_kabag:"pembatalan",
  batal_ditolak:        "pembatalan",
  ajukan_edit:          "usulan",
  edit_ke_kabag:        "usulan",
  edit_disetujui:       "usulan",
  edit_ditolak:         "usulan",
  kabar_lapangan:       "lapangan",
  penugasan:            "penugasan",
};

function pushTagCategory(tag){
  if(!tag) return "lainnya";
  if(tag.startsWith("penugasan-")||tag.startsWith("cabut-")) return "penugasan";
  if(/^(submit-|approve-|approved-|rejected-|recall-|resubmit-|recall-admin-)/.test(tag)) return "persetujuan";
  if(tag.startsWith("delegasi-")) return "delegasi";
  if(tag.startsWith("status-")) return "kehadiran";
  if(tag.startsWith("batal-")) return "pembatalan";
  return "lainnya";
}

async function sendWA(params){
  // Filter per kategori — skip jika flag-nya dimatikan
  const cat = WA_EVENT_CATEGORY[params.event];
  if(cat && NOTIF_WA[cat] === false){
    console.info("[NOTIF] WA skipped — kategori dinonaktifkan:",cat,"event:",params.event);
    return;
  }
  if(!params.to){console.warn("sendWA: skip - nomor WA kosong untuk",params.event||"");return;}
  // Normalisasi nomor: 08xxx → 628xxx
  const nomor=params.to.trim().replace(/^0/,"62").replace(/\D/g,"");
  if(nomor.length<10){console.warn("sendWA: nomor tidak valid",params.to);return;}
  const rahasia=[..._agendaTerbatas.values()].find(e=>e.namaAcara===params.namaAcara&&(!params.tanggal||e.tanggal===params.tanggal));
  if(rahasia){
    const penerima=loadUsers().filter(u=>!u.disabled&&String(u.noWA||"").trim().replace(/^0/,"62").replace(/\D/g,"")===nomor);
    if(!penerima.some(u=>bolehLihatAgenda(u,rahasia)))return;
    params=samarkanWA(params);
  }
  try{
    const r=await sesiFetch("/api/whatsapp",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...params,to:nomor})
    });
    if(!r.ok){const t=await r.text().catch(()=>"");console.warn("WA gagal",r.status,t);}
    else{console.info("WA terkirim →",params.to,"event:",params.event||"-");}
  }catch(e){console.warn("WA notif error:",e);}
}

// ── PWA Push Notifikasi Helper ──
// `targetUser` mengirim ke satu orang; `targetRole` ke seluruh pemegang peran.
// Pakai targetUser untuk pesan yang menyapa pribadi ("Anda Ditugaskan"),
// targetRole hanya untuk yang memang urusan bersama seperti antrian persetujuan.
// Mode Bagian Umum: kabar untuk Kasubbag Komdokpim diterima Kasubbag gabungan
// (kasubbag_protokol). Banyak titik mengirim ke kedua Kasubbag sekaligus;
// kiriman kedua dengan tujuan & tag yang sama dalam 10 detik dilewati agar
// tidak ganda.
const _pushBaru=new Map();
async function sendPush({targetRole,targetUser,title,body,url,tag,tanpaSespri}){
  if(targetRole==="kasubbag_komdokpim"&&samaPeran("kasubbag_protokol","kasubbag_komdokpim"))targetRole="kasubbag_protokol";
  if(targetRole&&tag){
    const k=targetRole+"|"+tag,kini=Date.now();
    if(kini-(_pushBaru.get(k)||0)<10000)return;
    _pushBaru.set(k,kini);
  }
  // Filter per kategori — skip jika flag-nya dimatikan
  const cat = pushTagCategory(tag);
  if(NOTIF_PUSH[cat] === false){
    console.info("[NOTIF] Push skipped — kategori dinonaktifkan:",cat,"tag:",tag);
    return;
  }
  const penggal=String(tag||"").split("-");
  const terbatas=[..._agendaTerbatas.values()].find(e=>penggal.includes(String(e.id))||(e.namaAcara&&String(body||"").includes(e.namaAcara)));
  // Kabar ke satu orang (mis. penugasan dicabut) tetap dikirim; isinya sudah netral.
  const hanya=terbatas&&!targetUser?loadUsers().filter(u=>bolehLihatAgenda(u,terbatas)).map(u=>u.username):undefined;
  try{
    await sesiFetch("/api/webpush",{
      method:"POST",
      headers:apiHeaders(),
      body:JSON.stringify({action:"send",notify:{title,body:terbatas?ISI_NOTIFIKASI:body,url:alamatNotif(url,tag),targetRole,targetUser,tag,tanpaSespri:!!tanpaSespri,hanya}})
    });
  }catch(e){console.warn("Push notif failed:",e);}
}

// ── Penghematan kuota WA (keputusan Kabag atas audit Fonnte, Oktober 2026) ──
// Prinsipnya: push aplikasi (gratis) untuk kabar biasa; WA hanya bila
// penerima harus bertindak dan acaranya sudah dekat (hari ini/besok WITA),
// atau penerimanya tidak punya kanal lain. Aturannya di src/lib/aturanWA.js.
const infoWA=ev=>({namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,lokasi:ev.lokasi});
/** WA ke beberapa pengguna: akun nonaktif dilewati, satu nomor sekali kirim. */
function kirimWAUnik(daftar,params){
  penerimaUnik(daftar).forEach(u=>sendWA({...params,to:u.noWA,namaPenerima:u.nama||undefined}));
}
/** Pemegang jabatan hari ini: pemangku asli ditambah PLH yang sedang berlaku. */
const pemegangJabatan=role=>loadUsers().filter(u=>!u.disabled&&punyaPeran(u,role));

/**
 * Kabar perubahan kehadiran pimpinan (lib/jejakKehadiran.js), dipanggil dari
 * updAndSync untuk SETIAP perubahan — termasuk pergantian pejabat yang
 * mewakili dan pembatalan konfirmasi.
 *   - Push: Kabag, kedua Kasubbag, ajudan pimpinan terkait, dan personil
 *     yang ditugaskan (kecuali pelakunya sendiri).
 *   - WA ke Kasubbag Protokol (+PLH): mengikuti kanalKehadiran; pergantian
 *     pejabat yang mewakili ikut di-WA bila acaranya hari ini/besok.
 * Penanda singkat mencegah kabar ganda bila pembaruan diproses dua kali.
 */
/**
 * Arahan pimpinan (catatanPimpinan) untuk tim: push ke Kabag, kedua Kasubbag,
 * ajudan terkait, dan personil yang ditugaskan; WA ke Kasubbag Protokol bila
 * acaranya hari ini/besok. Dulu arahan tersimpan tanpa kabar apa pun.
 */
function laporArahan(lama,baru,pelaku){
  const isi=String(baru.catatanPimpinan||"").trim();
  if(!isi||isi===String(lama.catatanPimpinan||"").trim())return;
  const kunci=[baru.id,"arahan",isi].join("|"),kini=Date.now();
  if(kini-(_kabarTerkirim.get(kunci)||0)<15000)return;
  _kabarTerkirim.set(kunci,kini);
  const label=pelaku.role==="wakilwalikota"?"Wakil Wali Kota":pelaku.role==="walikota"?"Wali Kota":"Pimpinan";
  const judul="💬 Arahan "+label;
  const body=baru.namaAcara+" · "+(baru.tanggal||"")+" "+fmtJamDuaZona(baru)+": \u201C"+isi.slice(0,160)+"\u201D";
  const tag="arahan-"+baru.id;
  ["kabag","kasubbag_protokol","kasubbag_komdokpim"].forEach(r=>sendPush({targetRole:r,title:judul,body,url:"/",tag}));
  const pim=baru.untukPimpinan||[];
  if(pim.includes("walikota"))sendPush({targetRole:"ajudan_walikota",title:judul,body,url:"/",tag});
  if(pim.includes("wakilwalikota")||baru.delegasiKeWWK)sendPush({targetRole:"ajudan_wakilwalikota",title:judul,body,url:"/",tag});
  (baru.personil||[]).filter(un=>un&&un!==pelaku.username).forEach(un=>sendPush({targetUser:un,title:judul,body,url:"/",tag}));
  if(acaraDekat(baru.tanggal))kirimWAUnik(pemegangJabatan("kasubbag_protokol").filter(u=>u.username!==pelaku.username),{...infoWA(baru),event:"arahan_pimpinan",labelPimpinan:label,arahan:isi});
}
const _kabarTerkirim=new Map();
function laporKehadiran(lama,baru,pelaku){
  const daftar=perubahanKehadiran(lama,baru);
  if(!daftar.length)return;
  for(const d of daftar){
    const kunci=[baru.id,d.pim,d.jenis,d.ke.status,d.ke.wakil].join("|");
    const kini=Date.now();
    if(kini-(_kabarTerkirim.get(kunci)||0)<15000)continue;
    _kabarTerkirim.set(kunci,kini);
    const delegasi=d.pim==="wk"&&!!baru.delegasiKeWWK&&d.ke.status==="diwakilkan";
    // "Diwakilkan" tanpa nama pejabat: tunggu namanya diisi (kabar menyusul
    // sebagai pergantian pejabat), kecuali disposisi ke Wakil Wali Kota.
    if(d.jenis==="status"&&d.ke.status==="diwakilkan"&&!d.ke.wakil&&!delegasi)continue;
    const{judul,isi}=isiKabarKehadiran(baru,d);
    const body=baru.namaAcara+" · "+(baru.tanggal||"")+" "+fmtJamDuaZona(baru)+": "+isi+" — oleh "+(pelaku.nama||pelaku.username);
    const tag="status-"+d.pim+"-"+baru.id;   // kategori "kehadiran" (pushTagCategory)
    ["kabag","kasubbag_protokol","kasubbag_komdokpim"].forEach(r=>sendPush({targetRole:r,title:judul,body,url:"/",tag}));
    const pim=baru.untukPimpinan||[];
    // Sespri pimpinan yang bersangkutan: bila penunjukan pejabat berubah, kabar
    // khususnya (teruskan/kabari pembatalan) menggantikan kabar umum ajudan.
    const ks=kabarSespri(d);
    // Bila WA otomatis aktif, peladen yang mengabari Sespri sesudah mengirim
    // (terkirim, atau perlu diteruskan manual) — lihat api/_disposisi.js.
    const kabarKhusus=r=>ks&&!bacaStatus().otomatis&&sendPush({targetRole:r,title:ks.judul,body:baru.namaAcara+" · "+(baru.tanggal||"")+" "+fmtJamDuaZona(baru)+": "+ks.isi,url:"/",tag});
    if(d.pim==="wk"||pim.includes("walikota")){sendPush({targetRole:"ajudan_walikota",title:judul,body,url:"/",tag,tanpaSespri:!!ks&&d.pim==="wk"});if(d.pim==="wk")kabarKhusus("sespri_walikota");}
    if(d.pim==="wwk"||pim.includes("wakilwalikota")||baru.delegasiKeWWK){sendPush({targetRole:"ajudan_wakilwalikota",title:judul,body,url:"/",tag,tanpaSespri:!!ks&&d.pim==="wwk"});if(d.pim==="wwk")kabarKhusus("sespri_wakilwalikota");}
    // Acara yang didisposisikan Wali Kota: beliau ikut tahu jawaban Wakil Wali Kota.
    const kw=kabarUntukWaliKota(lama,baru,d,pelaku.role);
    if(kw)sendPush({targetRole:"walikota",title:kw.judul,body:baru.namaAcara+" · "+(baru.tanggal||"")+" "+fmtJamDuaZona(baru)+": "+kw.isi,url:"/",tag:tag+"-"+(d.ke.status||"batal")});
    (baru.personil||[]).filter(un=>un&&un!==pelaku.username).forEach(un=>sendPush({targetUser:un,title:judul,body,url:"/",tag}));
    if(d.jenis==="batal")continue;
    const sLama=d.dari.status==="diwakilkan"&&d.pim==="wk"&&lama.delegasiKeWWK?"delegasi":(d.dari.status||null);
    const kanal=d.jenis==="ganti_wakil"
      ?(acaraDekat(baru.tanggal)?"wa":"push")
      :kanalKehadiran(delegasi?"delegasi":d.ke.status,sLama,baru.tanggal);
    if(kanal!=="wa")continue;
    kirimWAUnik(pemegangJabatan("kasubbag_protokol").filter(u=>u.username!==pelaku.username),{...infoWA(baru),event:"konfirmasi_kehadiran",
      labelPimpinan:LABEL_PIMPINAN[d.pim],statusKehadiran:delegasi?"delegasi":d.ke.status,jabatanPengirim:pelaku.role,
      perwakilan:delegasi?"":d.ke.wakil,perwakilanLama:d.dari.wakil||"",namaEditor:pelaku.nama||pelaku.username});
  }
}
const JUDUL_LAPANGAN={disetujui:"📅 Agenda Baru Pimpinan",diubah:"✏️ Jadwal Berubah",ditarik:"↩️ Jadwal Ditarik Sementara",dibatalkan:"❌ Jadwal Dibatalkan"};
/**
 * Kabar ke pihak yang bekerja di lapangan — ajudan pimpinan terkait dan
 * personil yang ditugaskan — saat jadwal disetujui, diubah, ditarik, atau
 * dibatalkan. Sebelumnya mereka tidak dikabari sama sekali (WA-nya ikut
 * terblokir saklar "persetujuan"), padahal merekalah yang harus bertindak.
 *   - Push selalu (gratis).
 *   - WA hanya bila acaranya hari ini/besok (WITA). Untuk jadwal BESOK yang
 *     baru disetujui sebelum 16:00, WA tidak perlu: rekap ajudan 16:00
 *     (notifikasi aplikasi) dan rekap pagi (WA) sudah memuatnya.
 * opts: { lama: ev sebelum diubah, ringkasEdit, alasan, material:false → push saja }
 */
function kabarLapangan(ev,jenis,opts={}){
  if(!ev)return;
  const lama=opts.lama||null;
  const pim=e=>e?(e.untukPimpinan||[]):[];
  const keWK=pim(ev).includes("walikota")||pim(lama).includes("walikota");
  const keWWK=pim(ev).includes("wakilwalikota")||pim(lama).includes("wakilwalikota")||!!ev.delegasiKeWWK||!!lama?.delegasiKeWWK;
  const personil=[...new Set([...(ev.personil||[]),...(lama?.personil||[])])];
  const judul=JUDUL_LAPANGAN[jenis]||"🔔 Jadwal";
  const body=ev.namaAcara+" · "+(ev.tanggal||"")+" "+fmtJamDuaZona(ev)+(opts.ringkasEdit?" · berubah: "+opts.ringkasEdit:"")+(opts.alasan?" · "+opts.alasan:"");
  const tag="lapangan-"+jenis+"-"+ev.id;
  if(keWK)sendPush({targetRole:"ajudan_walikota",title:judul,body,url:"/",tag});
  if(keWWK)sendPush({targetRole:"ajudan_wakilwalikota",title:judul,body,url:"/",tag});
  personil.forEach(un=>sendPush({targetUser:un,title:judul,body,url:"/",tag}));

  if(!perluWALapangan(jenis,{tanggal:ev.tanggal,tanggalLama:lama?.tanggal,material:opts.material}))return;
  const users=loadUsers();
  const label=keWK&&keWWK?"Wali Kota & Wakil Wali Kota":keWK?"Wali Kota":keWWK?"Wakil Wali Kota":"";
  const penerima=[
    ...users.filter(u=>(keWK&&u.role==="ajudan_walikota")||(keWWK&&u.role==="ajudan_wakilwalikota")),
    ...personil.map(un=>users.find(u=>u.username===un)).filter(Boolean),
  ];
  kirimWAUnik(penerima,{...infoWA(ev),event:"kabar_lapangan",jenisKabar:jenis,labelPimpinan:label,
    ringkasEdit:opts.ringkasEdit||undefined,alasanHapus:opts.alasan||undefined});
}
/** Pembatalan disetujui: pengaju (push) dan pihak lapangan (kabarLapangan). */
function kabarDibatalkan(ev){
  const pengaju=ev.alurHapusOleh||ev.submittedBy;
  if(pengaju)sendPush({targetUser:pengaju,title:"🚫 Pembatalan Disetujui",body:ev.namaAcara+" dibatalkan",url:"/",tag:"batal-ok-"+ev.id});
  kabarLapangan(ev,"dibatalkan",{alasan:ev.alasanHapus||""});
}
/** Kabag menarik jadwal tayang: Kasubbag dan pengaju lewat push, lapangan lewat kabarLapangan. */
function kabarDitarik(ev,alasan){
  const body=ev.namaAcara+" — dikembalikan ke Kasubbag"+(alasan?": "+alasan:"");
  ["kasubbag_protokol","kasubbag_komdokpim"].forEach(r=>sendPush({targetRole:r,title:"↩ Jadwal Ditarik Kabag",body,url:"/",tag:"recall-"+ev.id}));
  if(ev.submittedBy)sendPush({targetUser:ev.submittedBy,title:"↩ Jadwal Ditarik Kabag",body,url:"/",tag:"recall-admin-"+ev.id});
  kabarLapangan(ev,"ditarik",{alasan});
}
/** Disposisi WK → WWK: Ajudan WWK harus segera bertindak, jadi push + WA. */
function kabarDelegasiWWK(ev){
  sendPush({targetRole:"ajudan_wakilwalikota",title:"↩ Disposisi dari Wali Kota",body:ev.namaAcara+" — "+fmtJamDuaZona(ev)+": mohon konfirmasi kehadiran",url:"/",tag:"delegasi-wwk-"+ev.id});
  kirimWAUnik(loadUsers().filter(u=>u.role==="ajudan_wakilwalikota"),{...infoWA(ev),event:"delegasi_wwk"});
}

// ── Daftarkan service worker + subscribe push ──
// Logika ada di lib/push.js. Mengembalikan {ok, alasan}; tidak pernah melempar.
async function registerPush(username,role,opsi={}){
  const h=await daftarkanPush({username,role,ambil:(u,o)=>fetch(u,{headers:apiHeaders(),...o}),ambilSesi:sesiFetch,...opsi});
  if(!h.ok)console.warn("Push register failed:",h.alasan);
  return h;
}

// ── PersonilBanner component ──
function PersonilBanner({ev,role,user,setPenugasanEv,setEvaluasiEv,onCabutPersonil}){
  const all=loadUsers();
  const pLabels=(ev.personil||[]).map(un=>{const u=all.find(x=>x.username===un);return{un,nm:u?.nama||un,isMe:un===user.username,peran:u?.role||""};});
  // Tombol cabut: hanya untuk acara yang belum selesai, dan hanya atas personil
  // dari tim yang memang boleh ditugaskan peran ini (ASSIGN_ROLES) — dulu
  // Kasubbag Komdokpim juga bisa mencabut petugas Protokol.
  const acaraSelesai=epochSelesai(ev)<Date.now();
  const bolehCabut=p=>!acaraSelesai&&(ASSIGN_ROLES[role]||[]).includes(p.peran);
  const isAssigned=(ev.personil||[]).includes(user.username);
  const evTime=tglAcara(ev);
  const hoursLeft=(evTime-new Date())/(1000*60*60);
  const urgent=hoursLeft>0&&hoursLeft<=12&&(!ev.personil||ev.personil.length===0);
  const showNames=pLabels.length>0;
  const pengisi=pengisiEvaluasi(ev,user.username,all);
  const sudahEval=!!pengisi;
  const sudahLewat=new Date()>evTime;
  const isKasubbag=["kasubbag_protokol","kasubbag_komdokpim"].includes(role);
  return <div style={{background:isAssigned?"#F0FDF4":urgent?"#FFF7ED":showNames?"#F0F9FF":"#F8FAFC",padding:"6px 14px",borderBottom:"1px solid "+(isAssigned?"#BBF7D0":urgent?"#FED7AA":showNames?"#BAE6FD":"#E2E8F0"),display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
    <span style={{fontSize:12,flexShrink:0}}>{urgent?"⚠️":showNames?"👥":"○"}</span>
    <div style={{flex:1,display:"flex",flexWrap:"wrap",gap:4,alignItems:"center",minWidth:0}}>
      {showNames
        ?pLabels.map((p,i)=>(
            <span key={i} style={{display:"inline-flex",alignItems:"center",gap:3,background:p.isMe?"#D1FAE5":"#E0F2FE",color:p.isMe?"#065F46":"#0369A1",borderRadius:5,padding:"2px 7px",fontSize:12,fontWeight:700,whiteSpace:"nowrap"}}>
              {p.isMe&&<span style={{fontSize:12}}>🎯</span>}{p.nm}{p.isMe?" (Anda)":""}
              {/* Tombol cabut inline per personil — hanya untuk Kasubbag */}
              {isKasubbag&&onCabutPersonil&&bolehCabut(p)&&<button aria-label={"Cabut "+p.nm+" dari penugasan"} title={"Cabut "+p.nm+" dari penugasan"} onClick={e=>{e.stopPropagation();onCabutPersonil(ev,p.un,p.nm);}}
                style={{marginLeft:2,width:14,height:14,borderRadius:"50%",border:"none",background:"rgba(220,38,38,0.15)",color:"#DC2626",cursor:"pointer",fontSize:12,fontWeight:900,display:"inline-flex",alignItems:"center",justifyContent:"center",lineHeight:1}}
                title={"Cabut "+p.nm}>✕</button>}
            </span>))
        :<span style={{fontSize:13,fontWeight:700,color:urgent?"#92400E":"#94A3B8"}}>{urgent?"⚠️ Belum ada personil":"Belum ada penugasan"}</span>
      }
    </div>
    {/* Tombol tugaskan cepat untuk Kasubbag */}
    {isKasubbag&&ev.alur==="disetujui"&&<button onClick={e=>{e.stopPropagation();setPenugasanEv(ev);}}
      style={{flexShrink:0,padding:"2px 9px",borderRadius:6,border:"none",
        background:showNames?"#0A1628":"#D97706",
        color:"white",cursor:"pointer",fontSize:12,fontWeight:700}}>
      {showNames?"Edit":"+ Tugaskan"}
    </button>}
    {isAssigned&&sudahLewat&&pengisi&&pengisi!==user.username&&<span style={{flexShrink:0,color:"#16A34A",fontSize:12,fontWeight:700}}>✅ Dievaluasi {getNamaByUsername(pengisi)}</span>}
    {isAssigned&&sudahLewat&&(!pengisi||pengisi===user.username)&&<button onClick={e=>{e.stopPropagation();setEvaluasiEv(ev);}} style={{flexShrink:0,padding:"2px 8px",borderRadius:5,border:"1px solid "+(sudahEval?"#16A34A":"#7C3AED"),background:"white",color:sudahEval?"#16A34A":"#7C3AED",cursor:"pointer",fontSize:12,fontWeight:700}}>{sudahEval?"✅ Evaluasi":"📝 Evaluasi"}</button>}
  </div>;
}

// ── WKKehadiran component (Wali Kota & Ajudan WK) ──
// ── Helper: cek apakah konfirmasi kehadiran sudah terkunci (> 3 jam setelah jadwal) ──
function isKehadiranLocked(ev){
  try{
    const evDt=tglAcara(ev,"00:00");
    return (Date.now()-evDt.getTime())>(3*60*60*1000);
  }catch{return false;}
}
function KehadiranLockedBanner(){
  return <div style={{background:"#F1F5F9",border:"1.5px solid #CBD5E1",borderRadius:9,padding:"9px 12px",display:"flex",alignItems:"center",gap:8,fontSize:12,color:"#64748B",fontWeight:600}}>
    <span style={{fontSize:16}}>🔒</span>
    <span>Konfirmasi kehadiran sudah terkunci — lebih dari 3 jam setelah jadwal berlangsung.</span>
  </div>;
}

// ── Komponen catatan terkontrol — moved before first usage ──────────
function CatatanInput({evId, initial, onSave, btnColor, placeholder, label}){
  const NAVY="#0A1628";
  const [val, setVal] = React.useState(initial||"");
  const [saved, setSaved] = React.useState(false);
  React.useEffect(()=>{ setVal(initial||""); },[evId, initial]);
  const handleSave = ()=>{
    onSave(val);
    setSaved(true);
    setTimeout(()=>setSaved(false), 2000);
  };
  return (
    <div>
      {label&&<label style={{display:"block",fontSize:12,color:"#64748B",fontWeight:600,marginBottom:4}}>{label}</label>}
      <textarea
        value={val}
        onChange={e=>{ setVal(e.target.value); setSaved(false); }}
        rows={3}
        placeholder={placeholder||"Ketik catatan..."}
        style={{width:"100%",padding:"10px 12px",borderRadius:10,
          border:"1.5px solid "+(saved?"#6EE7B7":"#E2E8F0"),
          fontSize:13,color:"#0F172A",resize:"vertical",
          background:saved?"#F0FDF4":"white",
          boxSizing:"border-box",transition:"border-color 0.2s,background 0.2s",
          outline:"none"}}
        onKeyDown={e=>{ if((e.ctrlKey||e.metaKey)&&e.key==="Enter") handleSave(); }}
      />
      <div style={{display:"flex",alignItems:"center",gap:8,marginTop:6}}>
        <button
          onClick={e=>{e.stopPropagation();handleSave();}}
          style={{padding:"9px 20px",borderRadius:9,border:"none",
            background:saved?"#059669":(btnColor||NAVY),
            color:"white",cursor:"pointer",fontSize:12,fontWeight:700,
            transition:"background 0.2s",flexShrink:0}}>
          {saved?"✓ Tersimpan":"Simpan Catatan"}
        </button>
        <span style={{fontSize:12,color:"#94A3B8"}}>Ctrl+Enter untuk simpan cepat</span>
      </div>
    </div>
  );
}


function WKKehadiran({ev,upd,showT,setDelegTarget,role}){
  const isAjudan=role==="ajudan_walikota";
  const locked=isKehadiranLocked(ev);
  if(locked)return <div><KehadiranLockedBanner/></div>;
  return <div>
    {isAjudan&&<div style={{background:"#FFF8E1",border:"1.5px solid #FBC02D",borderRadius:9,padding:"8px 12px",marginBottom:12,display:"flex",gap:8,alignItems:"flex-start"}}>
      <span style={{fontSize:16,flexShrink:0}}>⚠️</span>
      <div style={{fontSize:13,color:"#7C4D00",lineHeight:1.5}}><strong>Perhatian Ajudan:</strong> Pastikan Anda telah mengonfirmasi langsung ke Pimpinan sebelum mengisi kehadiran ini. Semua input yang Anda buat akan tercatat sebagai <em>"diisi oleh Ajudan"</em>.</div>
    </div>}
    {ev.statusWK&&ev.statusWK_by==="ajudan"&&!isAjudan&&<div style={{background:"#FFF3E0",border:"1px solid #FFB74D",borderRadius:7,padding:"6px 10px",marginBottom:8,fontSize:13,color:"#E65100"}}>ℹ️ Status kehadiran ini diisi oleh Ajudan. Tekan Ubah bila tidak sesuai.</div>}
    <div style={{fontSize:12,fontWeight:700,color:NAVY,marginBottom:10}}>{isAjudan?"Input Kehadiran Wali Kota":"Konfirmasi Kehadiran"}</div>
    <div style={{marginBottom:12}}>
      <KonfirmasiKehadiran ev={ev} sisi="wk" oleh={isAjudan?"ajudan":"walikota"} saya={!isAjudan} upd={upd} showT={showT} pesan={isAjudan?"Wali Kota":""}/>
    </div>
    {!isAjudan&&<div><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Catatan untuk Tim</label>
      <CatatanInput evId={ev.id} initial={ev.catatanPimpinan} onSave={v=>{upd(ev.id,{catatanPimpinan:v});showT("Catatan disimpan");}} btnColor={NAVY} placeholder="Arahan atau permintaan khusus..."/>
    </div>}
  </div>;
}

// ── WWKKehadiran component (Wakil Wali Kota & Ajudan WWK) ──
function WWKKehadiran({ev,upd,showT,setDelegTarget,role}){
  const isAjudan=role==="ajudan_wakilwalikota";
  const locked=isKehadiranLocked(ev);
  if(locked)return <div style={{marginTop:isAjudan?12:0}}><KehadiranLockedBanner/></div>;
  return <div style={{marginTop:isAjudan?12:0}}>
    {isAjudan&&<div style={{background:"#FFF8E1",border:"1.5px solid #FBC02D",borderRadius:9,padding:"8px 12px",marginBottom:12,display:"flex",gap:8,alignItems:"flex-start"}}>
      <span style={{fontSize:16,flexShrink:0}}>⚠️</span>
      <div style={{fontSize:13,color:"#7C4D00",lineHeight:1.5}}><strong>Perhatian Ajudan:</strong> Pastikan Anda telah mengonfirmasi langsung ke Pimpinan sebelum mengisi kehadiran ini. Input ini akan tercatat <em>"diisi oleh Ajudan"</em>.</div>
    </div>}
    {ev.statusWWK&&ev.statusWWK_by==="ajudan"&&!isAjudan&&<div style={{background:"#FFF3E0",border:"1px solid #FFB74D",borderRadius:7,padding:"6px 10px",marginBottom:8,fontSize:13,color:"#E65100"}}>ℹ️ Status kehadiran ini diisi oleh Ajudan. Tekan Ubah bila tidak sesuai.</div>}
    <div style={{fontSize:12,fontWeight:700,color:GREEN,marginBottom:7}}>{isAjudan?"Input Kehadiran Wakil Wali Kota":"Konfirmasi Kehadiran"}</div>
    {ev.delegasiKeWWK&&role==="wakilwalikota"&&<button onClick={()=>{upd(ev.id,{statusWK:null,delegasiKeWWK:false,perwakilanWK:"",statusWWK:"",statusWWK_by:""});showT("Disposisi dari WK dibatalkan","warn");}} style={{width:"100%",padding:"8px",borderRadius:9,border:"1.5px dashed #fca5a5",background:"white",color:"#dc2626",cursor:"pointer",fontSize:12,fontWeight:700,marginBottom:8}}>↩ Batalkan Disposisi dari Wali Kota</button>}
    <div style={{marginBottom:12}}>
      <KonfirmasiKehadiran ev={ev} sisi="wwk" oleh={isAjudan?"ajudan":"wakilwalikota"} saya={!isAjudan} upd={upd} showT={showT} pesan={isAjudan?"Wakil Wali Kota":""}/>
    </div>
    {!isAjudan&&<div><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:4}}>Catatan untuk Tim</label>
      <CatatanInput evId={ev.id} initial={ev.catatanPimpinan} onSave={v=>{upd(ev.id,{catatanPimpinan:v});showT("Catatan disimpan");}} btnColor={GREEN} placeholder="Arahan..."/>
    </div>}
  </div>;
}

// ── AdminRK Konfirmasi Kehadiran component ──
function AdminRKKehadiran({ev,upd,showT,setDelegTarget}){
  const locked=isKehadiranLocked(ev);
  const forWK=(ev.untukPimpinan||[]).includes("walikota");
  const forWWK=(ev.untukPimpinan||[]).includes("wakilwalikota")||ev.delegasiKeWWK;
  const Badge=()=><span style={{fontSize:12,color:"#92400E",background:"#FEF3C7",padding:"2px 7px",borderRadius:20,border:"1px solid #FDE68A",fontWeight:600}}>✏️ Admin RK</span>;
  if(locked)return <div style={{marginBottom:14}}><KehadiranLockedBanner/></div>;
  return <div style={{marginBottom:14,borderRadius:12,border:"1.5px solid #FDE68A",overflow:"hidden"}}>
    <div style={{background:"#FFFBEB",padding:"8px 12px",display:"flex",alignItems:"center",gap:7,borderBottom:"1px solid #FDE68A"}}>
      <span style={{fontSize:14}}>✏️</span>
      <span style={{fontSize:13,fontWeight:700,color:"#92400E"}}>Input Kehadiran Pimpinan</span>
      <span style={{fontSize:12,color:"#92400E",marginLeft:"auto",background:"#FEF3C7",padding:"2px 7px",borderRadius:20,border:"1px solid #FDE68A"}}>dicatat sebagai Admin RK</span>
    </div>
    <div style={{padding:"10px 12px"}}>
      {/* ── WALI KOTA ── */}
      {forWK&&!ev.delegasiKeWWK&&<div style={{marginBottom:14}}>
        <div style={{fontSize:13,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:7}}>Wali Kota</div>
        {(ev.statusWK||ev.delegasiKeWWK)&&<div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8,padding:"6px 10px",borderRadius:8,background:ev.delegasiKeWWK?"#EDE9FE":ev.statusWK==="hadir"?"#DCFCE7":ev.statusWK==="tidak_hadir"?"#FEE2E2":"#FEF3C7",border:"1px solid "+(ev.delegasiKeWWK?"#C4B5FD":ev.statusWK==="hadir"?"#86EFAC":ev.statusWK==="tidak_hadir"?"#FCA5A5":"#FDE68A")}}>
          <span style={{fontSize:14}}>{ev.delegasiKeWWK?"↩":ev.statusWK==="hadir"?"✅":ev.statusWK==="tidak_hadir"?"❌":"↗"}</span>
          <span style={{fontSize:12,fontWeight:700,color:ev.delegasiKeWWK?"#7C3AED":ev.statusWK==="hadir"?"#065F46":ev.statusWK==="tidak_hadir"?"#991B1B":"#92400E",flex:1}}>
            {ev.delegasiKeWWK?"Didelegasikan ke Wakil Wali Kota":ev.statusWK==="hadir"?"Wali Kota Hadir":ev.statusWK==="tidak_hadir"?"Wali Kota Tidak Hadir":ev.statusWK==="diwakilkan"?"Diwakilkan"+(ev.perwakilanWK?" ke "+ev.perwakilanWK:""):"—"}
          </span>
          <Badge/>
        </div>}
        {!ev.statusWK&&!ev.delegasiKeWWK&&<>
          <div style={{display:"flex",gap:7,marginBottom:7}}>
            <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWK:"hadir",delegasiKeWWK:false,perwakilanWK:"",statusWK_by:"admin_rk"});showT("WK Hadir — dicatat Admin RK");}}
              style={{flex:1,padding:"10px 6px",borderRadius:10,cursor:"pointer",fontWeight:800,fontSize:12,border:"2px solid #15803D",background:"white",color:"#15803D"}}>✓ Hadir</button>
            <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWK:"tidak_hadir",statusWK_by:"admin_rk"});showT("WK Tidak Hadir — dicatat Admin RK");}}
              style={{flex:1,padding:"10px 6px",borderRadius:10,cursor:"pointer",fontWeight:800,fontSize:12,border:"2px solid #991B1B",background:"white",color:"#991B1B"}}>✗ Tidak Hadir</button>
          </div>
          <div style={{display:"flex",gap:7}}>
            <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWK:"diwakilkan",delegasiKeWWK:true,perwakilanWK:"",statusWK_by:"admin_rk"});showT("WK Delegasi ke WWK — dicatat Admin RK");}}
              style={{flex:1,padding:"9px 6px",borderRadius:10,cursor:"pointer",fontWeight:700,fontSize:13,border:"2px solid #7C3AED",background:"white",color:"#7C3AED"}}>↩ Delegasi ke Wakil WK</button>
            <button onClick={e=>{e.stopPropagation();setDelegTarget({id:ev.id,side:"wk_adminrk"});}}
              style={{flex:1,padding:"9px 6px",borderRadius:10,cursor:"pointer",fontWeight:700,fontSize:13,border:"2px solid #0284C7",background:"white",color:"#0284C7"}}>↗ Wakilkan ke Jajaran</button>
          </div>
        </>}
        {ev.statusWK==="diwakilkan"&&!ev.delegasiKeWWK&&<div style={{marginTop:8}}>
          <div style={{fontSize:13,color:"#64748B",marginBottom:5,fontWeight:600}}>Pilih pejabat yang mewakili:</div>
          <div style={{display:"flex",flexDirection:"column",gap:5,marginBottom:7}}>
            <DaftarPejabat daftar={daftarPejabat()} nilai={ev.perwakilanWK||""} jarak={5} tombol={p=><button key={p} onClick={e=>{e.stopPropagation();upd(ev.id,{perwakilanWK:p});showT("Diwakilkan ke "+p);}}
              style={{padding:"8px 11px",borderRadius:8,border:"1.5px solid "+(ev.perwakilanWK===p?"#0284C7":"#E2E8F0"),background:ev.perwakilanWK===p?"#EFF6FF":"white",color:ev.perwakilanWK===p?"#0284C7":"#334155",cursor:"pointer",fontSize:12,textAlign:"left",fontWeight:ev.perwakilanWK===p?700:400}}>{p}<KeteranganTugas ev={ev} nama={p} kosong={false}/></button>}/>
            <IsianWakil nilai={ev.perwakilanWK&&!daftarPejabat().includes(ev.perwakilanWK)?ev.perwakilanWK:""} onSimpan={v=>upd(ev.id,{perwakilanWK:v})}
              placeholder="Pejabat lainnya (ketik nama)..." style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid #E2E8F0",fontSize:12}}/>
          </div>
        </div>}
        {(ev.statusWK||ev.delegasiKeWWK)&&<button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWK:null,delegasiKeWWK:false,perwakilanWK:"",statusWK_by:null});showT("Status WK direset","warn");}}
          style={{width:"100%",marginTop:6,padding:"7px",borderRadius:9,border:"1.5px dashed #94A3B8",background:"#F8FAFC",color:"#64748B",cursor:"pointer",fontSize:13,fontWeight:600}}>↩ Reset Status Wali Kota</button>}
      </div>}
      {/* ── WAKIL WALI KOTA ── */}
      {(forWWK||ev.delegasiKeWWK)&&<div>
        <div style={{fontSize:13,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:7}}>
          Wakil Wali Kota{ev.delegasiKeWWK&&<span style={{fontSize:12,fontWeight:700,color:"#7C3AED",background:"#EDE9FE",padding:"2px 7px",borderRadius:20,marginLeft:6}}>menerima delegasi WK</span>}
        </div>
        {ev.statusWWK&&<div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8,padding:"6px 10px",borderRadius:8,background:ev.statusWWK==="hadir"?"#DCFCE7":ev.statusWWK==="tidak_hadir"?"#FEE2E2":"#FEF3C7",border:"1px solid "+(ev.statusWWK==="hadir"?"#86EFAC":ev.statusWWK==="tidak_hadir"?"#FCA5A5":"#FDE68A")}}>
          <span style={{fontSize:14}}>{ev.statusWWK==="hadir"?"✅":ev.statusWWK==="tidak_hadir"?"❌":"↗"}</span>
          <span style={{fontSize:12,fontWeight:700,color:ev.statusWWK==="hadir"?"#065F46":ev.statusWWK==="tidak_hadir"?"#991B1B":"#92400E",flex:1}}>
            {ev.statusWWK==="hadir"?"Wakil Wali Kota Hadir":ev.statusWWK==="tidak_hadir"?"Wakil Wali Kota Tidak Hadir":"Diwakilkan"+(ev.perwakilanWWK?" ke "+ev.perwakilanWWK:"")}
          </span>
          <Badge/>
        </div>}
        {!ev.statusWWK&&<>
          <div style={{display:"flex",gap:7,marginBottom:7}}>
            <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"hadir",statusWWK_by:"admin_rk",delegasiWWKJajaran:false,perwakilanWWK:""});showT("WWK Hadir — dicatat Admin RK");}}
              style={{flex:1,padding:"10px 6px",borderRadius:10,cursor:"pointer",fontWeight:800,fontSize:12,border:"2px solid #15803D",background:"white",color:"#15803D"}}>✓ Hadir</button>
            <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"tidak_hadir",statusWWK_by:"admin_rk"});showT("WWK Tidak Hadir — dicatat Admin RK");}}
              style={{flex:1,padding:"10px 6px",borderRadius:10,cursor:"pointer",fontWeight:800,fontSize:12,border:"2px solid #991B1B",background:"white",color:"#991B1B"}}>✗ Tidak Hadir</button>
          </div>
          <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"diwakilkan",delegasiWWKJajaran:true,statusWWK_by:"admin_rk"});showT("WWK Diwakilkan — pilih pejabat");}}
            style={{width:"100%",padding:"9px 6px",borderRadius:10,cursor:"pointer",fontWeight:700,fontSize:13,border:"2px solid #0284C7",background:"white",color:"#0284C7"}}>↗ Wakilkan ke Jajaran</button>
        </>}
        {ev.statusWWK==="diwakilkan"&&<div style={{marginTop:8}}>
          <div style={{fontSize:13,color:"#64748B",marginBottom:5,fontWeight:600}}>Pilih pejabat yang mewakili:</div>
          <div style={{display:"flex",flexDirection:"column",gap:5,marginBottom:7}}>
            <DaftarPejabat daftar={daftarPejabat()} nilai={ev.perwakilanWWK||""} jarak={5} tombol={p=><button key={p} onClick={e=>{e.stopPropagation();upd(ev.id,{perwakilanWWK:p});showT("WWK diwakilkan ke "+p);}}
              style={{padding:"8px 11px",borderRadius:8,border:"1.5px solid "+(ev.perwakilanWWK===p?"#0284C7":"#E2E8F0"),background:ev.perwakilanWWK===p?"#EFF6FF":"white",color:ev.perwakilanWWK===p?"#0284C7":"#334155",cursor:"pointer",fontSize:12,textAlign:"left",fontWeight:ev.perwakilanWWK===p?700:400}}>{p}<KeteranganTugas ev={ev} nama={p} kosong={false}/></button>}/>
            <IsianWakil nilai={ev.perwakilanWWK&&!daftarPejabat().includes(ev.perwakilanWWK)?ev.perwakilanWWK:""} onSimpan={v=>upd(ev.id,{perwakilanWWK:v})}
              placeholder="Pejabat lainnya (ketik nama)..." style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid #E2E8F0",fontSize:12}}/>
          </div>
        </div>}
        {ev.statusWWK&&<button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:null,statusWWK_by:null,perwakilanWWK:"",delegasiWWKJajaran:false});showT("Status WWK direset","warn");}}
          style={{width:"100%",marginTop:6,padding:"7px",borderRadius:9,border:"1.5px dashed #94A3B8",background:"#F8FAFC",color:"#64748B",cursor:"pointer",fontSize:13,fontWeight:600}}>↩ Reset Status Wakil Wali Kota</button>}
      </div>}
    </div>
  </div>;
}

// ── App-level context (avoids Rules-of-Hooks violation from inner component definitions) ──
const AppCtx = React.createContext({});

// Konteks pemeriksaan naskah untuk komponen/kotak di dasbor.
function useNaskahCtx(){
  const {user,role,updAndSync,showT,askConfirm,getNamaByUsername}=React.useContext(AppCtx);
  return React.useMemo(()=>({
    user,role,updAndSync,showT,askConfirm,getNama:getNamaByUsername,
    kandidat:kandidatPenyusun(),unggahLampiran:unggahLampiranNaskah,kabar:kabarNaskah,perluNaskah:needsSambutan,
    // Pemeriksa menyunting langsung: versi baru + catatan riwayat + kabar ke penyusun.
    simpanSuntingan:async(ev,hasil)=>{
      const berkas=await unggahHasilEditor(ev.id,hasil);
      const patch=patchSunting(ev,user,new Date().toISOString(),berkas);
      updAndSync(ev.id,patch);
      showT("✏️ Suntingan tersimpan; penyusun diberi kabar");
      kabarNaskah("disunting",ev,patch.sambutanRiwayat[patch.sambutanRiwayat.length-1]);
    },
    kredit:ev=>sambutanKredit(ev).map(getNamaByUsername).join(" · "),
    BlokBerkas:BlokBerkasNaskah,
  }),[user,role,updAndSync,showT,askConfirm,getNamaByUsername]);
}
// Berkas naskah sambutan (lihat, unggah, tulis/sunting, ganti, hapus) untuk satu
// agenda. Dipakai di rincian kartu agenda dan di kotak antrean naskah dasbor,
// supaya penyusun bisa memperbaiki naskah dari tempat ia melihat tugasnya.
function BlokBerkasNaskah({ev}){
  const {role,user,handleSambutanUpload,commitSambutan,discardSambutan,updAndSync,showT,askConfirm}=React.useContext(AppCtx);
  return (
        <SambutanBlock ev={ev} pimpinan={role==="walikota"||role==="wakilwalikota"} canHapus={bolehHapus(user,ev)}
          canUpload={ev.alur==="disetujui"&&bolehSusun(user,ev)} onSimpanEditor={async(hasil)=>{const berkas=await unggahHasilEditor(ev.id,hasil);commitSambutan(ev.id,berkas);}} onUploadPdf={(f,name)=>handleSambutanUpload(ev.id,f,name)} onCommit={(patch)=>commitSambutan(ev.id,patch)} onDiscard={(patch)=>discardSambutan(patch)} onRemove={()=>askConfirm("Hapus Naskah Sambutan?","Berkas PDF dan DOCX naskah dihapus dari agenda ini. Penyusun perlu mengunggah ulang, dan penghapusan tercatat di jejak audit.",()=>{if(ev.sambutanFile&&!ev.sambutanFile.startsWith("data:"))storageDelete("sambutan",ev.sambutanFile).catch(e=>console.warn("Sync:",e?.message||e));if(ev.sambutanDocx&&!ev.sambutanDocx.startsWith("data:")&&!ev.sambutanDocx.startsWith("blob:"))storageDelete("sambutan",ev.sambutanDocx).catch(e=>console.warn("Sync:",e?.message||e));updAndSync(ev.id,{sambutanFile:null,sambutanNama:"",sambutanDocx:null,sambutanDocxNama:"",sambutanSah:false,sambutanKabag:null,sambutanSelesaiAt:null,sambutanStatus:ev.sambutanStatus==="perbaikan"?"perbaikan":null});showT("Naskah sambutan dihapus","warn");},"Ya, Hapus","#DC2626")}/>
  );
}
// Tab "Naskah": Kabag, Kasubbag Komdokpim (mode Bagian Umum: Kasubbag gabungan),
// penyusun (timkom), dan pengesah pengganti. Disisipkan sesudah tab Agenda.
function punyaTabNaskah(role,user){
  return role==="kabag"||samaPeran(role,"kasubbag_komdokpim")||role==="timkom"||bolehPeriksa(user);
}
function sisipTabNaskah(boleh,tabs){
  if(!boleh||tabs.some(t=>t.key==="naskah"))return tabs;
  const i=tabs.findIndex(t=>t.key==="tayang");
  const tab={key:"naskah",label:"Naskah",icon:"🎤"};
  return i<0?[...tabs.slice(0,-1),tab,tabs[tabs.length-1]]:[...tabs.slice(0,i+1),tab,...tabs.slice(i+1)];
}
// Pengganti kotak naskah di Antrian/Agenda: satu baris menuju tab Naskah.
function PintasanNaskah(){
  const ctx=useNaskahCtx();
  const {events,role,user,setTab,isMobile}=React.useContext(AppCtx);
  if(!punyaTabNaskah(role,user))return null;
  const n=hitungAksiNaskah(events,ctx);
  if(!n)return null;
  return <button type="button" onClick={()=>{setTab("naskah");window.scrollTo&&window.scrollTo(0,0);}}
    style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"12px 14px",marginBottom:14,borderRadius:14,border:"1.5px solid #DDD6FE",background:"#FAF5FF",cursor:"pointer",textAlign:"left",fontFamily:"inherit"}}>
    <span style={{fontSize:20}}>🎤</span>
    <span style={{flex:1,minWidth:0,fontSize:isMobile?13.5:14,fontWeight:700,color:"#5B21B6"}}>{n} naskah sambutan menunggu tindakan Anda</span>
    <span style={{fontSize:13,fontWeight:800,color:"#6D28D9",whiteSpace:"nowrap"}}>Buka ›</span>
  </button>;
}
// Tab "Naskah" dan lencana jumlah tindakannya.
function HalamanNaskahTab(){
  const ctx=useNaskahCtx();
  const {events,isMobile}=React.useContext(AppCtx);
  return <div style={{padding:isMobile?"12px 14px 24px":"18px 24px 32px"}}><HalamanNaskah events={events} ctx={ctx}/></div>;
}
function LencanaNaskah(){
  const ctx=useNaskahCtx();
  const {events}=React.useContext(AppCtx);
  const n=hitungAksiNaskah(events,ctx);
  if(!n)return null;
  return <span style={{position:"absolute",top:6,right:"calc(50% - 16px)",background:"#7C3AED",color:"white",borderRadius:999,minWidth:16,height:16,padding:"0 4px",fontSize:11,fontWeight:900,display:"flex",alignItems:"center",justifyContent:"center"}}>{n}</span>;
}
function AlurNaskahPanel({ev}){
  const ctx=useNaskahCtx();
  return <AlurNaskah ev={ev} ctx={ctx}/>;
}


// ── AppCtx: provides App-scope deps to components outside App ──

// ==================== EVENT CARD (mobile) ====================
const jamWITA=w=>{try{return w?new Date(w).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Makassar"}).replace(":","."):"";}catch{return"";}};
const LABEL_KABAR={dibaca:"✓✓ dibaca",sampai:"✓✓ sampai di HP",terkirim:"✓ terkirim"};

/**
 * Sespri: status disposisi kehadiran pimpinannya dan kabar kepada pejabat —
 * penunjukan, juga pembatalan bagi pejabat yang disposisinya dicabut.
 * Jalur utama WA otomatis ke nomor di Buku Pejabat sesudah masa tenang
 * (api/_disposisi.js); Sespri meneruskan dari WhatsApp-nya sendiri bila
 * otomatis mati, gagal, atau nomor pejabat belum ada.
 */
function PanelTeruskanSespri({ev,role}){
  const {updAndSync,showT}=React.useContext(AppCtx);
  const st=useStatusDisposisi();
  const [sibuk,setSibuk]=useState(false);
  const pim=PIM_SESPRI[role];
  const kini=keadaanKehadiran(ev,pim);
  const tugas=kabarAgenda(ev,pim,st);
  // Tautan konfirmasi untuk penunjukan yang diteruskan manual (diambil lebih
  // dulu, supaya WhatsApp tetap terbuka langsung saat tombol ditekan).
  const [tautan,setTautan]=useState({ke:"",url:""});
  const perluTautan=tugas.some(t=>t.jenis==="penunjukan"&&!t.otomatisOk);
  useEffect(()=>{
    if(!perluTautan||!kini.wakil||tautan.ke===kini.wakil)return;
    let hidup=true;ambilTautanKonfirmasi(ev.id,pim,kini.wakil).then(url=>{if(hidup)setTautan({ke:kini.wakil,url});});
    return()=>{hidup=false;};
  },[perluTautan,ev.id,pim,kini.wakil,tautan.ke]);
  const opsi={bagianSingkat:namaBagianSingkat()};
  // Membuka WhatsApp sekaligus mencatat penanda. Yang tercatat adalah
  // "sudah dibuka untuk diteruskan": aplikasi tidak dapat memastikan pesan
  // benar-benar terkirim dari WhatsApp Sespri.
  const teruskan=t=>e=>{
    e.stopPropagation();
    const teks=t.jenis==="pembatalan"?pesanPencabutan(ev,pim,t.ke,opsi):pesanPenunjukan(ev,pim,{...opsi,tautan:tautan.ke===t.ke?tautan.url:""});
    window.open(tautanWA(teks),"_blank","noopener");
    if(!t.selesai){updAndSync(ev.id,{_diteruskan:{pim,jenis:t.jenis,ke:t.ke}});showT("Ditandai sudah diteruskan ke "+t.ke);}
  };
  const kirimSekarang=async e=>{
    e.stopPropagation();setSibuk(true);
    const h=await kirimOtomatis(ev.id,{segera:true});setSibuk(false);
    if(h?.error)showT("WA otomatis: "+h.error,"error");
    else if(h?.sedang)showT("Sedang dikirim dari perangkat lain — status diperbarui sebentar lagi","info");
    else showT((h?.hasil||[]).some(x=>x.status==="terkirim")?"✅ WA otomatis terkirim":"Tidak ada yang terkirim — periksa Buku Pejabat atau teruskan manual","warn");
  };
  const warna=kini.status==="diwakilkan"?"#7C3AED":kini.status==="hadir"?"#059669":kini.status==="tidak_hadir"?"#DC2626":"#B45309";
  const tombol={display:"flex",alignItems:"center",justifyContent:"center",gap:6,width:"100%",padding:"10px 12px",borderRadius:10,fontSize:13,fontWeight:700,cursor:"pointer"};
  const kecil={padding:"6px 10px",borderRadius:8,border:"1px solid #CBD5E1",background:"white",fontSize:12,fontWeight:600,color:"#475569",cursor:"pointer",whiteSpace:"nowrap"};
  return <div onClick={e=>e.stopPropagation()} style={{marginTop:12,cursor:"default",padding:"10px 12px",borderRadius:12,background:"#F8FAFC",border:"1.5px solid #E2E8F0"}}>
    <div style={{fontSize:11,fontWeight:800,letterSpacing:0.4,color:"#64748B"}}>DISPOSISI KEHADIRAN {LABEL_PIMPINAN[pim].toUpperCase()}</div>
    <div style={{fontSize:14,fontWeight:700,color:warna,marginTop:3}}>{kini.status==="diwakilkan"?"🔁 ":kini.status==="hadir"?"✅ ":kini.status==="tidak_hadir"?"❌ ":"⏳ "}{labelKeadaan(kini)}</div>
    {tugas.length>0&&<div style={{display:"grid",gap:8,marginTop:8}}>
      {tugas.map(t=>{
        const batal=t.jenis==="pembatalan";
        const apa=batal?"Pembatalan":"Penunjukan";
        let isi;
        if(t.otomatisOk) isi=<div style={{fontSize:13,fontWeight:700,color:"#166534"}}>✅ {apa} terkirim otomatis ke {t.ke}<div style={{fontSize:12,fontWeight:500,color:"#64748B"}}>WA {LABEL_KABAR[t.kode]} · pukul {jamWITA(t.waktu)} WITA</div></div>;
        else if(t.kode==="manual") isi=<div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{flex:1,fontSize:13,fontWeight:700,color:"#166534"}}>✅ {apa} sudah diteruskan ke {t.ke}<div style={{fontSize:12,fontWeight:500,color:"#64748B"}}>manual · pukul {jamWITA(t.waktu)} WITA</div></div>
            <button onClick={teruskan(t)} style={kecil}>Kirim ulang</button>
          </div>;
        else if(t.kode==="tenang"||t.kode==="menunggu") isi=<div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{flex:1,fontSize:13,fontWeight:700,color:"#475569"}}>⏳ {apa} ke {t.ke}
              <div style={{fontSize:12,fontWeight:500,color:"#64748B"}}>{t.kode==="tenang"?"Masa tenang — WA otomatis dikirim pukul "+jamWITA(t.tenangPada)+" WITA bila disposisi tidak berubah lagi":"Sedang dikirim otomatis…"}</div></div>
            <button onClick={kirimSekarang} disabled={sibuk} style={kecil}>{sibuk?"…":"Kirim sekarang"}</button>
          </div>;
        else {
          const sebab=t.kode==="gagal"?"❌ WA otomatis ke "+t.ke+" gagal terkirim.":t.kode==="tanpa_nomor"?"⚠️ Nomor "+t.ke+" belum ada di Buku Pejabat.":null;
          isi=<>
            {sebab&&<div style={{fontSize:12.5,fontWeight:700,color:"#B45309",marginBottom:4}}>{sebab} Mohon teruskan manual.</div>}
            <div style={{display:"flex",gap:6}}>
              <button onClick={teruskan(t)} style={{...tombol,flex:1,...(batal?{border:"1.5px solid #FCA5A5",background:"#FEF2F2",color:"#991B1B"}:{border:"1.5px solid #86EFAC",background:"#F0FDF4",color:"#166534"})}}>{batal?"⛔ Kabari pembatalan ke ":"📨 Teruskan penunjukan ke "}{t.ke}</button>
              {t.kode==="gagal"&&<button onClick={kirimSekarang} disabled={sibuk} style={kecil}>{sibuk?"Mengirim…":"↻ Coba lagi"}</button>}
            </div>
          </>;
        }
        const sampai=t.otomatisOk||t.kode==="manual";
        const jw=t.jawaban;
        const konfirmasi=batal||!sampai?null:jw?.jawaban==="hadir"
          ?<div style={{marginTop:4,fontSize:12.5,fontWeight:700,color:"#166534"}}>🙋 {t.ke} konfirmasi <b>hadir</b> · {jamWITA(jw.waktu)} WITA{jw.oleh==="sekretaris"?", dijawab Sekretaris Sekda":""}</div>
          :jw?<div style={{marginTop:4,fontSize:12.5,fontWeight:700,color:"#92400E",background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:8,padding:"6px 8px"}}>⚠️ Keterangan {t.ke} ({jamWITA(jw.waktu)}{jw.oleh==="sekretaris"?", dari Sekretaris Sekda":""}): “{jw.keterangan}” — mohon ditindaklanjuti</div>
          :<div style={{marginTop:4,fontSize:12,color:"#64748B"}}>⏳ {t.ke} belum konfirmasi kehadiran</div>;
        return <div key={t.jenis+t.ke}>
          {batal&&<div style={{fontSize:13,color:"#B91C1C",marginBottom:4}}>⛔ Disposisi kepada <b>{t.ke}</b> telah dicabut</div>}
          {isi}
          {konfirmasi}
        </div>;
      })}
    </div>}
  </div>;
}

/**
 * Untuk Kabag, Kasubbag, dan Admin RK: pantauan kabar disposisi kehadiran —
 * hijau bila sudah sampai (WA otomatis atau diteruskan Sespri), abu-abu bila
 * dalam masa tenang/sedang dikirim, jingga bila menunggu Sespri.
 */
function TandaTerusan({ev}){
  const st=useStatusDisposisi();
  const daftar=["wk","wwk"].flatMap(pim=>kabarAgenda(ev,pim,st));
  if(!daftar.length)return null;
  const gaya={hijau:{background:"#F0FDF4",border:"1px solid #BBF7D0",color:"#166534"},abu:{background:"#F8FAFC",border:"1px solid #E2E8F0",color:"#475569"},jingga:{background:"#FFF7ED",border:"1px solid #FED7AA",color:"#9A3412"}};
  return <div style={{marginTop:6,display:"grid",gap:4}}>
    {daftar.map(t=>{
      const apa=(t.jenis==="pembatalan"?"pembatalan ke ":"penunjukan ke ")+t.ke;
      const sespri="Sespri "+(t.pim==="wk"?"WK":"WWK");
      const [teks,w]=t.otomatisOk?["✅ WA otomatis "+apa+" · "+LABEL_KABAR[t.kode]+" "+jamWITA(t.waktu),"hijau"]
        :t.kode==="manual"?["✅ "+sespri+" sudah meneruskan "+apa+" · "+jamWITA(t.waktu),"hijau"]
        :t.kode==="tenang"?["⏳ Masa tenang s.d. "+jamWITA(t.tenangPada)+": "+apa,"abu"]
        :t.kode==="menunggu"?["⏳ Sedang dikirim otomatis: "+apa,"abu"]
        :t.kode==="gagal"?["❌ WA otomatis gagal — menunggu "+sespri+": "+apa,"jingga"]
        :t.kode==="tanpa_nomor"?["📒 Nomor belum di Buku Pejabat — menunggu "+sespri+": "+apa,"jingga"]
        :["📨 Belum diteruskan "+sespri+": "+apa,"jingga"];
      const sampai=t.otomatisOk||t.kode==="manual";
      const jw=t.jenis==="penunjukan"&&sampai?t.jawaban:null;
      const tambah=t.jenis!=="penunjukan"||!sampai?"":jw?.jawaban==="hadir"?" · 🙋 hadir "+jamWITA(jw.waktu)+(jw.oleh==="sekretaris"?" (Sekretaris Sekda)":""):jw?"":" · ⏳ belum konfirmasi";
      return <React.Fragment key={t.pim+t.jenis+t.ke}>
        <div style={{fontSize:12,fontWeight:700,padding:"4px 8px",borderRadius:8,...gaya[w]}}>{teks}{tambah}</div>
        {jw&&jw.jawaban==="lain"&&<div style={{fontSize:12,fontWeight:700,padding:"4px 8px",borderRadius:8,...gaya.jingga}}>⚠️ Keterangan {t.ke}{jw.oleh==="sekretaris"?" (dari Sekretaris Sekda)":""}: “{jw.keterangan}”</div>}
      </React.Fragment>;
    })}
  </div>;
}

function EventCard({ev}){
  if(ev.tertutup)return <KartuTertutup ev={ev} tanggal={tanggalPanjang(ev.tanggal)} jam={fmtJamDuaZona(ev)} tujuan={tujuanPimpinanLabel(ev)}/>;
  return <EventCardPenuh ev={ev}/>;
}
function EventCardPenuh({ev}){
  const {expandedId,setExp,role,user,isMobile,getHari,fmt,fmtShort,todayStr,handleUndanganUpload,handleSambutanUpload,commitSambutan,discardSambutan,updAndSync,storageDelete,showT,upd,setDelegTarget,setTab,setForm,setEditId,setPenugasanEv,setEvaluasiEv,rejectTexts,setRT,askConfirm,deleteAndSync,PersonilBanner,cabutPersonilSatu}=React.useContext(AppCtx);
  const isPimpinanRole=role==="walikota"||role==="wakilwalikota";
  const exp=expandedId===ev.id;const hariEv=getHari(ev.tanggal);const isToday=ev.tanggal===todayStr();
  const ALUR_STEPS=[
    {key:"draft",           label:"Draft",    color:"#94A3B8"},
    {key:"menunggu_kasubbag",label:"Kasubbag",color:"#3B82F6"},
    {key:"menunggu_kabag",  label:"Kabag",    color:"#8B5CF6"},
    {key:"disetujui",       label:"Tayang",   color:"#10B981"},
  ];
  const alurIdx=ALUR_STEPS.findIndex(s=>s.key===ev.alur);
  const isPending=ev.alur==="menunggu_kasubbag"||ev.alur==="menunggu_kabag";
  const isDraft=ev.alur==="draft"||ev.alur==="ditolak";
  // Status waktu
  // "Selesai" dihitung dari jam selesai (atau dua jam bila tidak diisi), bukan
  // jam mulai — dulu acara yang masih berjalan sudah berlabel SELESAI.
  const nowMs=Date.now();
  const isPast=ev.alur==="disetujui"&&sudahSelesai(ev,nowMs);
  const isUpcoming=ev.alur==="disetujui"&&!isPast&&!!ev.tanggal;
  const isNow=ev.alur==="disetujui"&&sedangBerlangsung(ev,nowMs);
  const bertugas=!isPimpinanRole&&ev.alur==="disetujui"&&!isPast&&(ev.personil||[]).includes(user?.username);
  const borderColor=bertugas?"#34D399":isPending?"#F59E0B":isDraft?"#94A3B8":ev.alur==="ditolak"?"#EF4444":isToday&&isUpcoming?NAVY:"transparent";
  const cardBg="white";
  const cardOpacity=isPast?0.72:1;
  // Pimpinan melihat jawaban pejabat yang ditunjuknya, bukan "Hadir: <nama>":
  // pejabat yang ditunjuk belum tentu bersedia.
  const sisiSaya=role==="walikota"?"wk":role==="wakilwalikota"?"wwk":"";
  const status=useStatusDisposisi();
  const pakaiJawaban=!!sisiSaya&&isUpcoming&&!!jawabanWakil(ev,sisiSaya,status);
  const hadirStr=hadirOleh(pakaiJawaban?{...ev,[sisiSaya==="wk"?"statusWK":"statusWWK"]:"",...(sisiSaya==="wk"&&ev.delegasiKeWWK?{statusWWK:""}:{})}:ev);
  const anyPimpinan=(ev.untukPimpinan||[]).length>0||ev.delegasiKeWWK;
  const showMenungguKehadiran=!hadirStr&&!pakaiJawaban&&anyPimpinan&&isUpcoming;
  return <div id={"ev-"+ev.id} className="ev-card" style={{background:cardBg,borderRadius:16,marginBottom:10,boxShadow:"0 2px 12px rgba(0,0,0,0.07),0 0 0 1px rgba(0,0,0,0.04)",border:"1.5px solid "+borderColor,overflow:"hidden",opacity:cardOpacity}}>
    {!isPimpinanRole&&<ArahanPimpinan ev={ev} gaya={{border:"none",borderBottom:"1px solid #E0E7FF",borderRadius:0,padding:"7px 14px"}}/>}
    {isPimpinanRole&&ev.catatanPimpinan&&<div style={{background:"linear-gradient(90deg,#EEF2FF,#F5F3FF)",padding:"6px 14px",fontSize:13,color:"#4338CA",fontWeight:600,borderBottom:"1px solid #E0E7FF",display:"flex",alignItems:"center",gap:5}}>
      <span style={{fontSize:12}}>💬</span>{ev.catatanPimpinan}
    </div>}
    {/* Banner penugasan — semua role yang terlibat penugasan */}
    {["kabag","ajudan_walikota","ajudan_wakilwalikota","kasubbag_protokol","kasubbag_komdokpim","timkom",...PERAN_PETUGAS,"admin_rk","walpri","sespri_walikota","sespri_wakilwalikota",PERAN_SEKRETARIS_SEKDA].includes(role)&&ev.alur==="disetujui"&&<PersonilBanner ev={ev} role={role} user={user} setPenugasanEv={setPenugasanEv} setEvaluasiEv={setEvaluasiEv} onCabutPersonil={cabutPersonilSatu}/>}
    <div onClick={()=>setExp(exp?null:ev.id)} style={{padding:"14px",cursor:"pointer",userSelect:"none"}}>
      <div style={{display:"flex",alignItems:"flex-start",gap:11}}>
        {/* Date badge */}
        <div style={{background:isToday?"linear-gradient(145deg,"+NAVY+",#1E3254)":"#F6F8FC",borderRadius:12,padding:"8px 7px",textAlign:"center",minWidth:46,flexShrink:0,boxShadow:isToday?"0 4px 12px rgba(10,22,40,0.25)":"none"}}>
          <div style={{fontSize:8,color:isToday?"rgba(212,175,90,0.9)":"#94A3B8",fontWeight:800,textTransform:"uppercase",letterSpacing:1}}>{hariEv.slice(0,3)}</div>
          <div style={{fontSize:18,fontWeight:900,color:isToday?"white":"#1E293B",lineHeight:1.1}}>{ev.tanggal.slice(8)}</div>
          <div style={{fontSize:12,color:isToday?"rgba(255,255,255,0.6)":"#94A3B8",fontWeight:500,marginTop:1}}><JamRingkas ev={ev}/></div>
        </div>
        {/* Info */}
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:4,flexWrap:"wrap",marginBottom:5}}>
            {bertugas&&<span style={{fontSize:12,background:"#047857",color:"white",borderRadius:4,padding:"1px 6px",fontWeight:800}}>Anda bertugas</span>}
            <JenisBadge j={ev.jenisKegiatan}/>{/* Pimpinan hanya melihat jadwal yang sudah disetujui — label "Disetujui" tidak bermakna. */}
            {!(isPimpinanRole&&ev.alur==="disetujui"&&!ev.alurHapus&&!ev.alurEdit)&&<StatusPill alur={ev.alur} hapus={ev.alurHapus} usulan={ev.alurEdit}/>}
            {isPast&&<span style={{fontSize:12,background:"#E2E8F0",color:"#64748B",borderRadius:4,padding:"1px 5px",fontWeight:700,letterSpacing:0.3}}>SELESAI</span>}
            {isNow&&<span style={{fontSize:12,background:"linear-gradient(90deg,#0A1628,#1B4080)",color:"#C9A84C",borderRadius:4,padding:"1px 6px",fontWeight:800,letterSpacing:0.3,animation:"pulse 2s ease infinite"}}>BERLANGSUNG</span>}
            {isPending&&<span style={{fontSize:12,background:"#FEF3C7",color:"#92400E",borderRadius:4,padding:"1px 5px",fontWeight:700,letterSpacing:0.3}}>DIPROSES</span>}
            {isUpcoming&&!isToday&&<span style={{fontSize:12,background:"#EFF6FF",color:"#1D4ED8",borderRadius:4,padding:"1px 5px",fontWeight:700,letterSpacing:0.3}}>{relativeDate(ev.tanggal)||"AKAN DATANG"}</span>}
            {isToday&&isUpcoming&&<span style={{fontSize:12,background:"linear-gradient(90deg,#0A1628,#1B4080)",color:"#C9A84C",borderRadius:4,padding:"1px 5px",fontWeight:700,letterSpacing:0.3}}>HARI INI</span>}
            {/* Bagi pimpinan, "🎯 Wali Kota" pada jadwalnya sendiri tidak bermakna; tetap tampil bila bersama/istri/disposisi. */}
            {!(isPimpinanRole&&tujuanPimpinanLabel(ev)===(role==="walikota"?"Wali Kota":"Wakil Wali Kota"))&&<span style={{fontSize:12,padding:"2px 6px",borderRadius:10,background:"#EFF6FF",color:"#1E40AF",fontWeight:700,border:"1px solid #BFDBFE"}}>🎯 {tujuanPimpinanLabel(ev)}</span>}
          </div>
          <div style={{fontSize:14,fontWeight:700,color:"#0F1C2E",lineHeight:1.35,marginBottom:3,letterSpacing:"-0.1px"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
          {/* Satu baris teks yang boleh terlipat dua — dulu penyelenggara terhimpit
              menjadi tiga baris sempit sementara lokasi dipotong 130px. */}
          <div style={{fontSize:12,color:"#64748B",lineHeight:1.45,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>
            {ev.penyelenggara}{ev.lokasi&&<><span style={{color:"#CBD5E1"}}> · </span>{ev.lokasi}</>}
          </div>
          {(hadirStr||showMenungguKehadiran)&&
            <div style={{marginTop:4,fontSize:13,display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontSize:13}}>👤</span>
              {hadirStr
                ?<span style={{color:"#16A34A",fontWeight:600}}>Hadir: {hadirStr}</span>
                :<span style={{color:"#B45309",fontWeight:600}}>Menunggu konfirmasi kehadiran pimpinan</span>}
            </div>}
          {pakaiJawaban&&<BarisJawabanWakil ev={ev} sisi={sisiSaya}/>}
          {/* Naskah sambutan: pil kecil yang tenang; ketuk membuka pembaca layar penuh. */}
        </div>
        {/* Chevron */}
        <div style={{color:"#CBD5E1",fontSize:13,flexShrink:0,transition:"transform 0.25s cubic-bezier(0.34,1.56,0.64,1)",transform:exp?"rotate(180deg)":"none",marginTop:4}}>▼</div>
      </div>
      {/* Undangan & naskah langsung dari kartu, sebaris selebar kartu (kolom teks
          terlalu sempit di HP). Setelah kartu dibuka, rinciannya memuat tombolnya sendiri. */}
      {!exp&&(isPimpinanRole||ev.alur!=="disetujui"||isPast
        ?<PilBerkasKartu ev={ev} jarak={{marginTop:12}}/>
        :<div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:6,marginTop:12}}>
          <PilBerkasKartu ev={ev}/>
          {!isTerbatas(ev)&&<button type="button" onClick={e=>{e.stopPropagation();generateAndShareAgendaCard(ev);}} style={{minHeight:40,padding:"0 13px",borderRadius:20,border:"1px solid #CBD5E1",background:"white",color:"#334155",cursor:"pointer",fontSize:13,fontWeight:600}}>↗ Bagikan</button>}
        </div>)}
      {/* Sespri: disposisi kehadiran pimpinannya & tombol meneruskan, selalu tampak */}
      {PERAN_SESPRI.includes(role)&&ev.alur==="disetujui"&&<PanelTeruskanSespri ev={ev} role={role}/>}
      {PERAN_PANTAU_DISPOSISI.includes(role)&&isUpcoming&&<TandaTerusan ev={ev}/>}
    </div>
    {exp&&<ExpandedDetail ev={ev} hariEv={hariEv}/>}
    {/* Progress alur — khusus admin_rk & draft/menunggu */}
    {role==="admin_rk"&&ev.alur!=="disetujui"&&<div style={{padding:"0 14px 12px",display:"flex",flexDirection:"column",gap:4}}>
      <div style={{display:"flex",gap:3}}>
        {ALUR_STEPS.map((s,i)=>(
          <div key={s.key} style={{flex:1,height:4,borderRadius:2,
            background:ev.alur==="ditolak"&&s.key==="draft"?"#EF4444":i<=alurIdx?s.color:"#E2E8F0",
            transition:"background 0.3s"}}/>
        ))}
      </div>
      <div style={{display:"flex",justifyContent:"space-between"}}>
        {ALUR_STEPS.map((s,i)=>(
          <div key={s.key} style={{flex:1,textAlign:"center",fontSize:12,fontWeight:i===alurIdx?800:400,
            color:ev.alur==="ditolak"&&s.key==="draft"?"#EF4444":i<=alurIdx?s.color:"#CBD5E1",letterSpacing:0.2}}>
            {ev.alur==="ditolak"&&s.key==="draft"?"Ditolak":s.label}
          </div>
        ))}
      </div>
    </div>}
  </div>;
};


// ── GroupedEventList — tampilkan semua agenda dengan pemisah upcoming/past ──
// Digunakan saat filter "Semua" aktif (tidak ada filter tanggal)
// Menampilkan daftar panjang secara bertahap. Merender ratusan kartu agenda
// sekaligus membuat setiap ketikan di kolom Cari tertahan beberapa detik di
// HP (1.500 agenda ≈ 0,8 dtk per huruf di komputer). `dariAkhir`: ambil yang
// paling akhir (mis. agenda lampau terbaru) dan tombolnya memuat yang lebih
// lama di atas, supaya urutan tanggal tetap naik.
function BatasTampil({ list, awal = 40, langkah = 40, dariAkhir = false, children }) {
  const [n, setN] = React.useState(awal);
  React.useEffect(() => { setN(awal); }, [list.length, awal]);
  if (list.length <= n) return children(list);
  const sisa = list.length - n;
  const tombol = (
    <button onClick={() => setN(x => x + langkah)} className="btn-ios"
      style={{ display: "block", width: "100%", margin: "10px 0", padding: "11px", borderRadius: 12,
               border: "1.5px dashed #CBD5E1", background: "white", color: "#475569",
               cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
      {dariAkhir ? "↑ Tampilkan " + Math.min(langkah, sisa) + " agenda sebelumnya" : "↓ Tampilkan " + Math.min(langkah, sisa) + " agenda lagi"}
      <span style={{ fontWeight: 500, color: "#94A3B8" }}> · {sisa} belum ditampilkan</span>
    </button>
  );
  return dariAkhir
    ? <>{tombol}{children(list.slice(list.length - n))}</>
    : <>{children(list.slice(0, n))}{tombol}</>;
}

function GroupedEventList({ evList, isMobile, viewMode, lipatLalu }) {
  const [lihatLalu, setLihatLalu] = React.useState(!lipatLalu);
  const NAVY = "#0A1628", GOLD = "#C9A84C";
  // Acara yang sedang berlangsung tetap di "akan datang" sampai selesai.
  // (Dulu tanggal+jam WITA dibandingkan dengan jam UTC.)
  const nowMs = Date.now();
  const upcoming = evList.filter(e => !sudahSelesai(e, nowMs));
  const past     = evList.filter(e => sudahSelesai(e, nowMs));

  const renderList = (list) => {
    if (list.length === 0) return null;
    if (viewMode === "timeline") return <TimelineView evList={list}/>;
    if (isMobile) return <div>{list.map(ev => <EventCard key={ev.id} ev={ev}/>)}</div>;
    return <TableView evList={list}/>;
  };

  return (
    <div>
      {/* ── Bagian akan datang ── */}
      {upcoming.length > 0 && <>
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          margin: "4px 0 10px",
        }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 7,
            background: "linear-gradient(135deg,"+NAVY+",#1B3360)",
            borderRadius: 20, padding: "5px 14px",
          }}>
            <span style={{ fontSize: 12 }}>📅</span>
            <span style={{ fontSize: 13, fontWeight: 800, color: "white", letterSpacing: 0.5 }}>
              AKAN DATANG
            </span>
            <span style={{
              background: GOLD, color: NAVY,
              borderRadius: 20, padding: "1px 8px",
              fontSize: 12, fontWeight: 900,
            }}>{upcoming.length}</span>
          </div>
          <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg,#E2E8F0,transparent)" }}/>
        </div>
        <BatasTampil list={upcoming} awal={60}>{renderList}</BatasTampil>
      </>}

      {/* ── Pemisah dan bagian sudah berlalu ── */}
      {past.length > 0 && <>
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          margin: upcoming.length > 0 ? "22px 0 10px" : "4px 0 10px",
        }}>
          <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg,transparent,#E2E8F0)" }}/>
          <div style={{
            display: "flex", alignItems: "center", gap: 7,
            background: "#F1F5F9", borderRadius: 20, padding: "5px 14px",
            border: "1px solid #E2E8F0",
          }}>
            <span style={{ fontSize: 12 }}>📁</span>
            <span style={{ fontSize: 13, fontWeight: 800, color: "#64748B", letterSpacing: 0.5 }}>
              YANG SUDAH BERLALU BIARLAH BERLALU, NAMUN BISA DILIHAT BALIK JIKA PERLU
            </span>
            <span style={{
              background: "#E2E8F0", color: "#64748B",
              borderRadius: 20, padding: "1px 8px",
              fontSize: 12, fontWeight: 900,
            }}>{past.length}</span>
          </div>
          <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg,#E2E8F0,transparent)" }}/>
        </div>
        {lihatLalu
          ? <div style={{ opacity: 0.75 }}>
              <BatasTampil list={past} awal={20} dariAkhir>{renderList}</BatasTampil>
            </div>
          : <button onClick={() => setLihatLalu(true)} className="btn-ios"
              style={{ display: "block", width: "100%", padding: "11px", borderRadius: 12, border: "1.5px dashed #CBD5E1",
                       background: "white", color: "#475569", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
              ▼ Lihat {past.length} agenda yang sudah berlalu
            </button>}
      </>}

      {upcoming.length === 0 && past.length === 0 && (
        <div style={{ textAlign: "center", padding: "40px 20px", color: "#94A3B8" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Belum ada agenda</div>
        </div>
      )}
    </div>
  );
}

/** Satu baris saringan Agenda; kehadiran dan tanggal tertentu ada di tombol Saring. */
function BarisSaringAgenda({ isMobile, saring, setSaring, kehadiran, setKehadiran, cari, setCari, bukaCari, setBukaCari, jumlah }) {
  const [buka, setBuka] = React.useState(false);
  const khusus = ["tanggal","antara"].includes(saring.rentang);
  const aktif = khusus || kehadiran !== "semua";
  const hapus = () => { setKehadiran("semua"); if (khusus) setSaring({ rentang:"dekat", tanggal:"", dari:"", sampai:"" }); };
  const tepi = isMobile ? "8px" : "32px";
  const pil = on => ({ minHeight:isMobile?42:38, padding:isMobile?"0 4px":"0 16px", borderRadius:20, border:"1.5px solid "+(on?NAVY:"#CBD5E1"), background:on?NAVY:"white",
    color:on?"white":"#475569", cursor:"pointer", fontSize:isMobile?13:12.5, letterSpacing:isMobile?"-0.2px":undefined, fontWeight:700, whiteSpace:"nowrap", flex:isMobile?"1 0 auto":"0 0 auto" });
  const isian = { minHeight:38, padding:"0 10px", borderRadius:10, border:"1.5px solid #CBD5E1", fontSize:14, color:"#334155", background:"white", minWidth:0, flex:1 };
  const ket = [kehadiran==="terkonfirmasi"&&"Kehadiran terkonfirmasi", kehadiran==="menunggu"&&"Menunggu konfirmasi kehadiran",
    saring.rentang==="tanggal"&&saring.tanggal&&tanggalPanjang(saring.tanggal),
    saring.rentang==="antara"&&(saring.dari||saring.sampai)&&((saring.dari?tanggalPanjang(saring.dari):"awal")+" s.d. "+(saring.sampai?tanggalPanjang(saring.sampai):"seterusnya"))].filter(Boolean).join(" · ");
  return (
    <div style={{ background:"white", borderBottom:"1px solid #E4EAF2", flexShrink:0 }}>
      {bukaCari
        ? <div style={{ display:"flex", gap:8, padding:"8px "+tepi }}>
            <input autoFocus aria-label="Cari agenda" value={cari} onChange={e=>setCari(e.target.value)} placeholder="Cari acara, penyelenggara, lokasi" style={{ ...isian, fontSize:16, border:"2px solid "+NAVY }}/>
            <button type="button" onClick={()=>{setBukaCari(false);setCari("");}} style={{...pil(false),flex:"0 0 auto",padding:"0 14px"}}>Tutup</button>
          </div>
        : <div style={{ display:"flex", gap:isMobile?4:8, padding:"8px "+tepi, overflowX:"auto", scrollbarWidth:"none", alignItems:"center" }}>
            {[["dekat","Hari Ini"],["besok","Besok"],["minggu","Minggu Ini"],["semua","Semua"]].map(([k,l]) => (
              <button type="button" key={k} aria-pressed={saring.rentang===k} onClick={()=>setSaring({ rentang:k, tanggal:"", dari:"", sampai:"" })} style={pil(saring.rentang===k)}>{l}</button>
            ))}
            <button type="button" aria-expanded={buka} onClick={()=>setBuka(b=>!b)} style={{ ...pil(false), background:buka||aktif?"#DBEAFE":"#F1F5F9", borderColor:aktif?"#2563EB":"#F1F5F9", color:aktif?"#1D4ED8":"#475569" }}>Saring</button>
            <button type="button" aria-label="Cari agenda" onClick={()=>setBukaCari(true)} style={{ ...pil(false), padding:0, width:isMobile?42:38, flex:isMobile?"0 0 42px":"0 0 38px", background:"#F1F5F9", borderColor:"#F1F5F9", fontSize:15 }}>🔍</button>
          </div>}
      {bukaCari && cari.trim() && <div style={{ padding:"0 "+tepi+" 8px", fontSize:12.5, color:"#475569" }}>{jumlah} agenda ditemukan</div>}
      {buka && !bukaCari && <div style={{ padding:"4px "+tepi+" 12px", display:"grid", gap:10, maxWidth:560 }}>
        <div>
          <div style={{ fontSize:12.5, fontWeight:700, color:"#475569", marginBottom:6 }}>Kehadiran pimpinan</div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
            {[["semua","Semua"],["terkonfirmasi","Terkonfirmasi"],["menunggu","Menunggu"]].map(([k,l]) => (
              <button type="button" key={k} aria-pressed={kehadiran===k} onClick={()=>setKehadiran(k)} style={{...pil(kehadiran===k),flex:"0 0 auto",padding:"0 14px"}}>{l}</button>
            ))}
          </div>
        </div>
        <label style={{ fontSize:12.5, fontWeight:700, color:"#475569", display:"grid", gap:6 }}>Tanggal tertentu
          <input type="date" value={saring.tanggal} onChange={e=>setSaring({ rentang:e.target.value?"tanggal":"dekat", tanggal:e.target.value, dari:"", sampai:"" })} style={isian}/>
        </label>
        <div>
          <div style={{ fontSize:12.5, fontWeight:700, color:"#475569", marginBottom:6 }}>Rentang tanggal</div>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {[["dari","Dari tanggal"],["sampai","Sampai tanggal"]].map(([k,l]) => (
              <input key={k} type="date" aria-label={l} value={saring[k]} onChange={e=>{const n={...saring,tanggal:"",[k]:e.target.value};setSaring({...n,rentang:n.dari||n.sampai?"antara":"dekat"});}} style={isian}/>
            ))}
          </div>
        </div>
      </div>}
      {ket && <div style={{ background:"#EFF6FF", padding:"4px "+tepi, display:"flex", alignItems:"center", gap:8, fontSize:12.5, color:"#1D4ED8", fontWeight:600 }}>
        <span style={{ flex:1 }}>{ket}</span>
        <button type="button" onClick={hapus} style={{ minHeight:32, padding:"0 10px", border:"none", background:"transparent", color:"#1D4ED8", cursor:"pointer", fontSize:12.5, fontWeight:800 }}>✕ Hapus</button>
      </div>}
    </div>
  );
}

/** Daftar Agenda selain pimpinan. Pilihan Timeline ada di kanan judul. */
function DaftarAgendaStaf({ daftar, rentang, mencari, isMobile, tampilan, setTampilan, onSemua }) {
  const timeline = tampilan === "timeline";
  const isi = list => isMobile ? <div>{list.map(ev => <EventCard key={ev.id} ev={ev}/>)}</div> : <TableView evList={list}/>;
  const tombol = (
    <button type="button" aria-label={timeline?"Tampilkan sebagai kartu":"Tampilkan sebagai timeline"} onClick={()=>setTampilan(timeline?"cards":"timeline")}
      style={{ marginLeft:"auto", flexShrink:0, minHeight:40, padding:"0 4px 0 10px", border:"none", background:"transparent", color:"#1D4ED8", cursor:"pointer", fontSize:13.5, fontWeight:700 }}>
      {timeline ? "Lihat kartu" : "Lihat timeline"}
    </button>
  );
  const judul = (teks, ket, kanan) => (
    <div style={{ display:"flex", alignItems:"center", gap:8, minHeight:36, margin:"2px 2px 6px" }}>
      <span style={{ fontSize:15, fontWeight:800, color:NAVY }}>{teks}</span>
      <span style={{ fontSize:13, fontWeight:600, color:"#64748B" }}>{ket}</span>
      {kanan}
    </div>
  );
  const kosong = teks => <div style={{ background:"white", border:"1px solid #E2E8F0", borderRadius:12, padding:"14px", marginBottom:12, fontSize:13, color:"#475569" }}>{teks}</div>;

  if (rentang === "dekat" && !mencari) {
    const a = agendaTerdekat(daftar);
    if (timeline) return <>{judul("Terdekat", daftar.length+" agenda", tombol)}{daftar.length ? <TimelineView evList={daftar}/> : kosong("Belum ada agenda mendatang.")}</>;
    return <>
      {judul("Hari ini", tanggalPanjang(hariIniWita()), tombol)}
      {a.hariIni.length ? isi(a.hariIni) : kosong("Tidak ada agenda hari ini.")}
      {judul("Besok", tanggalPanjang(besokWita()))}
      {a.besok.length ? isi(a.besok) : kosong("Belum ada agenda besok.")}
      {a.berikut.length > 0 && <>{judul("Berikutnya", tanggalPanjang(a.tglBerikut))}{isi(a.berikut)}</>}
      <button type="button" onClick={onSemua} style={{ display:"block", width:"100%", minHeight:44, margin:"4px 0 12px", borderRadius:12, border:"1.5px solid #CBD5E1", background:"white", color:"#334155", cursor:"pointer", fontSize:13, fontWeight:700 }}>Lihat semua agenda</button>
    </>;
  }
  if (!daftar.length) return <EmptyState icon="🔍" message={rentang==="besok" && !mencari ? "Belum ada agenda besok" : "Tidak ada agenda ditemukan"} sub={mencari ? "Coba kata lain, atau pilih Semua." : "Coba pilih tanggal lain, atau pilih Semua."}/>;
  return <>
    {judul(daftar.length+" agenda", rentang==="besok" ? tanggalPanjang(besokWita()) : "", tombol)}
    {["minggu","semua"].includes(rentang) && !mencari && !timeline
      ? <GroupedEventList key={rentang} evList={daftar} isMobile={isMobile} viewMode="cards" lipatLalu/>
      : <BatasTampil list={daftar}>{d => timeline ? <TimelineView evList={d}/> : isi(d)}</BatasTampil>}
  </>;
}

// ==================== DESKTOP TABLE ROW ====================
function TableView({evList}){
  const {expandedId,setExp,role,user,isMobile,getHari,fmt,fmtShort,todayStr,handleUndanganUpload,handleSambutanUpload,commitSambutan,discardSambutan,updAndSync,storageDelete,showT,upd,setDelegTarget,setTab,setForm,setEditId,setPenugasanEv,setEvaluasiEv,rejectTexts,setRT,askConfirm,deleteAndSync,PersonilBanner}=React.useContext(AppCtx);
  return <div style={{background:"white",borderRadius:12,boxShadow:"0 1px 8px rgba(0,0,0,0.07)",overflow:"hidden"}}>
  <table className="ev-table">
    <thead><tr>
      <th>Tanggal</th>
      <th>Pukul</th>
      <th style={{minWidth:220}}>Nama Acara</th>
      <th>Jenis</th>
      <th>Penyelenggara</th>
      <th>Lokasi</th>
      <th>Pakaian</th>
      <th>Kehadiran</th>
      <th>Status</th>
      <th>Aksi</th>
    </tr></thead>
    <tbody>
      {evList.map(ev=>{
        if(ev.tertutup)return <tr key={ev.id} style={{background:"#F8FAFC"}}>
          <td><div style={{fontWeight:700,fontSize:12,color:"#334155",whiteSpace:"nowrap"}}>{getHari(ev.tanggal)}, {fmtShort(ev.tanggal)}</div></td>
          <td><span style={{fontWeight:700,fontSize:13,color:NAVY}}><JamRingkas ev={ev}/></span></td>
          <td colSpan={8} style={{fontSize:13,fontWeight:700,color:"#475569"}}>🔒 {ev.namaAcara} · {tujuanPimpinanLabel(ev)}</td>
        </tr>;
        const exp=expandedId===ev.id;const hariEv=getHari(ev.tanggal);const isToday=ev.tanggal===todayStr();
        const hadirStr=hadirOleh(ev);
        const anyPimpinan=(ev.untukPimpinan||[]).length>0||ev.delegasiKeWWK;
        const waitingLabel=anyPimpinan?"Menunggu konfirmasi":"—";
        return <><tr key={ev.id} id={"ev-"+ev.id} className="card-row" style={{cursor:"pointer"}} onClick={()=>setExp(exp?null:ev.id)}>
          <td><div style={{fontWeight:700,fontSize:12,color:isToday?NAVY:"#334155",whiteSpace:"nowrap"}}>{hariEv}, {fmtShort(ev.tanggal)}</div>{(isToday||relativeDate(ev.tanggal))&&<span style={{fontSize:12,color:isToday?"#2563eb":"#64748B",fontWeight:700}}>{isToday?"Hari ini":relativeDate(ev.tanggal)}</span>}</td>
          <td><span style={{fontWeight:700,fontSize:13,color:NAVY}}><JamRingkas ev={ev}/></span></td>
          <td><div style={{fontWeight:700,fontSize:13,color:"#0F2040",lineHeight:1.3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{display:"flex",gap:4,marginTop:3,flexWrap:"wrap"}}>
              <span style={{fontSize:12,padding:"1px 5px",borderRadius:10,background:"#EFF6FF",color:"#1E40AF",fontWeight:700,border:"1px solid #BFDBFE"}}>🎯 {tujuanPimpinanLabel(ev)}</span>
            </div>
            <ArahanPimpinan ev={ev} gaya={{marginTop:6}}/>
            {ev.alur==="disetujui"&&["kabag","kasubbag_protokol","kasubbag_komdokpim","admin_rk","timkom",...PERAN_PETUGAS].includes(role)&&(
              (ev.personil||[]).length>0
                ? <div style={{fontSize:12,color:"#065F46",marginTop:4,fontWeight:600,lineHeight:1.4,display:"flex",gap:4,flexWrap:"wrap",alignItems:"flex-start"}}>
                    <span style={{flexShrink:0}}>👥</span>
                    <span>{(ev.personil||[]).map(un=>(loadUsers().find(u=>u.username===un)?.nama||un)).join(", ")}</span>
                  </div>
                : null
            )}
            {(() => { const m=pramuTamuMelanggar(ev); return m.length>0 && (
              <div style={{fontSize:12,color:"#92400E",marginTop:4,fontWeight:600,lineHeight:1.45}}>
                ⚠️ Jadwal ini jatuh pada akhir pekan dan bukan audiensi tamu, tetapi
                Pramu Tamu masih tertugas: {m.map(un=>(loadUsers().find(u=>u.username===un)?.nama||un)).join(", ")}
              </div>); })()}
            {ev.alur==="disetujui"&&["kabag","kasubbag_protokol","kasubbag_komdokpim","admin_rk","timkom",...PERAN_PETUGAS].includes(role)&&(
              (ev.personil||[]).length>0
                ? null
                : <div style={{fontSize:12,color:"#92400E",marginTop:4,fontWeight:600}}>⚠️ Belum ada personil</div>
            )}
          </td>
          <td><JenisBadge j={ev.jenisKegiatan}/></td>
          <td style={{fontSize:12,color:"#475569",maxWidth:140,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ev.penyelenggara}</td>
          <td style={{fontSize:12,color:"#475569",maxWidth:130,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ev.lokasi||<span style={{color:"#cbd5e1"}}>-</span>}</td>
          <td style={{fontSize:13,color:"#475569",whiteSpace:"nowrap"}}>{ev.pakaian}</td>
          <td style={{fontSize:13,color:hadirStr?"#16A34A":"#9CA3AF",whiteSpace:"nowrap",maxWidth:140,overflow:"hidden",textOverflow:"ellipsis"}}>
            {hadirStr ? "Hadir: "+hadirStr : waitingLabel}
          </td>
          <td><StatusPill alur={ev.alur} hapus={ev.alurHapus} usulan={ev.alurEdit}/></td>
          <td><button onClick={e=>{e.stopPropagation();setExp(exp?null:ev.id);}} style={{padding:"5px 10px",borderRadius:7,border:"1.5px solid #e2e8f0",background:exp?"#EBF0FA":"white",color:exp?NAVY:"#64748b",cursor:"pointer",fontSize:13,fontWeight:700,whiteSpace:"nowrap"}}>{exp?"Tutup":"Detail"}</button></td>
        </tr>
        {exp&&<tr key={ev.id+"_exp"}><td colSpan={10} style={{padding:0,background:"#fafbfc",borderBottom:"2px solid #EBF0FA"}}>
          <div style={{padding:"16px 20px"}}><ExpandedDetail ev={ev} hariEv={hariEv}/></div>
        </td></tr>}</>
      })}
    </tbody>
  </table>
</div>;
}


// ── WeatherJarak (dipertahankan untuk kompatibilitas mundur) ─────
function WeatherJarak({tanggal, jam, lokasi}) {
  const WEATHER_KEY = import.meta.env.VITE_OPENWEATHER_KEY || "";
  // Tarakan lat/lon
  const LAT = "3.3169", LON = "117.5765";

  const [weather, setWeather] = React.useState(null);  // {icon, deskripsi, suhu, hujan, angin}
  const [jarak,   setJarak]   = React.useState(null);  // {jarak, durasi, ok}
  const [loadW,   setLoadW]   = React.useState(true);
  const [loadJ,   setLoadJ]   = React.useState(!!lokasi);

  // Ikon cuaca → emoji
  const iconEmoji = (code) => {
    if (!code) return "🌤";
    const c = code.replace("d","").replace("n","");
    const map = {
      "01":"☀️","02":"⛅","03":"🌥","04":"☁️",
      "09":"🌧","10":"🌦","11":"⛈","13":"❄️","50":"🌫"
    };
    return map[c] || "🌤";
  };

  // Fetch cuaca saat mount
  React.useEffect(() => {
    if (!WEATHER_KEY || !tanggal) { setLoadW(false); return; }

    const evDate = new Date(tanggal + "T" + (jam || "08:00") + ":00+08:00");
    const now    = new Date();
    const diffMs = evDate - now;
    const diffH  = diffMs / 3600000;

    if (diffMs < 0) { setLoadW(false); return; }  // acara sudah lewat

    (async () => {
      try {
        // OpenWeather 5-day forecast (gratis, tersedia sampai H+5)
        if (diffH <= 5 * 24) {
          const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${LAT}&lon=${LON}&appid=${WEATHER_KEY}&units=metric&lang=id&cnt=40`;
          const r = await fetch(url);
          const d = await r.json();
          if (d.cod === "200" && d.list) {
            // Cari slot prakiraan terdekat dengan waktu acara
            const evTs = evDate.getTime() / 1000;
            const closest = d.list.reduce((a,b) =>
              Math.abs(b.dt - evTs) < Math.abs(a.dt - evTs) ? b : a
            );
            setWeather({
              icon:      closest.weather?.[0]?.icon || "01d",
              deskripsi: closest.weather?.[0]?.description || "cerah",
              suhu:      Math.round(closest.main?.temp || 28),
              suhuMax:   Math.round(closest.main?.temp_max || 30),
              hujan:     Math.round((closest.pop || 0) * 100),  // % kemungkinan hujan
              angin:     Math.round((closest.wind?.speed || 0) * 3.6), // km/h
              kelembapan: closest.main?.humidity || 0,
            });
          }
        } else {
          // > 5 hari: hanya tampil cuaca hari ini sebagai gambaran umum
          const url = `https://api.openweathermap.org/data/2.5/weather?lat=${LAT}&lon=${LON}&appid=${WEATHER_KEY}&units=metric&lang=id`;
          const r = await fetch(url);
          const d = await r.json();
          if (d.cod === 200) {
            setWeather({
              icon:      d.weather?.[0]?.icon || "01d",
              deskripsi: "Hari ini: " + (d.weather?.[0]?.description || "cerah"),
              suhu:      Math.round(d.main?.temp || 28),
              hujan:     null,  // tidak relevan untuk > 5 hari
              angin:     Math.round((d.wind?.speed || 0) * 3.6),
              kelembapan: d.main?.humidity || 0,
              jauh:      true,  // flag: > 5 hari
            });
          }
        }
      } catch(e) {
        console.warn("[WeatherJarak] weather fetch error:", e.message);
      } finally {
        setLoadW(false);
      }
    })();
  }, [tanggal, jam, WEATHER_KEY]);

  // Fetch estimasi jarak
  React.useEffect(() => {
    if (!lokasi) { setLoadJ(false); return; }

    (async () => {
      try {
        const r = await fetch("/api/jarak?destination=" + encodeURIComponent(lokasi));
        const d = await r.json();
        if (d.ok) setJarak(d);
        else setJarak({ ok: false });
      } catch(e) {
        console.warn("[WeatherJarak] jarak fetch error:", e.message);
        setJarak({ ok: false });
      } finally {
        setLoadJ(false);
      }
    })();
  }, [lokasi]);

  const loading = loadW || loadJ;
  const NAVY = "#0A1628";

  // Tidak tampil jika tidak ada data sama sekali
  if (!loading && !weather && (!jarak || !jarak.ok)) return null;

  return (
    <div style={{
      display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap",
    }}>
      {/* ── Panel Cuaca ── */}
      <div style={{
        flex: "1 1 160px", minWidth: 0,
        background: weather?.hujan > 60
          ? "linear-gradient(135deg,#1e3a5f,#1d4ed8)"
          : "linear-gradient(135deg,#0c4a6e,#0284c7)",
        borderRadius: 12, padding: "10px 14px",
        display: "flex", alignItems: "center", gap: 10,
        boxShadow: "0 2px 8px rgba(2,132,199,0.2)",
      }}>
        {loadW
          ? <div style={{fontSize:13,color:"rgba(255,255,255,0.6)"}}>🌤 Mengambil prakiraan...</div>
          : weather
            ? <>
                <span style={{fontSize: 28, lineHeight: 1}}>{iconEmoji(weather.icon)}</span>
                <div style={{minWidth: 0}}>
                  <div style={{fontSize: 12, color: "rgba(255,255,255,0.65)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 1}}>
                    {weather.jauh ? "Cuaca Sekarang (Tarakan)" : "Prakiraan Hari H"}
                  </div>
                  <div style={{fontSize: 14, fontWeight: 800, color: "white", textTransform: "capitalize", lineHeight: 1.2}}>
                    {weather.deskripsi}
                  </div>
                  <div style={{display: "flex", gap: 8, marginTop: 3, flexWrap: "wrap"}}>
                    <span style={{fontSize: 13, color: "rgba(255,255,255,0.85)", fontWeight: 700}}>
                      🌡 {weather.suhu}°C
                    </span>
                    {weather.hujan !== null && (
                      <span style={{
                        fontSize: 13, fontWeight: 700,
                        color: weather.hujan > 60 ? "#FCD34D" : "rgba(255,255,255,0.7)"
                      }}>
                        💧 {weather.hujan}%{weather.hujan > 60 ? " ⚠️ persiapkan jas hujan" : ""}
                      </span>
                    )}
                    {weather.jauh && (
                      <span style={{fontSize: 12, color: "rgba(255,255,255,0.5)"}}>
                        (H+5 belum tersedia)
                      </span>
                    )}
                  </div>
                </div>
              </>
            : <div style={{fontSize:13,color:"rgba(255,255,255,0.5)"}}>Cuaca tidak tersedia</div>
        }
      </div>

      {/* ── Panel Jarak ── */}
      {lokasi && (
        <div style={{
          flex: "1 1 140px", minWidth: 0,
          background: "linear-gradient(135deg,#064e3b,#059669)",
          borderRadius: 12, padding: "10px 14px",
          display: "flex", alignItems: "center", gap: 10,
          boxShadow: "0 2px 8px rgba(5,150,105,0.2)",
        }}>
          <span style={{fontSize: 22, lineHeight: 1}}>🚗</span>
          <div style={{minWidth: 0}}>
            <div style={{fontSize: 12, color: "rgba(255,255,255,0.65)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 1}}>
              Dari Kantor Wali Kota
            </div>
            {loadJ
              ? <div style={{fontSize:13,color:"rgba(255,255,255,0.6)"}}>Menghitung rute...</div>
              : jarak?.ok
                ? <>
                    <div style={{fontSize: 15, fontWeight: 800, color: "white"}}>
                      ±{jarak.durasi}
                    </div>
                    <div style={{fontSize: 12, color: "rgba(255,255,255,0.7)"}}>
                      {jarak.jarak} · lewat jalan raya
                    </div>
                  </>
                : <div style={{fontSize:13,color:"rgba(255,255,255,0.5)"}}>Tidak tersedia</div>
            }
          </div>
        </div>
      )}
    </div>
  );
}


// ── KartuSorotanHariIni ─────────────────────────────────────────────────────
// Menampilkan agenda hari ini yang belum lewat, dengan cuaca + estimasi jarak
// Muncul di atas daftar agenda untuk semua role (kecuali role khusus pimpinan)
function KartuSorotanHariIni({ events, filterForRole, filterPimpinan, isMobile, showUnconfirmed, santai, ringkas }) {
  const ctx = React.useContext(AppCtx);
  const WEATHER_KEY = (import.meta?.env?.VITE_OPENWEATHER_KEY) || "";
  const LAT = "3.3169", LON = "117.5765";
  const now = new Date();
  const todayISO = new Date(Date.now() + 8*3600000).toISOString().slice(0,10);

  // Filter agenda hari ini yang sudah disetujui
  const agendaHariIni = events.filter(ev => {
    if (ev.alur !== "disetujui") return false;
    if (ev.tanggal !== todayISO) return false;
    // showUnconfirmed: tampilkan semua (lewat & belum), supaya pimpinan lihat gambaran penuh.
    // Selain itu sembunyikan yang sudah SELESAI — yang sedang berlangsung tetap tampil.
    if (!showUnconfirmed && sudahSelesai(ev, now)) return false;
    // Filter khusus pimpinan jika diminta
    if (filterPimpinan === "wakilwalikota") {
      return (ev.untukPimpinan||[]).includes("wakilwalikota") ||
        ev.delegasiKeWWK ||
        ev.statusWWK === "hadir" ||
        ev.perwakilanWK === "Wakil Wali Kota";
    }
    return true;
  }).sort((a,b) => urutAcara(a,b));

  // Cek apakah suatu event belum dikonfirmasi kehadirannya
  const isUnconfirmed = (ev) => {
    if (!showUnconfirmed) return false;
    if (filterPimpinan === "wakilwalikota") return !ev.statusWWK;
    const fWK = (ev.untukPimpinan||[]).includes("walikota");
    return fWK && !ev.statusWK && !ev.delegasiKeWWK;
  };

  const [weather, setWeather] = React.useState(null);
  const [loadW, setLoadW] = React.useState(true);

  // Fetch cuaca hari ini (hanya sekali)
  React.useEffect(() => {
    if (!WEATHER_KEY) { setLoadW(false); return; }
    (async () => {
      try {
        const r = await fetch(
          "https://api.openweathermap.org/data/2.5/weather?lat=" + LAT +
          "&lon=" + LON + "&appid=" + WEATHER_KEY + "&units=metric&lang=id"
        );
        const d = await r.json();
        if (d.cod === 200) setWeather({
          icon: d.weather?.[0]?.icon || "01d",
          deskripsi: d.weather?.[0]?.description || "cerah",
          suhu: Math.round(d.main?.temp || 28),
          hujan: Math.round((d.rain?.["1h"] ? 100 : 0)),
          pop: 0,
          angin: Math.round((d.wind?.speed||0)*3.6),
          kelembapan: d.main?.humidity || 0,
          main: d.weather?.[0]?.main || "Clear",
        });
      } catch(e) { console.warn("[KartuSorotan] weather:", e.message); }
      finally { setLoadW(false); }
    })();
  }, [WEATHER_KEY]);

  // Tetap tampilkan kartu meski tidak ada agenda (pesan santai)
  // Hanya sembunyikan saat cuaca masih loading DAN tidak ada agenda
  if (!agendaHariIni.length && loadW) return null;

  // Tentukan gradien berdasarkan kondisi cuaca
  const main = weather?.main || "Clear";
  const isHujan = ["Rain","Drizzle","Thunderstorm"].includes(main);
  const isBerawan = ["Clouds","Mist","Fog","Haze"].includes(main);
  const bg = isHujan
    ? "linear-gradient(135deg,#1e293b,#0f172a)"
    : isBerawan
      ? "linear-gradient(135deg,#1e3a5f,#0c4a6e)"
      : "linear-gradient(135deg,#92400e,#b45309)";
  const iconEmoji = (code="01d") => {
    const c = code.replace("d","").replace("n","");
    return {"01":"☀️","02":"⛅","03":"🌥","04":"☁️","09":"🌧","10":"🌦","11":"⛈","13":"❄️","50":"🌫"}[c]||"🌤";
  };
  const BULAN = ["","Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  const fmtTgl = t => { const [y,m,d]=t.split("-"); return `${d} ${BULAN[+m]} ${y}`; };

  // Selain pimpinan: cuaca saja. Rincian acara cukup di daftar, tidak tampil dua kali.
  if (ringkas) return !weather ? null : (
    <div style={{ background: bg, borderRadius: 12, padding: "9px 14px", marginBottom: 10, display: "flex", alignItems: "center", gap: 8, color: "white" }}>
      <span style={{ fontSize: 20 }} aria-hidden="true">{iconEmoji(weather.icon)}</span>
      <span style={{ fontSize: 13, fontWeight: 700 }}><span style={{ textTransform: "capitalize" }}>{weather.deskripsi}</span> · {weather.suhu}°C</span>
      {isHujan && <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#FECACA" }}>Siapkan payung</span>}
    </div>
  );

  return (
    <div style={{ background: bg, borderRadius: isMobile?12:16, padding: isMobile?"12px 14px":"14px 16px", marginBottom: 14,
      boxShadow: "0 4px 20px rgba(0,0,0,0.25)" }}>

      {/* Header cuaca */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 28 }}>{iconEmoji(weather?.icon)}</span>
          <div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>
              Sorotan Hari Ini · Tarakan
            </div>
            {weather ? (
              <div style={{ fontSize: isMobile?13:15, fontWeight: 800, color: "white", textTransform: "capitalize" }}>
                {weather.deskripsi} · {weather.suhu}°C
              </div>
            ) : (
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>{loadW ? "Memuat cuaca..." : "Cuaca tidak tersedia"}</div>
            )}
          </div>
        </div>
        {isHujan && (
          <div style={{ background: "rgba(239,68,68,0.25)", border: "1px solid rgba(239,68,68,0.4)",
            borderRadius: 20, padding: isMobile?"3px 8px":"4px 10px", fontSize: isMobile?10:11, color: "#FCA5A5", fontWeight: 700 }}>
            ⚠️ Siapkan {isMobile?"Payung":"Jas Hujan"}
          </div>
        )}
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>
          {agendaHariIni.length} agenda
        </div>
      </div>

      {/* Daftar agenda */}
      {agendaHariIni.length === 0 ? (
        <div style={{ textAlign: "center", padding: "14px 12px" }}>
          <div style={{ fontSize: isMobile?12:13, color: "rgba(255,255,255,0.5)", lineHeight: 1.6 }}>
            {santai ? TEKS_KOSONG.hariIni : "Belum ada agenda kegiatan yang dijadwalkan pada hari ini."}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {agendaHariIni.map(ev => {

            // ── Ikon share SVG standar (iOS/Android style) ──
            const ShareIcon = () => (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
                <polyline points="16 6 12 2 8 6"/>
                <line x1="12" y1="2" x2="12" y2="15"/>
              </svg>
            );

            return (
              <div key={ev.id} style={{ background: "rgba(255,255,255,0.09)", borderRadius: 12, 
                padding: "12px 14px", border: "1px solid "+(isUnconfirmed(ev)?"rgba(251,191,36,0.5)":"rgba(255,255,255,0.12)") }}>
                {/* Badge belum konfirmasi */}
                {isUnconfirmed(ev)&&<div style={{display:"inline-flex",alignItems:"center",gap:4,background:"rgba(251,191,36,0.2)",border:"1px solid rgba(251,191,36,0.4)",borderRadius:6,padding:"2px 8px",marginBottom:6,fontSize:12,fontWeight:700,color:"#FDE68A",letterSpacing:0.3}}>
                  🔔 BELUM DIKONFIRMASI
                </div>}
                {sedangBerlangsung(ev, now) && <div style={{display:"inline-flex",alignItems:"center",gap:5,background:"rgba(201,168,76,0.22)",border:"1px solid rgba(201,168,76,0.55)",borderRadius:6,padding:"2px 8px",marginBottom:6,marginLeft:isUnconfirmed(ev)?6:0,fontSize:12,fontWeight:800,color:"#F5D98B",letterSpacing:0.3,animation:"pulse 2s ease infinite"}}>
                  ● SEDANG BERLANGSUNG
                </div>}
                {/* Baris atas: nama acara + info cuaca/jarak */}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: isMobile?12:13, fontWeight: 800, color: "white", lineHeight: 1.3, marginBottom: 4 }}>
                      {ev.namaAcara}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      <span style={{ fontSize: 13, color: "rgba(255,255,255,0.7)" }}>🕐 {fmtJamWita(ev)}</span>
                      {ev.lokasi && <span style={{ fontSize: 13, color: "rgba(255,255,255,0.7)" }}>📍 {ev.lokasi}</span>}
                    </div>
                  </div>
                  <div style={{ flexShrink: 0, textAlign: "right" }}>
                    {weather && (
                      <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>
                        {weather.suhu}°C
                      </div>
                    )}
                  </div>
                </div>

                {["walikota","wakilwalikota"].includes(ctx.role)&&<BarisJawabanWakil ev={ev} sisi={ctx.role==="walikota"?"wk":"wwk"} gelap/>}
                {/* Baris bawah: tombol bagikan */}
                <PilBerkasKartu ev={ev} gelap jarak={{marginTop:12}}/>
                <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", rowGap: 4, columnGap: 8 }}>
                  {!isTerbatas(ev)&&<button
                    onClick={e=>{e.stopPropagation();generateAndShareAgendaCard(ev);}}
                    title="Bagikan kartu agenda"
                    style={{
                      display:"flex",alignItems:"center",gap:5,
                      padding:"5px 12px",borderRadius:20,
                      border:"1px solid rgba(255,255,255,0.22)",
                      background:"rgba(255,255,255,0.1)",
                      color:"rgba(255,255,255,0.8)",
                      cursor:"pointer",fontSize:13,fontWeight:600,
                    }}
                  >
                    <ShareIcon /> Bagikan
                  </button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==================== SHARE KARTU AGENDA ====================
async function generateAndShareAgendaCard(ev) {
  const WEATHER_KEY=(typeof import.meta!=="undefined"&&import.meta.env?.VITE_OPENWEATHER_KEY)||"";
  const LAT="3.3169",LON="117.5765";
  let weather=null;
  await Promise.allSettled([
    WEATHER_KEY?fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${LAT}&lon=${LON}&appid=${WEATHER_KEY}&units=metric&lang=id`)
      .then(r=>r.json()).then(d=>{if(d.cod===200)weather={
        emoji:({"01":"☀️","02":"⛅","03":"🌥","04":"☁️","09":"🌧","10":"🌦","11":"⛈","13":"❄️","50":"🌫"})[(d.weather?.[0]?.icon||"01").replace(/[dn]/g,"")]||"🌤",
        deskripsi:d.weather?.[0]?.description||"cerah",suhu:Math.round(d.main?.temp||28),main:d.weather?.[0]?.main||"Clear",
      };}):Promise.resolve(),
  ]);

  const BULAN=["","Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const HARI=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
  const [ty,tm,td]=(ev.tanggal||"").split("-");
  const tglObj=ev.tanggal?new Date(ev.tanggal+"T00:00:00"):new Date();
  const tglStr=`${HARI[tglObj.getDay()]}, ${parseInt(td||0)} ${BULAN[+tm]} ${ty}`;

  const pimpinanStr=teksPimpinanKartu(ev);

  const W=1080,P=64;
  const NAVY="#0A1628",NAVY_DARK="#050e1a";
  const GOLD="rgba(201,168,76,";

  const setFont=(ctx,size,weight="400",family="'Plus Jakarta Sans',system-ui,sans-serif")=>{ctx.font=`${weight} ${size}px ${family}`;};
  // Kanvas tidak menunggu huruf sendiri: pastikan ketebalan yang dipakai sudah termuat.
  try{await Promise.all(["400","600","700","800"].map(w=>document.fonts.load(w+" 20px 'Plus Jakarta Sans'")));}catch{}
  const wrapText=(ctx,text,maxW)=>{
    const words=(text||"").split(" ");let line="";const lines=[];
    for(const w of words){const t=line+w+" ";if(ctx.measureText(t).width>maxW&&line){lines.push(line.trim());line=w+" ";}else line=t;}
    if(line.trim())lines.push(line.trim());
    return lines.length?lines:[""];
  };

  const tmpC=document.createElement("canvas");tmpC.width=W;
  const tmpX=tmpC.getContext("2d");
  const TITLE_MAX_W=W*0.68-P;
  setFont(tmpX,52,"900");
  const titleLines=wrapText(tmpX,ev.namaAcara||"",TITLE_MAX_W);
  const TITLE_LH=68;
  const HEADER_H=P+36+14+titleLines.length*TITLE_LH+16+26+P;

  const ROW_ICON=44,ROW_GAP=16,ROW_LABEL_H=14,ROW_VAL_LH=30;
  setFont(tmpX,26,"600");
  const lokasiLines=ev.lokasi?wrapText(tmpX,ev.lokasi,W-P*2-ROW_ICON-ROW_GAP):[];
  const lokasiH=ROW_LABEL_H+6+lokasiLines.length*ROW_VAL_LH;
  const pimpinanLinesArr=pimpinanStr?wrapText(tmpX,pimpinanStr,W-P*2-ROW_ICON-ROW_GAP):[];

  const rows=[];
  rows.push({type:"time",h:Math.max(ROW_ICON,ROW_LABEL_H+6+ROW_VAL_LH)});
  if(ev.lokasi)rows.push({type:"lokasi",h:Math.max(ROW_ICON,lokasiH+20)});
  if(ev.penyelenggara)rows.push({type:"org",h:Math.max(ROW_ICON,ROW_LABEL_H+6+ROW_VAL_LH)});
  if(ev.pakaian)rows.push({type:"pakaian",h:Math.max(ROW_ICON,ROW_LABEL_H+6+36)});
  if(pimpinanStr)rows.push({type:"pimpinan",h:Math.max(ROW_ICON,ROW_LABEL_H+6+pimpinanLinesArr.length*ROW_VAL_LH)});

  const BODY_H=rows.reduce((s,r)=>s+r.h+24,0)+24;
  const FOOTER_H=88;
  const DIVIDER_H=24;
  const H=HEADER_H+DIVIDER_H+BODY_H+FOOTER_H;

  const canvas=document.createElement("canvas");
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext("2d");

  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,"#0D1F38");bg.addColorStop(0.5,NAVY);bg.addColorStop(1,"#071425");
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(P,P,10,P,P,320);
  glow.addColorStop(0,"rgba(201,168,76,0.07)");glow.addColorStop(1,"rgba(201,168,76,0)");
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(P,P,320,0,Math.PI*2);ctx.fill();

  let y=P;

  if(weather){
    const wx=W-P,wy=P;
    ctx.font="52px serif";ctx.textAlign="right";ctx.fillText(weather.emoji,wx,wy+46);
    setFont(ctx,42,"900");ctx.fillStyle="rgba(255,255,255,0.88)";ctx.fillText(weather.suhu+"°",wx,wy+100);
    setFont(ctx,18,"400");ctx.fillStyle="rgba(255,255,255,0.35)";
    const wDesc=wrapText(ctx,weather.deskripsi,160);
    wDesc.slice(0,2).forEach((l,i)=>ctx.fillText(l,wx,wy+128+i*22));
    ctx.textAlign="left";
  }

  ctx.fillStyle=GOLD+"0.85)";
  setFont(ctx,19,"700");ctx.letterSpacing="3px";
  ctx.fillText("AGENDA KEGIATAN PIMPINAN",P,y+20);ctx.letterSpacing="0px";
  y+=36+14;

  ctx.fillStyle="white";setFont(ctx,52,"900");
  titleLines.forEach(l=>{ctx.fillText(l,P,y+TITLE_LH*0.75);y+=TITLE_LH;});
  y+=16;

  ctx.fillStyle="rgba(255,255,255,0.42)";setFont(ctx,22,"500");
  ctx.fillText(tglStr,P,y);y+=P;

  const dg=ctx.createLinearGradient(P,0,W-P,0);
  dg.addColorStop(0,"rgba(201,168,76,0)");dg.addColorStop(0.15,"rgba(201,168,76,0.65)");
  dg.addColorStop(0.85,"rgba(201,168,76,0.65)");dg.addColorStop(1,"rgba(201,168,76,0)");
  ctx.strokeStyle=dg;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(P,y);ctx.lineTo(W-P,y);ctx.stroke();
  y+=DIVIDER_H;

  const ICON_R=22,ICON_CX=P+ICON_R,COL_X=P+ICON_R*2+ROW_GAP,COL_MAX=W-P-COL_X;
  const drawIcon=(cy,emoji)=>{
    ctx.fillStyle="rgba(201,168,76,0.12)";ctx.beginPath();ctx.arc(ICON_CX,cy+ICON_R,ICON_R,0,Math.PI*2);ctx.fill();
    ctx.font="24px serif";ctx.textAlign="center";ctx.fillText(emoji,ICON_CX,cy+ICON_R+8);ctx.textAlign="left";
  };
  const drawLabel=(y2,text)=>{
    ctx.fillStyle="rgba(255,255,255,0.3)";setFont(ctx,17,"600");
    ctx.letterSpacing="2px";ctx.fillText(text.toUpperCase(),COL_X,y2);ctx.letterSpacing="0px";
  };

  for(const row of rows){
    const rowY=y;
    drawIcon(rowY,row.type==="time"?"🕐":row.type==="lokasi"?"📍":row.type==="org"?"🏛":row.type==="pakaian"?"👔":"👤");
    let cy=rowY;
    drawLabel(cy+16,row.type==="time"?"Waktu":row.type==="lokasi"?"Lokasi":row.type==="org"?"Penyelenggara":row.type==="pakaian"?"Pakaian":"Kehadiran Pimpinan");
    cy+=ROW_LABEL_H+6+ROW_VAL_LH*0.8;

    if(row.type==="time"){
      // Rentang jam ("09:00 – 11:00 WITA") lebih panjang — kecilkan sedikit
      // fontnya supaya tetap muat di kolom kartu.
      ctx.fillStyle="rgba(255,255,255,0.9)";setFont(ctx,jamSelesaiValid(ev)?26:30,"700");
      ctx.fillText((fmtJamDuaZona(ev)||"-"),COL_X,cy);
    }else if(row.type==="lokasi"){
      ctx.fillStyle="rgba(255,255,255,0.85)";setFont(ctx,26,"600");
      const ll=wrapText(ctx,ev.lokasi||"",COL_MAX);
      ll.forEach(l=>{ctx.fillText(l,COL_X,cy);cy+=ROW_VAL_LH;});
    }else if(row.type==="org"){
      ctx.fillStyle="rgba(255,255,255,0.85)";setFont(ctx,26,"600");
      ctx.fillText(ev.penyelenggara||"",COL_X,cy);
    }else if(row.type==="pakaian"){
      setFont(ctx,22,"800");
      const tagW=ctx.measureText(ev.pakaian||"").width+32;
      ctx.fillStyle="#FEF3C7";ctx.roundRect(COL_X,cy-22,tagW,34,8);ctx.fill();
      ctx.fillStyle="#92400E";ctx.fillText(ev.pakaian||"",COL_X+16,cy);
    }else if(row.type==="pimpinan"){
      ctx.fillStyle="rgba(255,255,255,0.83)";setFont(ctx,25,"600");
      wrapText(ctx,pimpinanStr,COL_MAX).forEach(l=>{ctx.fillText(l,COL_X,cy);cy+=ROW_VAL_LH;});
    }
    y+=row.h+24;
  }

  // Logo HUT Kota Tarakan di pojok kanan kaki kartu, selama periode HUT saja.
  const logoHUT=hutAktif()?await new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=HUT.putih;}):null;
  const footerY=H-FOOTER_H;
  ctx.fillStyle=NAVY_DARK;ctx.fillRect(0,footerY,W,FOOTER_H);
  const fg=ctx.createLinearGradient(P,0,W-P,0);
  fg.addColorStop(0,"rgba(201,168,76,0)");fg.addColorStop(0.2,"rgba(201,168,76,0.5)");
  fg.addColorStop(0.8,"rgba(201,168,76,0.5)");fg.addColorStop(1,"rgba(201,168,76,0)");
  ctx.strokeStyle=fg;ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(P,footerY);ctx.lineTo(W-P,footerY);ctx.stroke();

  ctx.fillStyle=GOLD+"0.88)";setFont(ctx,24,"900");ctx.letterSpacing="2px";
  ctx.fillText("PROKOPIM",P,footerY+36);ctx.letterSpacing="0px";
  ctx.fillStyle="rgba(255,255,255,0.28)";setFont(ctx,18,"400");
  ctx.fillText(namaBagianSingkat()+" · Setda Kota Tarakan",P,footerY+62);

  const now3=new Date();
  const jamNow=`${String(now3.getHours()).padStart(2,"0")}.${String(now3.getMinutes()).padStart(2,"0")} ${zonaPerangkat()}`;
  let kananTeks=W-P;
  if(logoHUT){
    const lh=FOOTER_H-20,lw=Math.round(logoHUT.width*lh/logoHUT.height);
    ctx.drawImage(logoHUT,W-P-lw,footerY+10,lw,lh);
    kananTeks=W-P-lw-18;
  }
  ctx.textAlign="right";ctx.fillStyle="rgba(255,255,255,0.2)";setFont(ctx,17,"400");
  ctx.fillText("Dibagikan",kananTeks,footerY+38);ctx.fillText(jamNow,kananTeks,footerY+60);ctx.textAlign="left";

  canvas.toBlob(blob=>{
    if(!blob)return;
    const fname=`Agenda_${(ev.namaAcara||"").slice(0,30).replace(/\s+/g,"_")}.png`;
    const file=new File([blob],fname,{type:"image/png"});
    const url=URL.createObjectURL(blob);
    if(navigator.share&&navigator.canShare?.({files:[file]})){
      navigator.share({files:[file],title:ev.namaAcara,text:tglStr}).catch(()=>{});
    }else{
      const a=document.createElement("a");a.href=url;a.download=fname;a.click();
    }
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  },"image/png");
}
// ==================== EXPANDED DETAIL ====================
// Kartu keputusan Kabag atas usulan perubahan jadwal terbit. Dipakai di dua
// tempat: panel detail agenda dan tab "Usulan Ubah" pada dasbor Kabag.
// Kartu tinjauan Kasubbag Protokol atas usulan perubahan jadwal terbit.
// Dipakai di panel detail agenda dan di tab "Usulan Ubah" dasbor Kasubbag.
function UsulanEditKasubbag({ev,upd,showT,askConfirm,rejectTexts,setRT,user}){
  if(ev.alurEdit!=="menunggu_kasubbag")return null;
  return <div style={{display:"flex",flexDirection:"column",gap:8}}>
      <DiffUsulan ev={ev}/>
      <div style={{borderRadius:9,border:"1.5px solid #E2E8F0",overflow:"hidden"}}>
        <div style={{padding:"8px 12px",background:"#F8FAFC",borderBottom:"1px solid #E2E8F0",fontSize:13,color:"#475569",fontWeight:600}}>
          Catatan (wajib bila menolak):
        </div>
        <textarea
          value={rejectTexts[ev.id+"_kass_edit"]||""}
          onChange={e=>setRT(p=>({...p,[ev.id+"_kass_edit"]:e.target.value}))}
          rows={2} placeholder="Catatan untuk Kabag, atau alasan bila usulan ditolak..."
          style={{width:"100%",padding:"8px 10px",border:"none",fontSize:12,resize:"none",boxSizing:"border-box",color:"#374151"}}
        />
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={()=>{
          const catatan=(rejectTexts[ev.id+"_kass_edit"]||"").trim();
          askConfirm("Teruskan Usulan ke Kabag?","Jadwal tetap tayang dengan data lama sampai Kabag menyetujui.",()=>{
            upd(ev.id,{alurEdit:"menunggu_kabag",catatanEditKasubbag:""});
            // WA hanya bila acaranya dekat atau tanggal/jam/lokasi berubah;
            // selebihnya push + ringkasan sore Kabag.
            if(acaraDekat([ev.tanggal,ev.usulanEdit?.tanggal])||perubahanMaterial(ev,ev.usulanEdit))
              kirimWAUnik(pemegangJabatan("kabag"),{...infoWA(ev),
                event:"edit_ke_kabag",alasanEdit:(ev.alasanEdit||"")+(catatan?" | Catatan Kasubbag: "+catatan:""),
                ringkasEdit:hitungDiffUsulan(ev,ev.usulanEdit).map(d=>d.label).join(", "),submittedBy:user?.nama});
            sendPush({targetRole:"kabag",title:"✏️ Usulan Perubahan — Perlu Persetujuan",body:ev.namaAcara,url:"/",tag:"usulan-kabag-"+ev.id});
            showT("Usulan diteruskan ke Kabag","ok");
          },"Teruskan",NAVY);
        }} style={{flex:2,padding:"10px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:12,fontWeight:700}}>
          Teruskan ke Kabag →
        </button>
        <button onClick={()=>{
          const catatan=(rejectTexts[ev.id+"_kass_edit"]||"").trim();
          if(!catatan){showT("Tulis alasan penolakan dulu","warn");return;}
          askConfirm("Tolak Usulan Perubahan?","Usulan dibuang dan jadwal tetap tayang apa adanya. Admin RK dapat mengajukan usulan baru.",()=>{
            upd(ev.id,{alurEdit:null,usulanEdit:null,alasanEdit:"",catatanEditKasubbag:catatan,catatanEditKabag:""});
            const _pengusul=loadUsers().find(u=>u.username===(ev.usulanEditOleh||ev.submittedBy));
            if(_pengusul?.noWA)sendWA({to:_pengusul.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,
              penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"edit_ditolak",catatanTolak:catatan,submittedBy:user?.nama});
            sendPush({targetUser:(ev.usulanEditOleh||ev.submittedBy),title:"❌ Usulan Perubahan Ditolak",body:ev.namaAcara+": "+catatan,url:"/",tag:"usulan-tolak-"+ev.id});
            showT("Usulan ditolak — jadwal tetap apa adanya","warn");
          },"Tolak","#991B1B");
        }} style={{flex:1,padding:"10px",borderRadius:10,border:"1.5px solid #FCA5A5",background:"white",color:"#DC2626",cursor:"pointer",fontSize:12,fontWeight:700}}>
          Tolak
        </button>
      </div>
  </div>;
}

function UsulanEditKabag({ev,upd,showT,askConfirm,rejectTexts,setRT,user}){
  if(ev.alurEdit!=="menunggu_kabag")return null;
  return <div style={{display:"flex",flexDirection:"column",gap:8}}>
    {ev.alurEdit==="menunggu_kabag"&&<>
      <div style={{background:"#FEF3C7",border:"1.5px solid #FDE68A",borderRadius:10,padding:"10px 14px"}}>
        <div style={{fontSize:13,fontWeight:800,color:"#78350F"}}>✏️ Usulan Perubahan — Keputusan Akhir</div>
      </div>
      <DiffUsulan ev={ev}/>
      <div style={{borderRadius:9,border:"1.5px solid #E2E8F0",overflow:"hidden"}}>
        <div style={{padding:"8px 12px",background:"#F8FAFC",borderBottom:"1px solid #E2E8F0",fontSize:13,color:"#475569",fontWeight:600}}>
          Alasan (wajib bila menolak):
        </div>
        <textarea
          value={rejectTexts[ev.id+"_kabag_edit"]||""}
          onChange={e=>setRT(p=>({...p,[ev.id+"_kabag_edit"]:e.target.value}))}
          rows={2} placeholder="Alasan bila usulan ditolak..."
          style={{width:"100%",padding:"8px 10px",border:"none",fontSize:12,resize:"none",boxSizing:"border-box",color:"#374151"}}
        />
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={()=>{
          const usulan=ev.usulanEdit||{};
          // Kesediaan hadir terikat pada waktu acara. Bila tanggal atau jam
          // bergeser, konfirmasi lama dibatalkan agar ditegaskan ulang.
          const waktuBerubah=!!bedaWaktu(ev,usulan);
          askConfirm("Setujui Perubahan Jadwal?",
            waktuBerubah
              ?"Data jadwal akan diperbarui dan konfirmasi kehadiran pimpinan direset — ajudan akan diminta menegaskan ulang."
              :"Data jadwal akan diperbarui dan langsung tayang dengan nilai baru.",
            ()=>{
              const patch={...yangBerbeda(ev,usulan),alurEdit:null,usulanEdit:null,alasanEdit:"",catatanEditKasubbag:"",catatanEditKabag:""};
              if(waktuBerubah){
                patch.statusWK=null;patch.statusWWK=null;
                patch.perwakilanWK="";patch.perwakilanWWK="";
                patch.delegasiKeWWK=false;patch.delegasiWWKJajaran=false;
              }
              upd(ev.id,patch);
              // Ajudan & personil yang ditugaskan perlu tahu jadwalnya berubah:
              // push selalu, WA bila tanggal/jam/lokasi berubah dan acaranya
              // hari ini/besok. Pengusul (Admin RK) cukup push — dulu justru
              // dialah satu-satunya yang menerima WA.
              kabarLapangan({...ev,...usulan},"diubah",{lama:ev,
                ringkasEdit:hitungDiffUsulan(ev,usulan).map(d=>d.label).join(", "),
                alasan:waktuBerubah?"Konfirmasi kehadiran pimpinan perlu ditegaskan ulang.":"",
                material:perubahanMaterial(ev,usulan)});
              sendPush({targetUser:(ev.usulanEditOleh||ev.submittedBy),title:"✅ Usulan Perubahan Disetujui",body:usulan.namaAcara+" sudah diperbarui",url:"/",tag:"usulan-ok-"+ev.id});
              sendPush({targetRole:"kasubbag_protokol",title:"✅ Perubahan Jadwal Berlaku",body:usulan.namaAcara,url:"/",tag:"usulan-ok-ks-"+ev.id});
              showT("Perubahan disetujui & jadwal diperbarui","ok");
            },"Ya, Setujui",GREEN);
        }} style={{flex:2,padding:"11px",borderRadius:10,border:"none",background:GREEN,color:"white",cursor:"pointer",fontSize:12,fontWeight:800}}>
          ✓ Setujui Perubahan
        </button>
        <button onClick={()=>{
          const alasan=(rejectTexts[ev.id+"_kabag_edit"]||"").trim();
          if(!alasan){showT("Tulis alasan penolakan dulu","warn");return;}
          askConfirm("Tolak Usulan Perubahan?","Usulan dibuang dan jadwal tetap tayang apa adanya. Admin RK dapat mengajukan usulan baru.",()=>{
            upd(ev.id,{alurEdit:null,usulanEdit:null,alasanEdit:"",catatanEditKabag:alasan,catatanEditKasubbag:""});
            const _pengusul=loadUsers().find(u=>u.username===(ev.usulanEditOleh||ev.submittedBy));
            if(_pengusul?.noWA)sendWA({to:_pengusul.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,
              penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"edit_ditolak",catatanTolak:alasan,submittedBy:user?.nama});
            sendPush({targetUser:(ev.usulanEditOleh||ev.submittedBy),title:"❌ Usulan Perubahan Ditolak Kabag",body:ev.namaAcara+": "+alasan,url:"/",tag:"usulan-tolak-"+ev.id});
            sendPush({targetRole:"kasubbag_protokol",title:"❌ Usulan Perubahan Ditolak",body:ev.namaAcara,url:"/",tag:"usulan-tolak-ks-"+ev.id});
            showT("Usulan ditolak — jadwal tetap apa adanya","warn");
          },"Tolak","#991B1B");
        }} style={{flex:1,padding:"11px",borderRadius:10,border:"1.5px solid #FCA5A5",background:"white",color:"#DC2626",cursor:"pointer",fontSize:12,fontWeight:700}}>
          Tolak
        </button>
      </div>
    </>}
  </div>;
}

/**
 * Kartu keputusan atas permintaan PEMBATALAN jadwal terbit.
 *
 * Perilakunya disalin apa adanya dari panel detail agenda, yang selama ini
 * satu-satunya tempat permintaan pembatalan dapat diputus. Dipisah menjadi
 * komponen agar layar Antrian Approval memakai logika yang sama persis —
 * dua salinan logika keputusan adalah cara paling mudah bagi kedua layar
 * untuk perlahan berbeda perilaku tanpa ada yang menyadari.
 *
 * `tahap` menentukan keputusan siapa: Kasubbag meneruskan atau menolak,
 * Kabag menyetujui (jadwal ditarik dan diarsipkan) atau menolak.
 */
function KeputusanBatal({ev,tahap,upd,showT,askConfirm,batalkanJadwal,rejectTexts,setRT,user,onSelesai}){
  if(ev.alurHapus!==tahap)return null;
  const kasubbag=tahap==="menunggu_kasubbag";
  // Kabar keputusan ke orang yang MENGAJUKAN pembatalan (alurHapusOleh),
  // bukan pembuat jadwal — untuk jadwal dari modul tamu, pembuatnya bisa
  // akun Wali Kota. Data lama tanpa alurHapusOleh jatuh ke pembuat jadwal.
  const pengajuBatal=ev.alurHapusOleh||ev.submittedBy;
  const tolak=()=>{
    askConfirm("Tolak Permintaan Pembatalan?","Jadwal '"+ev.namaAcara+"' tetap tayang dan pengaju diberi tahu.",()=>{
      upd(ev.id,{alurHapus:null,alasanHapus:"",alurHapusOleh:null});
      const pengaju=loadUsers().find(u=>u.username===pengajuBatal);
      if(pengaju)kirimWAUnik([pengaju],{...infoWA(ev),event:"batal_ditolak",submittedBy:user?.nama});
      if(pengajuBatal)sendPush({targetUser:pengajuBatal,title:"↩ Permintaan Pembatalan Ditolak",body:ev.namaAcara+" tetap tayang",url:"/",tag:"batal-tolak-"+ev.id});
      showT("Permintaan ditolak — jadwal tetap aktif");
    },"Tolak","#334155");
  };
  return <div style={{display:"flex",flexDirection:"column",gap:8}}>
    <div style={{background:kasubbag?"#FFF8DC":"#FEF3C7",border:"1.5px solid "+(kasubbag?"#FCD34D":"#FDE68A"),borderRadius:10,padding:"10px 14px"}}>
      <div style={{fontSize:13,fontWeight:800,color:kasubbag?"#92400E":"#78350F",marginBottom:4}}>
        {kasubbag?"⚠️ Permintaan Pembatalan Jadwal":"⚠️ Permintaan Pembatalan — Keputusan Akhir"}
      </div>
      <div style={{fontSize:12,color:kasubbag?"#78350F":"#92400E",lineHeight:1.6}}>
        <span style={{fontWeight:700}}>Alasan: </span>{ev.alasanHapus||"Tidak ada alasan"}
      </div>
      <TandaUrgensi ev={ev} jenis="batal"/>
    </div>

    {kasubbag&&<div style={{borderRadius:9,border:"1.5px solid #E2E8F0",overflow:"hidden"}}>
      <div style={{padding:"8px 12px",background:"#F8FAFC",borderBottom:"1px solid #E2E8F0",fontSize:13,color:"#475569",fontWeight:600}}>
        Catatan tambahan (opsional):
      </div>
      <textarea value={rejectTexts[ev.id+"_kass_batal"]||""}
        onChange={e=>setRT(p=>({...p,[ev.id+"_kass_batal"]:e.target.value}))}
        rows={2} placeholder="Tambahkan catatan untuk Kabag..."
        style={{width:"100%",padding:"8px 10px",border:"none",fontSize:12,resize:"none",boxSizing:"border-box",color:"#374151"}}/>
    </div>}

    <div style={{display:"flex",gap:8}}>
      {kasubbag
        ?<button onClick={()=>{
          upd(ev.id,{alurHapus:"menunggu_kabag"});
          const catatan=(rejectTexts[ev.id+"_kass_batal"]||"").trim();
          // Ke Kabag yang sedang menjabat, termasuk PLH-nya.
          kirimWAUnik(pemegangJabatan("kabag"),{...infoWA(ev),event:"batal_ke_kabag",
            alasanHapus:(ev.alasanHapus||"")+(catatan?" | Catatan Kasubbag: "+catatan:""),submittedBy:user?.nama});
          sendPush({targetRole:"kabag",title:"⚠️ Permintaan Pembatalan — Perlu Persetujuan",body:ev.namaAcara,url:"/",tag:"batal-kabag-"+ev.id});
          showT("Diteruskan ke Kabag","warn");
        }} style={{flex:2,padding:"11px",borderRadius:10,border:"none",background:"#DC2626",color:"white",cursor:"pointer",fontSize:12,fontWeight:800}}>
          Teruskan ke Kabag →
        </button>
        :<button onClick={()=>askConfirm(
          "Setujui Pembatalan?",
          "Jadwal '"+ev.namaAcara+"' ditarik dari semua layar dan kalender, dan pihak terkait diberi tahu. Datanya tetap tersimpan di arsip jadwal dibatalkan.",
          ()=>{
            kabarDibatalkan(ev);
            batalkanJadwal(ev.id);if(onSelesai)onSelesai();showT("Jadwal dibatalkan & diarsipkan","warn");
          },
          "Setujui Pembatalan","#DC2626"
        )} style={{flex:2,padding:"11px",borderRadius:10,border:"none",background:"#DC2626",color:"white",cursor:"pointer",fontSize:12,fontWeight:800}}>
          🚫 Setujui Pembatalan
        </button>}
      <button onClick={tolak}
        style={{flex:1,padding:"11px",borderRadius:10,border:"1.5px solid #94A3B8",background:"white",color:"#334155",cursor:"pointer",fontSize:12,fontWeight:700}}>
        Tolak
      </button>
    </div>
  </div>;
}

function ExpandedDetail({ev,hariEv}){
  const [periksa,setPeriksa]=React.useState({siap:false,ringkasan:""});
  const simpanPeriksa=(v)=>setPeriksa(p=>(p.siap===v.siap&&p.ringkasan===v.ringkasan)?p:v);
  const {role,user,isMobile,events,handleUndanganUpload,handleSambutanUpload,commitSambutan,discardSambutan,updAndSync,storageDelete,showT,upd,setDelegTarget,setTab,setForm,setEditId,setUsulanMode,setPenugasanEv,setEvaluasiEv,rejectTexts,setRT,askConfirm,deleteAndSync,batalkanJadwal,getNamaByUsername,setExp}=React.useContext(AppCtx);
  // Membuka form dalam mode usulan, terisi nilai jadwal yang sedang tayang.
  const bukaUsulanEdit=()=>{
    setForm({...isianAgenda(ev),_alasanEdit:""});
    setEditId(ev.id);setUsulanMode(true);setTab("form");
  };
  return <div>
    <div style={{display:"grid",gridTemplateColumns:!isMobile&&needsSambutan(ev)?"minmax(0,1fr) minmax(0,1fr)":"minmax(0,1fr)",gap:"0 24px",marginBottom:14}}>
      <div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          {[{i:"Tgl",l:"Tanggal",v:hariEv+", "+fmt(ev.tanggal)},{i:"Jam",l:"Waktu",v:fmtJamWita(ev)},{i:"Org",l:"Penyelenggara",v:ev.penyelenggara},{i:"Tel",l:"Kontak",v:ev.kontak},{i:"No",l:"Bukti Undangan",v:ev.buktiUndangan},{i:"Bj",l:"Pakaian",v:ev.pakaian},{i:"Ket",l:"Catatan",v:ev.catatan}].filter(f=>f.v).map(f=>(
            <div key={f.l} style={{display:"flex",gap:8,padding:"6px 10px",background:"#f8fafc",borderRadius:8,alignItems:"center",flexWrap:"wrap"}}>
              <div style={{minWidth:80,flexShrink:0,fontSize:12,color:"#94a3b8",fontWeight:700,textTransform:"uppercase"}}>{f.l}</div>
              <div style={{fontSize:12,color:"#1e293b",flex:"1 1 120px",minWidth:0,overflowWrap:"anywhere"}}>{f.v}</div>
              {f.l==="Kontak"&&<KontakActions kontak={ev.kontak}/>}
            </div>
          ))}
          {ev.lokasi&&<div style={{display:"flex",gap:8,padding:"6px 10px",background:"#f0f9ff",borderRadius:8,border:"1px solid #bae6fd",alignItems:"center",flexWrap:"wrap"}}>
            <div style={{minWidth:80,flexShrink:0,fontSize:12,color:"#0284c7",fontWeight:700,textTransform:"uppercase"}}>Lokasi</div>
            <div style={{flex:"1 1 120px",minWidth:0,overflowWrap:"anywhere",fontSize:12,color:"#0c4a6e",fontWeight:600}}>{ev.lokasi}</div>
            <a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(ev.lokasi)} target="_blank" rel="noopener noreferrer" style={{padding:"5px 10px",borderRadius:7,background:"#1a73e8",color:"white",textDecoration:"none",fontSize:13,fontWeight:700,flexShrink:0}}>Maps</a>
          </div>}
          <div style={{marginTop:4}}>
            <UndanganBlock ev={ev} canEdit={role==="admin_rk"&&ev.alur!=="disetujui"} onUpload={(file,name)=>handleUndanganUpload(ev.id,file,name).then(()=>showT("Berkas undangan diupload"))} onRemove={()=>{updAndSync(ev.id,{undanganFile:null,undanganNama:""}); }}/>
          </div>
        </div>
        <div style={{display:"flex",gap:7,marginTop:8,flexWrap:"wrap"}}>
          {/* Tombol Undangan — muncul jika file tersedia */}
          {ev.undanganFile&&<TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara} showT={showT}
            style={{display:"flex",alignItems:"center",justifyContent:"center",gap:5,padding:"9px 13px",borderRadius:9,
              border:"1.5px solid #BFDBFE",background:"#EFF6FF",color:"#1D4ED8",
              fontSize:12,fontWeight:700,flexShrink:0}}>
            📄 Undangan
          </TombolBerkas>}
          {/* Naskah: acara bersambutan sudah punya barisnya sendiri (SambutanBlock) —
              di sini hanya untuk jenis lain yang kebetulan melampirkan naskah. */}
          {!needsSambutan(ev)&&<TombolNaskah ev={ev} varian="baris" showT={showT} jarak={{flexBasis:"100%"}}/>}
          {/* Tombol Share Kartu Agenda (tidak untuk agenda terbatas) */}
          {!isTerbatas(ev)&&<button
            onClick={()=>generateAndShareAgendaCard(ev)}
            title="Bagikan kartu agenda sebagai gambar"
            style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,padding:"9px 13px",borderRadius:9,border:"1.5px solid #e2e8f0",background:"white",color:"#334155",cursor:"pointer",fontSize:12,fontWeight:700,flexShrink:0}}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
              <polyline points="16 6 12 2 8 6"/>
              <line x1="12" y1="2" x2="12" y2="15"/>
            </svg>
            Bagikan
          </button>}
        </div>
        {isTerbatas(ev)&&!["walikota","wakilwalikota"].includes(role)&&<AturTerbatas ev={ev} users={loadUsers()} user={user} onSimpan={isi=>{upd(ev.id,isi);showT(isi.terbatas?"Daftar yang boleh melihat disimpan":"Agenda dibuka kembali untuk semua pegawai");}}/>}
      </div>
      {needsSambutan(ev)&&<div>
        <BlokBerkasNaskah ev={ev}/>
        {ev.alur==="disetujui"&&timNaskah(user,ev)&&<AlurNaskahPanel ev={ev}/>}
      </div>}
    </div>

    {/* KONFIRMASI KEHADIRAN — Admin RK bisa isi untuk WK dan WWK */}
    {role==="admin_rk"&&ev.alur==="disetujui"&&<AdminRKKehadiran ev={ev} upd={upd} showT={showT} setDelegTarget={setDelegTarget}/>}
    {/* REKAN KERJA — tampilkan untuk staf & timkom yang ditugaskan */}
    {STAF_ROLES.includes(role)&&(ev.personil||[]).includes(user.username)&&ev.alur==="disetujui"&&<div style={{marginBottom:12,padding:"11px 14px",borderRadius:11,background:"linear-gradient(90deg,#ECFDF5,#F0FDF4)",border:"1.5px solid #6EE7B7"}}>
      <div style={{fontSize:12,fontWeight:800,color:"#065F46",letterSpacing:1,textTransform:"uppercase",marginBottom:8,display:"flex",alignItems:"center",gap:5}}>
        🎯 Tim Bertugas di Acara Ini
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:5}}>
        {(ev.personil||[]).map(un=>{
          const isMe=un===user.username;
          const u=loadUsers().find(x=>x.username===un);
          const nama=u?.nama||un;
          const roleLabel=(u?.role||"").replace(/_/g," ");
          return <div key={un} style={{display:"flex",alignItems:"center",gap:9,padding:"6px 10px",borderRadius:8,background:isMe?"#D1FAE5":"white",border:"1px solid "+(isMe?"#A7F3D0":"#E2E8F0")}}>
            <div style={{width:28,height:28,borderRadius:8,background:isMe?"#059669":NAVY,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,color:"white",flexShrink:0}}>{nama.slice(0,1)}</div>
            <div style={{flex:1}}>
              <div style={{fontSize:12,fontWeight:isMe?800:600,color:isMe?"#065F46":"#1E293B"}}>{nama}{isMe?" — Anda":""}</div>
              <div style={{fontSize:12,color:"#94A3B8",textTransform:"capitalize"}}>{roleLabel}</div>
            </div>
          </div>;
        })}
        {ev.catatanPenugasan&&<div style={{marginTop:5,padding:"6px 10px",background:"#EEF2FF",borderRadius:8,fontSize:13,color:"#4338CA",fontStyle:"italic"}}>💬 Catatan: {ev.catatanPenugasan}</div>}
      </div>
    </div>}
    {/* ADMIN RK ACTIONS — hierarki: Primary → Secondary → Destructive */}
    {role==="admin_rk"&&<div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:8}}>
      {/* ── DRAFT: Kirim (primary) + Edit (secondary) ── */}
      {ev.alur==="draft"&&<>
        <button onClick={()=>{
          upd(ev.id,{alur:"menunggu_kasubbag"});
          const kasubbags=loadUsers().filter(u=>u.role==="kasubbag_protokol");
          const namaKasubbag=kasubbags.map(u=>u.nama).filter(Boolean).join(" & ")||sebutKasubbagProtokol();
          showT("📤 Terkirim ke "+namaKasubbag,"ok");
          kasubbags.filter(u=>u.noWA).forEach(u=>sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"submit",submittedBy:user?.nama}));
          sendPush({targetRole:"kasubbag_protokol",title:"📋 Jadwal Baru Masuk",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"submit-"+ev.id});
          sendPush({targetRole:"kasubbag_komdokpim",title:"📋 Jadwal Baru Masuk",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"submit-"+ev.id});
        }}
          style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:13,fontWeight:800,boxShadow:"0 4px 12px rgba(10,22,40,0.25)"}}>
          📤 Kirim ke Kasubbag
        </button>
        <button onClick={()=>{setForm(isianAgenda(ev));setEditId(ev.id);setUsulanMode(false);setTab("form");}}
          style={{width:"100%",padding:"10px",borderRadius:10,border:"1.5px solid "+NAVY,background:"white",color:NAVY,cursor:"pointer",fontSize:13,fontWeight:700}}>
          ✏️ Edit Jadwal
        </button>
      </>}
      {/* ── DITOLAK: wajib edit dulu, baru bisa kirim ulang ── */}
      {ev.alur==="ditolak"&&<>
        {/* Banner alasan penolakan */}
        <div style={{background:"#FEF2F2",border:"1.5px solid #FECACA",borderRadius:10,padding:"12px 14px",display:"flex",gap:10,alignItems:"flex-start",marginBottom:2}}>
          <span style={{fontSize:18,flexShrink:0}}>❌</span>
          <div>
            <div style={{fontSize:12,fontWeight:800,color:"#991B1B",marginBottom:3}}>Dikembalikan oleh Kabag</div>
            <div style={{fontSize:12,color:"#7F1D1D",lineHeight:1.5}}>{ev.catatanTolak||"Perlu diperbaiki"}</div>
          </div>
        </div>
        {/* Pilihan tindakan */}
        <div style={{background:"#FAFAFA",borderRadius:10,border:"1px solid #E2E8F0",overflow:"hidden"}}>
          <div style={{padding:"10px 14px",fontSize:13,color:"#64748B",fontWeight:600,borderBottom:"1px solid #E2E8F0",background:"white"}}>
            Pilih tindakan untuk jadwal ini:
          </div>
          {/* Opsi 1: Edit & Kirim Ulang */}
          <button onClick={()=>{setForm(isianAgenda(ev));setEditId(ev.id);setUsulanMode(false);setTab("form");}}
            style={{width:"100%",padding:"14px",border:"none",borderBottom:"1px solid #E2E8F0",background:"white",cursor:"pointer",display:"flex",alignItems:"center",gap:12,textAlign:"left"}}>
            <span style={{width:36,height:36,borderRadius:9,background:"#EFF6FF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>✏️</span>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:"#1D4ED8"}}>Edit & Kirim Ulang</div>
              <div style={{fontSize:13,color:"#64748B",marginTop:1}}>Perbaiki jadwal lalu kirim kembali ke Kasubbag</div>
            </div>
            <span style={{marginLeft:"auto",fontSize:16,color:"#94A3B8"}}>›</span>
          </button>
          {/* Opsi 2: Hapus */}
          <button onClick={()=>askConfirm("Hapus Jadwal?","Jadwal '"+ev.namaAcara+"' akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.",()=>{deleteAndSync(ev.id);showT("Jadwal dihapus","warn");},"Hapus","#DC2626")}
            style={{width:"100%",padding:"14px",border:"none",background:"white",cursor:"pointer",display:"flex",alignItems:"center",gap:12,textAlign:"left"}}>
            <span style={{width:36,height:36,borderRadius:9,background:"#FEF2F2",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>🗑️</span>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:"#DC2626"}}>Hapus Jadwal</div>
              <div style={{fontSize:13,color:"#64748B",marginTop:1}}>Hapus permanen, tidak bisa dikembalikan</div>
            </div>
            <span style={{marginLeft:"auto",fontSize:16,color:"#94A3B8"}}>›</span>
          </button>
        </div>
      </>}
      {/* ── MENUNGGU KASUBBAG: Tarik Jadwal langsung (belum final) ── */}
      {ev.alur==="menunggu_kasubbag"&&ev.submittedBy===user?.username&&!ev.alurHapus&&<>
        <div style={{height:1,background:"#E2E8F0",margin:"4px 0"}}/>
        <button onClick={()=>askConfirm(
          "Tarik Jadwal dari Antrian?",
          "Jadwal '"+ev.namaAcara+"' akan ditarik dan dikembalikan ke draft. Anda bisa edit dan kirim ulang.",
          ()=>{upd(ev.id,{alur:"draft"});showT("Jadwal ditarik ke draft","warn");},
          "Tarik","#92400E"
        )} style={{width:"100%",padding:"9px",borderRadius:9,border:"1.5px solid #FCD34D",background:"#FFFBEB",color:"#92400E",cursor:"pointer",fontSize:12,fontWeight:700}}>
          ↩ Tarik dari Antrian (kembali ke Draft)
        </button>
      </>}
      {/* ── MENUNGGU KABAG: Tarik Jadwal langsung (belum final) ── */}
      {ev.alur==="menunggu_kabag"&&ev.submittedBy===user?.username&&!ev.alurHapus&&<>
        <div style={{height:1,background:"#E2E8F0",margin:"4px 0"}}/>
        <button onClick={()=>askConfirm(
          "Tarik Jadwal dari Antrian Kabag?",
          "Jadwal '"+ev.namaAcara+"' akan ditarik kembali ke draft.",
          ()=>{upd(ev.id,{alur:"draft"});showT("Jadwal ditarik ke draft","warn");},
          "Tarik","#92400E"
        )} style={{width:"100%",padding:"9px",borderRadius:9,border:"1.5px solid #FCD34D",background:"#FFFBEB",color:"#92400E",cursor:"pointer",fontSize:12,fontWeight:700}}>
          ↩ Tarik dari Antrian Kabag (kembali ke Draft)
        </button>
      </>}
      {/* ── DISETUJUI: Ajukan Pembatalan Berjenjang ── */}
      {/* ── Ajukan perubahan jadwal yang sudah terbit ──
          Jadwal tetap tayang selama usulan berjalan. Dikunci bila sedang ada
          pengajuan pembatalan, atau bila acaranya sudah lewat. */}
      {ev.alur==="disetujui"&&!ev.alurHapus&&!ev.alurEdit&&ev.tanggal>=todayStr()&&<>
        <div style={{height:1,background:"#E2E8F0",margin:"4px 0"}}/>
        <button onClick={bukaUsulanEdit}
          style={{width:"100%",padding:"11px",borderRadius:9,border:"1.5px solid "+NAVY,background:"white",color:NAVY,cursor:"pointer",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          ✏️ Ajukan Perubahan Jadwal
        </button>
        <div style={{fontSize:12,color:"#64748B",marginTop:-2,lineHeight:1.5}}>
          Jadwal tetap tayang. Perubahan berlaku setelah disetujui Kasubbag Protokol dan Kabag.
        </div>
      </>}

      {ev.alur==="disetujui"&&!ev.alurHapus&&!ev.alurEdit&&<>
        <div style={{height:1,background:"#E2E8F0",margin:"4px 0"}}/>
        <div style={{borderRadius:9,border:"1.5px solid #FECACA",overflow:"hidden"}}>
          <div style={{background:"#FFF5F5",padding:"8px 12px",fontSize:13,color:"#7F1D1D",fontWeight:700}}>
            Ajukan Pembatalan Jadwal
          </div>
          <div style={{padding:"8px 12px",background:"white"}}>
            <label style={{display:"block",fontSize:13,color:"#64748B",fontWeight:600,marginBottom:4}}>
              Alasan pembatalan (wajib):
            </label>
            <textarea
              value={rejectTexts[ev.id+"_batal"]||""}
              onChange={e=>setRT(p=>({...p,[ev.id+"_batal"]:e.target.value}))}
              rows={2}
              placeholder="Contoh: Acara ditunda karena narasumber berhalangan hadir..."
              style={{width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid #FCA5A5",fontSize:12,resize:"none",boxSizing:"border-box",color:"#374151"}}
            />
          </div>
          <button onClick={()=>{
            const alasan=(rejectTexts[ev.id+"_batal"]||"").trim();
            if(!alasan){showT("Tulis alasan pembatalan dulu","warn");return;}
            askConfirm(
              "Ajukan Pembatalan?",
              "Permintaan akan dikirim ke "+sebutKasubbagProtokol()+" untuk ditinjau.",
              ()=>{
                // alurHapusOleh: kabar keputusan nanti dikirim ke pengaju ini.
                upd(ev.id,{alurHapus:"menunggu_kasubbag",alasanHapus:alasan,alurHapusOleh:user?.username||null});
                kirimWAUnik(pemegangJabatan("kasubbag_protokol"),{...infoWA(ev),
                  event:"ajukan_batal",alasanHapus:alasan,submittedBy:user?.nama});
                sendPush({targetRole:"kasubbag_protokol",title:"⚠️ Permintaan Pembatalan Jadwal",
                  body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"batal-"+ev.id});
                showT("Permintaan pembatalan dikirim ke Kasubbag","warn");
              },
              "Ajukan","#991B1B"
            );
          }} style={{width:"100%",padding:"9px",border:"none",background:"#FEE2E2",color:"#991B1B",cursor:"pointer",fontSize:12,fontWeight:700}}>
            Kirim Permintaan Pembatalan →
          </button>
        </div>
      </>}
      {/* ── Badge status alurHapus untuk Admin RK ── */}
      {ev.alurHapus&&<div style={{marginTop:6,borderRadius:9,padding:"10px 12px",
        background:ev.alurHapus==="menunggu_kasubbag"?"#FFF8DC":ev.alurHapus==="menunggu_kabag"?"#FEF3C7":"#F0FDF4",
        border:"1.5px solid "+(ev.alurHapus==="menunggu_kasubbag"?"#FCD34D":ev.alurHapus==="menunggu_kabag"?"#FDE68A":"#86EFAC"),
        fontSize:12,color:ev.alurHapus==="menunggu_kasubbag"?"#92400E":ev.alurHapus==="menunggu_kabag"?"#78350F":"#065F46",fontWeight:700}}>
        {ev.alurHapus==="menunggu_kasubbag"?"⏳ Menunggu review "+sebutKasubbagProtokol():
         ev.alurHapus==="menunggu_kabag"?"⏳ Menunggu persetujuan Kabag":
         "✅ Pembatalan disetujui"}
      </div>}

      {/* ── Usulan perubahan yang sedang berjalan ── */}
      {ev.alurEdit&&<div style={{marginTop:6,display:"flex",flexDirection:"column",gap:6}}>
        <div style={{borderRadius:9,padding:"10px 12px",
          background:ev.alurEdit==="menunggu_kasubbag"?"#FFF8DC":"#FEF3C7",
          border:"1.5px solid "+(ev.alurEdit==="menunggu_kasubbag"?"#FCD34D":"#FDE68A"),
          fontSize:12,color:ev.alurEdit==="menunggu_kasubbag"?"#92400E":"#78350F",fontWeight:700}}>
          {ev.alurEdit==="menunggu_kasubbag"
            ?"⏳ Usulan perubahan menunggu review "+sebutKasubbagProtokol()
            :"⏳ Usulan perubahan menunggu persetujuan Kabag"}
        </div>
        <UmurUsulan ev={ev} rapat/>
        <DiffUsulan ev={ev} rapat/>
      </div>}

      {/* ── Usulan ditolak — Admin RK boleh memperbaiki lalu mengajukan lagi ── */}
      {!ev.alurEdit&&(ev.catatanEditKasubbag||ev.catatanEditKabag)&&<div style={{marginTop:6,borderRadius:9,padding:"10px 12px",background:"#FEF2F2",border:"1.5px solid #FECACA"}}>
        <div style={{fontSize:12,fontWeight:800,color:"#991B1B",marginBottom:3}}>
          {ev.catatanEditKabag?"❌ Usulan perubahan ditolak Kabag":"❌ Usulan perubahan ditolak "+sebutKasubbagProtokol()}
        </div>
        <div style={{fontSize:12,color:"#7F1D1D",lineHeight:1.5}}>{ev.catatanEditKabag||ev.catatanEditKasubbag}</div>
        <div style={{fontSize:12,color:"#94A3B8",marginTop:4}}>Jadwal tetap tayang dengan data lama. Anda dapat mengajukan usulan baru.</div>
      </div>}
    </div>}

    {/* KASUBBAG — Primary: Verifikasi | Destructive: Tolak (terpisah visual) */}
    {(role==="kasubbag_protokol"||role==="kasubbag_komdokpim")&&<div style={{display:"flex",flexDirection:"column",gap:8}}>
      {ev.alur==="menunggu_kasubbag"&&!ev.alurHapus&&!bolehMemutus(user,ev)&&
        <div style={{background:"#FFFBEB",border:"1.5px solid #FCD34D",borderRadius:9,padding:"10px 13px",fontSize:12,color:"#78350F",lineHeight:1.6}}>
          🛡️ Jadwal ini Anda sendiri yang mengajukan. Selama bertindak sebagai PLH, pengajuan dan pemeriksaan tidak boleh berada pada satu orang. Mintakan kepada Kabag — beliau dapat mengambil alih tahap ini.
        </div>}
      {ev.alur==="menunggu_kasubbag"&&!ev.alurHapus&&bolehMemutus(user,ev)&&<>
        <DaftarPeriksa ev={ev} tahap="kasubbag" events={events} onBerubah={simpanPeriksa}/>
        {/* PRIMARY */}
        <button disabled={!periksa.siap} onClick={()=>askConfirm(
          "Verifikasi & Teruskan ke Kabag?",
          "Jadwal '"+ev.namaAcara+"' akan diteruskan ke "+kabagSingkat()+" untuk persetujuan akhir. Pastikan dokumen undangan, lokasi, dan pakaian sudah benar.",
          ()=>{
            upd(ev.id,{alur:"menunggu_kabag",_periksa:periksa.ringkasan});showT("Diteruskan ke Kabag ✓","ok");
            loadUsers().filter(u=>u.role==="kabag"&&u.noWA).forEach(u=>sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"kasubbag_approve"}));
            sendPush({targetRole:"kabag",title:"✅ Menunggu Persetujuan Anda",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"approve-"+ev.id});
          },
          "Ya, Teruskan","#10B981"
        )}
          style={{width:"100%",padding:"13px",borderRadius:10,border:"none",background:periksa.siap?"#10B981":"#94A3B8",color:"white",cursor:periksa.siap?"pointer":"not-allowed",fontSize:13,fontWeight:800,boxShadow:periksa.siap?"0 4px 12px rgba(16,185,129,0.3)":"none"}}>
          {periksa.siap?"✅ Verifikasi & Teruskan ke Kabag":"Lengkapi daftar periksa di atas"}
        </button>
        {/* DESTRUCTIVE — dipisah garis */}
        <div style={{display:"flex",alignItems:"center",gap:8,margin:"2px 0"}}>
          <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
          <span style={{fontSize:12,color:"#94A3B8",fontWeight:600}}>atau tolak</span>
          <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
        </div>
        <div style={{borderRadius:10,border:"1.5px solid #FECACA",overflow:"hidden"}}>
          <div style={{padding:"8px 11px 6px",background:"#FFF0F0",borderBottom:"1px solid #FECACA",fontSize:13,color:"#991B1B",fontWeight:700,display:"flex",alignItems:"center",gap:5}}>
            <span>⚠️</span> Wajib diisi — jelaskan alasannya agar Admin RK tahu apa yang perlu diperbaiki
          </div>
          <textarea placeholder="Contoh: Lokasi belum lengkap, jam mulai perlu dikonfirmasi ulang ke penyelenggara..." value={rejectTexts[ev.id]||""} onChange={e=>setRT(p=>({...p,[ev.id]:e.target.value}))} rows={3} style={{width:"100%",padding:"9px 11px",border:"none",resize:"none",color:"#334155",background:"#FFF5F5",fontSize:13,boxSizing:"border-box"}}/>
          <button onClick={()=>{if(!(rejectTexts[ev.id]||"").trim()){showT("Tulis alasan perbaikan dulu","warn");return;}askConfirm("Kembalikan untuk Diperbaiki?","Jadwal '"+ev.namaAcara+"' dikembalikan ke Admin RK dengan catatan di atas. Admin RK dapat mengedit dan mengajukan kembali — tidak perlu input dari awal.",()=>{upd(ev.id,{alur:"ditolak",catatanTolak:rejectTexts[ev.id]||"Perlu perbaikan",_requiresEdit:true});showT("Dikembalikan ke Admin RK untuk diperbaiki","warn");{const _ur=loadUsers().find(u=>u.username===ev.submittedBy);if(_ur?.noWA)sendWA({to:_ur.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,event:"rejected",catatanTolak:rejectTexts[ev.id]||"",submittedBy:getNamaByUsername(ev.submittedBy)});}sendPush({targetUser:ev.submittedBy,title:"↩ Jadwal Perlu Diperbaiki",body:ev.namaAcara+": "+(rejectTexts[ev.id]||"Perlu diperbaiki"),url:"/",tag:"rejected-"+ev.id});},"Ya, Kembalikan","#92400E");}}
            style={{width:"100%",padding:"12px",border:"none",background:"#D97706",color:"white",cursor:"pointer",fontSize:13,fontWeight:800}}>
            ↩ Kembalikan untuk Diperbaiki
          </button>
        </div>
      </>}
      {role==="kasubbag_protokol"&&<UsulanEditKasubbag ev={ev} upd={upd} showT={showT} askConfirm={askConfirm} rejectTexts={rejectTexts} setRT={setRT} user={user}/>}

      <KeputusanBatal ev={ev} tahap="menunggu_kasubbag" upd={upd} showT={showT} askConfirm={askConfirm}
        batalkanJadwal={batalkanJadwal} rejectTexts={rejectTexts} setRT={setRT} user={user} onSelesai={()=>setExp(null)}/>
      {ev.alur==="disetujui"&&["kasubbag_protokol","kasubbag_komdokpim","kabag"].includes(role)&&(
        <div style={{marginTop:8}}>
          {(!ev.personil||ev.personil.length===0)&&tglAcara(ev)>=new Date()
            ?<div style={{background:"#FFFBEB",borderRadius:10,padding:"10px 14px",border:"1.5px solid #FDE68A",marginBottom:8}}>
              <div style={{fontSize:13,fontWeight:800,color:"#92400E",marginBottom:2}}>⚠️ Belum ada personil yang ditugaskan</div>
              <div style={{fontSize:12,color:"#B45309"}}>Agenda ini belum memiliki personil bertugas. Segera tugaskan agar tidak kosong saat hari H.</div>
            </div>
            :<div style={{background:"#F0FDF4",borderRadius:10,padding:"8px 12px",border:"1px solid #86EFAC",marginBottom:8}}>
              <div style={{fontSize:12,fontWeight:700,color:"#065F46"}}>{ev.personil.length} personil sudah ditugaskan</div>
            </div>
          }
          <button onClick={()=>setPenugasanEv(ev)}
            style={{width:"100%",padding:"11px",borderRadius:10,border:"none",
              background:(!ev.personil||ev.personil.length===0)?"#DC2626":"#0A1628",
              color:"white",cursor:"pointer",fontSize:13,fontWeight:800,
              boxShadow:"0 2px 8px rgba(0,0,0,0.15)"}}>
            {(!ev.personil||ev.personil.length===0)?"⚠️ Tugaskan Personil":"👥 Edit Penugasan ("+ev.personil.length+" personil)"}
          </button>
        </div>
      )}
    </div>}

    {/* KABAG */}
    {role==="kabag"&&<div style={{display:"flex",flexDirection:"column",gap:7}}>
      {ev.alur==="menunggu_kabag"&&!ev.alurHapus&&<>
        <DaftarPeriksa ev={ev} tahap="kabag" events={events} onBerubah={simpanPeriksa}/>
        {/* PRIMARY */}
        <button disabled={!periksa.siap} onClick={()=>{upd(ev.id,{alur:"disetujui",_periksa:periksa.ringkasan});showT("Jadwal disetujui & dipublikasi");
          sendPush({targetUser:ev.submittedBy,title:"✅ Jadwal Disetujui",body:ev.namaAcara+" sudah dipublikasi",url:"/",tag:"approved-"+ev.id});kabarLapangan(ev,"disetujui");}}
          style={{width:"100%",padding:"13px",borderRadius:10,border:"none",background:periksa.siap?NAVY:"#94A3B8",color:"white",cursor:periksa.siap?"pointer":"not-allowed",fontSize:14,fontWeight:800,boxShadow:periksa.siap?"0 4px 14px rgba(10,22,40,0.3)":"none"}}>
          {periksa.siap?"✅ Setujui & Publikasi":"Lengkapi daftar periksa di atas"}
        </button>
        {/* DESTRUCTIVE — dipisah garis */}
        <div style={{display:"flex",alignItems:"center",gap:8,margin:"2px 0"}}>
          <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
          <span style={{fontSize:12,color:"#94A3B8",fontWeight:600}}>atau tolak</span>
          <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
        </div>
        <div style={{borderRadius:10,border:"1.5px solid #FECACA",overflow:"hidden"}}>
          <div style={{padding:"8px 11px 6px",background:"#FFF0F0",borderBottom:"1px solid #FECACA",fontSize:13,color:"#991B1B",fontWeight:700,display:"flex",alignItems:"center",gap:5}}>
            <span>⚠️</span> Wajib diisi — jelaskan alasannya agar Admin RK tahu apa yang perlu diperbaiki
          </div>
          <textarea placeholder="Contoh: Data penyelenggara perlu dilengkapi, lokasi tidak sesuai..." value={rejectTexts[ev.id]||""} onChange={e=>setRT(p=>({...p,[ev.id]:e.target.value}))} rows={3} style={{width:"100%",padding:"9px 11px",border:"none",resize:"none",color:"#334155",background:"#FFF5F5",fontSize:13,boxSizing:"border-box"}}/>
          <button onClick={()=>{if(!(rejectTexts[ev.id]||"").trim()){showT("Tulis alasan penolakan dulu","warn");return;}askConfirm("Tolak Jadwal?","Jadwal '"+ev.namaAcara+"' akan DITOLAK dan dikembalikan ke Admin RK dengan alasan di atas. Admin RK dapat memperbaiki dan mengajukan ulang.",()=>{upd(ev.id,{alur:"ditolak",catatanTolak:rejectTexts[ev.id]||"Perlu perbaikan",_requiresEdit:true});showT("Jadwal ditolak — dikembalikan ke Admin RK","warn");{const _ur=loadUsers().find(u=>u.username===ev.submittedBy);if(_ur?.noWA)sendWA({to:_ur.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,event:"rejected",catatanTolak:rejectTexts[ev.id]||"",submittedBy:getNamaByUsername(ev.submittedBy)});}sendPush({targetUser:ev.submittedBy,title:"❌ Jadwal Ditolak Kabag",body:ev.namaAcara+": "+(rejectTexts[ev.id]||"Perlu diperbaiki"),url:"/",tag:"rejected-"+ev.id});},"Ya, Tolak","#991B1B");}}
            style={{width:"100%",padding:"12px",border:"none",background:"#DC2626",color:"white",cursor:"pointer",fontSize:13,fontWeight:800}}>
            ❌ Tolak Jadwal
          </button>
        </div>
      </>}
      <UsulanEditKabag ev={ev} upd={upd} showT={showT} askConfirm={askConfirm} rejectTexts={rejectTexts} setRT={setRT} user={user}/>

      <KeputusanBatal ev={ev} tahap="menunggu_kabag" upd={upd} showT={showT} askConfirm={askConfirm}
        batalkanJadwal={batalkanJadwal} rejectTexts={rejectTexts} setRT={setRT} user={user} onSelesai={()=>setExp(null)}/>
    </div>}

    {/* Penugasan Komdokpim sudah ditangani blok Kasubbag di atas; dulu blok ini
        menampilkan peringatan dan tombol yang sama untuk kedua kalinya. */}

    {/* WALI KOTA */}
    {(role==="walikota"||(role==="ajudan_walikota"&&ev.untukPimpinan.includes("walikota")))&&ev.alur==="disetujui"&&ev.untukPimpinan.includes("walikota")&&<WKKehadiran ev={ev} upd={upd} showT={showT} setDelegTarget={setDelegTarget} role={role}/>}

    {/* WAKIL WALI KOTA — dan ajudan bisa input kehadiran WWK */}
    {(role==="wakilwalikota"||(role==="ajudan_wakilwalikota"&&(ev.untukPimpinan.includes("wakilwalikota")||ev.delegasiKeWWK)))&&ev.alur==="disetujui"&&(ev.untukPimpinan.includes("wakilwalikota")||ev.delegasiKeWWK)&&<WWKKehadiran ev={ev} upd={upd} showT={showT} setDelegTarget={setDelegTarget} role={role}/>}
  </div>;
}

// ═══════════════════════════════════════════════════════════════
// FITUR 3: TIMELINE VISUAL
// ═══════════════════════════════════════════════════════════════
function TimelineView({evList}){
  const {expandedId,setExp,getHari,todayStr,role}=React.useContext(AppCtx);
  const [showPast,setShowPast]=React.useState(false);
  // Waktu nyata (epoch), supaya acara di zona lain dan perangkat di zona
  // mana pun terbandingkan dengan benar.
  const nowMs=Date.now();

  // Pisah mendatang (termasuk yang SEDANG BERLANGSUNG) dan lampau. Dulu acara
  // pindah ke "sudah berlalu" begitu jam mulainya lewat, sehingga acara yang
  // masih berjalan turun ke bawah dan tanda "Berlangsung" tidak pernah tampil.
  const upcoming=[...evList.filter(e=>!sudahSelesai(e,nowMs))]
    .sort((a,b)=>urutAcara(a,b));
  const past=[...evList.filter(e=>sudahSelesai(e,nowMs))]
    .sort((a,b)=>urutAcara(b,a)); // terbaru di atas

  const fmtTgl=t=>{
    const d=new Date(t+"T00:00:00");
    const hr=getHari(t);
    const day=d.getDate();
    const bulan=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"][d.getMonth()];
    const thn=d.getFullYear();
    return hr.slice(0,3)+", "+day+" "+bulan+" "+thn;
  };

  const renderCard=(ev,i,arr)=>{
    const isPast=sudahSelesai(ev,nowMs);
    // Rentang sebenarnya bila jam selesai diketahui; tanpa jam selesai dianggap
    // dua jam (sama dengan Indikator Kinerja dan Google Calendar).
    const isNow=sedangBerlangsung(ev,nowMs);
    const isFuture=!isPast&&!isNow;
    const isToday=ev.tanggal===todayStr();
    // Tampilkan pemisah tanggal jika berbeda dari item sebelumnya
    const prevTgl=i>0?arr[i-1].tanggal:null;
    const showDateSep=ev.tanggal!==prevTgl;
    const hadirStr=hadirOleh(ev);
    const anyPimpinan=(ev.untukPimpinan||[]).length>0||ev.delegasiKeWWK;
    const showMenungguKehadiran=!hadirStr&&anyPimpinan&&!isPast&&!ev.tertutup;

    return <React.Fragment key={ev.id}>
      {/* Pemisah tanggal */}
      {showDateSep&&<div style={{display:"flex",alignItems:"center",gap:8,margin:"10px 0 8px",marginLeft:-4}}>
        <div style={{width:20,height:20,borderRadius:"50%",background:isToday?"linear-gradient(135deg,#0A1628,#1E3254)":"#E8EDF4",
          border:"2px solid "+(isToday?"#C9A84C":"#CBD5E1"),display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          <div style={{width:6,height:6,borderRadius:"50%",background:isToday?"#C9A84C":"#94A3B8"}}/>
        </div>
        <span style={{fontSize:13,fontWeight:800,color:isToday?"#0A1628":"#64748B",letterSpacing:0.3,
          background:isToday?"linear-gradient(90deg,#FEF9EC,transparent)":isPast?"transparent":"#F8FAFF",
          padding:isToday?"3px 8px":"0",borderRadius:6,
          borderLeft:isToday?"3px solid #C9A84C":"none",paddingLeft:isToday?"8px":"0"}}>
          {isToday?"● HARI INI — "+fmtTgl(ev.tanggal):fmtTgl(ev.tanggal)}
        </span>
      </div>}
      <div style={{position:"relative",marginBottom:i<arr.length-1?6:0,animation:"upSpring 0.35s ease both",animationDelay:(i*0.04)+"s"}}>
        {/* Dot */}
        <div style={{position:"absolute",left:-22,top:16,width:12,height:12,borderRadius:"50%",
          background:isNow?"linear-gradient(135deg,#C9A84C,#E8C86A)":isPast?"#E2E8F0":NAVY,
          border:"2px solid white",
          boxShadow:isNow?"0 0 0 4px rgba(201,168,76,0.2)":"0 0 0 3px #F0F4FA",
          zIndex:2}}/>
        {isNow&&<div style={{position:"absolute",left:-46,top:12,fontSize:8,fontWeight:800,color:"#C9A84C",
          letterSpacing:0.5,transform:"rotate(-90deg)",transformOrigin:"center"}}>NOW</div>}
        <div onClick={()=>{if(!ev.tertutup)setExp(expandedId===ev.id?null:ev.id);}} style={{
          background:"white",borderRadius:14,padding:"11px 14px",cursor:ev.tertutup?"default":"pointer",
          border:"1.5px solid "+(isNow?"#C9A84C":isPast?"#F1F5F9":"#E8EDF4"),
          boxShadow:isNow?"0 4px 16px rgba(201,168,76,0.15)":"0 1px 4px rgba(0,0,0,0.04)",
          transition:"all 0.15s ease"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            {/* Jam box */}
            <div style={{background:isNow?"linear-gradient(135deg,#0A1628,#1E3254)":isPast?"#F8FAFC":"#F0F4FF",
              borderRadius:9,padding:"5px 8px",textAlign:"center",minWidth:44,flexShrink:0}}>
              <div style={{fontSize:13,fontWeight:900,color:isNow?"#C9A84C":isPast?"#94A3B8":"#0A1628",lineHeight:1}}><JamRingkas ev={ev}/></div>
              <div style={{fontSize:8,color:isNow?"rgba(201,168,76,0.7)":isPast?"#CBD5E1":"#94A3B8",fontWeight:700,marginTop:1}}>{zonaPerangkat()}</div>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13,fontWeight:700,color:isPast?"#94A3B8":"#0F172A",lineHeight:1.3,
                overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
              <div style={{fontSize:13,color:isPast?"#CBD5E1":"#64748B",marginTop:2,
                overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                {ev.penyelenggara}{ev.lokasi?" · "+ev.lokasi:""}
              </div>
              {(hadirStr||showMenungguKehadiran)&&
                <div style={{marginTop:3,fontSize:12,display:"flex",alignItems:"center",gap:5}}>
                  <span style={{fontSize:13}}>👤</span>
                  {hadirStr
                    ?<span style={{color:isPast?"#16A34A":"#15803D",fontWeight:600}}>Hadir: {hadirStr}</span>
                    :<span style={{color:"#B45309",fontWeight:600}}>Menunggu konfirmasi kehadiran pimpinan</span>}
                </div>}
            </div>
            {isNow&&<span style={{fontSize:12,background:"linear-gradient(90deg,#0A1628,#1B4080)",color:"#C9A84C",
              borderRadius:4,padding:"2px 7px",fontWeight:800,flexShrink:0,animation:"pulse 2s ease infinite"}}>Berlangsung</span>}
            {isFuture&&!ev.tertutup&&<span style={{fontSize:13,color:"#CBD5E1",flexShrink:0}}>▼</span>}
          </div>
          {role!=="walikota"&&role!=="wakilwalikota"&&<ArahanPimpinan ev={ev} gaya={{marginTop:8}}/>}
          {expandedId!==ev.id&&<PilBerkasKartu ev={ev} jarak={{marginTop:10}}/>}
        </div>
        {expandedId===ev.id&&<div style={{marginTop:4}}><ExpandedDetail ev={ev} hariEv={getHari(ev.tanggal)}/></div>}
      </div>
    </React.Fragment>;
  };

  return <div style={{position:"relative",paddingLeft:28}}>
    {/* Garis vertikal */}
    <div style={{position:"absolute",left:11,top:0,bottom:0,width:2,background:"linear-gradient(to bottom,#0A1628 0%,#E2E8F0 40%,#F1F5F9 100%)",borderRadius:2}}/>

    {/* Empty state */}
    {upcoming.length===0&&<div style={{textAlign:"center",padding:"40px 20px",color:"#94A3B8"}}>
      <div style={{fontSize:36,marginBottom:8}}>✅</div>
      <div style={{fontSize:13,fontWeight:600,color:"#475569"}}>Tidak ada agenda mendatang</div>
    </div>}

    {/* Agenda mendatang */}
    {upcoming.map((ev,i)=>renderCard(ev,i,upcoming))}

    {/* Tombol lihat agenda lampau */}
    {past.length>0&&<div style={{marginTop:16,marginBottom:4}}>
      <button onClick={()=>setShowPast(p=>!p)} style={{
        display:"flex",alignItems:"center",gap:8,width:"100%",padding:"10px 14px",
        borderRadius:12,border:"1.5px dashed #CBD5E1",background:"#F8FAFC",
        color:"#64748B",cursor:"pointer",fontSize:12,fontWeight:700,
        transition:"all 0.15s"}}>
        <div style={{width:12,height:12,borderRadius:"50%",background:"#CBD5E1",flexShrink:0}}/>
        <span style={{flex:1,textAlign:"left"}}>
          {showPast?"▲ Sembunyikan":"▼ Lihat"} {past.length} agenda yang sudah berlalu
        </span>
        <span style={{fontSize:12,background:"#E2E8F0",borderRadius:20,padding:"2px 8px",color:"#94A3B8"}}>
          {past.length}
        </span>
      </button>
      {showPast&&<div style={{marginTop:8,opacity:0.8}}>
        {past.map((ev,i)=>renderCard(ev,i,past))}
      </div>}
    </div>}
  </div>;
}

// ════════════════════════════════════════════════════════════
//  KOMPONEN DOKUMEN GOOGLE DRIVE (UNDANGAN & SAMBUTAN)
// ════════════════════════════════════════════════════════════
// ==================== REPORTING TAMU MODAL ====================
// ==================== REPORTING TAMU MODAL ====================
// ==================== REPORTING TAMU MODAL ====================
function ReportingTamuModal({ user, onClose, cetakOleh, showT }) {
  useTombolKembali(onClose);
  const [guests,    setGuests]    = React.useState([]);
  const [loading,   setLoading]   = React.useState(true);
  const [mode,      setMode]      = React.useState("all");
  const [printMode, setPrintMode] = React.useState("a4");

  // ── Status & Prioritas (skema DB aktual) ──────────────────
  const STATUS_LABEL = {
    pending_rk:       { text:"Baru Masuk (Admin RK)",   color:"#475569" },
    pending_kasubbag: { text:"Di "+sebutKasubbagProtokol(),    color:"#1D4ED8" },
    pending_kabag:    { text:"Di Kabag",        color:"#92400E" },
    pending_pimpinan: { text:"Di Meja Pimpinan",         color:"#5B21B6" },
    approved:         { text:"Disetujui / Dijadwalkan",  color:"#065F46" },
    rejected:         { text:"Ditolak",                  color:"#991B1B" },
    disposed:         { text:"Didisposisi",              color:"#475569" },
    selesai:          { text:"Telah Dilaksanakan",       color:"#334155" },
  };

  const PRIORITY_CONFIG = {
    mendesak: { label:"Mendesak", color:"#991B1B", bg:"#FEE2E2" },
    penting:  { label:"Penting",  color:"#92400E", bg:"#FEF3C7" },
    biasa:    { label:"Biasa",    color:"#065F46", bg:"#D1FAE5" },
  };

  // ── Helper: baca kolom DB dengan fallback ─────────────────
  const gNama     = g => g.nama      || g.name         || "-";
  const gInstansi = g => g.instansi  || g.organization || "";
  const gPhone    = g => g.no_wa     || g.phone        || "-";
  const gTujuan   = g => g.tujuan_pejabat || "-";
  const gMaksud   = g => g.maksud_keperluan || g.purpose || "-";
  const gPrioritas= g => g.prioritas || g.priority     || "biasa";
  const gJadwalTgl= g => g.jadwal_tanggal  || g.scheduled_date  || "";
  const gJadwalJam= g => g.jadwal_jam      || g.scheduled_time  || "";
  const gCatatanRK= g => g.catatan_rk     || "";
  const gCatatanSt= g => g.catatan_staf   || g.staff_notes || "";
  const gTelaah   = g => g.telaah_kabag   || g.kabag_notes  || "";
  const gDisposisi= g => g.disposisi_ke   || g.disposed_to  || "";
  const gAlasan   = g => g.alasan_tolak   || g.rejection_reason || "";

  const fmtDateLong = (str) => {
    if (!str) return "-";
    const HARI  = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
    const BULAN = ["Januari","Februari","Maret","April","Mei","Juni",
                   "Juli","Agustus","September","Oktober","November","Desember"];
    // Tengah hari UTC + pengambil UTC: tidak bergeser sehari di HP ber-WIB/WIT.
    const d = new Date(str + "T12:00:00Z");
    return HARI[d.getUTCDay()] + ", " + d.getUTCDate() + " " + BULAN[d.getUTCMonth()] + " " + d.getUTCFullYear();
  };

  const fmtTs = (str) => {
    if (!str) return "-";
    return new Date(str).toLocaleString("id-ID", {
      timeZone:"Asia/Makassar", day:"numeric", month:"short",
      year:"numeric", hour:"2-digit", minute:"2-digit"
    });
  };

  // ── Fetch data ────────────────────────────────────────────
  React.useEffect(() => {
    setLoading(true);
    sesiFetch("/api/guest?action=queue&status=all&limit=500")
      .then(r => r.json())
      .then(d => setGuests(Array.isArray(d) ? d : []))
      .catch(() => { if (showT) showT("Gagal memuat data tamu", "error"); })
      .finally(() => setLoading(false));
  }, [showT]);

  const filtered = guests
    .filter(g => mode === "all" || g.status === mode)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  // ── Print ──────────────────────────────────────────────────
  const doPrint = () => {
    const w = window.open("", "_blank");
    const _now = new Date();
    const printDate = _now.toLocaleDateString("id-ID", { day:"numeric", month:"long", year:"numeric" });
    const printTime = _now.toLocaleTimeString("id-ID", { hour:"2-digit", minute:"2-digit" });
    const pLabel = mode === "all"
      ? "Semua Status (Histori Lengkap)"
      : STATUS_LABEL[mode]?.text || mode;

    // ── Hitung ringkasan statistik ──
    const totalDisetujui = filtered.filter(g => g.status === "approved").length;
    const totalDitolak   = filtered.filter(g => g.status === "rejected").length;
    const totalProses    = filtered.filter(g => ["pending_rk","pending_kasubbag","pending_kabag","pending_pimpinan"].includes(g.status)).length;

    // ── Baris tabel ──
    const rows = filtered.map((g, i) => {
      const tgl = gJadwalTgl(g) ? fmtDateLong(gJadwalTgl(g)) + (gJadwalJam(g) ? " pk. " + gJadwalJam(g) + " WITA" : "") : "-";
      const sc  = STATUS_LABEL[g.status] || { text: g.status, color:"#475569" };

      const isApproved = g.status === "approved";
      const isRejected = g.status === "rejected";
      const rowBg = isApproved ? "#F0FFF4" : isRejected ? "#FFF5F5" : "";

      return (
        "<tr style='background:" + rowBg + "'>" +
        "<td class='c' style='font-weight:700'>" + (i + 1) + "</td>" +
        "<td><div style='font-weight:700;color:#0B2545;margin-bottom:2px'>" + gNama(g) + "</div>" +
          (gInstansi(g) ? "<div class='sub'>" + gInstansi(g) + "</div>" : "") + "</td>" +
        "<td style='font-size:7.5pt'>" + gPhone(g) + "</td>" +
        "<td class='c' style='font-size:8pt;font-weight:600'>" + gTujuan(g) + "</td>" +
        "<td style='font-size:8pt'>" + gMaksud(g) + "</td>" +
        "<td class='c' style='font-size:7.5pt;color:" + sc.color + ";font-weight:700'>" + sc.text + "</td>" +
        "<td style='font-size:7.5pt;color:#334155'>" + tgl + "</td>" +
        "<td style='font-size:7.5pt;color:#475569;line-height:1.4'>" + (gTelaah(g) || "&nbsp;") + "</td>" +
        "</tr>"
      );
    }).join("");

    const html = `<!DOCTYPE html><html lang="id"><head>
    <meta charset="UTF-8">
    <title>Laporan Tamu Pimpinan — Prokopim Tarakan</title>
    <style>
      @page {
        size: ${printMode === "a4" ? "A4" : "330mm 210mm"} landscape;
        margin: 1.2cm 1.4cm;
      }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { font-family: Arial, sans-serif; font-size: 9pt; color: #1a1a1a; margin: 0; }

      /* KOP */
      .kop { display: flex; align-items: center; gap: 14px; padding-bottom: 10px; margin-bottom: 6px; border-bottom: 3px double #0B2545; }
      .kop-logo { width: 58px; height: 58px; object-fit: contain; flex-shrink: 0; }
      .kop-logo-app { width: 52px; height: 52px; object-fit: contain; flex-shrink: 0; border-radius: 10px; }
      .kop-teks h1 { font-size: 12pt; font-weight: 900; color: #0B2545; margin: 0 0 1px; letter-spacing: .3px; }
      .kop-teks h2 { font-size: 9.5pt; font-weight: 700; color: #0B2545; margin: 0 0 2px; }
      .kop-teks p  { font-size: 8pt; color: #475569; margin: 0; }

      /* JUDUL */
      .jdl { text-align: center; margin: 10px 0 6px; }
      .jdl h3 { font-size: 12pt; font-weight: 900; color: #0B2545; margin: 0; text-transform: uppercase; letter-spacing: 1.5px; }
      .jdl .sub { font-size: 8.5pt; color: #64748B; margin: 4px 0 0; }

      /* RINGKASAN STATISTIK */
      .stats { display: flex; gap: 0; margin: 8px 0 10px; border: 1px solid #CBD5E1; border-radius: 6px; overflow: hidden; }
      .stat-box { flex: 1; text-align: center; padding: 7px 10px; border-right: 1px solid #CBD5E1; }
      .stat-box:last-child { border-right: none; }
      .stat-box .val { font-size: 14pt; font-weight: 900; color: #0B2545; line-height: 1; margin-bottom: 2px; }
      .stat-box .lbl { font-size: 7pt; color: #64748B; font-weight: 600; text-transform: uppercase; letter-spacing: .5px; }
      .stat-box.ok .val  { color: #065F46; }
      .stat-box.err .val { color: #991B1B; }
      .stat-box.pro .val { color: #1D4ED8; }

      /* TABEL */
      table { width: 100%; border-collapse: collapse; margin-top: 4px; }
      thead th {
        background: #0B2545; color: white; padding: 8px 7px;
        text-align: left; font-size: 8pt; font-weight: 700; letter-spacing: .3px;
        border: 1px solid #0B2545;
      }
      thead th.c { text-align: center; }
      tbody td {
        padding: 7px; border: 1px solid #CBD5E1;
        vertical-align: top; line-height: 1.45; color: #1a1a1a;
      }
      tbody tr:nth-child(even) td { background: #F8FAFC; }
      tbody tr:nth-child(even) td:first-child { background: #F1F5F9; }
      .c { text-align: center; }
      .sub { font-size: 7.5pt; color: #64748B; }
      tbody tr:hover td { background: #EFF6FF; }

      /* TTD */
      .ttd { margin-top: 22px; display: flex; justify-content: space-between; align-items: flex-end; }
      .ttd-info { font-size: 7.5pt; color: #64748B; line-height: 1.7; }
      .ttd-box { text-align: center; }
      .ttd-box .kota-tgl { font-size: 9pt; color: #334155; margin: 0 0 3px; }
      .ttd-box .jabatan  { font-size: 9pt; font-weight: 700; color: #0B2545; margin: 0 0 48px; }
      .ttd-box .nama     { font-size: 10pt; font-weight: 900; color: #0B2545; text-decoration: underline; margin: 0 0 2px; }
      .ttd-box .nip      { font-size: 8pt; color: #475569; margin: 0; }

      /* FOOTER */
      .foot {
        margin-top: 10px; font-size: 7pt; color: #94A3B8;
        text-align: center; border-top: 1px solid #E2E8F0; padding-top: 5px;
      }
    </style>
    </head><body>

    <!-- KOP SURAT -->
    <div class="kop">
  <img src="/logo_tarakan.png" class="kop-logo" alt="Logo Pemkot Tarakan" onerror="this.style.display='none'"/>
  <div class="kop-teks">
    <h1>PEMERINTAH KOTA TARAKAN</h1>
    <h2>${kopBagian()}</h2>
    <p>Sekretariat Daerah Kota Tarakan</p>
  </div>
  <img src="/icon-192x192.png" class="kop-logo-app" alt="Prokopim Hibot" onerror="this.style.display='none'"/>
</div>

    <!-- JUDUL -->
    <div class="jdl">
      <h3>Laporan Permohonan Audiensi Tamu</h3>
      <p class="sub">Filter: <b>${pLabel}</b> &nbsp;•&nbsp; Total: <b>${filtered.length} permohonan</b></p>
    </div>

    <!-- RINGKASAN STATISTIK -->
    <div class="stats">
      <div class="stat-box"><div class="val">${filtered.length}</div><div class="lbl">Total Permohonan</div></div>
      <div class="stat-box ok"><div class="val">${totalDisetujui}</div><div class="lbl">Disetujui</div></div>
      <div class="stat-box err"><div class="val">${totalDitolak}</div><div class="lbl">Ditolak</div></div>
      <div class="stat-box pro"><div class="val">${totalProses}</div><div class="lbl">Dalam Proses</div></div>
    </div>

    <!-- TABEL DATA -->
    <table>
      <thead>
        <tr>
          <th class="c" style="width:28px">No</th>
          <th style="width:18%">Nama / Instansi</th>
          <th style="width:95px">WhatsApp</th>
          <th class="c" style="width:90px">Tujuan Pimpinan</th>
          <th style="width:22%">Maksud &amp; Keperluan</th>
          <th class="c" style="width:115px">Posisi Saat Ini</th>
          <th style="width:120px">Jadwal Fix</th>
          <th style="width:18%">Telaahan Staf</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <!-- TTD -->
    <div class="ttd">
      <div class="ttd-info">
        Dicetak oleh: ${cetakOleh || "Sistem"}<br>
        Waktu cetak: ${printDate} pukul ${printTime} ${zonaPerangkat()}<br>
        Dokumen ini dicetak melalui Sistem Prokopim Hibot
      </div>
      <div class="ttd-box">
        <p class="kota-tgl">Tarakan, ${printDate}</p>
        <p class="jabatan">${jabatanKabag()}</p>
        <p class="nama">${penandatangan().nama}</p>
        <p class="nip">NIP. ${penandatangan().nip}</p>
      </div>
    </div>

    <p class="foot">Sistem Terpadu Jadwal dan Agenda Kegiatan Pimpinan #TarakanHibot &nbsp;|&nbsp; Prokopim Setda Kota Tarakan</p>
    </body></html>`;

    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 600);
  };

  // ── Render Modal ───────────────────────────────────────────
  const NAVY = "#0A1628";
  return (
    <div style={{position:"fixed",inset:0,zIndex:9900,background:"rgba(10,22,40,0.65)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div style={{background:"white",borderRadius:20,width:"100%",maxWidth:540,boxShadow:"0 24px 64px rgba(0,0,0,0.3)"}}>

        {/* Header */}
        <div style={{padding:"20px 24px",borderBottom:"1px solid #F1F5F9",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{fontSize:18,fontWeight:900,color:NAVY}}>📇 Cetak Laporan Tamu</div>
            <div style={{fontSize:12,color:"#64748B",marginTop:4}}>Rekapitulasi permohonan audiensi tamu pimpinan</div>
          </div>
          <button onClick={onClose} style={{width:32,height:32,borderRadius:8,border:"1.5px solid #E2E8F0",background:"white",color:"#64748B",cursor:"pointer",fontSize:16,fontWeight:700}}>✕</button>
        </div>

        {/* Body */}
        <div style={{padding:"20px 24px"}}>
          {loading ? (
            <div style={{textAlign:"center",padding:"30px",color:"#64748B"}}>⏳ Mengambil data dari database...</div>
          ) : (
            <>
              {/* Filter status */}
              <div style={{marginBottom:14}}>
                <label style={{display:"block",fontSize:13,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>Filter Status</label>
                <select value={mode} onChange={e => setMode(e.target.value)} style={{width:"100%",padding:"11px 14px",borderRadius:10,border:"1.5px solid #CBD5E1",fontSize:13,color:NAVY,fontWeight:600}}>
                  <option value="all">Semua Status (Histori Lengkap)</option>
                  <option value="pending_rk">Baru Masuk (Admin RK)</option>
                  <option value="pending_kasubbag">Di {sebutKasubbagProtokol()}</option>
                  <option value="pending_kabag">Di Kabag</option>
                  <option value="pending_pimpinan">Di Meja Pimpinan</option>
                  <option value="approved">Telah Disetujui / Dijadwalkan</option>
                  <option value="selesai">Telah Dilaksanakan (Arsip)</option>
                  <option value="rejected">Ditolak</option>
                  <option value="disposed">Didisposisi</option>
                </select>
              </div>

              {/* Info jumlah */}
              <div style={{background:"#F8FAFC",borderRadius:10,padding:"11px 16px",marginBottom:14,border:"1px solid #E2E8F0",display:"flex",alignItems:"center",gap:12}}>
                <div style={{fontSize:22}}>👥</div>
                <div>
                  <div style={{fontSize:14,fontWeight:800,color:NAVY}}>{filtered.length} permohonan ditemukan</div>
                  <div style={{fontSize:13,color:"#64748B",marginTop:2}}>
                    {filtered.filter(g=>g.status==="approved").length} disetujui &nbsp;·&nbsp;
                    {filtered.filter(g=>g.status==="rejected").length} ditolak &nbsp;·&nbsp;
                    {filtered.filter(g=>["pending_rk","pending_kasubbag","pending_kabag","pending_pimpinan"].includes(g.status)).length} dalam proses
                  </div>
                </div>
              </div>

              {/* Pilihan ukuran kertas */}
              <div style={{marginBottom:18}}>
                <label style={{display:"block",fontSize:13,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>Ukuran Kertas</label>
                <div style={{display:"flex",gap:6,background:"#F1F5F9",borderRadius:12,padding:5}}>
                  {[{k:"a4",l:"A4 Landscape"},{k:"f4",l:"F4 / Folio Landscape"}].map(o => {
                    const act = printMode === o.k;
                    return (
                      <button key={o.k} onClick={() => setPrintMode(o.k)} style={{
                        flex:1,padding:"10px",borderRadius:8,border:"none",cursor:"pointer",
                        fontWeight:700,fontSize:12,
                        background:act?NAVY:"transparent",
                        color:act?"white":"#64748B",
                        transition:"all 0.15s",
                      }}>
                        📄 {o.l}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tombol */}
              <div style={{display:"flex",gap:10}}>
                <button onClick={onClose} style={{flex:1,padding:"13px",borderRadius:12,border:"1.5px solid #E2E8F0",background:"white",color:"#64748B",cursor:"pointer",fontSize:13,fontWeight:700}}>
                  Batal
                </button>
                <button onClick={doPrint} disabled={filtered.length===0} style={{
                  flex:2,padding:"13px",borderRadius:12,border:"none",
                  background:filtered.length?"linear-gradient(135deg,#0A1628,#1B4080)":"#E2E8F0",
                  color:filtered.length?"white":"#94A3B8",
                  cursor:filtered.length?"pointer":"default",
                  fontSize:14,fontWeight:800,
                  display:"flex",alignItems:"center",justifyContent:"center",gap:8,
                  boxShadow:filtered.length?"0 4px 14px rgba(10,22,40,0.3)":"none",
                }}>
                  🖨️ Cetak PDF
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
// MODAL UNDUH ARSIP BERKAS (Undangan & Sambutan per Bulan)
// ══════════════════════════════════════════════════════════════
function ArsipModal({events, onClose, user}){
  useTombolKembali(onClose);
  const NAVY="#0A1628", GOLD="#C9A84C", GREEN="#0D6B4F";
  const BULAN_LABEL=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const now=new Date();
  const[selYear,setSelYear]=React.useState(now.getFullYear());
  const[selMonth,setSelMonth]=React.useState(now.getMonth());
  const[filter,setFilter]=React.useState("semua"); // semua|undangan|sambutan
  const[downloading,setDownloading]=React.useState(null);

  // Tahun tersedia dari events
  const years=React.useMemo(()=>{
    const ys=new Set(events.map(e=>e.tanggal?parseInt(e.tanggal.slice(0,4)):null).filter(Boolean));
    ys.add(now.getFullYear());
    return [...ys].sort((a,b)=>b-a);
  },[events]);

  // Filter events di bulan/tahun yang dipilih + punya file
  const bulanStr=String(selYear)+"-"+String(selMonth+1).padStart(2,"0");
  const arsipList=React.useMemo(()=>{
    const result=[];
    events.filter(e=>e.tanggal&&e.tanggal.startsWith(bulanStr)).forEach(ev=>{
      if((filter==="semua"||filter==="undangan")&&ev.undanganFile&&ev.undanganNama){
        const isUrl=ev.undanganFile.startsWith("http");
        result.push({evId:ev.id,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,
          tipe:"undangan",label:"Undangan",icon:"📄",
          url:ev.undanganFile,nama:ev.undanganNama,isUrl});
      }
      if((filter==="semua"||filter==="sambutan")&&ev.sambutanFile&&ev.sambutanNama){
        const isUrl=ev.sambutanFile.startsWith("http");
        result.push({evId:ev.id,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,
          tipe:"sambutan",label:"Sambutan",icon:"🎤",
          url:ev.sambutanFile,nama:ev.sambutanNama,isUrl});
      }
    });
    return result.sort((a,b)=>a.tanggal.localeCompare(b.tanggal));
  },[events,bulanStr,filter]);

  const fmtTgl=t=>{
    if(!t)return"";
    const d=new Date(t+"T00:00:00");
    const hr=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"][d.getDay()];
    return hr+", "+d.getDate()+" "+BULAN_LABEL[d.getMonth()]+" "+d.getFullYear();
  };

  // Download satu file
  const downloadSatu=async(item)=>{
    setDownloading(item.evId+item.tipe);
    try{
      if(item.isUrl){
        // URL Supabase — buka di tab baru (CORS safe)
        window.open(item.url,"_blank");
      } else {
        // Base64 — download langsung
        const a=document.createElement("a");
        a.href=item.url;
        a.download=item.nama;
        document.body.appendChild(a);a.click();document.body.removeChild(a);
      }
    }catch(e){console.error(e);}
    setDownloading(null);
  };

  // Download semua sebagai ZIP (via JSZip CDN)
  const downloadSemua=async()=>{
    if(arsipList.length===0)return;
    setDownloading("batch");
    try{
      // Load JSZip dari CDN
      if(!window.JSZip){
        await new Promise((res,rej)=>{
          const s=document.createElement("script");
          s.src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
          s.onload=res;s.onerror=rej;
          document.head.appendChild(s);
        });
      }
      const zip=new window.JSZip();
      const folder=zip.folder(BULAN_LABEL[selMonth]+"_"+selYear);

      for(const item of arsipList){
        try{
          let blob;
          if(item.isUrl){
            const r=await fetch(item.url);
            blob=await r.blob();
          } else {
            // Base64 → Blob
            const arr=item.url.split(",");
            const mime=arr[0].match(/:(.*?);/)?.[1]||"application/pdf";
            const bstr=atob(arr[1]);
            const u8=new Uint8Array(bstr.length);
            for(let i=0;i<bstr.length;i++)u8[i]=bstr.charCodeAt(i);
            blob=new Blob([u8],{type:mime});
          }
          const prefix=item.tanggal+"_"+item.tipe.toUpperCase()+"_";
          const safeName=prefix+item.namaAcara.replace(/[^a-zA-Z0-9 ]/g,"").substring(0,30).trim()+"_"+item.nama;
          folder.file(safeName,blob);
        }catch(e){console.warn("Skip",item.nama,":",e.message);}
      }

      const blob=await zip.generateAsync({type:"blob"});
      const url=URL.createObjectURL(blob);
      const a=document.createElement("a");
      a.href=url;
      a.download="Arsip_Prokopim_"+BULAN_LABEL[selMonth]+"_"+selYear+".zip";
      document.body.appendChild(a);a.click();document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }catch(e){
      alert("Gagal membuat ZIP: "+e.message);
    }
    setDownloading(null);
  };

  return(
    <div style={{position:"fixed",inset:0,zIndex:8100,background:"rgba(0,0,0,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div style={{background:"white",borderRadius:20,width:"100%",maxWidth:560,maxHeight:"90vh",display:"flex",flexDirection:"column",boxShadow:"0 24px 64px rgba(0,0,0,0.3)"}}>

        {/* Header */}
        <div style={{background:"linear-gradient(135deg,"+NAVY+",#1B4080)",padding:"20px 24px",borderRadius:"20px 20px 0 0"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div>
              <div style={{color:GOLD,fontSize:13,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase",marginBottom:4}}>Admin Rencana Kegiatan</div>
              <div style={{color:"white",fontSize:18,fontWeight:800}}>🏛️ {BAITUL_ARSIP.judul}</div>
              <div style={{color:"rgba(255,255,255,0.75)",fontSize:12,marginTop:3}}>{BAITUL_ARSIP.sub} · undangan & sambutan per bulan</div>
              <div style={{color:"rgba(255,255,255,0.45)",fontSize:11,marginTop:4,fontStyle:"italic"}}>{BAITUL_ARSIP.keterangan}</div>
            </div>
            <button onClick={onClose} style={{background:"rgba(255,255,255,0.15)",border:"none",borderRadius:9,padding:"7px 12px",cursor:"pointer",color:"white",fontSize:14,fontWeight:700}}>✕</button>
          </div>
        </div>

        <div style={{flex:1,overflowY:"auto",padding:"20px 24px 24px"}}>
          <ArsipDrive ambil={sesiFetch}/>

          {/* Pilih Bulan & Tahun */}
          <div style={{display:"flex",gap:10,marginBottom:14}}>
            <div style={{flex:2}}>
              <label style={{display:"block",fontSize:13,fontWeight:700,color:"#475569",marginBottom:5,textTransform:"uppercase",letterSpacing:1}}>Bulan</label>
              <select value={selMonth} onChange={e=>setSelMonth(parseInt(e.target.value))}
                style={{width:"100%",padding:"10px 12px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:13,color:NAVY,fontWeight:600,background:"white"}}>
                {BULAN_LABEL.map((b,i)=><option key={i} value={i}>{b}</option>)}
              </select>
            </div>
            <div style={{flex:1}}>
              <label style={{display:"block",fontSize:13,fontWeight:700,color:"#475569",marginBottom:5,textTransform:"uppercase",letterSpacing:1}}>Tahun</label>
              <select value={selYear} onChange={e=>setSelYear(parseInt(e.target.value))}
                style={{width:"100%",padding:"10px 12px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:13,color:NAVY,fontWeight:600,background:"white"}}>
                {years.map(y=><option key={y}>{y}</option>)}
              </select>
            </div>
          </div>

          {/* Filter tipe */}
          <div style={{display:"flex",gap:6,marginBottom:16,background:"#F1F5F9",borderRadius:10,padding:4}}>
            {[["semua","Semua"],["undangan","Undangan"],["sambutan","Sambutan"]].map(([v,l])=>(
              <button key={v} onClick={()=>setFilter(v)}
                style={{flex:1,padding:"8px",borderRadius:8,border:"none",cursor:"pointer",
                  fontWeight:700,fontSize:12,
                  background:filter===v?NAVY:"transparent",
                  color:filter===v?"white":"#64748B",transition:"all 0.15s"}}>
                {l}
              </button>
            ))}
          </div>

          {/* Info & tombol unduh semua */}
          <div style={{background:"#F8FAFC",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1px solid #E2E8F0",display:"flex",alignItems:"center",gap:12}}>
            <div style={{flex:1}}>
              <div style={{fontSize:14,fontWeight:800,color:NAVY}}>{arsipList.length} berkas ditemukan</div>
              <div style={{fontSize:13,color:"#64748B",marginTop:2}}>{BULAN_LABEL[selMonth]} {selYear} · {filter==="semua"?"Undangan & Sambutan":filter==="undangan"?"Undangan saja":"Sambutan saja"}</div>
            </div>
            {arsipList.length>1&&(
              <button onClick={downloadSemua} disabled={downloading==="batch"}
                style={{padding:"10px 16px",borderRadius:10,border:"none",
                  background:downloading==="batch"?"#E2E8F0":GREEN,
                  color:downloading==="batch"?"#94A3B8":"white",
                  cursor:downloading==="batch"?"default":"pointer",
                  fontSize:12,fontWeight:700,whiteSpace:"nowrap",
                  display:"flex",alignItems:"center",gap:6}}>
                {downloading==="batch"
                  ?<><span style={{width:14,height:14,border:"2px solid #CBD5E1",borderTopColor:"#64748B",borderRadius:"50%",display:"inline-block",animation:"spin 0.8s linear infinite"}}/>Menyiapkan...</>
                  :<>⬇️ Unduh Semua (.zip)</>}
              </button>
            )}
          </div>
          <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>

          {/* Daftar berkas */}
          {arsipList.length===0
            ?<div style={{textAlign:"center",padding:"40px 20px",color:"#94A3B8"}}>
              <div style={{fontSize:36,marginBottom:8}}>📭</div>
              <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>{BAITUL_ARSIP.kosong}</div>
              <div style={{fontSize:12,marginTop:4}}>Coba pilih bulan lain atau filter berbeda</div>
            </div>
            :<div style={{display:"flex",flexDirection:"column",gap:8}}>
              {arsipList.map((item,i)=>(
                <div key={i} style={{background:"white",borderRadius:12,padding:"12px 14px",
                  border:"1.5px solid "+(item.tipe==="undangan"?"#BFDBFE":"#C4B5FD"),
                  display:"flex",gap:12,alignItems:"center"}}>
                  {/* Ikon tipe */}
                  <div style={{width:40,height:40,borderRadius:10,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,
                    background:item.tipe==="undangan"?"#EFF6FF":"#F5F3FF"}}>
                    {item.icon}
                  </div>
                  {/* Info */}
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:800,color:NAVY,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.namaAcara}</div>
                    <div style={{fontSize:12,color:"#64748B",marginTop:2}}>{fmtTgl(item.tanggal)} · {fmtJamWita(item)}</div>
                    <div style={{display:"flex",alignItems:"center",gap:5,marginTop:3}}>
                      <span style={{fontSize:12,padding:"1px 7px",borderRadius:10,fontWeight:700,
                        background:item.tipe==="undangan"?"#DBEAFE":"#EDE9FE",
                        color:item.tipe==="undangan"?"#1D4ED8":"#6D28D9"}}>
                        {item.label}
                      </span>
                      <span style={{fontSize:12,color:"#94A3B8",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:180}}>{item.nama}</span>
                      {!item.isUrl&&<span style={{fontSize:12,color:"#F59E0B",fontWeight:700,flexShrink:0}}>📱 Lokal</span>}
                    </div>
                  </div>
                  {/* Tombol unduh */}
                  <button onClick={()=>downloadSatu(item)} disabled={downloading===item.evId+item.tipe}
                    style={{flexShrink:0,padding:"8px 12px",borderRadius:9,border:"none",
                      background:item.tipe==="undangan"?"#2563EB":"#7C3AED",
                      color:"white",cursor:"pointer",fontSize:13,fontWeight:700,
                      opacity:downloading===item.evId+item.tipe?0.6:1}}>
                    {downloading===item.evId+item.tipe?"...":"⬇️"}
                  </button>
                </div>
              ))}
            </div>
          }
        </div>

        {/* Footer */}
        <div style={{padding:"12px 24px",borderTop:"1px solid #F1F5F9"}}>
          <button onClick={onClose} style={{width:"100%",padding:"12px",borderRadius:11,border:"1.5px solid #E2E8F0",background:"white",color:"#64748B",cursor:"pointer",fontSize:13,fontWeight:700}}>Tutup</button>
        </div>
      </div>
    </div>
  );
}

export default function App(){
  // Konfirmasi kehadiran pejabat dari tautan WA penunjukan (tanpa login).
  if (window.location.pathname === "/tamu" || window.location.search.includes("tamu"))
    return <React.Suspense fallback={<_LazyFallback />}><TamuPage /></React.Suspense>;
  const width=useWindowWidth();const isMobile=width<768;
  const[user,setUser]=useState(null);
  // Pengguna aktif untuk sesiFetch(): endpoint WhatsApp, tamu, arsip Drive, dan
  // newsroom kini menolak permintaan tanpa token sesi.
  useEffect(()=>{setPenggunaSesi(user);},[user]);
  // Segarkan langganan notifikasi tiap aplikasi dibuka dengan sesi tersimpan
  // (dulu hanya saat masuk dengan sandi): bila langganan hilang, kuncinya
  // berganti, atau peladen sudah membuangnya, perangkat didaftarkan ulang
  // tanpa menunggu pengguna menekan tombol. Tidak pernah meminta izin sendiri.
  useEffect(()=>{
    if(!user||typeof Notification==="undefined"||Notification.permission!=="granted")return;
    registerPush(user.username,user.role,{bolehMinta:false});
  },[user?.username]);
  // Gerbang kewenangan memakai peran efektif, sehingga PLH ikut berlaku pada
  // seluruh pemeriksaan `role === "..."` tanpa perlu disentuh satu per satu.
  // `user.role` sengaja dibiarkan utuh sebagai peran ASLI — dipakai jejak audit
  // dan dua kewenangan yang memang tidak diwariskan kepada PLH.
  const role=user?peranEfektif(user):null;
  const plh=plhAktif(user);

  // ── Dua kewenangan yang TIDAK diwariskan kepada PLH ──────────────
  // Rekap kinerja tim memuat nilai evaluasi seluruh anggota. Pejabat yang
  // mengampu jabatan lain tetap melihatnya seperti biasa, tetapi pelaksana
  // yang sedang mengampu tidak — ia kembali menjadi rekan sejawat pekan depan.
  const PERAN_PELAKSANA=[...PERAN_PETUGAS,"admin_rk","timkom"];
  const bolehRekapTim=(role==="kabag"||KASUBBAG_ROLES.includes(role))
    && !(plh&&PERAN_PELAKSANA.includes(user?.role));
  // Penghapusan acara daftar hadir dikunci pada Kabag asli — lihat
  // DaftarHadirAdmin, yang sengaja memeriksa user.role (peran asli).

  // Kewenangan bersifat gabungan: menu milik peran asli tidak boleh hilang
  // hanya karena yang bersangkutan sedang mengampu jabatan lain.
  const bolehKalenderRuangan=KALENDER_RUANGAN_ROLES.some(r=>punyaPeran(user,r));
  // Pengaturan tampil di Google Calendar bersama: Kabag dan Kasubbag Komdokpim
  // (termasuk PLH-nya).
  const bolehAturKalender=punyaPeran(user,"kabag")||punyaPeran(user,"kasubbag_komdokpim");
  // Monitor WA (meteran + arsip WA keluar): Admin RK, Kasubbag Protokol, Kabag,
  // termasuk PLH-nya. Lingkup isi ditentukan peladen (api/_monitorwa.js).
  const bolehMonitorWA=["kabag","kasubbag_protokol","admin_rk"].some(r=>punyaPeran(user,r));
  // Hasil survei kepuasan peminjam ruang rapat: Kabag, Kasubbag Protokol, dan
  // pengelola ruangan (termasuk PLH). Peladen memeriksa ulang (_survei.mjs).
  const bolehSurveiRuangan=punyaPeran(user,"kabag")||punyaPeran(user,"kasubbag_protokol")||!!user?.can_manage_rooms;
  // Eskalasi ke atas: Kabag berwenang atas kewenangan bawahannya, jadi boleh
  // memutus di tahap Kasubbag. Dimatikan secara bawaan supaya antrian harian
  // Kabag tidak membengkak — dinyalakan hanya saat Kasubbag berhalangan.
  const[ambilAlihKasubbag,setAmbilAlihKasubbag]=useState(false);
  const[loginForm,setLF]=useState({username:"",password:""});const[loginErr,setLE]=useState("");const[showPass,setShowPass]=useState(false);
  const[bioLoading,setBioLoading]=useState(false);const[bioErr,setBioErr]=useState("");
  const[semuaAgenda,setEvents]=useState([]);const[dbReady,setDbReady]=useState(false);const[dbError,setDbError]=useState("");
  // Agenda terbatas yang tidak boleh dilihat pengguna ini datang tersamar dari
  // peladen. Dipisahkan di sini, sehingga semua layar, rekap, dan hitungan hanya
  // mengenal agenda yang memang boleh dilihat; samarannya tampil di daftar
  // Agenda dan ikut diperiksa saat mencari jadwal bentrok.
  const events=React.useMemo(()=>semuaAgenda.filter(e=>!e.tertutup),[semuaAgenda]);
  const agendaTertutup=React.useMemo(()=>semuaAgenda.filter(e=>e.tertutup&&e.alur==="disetujui"),[semuaAgenda]);
  const agendaUmum=React.useMemo(()=>events.filter(e=>!isTerbatas(e)),[events]);
  React.useMemo(()=>events.forEach(catatTerbatas),[events]);
  // Ada sesi tersimpan yang sedang dipulihkan: tampilkan layar memuat, bukan
  // layar login sekejap (yang ikut meminta tantangan Google ke basis data).
  const[memulihkan,setMemulihkan]=useState(()=>{try{return SUPA_OK&&!!localStorage.getItem("jp_session");}catch{return false;}});
  const[tab,setTab]=useState("jadwal");const[agendaFilter,setAgendaFilter]=useState("semua");const[form,setForm]=useState(emptyForm);const[putaranForm,setPutaranForm]=useState(0);const[editId,setEditId]=useState(null);
  // Aktif saat Admin RK mengajukan perubahan jadwal yang SUDAH TERBIT. Form
  // memakai tata letak edit biasa, tetapi hasilnya masuk ke `usulanEdit`
  // (menunggu persetujuan) alih-alih langsung menimpa jadwal.
  const[usulanMode,setUsulanMode]=useState(false);
  const[toast,setToast]=useState(null);const[globalLoading,setGlobalLoading]=useState(false);const[confirmDlg,setConfirmDlg]=useState(null);const[showOnboarding,setShowOnboarding]=useState(false);const[filterDate,setFDate]=useState("");const[filterFrom,setFilterFrom]=useState("");const[filterTo,setFilterTo]=useState("");const[showRangeFilter,setShowRangeFilter]=useState(false);const[searchQ,setSearchQ]=useState("");const[showSearch,setShowSearch]=useState(false);
  // Kolom Cari tetap langsung terisi saat diketik; penyaringan dan
  // penggambaran ulang daftar agenda menyusul dengan prioritas rendah.
  const cariTunda=React.useDeferredValue(searchQ);
  const[showAI,setShowAI]=useState(false);const[showReport,setShowReport]=useState(false);const[showReportTamu,setShowReportTamu]=useState(false);const[showSummary,setShowSummary]=useState(false);const[showAdmin,setShowAdmin]=useState(false);const[showProfile,setShowProfile]=useState(false);const[showLaporan,setShowLaporan]=useState(false);const[showBroadcast,setShowBroadcast]=useState(false);const[showArsip,setShowArsip]=useState(false);const[showUndanganTool,setShowUndanganTool]=useState(false);
  const[showForgot,setShowForgot]=useState(false);const[showRegister,setShowRegister]=useState(false);const[pendingRegs,setPendingRegs]=useState(()=>loadPendingRegs());
  const[loginLoading,setLoginLoading]=useState(false);const[loginPhase,setLoginPhase]=useState("");
  const[delegTarget,setDelegTarget]= useState(null);const[expandedId,setExp]=useState(null);const[rejectTexts,setRT]=useState({});const[catatanInput,setCatatanInput]=useState({});const[penugasanEv,setPenugasanEv]=useState(null);const[notifPenugasan,setNotifPenugasan]=useState([]);const[notifSambutan,setNotifSambutan]=useState([]);const[notifSahkan,setNotifSahkan]=useState([]);const[evaluasiEv,setEvaluasiEv]=useState(null);const[showMobMenu,setMobMenu]=useState(false);const[showTautan,setShowTautan]=useState(false);const[showNotifCenter,setShowNotifCenter]=useState(false);
  const undanganRef=useRef({});
  // Tujuan dari notifikasi yang diketuk, dan kunci menu pengguna untuk menentukan tabnya.
  const[tujuan,setTujuan]=useState(()=>bacaTujuan(window.location.href));
  const menuRef=useRef(null);
  const caraPasang=useCaraPasang();const[lembarPasang,setLembarPasang]=useState(false);
  // ── UX & Security States ──
  const[sessionWarn,setSessionWarn]=useState(false);
  const[isOffline,setIsOffline]=useState(!navigator.onLine);
  const[showScrollTop,setShowScrollTop]=useState(false);
  const[lockSeconds,setLockSeconds]=useState(0);
  const[pullRefreshing,setPullRefreshing]=useState(false);
  const[morningDismissed,setMorningDismissed]=useState(false);
  const[viewMode,setViewMode]=useState("cards");
  // Layar Agenda selain pimpinan: satu baris saringan, terbuka di acara terdekat.
  const[saringStaf,setSaringStaf]=useState({rentang:"dekat",tanggal:"",dari:"",sampai:""});
  const[tampilanStaf,setTampilanStaf]=useState(bacaTampilan);

  // Session restore dilakukan di boot() useEffect di atas

  const doLogin=async()=>{
    setLE("");
    const lockLeft=isLoginLocked();
    if(lockLeft>0){setLE("Terlalu banyak percobaan. Silakan tunggu "+Math.ceil(lockLeft/60)+" menit lagi.");setLockSeconds(lockLeft);return;}
    if(!loginForm.username.trim()||!loginForm.password){setLE("Silakan isi username dan password Anda.");return;}
    const un=loginForm.username.toLowerCase().trim();
    const gagalSandi=()=>{recordLoginAttempt(false);const remain=LOGIN_MAX_ATTEMPTS-getLoginAttempts().count;setLE(remain>0&&remain<=2?"Username atau password tidak sesuai. "+remain+" percobaan tersisa sebelum akun dikunci sementara.":"Username atau password tidak sesuai. Silakan coba lagi.");};
    if(!SUPA_OK){
      const c=loadUsers().find(u=>u.username===un);
      if(!c||!(await verifyPassword(loginForm.password,c.password)))return gagalSandi();
      recordLoginAttempt(true);return masukSebagai(c);
    }
    setLoginLoading(true);setLoginPhase("Memverifikasi identitas...");
    try{
      const d=await mintaPublik("akun_masuk",{isi:{username:un,password:loginForm.password}});
      recordLoginAttempt(true);
      setLoginPhase("Menyiapkan dashboard...");
      simpanTokenSesi(d.pengguna.username,d.token,d.ttl_ms);
      saveUsers(d.daftar);bersihkanSimpananLama();
      masukSebagai(d.pengguna);
    }catch(e){
      if(e.status===401)gagalSandi();
      else setLE(e.status===0?PESAN_SAMBUNGAN:e.status===503?PESAN_GANGGUAN:e.message);
    }
    setLoginLoading(false);
  };
  // Pasang pengguna yang sudah diverifikasi, dari cara masuk mana pun.
  const masukSebagai=(u,{baru=true}={})=>{
    touchActivity();setPenggunaSesi(u);setUser(u);setTab(tabAwal(peranEfektif(u)));
    try{localStorage.setItem("jp_session",JSON.stringify({username:u.username}));}catch{}
    if(!baru)return;
    setLF(p=>({...p,password:""}));
    try{const seen=JSON.parse(localStorage.getItem("jp_seen_onboarding")||"{}");if(!seen[u.username]){setShowOnboarding(true);}}catch{}
    if(u.must_change_pw&&!["walikota","wakilwalikota"].includes(u.role))setTimeout(()=>showT("Sandi Anda masih sandi awal. Ganti lewat Profil → Ganti Password.","warn"),1500);
    registerPush(u.username,u.role);
  };
 // Halaman awal sesudah masuk, menurut peran.
  // Halaman pertama tiap peran, dipakai saat masuk DAN saat aplikasi dibuka ulang
  // dengan sesi tersimpan (dulu jalur kedua jatuh ke tab "jadwal" yang tidak
  // punya tombol di bilah bawah). Dipanggil dengan peran efektif: PLH Kasubbag
  // langsung membuka Antrian jabatan yang diampunya.
  const tabAwal=r=>["walikota","wakilwalikota"].includes(r)?"beranda":["ajudan_walikota","ajudan_wakilwalikota"].includes(r)?"ajudan":["kabag","kasubbag_protokol"].includes(r)?"dashboard":r==="admin_rk"?"pantau":r==="admin_undangan"?"undangan":r==="mitra_kerja"?"mitra":r===PERAN_SEKRETARIS_SEKDA?"sekda":"tayang";
  // Masuk lewat passkey/Google: peladen sudah memverifikasi dan menerbitkan
  // token sesi; di sini tinggal memasang pengguna seperti masuk dengan sandi.
  const masukDariPeladen=async(d,fase)=>{
    simpanTokenSesi(d.username,d.token,d.ttl_ms);
    setLoginLoading(true);setLoginPhase(fase);
    try{const s=await pulihkanSesi({username:d.username});saveUsers(s.daftar);bersihkanSimpananLama();masukSebagai(s.pengguna);}
    finally{setLoginLoading(false);}
  };
  const doPasskeyLogin=async()=>{
    setBioLoading(true);setBioErr("");setLE("");
    try{const d=await masukPasskey();await masukDariPeladen(d,"Memverifikasi sidik jari / Face ID...");}
    catch(e){if(!dibatalkan(e))setBioErr(e.message||"Masuk dengan sidik jari / Face ID gagal. Gunakan sandi.");}
    setBioLoading(false);
  };
  // Aplikasi terpasang (APK Capacitor): biometrik bawaan perangkat seperti sebelumnya.
  const doBioLogin=async()=>{
    const un=loginForm.username.toLowerCase().trim();if(!un){setLE("Silakan isi username terlebih dahulu.");return;}
    setBioLoading(true);setBioErr("");
    try{
      const{nativeBiometricAuth}=await import('./lib/capacitor-native');
      await nativeBiometricAuth();
      const s=await pulihkanSesi({username:un});saveUsers(s.daftar);masukSebagai(s.pengguna);
    }catch(e){setBioErr(e?.status===401?"Masuk dengan sandi satu kali di perangkat ini, sesudah itu biometrik dapat dipakai lagi.":e?.status!==undefined?e.message:"Verifikasi biometrik gagal. Silakan coba lagi atau gunakan password.");}
    setBioLoading(false);
  };
  // Data akun dan agenda dibersihkan dari perangkat. Di aplikasi terpasang (APK)
  // tokennya disimpan, karena biometrik perangkat membukanya kembali.
  const lepasPengguna=()=>{const un=user?.username;setUser(null);setEvents([]);setDbReady(false);pemuatJadwal.kosongkan();lupakanSinkron();try{localStorage.removeItem("jp_session");if(SUPA_OK)localStorage.removeItem("jp_users");}catch{}if(SUPA_OK)_usersCache=null;return un;};
  const doLogout=(reason)=>{const un=lepasPengguna();setSessionWarn(false);if(!isNativeApp())clearAdminToken(un);if(reason!=="timeout")hapusSemuaDraf();if(reason==="timeout")setLE("Sesi Anda berakhir karena tidak aktif selama 12 jam. Silakan login kembali.");};

  useEffect(()=>{
    const boot=async()=>{
      // Pulihkan sesi tersimpan. Akun nonaktif, sandi yang diganti, atau paksa
      // keluar ditolak peladen. Bila peladen tidak terjangkau, salinan terakhir
      // di perangkat dipakai (luring).
      let un=null;
      try{un=JSON.parse(localStorage.getItem("jp_session")||"null")?.username||null;}catch{}
      if(!SUPA_OK){const u=un&&loadUsers().find(x=>x.username===un);if(u)masukSebagai(u,{baru:false});}
      else if(!un)bersihkanSimpananLama();
      else{
        let lama=null;
        try{lama=JSON.parse(localStorage.getItem("jp_users")||"[]").find(x=>x.username===un)||null;}catch{}
        try{
          const s=await pulihkanSesi(lama||{username:un});
          saveUsers(s.daftar);bersihkanSimpananLama();masukSebagai(s.pengguna,{baru:false});
        }catch(e){
          if(e.status===401||e.status===403){
            try{localStorage.removeItem("jp_session");localStorage.removeItem("jp_users");}catch{}
            bersihkanSimpananLama();pemuatJadwal.kosongkan();
            setLE("Sesi Anda sudah berakhir. Silakan login kembali.");
          }else if(lama)masukSebagai(lama,{baru:false});
          else setLE(e.status===0?PESAN_SAMBUNGAN:PESAN_GANGGUAN);
        }
      }
      setMemulihkan(false);
      // 3. Agenda dimuat sesudah ada pengguna (lihat efek di bawah), bukan
      //    untuk setiap orang yang sekadar membuka layar login.
      // 4. Init FCM native push notification (hanya di APK)
      try{
        const{isNative,initNativePush}=await import('./lib/capacitor-native');
        if(isNative()){
          await initNativePush((token)=>{
            console.log('FCM Token:',token);
            try{localStorage.setItem('fcm_token',token);}catch{}
          });
        }
      }catch(e){console.warn('FCM init error:',e);}
    };
    boot();
  },[]);

  // Muat agenda pertama kali. Bila basis data tidak merespons, salinan
  // perangkat ditampilkan (dengan spanduk) dan dicoba lagi tiap menit.
  useEffect(()=>{
    if(!user||dbReady)return;
    if(!SUPA_OK){setEvents(seed);setDbReady(true);return;}
    let batal=false;
    (async()=>{
      let isi,galat="";
      try{const rows=await dbLoadAll();isi=rows&&rows.length>0?rows:seed;}
      catch(err){
        const simpanan=tanpaBatal(await pemuatJadwal.tersimpan().catch(()=>null));
        isi=simpanan||seed;galat=simpanan?"tersimpan":"contoh";
        console.warn("Memuat agenda gagal:",err?.message||err);
      }
      if(batal)return;
      setEvents(isi);setDbError(galat);setDbReady(true);
    })();
    return()=>{batal=true;};
  },[user,dbReady]);
  useEffect(()=>{
    if(!user||!dbError)return;
    const coba=async()=>{
      if(document.hidden)return;
      try{const rows=await dbLoadAll();if(rows&&rows.length>0){setEvents(prev=>mergeEvents(prev,rows));setDbError("");}}catch{/* dicoba lagi */}
    };
    const t=setInterval(coba,60000);
    window.addEventListener("online",coba);   // sinyal kembali: langsung dicoba
    return()=>{clearInterval(t);window.removeEventListener("online",coba);};
  },[user,dbError]);

  useEffect(()=>{setSearchQ("");setShowSearch(false);},[tab]);

  // ── UX: Keyboard Shortcuts ──
  useEffect(()=>{
    const onKey=e=>{
      // Escape → tutup modal/drawer teratas
      if(e.key==="Escape"){
        if(confirmDlg){setConfirmDlg(null);return;}
        if(showMobMenu){setMobMenu(false);return;}
        if(showProfile){setShowProfile(false);return;}
        if(showAdmin){setShowAdmin(false);return;}
        if(showReport){setShowReport(false);return;}
        if(showSummary){setShowSummary(false);return;}
        if(showBroadcast){setShowBroadcast(false);return;}
        if(showLaporan){setShowLaporan(false);return;}
        if(showAI){setShowAI(false);return;}
        if(showForgot){setShowForgot(false);return;}
        if(showRegister){setShowRegister(false);return;}
        if(penugasanEv){setPenugasanEv(null);return;}
        if(evaluasiEv){setEvaluasiEv(null);return;}
        if(showNotifCenter){tutupLonceng();return;}
        if(showSearch){setShowSearch(false);setSearchQ("");return;}
      }
      // Ctrl+K atau / → buka search (jika tidak sedang mengetik di input)
      if((e.key==="k"&&(e.ctrlKey||e.metaKey))||(e.key==="/"&&!["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName))){
        e.preventDefault();setShowSearch(true);
      }
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  },[confirmDlg,showMobMenu,showProfile,showAdmin,showReport,showSummary,showBroadcast,showLaporan,showAI,showForgot,showRegister,penugasanEv,evaluasiEv,showNotifCenter,showSearch]);

  // ── KEAMANAN: Session Timeout Watcher (12 jam) ──
  useEffect(()=>{
    if(!user)return;
    const evts=["mousedown","mousemove","keydown","scroll","touchstart","click"];
    const onActivity=()=>{touchActivity();setSessionWarn(false);};
    evts.forEach(e=>window.addEventListener(e,onActivity,{passive:true}));
    const checker=setInterval(()=>{
      const idle=Date.now()-_lastActivity;
      if(idle>SESSION_TIMEOUT_MS){doLogout("timeout");}
      else if(idle>SESSION_TIMEOUT_MS-5*60*1000){setSessionWarn(true);}
      else{setSessionWarn(false);}
    },30000);
    return()=>{evts.forEach(e=>window.removeEventListener(e,onActivity));clearInterval(checker);};
  },[user]);

  // ── UX: Online/Offline Detection ──
  useEffect(()=>{
    const goOn=()=>setIsOffline(false);const goOff=()=>setIsOffline(true);
    window.addEventListener("online",goOn);window.addEventListener("offline",goOff);
    return()=>{window.removeEventListener("online",goOn);window.removeEventListener("offline",goOff);};
  },[]);

  // ── UX: Scroll-to-top visibility ──
  useEffect(()=>{
    const onScroll=()=>setShowScrollTop(window.scrollY>400);
    window.addEventListener("scroll",onScroll,{passive:true});
    return()=>window.removeEventListener("scroll",onScroll);
  },[]);

  // ── KEAMANAN: Lockout countdown timer ──
  useEffect(()=>{
    if(lockSeconds<=0)return;
    const t=setInterval(()=>{const left=isLoginLocked();setLockSeconds(left);if(left<=0){clearInterval(t);setLE("");}},1000);
    return()=>clearInterval(t);
  },[lockSeconds]);

  // Tahan polling selama kartu agenda dibuka atau ada modal aktif — di layar
  // inilah pengguna paling lama membaca, dan justru saat diam membaca ambang
  // aktivitas 12 detik terlampaui sehingga polling ikut berjalan.
  useHoldRefresh(expandedId!=null||penugasanEv!=null||evaluasiEv!=null||delegTarget!=null);

  // Muat ulang agenda dari server — dipakai modul Tamu setelah jadwal diubah,
  // agar tab Agenda langsung menampilkan jam/tanggal baru tanpa pull-refresh
  const reloadEvents=useCallback(async()=>{
    if(!SUPA_OK)return;
    try{const rows=await dbLoadAll();if(rows&&rows.length>0)setEvents(rows);}
    catch(e){console.warn("reloadEvents:",e?.message||e);}
  },[]);

  // ── UX: Pull-to-refresh (mobile) ──
  useEffect(()=>{
    if(!user||!isMobile)return;
    let startY=0,pulling=false;
    // Tidak diaktifkan saat ada kartu/entri yang sedang dibuka. Sebelumnya
    // penahan `_readingFocus` hanya dipatuhi polling berkala, sedangkan gerakan
    // tarik ini menerobosnya — sehingga entri Riwayat Alur yang sedang dibaca
    // bisa tertutup sendiri hanya karena jari menyapu ke bawah.
    const onTS=e=>{if(window.scrollY<=0&&!_readingFocus){startY=e.touches[0].clientY;pulling=true;}};
    const onTM=e=>{
      if(!pulling)return;
      // Halaman bisa saja sudah tergulir sejak jari menyentuh. Tanpa
      // pemeriksaan ulang ini, sapuan biasa di tengah daftar panjang —
      // gerakan yang wajar ketika menelusuri riwayat ke atas — ikut terbaca
      // sebagai tarik-untuk-segarkan.
      if(window.scrollY>0||_readingFocus){pulling=false;return;}
      const diff=e.touches[0].clientY-startY;
      if(diff>90&&!pullRefreshing){
        pulling=false;setPullRefreshing(true);
        (async()=>{
          let ok=true;
          // Digabung, bukan diganti. Mengganti seluruh larik membuat SETIAP
          // kartu kehilangan identitasnya dan dirender ulang walau tidak ada
          // yang berubah — posisi gulir melompat dan tampak seperti aplikasi
          // memuat ulang sendiri. Polling berkala sudah memakai mergeEvents;
          // hanya jalur ini yang tertinggal.
          try{if(SUPA_OK){const rows=await dbLoadAll();if(rows&&rows.length>0)setEvents(prev=>mergeEvents(prev,rows));}}catch(e){ok=false;console.error(e);}
          setTimeout(()=>{setPullRefreshing(false);showT(ok?"Data diperbarui ✓":"⚠ Gagal memperbarui — periksa koneksi",ok?"ok":"error");},600);
        })();
      }
    };
    const onTE=()=>{pulling=false;};
    window.addEventListener("touchstart",onTS,{passive:true});
    window.addEventListener("touchmove",onTM,{passive:true});
    window.addEventListener("touchend",onTE,{passive:true});
    return()=>{window.removeEventListener("touchstart",onTS);window.removeEventListener("touchmove",onTM);window.removeEventListener("touchend",onTE);};
  },[user,isMobile,pullRefreshing]);

  // ── Realtime: poll Supabase berkala (jeda lega, tidak mengganggu baca) ──
  React.useEffect(()=>{
    if(!SUPA_OK||!user)return;
    let terakhir=Date.now();
    const poll=async(paksa)=>{
      // Tab di latar belakang tetap menarik data sepanjang hari — PWA sering
      // dibiarkan terbuka. Ini penyumbang egress yang tidak memberi manfaat.
      if(document.visibilityState!=="visible") return;
      // Jangan refresh saat user sedang membuka kartu antrian, atau
      // baru saja berinteraksi (scroll/sentuh) — supaya tidak ter-reset.
      if(_readingFocus) return;
      if(!paksa && Date.now()-_lastActivity < 12000) return;
      terakhir=Date.now();
      try{
        // Jalur hemat: hanya baris yang berubah. Umumnya nol baris.
        // Sekretaris Sekda hanya menerima agenda yang tayang; dbLoadAll juga membuang yang sudah ditarik.
        const berubah=user.role===PERAN_SEKRETARIS_SEKDA?null:await dbLoadChanged();
        if(berubah!==null){
          if(berubah.length) setEvents(prev=>mergeChanged(prev,berubah));
          return;
        }
        // Cadangan bila migrasi updated_at belum dijalankan
        const rows=await dbLoadAll();
        // Digabung per baris. Pembanding lama hanya melihat id+alur+alurHapus,
        // sehingga perubahan personil/catatan/kehadiran/naskah tidak pernah
        // tampil sampai refresh manual — sekarang seluruh isi dibandingkan.
        if(rows&&rows.length>0) setEvents(prev=>mergeEvents(prev,rows));
      }catch{}
    };
    // Kembali ke tab → satu kali tarik agar data tidak basi setelah lama ditinggal
    const onVis=()=>{ if(document.visibilityState==="visible"&&Date.now()-terakhir>60000) poll(true); };
    document.addEventListener("visibilitychange",onVis);
    window.addEventListener("online",onVis);
    const interval=setInterval(poll,300000);
    return ()=>{clearInterval(interval);document.removeEventListener("visibilitychange",onVis);window.removeEventListener("online",onVis);};
  },[user]);

  const showT=useCallback((msg,type="ok")=>{if(type==="ok")haptic(40);else if(type==="warn")haptic(80);else if(type==="error")haptic([50,30,50]);setToast({msg,type});setTimeout(()=>setToast(null),type==="error"?5000:type==="warn"?4000:3000);},[]);
  // Nuansa santai (src/lib/nuansa.js): sapaan/kutipan di bawah judul halaman,
  // dan kejutan kecil bila logo diketuk 5 kali. Pimpinan tetap formal.
  // "Kata-kata Hari Ini" dan kalimat putaran harian ditulis Kabag dari menu
  // Profil, dibaca semua pengguna.
  const[kataHariIni,setKataHariIni]=useState(null);
  // Mode struktur organisasi; perubahan state memicu render ulang seluruh aplikasi.
  const[,setModeStruktur]=useState(null);
  const[putaran,setPutaran]=useState(null);
  useEffect(()=>{
    if(!SUPA_OK||!user?.username)return;
    let batal=false;
    const muat=()=>{
      // Satu permintaan untuk keempat setelan. Gagal baca → setelan dan mode
      // terakhir yang diketahui tetap dipakai.
      mintaPeladen("data_setelan").then(({daftar:d})=>{
          if(batal||!Array.isArray(d))return;
          const ambil=(k,wajib)=>{const x=d.find(y=>y.kunci===k);return x&&x[wajib]?x:null;};
          setKataHariIni(ambil("kata_hari_ini","teks"));setPutaran(ambil("kutipan_putaran","daftar"));
          aturPenandatangan(ambil(KUNCI_PENANDATANGAN,"nama"));
          const m=modeDari(ambil(KUNCI_STRUKTUR,"mode"));
          terapkanStruktur(m);try{localStorage.setItem(STRUKTUR_LS,m);}catch{/* abaikan */}
          setModeStruktur(m);
        }).catch(()=>{});
    };
    muat();
    const t=setInterval(()=>{if(!document.hidden)muat();},30*60*1000);
    return()=>{batal=true;clearInterval(t);};
  },[user?.username]);
  const layarPimpinan=role==="walikota"||role==="wakilwalikota";
  _tandaAkses=user?peranDipegang(user).slice().sort().join(","):"";
  const nuansa=barisNuansa(role,user?.nama,Date.now(),kataHariIni?.teks,putaran?.daftar);
  const ketukRef=React.useRef({n:0,t:0});
  const ketukLogo=()=>{
    if(!bolehSantai(role))return;
    const k=ketukRef.current,now=Date.now();
    k.n=now-k.t<1500?k.n+1:1;k.t=now;
    if(k.n>=5){k.n=0;showT(KEJUTAN);}
  };
  // sesiFetch memberi tahu bila peladen menolak sesi. Kredensial yang ditolak
  // berarti sandi akun sudah diganti (mis. lewat OTP di perangkat lain), jadi
  // perangkat ini dikeluarkan; selain itu cukup diberi peringatan.
  useEffect(()=>{
    const f=(e)=>{
      if(e?.detail?.sebab==="kredensial"){
        if(!user)return;
        clearAdminToken(lepasPengguna());
        setLE("Sandi akun Anda telah berubah atau sesi dicabut. Silakan login kembali.");
      }else showT("Sesi ditolak peladen — notifikasi mungkin tidak terkirim. Coba keluar lalu login ulang.","error");
    };
    window.addEventListener("prokopim:sesi-habis",f);
    return()=>window.removeEventListener("prokopim:sesi-habis",f);
  },[showT,user]);
  // Status WA otomatis disposisi (Buku Pejabat). Pemantau menyegarkan tiap 5
  // menit selama aplikasi tampil di layar (tab latar tidak ikut membebani
  // basis data), dan sekali lagi begitu aplikasi dibuka kembali.
  useEffect(()=>{
    if(!user||!SUPA_OK)return;
    segarkanStatus();
    if(!["walikota","wakilwalikota",PERAN_SEKRETARIS_SEKDA,...PERAN_SESPRI,...PERAN_PANTAU_DISPOSISI].some(r=>punyaPeran(user,r)))return;
    const t=setInterval(()=>{if(!document.hidden)segarkanStatus();},300000);
    const tampil=()=>{if(!document.hidden)segarkanBilaBasi();};
    document.addEventListener("visibilitychange",tampil);
    return()=>{clearInterval(t);document.removeEventListener("visibilitychange",tampil);};
  },[user]);
  _toast.fn=showT; // bridge for components without showT prop
  // Google Calendar bersama: sesudah jadwal tersimpan, peladen diminta
  // menyamakan kalender dengan keadaan tersimpan jadwal itu. Hanya dipicu bila
  // yang berubah memang tampil di kalender. Kegagalan ditelan: pencocokan
  // terjadwal lima kali sehari akan menambalnya.
  const KOLOM_KALENDER=["alur","terbatas","sembunyiKalender","tanggal","jam","jamSelesai","namaAcara","lokasi","untukPimpinan","delegasiKeWWK","penyelenggara","pakaian","jenisKegiatan"];
  const sinkronKalender=useCallback((id)=>{
    if(!user||!SUPA_OK)return;
    adminFetch(user,"/api/room-booking?op=kalender",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})})
      .catch(e=>console.warn("Kalender:",e?.message||e));
  },[user]);
  // Isi gabungan dari peladen dipasang begitu simpanan terakhir agenda itu selesai.
  const pasangHasil=useCallback((id,h)=>{if(h?.data&&!masihAntre(id))setEvents(p=>p.some(e=>e.id===id)?mergeChanged(p,[h.data]):p);},[]);
  const updAndSync=useCallback((id,patch)=>{
    let terkirim=false;   // React boleh menjalankan fungsi di bawah lebih dari sekali
    setEvents(p=>{
      const prev=p.find(e=>e.id===id);
      let finalPatch=patch,tlNew=null;
      if(prev&&user){
        tlNew=appendTimelineEntries(prev,patch,user);
        if(tlNew){finalPatch={...patch,timeline:gabungkanJejak(prev.timeline||[],tlNew)};}
      }
      // `_alasanAkhirPekan` hanya bahan bagi jejak audit di atas — alasannya
      // sudah tersalin ke timeline, jadi tidak perlu ikut menempel selamanya
      // pada data jadwal. Medan berawalan garis bawah lain (mis. _requiresEdit)
      // memang disimpan dengan sengaja, sehingga yang dibuang hanya yang ini.
      if("_alasanAkhirPekan" in finalPatch||"_periksa" in finalPatch||"_diteruskan" in finalPatch){
        const{_alasanAkhirPekan,_periksa,_diteruskan,...bersih}=finalPatch;
        finalPatch=bersih;
      }
      const next=p.map(e=>e.id===id?{...e,...finalPatch}:e);
      const ev=next.find(e=>e.id===id);
      const keKalender=KOLOM_KALENDER.some(k=>k in finalPatch);
      // Semua kabar (kehadiran, arahan, delegasi ke Wakil) dari SATU tempat,
      // apa pun layar asalnya, dan baru dikirim SESUDAH tersimpan: kabar yang
      // mendahului simpanan gagal membuat WA berbeda dengan isi sistem.
      // Dibandingkan dengan isi peladen sebelum simpanan ini, bukan isi layar.
      const kabari=(dulu,kini)=>{if(!prev||!user)return;laporKehadiran(dulu,kini,user);laporArahan(dulu,kini,user);if(kini.delegasiKeWWK&&!dulu.delegasiKeWWK)kabarDelegasiWWK(kini);};
      if(!ev||!prev||terkirim)return next;
      terkirim=true;
      const{timeline:_riwayat,...isiPatch}=finalPatch;
      dbUbah(ev,{...susunUbahan(prev,isiPatch),catatan:tlNew||[]}).then(h=>{
        const kini=h?.data||ev,dulu=h?.sebelum?{...prev,...h.sebelum}:prev;
        pasangHasil(id,h);
        kabari(dulu,kini);buangUndanganLama(prev,kini);if(keKalender)sinkronKalender(id);
        // WA otomatis ke pejabat juga menunggu, karena peladen membaca ulang
        // agenda dari basis data.
        if(SUPA_OK&&["wk","wwk"].some(pim=>kabarSespri({pim,dari:keadaanKehadiran(dulu,pim),ke:keadaanKehadiran(kini,pim)})))kirimOtomatis(id);
      }).catch(kabarGagalSimpan);
      return next;
    });
  },[user,sinkronKalender,pasangHasil]);
  const askConfirm=(title,body,onConfirm,confirmLabel="Ya, Lanjutkan",confirmColor="#DC2626")=>{
    setConfirmDlg({title,body,onConfirm,confirmLabel,confirmColor});
  };

  const deleteAndSync=useCallback((id)=>{setEvents(p=>{const ev=p.find(e=>e.id===id);(SUPA_OK?kabarAcaraBatal(ev):Promise.resolve()).then(()=>dbDelete(id)).then(()=>{sinkronKalender(id);buangUndanganLama(ev,null);if(berkasTersimpan(ev?.sambutanFile))storageDelete("sambutan",ev.sambutanFile).catch(e=>console.warn("Sync:",e?.message||e));}).catch(e=>{console.error(e);if(_toast.fn)_toast.fn("⚠ Gagal menghapus di server — coba lagi.","error");});return p.filter(e=>e.id!==id);});},[sinkronKalender]);
  // Pembatalan disetujui Kabag: baris tidak dihapus, hanya ditarik dari semua
  // layar. Pejabat yang mewakili dikabari LEBIH DULU, karena peladen membaca
  // agenda yang masih "disetujui".
  const jejakSaya=()=>({at:new Date().toISOString(),actor:user?.username,actor_role:user?.role,...(jejakPlh(user)||{})});
  const batalkanJadwal=(id)=>{
    const ev=events.find(e=>e.id===id);if(!ev)return;
    setEvents(p=>p.filter(e=>e.id!==id));
    (SUPA_OK?kabarAcaraBatal(ev):Promise.resolve()).then(()=>{const baru=batalkan(ev,jejakSaya());return dbUbah(baru,susunSelisih(ev,baru));}).then(()=>sinkronKalender(id))
      .catch(e=>{console.error(e);setEvents(p=>p.some(x=>x.id===id)?p:[...p,ev]);showT("⚠ Pembatalan gagal disimpan — coba lagi.","error");});
  };
  const pulihkanJadwal=(ev,selesai)=>askConfirm("Pulihkan Jadwal?","Jadwal '"+ev.namaAcara+"' kembali ke antrian persetujuan Anda. Konfirmasi kehadiran pimpinan dikosongkan dan perlu ditegaskan ulang setelah tayang.",async()=>{
    const baru=pulihkan(ev,jejakSaya());
    try{await dbUbah(baru,susunSelisih(ev,baru));}catch(e){console.error(e);showT("⚠ Gagal memulihkan — coba lagi.","error");return;}
    setEvents(p=>p.some(x=>x.id===ev.id)?p:[...p,baru]);selesai();showT("Jadwal kembali ke antrian persetujuan");
  },"Pulihkan","#1D4ED8");
  const upd=(id,patch)=>updAndSync(id,patch);
  const getNamaByUsername=un=>loadUsers().find(u=>u.username===un)?.nama||un;

  const handleSambutanUpload = useCallback(async (evId, file, name) => {
    // Upload naskah sambutan ke Supabase Storage
    if(SUPA_OK){
      const url=await storageUpload("sambutan",evId,file);
      // PDF pengganti: Word lama (bila ada) tidak lagi sesuai isinya.
      if(url) return {pdfUrl:url,patch:{sambutanFile:url,sambutanNama:name,sambutanDocx:null,sambutanDocxNama:"",sambutanBaku:false}};
    }
    // Fallback: simpan sebagai Base64
    const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=e=>res(e.target.result);r.onerror=rej;r.readAsDataURL(file);});
    return {pdfUrl:b64,patch:{sambutanFile:b64,sambutanNama:name,sambutanDocx:null,sambutanDocxNama:"",sambutanBaku:false}};
  }, []);

  // Tahap 2: naskah baru tercatat di agenda setelah dikonfirmasi pengunggah
  const commitSambutan=useCallback((evId,patch)=>{
    // Naskah baru/pengganti masuk sebagai draf (atau tetap "perbaikan" sampai
    // diajukan ulang); pengesahan lama tidak berlaku bagi isi yang berganti.
    const cur=events.find(e=>e.id===evId);
    updAndSync(evId,{...patch,...patchNaskahBaru(cur)});
  },[updAndSync,events]);

  // Batal → bersihkan berkas yatim di storage (best-effort)
  const discardSambutan=useCallback(async(patch)=>{
    if(!patch)return;
    for(const url of [patch.sambutanFile,patch.sambutanDocx]){
      if(url&&!url.startsWith("data:")&&!url.startsWith("blob:")){
        await storageDelete("sambutan",url).catch(e=>console.warn("Sync:",e?.message||e));
      }
    }
  },[]);

  // ── Simpan penugasan personil ──
  // ── Simpan evaluasi pasca kegiatan ──
  const saveEvaluasi=(evId, entry)=>{
    const ev=events.find(e=>e.id===evId);
    const existing=ev?.evaluasi||{};
    const updated={...existing,[user.username]:entry};
    upd(evId,{evaluasi:updated});
    showT("Evaluasi berhasil dikirim ✓");
  };

    // Ringkasan kegiatan untuk isi notifikasi penugasan.
    const ringkasEv=(ev)=>(ev?.namaAcara||"Kegiatan")+" · "+(ev?.tanggal||"")+" "+fmtJamWita(ev);

    // Memberi tahu satu orang bahwa ia ditugaskan atau dicabut. Memakai
    // targetUser, bukan targetRole — sebelumnya seluruh pemegang peran ikut
    // menerima "Anda Ditugaskan" meski tidak ditugaskan sama sekali.
    const kabariPenugasan=async(un,ev,jenis,catatan)=>{
      const masuk=jenis==="masuk";
      await sendPush({
        targetUser:un,
        title: masuk?"📋 Anda Ditugaskan":"❌ Penugasan Dicabut",
        body:  ringkasEv(ev)+(masuk&&catatan?" · "+catatan:""),
        url:"/",
        tag:(masuk?"penugasan-":"cabut-")+ev?.id+"-"+un,
      });
    };

    const savePenugasan=async(evId,personilArr,catatanPenugasan,alasanAkhirPekan)=>{
    setGlobalLoading(true);
    const ev=events.find(e=>e.id===evId);
    // Selisih dihitung SEBELUM daftarnya ditimpa.
    const sebelum=(ev?.personil)||[];
    const ditambah=personilArr.filter(un=>!sebelum.includes(un));
    const dicabut =sebelum.filter(un=>!personilArr.includes(un));

    // `_alasanAkhirPekan` dibaca pembuat jejak audit, lalu dibuang updAndSync()
    // sebelum jadwalnya disimpan.
    upd(evId,{personil:personilArr,catatanPenugasan,
      ...(alasanAkhirPekan?{_alasanAkhirPekan:alasanAkhirPekan}:{})});
    setPenugasanEv(null);
    showT("Penugasan disimpan untuk "+personilArr.length+" personil ✓");

    // Hanya yang berubah yang dikabari. Yang sudah ditugaskan dan tidak
    // diapa-apakan tidak perlu menerima "Anda Ditugaskan" berulang kali
    // setiap atasannya menyunting daftar demi orang lain.
    for(const un of ditambah) await kabariPenugasan(un,ev,"masuk",catatanPenugasan);
    for(const un of dicabut)  await kabariPenugasan(un,ev,"cabut");
    setGlobalLoading(false);
  };

  // ── Cabut satu personil dari penugasan (aksi cepat dari PersonilBanner) ──
  // Dulu satu sentuhan pada "✕" kecil langsung mencabut penugasan tanpa
  // konfirmasi (dan langsung mengabari petugasnya) — mudah tersentuh tanpa
  // sengaja karena bentuknya sama dengan tombol tutup.
  const cabutPersonilSatu=(ev,username,nama)=>{
    askConfirm("Cabut "+nama+" dari penugasan?",
      "Penugasan "+nama+" pada \u201C"+ev.namaAcara+"\u201D akan dicabut, dan yang bersangkutan akan menerima pemberitahuan.",
      async()=>{
        const newPersonil=(ev.personil||[]).filter(un=>un!==username);
        upd(ev.id,{personil:newPersonil});
        // Jalur ini dulu sama sekali tidak memberi tahu yang bersangkutan —
        // orangnya baru sadar saat kegiatannya hilang dari daftar tugasnya.
        await kabariPenugasan(username,ev,"cabut");
        showT(nama+" dicabut dari penugasan","warn");
      },"Ya, Cabut");
  };

  // ── Cek jadwal belum ditugaskan (notif H-12) ──
  // notifPenugasan dipakai angka lonceng dan sama dengan isi Pusat Notifikasi.
  // Menutup pita hanya menyembunyikan pitanya: id acaranya diingat agar pita
  // tidak muncul lagi tiap data diperbarui, dan dilepas begitu acara itu tidak
  // lagi kosong — bila personilnya dicabut lagi, pita muncul kembali.
  const [pitaDitutup,setPitaDitutup]=useState(()=>new Set());
  React.useEffect(()=>{setPitaDitutup(new Set());},[user?.username]);
  React.useEffect(()=>{
    if(!["kasubbag_protokol","kasubbag_komdokpim"].includes(role)){setNotifPenugasan([]);return;}
    const now=new Date();
    const unassigned=events.filter(ev=>{
      if(ev.alur!=="disetujui")return false;
      const evTime=tglAcara(ev);
      const hoursLeft=(evTime-now)/(1000*60*60);
      return hoursLeft>0&&hoursLeft<=12&&(!ev.personil||ev.personil.length===0);
    });
    setNotifPenugasan(unassigned);
    setPitaDitutup(s=>{
      const sisa=new Set([...s].filter(id=>unassigned.some(ev=>ev.id===id)));
      return sisa.size===s.size?s:sisa;
    });
  },[events,role]);

  // ── Naskah sambutan yang menunggu pengesahan Kabag (badge lonceng) ──
  React.useEffect(()=>{
    if(!user||role!=="kabag"){setNotifSahkan([]);return;}
    const hariIni=localDateStr(new Date());
    // Hanya yang sudah sampai di meja Kabag (diteruskan Kasubbag / naskah lama)
    setNotifSahkan(events.filter(ev=>
      ev.alur==="disetujui"&&needsSambutan(ev)&&
      ["diajukan","lama"].includes(statusNaskah(ev))&&ev.tanggal>=hariIni));
  },[events,role,user]);

  // ── Tugas penyusunan naskah sambutan untuk pengguna ini (badge lonceng) ──
  React.useEffect(()=>{
    if(!user||!(role==="timkom"||samaPeran(role,"kasubbag_komdokpim"))){setNotifSambutan([]);return;}
    // Tugas yang memang menunggu penyusun (belum diunggah, draf, perbaikan);
    // naskah yang sedang ditelaah/diperiksa terkunci dan tidak dihitung.
    setNotifSambutan(events.filter(ev=>
      ev.alur==="disetujui"&&ev.sambutanPenyusun===user.username&&
      ["kosong","draf","perbaikan"].includes(statusNaskah(ev))));
  },[events,role,user]);

  const handleUndanganUpload=useCallback(async(evId,file,name)=>{
    if(SUPA_OK){const url=await storageUpload("undangan",evId,file,name);if(url){updAndSync(evId,{undanganFile:url,undanganNama:name});return;}}
    const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=e=>res(e.target.result);r.onerror=rej;r.readAsDataURL(file);});updAndSync(evId,{undanganFile:b64,undanganNama:name});
  },[updAndSync]);

  const layarSekda=role===PERAN_SEKRETARIS_SEKDA;
  const agendaStaf=tab==="tayang"&&!layarPimpinan;
  const agendaPimpinan=tab==="tayang"&&layarPimpinan;
  // Berpindah menu atau baru masuk: mulai dari atas (dulu posisi gulir lama terbawa).
  // Di ponsel yang bergulir #root (native-feel.css), di layar lebar #isi-layar.
  const akunAktif=user?.username||"";
  React.useEffect(()=>{if(!akunAktif)return;window.scrollTo?.(0,0);["root","isi-layar"].forEach(i=>{const w=document.getElementById(i);if(w)w.scrollTop=0;});if(layarPimpinan)setExp(null);},[tab,akunAktif]); // eslint-disable-line react-hooks/exhaustive-deps
  const getVisible=()=>{
    if(tab==="tayang"){
      return events.filter(e=>{
        if(e.alur!=="disetujui")return false; // Agenda = hanya yang sudah disetujui
        if(PERAN_SESPRI.includes(role)&&!agendaSespri(e,role))return false; // Sespri: agenda pimpinannya saja
        // Filter konfirmasi kehadiran
        const hasKonfirmasi=(e.statusWK||e.statusWWK||e.delegasiKeWWK||e.perwakilanWK||e.perwakilanWWK);
        if(agendaFilter==="terkonfirmasi"&&!hasKonfirmasi)return false;
        if(agendaFilter==="menunggu"&&hasKonfirmasi)return false;
        // Tanggalnya disaring di listEvents.
        return true;
      }).sort((a,b)=>urutAcara(a,b));
    }
    let base=events;
    // Staf: lihat semua jadwal disetujui sebagai konteks agenda mendatang
    // Admin RK: lihat draft milik sendiri + semua disetujui
    if(PERAN_PETUGAS.includes(role)){
      const base=events.filter(e=>e.alur==="disetujui");
      const filtered=filterDate?base.filter(e=>e.tanggal===filterDate):base;
      return filtered.sort((a,b)=>urutAcara(a,b));
    }
    if(role==="admin_rk"){
      // tab tayang = hanya disetujui (sama seperti role lain)
      // tab pantau = ditangani DraftProgressView terpisah
      const base=events.filter(e=>e.alur==="disetujui");
      const filtered=filterDate?base.filter(e=>e.tanggal===filterDate):base;
      return filtered.sort((a,b)=>urutAcara(a,b));
    }
    if(role==="walikota")base=events.filter(e=>e.untukPimpinan.includes("walikota")&&e.alur==="disetujui");
    else if(role==="wakilwalikota")base=events.filter(e=>e.alur==="disetujui"&&(e.untukPimpinan.includes("wakilwalikota")||e.delegasiKeWWK));
    else if(role==="ajudan_walikota"||role==="ajudan_wakilwalikota")base=events.filter(e=>e.alur==="disetujui");
    else if(role==="timkom")base=events.filter(e=>e.alur!=="ditolak");
    else if(role==="mitra_kerja")base=events.filter(e=>e.alur==="disetujui");
    else if(role==="walpri")base=events.filter(e=>e.alur==="disetujui");
    // Sespri: lihat saja, hanya agenda pimpinannya (seperti cakupan ajudannya).
    else if(PERAN_SESPRI.includes(role))base=events.filter(e=>e.alur==="disetujui"&&agendaSespri(e,role));
    else if(layarSekda)base=events.filter(e=>e.alur==="disetujui");
    else if(role==="kasubbag_protokol")
      base=tab==="jadwal"?events.filter(e=>e.alur==="menunggu_kasubbag"||((e.alurHapus||e.alurEdit)&&e.alur==="disetujui")):events.filter(e=>e.alur==="disetujui");
    else if(role==="kasubbag_komdokpim")
      base=events.filter(e=>e.alur==="disetujui");
    else if(role==="kabag")
      // Eskalasi: Kabag juga melihat tahap Kasubbag sebagai jaring pengaman
      // bila Kasubbag mendadak berhalangan dan belum sempat ditunjuk PLH.
      // Ditandai terpisah pada kartunya, bukan dicampur begitu saja.
      base=tab==="jadwal"?events.filter(e=>e.alur==="menunggu_kabag"||(e.alurHapus==="menunggu_kabag")||(e.alurEdit==="menunggu_kabag")||(ambilAlihKasubbag&&(e.alur==="menunggu_kasubbag"||e.alurHapus==="menunggu_kasubbag"||e.alurEdit==="menunggu_kasubbag"))):events.filter(e=>e.alur==="disetujui");
    if(filterDate==="range"&&(filterFrom||filterTo)){
      base=base.filter(e=>(!filterFrom||e.tanggal>=filterFrom)&&(!filterTo||e.tanggal<=filterTo));
    }else if(filterDate==="week"){
      const ws=weekStart(),we=weekEnd();base=base.filter(e=>e.tanggal>=ws&&e.tanggal<=we);
    }else if(filterDate){
      base=base.filter(e=>e.tanggal===filterDate);
    }
    // Urutkan: yang belum selesai (termasuk sedang berlangsung) duluan, lalu lampau di bawah
    const nowMs=Date.now();
    const upcoming2=base.filter(e=>!sudahSelesai(e,nowMs)).sort((a,b)=>urutAcara(a,b));
    const past2=base.filter(e=>sudahSelesai(e,nowMs)).sort((a,b)=>urutAcara(b,a));
    return [...upcoming2,...past2];
  };
  const menungguSaya=e=>{
    if(role==="kasubbag_komdokpim")return e.captionStatus==="menunggu"; // caption menunggu review
    if(role==="kasubbag_protokol")return e.alur==="menunggu_kasubbag"||(e.alurHapus==="menunggu_kasubbag")||(e.alurEdit==="menunggu_kasubbag")
      // Mode Bagian Umum: Kasubbag gabungan juga meninjau caption.
      ||(samaPeran(role,"kasubbag_komdokpim")&&e.captionStatus==="menunggu");if(role==="kabag")return e.alur==="menunggu_kabag"||(e.alurHapus==="menunggu_kabag")||(e.alurEdit==="menunggu_kabag");
    if(role==="timkom")return e.alur==="disetujui"&&!e.sambutanFile&&needsSambutan(e)&&e.tanggal>=localDateStr(new Date());
    if(layarPimpinan)return belumDiputuskan(e,sisiPimpinan(role));
    return false;
  };
  const pendingList=events.filter(menungguSaya);
  // Pita H-12 hanya di layar kerja Kasubbag (Antrian, Agenda, Jadwal, Newsroom)
  // dan tanpa acara yang pitanya sudah ditutup.
  const pitaH12=["kasubbag_protokol","kasubbag_komdokpim"].includes(role)&&["dashboard","tayang","jadwal","newsroom"].includes(tab)
    ?notifPenugasan.filter(e=>!pitaDitutup.has(e.id)):[];
  // Jawaban pejabat atas disposisi pimpinan ini yang belum dilihat di lonceng.
  const [dilihatLonceng,setDilihatLonceng]=useState("");
  const kunciLonceng="prokopim:lonceng-dilihat:"+(user?.username||"");
  useEffect(()=>{try{setDilihatLonceng(localStorage.getItem(kunciLonceng)||"");}catch{setDilihatLonceng("");}},[kunciLonceng]);
  const jumlahArahan=React.useMemo(()=>arahanUntuk(events,role,akunAktif,localDateStr(new Date())).filter(a=>arahanBaru(a,dilihatLonceng)).length,[events,role,akunAktif,dilihatLonceng]);
  const jawabanBaru=useJawabanBaru(events,sisiPimpinan(role),dilihatLonceng);
  // Angka di tab Beranda pimpinan: yang belum diputuskan dan yang diberi keterangan pejabat.
  const jumlahKeterangan=useJumlahKeterangan(events,sisiPimpinan(role));
  const jumlahLonceng=notifPenugasan.length+notifSambutan.length+notifSahkan.length+jawabanBaru+jumlahArahan;
  const tutupLonceng=()=>{
    setShowNotifCenter(false);
    const kini=new Date().toISOString();
    setDilihatLonceng(kini);
    try{localStorage.setItem(kunciLonceng,kini);}catch{/* penyimpanan diblokir */}
  };
  // Lencana ikon PWA (iPhone/Android): angka yang sama dengan tombol Pending dan lonceng.
  const PERAN_PENDING=["kasubbag_protokol","kasubbag_komdokpim","kabag","walikota","wakilwalikota","admin_rk"];
  const jumlahLencana=user?hitungLencana({pending:PERAN_PENDING.includes(role)?pendingList.length:0,notif:jumlahLonceng}):0;
  useEffect(()=>{
    pasangLencana(jumlahLencana);
    // Saat kembali ke aplikasi, timpa angka yang sempat ditambah push di latar.
    const lihat=()=>{if(document.visibilityState==="visible")pasangLencana(jumlahLencana);};
    document.addEventListener("visibilitychange",lihat);
    return()=>document.removeEventListener("visibilitychange",lihat);
  },[jumlahLencana]);
  const [pendingExpandTarget,setPendingExpandTarget]=React.useState(null);
  const goToPending=()=>{if(pendingList.length)bukaAntrean(pendingList[0],pendingList);};
  // `daftar` menentukan tab bagi Kasubbag gabungan: bila isinya hanya caption, ke Newsroom.
  const bukaAntrean=(target,daftar)=>{
    const targetId=target.id;
    if(role==="walikota"||role==="wakilwalikota")setTab("tayang");
    else if(role==="ajudan_walikota"||role==="ajudan_wakilwalikota")setTab("ajudan");
    else if(role==="kasubbag_komdokpim")setTab("newsroom");
    else if(role==="kasubbag_protokol"&&samaPeran(role,"kasubbag_komdokpim")&&daftar.every(e=>e.captionStatus==="menunggu"&&e.alur==="disetujui"&&!e.alurHapus&&!e.alurEdit))setTab("newsroom");
    else if(role==="kasubbag_protokol"||role==="kabag")setTab("jadwal");
    else if(role==="admin_rk")setTab("pantau");
    else setTab(tabAwal(role));
    setFDate("");
    if(layarPimpinan)bukaTanggal(target);
    setExp(layarPimpinan?null:targetId); // kartu pimpinan sudah memuat tombolnya
    setPendingExpandTarget(targetId);
    gulirKe(targetId,400);
  };
  const bukaTanggal=ev=>{
    setAgendaFilter("semua");setSearchQ("");setShowSearch(false);setViewMode("cards");
    const dekat=layarPimpinan&&[hariIniWita(),besokWita()].includes(ev.tanggal);
    setSaringStaf(dekat?{rentang:"dekat",tanggal:"",dari:"",sampai:""}:{rentang:"tanggal",tanggal:ev.tanggal,dari:"",sampai:""});
  };
  // Layar tujuan bisa baru selesai dimuat sesaat kemudian, jadi dicoba beberapa kali.
  const gulirKe=(id,tunda=300,sisa=8)=>setTimeout(()=>{
    const el=document.getElementById("ev-"+id);
    if(el)el.scrollIntoView({behavior:"smooth",block:layarPimpinan?"center":"start"});
    else if(sisa>0)gulirKe(id,250,sisa-1);
  },tunda);

  // Ketuk notifikasi → langsung ke agendanya (lib/arahNotif.js). Alamatnya
  // datang dari tautan saat aplikasi baru dibuka, atau lewat pesan service
  // worker saat aplikasi sudah terbuka, sehingga tidak perlu memuat ulang.
  useEffect(()=>{
    const sw=typeof navigator!=="undefined"?navigator.serviceWorker:null;
    if(!sw)return;
    const terima=e=>{
      if(e.data?.jenis!=="buka-notif")return;
      e.ports?.[0]?.postMessage({ok:true});
      const t=bacaTujuan(e.data.url);
      if(t)setTujuan({...t,segarkan:true});
    };
    sw.addEventListener("message",terima);
    return()=>sw.removeEventListener("message",terima);
  },[]);
  const bukaAgenda=(ev,ke)=>{
    if(ke==="pantau")setPendingExpandTarget(ev.id);
    else if(ke!=="ajudan"){
      setFDate("");bukaTanggal(ev);setTampilanStaf("cards");
    }
    setExp(layarPimpinan?null:ev.id);
    gulirKe(ev.id);
  };
  useEffect(()=>{
    if(!tujuan||!user||!dbReady||loginLoading||!menuRef.current)return;
    setTujuan(null);bersihkanAlamat();
    if(tujuan.segarkan&&(layarPimpinan||layarSekda))segarkanStatus();
    const menu=menuRef.current;
    if(tujuan.tab){if(menu.includes(tujuan.tab))setTab(tujuan.tab);return;}
    (async()=>{
      const cari=daftar=>(daftar||[]).find(e=>String(e.id)===tujuan.agenda);
      let ev=cari(events);
      if(SUPA_OK&&(tujuan.segarkan||!ev)){
        try{const rows=await dbLoadAll();if(rows){setEvents(prev=>mergeEvents(prev,rows));ev=cari(rows);}}catch{/* tanpa sinyal: pakai yang ada */}
      }
      if(ev?.tertutup||(!ev&&cari(agendaTertutup))){showT("Agenda itu terbatas. Anda tidak termasuk yang boleh melihatnya.","info");return;}
      if(!ev){showT("Agenda itu sudah dibatalkan atau tidak ada lagi.","warn");return;}
      const ke=PERAN_SESPRI.includes(role)&&!agendaSespri(ev,role)?null:layarSekda&&agendaSekda(ev)?"sekda":tabAgenda(ev,{menu,bagian:tujuan.bagian,menunggu:menungguSaya(ev),
        konfirmasi:perluKonfirmasiAjudan(ev,role)&&tglAcara(ev,"08:00")>=new Date()});
      if(ke==="antrean")bukaAntrean(ev,[ev]);
      else if(ke){setTab(ke);if(ke!=="naskah")bukaAgenda(ev,ke);}
      else showT("Agenda itu belum tayang atau sedang diproses.","info");
    })();
  },[tujuan,user,dbReady,loginLoading]);

  // Tombol Kembali perangkat: tutup menu dan lembar dulu, lalu ke tab sebelumnya.
  useJejakTab(tab,user?tabAwal(role):tab,setTab,!!user);
  useTombolKembali(()=>setMobMenu(false),!!user&&showMobMenu);
  useTombolKembali(()=>setShowTautan(false),!!user&&showTautan);
  useTombolKembali(()=>setShowUndanganTool(false),!!user&&showUndanganTool);

const submit = async () => {
    setGlobalLoading(true);
    if(!form.namaAcara||!form.tanggal||!form.jam){showT("Nama acara, tanggal & jam wajib diisi.","error");setGlobalLoading(false);return;}
    // Jam selesai opsional; bila diisi wajib lebih besar dari jam mulai.
    if(form.jamSelesai&&toMin(form.jamSelesai)<=toMin(form.jam)){showT("Jam selesai harus lebih besar dari jam mulai.","error");setGlobalLoading(false);return;}
    const _todayStr=new Date().toISOString().split("T")[0];
    const _maxStr=new Date(Date.now()+180*86400000).toISOString().split("T")[0];
    if(form.tanggal<_todayStr){showT("Tanggal tidak boleh lebih kecil dari hari ini.","error");setGlobalLoading(false);return;}
    if(form.tanggal>_maxStr){showT("Tanggal maksimum 180 hari ke depan. Untuk jadwal lebih jauh, hubungi Kabag.","error");setGlobalLoading(false);return;}
    if(!form.untukPimpinan||!form.untukPimpinan.length){showT("Pilih tujuan undangan (Wali Kota dan/atau Wakil Wali Kota) sebelum menyimpan.","error");setGlobalLoading(false);return;}
    // Narahubung wajib. Kasubbag dan Kabag memakainya untuk mengonfirmasi
    // kegiatan sebelum memutus — tanpa itu, satu-satunya jalan bertanya adalah
    // menghubungi Admin RK dan menunggu. Sebelumnya hanya jalur unggah undangan
    // (REQUIRED_FIELDS) yang mewajibkannya, sedangkan formulir manual tidak.
    if(!form.kontak||!form.kontak.trim()){showT("Narahubung wajib diisi — Kasubbag dan Kabag memerlukannya untuk konfirmasi.","error");setGlobalLoading(false);return;}
    
    const evId = editId || Date.now();
    let finalUndanganFile = form.undanganFile;

    // ════════════════════════════════════════════════════════
    // ARSITEKTUR CLOUD-TO-CLOUD
    // ════════════════════════════════════════════════════════
    if (finalUndanganFile && finalUndanganFile.startsWith("data:")) {
      showT("Mengamankan file ke penyimpanan...", "warn");
      try {
        const blob = await (await fetch(finalUndanganFile)).blob();
        // Ambil nama file dari form — form.undanganNama tersedia di scope ini
        const namaHint = form.undanganNama || ("undangan_" + evId + ".jpg");
        const storageUrl = await storageUpload("undangan", evId, blob, namaHint, !!form.terbatas);
        if (storageUrl) {
          finalUndanganFile = storageUrl;
          console.log("[submit] upload sukses →", storageUrl);
        } else {
          // Jangan nullkan — simpan base64, bisa diretry nanti
          console.warn("[submit] storageUpload null — mempertahankan base64 fallback");
          // finalUndanganFile tetap base64 (tidak diubah ke null)
        }
      } catch(e) {
        console.warn("[submit] Storage upload exception:", e.message);
        // Sama — pertahankan base64
      }
    }

    // `_alasanEdit` hanya dipakai form saat mengajukan usulan — jangan ikut
    // tersimpan sebagai field jadwal.
    const { _alasanEdit:_, ...formTanpaMeta } = form;
    const formDataToSave = { ...formTanpaMeta, undanganFile: finalUndanganFile };
    // Akses agenda yang sudah terbit diatur dari kartunya, bukan lewat usulan perubahan.
    delete formDataToSave.bolehLihat;
    const evAsal=editId!==null?events.find(e=>e.id===editId):null;
    if(form.terbatas)Object.assign(formDataToSave,susunAkses(user,{...form,submittedBy:evAsal?.submittedBy||user?.username},form.bolehLihat||daftarBawaan(loadUsers(),form.untukPimpinan)));
    else if(!isTerbatas(evAsal))delete formDataToSave.terbatas;
    const conflict=hasConflict([...events,...agendaTertutup],{...formDataToSave,id:evId,alur:"disetujui"});

    // ════════════════════════════════════════════════════════
    // USULAN PERUBAHAN JADWAL TERBIT
    // Tidak menimpa jadwal. Nilai baru diparkir di `usulanEdit` sampai
    // Kasubbag Protokol dan Kabag menyetujui, sehingga jadwal tetap tayang
    // dengan nilai lama selama proses berjalan.
    // ════════════════════════════════════════════════════════
    if(usulanMode&&editId!==null){
      const evLama=events.find(e=>e.id===editId);
      if(!evLama){showT("Jadwal tidak ditemukan.","error");setGlobalLoading(false);return;}
      if(evLama.alur!=="disetujui"){showT("Usulan perubahan hanya untuk jadwal yang sudah terbit.","error");setGlobalLoading(false);return;}
      if(evLama.alurHapus){showT("Ada pengajuan pembatalan berjalan. Selesaikan dulu yang itu.","error");setGlobalLoading(false);return;}
      if(evLama.tanggal<todayStr()){showT("Jadwal yang sudah lewat tidak dapat diubah.","error");setGlobalLoading(false);return;}

      const alasan=(form._alasanEdit||"").trim();
      if(!alasan){showT("Tulis alasan perubahan dulu.","error");setGlobalLoading(false);return;}

      // Hanya field milik form yang ikut diusulkan. Penugasan personil dan
      // catatan penugasan dikelola Kasubbag, jadi sengaja tidak disertakan.
      const usulan={undanganFile:finalUndanganFile};
      FIELD_USULAN.forEach(({k})=>{if(formDataToSave[k]!==undefined)usulan[k]=formDataToSave[k];});

      const diff=hitungDiffUsulan(evLama,usulan);
      if(diff.length===0){showT("Tidak ada perubahan untuk diajukan.","warn");setGlobalLoading(false);return;}

      upd(editId,{
        alurEdit:"menunggu_kasubbag",
        usulanEdit:usulan,
        alasanEdit:alasan,
        usulanEditOleh:user?.username,
        usulanEditPada:new Date().toISOString(),
        catatanEditKasubbag:"",
        catatanEditKabag:"",
      });

      // WA hanya bila acaranya dekat atau tanggal/jam/lokasi berubah;
      // selebihnya push + ringkasan sore Kasubbag (ikut PLH).
      if(acaraDekat([evLama.tanggal,usulan.tanggal])||perubahanMaterial(evLama,usulan))
        kirimWAUnik(pemegangJabatan("kasubbag_protokol"),{...infoWA(evLama),
          event:"ajukan_edit",alasanEdit:alasan,ringkasEdit:diff.map(d=>d.label).join(", "),submittedBy:user?.nama});
      sendPush({targetRole:"kasubbag_protokol",title:"✏️ Usulan Perubahan Jadwal",
        body:evLama.namaAcara+" — "+diff.length+" field diubah",url:"/",tag:"usulan-"+editId});

      showT("Usulan perubahan dikirim ke "+sebutKasubbagProtokol(),"ok");
      hapusDraf(kunciDrafForm);setForm(emptyForm);setEditId(null);setUsulanMode(false);setTab("pantau");
      setGlobalLoading(false);
      return;
    }

    if(editId!==null){
      const evSebelum=events.find(e=>e.id===editId);
      if(!evSebelum){showT("Jadwal tidak ditemukan. Muat ulang aplikasi.","error");setGlobalLoading(false);return;}
      const beda=yangBerbeda(evSebelum,formDataToSave),sesudah={...evSebelum,...beda};
      setEvents(p=>p.map(e=>e.id===editId?{...e,...beda}:e));
      dbUbah(sesudah,{...susunUbahan(evSebelum,beda),catatan:catatanAkses(evSebelum,sesudah,jejakSaya(),namaAkun)}).then(h=>{pasangHasil(editId,h);buangUndanganLama(evSebelum,h?.data||sesudah);}).catch(kabarGagalSimpan);
      if(evSebelum?.alur==="ditolak"){
        upd(editId,{alur:"menunggu_kasubbag",catatanTolak:"",_requiresEdit:false});
        showT("Jadwal diperbaiki & dikirim ulang ke Kasubbag","ok");
        loadUsers().filter(u=>(u.role==="kasubbag_protokol")&&u.noWA).forEach(u=>sendWA({to:u.noWA,namaAcara:form.namaAcara,tanggal:form.tanggal,jam:form.jam,jamSelesai:form.jamSelesai,zona:form.zona,penyelenggara:form.penyelenggara,lokasi:form.lokasi,event:"submit",submittedBy:user?.nama}));
        sendPush({targetRole:"kasubbag_protokol",title:"📋 Jadwal Dikirim Ulang",body:form.namaAcara,url:"/",tag:"resubmit-"+editId});
        sendPush({targetRole:"kasubbag_komdokpim",title:"📋 Jadwal Dikirim Ulang",body:form.namaAcara,url:"/",tag:"resubmit-"+editId});
      } else {
        showT("Jadwal diperbarui");
      }
      // Kembali ke daftar: form yang tetap terisi mudah tersimpan dua kali.
      hapusDraf(kunciDrafForm);setForm(emptyForm);setEditId(null);setTab("pantau");
      if(evSebelum?.alur==="disetujui"){
        const _baru={...evSebelum,...formDataToSave};
        kabarLapangan(_baru,"diubah",{lama:evSebelum,material:perubahanMaterial(evSebelum,formDataToSave),
          ringkasEdit:hitungDiffUsulan(evSebelum,formDataToSave).map(d=>d.label).join(", ")});
      }
    }
    else{
      const _createTL=[{at:new Date().toISOString(),action:"create",actor:user?.username,actor_role:user?.role}];
      const n={...formDataToSave,id:evId,alur:"draft",submittedBy:user?.username,catatanTolak:"",statusWK:null,statusWWK:null,perwakilanWK:"",perwakilanWWK:"",delegasiKeWWK:false,besertaIstriWK:!!form.besertaIstriWK,besertaIstriWWK:!!form.besertaIstriWWK,sambutanFile:null,sambutanNama:"",catatanPimpinan:"",tersembunyi:false,alurHapus:null,alurEdit:null,usulanEdit:null,timeline:[..._createTL,...catatanAkses({},formDataToSave,_createTL[0]&&{at:_createTL[0].at,actor:user?.username,actor_role:user?.role},namaAkun)]};
      setEvents(p=>[...p,n]);
      let tersimpan=true;
      await dbUpsert(n).catch(e=>{console.error(e);tersimpan=false;});
      if(!tersimpan)showT("⚠ Draft gagal disimpan ke server. Periksa koneksi, lalu simpan lagi.","error");
      else if(conflict)showT("Potensi tabrakan jadwal!","warn");else showT("Draft disimpan. Kirim ke Kasubbag.");
      if(tersimpan){hapusDraf(kunciDrafForm);setForm(emptyForm);setTab("pantau");}
    }

    setGlobalLoading(false);
  };

  // Palet konsisten: semua pakai navy, hanya aksen yang berbeda per peran
const TH={
  walikota:        {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:GOLD},
  wakilwalikota:   {g:"linear-gradient(160deg,#0A1628 0%,#0D2B1E 100%)",a:"#6EE7B7"},
  ajudan_walikota: {g:"linear-gradient(160deg,#0A1628 0%,#1E293B 100%)",a:"#93C5FD"},
  ajudan_wakilwalikota:{g:"linear-gradient(160deg,#0A1628 0%,#1E293B 100%)",a:"#86EFAC"},
  timkom:          {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:"#A5B4FC"},
  staf:            {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:GOLD},
  admin_rk:        {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:"#FCD34D"},
  admin_undangan:  {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:"#86EFAC"},
  kasubbag_protokol:   {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:"#FDE68A"},
  kasubbag_komdokpim:  {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:"#7DD3FC"},
  kabag:           {g:"linear-gradient(160deg,#0A1628 0%,#1A2F50 100%)",a:"#6EE7B7"},
};
  const th=TH[role]||TH.staf;
  const roleInfo=ALL_ROLE_DEFS.find(r=>r.key===role)||{icon:"circle",label:"",key:""};
  const kabagNama=loadUsers().find(u=>u.role==="kabag")?.nama||jabatanKabag();
  const canReport=ROLES_WITH_REPORT.includes(role);
  const isStafAny=STAF_ROLES.includes(role);
  const isKasubbagAny=KASUBBAG_ROLES.includes(role);
  const listEvents=(()=>{
    const mencari=!!cariTunda.trim();
    // Samaran agenda terbatas ikut di daftar Agenda (bukan layar pimpinan), supaya waktunya diketahui.
    const samaran=tab==="tayang"&&!layarPimpinan&&!mencari&&agendaFilter==="semua"?agendaTertutup.filter(e=>!PERAN_SESPRI.includes(role)||agendaSespri(e,role)):[];
    const lihat=samaran.length?[...getVisible(),...samaran].sort((a,b)=>urutAcara(a,b)):getVisible();
    const base=tab==="tayang"?saringRentang(lihat,{...saringStaf,mencari}):lihat;
    if(!mencari)return base;
    const q=cariTunda.trim().toLowerCase();
    // Isian lama tidak selalu teks: ada nomor surat tersimpan sebagai angka
    // (dan isian lain bisa berupa daftar). Dulu .toLowerCase() pada angka
    // menggagalkan seluruh tampilan sehingga layar putih saat mencari.
    const teks=v=>v==null?"":(Array.isArray(v)?v.join(" "):typeof v==="object"?"":String(v)).toLowerCase();
    return base.filter(e=>
      ["namaAcara","penyelenggara","lokasi","catatan","pakaian","buktiUndangan","jenisKegiatan","tanggal"]
        .some(k=>teks(e[k]).includes(q))
    );
  })();
  // Memakai peran ASLI juga, bukan hanya peran efektif: Admin RK yang sedang
  // mengampu Kasubbag tetap harus dapat memasukkan jadwal, sebab kalau tidak,
  // menunjuknya sebagai PLH justru menghentikan pemasukan jadwal.
  const bolehInputJadwal=punyaPeran(user,"admin_rk");
  const showForm=tab==="form"&&bolehInputJadwal;
  // Isian agenda terbatas yang belum disimpan dipisahkan dari isian agenda biasa.
  const kunciDrafForm=user?kunciDrafJadwal(user.username+(editId===null&&form.terbatas?":terbatas":""),editId,usulanMode):null;
  const drafJadwal=useDrafJadwal({aktif:showForm,kunci:kunciDrafForm,putaran:putaranForm,form,setForm});
  // Satu pintu untuk membuka input jadwal baru; isian yang belum disimpan dipulihkan di sana.
  const bukaInputBaru=()=>{setForm(emptyForm);setEditId(null);setUsulanMode(false);setPutaranForm(n=>n+1);setTab("form");};
  const bukaInputTerbatas=()=>{bukaInputBaru();setForm({...emptyForm,terbatas:true});};
  const bolehMenuTerbatas=["kabag","kasubbag_protokol","admin_rk"].some(r=>punyaPeran(user,r));
  const isPantau=tab==="pantau"&&bolehInputJadwal;
  const showPenugasan=tab==="penugasan";

  const CSS=`
    html,body{margin:0;padding:0;width:100%;overflow-x:hidden;-webkit-text-size-adjust:100%;background:#0A1628;scroll-behavior:smooth;}
    *{box-sizing:border-box;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;font-family:var(--font-sans);}
    input,select,textarea,button{font-family:inherit;}
    input[type=text],input[type=password],input[type=date],input[type=time],input[type=email],select,textarea{font-size:16px!important;-webkit-appearance:none;appearance:none;}
    a{-webkit-tap-highlight-color:transparent;color:inherit;}
    button{-webkit-tap-highlight-color:transparent;touch-action:manipulation;}
    ::-webkit-scrollbar{width:4px;height:4px;}
    ::-webkit-scrollbar-track{background:transparent;}
    ::-webkit-scrollbar-thumb{background:rgba(0,0,0,0.15);border-radius:4px;}

    /* ── Reduced Motion ── */
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0.01ms!important;animation-iteration-count:1!important;transition-duration:0.01ms!important;}}

    /* ── Keyframes ── */
    @keyframes up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
    @keyframes upSpring{0%{opacity:0;transform:translateY(20px) scale(0.97)}60%{transform:translateY(-3px) scale(1.005)}100%{opacity:1;transform:translateY(0) scale(1)}}
    @keyframes slideIn{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:translateX(0)}}
    @keyframes slideDown{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
    @keyframes sheetUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}
    @keyframes tapIn{0%{transform:scale(1)}50%{transform:scale(0.95)}100%{transform:scale(1)}}
    @keyframes gentleShake{0%,100%{transform:translateX(0)}15%,45%,75%{transform:translateX(-4px)}30%,60%,90%{transform:translateX(4px)}}
    @keyframes toastIn{0%{opacity:0;transform:translateY(-20px) translateX(-50%) scale(0.92)}60%{transform:translateY(4px) translateX(-50%) scale(1.02)}100%{opacity:1;transform:translateY(0) translateX(-50%) scale(1)}}
    @keyframes toastProgress{0%{width:100%}100%{width:0%}}
    @keyframes pullSpin{to{transform:rotate(360deg)}}

    /* ── Nav ── */
    .nav-btn{transition:all 0.18s cubic-bezier(0.34,1.56,0.64,1);border-radius:10px!important;}
    .nav-btn:hover{background:rgba(255,255,255,0.13)!important;opacity:1!important;transform:translateX(3px);}
    .nav-btn:active{transform:scale(0.97)!important;}
    .sidebar-link{transition:all 0.18s ease;}
    .sidebar-link:hover{background:rgba(255,255,255,0.11)!important;}

    /* ── Cards ── */
    [id^="ev-"]{scroll-margin-top:calc(env(safe-area-inset-top,0px) + 150px);}
    .ev-card{transition:transform 0.18s cubic-bezier(0.34,1.56,0.64,1),box-shadow 0.18s ease;animation:upSpring 0.35s ease both;}
    .ev-card:active{transform:scale(0.985)!important;}
    .card-row{transition:background 0.12s;}
    .card-row:hover{background:#F5F8FF!important;}

    /* ── Buttons ── */
    .btn-ios{transition:all 0.15s cubic-bezier(0.34,1.56,0.64,1);}
    .btn-ios:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(10,22,40,0.22);}
    .btn-ios:active{transform:scale(0.96)!important;}
    .btn-primary{transition:all 0.15s ease;}
    .btn-primary:hover{opacity:0.88;transform:translateY(-1px);}
    .btn-primary:active{transform:scale(0.97);}
    button:disabled{opacity:0.5;cursor:not-allowed!important;transform:none!important;}

    /* ── Table ── */
    table.ev-table{width:100%;border-collapse:collapse;font-size:13px;}
    table.ev-table thead th{background:#F6F9FE;color:#64748B;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.7px;padding:11px 14px;text-align:left;border-bottom:1.5px solid #E4EAF2;white-space:nowrap;}
    table.ev-table tbody td{padding:12px 14px;border-bottom:1px solid #F0F4FA;vertical-align:middle;}
    table.ev-table tbody tr{transition:background 0.15s ease;}
    table.ev-table tbody tr:hover td{background:#F5F8FF;}
    table.ev-table tbody tr:last-child td{border-bottom:none;}

    /* ── Chips & Badges ── */
    .chip{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700;letter-spacing:0.3px;white-space:nowrap;}
    .chip-wk{background:rgba(10,22,40,0.08);color:#0A1628;}
    .chip-wwk{background:#ECFDF5;color:#0D6B4F;}
    .badge-pill{display:inline-block;padding:3px 10px;border-radius:20px;font-size:10.5px;font-weight:700;white-space:nowrap;}

    /* ── Modals ── */
    .modal-overlay{position:fixed;inset:0;z-index:8100;background:rgba(5,12,25,0.65);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center;animation:fadeIn 0.2s ease;}
    @media(min-width:768px){.modal-overlay{align-items:center;padding:24px;}}
    .modal-box{background:white;border-radius:24px 24px 0 0;width:100%;max-width:600px;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 -8px 40px rgba(0,0,0,0.2);animation:sheetUp 0.32s cubic-bezier(0.34,1.3,0.64,1);}
    @media(min-width:768px){.modal-box{border-radius:20px;animation:up 0.25s cubic-bezier(0.34,1.3,0.64,1);box-shadow:0 24px 60px rgba(0,0,0,0.25);}}
    .modal-handle{width:36px;height:4px;background:#E2E8F0;border-radius:4px;margin:10px auto 0;flex-shrink:0;}

    /* ── Forms ── */
    .form-section{background:white;border-radius:16px;padding:20px;box-shadow:0 2px 16px rgba(0,0,0,0.06);border:1px solid #E8EDF4;margin-bottom:14px;}
    .form-section h3{margin:0 0 14px;font-size:14px;font-weight:800;color:#0A1628;letter-spacing:-0.2px;}
    input:focus,select:focus,textarea:focus{outline:none;border-color:#0A1628!important;box-shadow:0 0 0 3px rgba(10,22,40,0.07)!important;transition:border-color 0.2s,box-shadow 0.2s;}
    button:focus-visible{outline:2px solid ${GOLD};outline-offset:2px;}
    input,select,textarea{transition:border-color 0.2s ease,box-shadow 0.2s ease;}

    /* ── iOS Tab Bar ── */
    .ios-tab-bar{position:fixed;bottom:0;left:0;right:0;z-index:300;background:rgba(248,250,255,0.88);backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%);border-top:0.5px solid rgba(0,0,0,0.1);padding-bottom:env(safe-area-inset-bottom,0px);display:flex;}
    .ios-tab-btn{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 4px 6px;border:none;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent;gap:3px;transition:transform 0.15s cubic-bezier(0.34,1.56,0.64,1);}
    .ios-tab-btn:active{transform:scale(0.88);}
    .ios-tab-icon{font-size:22px;line-height:1;transition:transform 0.2s cubic-bezier(0.34,1.56,0.64,1);}
    .ios-tab-btn.active .ios-tab-icon{transform:scale(1.1);}
    .ios-tab-label{font-size:10px;font-weight:600;letter-spacing:0.1px;}
    /* Ukuran baca untuk layar petugas (.layar-kerja): teks kartu agenda paling kecil
       13px, keterangan kecil 11-12px, tombol 40px. Layar pimpinan tidak memakai kelas
       ini; ukurannya ada di components/LayarPimpinan.jsx. Gaya kartu ditulis langsung di elemennya, karena itu
       dipilih lewat atribut style. */
    .rincian-pimpinan :is([style*="font-size: 11px"],[style*="font-size: 12px"],[style*="font-size: 13px"]){font-size:14px!important;}
    .rincian-pimpinan :is(button,a)[style*="border-radius"]{min-height:44px;box-sizing:border-box;}
    .rincian-pimpinan a[style*="border-radius"]{display:inline-flex!important;align-items:center;}
    .ios-tab-bar.besar .ios-tab-label{font-size:13px;letter-spacing:0;}
    .ios-tab-bar.besar .ios-tab-btn{padding:5px 4px 4px;gap:2px;}
    .layar-kerja .ios-tab-label{font-size:11.5px;letter-spacing:0;white-space:nowrap;}
    .layar-kerja .ios-tab-bar.padat .ios-tab-label{font-size:11px;letter-spacing:-0.2px;}
    .layar-kerja .ios-tab-btn{padding-left:2px;padding-right:2px;}
    .layar-kerja .ev-card :is([style*="font-size: 12px"],[style*="font-size: 12.5px"]){font-size:13px!important;}
    .layar-kerja .ev-card :is([style*="font-size: 10px"],[style*="font-size: 11px"]){font-size:12px!important;}
    .layar-kerja .ev-card [style*="font-size: 8px"]{font-size:11px!important;letter-spacing:0.5px!important;}
    .layar-kerja .ev-card button:not([style*="border-radius: 50%"]){min-height:40px!important;}
    .layar-kerja .ev-card a[style*="border-radius"]{display:inline-flex!important;align-items:center;min-height:36px;box-sizing:border-box;}

    /* ── Session Timeout Warning ── */
    .session-warn{position:fixed;top:0;left:0;right:0;z-index:10000;background:linear-gradient(135deg,#D97706,#B45309);color:white;padding:12px 20px;text-align:center;font-size:13px;font-weight:700;animation:slideDown 0.3s ease;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;}
    .session-warn button{background:white;color:#92400E;border:none;border-radius:8px;padding:6px 16px;font-weight:700;font-size:12px;cursor:pointer;transition:transform 0.1s;}
    .session-warn button:active{transform:scale(0.95);}

    /* ── Scroll-to-top ── */
    .scroll-top-btn{position:fixed;bottom:76px;right:14px;z-index:250;width:38px;height:38px;border-radius:50%;border:none;background:rgba(10,22,40,0.8);color:white;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 12px rgba(0,0,0,0.25);transition:all 0.2s ease;backdrop-filter:blur(10px);}
    .scroll-top-btn:active{transform:scale(0.88);}

    /* ── Pull-to-refresh ── */
    .pull-refresh-bar{position:fixed;top:0;left:0;right:0;z-index:9998;display:flex;align-items:center;justify-content:center;padding:10px;background:linear-gradient(135deg,#0A1628,#1B4080);animation:slideDown 0.25s ease;}
    .pull-refresh-spinner{width:20px;height:20px;border:2.5px solid rgba(255,255,255,0.25);border-top-color:#C9A84C;border-radius:50%;animation:pullSpin 0.7s linear infinite;}
  `;

  // ── LOGIN LOADING SCREEN (harus SEBELUM if(!user) agar tidak ter-override) ──
  if(loginLoading)return(
    <div style={{position:"fixed",inset:0,zIndex:9999,background:"linear-gradient(160deg,"+NAVY+" 0%,#142238 60%,#0D1F35 100%)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:0,overflow:"hidden"}}>
      <style>{CSS}</style>
      {/* Lingkaran dekoratif latar */}
      <div style={{position:"absolute",width:400,height:400,borderRadius:"50%",border:"1px solid rgba(201,168,76,0.08)",top:"50%",left:"50%",transform:"translate(-50%,-50%)"}}/>
      <div style={{position:"absolute",width:260,height:260,borderRadius:"50%",border:"1px solid rgba(201,168,76,0.12)",top:"50%",left:"50%",transform:"translate(-50%,-50%)"}}/>
      {/* Logo */}
      <div style={{display:"flex",alignItems:"center",gap:18,marginBottom:20}}>
        <img src="/logo-kecil.webp" alt="" style={{height:80,width:"auto",objectFit:"contain",filter:"drop-shadow(0 4px 24px rgba(201,168,76,0.35))",animation:"pulse 2s ease infinite"}} onError={e=>e.target.style.display="none"}/>
        {/* Logo HUT Kota Tarakan, selama periode HUT saja (lib/hut.js) */}
        <LogoHUT tinggi={88}/>
      </div>
      {/* Nama sistem */}
      <div style={{color:"white",fontSize:20,fontWeight:800,letterSpacing:"1px",marginBottom:4}}>Prokopim Tarakan</div>
      <div style={{color:"rgba(201,168,76,0.7)",fontSize:13,fontWeight:500,letterSpacing:"2px",textTransform:"uppercase",marginBottom:32}}>Sistem Informasi Jadwal Pimpinan</div>
      {/* Spinner emas */}
      <div style={{width:44,height:44,position:"relative",marginBottom:20}}>
        <div style={{position:"absolute",inset:0,border:"3px solid rgba(201,168,76,0.15)",borderTopColor:"#C9A84C",borderRadius:"50%",animation:"spin 0.9s linear infinite"}}/>
      </div>
      {/* Fase loading */}
      <div style={{color:"#C9A84C",fontSize:13,fontWeight:600,letterSpacing:"0.5px",marginBottom:40,minHeight:20,animation:"pulse 1.2s ease infinite"}}>{loginPhase}</div>
      {/* Tagline di bawah */}
      <div style={{position:"absolute",bottom:0,left:0,right:0,padding:"28px 20px 32px",textAlign:"center",background:"linear-gradient(to top,rgba(0,0,0,0.5),transparent)"}}>
        <div style={{color:"rgba(255,255,255,0.45)",fontSize:12,fontWeight:500,letterSpacing:"1.5px",textTransform:"uppercase",marginBottom:8}}>Motto Pelayanan</div>
        <div style={{color:"rgba(255,255,255,0.75)",fontSize:13,fontWeight:600,fontStyle:"italic",lineHeight:1.6}}>
          "Berikan yang terbaik, untuk kota kita"
        </div>
        <div style={{color:"#C9A84C",fontSize:12,fontWeight:800,letterSpacing:"2px",marginTop:6}}>#TARAKANHIBOT</div>
      </div>
    </div>
  );

  // ==================== LOGIN ====================
  const layarMemuat=(
    <div style={{minHeight:"100vh",background:"linear-gradient(160deg,"+NAVY+" 0%,#142238 60%,#0D1F35 100%)",display:"flex",alignItems:"center",justifyContent:"center",gap:16,flexDirection:"column"}}><style>{CSS}</style>
      <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:8}}>
        <img src="/logo-kecil.webp" alt="" style={{height:56,width:"auto",objectFit:"contain",filter:"drop-shadow(0 4px 16px rgba(0,0,0,0.4))",animation:"pulse 2s ease infinite"}} onError={e=>e.target.style.display="none"}/>
        <LogoHUT tinggi={62}/>
      </div>
      <div style={{width:40,height:40,border:"3px solid rgba(212,175,90,0.2)",borderTopColor:GOLD,borderRadius:"50%",animation:"spin 0.8s linear infinite"}}/>
      <div style={{color:"white",fontSize:14,fontWeight:600,letterSpacing:"0.3px",opacity:0.85}}>{TEKS_MEMUAT[_memuatKe]}</div>
    </div>
  );
  if(!user&&memulihkan)return layarMemuat;
  if(!user){
    // Ikon garis, bukan emoji. Emoji tampil berbeda-beda di tiap perangkat dan
    // membuat panel ini terasa seadanya; SVG tampil sama persis di mana pun.
    const Glif=({d,size=16})=>(
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        style={{display:"block",flexShrink:0}}>
        <path d={d}/>
      </svg>
    );
    const ICON={
      approval:"M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
      ai:"M12 3v3M12 18v3M3 12h3M18 12h3M7.8 7.8 5.6 5.6M18.4 18.4l-2.2-2.2M16.2 7.8l2.2-2.2M5.6 18.4l2.2-2.2M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 1 0 12 8.5",
      chart:"M4 20V10M10 20V4M16 20v-7M22 20H2",
      clock:"M12 7v5l3.5 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
      bell:"M18 9a6 6 0 1 0-12 0c0 4-2 5-2 7h16c0-2-2-3-2-7M10.5 20a2 2 0 0 0 3 0",
      shield:"M12 3l7.5 3v5.5c0 4.6-3.1 8.4-7.5 9.5-4.4-1.1-7.5-4.9-7.5-9.5V6L12 3zM9.2 12.2l2 2 3.6-3.6",
    };
    const features=[
      [ICON.approval,"Approval Berjenjang","Admin RK → Kasubbag → Kabag, lengkap dengan jejak audit"],
      [ICON.ai,"AI Auto-Isi","Pindai undangan, formulir terisi sendiri"],
      [ICON.chart,"Briefing & Statistik","Ringkasan pagi dan rekap kinerja tim"],
      [ICON.clock,"Linimasa Langsung","Jadwal visual dengan penanda waktu berjalan"],
      [ICON.bell,"Notifikasi WA & PWA","Kabar sampai ke ponsel seluruh tim"],
      [ICON.shield,"Keamanan Berlapis","Biometrik, sesi otomatis, anti brute-force"],
    ];

    // Tautan layanan publik — tidak perlu akun.
    const layananPublik=[
      {href:"/tamu",label:"Permohonan Audiensi",desc:"Ajukan pertemuan dengan pimpinan",
       d:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6"},
      {href:"/pinjamruangan",label:"Peminjaman Ruangan",desc:"Pesan ruang rapat Pemkot",
       d:"M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 11h.01M15 11h.01"},
    ];

    // Warna tema
    const BG="hsl(215,30%,10%)";
    const CARD="hsl(215,35%,14%)";
    const CARD2="hsl(215,30%,16%)";
    const GOLD2="hsl(42,78%,55%)";
    const GOLD_LIGHT="hsl(42,85%,70%)";
    const SEC="hsl(215,25%,20%)";
    const MUTED="hsl(215,15%,55%)";
    const BORDER="hsl(215,20%,22%)";
    const FG="hsl(210,20%,90%)";
    const inpStyle={
      width:"100%",height:48,padding:"0 14px",borderRadius:10,
      border:"1.5px solid "+BORDER,
      background:"hsla(215,25%,20%,0.5)",
      color:FG,fontSize:14,outline:"none",boxSizing:"border-box",
      fontFamily:"var(--font-sans)",
    };
    return(
    <div style={{minHeight:"100vh",width:"100%",background:BG,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:isMobile?"flex-start":"center",padding:isMobile?"0":"24px",overflowY:"auto",position:"relative",fontFamily:"'Plus Jakarta Sans',sans-serif"}}>
      <style>{CSS+`
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideRight{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:translateX(0)}}
        @keyframes pulseGlow{0%,100%{box-shadow:0 0 40px -10px hsla(42,78%,55%,0.2)}50%{box-shadow:0 0 40px -10px hsla(42,78%,55%,0.45)}}
        @keyframes focusBorder{to{border-color:hsl(42,78%,55%)}}
        .login-inp:focus{border-color:hsl(42,78%,55%)!important;box-shadow:0 0 0 3px hsla(42,78%,55%,0.15)!important;}
        .login-btn-primary{background:hsl(42,78%,55%);color:hsl(215,30%,10%);border:none;font-weight:800;font-family:var(--font-sans);cursor:pointer;transition:all 0.2s;}
        .login-btn-primary:hover{background:hsl(42,85%,70%);box-shadow:0 4px 20px hsla(42,78%,55%,0.4);transform:translateY(-1px);}
        .login-btn-primary:active{transform:scale(0.97);}
        .login-btn-outline{background:transparent;border:1.5px solid hsla(215,20%,60%,0.25);color:${MUTED};font-family:var(--font-sans);cursor:pointer;transition:all 0.2s;}
        .login-btn-outline:hover{border-color:hsla(42,78%,55%,0.4);color:${FG};}
        .feat-item{animation:fadeUp 0.6s ease both;}
        .layanan-link:hover,.layanan-link:focus-visible{background:hsla(42,78%,55%,0.14)!important;border-color:hsla(42,78%,55%,0.45)!important;transform:translateY(-1px);}
        .layanan-link:focus-visible{outline:2px solid hsl(42,78%,55%);outline-offset:2px;}
        @media (prefers-reduced-motion:reduce){.feat-item,.login-card{animation:none!important}.layanan-link:hover{transform:none!important}}
        .login-card{animation:slideRight 0.6s ease both;}
      `}</style>

      {/* Dekorasi latar — lingkaran blur */}
      <div style={{position:"fixed",top:"-10%",right:"-5%",width:400,height:400,borderRadius:"50%",background:"hsla(42,78%,55%,0.03)",filter:"blur(80px)",pointerEvents:"none"}}/>
      <div style={{position:"fixed",bottom:"-15%",left:"-10%",width:500,height:500,borderRadius:"50%",background:"hsla(42,78%,55%,0.02)",filter:"blur(100px)",pointerEvents:"none"}}/>

      {/* ── MOBILE LAYOUT ── */}
      {isMobile&&<>
        {/* Hero strip */}
        <div style={{width:"100%",background:"hsla(215,35%,14%,0.9)",backdropFilter:"blur(20px)",borderBottom:"1px solid "+BORDER,padding:"28px 24px 22px"}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:14}}>
            <img src="/logo-kecil.webp" alt="Logo" style={{height:48,width:"auto",objectFit:"contain",filter:"drop-shadow(0 2px 8px rgba(0,0,0,0.5))",flexShrink:0}} onError={e=>e.target.style.display="none"}/>
            <div>
              <div style={{color:GOLD2,fontSize:12,letterSpacing:2.5,textTransform:"uppercase",fontWeight:700,marginBottom:3}}>Pemerintah Kota Tarakan</div>
              <div style={{color:FG,fontSize:15,fontWeight:800,lineHeight:1.3}}>Protokol &amp; Komunikasi Pimpinan</div>
            </div>
            <LogoHUT tinggi={54} style={{marginLeft:"auto"}}/>
          </div>
          <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
            {features.map(([ic,t])=><span key={t} style={{background:"hsla(42,78%,55%,0.12)",border:"1px solid hsla(42,78%,55%,0.3)",borderRadius:20,padding:"4px 11px",fontSize:12,color:GOLD2,fontWeight:700,display:"inline-flex",alignItems:"center",gap:5}}><Glif d={ic} size={13}/>{t}</span>)}
          </div>
          {/* Layanan publik — tidak perlu akun */}
          <div style={{marginTop:14,display:"flex",flexDirection:"column",gap:7}}>
            {layananPublik.map(l=>(
              <a key={l.href} href={l.href} className="layanan-link"
                style={{display:"flex",alignItems:"center",gap:10,padding:"11px 13px",borderRadius:11,
                  background:"hsla(42,78%,55%,0.06)",border:"1px solid hsla(42,78%,55%,0.22)",
                  textDecoration:"none",transition:"all 0.18s"}}>
                <span style={{color:GOLD2,display:"flex"}}><Glif d={l.d} size={18}/></span>
                <span style={{minWidth:0}}>
                  <span style={{display:"block",color:FG,fontSize:12.5,fontWeight:700,lineHeight:1.25}}>{l.label}</span>
                  <span style={{display:"block",color:MUTED,fontSize:11.5,lineHeight:1.35,marginTop:1}}>{l.desc}</span>
                </span>
                <span style={{marginLeft:"auto",color:GOLD2,fontSize:15,lineHeight:1}}>&rsaquo;</span>
              </a>
            ))}
          </div>
        </div>

        {/* Login card mobile */}
        <div style={{width:"100%",flex:1,padding:"28px 24px 40px",display:"flex",flexDirection:"column",background:BG}}>
          <div style={{marginBottom:24}}>
            <div style={{backgroundImage:"linear-gradient(135deg,"+GOLD2+","+GOLD_LIGHT+")",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",fontSize:22,fontWeight:800,marginBottom:4}}>Masuk ke Sistem</div>
            <div style={{fontSize:13,color:MUTED}}>Masukkan kredensial akun Anda</div>
          </div>

          <div style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:13,color:MUTED,fontWeight:700,marginBottom:6,letterSpacing:1.2,textTransform:"uppercase"}}>Username</label>
            <input className="login-inp" type="text" value={loginForm.username} onChange={e=>setLF(p=>({...p,username:e.target.value}))} onKeyDown={e=>e.key==="Enter"&&doLogin()} placeholder="Masukkan username" autoCapitalize="none" autoCorrect="off" style={inpStyle}/>
          </div>
          <div style={{marginBottom:16}}>
            <label style={{display:"block",fontSize:13,color:MUTED,fontWeight:700,marginBottom:6,letterSpacing:1.2,textTransform:"uppercase"}}>Password</label>
            <div style={{position:"relative"}}>
              <input className="login-inp" type={showPass?"text":"password"} value={loginForm.password} onChange={e=>setLF(p=>({...p,password:e.target.value}))} onKeyDown={e=>e.key==="Enter"&&doLogin()} placeholder="Masukkan password" style={{...inpStyle,paddingRight:44}}/>
              <button onClick={()=>setShowPass(p=>!p)} style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:MUTED,fontSize:18,padding:4}}>{showPass?"👁️":"👁️‍🗨️"}</button>
            </div>
          </div>

          {loginErr&&<div style={{background:"hsla(0,84%,60%,0.15)",borderRadius:9,padding:"10px 13px",marginBottom:12,fontSize:13,color:"hsl(0,84%,75%)",fontWeight:600,border:"1px solid hsla(0,84%,60%,0.3)",animation:"gentleShake 0.4s ease"}}>
            {loginErr}
            {lockSeconds>0&&<div style={{marginTop:6,fontSize:13,opacity:0.8}}>⏳ Coba lagi dalam {Math.floor(lockSeconds/60)}:{String(lockSeconds%60).padStart(2,"0")}</div>}
          </div>}
          {(bioErr||bioLoading)&&<div style={{background:"hsla(210,80%,55%,0.12)",borderRadius:9,padding:"10px 13px",marginBottom:12,fontSize:13,color:"hsl(210,80%,75%)",fontWeight:600,border:"1px solid hsla(210,80%,55%,0.25)"}}>{bioLoading?"Memverifikasi…":bioErr}</div>}

          <button className="login-btn-primary" onClick={doLogin} disabled={lockSeconds>0} style={{width:"100%",height:48,borderRadius:12,fontSize:15,fontWeight:800,marginBottom:10,animation:lockSeconds>0?"none":"pulseGlow 3s ease infinite"}}>{lockSeconds>0?"Dikunci Sementara":"Masuk"}</button>
          <CaraMasukLain native={isNativeApp()} sibuk={bioLoading} onPasskey={doPasskeyLogin} onNative={doBioLogin}
            onGoogle={d=>masukDariPeladen(d,"Memverifikasi akun Google...")} onGalat={e=>setBioErr(e.message)} onProses={setBioLoading}/>
          <button className="login-btn-outline" onClick={()=>setShowForgot(true)} style={{width:"100%",height:44,borderRadius:12,fontSize:13,fontWeight:600,marginBottom:8}}>🔑 Lupa Password?</button>
          <button onClick={()=>setShowRegister(true)} style={{width:"100%",height:42,borderRadius:12,border:"1.5px dashed rgba(201,168,76,0.5)",background:"transparent",color:GOLD2,cursor:"pointer",fontSize:13,fontWeight:600,marginBottom:8,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
              <span>📝</span> Belum punya akun? Daftar di sini
            </button>
          <PasangAplikasi style={{width:"100%",minHeight:44,borderRadius:12,border:"1.5px solid rgba(201,168,76,0.45)",background:"rgba(201,168,76,0.1)",color:GOLD2,cursor:"pointer",fontSize:14,fontWeight:700,marginBottom:8}}/>
          <a href={PANDUAN.aplikasi} target="_blank" rel="noopener noreferrer" style={{display:"block",textAlign:"center",color:GOLD2,fontSize:13,fontWeight:600,textDecoration:"none",padding:"6px 0",marginBottom:4}}>📘 Buku Petunjuk Penggunaan</a>


          <div style={{marginTop:"auto",paddingTop:24,textAlign:"center",color:MUTED,fontSize:12,letterSpacing:1.5,opacity:0.5}}>v{import.meta.env.VITE_APP_VERSION || "1.0.0"} (Build {import.meta.env.VITE_BUILD_TIME}) · Prokopim Tarakan</div>
          <div style={{textAlign:"center",fontSize:12,marginTop:8}}><a href="/privasi" style={{color:MUTED,opacity:.75,textDecoration:"underline"}}>Kebijakan Privasi</a><span style={{color:MUTED,opacity:.5}}> · </span><a href="/ketentuan" style={{color:MUTED,opacity:.75,textDecoration:"underline"}}>Ketentuan Penggunaan</a></div>
        </div>
      </>}

      {/* ── DESKTOP LAYOUT ── */}
      {!isMobile&&<div style={{width:"100%",maxWidth:960,display:"flex",gap:0,borderRadius:20,overflow:"hidden",boxShadow:"0 32px 80px rgba(0,0,0,0.6), 0 0 0 1px "+BORDER,animation:"pulseGlow 3s ease infinite"}}>
        {/* Left panel hero */}
        <div style={{flex:1,background:"linear-gradient(160deg,hsla(215,35%,14%,0.95),hsla(215,30%,11%,0.98))",backdropFilter:"blur(20px)",padding:"48px 44px",display:"flex",flexDirection:"column",justifyContent:"space-between",borderRight:"1px solid "+BORDER}}>
          <div>
            <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:32}}>
              <img src="/logo-kecil.webp" alt="Logo" style={{height:64,width:"auto",objectFit:"contain",filter:"drop-shadow(0 2px 12px rgba(0,0,0,0.5))",flexShrink:0}} onError={e=>e.target.style.display="none"}/>
              <div>
                <div style={{color:GOLD2,fontSize:12,letterSpacing:2.5,textTransform:"uppercase",fontWeight:700,marginBottom:4}}>Pemerintah Kota Tarakan</div>
                {samaPeran("kasubbag_protokol","kasubbag_komdokpim")
                  ?<div style={{color:FG,fontSize:17,fontWeight:800,lineHeight:1.25}}>Bagian Umum</div>
                  :<><div style={{color:FG,fontSize:17,fontWeight:800,lineHeight:1.25}}>Bagian Protokol &amp;</div>
                  <div style={{color:FG,fontSize:17,fontWeight:800}}>Komunikasi Pimpinan</div></>}
              </div>
              <LogoHUT tinggi={76} style={{marginLeft:"auto"}}/>
            </div>
            <div style={{width:40,height:3,background:"linear-gradient(90deg,"+GOLD2+","+GOLD_LIGHT+")",borderRadius:3,marginBottom:18}}/>

            {/* Jam berjalan — penanda paling langsung bahwa sistem ini hidup */}
            <div style={{padding:"12px 16px",borderRadius:12,background:"hsla(215,25%,20%,0.45)",border:"1px solid "+BORDER,marginBottom:20}}>
              <JamWITA color={FG} muted={MUTED}/>
            </div>

            <div style={{color:MUTED,fontSize:12.5,lineHeight:1.8,marginBottom:24}}>
              Sistem informasi jadwal kegiatan pimpinan daerah Kota Tarakan — mengelola agenda, persetujuan berjenjang, dan koordinasi tim Protokol serta Komunikasi Pimpinan dalam satu tempat.
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px 16px"}}>
              {features.map(([ic,t,d],i)=><div key={t} className="feat-item" style={{display:"flex",alignItems:"flex-start",gap:10,animationDelay:(i*0.06)+"s"}}>
                <div style={{width:32,height:32,borderRadius:9,background:"hsla(42,78%,55%,0.1)",border:"1px solid hsla(42,78%,55%,0.2)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}><Glif d={ic} size={16}/></div>
                <div><div style={{color:FG,fontSize:12,fontWeight:700,lineHeight:1.3}}>{t}</div><div style={{color:MUTED,fontSize:12,lineHeight:1.4,marginTop:1}}>{d}</div></div>
              </div>)}
            </div>

            {/* Layanan publik — tidak perlu akun */}
            <div style={{marginTop:26,paddingTop:20,borderTop:"1px solid "+BORDER}}>
              <div style={{color:MUTED,fontSize:11,letterSpacing:1.6,textTransform:"uppercase",fontWeight:700,marginBottom:10}}>
                Layanan Publik &middot; Tanpa Akun
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {layananPublik.map(l=>(
                  <a key={l.href} href={l.href} className="layanan-link"
                    style={{display:"flex",alignItems:"center",gap:10,padding:"11px 13px",borderRadius:11,
                      background:"hsla(42,78%,55%,0.06)",border:"1px solid hsla(42,78%,55%,0.22)",
                      textDecoration:"none",transition:"all 0.18s"}}>
                    <span style={{color:GOLD2,display:"flex"}}><Glif d={l.d} size={18}/></span>
                    <span style={{minWidth:0}}>
                      <span style={{display:"block",color:FG,fontSize:12.5,fontWeight:700,lineHeight:1.25}}>{l.label}</span>
                      <span style={{display:"block",color:MUTED,fontSize:11.5,lineHeight:1.35,marginTop:1}}>{l.desc}</span>
                    </span>
                    <span style={{marginLeft:"auto",color:GOLD2,fontSize:15,lineHeight:1}}>&rsaquo;</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
          <div style={{color:MUTED,fontSize:12,letterSpacing:1.5,opacity:0.5,marginTop:20}}>v{import.meta.env.VITE_APP_VERSION || "1.0.0"} (Build {import.meta.env.VITE_BUILD_TIME}) &middot; Prokopim Tarakan</div>
          <div style={{textAlign:"center",fontSize:12,marginTop:8}}><a href="/privasi" style={{color:MUTED,opacity:.75,textDecoration:"underline"}}>Kebijakan Privasi</a><span style={{color:MUTED,opacity:.5}}> · </span><a href="/ketentuan" style={{color:MUTED,opacity:.75,textDecoration:"underline"}}>Ketentuan Penggunaan</a></div>
        </div>

        {/* Right panel login */}
        <div className="login-card" style={{width:370,background:"linear-gradient(160deg,hsla(215,35%,14%,0.8),hsla(215,30%,16%,0.6))",backdropFilter:"blur(20px)",padding:"44px 38px",display:"flex",flexDirection:"column",justifyContent:"center"}}>
          <div style={{marginBottom:28}}>
            <div style={{backgroundImage:"linear-gradient(135deg,"+GOLD2+","+GOLD_LIGHT+")",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",fontSize:24,fontWeight:800,marginBottom:6}}>Masuk ke Sistem</div>
            <div style={{fontSize:13,color:MUTED}}>Masukkan kredensial akun Anda</div>
          </div>

          <div style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:13,color:MUTED,fontWeight:700,marginBottom:6,letterSpacing:1.2,textTransform:"uppercase"}}>Username</label>
            <input className="login-inp" type="text" value={loginForm.username} onChange={e=>setLF(p=>({...p,username:e.target.value}))} onKeyDown={e=>e.key==="Enter"&&doLogin()} placeholder="Masukkan username" autoCapitalize="none" autoCorrect="off" style={inpStyle}/>
          </div>
          <div style={{marginBottom:18}}>
            <label style={{display:"block",fontSize:13,color:MUTED,fontWeight:700,marginBottom:6,letterSpacing:1.2,textTransform:"uppercase"}}>Password</label>
            <div style={{position:"relative"}}>
              <input className="login-inp" type={showPass?"text":"password"} value={loginForm.password} onChange={e=>setLF(p=>({...p,password:e.target.value}))} onKeyDown={e=>e.key==="Enter"&&doLogin()} placeholder="Masukkan password" style={{...inpStyle,paddingRight:44}}/>
              <button onClick={()=>setShowPass(p=>!p)} style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:MUTED,fontSize:16,padding:4}}>{showPass?"👁️":"👁️‍🗨️"}</button>
            </div>
          </div>

          {loginErr&&<div style={{background:"hsla(0,84%,60%,0.15)",borderRadius:9,padding:"9px 13px",marginBottom:12,fontSize:13,color:"hsl(0,84%,75%)",fontWeight:600,border:"1px solid hsla(0,84%,60%,0.3)",animation:"gentleShake 0.4s ease"}}>
            {loginErr}
            {lockSeconds>0&&<div style={{marginTop:6,fontSize:13,opacity:0.8}}>⏳ Coba lagi dalam {Math.floor(lockSeconds/60)}:{String(lockSeconds%60).padStart(2,"0")}</div>}
          </div>}
          {(bioErr||bioLoading)&&<div style={{background:"hsla(210,80%,55%,0.12)",borderRadius:9,padding:"9px 13px",marginBottom:12,fontSize:13,color:"hsl(210,80%,75%)",fontWeight:600,border:"1px solid hsla(210,80%,55%,0.25)"}}>{bioLoading?"Memverifikasi…":bioErr}</div>}

          <button className="login-btn-primary" onClick={doLogin} disabled={lockSeconds>0} style={{width:"100%",height:48,borderRadius:12,fontSize:15,fontWeight:800,marginBottom:10}}>{lockSeconds>0?"Dikunci Sementara":"Masuk"}</button>
          <CaraMasukLain native={isNativeApp()} sibuk={bioLoading} onPasskey={doPasskeyLogin} onNative={doBioLogin}
            onGoogle={d=>masukDariPeladen(d,"Memverifikasi akun Google...")} onGalat={e=>setBioErr(e.message)} onProses={setBioLoading}/>
          <button className="login-btn-outline" onClick={()=>setShowForgot(true)} style={{width:"100%",height:42,borderRadius:12,fontSize:13,fontWeight:600,marginBottom:8}}>🔑 Lupa Password?</button>
          <button onClick={()=>setShowRegister(true)} style={{width:"100%",height:42,borderRadius:12,border:"1.5px dashed rgba(201,168,76,0.5)",background:"transparent",color:GOLD2,cursor:"pointer",fontSize:13,fontWeight:600,marginBottom:8,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
              <span>📝</span> Belum punya akun? Daftar di sini
            </button>
          <a href={PANDUAN.aplikasi} target="_blank" rel="noopener noreferrer" style={{display:"block",textAlign:"center",color:GOLD2,fontSize:13,fontWeight:600,textDecoration:"none",padding:"6px 0",marginBottom:4}}>📘 Buku Petunjuk Penggunaan</a>



        </div>
      </div>}

      {/* ForgotPassword harus di sini — sebelum user login */}
      {showForgot&&<ForgotPasswordModal onClose={()=>setShowForgot(false)}/> }
    {showRegister&&<RegisterModal onClose={()=>setShowRegister(false)}/>}
    <PitaStatus melayang/>
    </div>
  );}



  if(!dbReady)return layarMemuat;

  // ==================== SIDEBAR ====================
  // Menu milik SATU peran. Disusun sebagai fungsi karena bagi PLH dipanggil dua
  // kali — sekali untuk jabatan yang diampu, sekali untuk jabatannya sendiri —
  // sesuai sifat kewenangan PLH yang GABUNGAN, bukan penggantian. Tanpa ini
  // Admin RK yang mengampu Kasubbag kehilangan menu Input & Pantau, sehingga
  // menunjuknya sebagai PLH justru mematikan pemasukan jadwal; staf kehilangan
  // menu Penugasan sehingga tidak dapat melihat tugasnya sendiri.
  //
  // Jabatan yang dapat diampu diletakkan lebih dahulu supaya menu tugas PLH
  // muncul di atas. Bagi pengguna tanpa PLH hanya satu cabang yang menyala,
  // jadi urutan berkas ini tidak mengubah tampilan mereka.
  const menuPeran=(r)=>[
    // ── Kabag ──
    ...(r==="kabag"?[
      {key:"dashboard",     icon:"📋", label:"Antrian"},
      {key:"tayang",        icon:"📅", label:"Agenda"},
      {key:"tamu",          icon:"👥", label:"Manajemen Tamu"},
      {key:"newsroom",      icon:"📰", label:"Monitoring Komdok"},
      {key:"ruangan",       icon:"🏛️", label:"Peminjaman Ruangan"},
    ]:[]),
    // ── Kasubbag Protokol ──
    ...(r==="kasubbag_protokol"?[
      {key:"dashboard",icon:"📋", label:"Antrian"},
      {key:"tayang",  icon:"📅", label:"Agenda"},
      {key:"tamu",    icon:"👥", label:"Manajemen Tamu"},
      // Mode Bagian Umum: Kasubbag gabungan juga memegang Newsroom.
      ...(samaPeran(r,"kasubbag_komdokpim")?[{key:"newsroom",icon:"📰",label:"AI Newsroom"}]:[]),
    ]:[]),
    // ── Kasubbag Komdokpim ──
    ...(r==="kasubbag_komdokpim"?[
      {key:"tayang",   icon:"📅", label:"Agenda"},
      {key:"tamu",     icon:"👥", label:"Tamu (Lihat)"},
      {key:"newsroom", icon:"📰", label:"AI Newsroom"},
    ]:[]),
    // ── Staf Protokol ──
    ...(PERAN_PETUGAS.includes(r)?[
      {key:"tayang",   icon:"📅", label:"Agenda"},
      {key:"penugasan",icon:"🎯", label:"Penugasan"},
    ]:[]),
    // ── Admin Rencana Kegiatan ──
    ...(r==="admin_rk"?[
      {key:"pantau",  icon:"✏️", label:"Input & Pantau"},
      {key:"tayang",  icon:"📅", label:"Agenda"},
      {key:"penugasan",icon:"🎯",label:"Penugasan"},
      {key:"tamu",    icon:"👥", label:"Manajemen Tamu"},
      {key:"audit",   icon:"🕓", label:"Riwayat Alur"},
    ]:[]),
    // ── Timkom ──
    ...(r==="timkom"?[
      {key:"tayang",   icon:"📅", label:"Agenda"},
      {key:"tamu",     icon:"👥", label:"Tamu (Lihat)"},
      {key:"penugasan",icon:"🎯", label:"Penugasan"},
      {key:"newsroom", icon:"📰", label:"AI Newsroom"},
    ]:[]),
    // ── Admin Generator Undangan — hanya tampil menu generator ──
    ...(r==="admin_undangan"?[
      {key:"undangan",  icon:"📄", label:"Generator Undangan"},
    ]:[]),
    // ── Ajudan Wali Kota / Wakil Wali Kota ──
    ...((r==="ajudan_walikota"||r==="ajudan_wakilwalikota")?[
      {key:"ajudan",   icon:"✅", label:"Konfirmasi"},
      {key:"tayang",   icon:"📅", label:"Agenda"},
      {key:"tamu",     icon:"👥", label:"Manajemen Tamu"},
      {key:"penugasan",icon:"🎯", label:"Penugasan"},
    ]:[]),
    // ── Mitra Kerja ──
    ...(r==="mitra_kerja"?[
      {key:"mitra",icon:"📅", label:"Agenda"},
    ]:[]),
    // ── Walpri & Sespri (lihat saja) ──
    ...(r==="walpri"||PERAN_SESPRI.includes(r)?[
      {key:"tayang",icon:"📅", label:"Agenda"},
    ]:[]),
    // ── Sekretaris Sekda ──
    ...(r===PERAN_SEKRETARIS_SEKDA?[
      {key:"sekda", icon:"✅", label:"Agenda Sekda"},
      {key:"tayang",icon:"📅", label:"Agenda Pimpinan"},
    ]:[]),
    // ── Wali Kota ──
    ...(r==="walikota"?[
      {key:"beranda",icon:"🏠", label:"Beranda"},
      {key:"tayang", icon:"📅", label:"Agenda Saya"},
      {key:"tamu",   icon:"👥", label:"Manajemen Tamu"},
    ]:[]),
    // ── Wakil Wali Kota ──
    ...(r==="wakilwalikota"?[
      {key:"beranda",icon:"🏠", label:"Beranda"},
      {key:"tayang", icon:"📅", label:"Agenda Saya"},
      {key:"tamu",   icon:"👥", label:"Manajemen Tamu"},
    ]:[]),
  ];

  // Satu kunci dapat muncul dua kali bagi PLH (mis. `tayang` dimiliki staf
  // maupun Kasubbag). Kemunculan pertama yang dipakai.
  const dedupKunci=(a)=>a.filter((x,i)=>a.findIndex(y=>y.key===x.key)===i);
  // `role` adalah peran efektif; `user.role` peran asli. Keduanya sama kecuali
  // yang bersangkutan sedang mengampu.
  const menuGabungan=(bawaan)=>dedupKunci([
    ...menuPeran(role),
    ...(user&&user.role!==role?menuPeran(user.role):[]),
    ...bawaan,
  ]);

  // Tautan formulir audiensi/tamu dan ruangan untuk dibagikan petugas ke tamu (menu Tools).
  const bolehTautan=!["walikota","wakilwalikota","mitra_kerja",PERAN_SEKRETARIS_SEKDA,...PERAN_SESPRI].includes(role);
  // Tab Naskah: Kabag dan Kasubbag Komdokpim (di mode Bagian Umum: Kasubbag gabungan)
  const bolehTabNaskah=punyaTabNaskah(role,user);
  // E-Kinerja: semua pegawai yang pekerjaannya tercatat di aplikasi, termasuk ajudan.
  const bolehEKinerja=!["walikota","wakilwalikota","admin_undangan","mitra_kerja",PERAN_SEKRETARIS_SEKDA,...PERAN_SESPRI].includes(role);
  const navGroups=[
  {label:"MENU UTAMA",items:menuGabungan([
    ...(bolehTabNaskah?[{key:"naskah",icon:"🎤",label:"Naskah Sambutan"}]:[]),
    // ── Staf/Kasubbag dengan akses kelola ruangan ──
    ...((user?.can_manage_rooms&&role!=="kabag")?[
      {key:"ruangan",icon:"🏛️",label:"Peminjaman Ruangan"},
    ]:[]),
  ])},
  {label:"LAPORAN & TOOLS",items:[
    ...(!layarSekda?[{key:"action:summary",icon:"💬",label:"Rekap WA Hari Ini"},
    {key:"action:report", icon:"📄",label:"Cetak Rekap PDF"}]:[]),
    ...(role!=="mitra_kerja"&&!layarSekda?[{key:"action:report_tamu", icon:"📇",label:"Cetak Rekap Tamu"}]:[]),
    ...(canReport?[{key:"action:laporan",icon:"📊",label:"Laporan Mingguan/Bulanan"}]:[]),
    ...(bolehRekapTim?[{key:"indikator_kinerja",icon:"🎯",label:"Indikator Kinerja"}]:[]),
    ...(bolehRekapTim?[{key:"jam_kerja",icon:"⏱️",label:"Jam Kerja Tim"}]:[]),
    ...(bolehSurveiRuangan?[{key:"survei_ruangan",icon:"⭐",label:"Survei Kepuasan Ruangan"}]:[]),
    ...(role==="walikota"||role==="wakilwalikota"?[{key:"survei_pimpinan",icon:"📝",label:"Survei Layanan"}]:[]),
    ...(bolehRekapTim?[{key:"penugasan",icon:"📈",label:"Rekap Evaluasi Kinerja"}]:[]),
    ...(bolehRekapTim?[{key:"rekap_penugasan",icon:"🏆",label:"Rekap Penugasan Bulanan"}]:[]),
    ...(REKAP_SAYA_ROLES.includes(role)?[{key:"rekap_saya",icon:"🏅",label:"Rekap Kinerja Saya"}]:[]),
    // punyaPeran, bukan role: pengarsipan berkas adalah pekerjaan Admin RK
    // sendiri, jadi tidak boleh hilang ketika ia sedang mengampu Kasubbag.
    ...(bolehInputJadwal||role==="kabag"?[{key:"action:arsip",icon:"🏛️",label:BAITUL_ARSIP.judul}]:[]),
    ...(bolehEKinerja?[{key:"ekinerja",icon:"📊",label:"E-Kinerja"}]:[]),
    ...(["kabag","kasubbag_protokol",...PERAN_PETUGAS,"admin_rk"].includes(role)?[{key:"action:undangan",icon:"📋",label:"Generator Undangan"}]:[]),
    ...(bolehTautan?[{key:"action:tautan",icon:"🔗",label:"Tautan Audiensi & Ruangan"}]:[]),
    {key:"action:panduan",icon:"📘",label:"Buku Petunjuk"},
    ...(bolehKalenderRuangan?[{key:"kalender_ruangan",icon:"🏛️",label:"Kalender Ruangan"}]:[]),
    ...(DAFTAR_HADIR_ROLES.includes(role)?[{key:"daftar_hadir",icon:"✍️",label:"Daftar Hadir Digital"}]:[]),
    ...(bolehMonitorWA?[{key:"monitor_wa",icon:"📊",label:"Monitor WA"}]:[]),
    ...(bolehMenuTerbatas?[{key:"agenda_terbatas",icon:"🔒",label:"Agenda Terbatas"}]:[]),
    ...(bolehAturKalender?[{key:"kalender_bersama",icon:"📆",label:"Tampilan Kalender Bersama"}]:[]),
    ...(role==="kabag"?[{key:"plh",icon:"🛡️",label:"Pelaksana Harian"}]:[]),
  ]},
  {label:"AKUN",items:[
    {key:"action:profile",   icon:"👤", label:"Pengaturan Akun"},
    ...(role==="kabag"?[{key:"action:admin",     icon:"⚙️", label:"Kelola Pengguna"}]:[]),
    ...(role==="kabag"?[{key:"action:pengesah",  icon:"✍️", label:"Pengesah Naskah"}]:[]),
    ...(role==="kabag"?[{key:"action:broadcast", icon:"📢", label:"Kirim Pengumuman"}]:[]),
  ]},
];

  menuRef.current=navGroups.flatMap(k=>k.items.map(x=>x.key)).filter(k=>!k.startsWith("action:"));

  const handleNavClick=key=>{
    if(key==="action:tautan"){setShowTautan(true);return;}
    if(key==="action:panduan"){bukaPanduan("aplikasi");return;}
    if(key==="action:summary"){setShowSummary(true);return;}if(key==="action:report"){setShowReport(true);return;}if(key==="action:report_tamu"){setShowReportTamu(true);return;}if(key==="action:laporan"){setShowLaporan(true);return;}if(key==="action:admin"){setShowAdmin(true);return;}if(key==="action:pengesah"){setShowAdmin("naskah");return;}if(key==="action:broadcast"){setShowBroadcast(true);return;}if(key==="action:profile"){setShowProfile(true);return;}if(key==="action:arsip"){setShowArsip(true);return;}if(key==="action:undangan"){setShowUndanganTool(true);return;}
    if(key==="form"){bukaInputBaru();return;}setTab(key);
  };

  const sidebarJSX=(<aside style={{width:260,minHeight:"100vh",background:th.g,display:"flex",flexDirection:"column",flexShrink:0,position:"sticky",top:0,height:"100vh",overflowY:"auto",boxShadow:"4px 0 20px rgba(0,0,0,0.18)"}}>
    <div style={{padding:"20px 16px 14px",borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
        <img src="/logo-kecil.webp" alt="Logo" onClick={ketukLogo} style={{height:36,width:"auto",objectFit:"contain",filter:"drop-shadow(0 1px 4px rgba(0,0,0,0.3))",flexShrink:0}} onError={e=>e.target.style.display="none"}/>
        <div><div style={{color:th.a,fontSize:8,letterSpacing:1.5,textTransform:"uppercase",fontWeight:700}}>Pemkot Tarakan</div><div style={{color:"white",fontSize:13,fontWeight:700,lineHeight:1.3}}>Protokol &amp; Komunikasi</div></div>
      </div>
      <button onClick={()=>setShowProfile(true)} style={{width:"100%",background:"rgba(255,255,255,0.09)",borderRadius:11,padding:"10px 12px",display:"flex",alignItems:"center",gap:10,border:"1px solid rgba(255,255,255,0.12)",cursor:"pointer",textAlign:"left",transition:"all 0.15s"}} onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,0.16)"} onMouseOut={e=>e.currentTarget.style.background="rgba(255,255,255,0.09)"}>
        <div style={{width:34,height:34,borderRadius:9,background:"rgba(255,255,255,0.12)",border:"1.5px solid "+th.a,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0,color:"white",fontWeight:700}}>{user?.nama?.slice(0,1)}</div>
        <div style={{flex:1,minWidth:0}}><div style={{color:"white",fontSize:12,fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user?.nama}</div><div style={{color:"rgba(255,255,255,0.5)",fontSize:12,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{roleInfo.label}</div></div>
        {!SUPA_OK&&<div title="Mode Lokal" style={{width:7,height:7,borderRadius:"50%",background:"#f87171",flexShrink:0}}/>}
      </button>
    </div>
    <nav style={{flex:1,padding:"10px 10px",overflowY:"auto"}}>
      {navGroups.map(group=><div key={group.label} style={{marginBottom:8}}>
        <div style={{color:"rgba(255,255,255,0.3)",fontSize:12,fontWeight:800,letterSpacing:1.5,padding:"6px 10px 4px",textTransform:"uppercase"}}>{group.label}</div>
        {group.items.map(item=>{const isActive=tab===item.key&&!item.key.startsWith("action:");return(
          <button key={item.key+item.label} className="nav-btn sidebar-link" onClick={()=>handleNavClick(item.key)} style={{width:"100%",padding:"9px 14px",borderRadius:9,border:"none",background:isActive?"rgba(255,255,255,0.18)":"transparent",color:"white",cursor:"pointer",fontSize:12.5,fontWeight:isActive?700:400,textAlign:"left",display:"flex",alignItems:"center",gap:10,marginBottom:2,borderLeft:isActive?"3px solid "+th.a:"3px solid transparent",opacity:isActive?1:0.72}}>
            <span style={{fontSize:15,minWidth:22,textAlign:"center"}}>{item.icon}</span>{item.label}
          </button>);})}
      </div>)}
    </nav>
    <div style={{padding:"10px",borderTop:"1px solid rgba(255,255,255,0.08)"}}>
      {pendingList.length>0&&["kasubbag_protokol","kasubbag_komdokpim","kabag","admin_rk"].includes(role)&&<button onClick={goToPending} style={{width:"100%",padding:"10px 14px",borderRadius:10,border:"none",background:"linear-gradient(135deg,#ef4444,#dc2626)",color:"white",cursor:"pointer",fontSize:12,fontWeight:700,textAlign:"left",display:"flex",alignItems:"center",gap:10,marginBottom:8,boxShadow:"0 4px 12px rgba(239,68,68,0.3)"}}>
        <span style={{background:"rgba(255,255,255,0.2)",color:"white",borderRadius:"50%",width:18,height:18,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:900,flexShrink:0}}>{pendingList.length}</span>
        {role==="kasubbag_komdokpim"?"Caption Menunggu Review":"Pending Approval"}
      </button>}
      <button onClick={doLogout} style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid rgba(255,255,255,0.18)",background:"transparent",color:"rgba(255,255,255,0.65)",cursor:"pointer",fontSize:12,fontWeight:600,textAlign:"left"}}>Keluar</button>
    </div>
  </aside>);

  // ==================== MOBILE HEADER + iOS BOTTOM TAB BAR ====================
  // Tab milik SATU peran — sepadan dengan menuPeran() pada sidebar, dipanggil
  // dua kali bagi PLH sehingga tab jabatannya sendiri tidak hilang.
  const mobTabPeran=(r)=>[
  // ── Kabag ──
  ...(r==="kabag"?[
    {key:"dashboard",    label:"Antrian", icon:"📋"},
    {key:"tayang",       label:"Agenda",  icon:"📅"},
    {key:"tamu",         label:"Tamu",    icon:"👥"},
    // Komdok dan Ruangan ada di menu Lainnya (kelompok Pekerjaan), supaya bilah cukup lima tombol.
  ]:[]),
  // ── Kasubbag Protokol ──
  ...(r==="kasubbag_protokol"?[
    {key:"dashboard",label:"Antrian", icon:"📋"},
    {key:"tayang", label:"Agenda",  icon:"📅"},
    {key:"tamu",   label:"Tamu",    icon:"👥"},
    ...(samaPeran(r,"kasubbag_komdokpim")?[{key:"newsroom",label:"Newsroom",icon:"📰"}]:[]),
  ]:[]),
  // ── Kasubbag Komdokpim ──
  ...(r==="kasubbag_komdokpim"?[
    {key:"tayang",   label:"Agenda",    icon:"📅"},
    {key:"tamu",     label:"Tamu 👁",   icon:"👥"},
    {key:"newsroom", label:"Newsroom",  icon:"📰"},
  ]:[]),
  // ── Staf ──
  ...(PERAN_PETUGAS.includes(r)?[
    {key:"tayang",   label:"Agenda",   icon:"📅"},
    {key:"penugasan",label:"Penugasan",icon:"🎯"},
  ]:[]),
  // ── Admin RK ──
  ...(r==="admin_rk"?[
    {key:"pantau", label:"Input & Pantau", icon:"✏️"},
    {key:"tayang", label:"Agenda",          icon:"📅"},
    {key:"penugasan",label:"Penugasan",     icon:"🎯"},
    {key:"tamu",   label:"Tamu",            icon:"👥"},
    {key:"audit",  label:"Riwayat",         icon:"🕓"},
  ]:[]),
  // ── Timkom ──
  ...(r==="timkom"?[
    {key:"tayang",   label:"Agenda",    icon:"📅"},
    {key:"tamu",     label:"Tamu 👁",   icon:"👥"},
    {key:"penugasan",label:"Penugasan", icon:"🎯"},
    {key:"newsroom", label:"Newsroom",  icon:"📰"},
  ]:[]),
  // ── Admin Generator Undangan — hanya tampil generator ──
  ...(r==="admin_undangan"?[
    {key:"undangan", label:"Undangan", icon:"📄"},
  ]:[]),
  // ── Ajudan WK / WWK ──
  ...((r==="ajudan_walikota"||r==="ajudan_wakilwalikota")?[
    {key:"ajudan",   label:"Konfirmasi",icon:"✅"},
    {key:"tayang",   label:"Agenda",    icon:"📅"},
    {key:"tamu",     label:"Tamu",      icon:"👥"},
    {key:"penugasan",label:"Penugasan", icon:"🎯"},
  ]:[]),
  // ── Mitra Kerja ──
  ...(r==="mitra_kerja"?[
    {key:"mitra",label:"Agenda",icon:"📅"},
  ]:[]),
  // ── Walpri & Sespri (lihat saja) ──
  ...(r==="walpri"||PERAN_SESPRI.includes(r)?[
    {key:"tayang",label:"Agenda",icon:"📅"},
  ]:[]),
  // ── Sekretaris Sekda ──
  ...(r===PERAN_SEKRETARIS_SEKDA?[
    {key:"sekda", label:"Agenda Sekda",icon:"✅"},
    {key:"tayang",label:"Agenda Pimpinan",icon:"📅"},
  ]:[]),
  // ── Wali Kota ──
  ...(r==="walikota"?[
    {key:"beranda",label:"Beranda",icon:"🏠"},
    {key:"tayang", label:"Agenda",icon:"📅"},
    {key:"tamu",   label:"Tamu",  icon:"👥"},
  ]:[]),
  // ── Wakil Wali Kota ──
  ...(r==="wakilwalikota"?[
    {key:"beranda",label:"Beranda",icon:"🏠"},
    {key:"tayang", label:"Agenda",icon:"📅"},
    {key:"tamu",   label:"Tamu",  icon:"👥"},
  ]:[]),
];
  // Angka antrean ditempel pada tab tempat antrean itu dikerjakan, bukan di "Lainnya"
  // (yang isinya tidak memuat antrean tersebut).
  const TAB_ANTREAN={kabag:"dashboard",kasubbag_protokol:"dashboard",kasubbag_komdokpim:"newsroom",admin_rk:"pantau",timkom:"tayang"};
  const mobTabs=sisipTabNaskah(bolehTabNaskah,dedupKunci([
  ...mobTabPeran(role),
  ...(user&&user.role!==role?mobTabPeran(user.role):[]),
  // ── Peninjau Permohonan (non-kabag) ──
  ...((user?.can_manage_rooms&&role!=="kabag")?[
    {key:"ruangan",label:"Ruangan",icon:"🏛️"},
  ]:[]),
  {key:"action:more", label:"Lainnya",icon:"⋯"},
]));
 
  const TAB_BAR_H=56;
  const mobileHeaderJSX=(<>
    {/* ── TOP NAV BAR ── */}
    <div style={{background:"linear-gradient(to bottom,"+NAVY+" 0%,"+NAVY+" 100%)",position:"sticky",top:0,zIndex:200,paddingTop:"env(safe-area-inset-top,0px)"}}>
      <div style={{padding:"10px 16px 10px",display:"flex",alignItems:"center",gap:10,borderBottom:"0.5px solid rgba(255,255,255,0.1)"}}>
        <img src="/logo-kecil.webp" alt="" onClick={ketukLogo} style={{height:32,width:"auto",objectFit:"contain",flexShrink:0,filter:"drop-shadow(0 1px 3px rgba(0,0,0,0.3))"}} onError={e=>e.target.style.display="none"}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{color:"white",fontSize:layarPimpinan?14.5:13,fontWeight:800,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",letterSpacing:"-0.2px"}}>{user?.nama}</div>
          {/* Label jabatan panjang (mis. Kasubbag Protokol, Komunikasi, dan Dokumentasi
              Pimpinan) tidak dikapitalkan dan sedikit lebih kecil agar muat 2–3 baris. */}
          <div style={roleInfo.label.length>28
            ?{color:GOLD,fontSize:11.5,fontWeight:600,lineHeight:1.3}
            :{color:GOLD,fontSize:12.5,fontWeight:600,letterSpacing:"0.5px",textTransform:"uppercase"}}>{roleInfo.label}</div>
        </div>
        {pendingList.length>0&&["kasubbag_protokol","kasubbag_komdokpim","kabag","admin_rk"].includes(role)&&<button onClick={goToPending} className="btn-ios" style={{background:"#EF4444",color:"white",borderRadius:20,padding:"4px 11px",minHeight:40,fontSize:13,fontWeight:800,border:"none",cursor:"pointer",flexShrink:0,boxShadow:"0 2px 10px rgba(239,68,68,0.5)",display:"flex",alignItems:"center",gap:5}}>
          <span style={{background:"rgba(255,255,255,0.25)",borderRadius:"50%",width:16,height:16,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:900}}>{pendingList.length}</span>
          {role==="kasubbag_komdokpim"?"Review":"Pending"}
        </button>}
        <button aria-label="Notifikasi" onClick={()=>setShowNotifCenter(true)} style={{position:"relative",width:layarPimpinan?44:42,height:layarPimpinan?44:42,borderRadius:12,border:"1px solid rgba(255,255,255,0.2)",background:"rgba(255,255,255,0.1)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:19,flexShrink:0}}>
          🔔
          {jumlahLonceng>0&&<span style={{position:"absolute",top:-3,right:-3,background:"#EF4444",color:"white",borderRadius:"50%",width:layarPimpinan?20:18,height:layarPimpinan?20:18,display:"flex",alignItems:"center",justifyContent:"center",fontSize:layarPimpinan?13:11,fontWeight:900}}>{jumlahLonceng}</span>}
        </button>
        {!SUPA_OK&&<div title="Mode Lokal" style={{width:8,height:8,borderRadius:"50%",background:"#F87171",flexShrink:0}}/>}
      </div>
      {nuansa&&<div style={{padding:"5px 16px 7px",fontSize:12,color:"rgba(255,255,255,0.62)",fontStyle:"italic",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{nuansa}</div>}
      <PitaStatus luring={isOffline} galat={dbError} tanya={askConfirm}/>
    </div>

    {/* ── iOS BOTTOM TAB BAR ── */}
    <div className={"ios-tab-bar"+(mobTabs.length>5?" padat":"")+(layarPimpinan?" besar":"")} style={{height:TAB_BAR_H+"px"}}>
      {mobTabs.map(t=>{
        const isActive=t.key==="action:more"?showMobMenu:((tab===t.key||(tab==="jadwal"&&t.key==="dashboard"&&["kabag","kasubbag_protokol"].includes(role)))&&!showMobMenu);
        const handleTab=()=>{
          if(t.key==="action:more"){setMobMenu(v=>!v);return;}
          setMobMenu(false);
          if(t.key==="form"){bukaInputBaru();return;}
          setTab(t.key);
        };
        return <button key={t.key} className={"ios-tab-btn"+(isActive?" active":"")} onClick={handleTab} style={{color:isActive?NAVY:layarPimpinan?"#475569":"#94A3B8"}}>
          <span className="ios-tab-icon" style={{filter:isActive?"none":"grayscale(0.3)"}}>{t.icon}</span>
          <span className="ios-tab-label" style={{fontWeight:isActive?700:layarPimpinan?600:500,color:isActive?NAVY:layarPimpinan?"#475569":"#94A3B8"}}>{t.label}</span>
          {t.key==="naskah"&&<LencanaNaskah/>}
          {/* Angka antrean menempel di tab tempat antrean dikerjakan (TAB_ANTREAN),
              atau di "Lainnya" bila tab itu tidak ada. Tombol tab harus relatif; dulu
              tidak, sehingga angka melayang ke tab tengah. */}
          {layarPimpinan&&t.key==="beranda"&&pendingList.length+jumlahKeterangan>0&&<span aria-label={pendingList.length+jumlahKeterangan+" perlu keputusan"} style={{position:"absolute",top:3,left:"calc(50% + 6px)",background:"#DC2626",color:"white",borderRadius:10,minWidth:20,height:20,padding:"0 5px",fontSize:13,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center"}}>{pendingList.length+jumlahKeterangan}</span>}
          {t.key===(mobTabs.some(x=>x.key===TAB_ANTREAN[role])?TAB_ANTREAN[role]:"action:more")&&!showMobMenu&&!["walikota","wakilwalikota"].includes(role)&&(
            (pendingList.length>0?<span style={{position:"absolute",top:6,right:"calc(50% - 14px)",background:"#EF4444",color:"white",borderRadius:"50%",width:16,height:16,fontSize:12,fontWeight:900,display:"flex",alignItems:"center",justifyContent:"center"}}>{pendingList.length}</span>:null)
          )}
        </button>;
      })}
    </div>

    {/* ── MORE DRAWER (bottom sheet style) ── */}
    {showMobMenu&&<>
      <div style={{position:"fixed",inset:0,zIndex:290,background:"rgba(0,0,0,0.4)",backdropFilter:"blur(4px)",WebkitBackdropFilter:"blur(4px)",animation:"fadeIn 0.2s ease"}} onClick={()=>setMobMenu(false)}/>
      <div style={{position:"fixed",bottom:0,left:0,right:0,zIndex:295,background:"white",borderRadius:"20px 20px 0 0",boxShadow:"0 -8px 40px rgba(0,0,0,0.2)",animation:"sheetUp 0.3s cubic-bezier(0.34,1.3,0.64,1)",maxHeight:["walikota","wakilwalikota"].includes(role)?"70vh":"88vh",display:"flex",flexDirection:"column"}} onClick={e=>e.stopPropagation()}>
        {/* Handle + scrollable content */}
        <div style={{flexShrink:0,padding:"0 16px"}}>
          <div style={{width:36,height:4,background:"#E2E8F0",borderRadius:4,margin:"12px auto 16px"}}/>
          <div style={{fontSize:13,fontWeight:700,color:"#94A3B8",letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,paddingLeft:2}}>MENU</div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"0 16px 16px",WebkitOverflowScrolling:"touch"}}>
          {(()=>{
            const tombol=[
              ...(role==="kabag"?[{key:"newsroom",icon:"📰",label:"Komdok"},{key:"ruangan",icon:"🏛️",label:"Ruangan"}]
                .filter(t=>!mobTabs.some(m=>m.key===t.key))
                .map(t=>({icon:t.icon,label:t.label,kelompok:"Pekerjaan",action:()=>{setTab(t.key);setMobMenu(false);}})):[]),
              ...(!layarSekda?[{icon:"💬",label:"Rekap WA",kelompok:"Laporan",action:()=>{setShowSummary(true);setMobMenu(false);}}]:[]),
              ...(!layarSekda?[{icon:"📄",label:"Cetak PDF",kelompok:"Laporan",action:()=>{setShowReport(true);setMobMenu(false);}}]:[]),
              ...(!layarSekda?[{icon:"📇",label:"Cetak Tamu",kelompok:"Laporan",action:()=>{setShowReportTamu(true);setMobMenu(false);}}]:[]),
              ...(canReport?[{icon:"📊",label:"Laporan",kelompok:"Laporan",action:()=>{setShowLaporan(true);setMobMenu(false);}}]:[]),
              ...(bolehRekapTim?[{icon:"🎯",label:"Indikator Kinerja",kelompok:"Kinerja",action:()=>{setTab("indikator_kinerja");setMobMenu(false);}}]:[]),
              ...(bolehRekapTim?[{icon:"⏱️",label:"Jam Kerja Tim",kelompok:"Kinerja",action:()=>{setTab("jam_kerja");setMobMenu(false);}}]:[]),
              ...(bolehSurveiRuangan?[{icon:"⭐",label:"Survei Kepuasan",kelompok:"Laporan",action:()=>{setTab("survei_ruangan");setMobMenu(false);}}]:[]),
              ...(role==="walikota"||role==="wakilwalikota"?[{icon:"📝",label:"Survei Layanan",action:()=>{setTab("survei_pimpinan");setMobMenu(false);}}]:[]),
              ...(bolehRekapTim?[{icon:"📈",label:"Rekap Evaluasi",kelompok:"Kinerja",action:()=>{setTab("penugasan");setMobMenu(false);}}]:[]),
              ...(bolehRekapTim?[{icon:"🏆",label:"Rekap Penugasan",kelompok:"Kinerja",action:()=>{setTab("rekap_penugasan");setMobMenu(false);}}]:[]),
              ...(REKAP_SAYA_ROLES.includes(role)?[{icon:"🏅",label:"Rekap Kinerja Saya",kelompok:"Kinerja",action:()=>{setTab("rekap_saya");setMobMenu(false);}}]:[]),
              ...(bolehEKinerja?[{icon:"📋",label:"E-Kinerja",kelompok:"Kinerja",action:()=>{setTab("ekinerja");setMobMenu(false);}}]:[]),
              ...(bolehKalenderRuangan?[{icon:"🏛️",label:"Kalender Ruangan",action:()=>{setTab("kalender_ruangan");setMobMenu(false);}}]:[]),
              ...(DAFTAR_HADIR_ROLES.includes(role)?[{icon:"✍️",label:"Daftar Hadir",action:()=>{setTab("daftar_hadir");setMobMenu(false);}}]:[]),
              ...(bolehMonitorWA?[{icon:"📊",label:"Monitor WA",kelompok:"Pengaturan",action:()=>{setTab("monitor_wa");setMobMenu(false);}}]:[]),
              ...(bolehMenuTerbatas?[{icon:"🔒",label:"Agenda Terbatas",kelompok:"Pengaturan",action:()=>{setTab("agenda_terbatas");setMobMenu(false);}}]:[]),
              ...(bolehAturKalender?[{icon:"📆",label:"Kalender Bersama",kelompok:"Pengaturan",action:()=>{setTab("kalender_bersama");setMobMenu(false);}}]:[]),
              ...(role==="kabag"?[{icon:"🛡️",label:"Pelaksana Harian",kelompok:"Pengaturan",action:()=>{setTab("plh");setMobMenu(false);}}]:[]),
              {icon:"📘",label:"Buku Petunjuk",kelompok:"Pengaturan",action:()=>{bukaPanduan("aplikasi");setMobMenu(false);}},
              ...(caraPasang&&!["walikota","wakilwalikota"].includes(role)?[{icon:"📲",label:"Pasang Aplikasi",kelompok:"Pengaturan",action:()=>{setMobMenu(false);if(caraPasang==="langsung")pasangSekarang();else setLembarPasang(true);}}]:[]),
              {icon:"👤",label:"Profil",kelompok:"Pengaturan",action:()=>{setShowProfile(true);setMobMenu(false);}},
              ...(role==="kabag"?[{icon:"⚙️",label:"Kelola User"+(loadPendingRegs().length>0?" ("+loadPendingRegs().length+")":""),kelompok:"Pengaturan",action:()=>{setShowAdmin(true);setMobMenu(false);}}]:[]),
              ...(role==="kabag"?[{icon:"✍️",label:"Pengesah Naskah",kelompok:"Pengaturan",action:()=>{setShowAdmin("naskah");setMobMenu(false);}}]:[]),
              ...(role==="kabag"?[{icon:"📢",label:"Kirim Pengumuman",action:()=>{setShowBroadcast(true);setMobMenu(false);}}]:[]),
              ...((bolehInputJadwal||role==="kabag")?[{icon:"🏛️",label:BAITUL_ARSIP.judul,action:()=>{setShowArsip(true);setMobMenu(false);}}]:[]),
              ...(["kabag","kasubbag_protokol",...PERAN_PETUGAS,"admin_rk"].includes(role)?[{icon:"📋",label:"Generator Undangan",action:()=>{setShowUndanganTool(true);setMobMenu(false);}}]:[]),
              ...(bolehTautan?[{icon:"🔗",label:"Tautan Publik",action:()=>{setShowTautan(true);setMobMenu(false);}}]:[]),
            ];
            // Layar pimpinan tetap seperti semula; begitu pula menu yang pendek.
            if(["walikota","wakilwalikota"].includes(role)||tombol.length<8)return <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>{tombol.map((btn,i)=>(
              <button key={i} onClick={btn.action} className="btn-ios" style={{padding:"14px 12px",borderRadius:14,border:"1.5px solid #E4EAF2",background:"#F8FAFF",color:NAVY,cursor:"pointer",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
                <span style={{fontSize:20}}>{btn.icon}</span>{btn.label}
              </button>
            ))}</div>;
            return kelompokkanMenu(tombol).map(k=><section key={k.judul} aria-label={k.judul} style={{marginBottom:14}}>
              <div style={{fontSize:13,fontWeight:800,color:"#475569",margin:"0 2px 7px"}}>{k.judul}</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:7}}>
                {k.isi.map(btn=><button key={btn.label} onClick={btn.action} className="btn-ios" style={{minHeight:66,padding:"8px 3px",borderRadius:12,border:"1.5px solid #E4EAF2",background:"#F8FAFF",color:NAVY,cursor:"pointer",fontSize:12,fontWeight:700,lineHeight:1.25,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                  <span style={{fontSize:20,lineHeight:1.1}}>{btn.icon}</span>{btn.label}
                </button>)}
              </div>
            </section>);
          })()}
        </div>
        {/* Logout button - ALWAYS visible, sticky at bottom */}
        <div style={{flexShrink:0,padding:"8px 16px",paddingBottom:"calc(env(safe-area-inset-bottom,0px) + 70px)",borderTop:"1px solid #F1F5F9",background:"white"}}>
          <button onClick={()=>{doLogout();setMobMenu(false);}} className="btn-ios" style={{width:"100%",padding:"14px",borderRadius:14,border:"2px solid #FCA5A5",background:"#FEF2F2",color:"#DC2626",cursor:"pointer",fontSize:14,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <span style={{fontSize:18}}>🚪</span>Keluar dari Akun
          </button>
        </div>
      </div>
    </>}
  </>);

  
// ═══════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════
// RENCANA KEGIATAN (RK) VIEW — hanya untuk admin_rk
// ═══════════════════════════════════════════════════════
function RKView({events,user,upd,updAndSync,showT,isMobile}){
  const NAVY="0A1628";const _NAVY="#0A1628";
  const[rkList,setRkList]=useState(()=>{try{return JSON.parse(localStorage.getItem("prokopim_rk")||"[]");}catch{return[];}});
  const[showForm,setShowForm]=useState(false);
  const[form,setForm]=useState({judul:"",perihal:"",tanggalMulai:"",tanggalSelesai:"",uraian:"",catatan:""});
  const[showAI,setShowAI]=useState(false);
  const saveRk=(list)=>{localStorage.setItem("prokopim_rk",JSON.stringify(list));setRkList(list);};
  const submitRk=()=>{
    if(!form.judul||!form.tanggalMulai)return showT("Judul dan tanggal mulai wajib diisi","error");
    const item={...form,id:Date.now(),dibuat:new Date().toISOString(),dibuatOleh:user.username,dibuatOlehNama:user.nama};
    saveRk([item,...rkList]);
    setForm({judul:"",perihal:"",tanggalMulai:"",tanggalSelesai:"",uraian:"",catatan:""});
    setShowForm(false);showT("Rencana Kegiatan berhasil disimpan ✓");
  };
  const hapusRk=(id)=>saveRk(rkList.filter(r=>r.id!==id));
  const inp={width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:13,boxSizing:"border-box"};
  return <div style={{padding:isMobile?"12px":"20px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:8}}>
      <div><div style={{fontSize:16,fontWeight:700,color:_NAVY}}>📋 Rencana Kegiatan (RK)</div><div style={{fontSize:12,color:"#64748b",marginTop:2}}>{rkList.length} entri tersimpan</div></div>
      <div style={{display:"flex",gap:8}}><button onClick={()=>setShowAI(true)} style={{padding:"9px 14px",borderRadius:9,border:"1.5px solid #6366f1",background:"white",color:"#6366f1",cursor:"pointer",fontSize:12,fontWeight:700}}>✨ Input dengan AI</button><button onClick={()=>setShowForm(true)} style={{padding:"9px 14px",borderRadius:9,border:"none",background:_NAVY,color:"white",cursor:"pointer",fontSize:12,fontWeight:700}}>+ Input Manual</button></div>
    </div>
    {showForm&&<div style={{background:"white",borderRadius:12,border:"1.5px solid #e2e8f0",padding:16,marginBottom:16}}>
      <div style={{fontWeight:700,color:_NAVY,marginBottom:12}}>Input Rencana Kegiatan Baru</div>
      {[{k:"judul",l:"Judul RK *"},{k:"perihal",l:"Perihal"},{k:"uraian",l:"Uraian Kegiatan"},{k:"catatan",l:"Catatan"}].map(f=><div key={f.k} style={{marginBottom:10}}>
        <label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>{f.l}</label>
        <input value={form[f.k]||""} onChange={e=>setForm(p=>({...p,[f.k]:e.target.value}))} style={inp}/>
      </div>)}
      <div style={{display:"flex",gap:8,marginBottom:10}}>
        <div style={{flex:1}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Tanggal Mulai *</label><input type="date" value={form.tanggalMulai} onChange={e=>setForm(p=>({...p,tanggalMulai:e.target.value}))} style={inp}/></div>
        <div style={{flex:1}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Tanggal Selesai</label><input type="date" value={form.tanggalSelesai} onChange={e=>setForm(p=>({...p,tanggalSelesai:e.target.value}))} style={inp}/></div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={()=>setShowForm(false)} style={{flex:1,padding:"10px",borderRadius:9,border:"1.5px solid #e2e8f0",background:"white",color:"#64748b",cursor:"pointer",fontSize:13,fontWeight:600}}>Batal</button>
        <button onClick={submitRk} style={{flex:2,padding:"10px",borderRadius:9,border:"none",background:_NAVY,color:"white",cursor:"pointer",fontSize:13,fontWeight:700}}>Simpan RK</button>
      </div>
    </div>}
    {rkList.length===0&&!showForm?<div style={{textAlign:"center",padding:"40px 20px",background:"white",borderRadius:12,border:"1.5px solid #e2e8f0",color:"#94a3b8"}}>
      <div style={{fontSize:36,marginBottom:8}}>📋</div><div style={{fontWeight:700}}>Belum ada rencana kegiatan</div>
      <div style={{fontSize:12,marginTop:4}}>Gunakan tombol Input Manual atau Input AI untuk menambahkan RK</div>
    </div>:rkList.map(r=><div key={r.id} style={{background:"white",borderRadius:12,border:"1.5px solid #e2e8f0",padding:"12px 16px",marginBottom:10}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
        <div style={{flex:1}}>
          <div style={{fontWeight:700,color:_NAVY,fontSize:14}}>{r.judul}</div>
          {r.perihal&&<div style={{fontSize:12,color:"#475569",marginTop:2}}>{r.perihal}</div>}
          <div style={{fontSize:13,color:"#94a3b8",marginTop:4}}>{r.tanggalMulai}{r.tanggalSelesai&&" s.d. "+r.tanggalSelesai} · Oleh: {r.dibuatOlehNama}</div>
          {r.uraian&&<div style={{fontSize:12,color:"#334155",marginTop:6,padding:"6px 8px",background:"#f8fafc",borderRadius:6}}>{r.uraian}</div>}
          {r.catatan&&<div style={{fontSize:13,color:"#64748b",marginTop:4,fontStyle:"italic"}}>{r.catatan}</div>}
        </div>
        <button onClick={()=>hapusRk(r.id)} style={{flexShrink:0,padding:"6px 10px",borderRadius:8,border:"1.5px solid #fca5a5",background:"white",color:"#ef4444",cursor:"pointer",fontSize:13,fontWeight:700}}>✕</button>
      </div>
    </div>)}
    {showAI&&<AIModalRK onFill={d=>{setForm(p=>({...p,...d}));setShowForm(true);setShowAI(false);showT("Data terisi dari AI ✓","warn");}} onClose={()=>setShowAI(false)}/>}
  </div>;
}

// AIModal khusus RK — upload langsung tersimpan
function AIModalRK({onFill,onClose}){
  useTombolKembali(onClose);
  const ref=useRef();const[drag,setDrag]=useState(false);const[loading,setLoading]=useState(false);const[edited,setEdited]=useState(null);const[err,setErr]=useState("");const[savedFile,setSavedFile]=useState(null);
  const analyze=async f=>{
    setLoading(true);setErr("");
    try{
      let b64,mimeType;
      if(f.type==="application/pdf"){b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=e=>res(e.target.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(f);});mimeType="application/pdf";}
      else{const img=new Image();const url=URL.createObjectURL(f);b64=await new Promise(res=>{img.onload=()=>{URL.revokeObjectURL(url);const c=document.createElement("canvas");let w=img.width,h=img.height;if(w>1024||h>1024){if(w>h){h=Math.round(h*1024/w);w=1024;}else{w=Math.round(w*1024/h);h=1024;}}c.width=w;c.height=h;c.getContext("2d").drawImage(img,0,0,w,h);res(c.toDataURL("image/jpeg",0.75).split(",")[1]);};img.onerror=()=>{const r=new FileReader();r.onload=e=>res(e.target.result.split(",")[1]);r.readAsDataURL(f);};img.src=url;});mimeType="image/jpeg";}
      const PROMPT='Baca dokumen ini dan balas HANYA JSON: {"judul":"","perihal":"","tanggalMulai":"YYYY-MM-DD","tanggalSelesai":"YYYY-MM-DD","uraian":"","catatan":""}';
      const resp=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider:getAIProvider(),model:"claude-sonnet-4-20250514",max_tokens:1000,messages:[{role:"user",content:[{type:f.type==="application/pdf"?"document":"image",source:{type:"base64",media_type:mimeType,data:b64}},{type:"text",text:PROMPT}]}]})});
      const data=await resp.json().catch(()=>null);
      if(!resp.ok)throw new Error(data?.error||"Server error");
      const txt=(data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("").replace(/```(?:json)?\s*/gi,"").replace(/```/g,"").trim();
      const m=txt.match(/{[\s\S]*}/);
      if(!m)throw new Error("AI tidak mengembalikan JSON");
      setEdited(JSON.parse(m[0]));
      // Simpan file otomatis ke storage
      try{
        let url;
        if(SUPA_OK){url=await storageUpload("undangan",Date.now(),f,f.name);}
        else{url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=e=>res(e.target.result);r.onerror=rej;r.readAsDataURL(f);});}
        setSavedFile({url,nama:f.name});
      }catch(e2){console.warn("Gagal simpan file:",e2);}
    }catch(e){setErr(e.message);}
    setLoading(false);
  };
  const inp={width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #e2e8f0",fontSize:13};
  return <div style={{position:"fixed",inset:0,zIndex:8200,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
    <div style={{background:"white",borderRadius:16,width:"100%",maxWidth:500,maxHeight:"90vh",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 20px 12px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10}}>
        <div style={{flex:1}}><div style={{fontSize:16,fontWeight:700,color:"#0A1628"}}>✨ Input RK dengan AI</div><div style={{fontSize:12,color:"#64748b"}}>Upload dokumen — data & file tersimpan otomatis</div></div>
        <button onClick={onClose} style={{background:"#f1f5f9",border:"none",borderRadius:7,padding:"6px 10px",cursor:"pointer",fontSize:13,fontWeight:700,color:"#64748b"}}>Tutup</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 20px"}}>
        {!edited&&!loading&&<>
          <input ref={ref} type="file" accept="application/pdf,image/*" onChange={e=>{if(e.target.files[0])analyze(e.target.files[0]);e.target.value="";}} style={{display:"none"}}/>
          <div onClick={()=>ref.current.click()} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(e.dataTransfer.files[0])analyze(e.dataTransfer.files[0]);}} style={{border:"2px dashed "+(drag?"#6366f1":"#c7d2fe"),borderRadius:12,padding:"36px 20px",textAlign:"center",cursor:"pointer",background:drag?"#eef2ff":"#f8faff"}}>
            <div style={{fontSize:36,marginBottom:10}}>📄</div>
            <div style={{fontSize:15,fontWeight:700,color:"#0A1628",marginBottom:4}}>Upload Dokumen RK</div>
            <div style={{fontSize:13,color:"#64748b"}}>PDF, JPG, atau PNG • File otomatis tersimpan ke sistem</div>
          </div>
          {err&&<div style={{marginTop:12,padding:"10px 12px",background:"#fee2e2",borderRadius:8,fontSize:13,color:"#991b1b"}}>{err}</div>}
        </>}
        {loading&&<div style={{textAlign:"center",padding:"40px 20px"}}><div style={{width:48,height:48,border:"4px solid #e0e7ff",borderTopColor:"#6366f1",borderRadius:"50%",animation:"spin 0.9s linear infinite",margin:"0 auto 16px"}}/><div style={{fontSize:14,fontWeight:700,color:"#0A1628"}}>AI menganalisa dokumen...</div><style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style></div>}
        {edited&&<>
          <div style={{background:"#d1fae5",borderRadius:9,padding:"9px 12px",marginBottom:12,fontSize:13,color:"#065f46",fontWeight:700}}>✓ Analisa selesai{savedFile?" — file tersimpan: "+savedFile.nama:""}. Edit jika perlu.</div>
          {[{k:"judul",l:"Judul RK"},{k:"perihal",l:"Perihal"},{k:"uraian",l:"Uraian"},{k:"catatan",l:"Catatan"}].map(f=><div key={f.k} style={{marginBottom:9}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>{f.l}</label><input value={edited[f.k]||""} onChange={e=>setEdited(p=>({...p,[f.k]:e.target.value}))} style={inp}/></div>)}
          <div style={{display:"flex",gap:8,marginBottom:10}}>
            <div style={{flex:1}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Tanggal Mulai</label><input type="date" value={edited.tanggalMulai||""} onChange={e=>setEdited(p=>({...p,tanggalMulai:e.target.value}))} style={inp}/></div>
            <div style={{flex:1}}><label style={{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:3}}>Tanggal Selesai</label><input type="date" value={edited.tanggalSelesai||""} onChange={e=>setEdited(p=>({...p,tanggalSelesai:e.target.value}))} style={inp}/></div>
          </div>
          <div style={{display:"flex",gap:8,marginTop:16}}>
            <button onClick={()=>setEdited(null)} style={{flex:1,padding:"11px",borderRadius:9,border:"1.5px solid #e2e8f0",background:"white",cursor:"pointer",fontSize:13,fontWeight:600,color:"#64748b"}}>Ulangi</button>
            <button onClick={()=>onFill(edited)} style={{flex:2,padding:"11px",borderRadius:9,border:"none",background:"#0A1628",color:"white",cursor:"pointer",fontSize:13,fontWeight:700}}>Gunakan Data Ini</button>
          </div>
        </>}
      </div>
    </div>
  </div>;
}

// PENUGASAN SAYA VIEW
// ═══════════════════════════════════════════════════════
function PenugasanSayaView({events, user, onOpenEvaluasi, isMobile}){
  const NAVY="#0A1628",GOLD="#C9A84C";
  const approved=events.filter(e=>e.alur==="disetujui").sort((a,b)=>urutAcara(a,b));
  // Ajudan tidak ditugaskan lewat daftar personil: pekerjaannya mendampingi
  // pimpinannya sendiri. Aturannya sama dengan Rekap Kinerja (Pendampingan
  // Pimpinan) — agenda yang dihadiri sendiri oleh pimpinan, bukan yang
  // didelegasikan, diwakilkan, atau tidak dihadiri.
  const isAjWK=user.role==="ajudan_walikota", isAjWWK=user.role==="ajudan_wakilwalikota";
  const isAjudan=isAjWK||isAjWWK;
  // Agenda mendatang: selama pimpinan belum menyatakan tidak hadir/diwakilkan.
  // Agenda yang sudah lewat: hanya yang tercatat dihadiri (bawaan Rekap Kinerja).
  const mendampingi=e=>{
    const untuk=e.untukPimpinan||[];
    const lewat=tglAcara(e,"23:59")<new Date();
    const st=isAjWK?e.statusWK:e.statusWWK;
    if(isAjWK&&!(untuk.includes("walikota")&&!e.delegasiKeWWK))return false;
    if(isAjWWK&&!(untuk.includes("wakilwalikota")||e.delegasiKeWWK))return false;
    if(!isAjudan)return false;
    return lewat?st==="hadir":!["tidak_hadir","diwakilkan"].includes(st);
  };
  const bertugas=e=>(e.personil||[]).includes(user.username);
  // "Penugasan saya" hanya kegiatan yang benar-benar menugaskan pengguna ini. Dulu
  // Kabag, Kasubbag, dan ajudan menganggap SEMUA jadwal sebagai tugasnya, sehingga
  // setiap acara tampil dua kali dan "Belum Dievaluasi" tidak bermakna.
  const myEvents=approved.filter(e=>bertugas(e)||mendampingi(e));
  const now=new Date();
  // Acara tanpa jam dianggap berlangsung sampai akhir harinya; dulu tglAcara-nya
  // tidak sah sehingga acara itu tidak masuk "mendatang" maupun "riwayat".
  const mulai=e=>tglAcara(e,"23:59");
  // Jadwal aktif lainnya: mulai hari ini dan bukan tugas sendiri.
  const hariIniS=localDateStr(now);
  const allApproved=approved.filter(e=>(e.tanggal||"")>=hariIniS&&!myEvents.includes(e));
  const fmt=t=>{const d=new Date(t);return d.toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short",year:"numeric"});};
  // Tugas yang sedang berjalan tetap di "Akan Datang" sampai acaranya selesai.
  const selesai=e=>sudahSelesai(e,now);
  const upcoming=myEvents.filter(e=>!selesai(e));
  const past=myEvents.filter(selesai);
  const semuaUser=loadUsers();
  // Satu kegiatan cukup dievaluasi satu petugas protokol.
  const perluEvaluasi=myEvents.filter(e=>bertugas(e)&&selesai(e)&&!pengisiEvaluasi(e,user.username,semuaUser));

  const PenCard=({ev,isMyTask})=>{
    const pendamping=isMyTask&&!bertugas(ev);
    const evDt=mulai(ev);
    const isPast=selesai(ev);
    const hoursLeft=(evDt-now)/(1000*60*60);
    // Tanpa jam tidak ada hitung mundur — jam 23:59 hanya batas "sudah lewat".
    const isUrgent=!!ev.jam&&hoursLeft>0&&hoursLeft<=24;
    const pengisi=pengisiEvaluasi(ev,user.username,semuaUser);
    const sudahEval=!!pengisi;
    return(
      <div style={{background:isMyTask?(isPast?"#F8FFFE":"#FAFFFD"):"#FAFBFF",borderRadius:14,border:"1.5px solid "+(isMyTask?(isPast?"#a7f3d0":"#6ee7b7"):"#E2E8F0"),marginBottom:8,overflow:"hidden",opacity:isPast&&!isMyTask?0.6:1}}>
        {isMyTask&&<div style={{background:isPast?"linear-gradient(90deg,#d1fae5,#a7f3d0)":"linear-gradient(90deg,#ECFDF5,#d1fae5)",padding:"5px 14px",fontSize:12,color:isPast?"#065f46":"#047857",fontWeight:800,letterSpacing:0.5,display:"flex",alignItems:"center",gap:5,borderBottom:"1px solid "+(isPast?"#a7f3d0":"#bbf7d0")}}>
          <span>{pendamping?"🤝":"🎯"}</span> {pendamping?(isPast?"SUDAH MENDAMPINGI":"ANDA MENDAMPINGI"):(isPast?"SUDAH BERTUGAS":"ANDA BERTUGAS")}
          {isUrgent&&<span style={{marginLeft:"auto",background:"#FEF3C7",color:"#92400E",borderRadius:4,padding:"1px 7px",fontSize:12}}>⚠️ {hoursLeft<1?Math.max(1,Math.round(hoursLeft*60))+" MENIT LAGI":Math.round(hoursLeft)+" JAM LAGI"}</span>}
          {isPast&&!pendamping&&!sudahEval&&onOpenEvaluasi&&<button onClick={()=>onOpenEvaluasi(ev)} style={{marginLeft:"auto",background:"#7c3aed",color:"white",border:"none",borderRadius:9,minHeight:40,padding:"0 14px",fontSize:13,fontWeight:700,cursor:"pointer"}}>📝 Isi Evaluasi</button>}
          {isPast&&!pendamping&&sudahEval&&<span style={{marginLeft:"auto",background:"#d1fae5",color:"#065f46",borderRadius:4,padding:"1px 7px",fontSize:12,fontWeight:700}}>✅ Dievaluasi{pengisi!==user.username?" "+getNamaByUsername(pengisi):""}</span>}
        </div>}
        <div style={{padding:"12px 14px",display:"flex",gap:12,alignItems:"flex-start"}}>
          <div style={{minWidth:44,textAlign:"center",background:isMyTask?(isPast?"#d1fae5":"#ecfdf5"):"#f1f5f9",borderRadius:10,padding:"6px 0"}}>
            <div style={{fontSize:12,fontWeight:800,color:isMyTask?"#065f46":"#64748B",letterSpacing:0.5,textTransform:"uppercase"}}>{new Date(ev.tanggal).toLocaleDateString("id-ID",{weekday:"short"})}</div>
            <div style={{fontSize:20,fontWeight:900,color:isMyTask?(isPast?"#047857":NAVY):"#334155",lineHeight:1}}>{ev.tanggal.slice(8)}</div>
            <div style={{fontSize:12,color:isMyTask?"#059669":"#94A3B8",fontWeight:600}}><JamRingkas ev={ev}/></div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:800,color:"#0F1C2E",marginBottom:3,lineHeight:1.3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B",marginBottom:3}}>{ev.penyelenggara}{ev.lokasi?" · "+ev.lokasi:""}</div>
            {ev.catatanPenugasan&&<div style={{fontSize:13,color:"#4338CA",background:"#EEF2FF",borderRadius:6,padding:"4px 8px",marginTop:4,fontStyle:"italic"}}>💬 {ev.catatanPenugasan}</div>}
            {(ev.personil||[]).length>0&&isMyTask&&<div style={{fontSize:12,color:"#64748B",marginTop:4}}>{pendamping?"Personil":"Rekan"}: {(ev.personil||[]).filter(u=>u!==user.username).map(u=>getNamaByUsername(u)).join(", ")||"-"}</div>}
          </div>
        </div>
      </div>
    );
  };

  return(
    <div style={{padding:isMobile?"12px 14px":"24px 32px",overflowY:"auto"}}>
      {/* SUMMARY BAR */}
      <div style={{display:"flex",gap:10,marginBottom:18,flexWrap:"wrap"}}>
        {[{n:upcoming.length,l:"Akan Datang",c:NAVY,ic:"📅"},{n:past.length,l:"Selesai",c:"#059669",ic:"✅"},
          // Pendampingan ajudan tidak dievaluasi lewat formulir penugasan.
          ...(isAjudan&&!myEvents.some(bertugas)?[]:[{n:perluEvaluasi.length,l:"Belum Dievaluasi",c:"#7c3aed",ic:"📝"}])].map(it=>(
          <div key={it.l} style={{flex:1,minWidth:90,background:"white",borderRadius:12,padding:"12px",boxShadow:"0 1px 8px rgba(0,0,0,0.06)",border:"1.5px solid #E8EDF4",textAlign:"center"}}>
            <div style={{fontSize:22,fontWeight:900,color:it.c}}>{it.n}</div>
            <div style={{fontSize:12,color:"#94A3B8",fontWeight:600,marginTop:2}}>{it.ic} {it.l}</div>
          </div>
        ))}
      </div>

      {/* AKAN DATANG */}
      {upcoming.length>0&&<>
        <div style={{fontSize:13,fontWeight:800,color:NAVY,letterSpacing:1.2,textTransform:"uppercase",marginBottom:8,display:"flex",alignItems:"center",gap:6}}>
          <span>📅</span> {isAjudan?"Pendampingan Mendatang":"Penugasan Mendatang"}
        </div>
        {upcoming.map(ev=><PenCard key={ev.id} ev={ev} isMyTask/>)}
      </>}

      {upcoming.length===0&&past.length===0&&(
        <div style={{textAlign:"center",padding:"50px 20px",color:"#94A3B8"}}>
          <div style={{fontSize:48,marginBottom:10}}>{isAjudan?"🤝":"🎯"}</div>
          <div style={{fontSize:16,fontWeight:700,color:"#334155",marginBottom:6}}>{isAjudan?"Belum Ada Pendampingan":"Belum Ada Penugasan"}</div>
          <div style={{fontSize:13}}>{isAjudan?"Belum ada agenda "+(isAjWK?"Wali Kota":"Wakil Wali Kota")+" yang perlu didampingi.":"Anda belum ditugaskan ke jadwal manapun saat ini."}</div>
        </div>
      )}

      {/* RIWAYAT */}
      {past.length>0&&<>
        <div style={{fontSize:13,fontWeight:800,color:"#64748B",letterSpacing:1.2,textTransform:"uppercase",margin:"18px 0 8px",display:"flex",alignItems:"center",gap:6}}>
          <span>📁</span> {isAjudan?"Riwayat Pendampingan":"Riwayat Penugasan"}
        </div>
        {past.map(ev=><PenCard key={ev.id} ev={ev} isMyTask/>)}
      </>}

      {/* SEMUA JADWAL DISETUJUI */}
      <div style={{fontSize:13,fontWeight:800,color:"#64748B",letterSpacing:1.2,textTransform:"uppercase",margin:"22px 0 8px",display:"flex",alignItems:"center",gap:6,borderTop:"1px solid #E2E8F0",paddingTop:16}}>
        <span>🗓️</span> Jadwal Aktif Lainnya
      </div>
      <div style={{fontSize:13,color:"#94A3B8",marginBottom:10}}>{isAjudan?"Jadwal mulai hari ini yang tidak Anda dampingi":"Jadwal mulai hari ini yang tidak menugaskan Anda"}</div>
      {allApproved.length===0
        ?<div style={{textAlign:"center",padding:"20px",color:"#94A3B8",fontSize:13}}>Tidak ada jadwal lain mulai hari ini</div>
        :allApproved.map(ev=><PenCard key={ev.id} ev={ev} isMyTask={false}/>)
      }
    </div>
  );
}





// ── Modal konfirmasi untuk aksi berbahaya ──────────────────────────────
function ConfirmModal({title, body, confirmLabel="Ya, Lanjutkan", confirmColor="#DC2626", onConfirm, onCancel}){
  useTombolKembali(onCancel);
  return (
    <div style={{position:"fixed",inset:0,zIndex:9800,display:"flex",alignItems:"center",
      justifyContent:"center",background:"rgba(0,0,0,0.5)",backdropFilter:"blur(6px)",WebkitBackdropFilter:"blur(6px)",padding:16,animation:"fadeIn 0.2s ease"}} onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={e=>e.stopPropagation()}
        style={{background:"white",borderRadius:20,padding:"28px 24px",maxWidth:380,width:"100%",
          boxShadow:"0 24px 60px rgba(0,0,0,0.25)",animation:"up 0.25s cubic-bezier(0.34,1.3,0.64,1)"}}>
        <div style={{width:56,height:56,borderRadius:16,background:confirmColor==="#DC2626"?"#FEF2F2":"#FFFBEB",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}>
          <span style={{fontSize:28}}>{confirmColor==="#DC2626"?"🗑️":"⚠️"}</span>
        </div>
        <div style={{fontSize:17,fontWeight:800,color:"#0F172A",textAlign:"center",marginBottom:8,lineHeight:1.3}}>{title}</div>
        {body&&<div style={{fontSize:13,color:"#64748B",textAlign:"center",marginBottom:24,lineHeight:1.6}}>{body}</div>}
        <div style={{display:"flex",gap:10}}>
          <button onClick={onCancel}
            style={{flex:1,padding:"13px",borderRadius:12,border:"1.5px solid #E2E8F0",
              background:"white",color:"#475569",cursor:"pointer",fontSize:13,fontWeight:700}}>
            Batal
          </button>
          <button onClick={()=>{onConfirm();onCancel();}}
            style={{flex:1,padding:"13px",borderRadius:12,border:"none",
              background:confirmColor,color:"white",cursor:"pointer",fontSize:13,fontWeight:800,boxShadow:"0 2px 8px "+confirmColor+"44"}}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}


// Kehadiran pimpinan pada `e` belum dicatat oleh ajudan peran `peran`. Satu
// aturan untuk dasbor ajudan, loncengnya, dan ringkasan pagi, supaya angkanya
// tidak saling berbeda.
function perluKonfirmasiAjudan(e,peran){
  const untuk=e.untukPimpinan||[];
  if(peran==="ajudan_walikota")return untuk.includes("walikota")&&!e.statusWK&&!e.delegasiKeWWK;
  if(peran==="ajudan_wakilwalikota")return (untuk.includes("wakilwalikota")||e.delegasiKeWWK)&&!e.statusWWK;
  return false;
}

// ═══════════════════════════════════════════════════════════════════════
// DASHBOARD AJUDAN — ringkas, fokus konfirmasi kehadiran hari ini/besok
// ═══════════════════════════════════════════════════════════════════════
function AjudanDashboard({events, user, upd, showT, setDelegTarget, isMobile}){
  const role=peranEfektif(user);   // ikut berlaku bagi PLH
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";
  const now = new Date();
  const toStr = d => localDateStr(d);
  const todayS = toStr(now);
  const tmrw = new Date(); tmrw.setDate(tmrw.getDate()+1);
  const tmrwS = toStr(tmrw);
  const fmt = t => new Date(t).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"});

  const approved = events.filter(e=>e.alur==="disetujui").sort((a,b)=>urutAcara(a,b));
  const isAjWK = role==="ajudan_walikota";
  const isAjWWK = role==="ajudan_wakilwalikota";

  // ── Filter toggle WK / WWK / Semua ──
  const [filterPimpinan, setFilterPimpinan] = React.useState("semua");
  const approvedFiltered = approved.filter(e => {
    if (filterPimpinan === "wk")  return (e.untukPimpinan||[]).includes("walikota");
    if (filterPimpinan === "wwk") return (e.untukPimpinan||[]).includes("wakilwalikota") || e.delegasiKeWWK;
    return true;
  });
  // Hitungan "belum dikonfirmasi" sama dengan yang dilihat Pimpinan: semua agenda
  // yang belum dimulai. Tidak ikut filter WK/WWK — isinya memang hanya agenda
  // pimpinan ajudan ini, dan filter hanya mengatur daftar jadwal di bawahnya.
  const belumKonfirmasi = approved.filter(e=>perluKonfirmasiAjudan(e,role));
  const needsConfirm = belumKonfirmasi.filter(e=>tglAcara(e,"08:00")>=now);
  const segeraList = needsConfirm.filter(e=>e.tanggal===todayS||e.tanggal===tmrwS);
  const nantiList  = needsConfirm.filter(e=>e.tanggal!==todayS&&e.tanggal!==tmrwS);
  // Agenda hari ini yang sudah dimulai tapi kehadirannya belum dicatat — tetap
  // bisa diisi dari sini, tidak perlu mencari kartunya di tab Agenda.
  const belumDicatat = belumKonfirmasi.filter(e=>e.tanggal===todayS&&tglAcara(e,"08:00")<now);
  const [bukaNanti, setBukaNanti] = React.useState(false);
  const dikartukan = new Set([...segeraList,...belumDicatat].map(e=>e.id));
  const allToday = approvedFiltered.filter(e=>e.tanggal===todayS);
  const allTmrw  = approvedFiltered.filter(e=>e.tanggal===tmrwS);
  const labelHari = t => t===todayS?"Hari ini":t===tmrwS?"Besok":new Date(t).toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"});
  const sisaWaktu = ms => ms<3600000?Math.max(1,Math.round(ms/60000))+" MENIT LAGI":Math.round(ms/3600000)+" JAM LAGI";
  const statusWKTeks = ev => ev.statusWK==="hadir"?"✅ WK Hadir":ev.statusWK==="tidak_hadir"?"❌ WK Tidak Hadir":ev.delegasiKeWWK?"↩ WK Delegasi":ev.statusWK==="diwakilkan"?"↪ WK Diwakilkan":"⏳ WK Belum";
  const statusWWKTeks = ev => ev.statusWWK==="hadir"?"✅ WWK Hadir":ev.statusWWK==="tidak_hadir"?"❌ WWK Tidak Hadir":ev.statusWWK==="diwakilkan"?"↪ WWK Diwakilkan":"⏳ WWK Belum";


  // Dipanggil sebagai fungsi (bukan <AjudanCard/>) agar lembar "Diwakilkan" di
  // dalamnya tidak ikut ter-remount tiap kali dasbor dirender ulang.
  const AjudanCard = ({ev}) => {
    const forWK  = isAjWK  && ev.untukPimpinan.includes("walikota");
    const forWWK = isAjWWK && (ev.untukPimpinan.includes("wakilwalikota")||ev.delegasiKeWWK);
    const needWK  = forWK  && !ev.statusWK && !ev.delegasiKeWWK;
    const needWWK = forWWK && !ev.statusWWK;
    const wkDiwakilkan = ev.statusWK==="diwakilkan" && !ev.delegasiKeWWK;
    const urgent  = (tglAcara(ev)-now)<3*3600*1000 && tglAcara(ev)>now;
    const sudahMulai = tglAcara(ev,"08:00")<now;
    return (
      <div style={{background:"white",borderRadius:16,marginBottom:10,overflow:"hidden",
        border:"1.5px solid "+(urgent?"#FCA5A5":needWK||needWWK?"#FDE68A":"#DBEAFE"),
        boxShadow:"0 2px 12px rgba(10,22,40,0.07)"}}>
        {/* Strip urgent */}
        {urgent&&<div style={{background:"#FEF2F2",padding:"4px 14px",fontSize:12,fontWeight:800,color:"#DC2626",letterSpacing:1}}>
          ⚠️ SEGERA — {sisaWaktu(tglAcara(ev)-now)}
        </div>}
        {(needWK||needWWK)&&!urgent&&<div style={{background:"#FFFBEB",padding:"4px 14px",fontSize:12,fontWeight:800,color:"#B45309",letterSpacing:1}}>
          {sudahMulai?"⏱️ SUDAH DIMULAI — KEHADIRAN BELUM DICATAT":"📋 BELUM DIKONFIRMASI"}
        </div>}
        <div style={{padding:"12px 14px"}}>
          <div style={{fontSize:14,fontWeight:800,color:"#0F172A",marginBottom:3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
          <div style={{fontSize:12,color:"#64748B",marginBottom:10}}>
            📅 <b style={{color:"#334155"}}>{labelHari(ev.tanggal)}</b> &nbsp;·&nbsp; 🕐 {fmtJamWita(ev)} &nbsp;·&nbsp; 📍 {ev.lokasi||ev.penyelenggara||"-"}
          </div>
          {/* WK */}
          {forWK&&<div style={{marginBottom:8}}>
            <div style={{fontSize:13,fontWeight:700,color:NAVY,textTransform:"uppercase",letterSpacing:0.5,marginBottom:5}}>
              Wali Kota &nbsp;
              {ev.statusWK_by&&ev.statusWK_by!=="walikota"&&<span style={{background:ev.statusWK_by==="ajudan"?"#FEF9C3":"#FEF3C7",color:"#92400E",borderRadius:4,padding:"1px 5px",fontSize:12,fontWeight:800}}>{ev.statusWK_by==="ajudan"?"diisi Ajudan":ev.statusWK_by==="admin_rk"?"diisi Admin RK":"diisi "+ev.statusWK_by}</span>}
            </div>
            <KonfirmasiKehadiran ev={ev} sisi="wk" oleh="ajudan" upd={upd} showT={showT} pesan="Wali Kota"/>
          </div>}
          {/* WWK */}
          {forWWK&&<div>
            {/* Info disposisi WK — ditampilkan ke ajudan WWK */}
            {(ev.statusWK||ev.delegasiKeWWK)&&<div style={{background:wkDiwakilkan?"#F5F3FF":ev.delegasiKeWWK?"#EDE9FE":ev.statusWK==="hadir"?"#F0FDF4":ev.statusWK==="tidak_hadir"?"#FFF1F2":"#F8FAFC",border:"1.5px solid "+(wkDiwakilkan?"#C4B5FD":ev.delegasiKeWWK?"#7c3aed":ev.statusWK==="hadir"?"#6ee7b7":ev.statusWK==="tidak_hadir"?"#fca5a5":"#e2e8f0"),borderRadius:9,padding:"8px 12px",marginBottom:10,display:"flex",alignItems:"center",gap:8}}>
              <span style={{fontSize:18,flexShrink:0,color:wkDiwakilkan?"#5B21B6":undefined,fontWeight:900}}>{wkDiwakilkan?"↪":ev.delegasiKeWWK?"↩":ev.statusWK==="hadir"?"✅":"❌"}</span>
              <div style={{flex:1}}>
                <div style={{fontSize:12,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:1}}>Info Kehadiran Wali Kota</div>
                <div style={{fontSize:12,fontWeight:700,color:wkDiwakilkan?"#5B21B6":ev.delegasiKeWWK?"#7c3aed":ev.statusWK==="hadir"?"#065f46":"#991b1b"}}>
                  {ev.delegasiKeWWK?"Didelegasikan ke Wakil Wali Kota":ev.statusWK==="hadir"?"Wali Kota Hadir":ev.statusWK==="tidak_hadir"?"Wali Kota Tidak Hadir":wkDiwakilkan?"Diwakilkan"+(ev.perwakilanWK?" ke "+ev.perwakilanWK:""):"—"}
                </div>
                {ev.statusWK_by&&<div style={{fontSize:12,color:"#94a3b8",marginTop:1}}>Diisi: {ev.statusWK_by==="ajudan"?"Ajudan Wali Kota":ev.statusWK_by==="walikota"?"Wali Kota langsung":ev.statusWK_by==="admin_rk"?"Admin Rencana Kegiatan":"—"}</div>}
              </div>
            </div>}
            {ev.delegasiKeWWK&&<div style={{background:"#7c3aed",borderRadius:6,padding:"5px 10px",marginBottom:8,fontSize:12,fontWeight:800,color:"white",letterSpacing:0.5}}>↩ ANDA MENERIMA DISPOSISI DARI WALI KOTA</div>}
            <div style={{fontSize:13,fontWeight:700,color:GREEN,textTransform:"uppercase",letterSpacing:0.5,marginBottom:5}}>
              Wakil Wali Kota &nbsp;
              {ev.statusWWK_by&&ev.statusWWK_by!=="wakilwalikota"&&<span style={{background:ev.statusWWK_by==="ajudan"?"#FEF9C3":"#FEF3C7",color:"#92400E",borderRadius:4,padding:"1px 5px",fontSize:12,fontWeight:800}}>{ev.statusWWK_by==="ajudan"?"diisi Ajudan":ev.statusWWK_by==="admin_rk"?"diisi Admin RK":"diisi "+ev.statusWWK_by}</span>}
            </div>
            <KonfirmasiKehadiran ev={ev} sisi="wwk" oleh="ajudan" upd={upd} showT={showT} pesan="Wakil Wali Kota"/>
          </div>}
        </div>
      </div>
    );
  };

  const greetHr = now.getHours();
  const greet = greetHr<11?"Selamat Pagi":greetHr<15?"Selamat Siang":greetHr<18?"Selamat Sore":"Selamat Malam";
  return (
    <div style={{flex:1,overflowY:"auto",background:"#F4F7FF"}}>
      {/* Header */}
      <div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1B3360 100%)",padding:isMobile?"18px 16px 22px":"26px 32px 30px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-30,right:-30,width:130,height:130,borderRadius:"50%",background:"rgba(201,168,76,0.07)"}}/>
        <div style={{color:"rgba(255,255,255,0.55)",fontSize:12,marginBottom:3}}>{greet},</div>
        <div style={{color:"white",fontSize:isMobile?18:22,fontWeight:900,marginBottom:2}}>{user?.nama||"Ajudan Pimpinan"}</div>
        <div style={{color:GOLD,fontSize:12,fontWeight:600}}>{fmt(todayS)} &nbsp;·&nbsp; {needsConfirm.length} perlu konfirmasi</div>
        {/* Toggle filter WK/WWK/Semua */}
        <div style={{display:"flex",gap:6,marginTop:12}}>
          {[{k:"semua",l:"Semua"},{k:"wk",l:"Wali Kota"},{k:"wwk",l:"Wakil WK"}].map(({k,l})=>(
            <button key={k} onClick={()=>setFilterPimpinan(k)} style={{
              padding:"5px 14px",borderRadius:20,border:"1.5px solid",cursor:"pointer",fontSize:13,fontWeight:700,
              background:filterPimpinan===k?"rgba(201,168,76,0.9)":"rgba(255,255,255,0.1)",
              color:filterPimpinan===k?NAVY:"rgba(255,255,255,0.75)",
              borderColor:filterPimpinan===k?GOLD:"rgba(255,255,255,0.2)"}}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div style={{padding:isMobile?"12px 14px":"20px 28px"}}>
        {/* Alert konfirmasi */}
        {(needsConfirm.length>0||belumDicatat.length>0)&&<div style={{background:"#FFFBEB",border:"2px solid #F59E0B",borderRadius:14,padding:"14px 16px",marginBottom:16,display:"flex",gap:10,alignItems:"center"}}>
          <span style={{fontSize:24,flexShrink:0}}>🔔</span>
          <div>
            <div style={{fontSize:14,fontWeight:800,color:"#92400E"}}>{needsConfirm.length>0?needsConfirm.length+" jadwal belum dikonfirmasi":belumDicatat.length+" acara hari ini belum dicatat kehadirannya"}</div>
            {needsConfirm.length>0&&(segeraList.length>0||belumDicatat.length===0)&&<div style={{fontSize:12,color:"#B45309",marginTop:2}}>{segeraList.length>0?segeraList.length+" di antaranya hari ini & besok — segera konfirmasi kehadiran pimpinan":"Belum ada yang untuk hari ini & besok"}</div>}
            {belumDicatat.length>0&&needsConfirm.length>0&&<div style={{fontSize:12,color:"#B45309",marginTop:2}}>Ditambah {belumDicatat.length} acara hari ini yang sudah dimulai, kehadirannya belum dicatat</div>}
          </div>
        </div>}
        {needsConfirm.length===0&&belumDicatat.length===0&&<div style={{background:"#F0FDF4",border:"1.5px solid #6EE7B7",borderRadius:14,padding:"14px 16px",marginBottom:16,display:"flex",gap:10,alignItems:"center"}}>
          <span style={{fontSize:22,flexShrink:0}}>✅</span>
          <div style={{fontSize:13,fontWeight:700,color:"#065F46"}}>Semua jadwal mendatang sudah terkonfirmasi</div>
        </div>}

        {/* Sudah dimulai hari ini, kehadiran belum dicatat */}
        {belumDicatat.length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:"#B45309",letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
            <span>⏱️</span> Sudah Dimulai — Catat Kehadiran
          </div>
          {belumDicatat.map(ev=><div key={ev.id} id={"ev-"+ev.id}>{AjudanCard({ev})}</div>)}
          <div style={{marginBottom:14}}/>
        </>}

        {/* Jadwal perlu konfirmasi: hari ini & besok tampil penuh, sisanya diringkas */}
        {needsConfirm.length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:"#B45309",letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
            <span>📋</span> {segeraList.length>0?"Perlu Konfirmasi Sekarang":"Perlu Konfirmasi"}
          </div>
          {segeraList.map(ev=><div key={ev.id} id={"ev-"+ev.id}>{AjudanCard({ev})}</div>)}
          {nantiList.length>0&&(bukaNanti
            ?<>
              {nantiList.map(ev=><div key={ev.id} id={"ev-"+ev.id}>{AjudanCard({ev})}</div>)}
              <button onClick={()=>setBukaNanti(false)} style={{width:"100%",padding:"9px",borderRadius:10,border:"1.5px solid #FDE68A",background:"white",color:"#B45309",cursor:"pointer",fontSize:13,fontWeight:700,marginBottom:10}}>▲ Ringkas jadwal setelah besok</button>
            </>
            :<button onClick={()=>setBukaNanti(true)} style={{width:"100%",padding:"11px 14px",borderRadius:12,border:"1.5px dashed #F59E0B",background:"#FFFBEB",color:"#92400E",cursor:"pointer",fontSize:13,fontWeight:700,marginBottom:10,textAlign:"left"}}>
              ▼ {segeraList.length>0?"+":""}{nantiList.length} jadwal setelah besok belum dikonfirmasi
              <div style={{fontSize:12,fontWeight:500,color:"#B45309",marginTop:2}}>Terdekat: {labelHari(nantiList[0].tanggal)} — {nantiList[0].namaAcara}</div>
            </button>)}
          <div style={{marginBottom:14}}/>
        </>}

        {/* Jadwal hari ini */}
        {allToday.length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:NAVY,letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
            <span>📅</span> Semua Jadwal Hari Ini ({allToday.length})
          </div>
          {allToday.filter(e=>!dikartukan.has(e.id)).map(ev=>{
            const personilList=(ev.personil||[]).map(un=>{const u=loadUsers().find(x=>x.username===un);return u?.nama||un;});
            return(
            <div key={ev.id} style={{background:"white",borderRadius:12,padding:"12px 14px",marginBottom:8,border:"1px solid #E2E8F0",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
                <div style={{minWidth:56,textAlign:"center",background:"#F0F4FF",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
                  <div style={{fontSize:18,fontWeight:900,color:NAVY}}>{ev.tanggal.slice(8)}</div>
                  <div style={{fontSize:12,color:"#94A3B8",whiteSpace:"nowrap"}}><JamRingkas ev={ev}/></div>
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:700,color:"#0F172A",marginBottom:2}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                  <div style={{fontSize:13,color:"#64748B",marginBottom:4}}>
                    {(ev.untukPimpinan||[]).includes("walikota")&&statusWKTeks(ev)}
                    {((ev.untukPimpinan||[]).includes("wakilwalikota")||ev.delegasiKeWWK)&&
                      ((ev.untukPimpinan||[]).includes("walikota")?" · ":"")+statusWWKTeks(ev)}
                  </div>
                  {personilList.length>0&&<div style={{background:"#F0F9FF",borderRadius:7,padding:"5px 8px",fontSize:13,color:"#0369A1"}}>
                    <span style={{fontWeight:700}}>👥 Personil: </span>{personilList.join(", ")}
                  </div>}
                  {personilList.length===0&&<div style={{fontSize:13,color:"#D97706",fontWeight:600}}>⚠️ Belum ada personil ditugaskan</div>}
                </div>
              </div>
            </div>
          );})}
          <div style={{marginBottom:14}}/>
        </>}

        {/* Jadwal besok */}
        {allTmrw.filter(e=>!dikartukan.has(e.id)).length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:"#64748B",letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
            <span>🗓️</span> Jadwal Besok
          </div>
          {allTmrw.filter(e=>!dikartukan.has(e.id)).map(ev=>{
            const personilList=(ev.personil||[]).map(un=>{const u=loadUsers().find(x=>x.username===un);return u?.nama||un;});
            return(
            <div key={ev.id} style={{background:"white",borderRadius:12,padding:"12px 14px",marginBottom:8,border:"1px solid #E2E8F0"}}>
              <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
                <div style={{minWidth:56,textAlign:"center",background:"#F8FAFF",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
                  <div style={{fontSize:18,fontWeight:900,color:"#475569"}}>{ev.tanggal.slice(8)}</div>
                  <div style={{fontSize:12,color:"#94A3B8",whiteSpace:"nowrap"}}><JamRingkas ev={ev}/></div>
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:700,color:"#0F172A",marginBottom:2}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                  <div style={{fontSize:13,color:"#64748B",marginBottom:4}}>{ev.penyelenggara||ev.lokasi||""}</div>
                  {personilList.length>0&&<div style={{background:"#F0F9FF",borderRadius:7,padding:"5px 8px",fontSize:13,color:"#0369A1"}}>
                    <span style={{fontWeight:700}}>👥 </span>{personilList.join(", ")}
                  </div>}
                </div>
              </div>
            </div>
          );})}
        </>}
        {approved.length===0&&<div style={{textAlign:"center",padding:"48px 20px",color:"#94A3B8"}}>
          <div style={{fontSize:40,marginBottom:10}}>📭</div>
          <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>Belum ada jadwal disetujui</div>
        </div>}
      </div>
    </div>
  );
}


// ── Onboarding hint untuk user pertama kali login ─────────────────────
function OnboardingModal({role, onClose}){
  useTombolKembali(onClose);
  const NAVY="#0A1628",GOLD="#C9A84C";
  const hints = {
    staf:[
      {icon:"✏️",title:"Input Jadwal Baru",desc:"Tab 'Input Jadwal' → isi tanggal, jam, nama acara, pilih pimpinan → Simpan Draft"},
      {icon:"📤",title:"Kirim ke Kasubbag",desc:"Setelah draft tersimpan, buka kartu → tombol 'Kirim ke Kasubbag'"},
      {icon:"🎯",title:"Lihat Penugasan",desc:"Tab 'Penugasan Saya' menampilkan kegiatan di mana Anda ditugaskan"},
    ],

    kasubbag_protokol:[
      {icon:"📋",title:"Review Jadwal",desc:"Tab 'Antrian Approval' → klik kartu → Setujui ke Kabag atau Tolak"},
      {icon:"👥",title:"Tugaskan Personil",desc:"Setelah jadwal disetujui, klik kartu → tombol 'Tugaskan Personil'"},
      {icon:"📅",title:"Semua Jadwal",desc:"Tab 'Semua Jadwal' untuk melihat seluruh jadwal yang sudah tayang"},
    ],
    kabag:[
      {icon:"✅",title:"Setujui & Publikasi",desc:"Tab 'Jadwal Saya' → klik kartu menunggu → tombol 'Setujui & Publikasi'"},
      {icon:"👁","title":"Semua Jadwal",desc:"Tab 'Semua Jadwal' untuk memonitor seluruh kegiatan pimpinan"},
      {icon:"👤",title:"Kelola Pengguna",desc:"Menu 'Admin' di sidebar untuk tambah, edit, atau hapus akun pengguna"},
    ],
    timkom:[
      {icon:"📝",title:"Upload Sambutan",desc:"Buka kartu jadwal → bagian 'Naskah Sambutan' → upload file DOCX"},
      {icon:"🎯",title:"Penugasan Saya",desc:"Tab 'Penugasan Saya' menampilkan kegiatan dokumentasi Anda"},
      {icon:"📊",title:"Evaluasi",desc:"Setelah kegiatan selesai → buka kartu → tombol 'Isi Evaluasi'"},
    ],
    ajudan:[
      {icon:"✅",title:"Dashboard Ajudan",desc:"Tampilan utama menampilkan jadwal hari ini & besok yang perlu konfirmasi kehadiran pimpinan"},
      {icon:"📋",title:"Input Kehadiran",desc:"Klik tombol Hadir / Tidak Hadir / Delegasi di setiap kartu jadwal"},
      {icon:"⚠️",title:"Peringatan Penting",desc:"Semua input Anda tercatat sebagai 'diisi Ajudan' — pastikan sudah konfirmasi ke pimpinan"},
    ],
    walikota:[
      {icon:"📅",title:"Jadwal Anda",desc:"Semua agenda yang dijadwalkan untuk Bapak/Ibu tampil di halaman utama"},
      {icon:"✓","title":"Konfirmasi Kehadiran",desc:"Tekan Hadir, Diwakilkan, atau Tidak Hadir langsung di kartu acara"},
      {icon:"💬",title:"Catatan untuk Tim",desc:"Ketuk kartu → bagian 'Catatan untuk Tim' → ketik → Simpan Catatan"},
    ],
    wakilwalikota:[
      {icon:"📅",title:"Jadwal Anda",desc:"Agenda yang dijadwalkan untuk Bapak/Ibu ditampilkan di halaman utama"},
      {icon:"✓","title":"Konfirmasi Kehadiran",desc:"Tekan Hadir, Diwakilkan, atau Tidak Hadir langsung di kartu acara"},
      {icon:"💬",title:"Catatan untuk Tim",desc:"Ketuk kartu → bagian 'Catatan untuk Tim' → ketik → Simpan Catatan"},
    ],
    kasubbag_komdokpim:[
      {icon:"📝",title:"Upload Sambutan",desc:"Buka kartu jadwal yang disetujui → bagian 'Naskah Sambutan' → upload DOCX"},
      {icon:"👥",title:"Tugaskan Timkom",desc:"Buka kartu → tombol 'Tugaskan Personil' untuk menentukan siapa yang mendokumentasi"},
      {icon:"🎯",title:"Penugasan",desc:"Tab 'Penugasan Saya' menampilkan jadwal yang melibatkan tim Anda"},
    ],
  };
  const myHints = hints[role]||hints.staf;
  return (
    <div style={{position:"fixed",inset:0,zIndex:9900,display:"flex",alignItems:"center",
      justifyContent:"center",background:"rgba(10,22,40,0.85)",padding:16}}>
      <div style={{background:"white",borderRadius:22,maxWidth:400,width:"100%",overflow:"hidden",
        boxShadow:"0 24px 64px rgba(0,0,0,0.4)"}}>
        <div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1B3360 100%)",padding:"24px 22px 20px",textAlign:"center"}}>
          <div style={{fontSize:36,marginBottom:8}}>👋</div>
          <div style={{color:"white",fontSize:18,fontWeight:800,marginBottom:4}}>Selamat Datang!</div>
          <div style={{color:"rgba(255,255,255,0.65)",fontSize:12}}>Panduan cepat menggunakan sistem ini</div>
        </div>
        <div style={{padding:"20px 22px"}}>
          {myHints.map((h,i)=>(
            <div key={i} style={{display:"flex",gap:14,marginBottom:i<myHints.length-1?16:0,
              paddingBottom:i<myHints.length-1?16:0,
              borderBottom:i<myHints.length-1?"1px solid #F1F5F9":"none"}}>
              <div style={{width:40,height:40,borderRadius:12,background:"#F0F4FF",
                display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>
                {h.icon}
              </div>
              <div>
                <div style={{fontSize:13,fontWeight:800,color:"#0F172A",marginBottom:3}}>{h.title}</div>
                <div style={{fontSize:12,color:"#64748B",lineHeight:1.5}}>{h.desc}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{padding:"0 22px 22px"}}>
          <button onClick={onClose}
            style={{width:"100%",padding:"14px",borderRadius:12,border:"none",
              background:"linear-gradient(135deg,"+NAVY+",#1B3360)",color:"white",
              cursor:"pointer",fontSize:14,fontWeight:800,
              boxShadow:"0 6px 20px rgba(10,22,40,0.3)"}}>
            Siap, Mulai! →
          </button>
          <div style={{textAlign:"center",marginTop:10,fontSize:13,color:"#94A3B8"}}>
            Panduan ini tidak akan muncul lagi
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// PUSAT NOTIFIKASI (semua role)
// ═══════════════════════════════════════════════════════
function NotifCenter({events, user, onClose, isMobile, dilihat="", onBuka}){
  useTombolKembali(onClose);
  const status=useStatusDisposisi();
  const NAVY="#0A1628",GOLD="#C9A84C";
  const role=peranEfektif(user);   // ikut berlaku bagi PLH
  const now=new Date();
  const todayS=localDateStr(now);
  const fmt=t=>new Date(t).toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"});

  // Kumpulkan notifikasi sesuai role
  const notifs=React.useMemo(()=>{
    const list=[];
    const approved=events.filter(e=>e.alur==="disetujui");
    const pending=events.filter(e=>e.alur==="menunggu_kasubbag"||e.alur==="menunggu_kabag");

    // Semua role: jadwal hari ini
    // Wali Kota/Wakil Wali Kota: hanya agenda untuk dirinya (termasuk disposisi
    // dari WK ke WWK) — dulu agenda pimpinan lain ikut tampil di loncengnya.
    const untukSaya=e=>role==="walikota"?(e.untukPimpinan||[]).includes("walikota")&&!e.delegasiKeWWK
      :role==="wakilwalikota"?(e.untukPimpinan||[]).includes("wakilwalikota")||!!e.delegasiKeWWK
      :(e.untukPimpinan?.length>0);
    const todayEvs=approved.filter(e=>e.tanggal===todayS&&untukSaya(e));
    // Pimpinan: jawaban pejabat yang ditunjuk mewakili, terbaru dulu; ketuk untuk membuka agendanya.
    const sisi=role==="walikota"?"wk":role==="wakilwalikota"?"wwk":"";
    jawabanDisposisi(events,sisi,status).forEach(j=>list.push({
      id:"jawab-"+j.ev.id,icon:j.jawaban==="hadir"?"✅":j.jawaban==="wakil"?"↪":"⚠️",type:j.jawaban==="hadir"?"ok":j.jawaban==="wakil"?"info":"warn",hitung:true,buka:j.ev,
      baru:!(Date.parse(j.waktu)<=Date.parse(dilihat||"")),
      title:j.judul||j.ke+(j.jawaban==="hadir"?" siap hadir":" memberi keterangan"),
      body:(!j.keterangan?"":"“"+j.keterangan+"” — ")+j.ev.namaAcara+" · "+fmt(j.ev.tanggal)+" "+fmtJamWita(j.ev)}));
    // Arahan pimpinan untuk tim; ketuk untuk membuka agendanya.
    arahanUntuk(events,role,user.username,todayS).forEach(a=>list.push({
      id:"arahan-"+a.ev.id,icon:"💬",type:"warn",buka:a.ev,baru:arahanBaru(a,dilihat),
      title:"Arahan "+a.dari,body:"“"+a.isi+"” — "+a.ev.namaAcara+" · "+fmt(a.ev.tanggal)+" "+fmtJamWita(a.ev)}));
    todayEvs.forEach(e=>list.push({id:"today-"+e.id,icon:"📅",type:"info",title:"Jadwal Hari Ini",body:e.namaAcara+" · "+fmtJamWita(e),ev:e}));

    // Staf & admin_rk: draft lama (>3 hari)
    if([...PERAN_PETUGAS,"admin_rk"].includes(role)){
      const drafts=events.filter(e=>e.alur==="draft"&&e.submittedBy===user.username);
      drafts.forEach(e=>{
        const age=(now-new Date(e.id))/86400000;
        if(age>3)list.push({id:"draft-"+e.id,icon:"⏳",type:"warn",title:"Draft Menunggu",body:e.namaAcara+" — sudah "+Math.floor(age)+" hari belum dikirim"});
      });
      // Jadwal ditolak
      events.filter(e=>e.alur==="ditolak"&&e.submittedBy===user.username).forEach(e=>
        list.push({id:"tolak-"+e.id,icon:"❌",type:"error",title:"Jadwal Dikembalikan",body:e.namaAcara+(e.catatanTolak?" — "+e.catatanTolak:"")})
      );
    }

    // Kasubbag: antrian menunggu review
    if(["kasubbag_protokol","kasubbag_komdokpim"].includes(role)){
      // Antrean telaah jadwal hanya ditindaklanjuti Kasubbag Protokol; Komdokpim
      // tidak punya tombol untuk itu, jadi dulu loncengnya penuh pekerjaan orang lain.
      // punyaPeran: Kasubbag Protokol yang sedang menjadi PLH Komdokpim tetap
      // melihat antreannya sendiri.
      const protokol=punyaPeran(user,"kasubbag_protokol");
      const antrian=protokol?events.filter(e=>e.alur==="menunggu_kasubbag"&&!e.alurHapus):[];
      if(antrian.length>0)list.push({id:"antrian-kasub",icon:"📋",type:"warn",title:antrian.length+" Jadwal Menunggu Review",body:antrian.map(e=>e.namaAcara).join(", ")});
      // Usulan perubahan jadwal terbit — hanya ditinjau Kasubbag Protokol
      if(protokol){
        const usulan=events.filter(e=>e.alurEdit==="menunggu_kasubbag");
        if(usulan.length>0)list.push({id:"usulan-kasub",icon:"✏️",type:"warn",title:usulan.length+" Usulan Perubahan Jadwal",body:usulan.map(e=>e.namaAcara).join(", ")});
      }
      // H-12 belum ditugaskan
      const unassigned=approved.filter(e=>{
        const h=(tglAcara(e)-now)/3600000;
        return h>0&&h<=12&&(!e.personil||e.personil.length===0);
      });
      if(unassigned.length>0)list.push({id:"unassigned-kasub",icon:"⚠️",type:"error",title:unassigned.length+" Jadwal Tanpa Personil (H-12)",body:unassigned.map(e=>e.namaAcara).join(", ")});
    }

    // Kabag: antrian menunggu persetujuan final
    if(role==="kabag"){
      const antrianKabag=events.filter(e=>e.alur==="menunggu_kabag"&&!e.alurHapus);
      if(antrianKabag.length>0)list.push({id:"antrian-kabag",icon:"✅",type:"warn",title:antrianKabag.length+" Jadwal Menunggu Persetujuan Anda",body:antrianKabag.map(e=>e.namaAcara).join(", ")});
      const hapus=events.filter(e=>e.alurHapus==="menunggu_kabag");
      if(hapus.length>0)list.push({id:"hapus-kabag",icon:"🗑️",type:"error",title:hapus.length+" Permintaan Batal Tayang",body:hapus.map(e=>e.namaAcara).join(", ")});
      const usulanKabag=events.filter(e=>e.alurEdit==="menunggu_kabag");
      if(usulanKabag.length>0)list.push({id:"usulan-kabag",icon:"✏️",type:"warn",title:usulanKabag.length+" Usulan Perubahan Menunggu Persetujuan Anda",body:usulanKabag.map(e=>e.namaAcara).join(", ")});
    }

    // ── Naskah sambutan: pengesahan Kabag & kesiapan naskah ──
    // Bertingkat menurut kedekatan acara. Kalau semua tampil dengan bobot
    // sama, permintaan yang acaranya masih lama menumpuk dan yang genting
    // ikut tenggelam. H-1 = acara hari ini atau besok.
    const besokS = localDateStr(new Date(now.getTime() + 86400000));
    const perluSambutan = approved.filter(e =>
      needsSambutan(e) && !e.sambutanSah && e.tanggal >= todayS);

    if(role==="kabag"){
      // Naskah sudah diunggah → tinggal disahkan
      perluSambutan.filter(e=>e.sambutanFile).forEach(e=>{
        const genting = e.tanggal <= besokS;
        list.push({
          id:"sahkan-"+e.id, icon:"🎤",
          type: genting?"error":"info",
          title: genting?"Segera Sahkan Naskah Sambutan":"Naskah Menunggu Pengesahan Anda",
          body: e.namaAcara+" · "+fmt(e.tanggal)+" "+fmtJamWita(e)+(genting?" — acara sudah dekat":""),
          ev:e,
        });
      });
      // Acara tinggal sehari tapi naskahnya belum ada sama sekali
      const belumSiap = perluSambutan.filter(e=>!e.sambutanFile && e.tanggal<=besokS);
      if(belumSiap.length>0) list.push({
        id:"sambutan-belum-siap", icon:"⚠️", type:"error",
        title:belumSiap.length+" Naskah Sambutan Belum Siap (H-1)",
        body:belumSiap.map(e=>e.namaAcara+(e.sambutanPenyusun?"":" — penyusun belum ditunjuk")).join(", "),
      });
    }

    // Kasubbag Komdokpim yang menunjuk penyusun, jadi celah "belum ditunjuk"
    // dialamatkan ke dia — Kabag tidak bisa menindaklanjutinya.
    if(samaPeran(role,"kasubbag_komdokpim")){
      const tanpaPenyusun = perluSambutan.filter(e=>!e.sambutanPenyusun);
      if(tanpaPenyusun.length>0) list.push({
        id:"sambutan-tanpa-penyusun", icon:"🖊️",
        type: tanpaPenyusun.some(e=>e.tanggal<=besokS)?"error":"warn",
        title:tanpaPenyusun.length+" Acara Belum Ada Penyusun Naskah",
        body:tanpaPenyusun.map(e=>e.namaAcara+" ("+fmt(e.tanggal)+")").join(", "),
      });
      const belumUnggah = perluSambutan.filter(e=>e.sambutanPenyusun&&!e.sambutanFile&&e.tanggal<=besokS);
      if(belumUnggah.length>0) list.push({
        id:"sambutan-belum-unggah", icon:"⚠️", type:"error",
        title:belumUnggah.length+" Naskah Belum Diunggah (H-1)",
        body:belumUnggah.map(e=>e.namaAcara).join(", "),
      });
    }

    // Ajudan: belum konfirmasi kehadiran hari ini + besok — sama dengan kelompok
    // "Sudah Dimulai" + "Perlu Konfirmasi Sekarang" di dasbor ajudan.
    if(role==="ajudan_walikota"||role==="ajudan_wakilwalikota"){
      const tmrwS=localDateStr(new Date(now.getTime()+86400000));
      const belum=approved.filter(e=>(e.tanggal===todayS||e.tanggal===tmrwS)&&perluKonfirmasiAjudan(e,role));
      if(belum.length>0)list.push({id:"konfirmasi-ajudan",icon:"🔔",type:"warn",title:belum.length+" Jadwal Hari Ini & Besok Belum Dikonfirmasi",body:"Segera konfirmasi kehadiran pimpinan — "+belum.map(e=>e.namaAcara).join(", ")});
    }

    // Penyusun naskah sambutan: tugas dari Kasubbag Komdokpim.
    // Turunan dari events — bertahan selama tugasnya belum tuntas.
    if(role==="timkom"||samaPeran(role,"kasubbag_komdokpim")){
      approved.filter(e=>e.sambutanPenyusun===user.username&&!e.sambutanSah).forEach(e=>{
        const belum=!e.sambutanFile;
        list.push({
          id:"sambutan-"+e.id,
          icon:"🎤",
          type:belum?"warn":"info",
          title:belum?"Tugas: Susun Naskah Sambutan":"Naskah Menunggu Pengesahan Kabag",
          body:e.namaAcara+" · "+fmt(e.tanggal)+" "+fmtJamWita(e)+
               (belum?" — naskah belum diunggah":" — sudah diunggah, menunggu Kabag"),
          ev:e,
        });
      });
    }

    // Timkom: penugasan baru H-12
    if(role==="timkom"){
      const myNew=approved.filter(e=>{
        const h=(tglAcara(e)-now)/3600000;
        return h>0&&h<=24&&(e.personil||[]).includes(user.username);
      });
      if(myNew.length>0)list.push({id:"tugas-timkom",icon:"🎯",type:"info",title:"Penugasan Mendatang (24 Jam)",body:myNew.map(e=>e.namaAcara+" ("+jamLayar(e)+")").join(", ")});
    }

    if(list.length===0)list.push({id:"kosong",icon:"✅",type:"ok",title:"Tidak Ada Notifikasi",body:"Semua jadwal berjalan normal"});
    return list;
  },[events,role,user,todayS,status,dilihat]);

  const colorMap={info:{bg:"#EFF6FF",border:"#BFDBFE",title:"#1D4ED8"},warn:{bg:"#FFFBEB",border:"#FDE68A",title:"#92400E"},error:{bg:"#FFF1F2",border:"#FECDD3",title:"#B91C1C"},ok:{bg:"#F0FDF4",border:"#BBF7D0",title:"#065F46"}};

  return(
    <div style={{position:"fixed",inset:0,zIndex:9800,display:"flex",alignItems:"flex-end",justifyContent:isMobile?"center":"flex-end",background:"rgba(10,22,40,0.5)",padding:isMobile?"0":"20px 24px"}} onClick={onClose}>
      <div style={{background:"white",borderRadius:isMobile?"20px 20px 0 0":16,width:isMobile?"100%":380,maxHeight:"80vh",overflow:"hidden",display:"flex",flexDirection:"column",boxShadow:"0 24px 64px rgba(0,0,0,0.35)"}} onClick={e=>e.stopPropagation()}>
        {/* Header */}
        <div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1B3360 100%)",padding:"16px 18px 14px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div>
            <div style={{color:"white",fontSize:15,fontWeight:800}}>🔔 Pusat Notifikasi</div>
            <div style={{color:"rgba(255,255,255,0.55)",fontSize:13,marginTop:2}}>{notifs.filter(n=>n.type!=="ok"||n.hitung).length} notifikasi aktif</div>
          </div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.12)",border:"none",color:"white",borderRadius:8,width:30,height:30,cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
        </div>
        {/* List */}
        <div style={{overflowY:"auto",padding:"12px 14px 20px",flex:1}}>
          {notifs.map(n=>{
            const c=colorMap[n.type]||colorMap.info;
            return(
              <div key={n.id} {...(n.buka?{role:"button",tabIndex:0,onClick:()=>onBuka(n.buka),onKeyDown:e=>{if(e.key==="Enter")onBuka(n.buka);}}:{})}
                style={{background:c.bg,border:"1.5px solid "+c.border,borderRadius:12,padding:"12px 14px",marginBottom:10,cursor:n.buka?"pointer":undefined}}>
                <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                  <span style={{fontSize:20,flexShrink:0}}>{n.icon}</span>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:800,color:c.title,marginBottom:3}}>{n.title}{n.baru&&<span style={{marginLeft:7,fontSize:12,fontWeight:800,color:"white",background:"#B91C1C",borderRadius:10,padding:"1px 8px"}}>Baru</span>}</div>
                    <div style={{fontSize:12,color:"#475569",lineHeight:1.5}}>{n.body}</div>
                    {n.ev&&<div style={{marginTop:5,fontSize:13,color:"#64748B",fontWeight:600}}>📍 {n.ev.lokasi||n.ev.penyelenggara||"—"}</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// REKAP EVALUASI — Organizational CPI (penilaian kinerja tim, bukan individu)
// Setiap kegiatan: skor dirata-rata dari seluruh evaluator yang mengisi
// ═══════════════════════════════════════════════════════
function RekapEvaluasi({events,user,isMobile,allUsers}){
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";
  const [mainTab,setMainTab]=React.useState("evaluasi");
  const [filterPeriod,setFilterPeriod]=React.useState("semua");
  const [activeTeam,setActiveTeam]=React.useState("semua");
  const now=new Date();
  
  // Filter periode
  const periodFiltered=React.useMemo(()=>events.filter(e=>{
    if(filterPeriod==="semua")return true;
    const d=new Date(e.tanggal);
    const mo=(now-d)/(1000*60*60*24*30.44);
    if(filterPeriod==="bulan")return mo<=1;
    if(filterPeriod==="triwulan")return mo<=3;
    if(filterPeriod==="semester")return mo<=6;
    return true;
  }),[events,filterPeriod]);

  // Per tim: hanya evaluasi tim itu yang dihitung, walau kegiatannya sama.
  const cpiSemua=hitungCPI(periodFiltered,null,now);
  const cpiProto=hitungCPI(periodFiltered,"Protokol",now);
  const cpiKomdok=hitungCPI(periodFiltered,"Komdok",now);
  const cpiActive=activeTeam==="Protokol"?cpiProto:activeTeam==="Komdok"?cpiKomdok:cpiSemua;

  // Ring chart
  const Ring=({value,size=52,stroke=7,color="#065F46"})=>{
    if(!value&&value!==0)return<div style={{width:size,height:size,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,color:"#94A3B8"}}>—</div>;
    const r=(size-stroke)/2;
    const circ=2*Math.PI*r;
    const filled=circ*(value/100);
    return(
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{flexShrink:0}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#F1F5F9" strokeWidth={stroke}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={`${filled} ${circ}`} strokeLinecap="round"
          transform={`rotate(-90 ${size/2} ${size/2})`}/>
        <text x={size/2} y={size/2+1} textAnchor="middle" dominantBaseline="middle"
          fill={color} fontSize={size*0.22} fontWeight="900">{value}</text>
      </svg>
    );
  };

  const Sparkline=({scores,color="#1D4ED8",w=80,h=28})=>{
    if(!scores||scores.length<2)return null;
    const mn=Math.min(...scores),mx=Math.max(...scores);
    const range=mx-mn||1;
    const pts=scores.map((s,i)=>{
      const x=i*(w/(scores.length-1));
      const y=h-(((s-mn)/range)*(h-6)+3);
      return`${x},${y}`;
    }).join(" ");
    const lx=(scores.length-1)*(w/(scores.length-1));
    const ly=h-(((scores[scores.length-1]-mn)/range)*(h-6)+3);
    return(
      <svg width={w} height={h} style={{overflow:"visible"}}>
        <polyline points={pts} fill="none" stroke={color+"44"} strokeWidth={1.5}/>
        <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}/>
        <circle cx={lx} cy={ly} r={3} fill={color}/>
      </svg>
    );
  };

  const CPICard=({label,cpi,icon,onClick,active})=>{
    const hasData=!!cpi;
    return(
      <div onClick={onClick} style={{flex:1,background:active?"white":"#F8FAFC",borderRadius:14,padding:"14px",border:`2px solid ${active?(cpi?.gradeColor||NAVY):"#E2E8F0"}`,cursor:"pointer",boxShadow:active?"0 4px 16px rgba(10,22,40,0.1)":"none",transition:"all 0.2s"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:hasData?10:0}}>
          <div>
            <div style={{fontSize:12,color:"#94A3B8",fontWeight:700,textTransform:"uppercase",letterSpacing:1}}>{icon} {label}</div>
            {hasData&&<div style={{fontSize:12,color:"#94A3B8",marginTop:1}}>{cpi.records.length} kegiatan dievaluasi</div>}
          </div>
          {hasData?<Ring value={cpi.CPI} size={48} stroke={7} color={cpi.gradeColor}/>
            :<div style={{fontSize:13,color:"#CBD5E1"}}>Belum ada data</div>}
        </div>
        {hasData&&<>
          <div style={{display:"flex",gap:6,marginTop:8}}>
            {[{l:"WPS",v:cpi.WPS},{l:"CS",v:cpi.CS},{l:"Tren",v:cpi.trendScore}].map(m=>(
              <div key={m.l} style={{flex:1,textAlign:"center",background:"#F1F5F9",borderRadius:7,padding:"5px 4px"}}>
                <div style={{fontSize:13,fontWeight:900,color:NAVY}}>{m.v}</div>
                <div style={{fontSize:12,color:"#94A3B8",fontWeight:700}}>{m.l}</div>
              </div>
            ))}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8,marginTop:10}}>
            <div style={{flex:1,height:6,borderRadius:3,background:"#F1F5F9",overflow:"hidden"}}>
              <div style={{height:"100%",width:cpi.CPI+"%",background:cpi.gradeColor,borderRadius:3,transition:"width 0.6s ease"}}/>
            </div>
            <span style={{padding:"2px 8px",borderRadius:5,background:cpi.gradeBg,color:cpi.gradeColor,fontSize:13,fontWeight:800}}>{cpi.grade}</span>
          </div>
          <div style={{fontSize:12,color:"#94A3B8",marginTop:5}}>Tren: {cpi.trend==="naik"?"↑ Meningkat":cpi.trend==="turun"?"↓ Menurun":"→ Stabil"}</div>
        </>}
      </div>
    );
  };

  const noData=!cpiSemua;

  return(
    <div style={{padding:isMobile?"12px 14px":"20px 28px",overflowY:"auto",flex:1,background:"#F4F7FF"}}>
      {/* Sub-tab toggle */}
      <div style={{display:"flex",gap:4,background:"white",padding:"4px",borderRadius:12,border:"1px solid #E2E8F0",marginBottom:16,width:"fit-content"}}>
        {[["evaluasi","📊 Evaluasi Kinerja"],["penugasan","📋 Rekap Penugasan"]].map(([k,l])=>(
          <button key={k} onClick={()=>setMainTab(k)} style={{padding:"8px 16px",borderRadius:9,border:"none",background:mainTab===k?NAVY:"transparent",color:mainTab===k?"white":"#64748B",cursor:"pointer",fontSize:12,fontWeight:700,transition:"all 0.15s"}}>{l}</button>
        ))}
      </div>
      {mainTab==="penugasan"
        ?<RekapPenugasanBulanan events={events} user={user} isMobile={isMobile} allUsers={allUsers}/>
        :<>
      {/* Header */}
      <div style={{background:`linear-gradient(135deg,${NAVY},#1A2F50)`,borderRadius:16,padding:"20px",marginBottom:16,position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-20,right:-20,width:120,height:120,borderRadius:"50%",background:"rgba(201,168,76,0.08)"}}/>
        <div style={{color:GOLD,fontSize:13,fontWeight:800,letterSpacing:1.5,textTransform:"uppercase",marginBottom:4}}>Rekap Kinerja Tim</div>
        <div style={{color:"white",fontSize:isMobile?16:20,fontWeight:900,marginBottom:3}}>Evaluasi Kinerja Organisasi</div>
        <div style={{color:"rgba(255,255,255,0.55)",fontSize:13}}>
          Skor digabungkan dari seluruh personil · {cpiSemua?.records.length||0} kegiatan terevaluasi
        </div>
      </div>

      {/* Filter Periode */}
      <div style={{display:"flex",gap:4,background:"white",padding:"4px",borderRadius:10,border:"1px solid #E2E8F0",marginBottom:14,width:"fit-content"}}>
        {[["semua","Semua"],["bulan","30 Hari"],["triwulan","3 Bulan"],["semester","6 Bulan"]].map(([v,l])=>(
          <button key={v} onClick={()=>setFilterPeriod(v)} style={{padding:"5px 12px",borderRadius:8,border:"none",background:filterPeriod===v?NAVY:"transparent",color:filterPeriod===v?"white":"#64748B",cursor:"pointer",fontSize:13,fontWeight:700,transition:"all 0.15s"}}>{l}</button>
        ))}
      </div>

      {noData&&<div style={{textAlign:"center",padding:"60px 24px",background:"white",borderRadius:16}}>
        <div style={{fontSize:40,marginBottom:10}}>📊</div>
        <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>Belum ada data evaluasi</div>
        <div style={{fontSize:12,color:"#94A3B8",marginTop:4}}>Data akan muncul setelah personil mengisi evaluasi pasca kegiatan</div>
      </div>}

      {!noData&&<>
        {/* 3 CPI Card — Semua / Protokol / Komdok */}
        <div style={{display:"flex",gap:10,marginBottom:16,flexWrap:"wrap"}}>
          <CPICard label="Semua Tim" icon="🏛️" cpi={cpiSemua} active={activeTeam==="semua"} onClick={()=>setActiveTeam("semua")}/>
          <CPICard label="Tim Protokol" icon="🎗️" cpi={cpiProto} active={activeTeam==="Protokol"} onClick={()=>setActiveTeam("Protokol")}/>
          <CPICard label="Tim Komdok" icon="📸" cpi={cpiKomdok} active={activeTeam==="Komdok"} onClick={()=>setActiveTeam("Komdok")}/>
        </div>

        {cpiActive&&<>
          {/* Per kriteria: butirnya berbeda tiap tim, jadi hanya tampil bila satu tim dipilih. */}
          {activeTeam!=="semua"&&<div style={{background:"white",borderRadius:14,padding:"16px",marginBottom:14,border:"1px solid #E2E8F0"}}>
            <div style={{fontSize:13,fontWeight:800,color:NAVY,letterSpacing:1,textTransform:"uppercase",marginBottom:14}}>🎯 Skor Per Kriteria (Rata-rata Tertimbang Waktu)</div>
            {KRITERIA[activeTeam].map((k,i)=>{
              const s=cpiActive.kriteriaScores[i];
              const barColor=s>=80?"#059669":s>=60?"#2563EB":s>=40?"#D97706":"#DC2626";
              return(
                <div key={i} style={{marginBottom:11}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                    <span style={{fontSize:12,color:"#334155",fontWeight:600}}>{i+1}. {k}</span>
                    <span style={{fontSize:13,fontWeight:900,color:s==null?"#94A3B8":barColor}}>{s??"—"}</span>
                  </div>
                  <div style={{height:8,borderRadius:5,background:"#F1F5F9",overflow:"hidden"}}>
                    <div style={{height:"100%",width:(s||0)+"%",background:barColor,borderRadius:5,transition:"width 0.6s ease"}}/>
                  </div>
                </div>
              );
            })}
          </div>}

          {/* Riwayat per kegiatan */}
          <div style={{background:"white",borderRadius:14,overflow:"hidden",border:"1px solid #E2E8F0",marginBottom:14}}>
            <div style={{padding:"12px 16px",borderBottom:"1px solid #F1F5F9",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontSize:12,fontWeight:800,color:NAVY}}>📋 Riwayat Evaluasi Per Kegiatan</div>
              <div style={{fontSize:12,color:"#94A3B8"}}>{cpiActive.records.length} kegiatan · skor = rata-rata semua evaluator</div>
            </div>
            {[...cpiActive.records].reverse().map((r,i)=>{
              const s=Math.round(cpiActive.eventScores[cpiActive.records.length-1-i]);
              const c=s>=80?"#059669":s>=60?"#2563EB":s>=40?"#D97706":"#DC2626";
              const bg=s>=80?"#D1FAE5":s>=60?"#DBEAFE":s>=40?"#FEF3C7":"#FEE2E2";
              return(
                <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 16px",borderBottom:"1px solid #F8FAFC",background:i%2===0?"white":"#FAFBFF"}}>
                  <div style={{width:38,textAlign:"center",flexShrink:0,background:"#F8FAFC",borderRadius:9,padding:"5px 4px",border:"1px solid #E2E8F0"}}>
                    <div style={{fontSize:14,fontWeight:900,color:NAVY}}>{r.date.getDate()}</div>
                    <div style={{fontSize:12,color:"#94A3B8"}}>{r.date.toLocaleDateString("id-ID",{month:"short"})}</div>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:700,color:"#1E293B",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.eventName}</div>
                    <div style={{fontSize:12,color:"#94A3B8",marginTop:2}}>{r.tipe} · {r.evalCount} evaluator</div>
                  </div>
                  {!isMobile&&<div style={{width:64,flexShrink:0}}>
                    <Sparkline scores={[s]} color={c} w={50} h={20}/>
                  </div>}
                  <div style={{textAlign:"center",flexShrink:0}}>
                    <div style={{fontSize:17,fontWeight:900,color:c}}>{s}</div>
                    <div style={{padding:"1px 6px",borderRadius:4,background:bg,color:c,fontSize:12,fontWeight:800}}>{"/ 100"}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Metodologi */}
          <div style={{background:"white",borderRadius:12,padding:"14px 16px",border:"1px solid #E2E8F0"}}>
            <div style={{fontSize:13,fontWeight:800,color:NAVY,letterSpacing:1,textTransform:"uppercase",marginBottom:10}}>📐 Metodologi Skoring CPI</div>
            <div style={{fontSize:13,color:"#475569",lineHeight:1.8}}>
              <span style={{fontWeight:700,color:NAVY}}>CPI</span> = 0.60 × WPS + 0.25 × CS + 0.15 × Tren<br/>
              <span style={{color:"#94A3B8",fontSize:12}}>
                · Setiap kegiatan: skor dirata-rata dari semua personil yang mengisi evaluasi<br/>
                · Tim Protokol: jawaban sesuai = 100, tidak sesuai = 0; di luar kendali dan tidak berlaku tidak dihitung<br/>
                · <b>WPS</b>: Rata-rata tertimbang waktu (kegiatan terbaru bobot lebih tinggi, λ=0.08/bln)<br/>
                · <b>CS</b>: Konsistensi antar kegiatan — 100×(1−CV) di mana CV=σ/μ<br/>
                · <b>Tren</b>: Regresi linier skor kegiatan, dinormalisasi ke 0–100 (50=stabil)
              </span>
            </div>
            <div style={{display:"flex",gap:6,marginTop:10,flexWrap:"wrap"}}>
              {[["A","≥85","#065F46","#D1FAE5"],["B","≥70","#1D4ED8","#DBEAFE"],["C","≥55","#D97706","#FEF3C7"],["D","≥40","#B45309","#FEF9C3"],["E","<40","#991B1B","#FEE2E2"]].map(([g,r,c,bg])=>(
                <div key={g} style={{padding:"3px 10px",borderRadius:6,background:bg,color:c,fontSize:13,fontWeight:700,border:`1px solid ${c}22`}}>{g} {r}</div>
              ))}
            </div>
          </div>
        </>}
      </>}
      </>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// ── Komponen textarea isolasi agar typing tidak re-render seluruh dashboard ──
function RejectTextarea({evId,placeholder,rows,style,onCommit}){
  const[val,setVal]=useState("");
  // Sync nilai keluar ke parent hanya onBlur (bukan tiap keystroke)
  const commit=v=>onCommit(evId,v);
  return <textarea
    placeholder={placeholder}
    value={val}
    rows={rows||2}
    style={style}
    onChange={e=>setVal(e.target.value)}
    onBlur={e=>commit(e.target.value)}
  />;
}

// DASHBOARD KABAG — Antrian, Jadwal+Penugasan, Batal Tayang
// ═══════════════════════════════════════════════════════
function KabagDashboard({events, user, upd, showT, askConfirm, batalkanJadwal, pulihkanJadwal, isMobile}){
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";
  const [activeTab, setActiveTab] = useState("antrian");
  const [expandedId, setExpanded] = useState(null);
  // Tahan polling realtime selama kartu dibuka agar tidak ter-refresh saat dibaca
  useHoldRefresh(expandedId!=null);
  const [rejectTexts, setRT] = useState({});
  const [searchQ, setSearchQ] = useState("");
  // busyId: id event yang sedang diproses (cegah dobel klik Setujui & Publikasi)
  const [busyId, setBusyId] = useState(null);
  const now=new Date();
  const fmt=t=>new Date(t).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"});
  const fmtShort=t=>new Date(t).toLocaleDateString("id-ID",{day:"numeric",month:"short"});
  const getNamaByUsername=un=>loadUsers().find(u=>u.username===un)?.nama||un;

  const antrian=events.filter(e=>e.alur==="menunggu_kabag"&&!e.alurHapus).sort((a,b)=>urutAcara(a,b));
  const permintaanBatal=events.filter(e=>e.alurHapus==="menunggu_kabag");
  const usulanPerubahan=events.filter(e=>e.alurEdit==="menunggu_kabag").sort(bandingUsulan);
  // Usulan yang belum sampai ke meja Kabag — ditampilkan untuk DIPANTAU saja.
  // Tanpa ini, usulan yang masih di Kasubbag tidak meninggalkan jejak apa pun
  // di layar Kabag: jadwalnya tampak biasa saja, bertanda "disetujui".
  const usulanDiKasubbag=events.filter(e=>e.alurEdit==="menunggu_kasubbag").sort(bandingUsulan);
  const approved=events.filter(e=>e.alur==="disetujui").sort((a,b)=>urutAcara(a,b));

  // Pisah: mendatang (belum berlangsung) vs riwayat (sudah berlangsung).
  // Dibandingkan sebagai waktu sebenarnya: dulu tanggal+jam setempat dibandingkan
  // dengan jam UTC, sehingga acara yang sudah mulai sampai 8 jam lalu masih
  // terhitung "mendatang". Acara tanpa jam dianggap berlangsung sampai akhir hari.
  // Yang sedang berlangsung tetap di "Mendatang" sampai selesai.
  const selesai=e=>sudahSelesai(e,now);
  const upcoming=approved.filter(e=>!selesai(e));
  const riwayat=approved.filter(selesai).reverse();
  // Filter riwayat berdasarkan pencarian
  const riwayatFiltered=searchQ.trim()
    ?riwayat.filter(e=>String(e.namaAcara??"").toLowerCase().includes(searchQ.toLowerCase())||String(e.penyelenggara??"").toLowerCase().includes(searchQ.toLowerCase())||(e.tanggal||"").includes(searchQ))
    :riwayat;

  const tabs=[
    // `pendek`: label di HP, supaya kelima tab muat selebar layar tanpa terpotong.
    {key:"antrian",label:"Antrian",pendek:"Antrian",icon:"📋",badge:antrian.length},
    {key:"jadwal",label:"Jadwal Tayang",pendek:"Tayang",icon:"🗓️",badge:0},
    {key:"usulan",label:"Usulan Ubah",pendek:"Usulan",icon:"✏️",badge:usulanPerubahan.length},
    {key:"batal",label:"Batal Tayang",pendek:"Batal",icon:"🚫",badge:permintaanBatal.length},
    {key:"riwayat",label:"Riwayat Alur",pendek:"Riwayat",icon:"🕓",badge:0},
  ];

  const StatusChip=({alur})=>{
    const map={disetujui:{bg:"#D1FAE5",c:"#065F46",l:"Disetujui"},menunggu_kabag:{bg:"#FEF9C3",c:"#92400E",l:"Menunggu Kabag"},menunggu_kasubbag:{bg:"#DBEAFE",c:"#1E40AF",l:"Menunggu Kasubbag"},ditolak:{bg:"#FEE2E2",c:"#991B1B",l:"Ditolak"},draft:{bg:"#F1F5F9",c:"#475569",l:"Draft"}};
    const s=map[alur]||{bg:"#F1F5F9",c:"#475569",l:alur};
    return <span style={{background:s.bg,color:s.c,borderRadius:20,padding:"2px 9px",fontSize:12,fontWeight:800}}>{s.l}</span>;
  };

  const AntrianCard=({ev})=>{
    const exp=expandedId===ev.id;
    const [periksa,setPeriksa]=useState({siap:false,ringkasan:""});
    const ALUR_STEPS=[
      {key:"draft",            label:"Draft",    color:"#94A3B8"},
      {key:"menunggu_kasubbag",label:"Kasubbag", color:"#3B82F6"},
      {key:"menunggu_kabag",   label:"Kabag",    color:"#8B5CF6"},
      {key:"disetujui",        label:"Tayang",   color:"#10B981"},
    ];
    const alurIdx=ALUR_STEPS.findIndex(s=>s.key===ev.alur);
    return(
      <div style={{background:"white",borderRadius:14,marginBottom:10,overflow:"hidden",border:"1.5px solid #DBEAFE",boxShadow:"0 2px 10px rgba(10,22,40,0.07)"}}>
        <div style={{padding:"14px 16px",cursor:"pointer",display:"flex",gap:12,alignItems:"flex-start"}} onClick={()=>setExpanded(exp?null:ev.id)}>
          <div style={{width:46,textAlign:"center",background:"#EFF6FF",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
            <div style={{fontSize:17,fontWeight:900,color:NAVY}}>{ev.tanggal.slice(8)}</div>
            <div style={{fontSize:12,color:"#64748B"}}>{fmtShort(ev.tanggal).split(" ")[1]}</div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:800,color:"#0F172A",marginBottom:3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B"}}>🕐 {fmtJam(ev)} · {ev.penyelenggara||ev.lokasi||"—"}</div>
            <div style={{marginTop:5,marginBottom:4,display:"flex",flexWrap:"wrap",gap:6,alignItems:"center"}}><StatusChip alur={ev.alur}/><TujuanBadge ev={ev}/></div>
            <TandaUrgensi ev={ev}/>
          {/* Progress bar status workflow */}
          <div style={{display:"flex",alignItems:"center",marginTop:6,marginBottom:2}}>
            {ALUR_STEPS.map((s,i)=>{
              const done=i<=alurIdx;const active=i===alurIdx;
              return <React.Fragment key={s.key}>
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:1}}>
                  <div style={{width:active?9:6,height:active?9:6,borderRadius:"50%",
                    background:done?s.color:"#E2E8F0",
                    boxShadow:active?"0 0 0 2px "+s.color+"55":"none",transition:"all 0.2s"}}/>
                  <span style={{fontSize:10,color:done?s.color:"#64748B",fontWeight:active?800:500,whiteSpace:"nowrap"}}>{s.label}</span>
                </div>
                {i<ALUR_STEPS.length-1&&<div style={{flex:1,height:1.5,background:i<alurIdx?"#10B981":"#E2E8F0",margin:"0 2px 10px",minWidth:6,transition:"background 0.3s"}}/>}
              </React.Fragment>;
            })}
          </div>
            <div style={{fontSize:13,color:"#94A3B8",marginTop:2}}>Diajukan oleh: {getNamaByUsername(ev.submittedBy)}</div>
          </div>
          <span style={{fontSize:14,color:"#94A3B8",flexShrink:0}}>{exp?"▲":"▼"}</span>
        </div>
        {exp&&<div style={{borderTop:"1px solid #EFF6FF",padding:"12px 16px",background:"#FAFBFF"}}>
          {/* Detail event */}
          {[{l:"Tanggal",v:fmt(ev.tanggal)},{l:"Jam",v:fmtJamWita(ev)},{l:"Untuk",v:(ev.untukPimpinan||[]).map(x=>x==="walikota"?"Wali Kota":"Wakil Wali Kota").join(" & ")},{l:"Jenis",v:ev.jenisKegiatan},{l:"Penyelenggara",v:ev.penyelenggara},{l:"Lokasi",v:ev.lokasi},{l:"Pakaian",v:ev.pakaian},{l:"Narahubung",v:ev.kontak},{l:"No. Surat",v:ev.buktiUndangan},{l:"Catatan",v:ev.catatan}].filter(f=>f.v).map(f=>(
            <div key={f.l} style={{display:"flex",gap:8,marginBottom:5}}>
              <span style={{minWidth:90,fontSize:13,color:"#94A3B8",fontWeight:600}}>{f.l}</span>
              <span style={{fontSize:12,color:"#1E293B",flex:1}}>{f.v}</span>
            </div>
          ))}
          {/* Keterangan beserta istri */}
          {(ev.besertaIstriWK||ev.besertaIstriWWK)&&<div style={{display:"flex",gap:6,marginTop:4,marginBottom:6,flexWrap:"wrap"}}>
            {ev.besertaIstriWK&&<span title="Wali Kota hadir bersama istri" style={{fontSize:13,padding:"2px 8px",borderRadius:10,background:"#F1F5F9",border:"1px solid #CBD5E1",color:"#334155",fontWeight:600}}>Wali Kota beserta Istri</span>}
            {ev.besertaIstriWWK&&<span title="Wakil Wali Kota hadir bersama istri" style={{fontSize:13,padding:"2px 8px",borderRadius:10,background:"#F1F5F9",border:"1px solid #CBD5E1",color:"#334155",fontWeight:600}}>Wakil Wali Kota beserta Istri</span>}
          </div>}
          {/* Riwayat alur (audit) */}
          <div style={{marginTop:10,marginBottom:6}}><AuditTimeline ev={ev} compact/></div>
          <DaftarPeriksa ev={ev} tahap="kabag" events={events}
            onBerubah={v=>setPeriksa(p=>(p.siap===v.siap&&p.ringkasan===v.ringkasan)?p:v)}/>
          {/* Aksi */}
          <div style={{marginTop:12,display:"flex",flexDirection:"column",gap:8}}>
            <button disabled={busyId===ev.id||!periksa.siap} onClick={()=>askConfirm(
              "Setujui & Tayangkan ke Pimpinan?",
              "Jadwal '"+ev.namaAcara+"' akan langsung TAYANG di dashboard Wali Kota / Wakil. Ajudan menerima notifikasi aplikasi (dan WhatsApp bila acaranya hari ini/besok). Pastikan data sudah benar — Anda masih bisa menarik kembali dari tab 'Jadwal & Penugasan'.",
              ()=>{
                if(busyId===ev.id)return;setBusyId(ev.id);
                upd(ev.id,{alur:"disetujui",_periksa:periksa.ringkasan});showT("Jadwal disetujui & dipublikasi");
                sendPush({targetUser:ev.submittedBy,title:"✅ Jadwal Disetujui",body:ev.namaAcara+" sudah dipublikasi",url:"/",tag:"approved-"+ev.id});
                kabarLapangan(ev,"disetujui");
                setExpanded(null);
                setTimeout(()=>setBusyId(null),1500);
              },
              "Ya, Tayangkan Sekarang","#0D6B4F"
            )}
              style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:(busyId===ev.id||!periksa.siap)?"#94A3B8":NAVY,color:"white",cursor:busyId===ev.id?"default":"pointer",fontSize:13,fontWeight:800,opacity:busyId===ev.id?0.7:1}}>
              {busyId===ev.id?"Memproses…":periksa.siap?"✅ Setujui & Publikasi":"Lengkapi daftar periksa di atas"}
            </button>
            <div style={{borderRadius:10,overflow:"hidden",border:"1.5px solid #FECACA"}}>
              <RejectTextarea evId={ev.id} placeholder="Catatan penolakan..." rows={2}
                style={{width:"100%",padding:"9px 11px",border:"none",resize:"none",color:"#334155",background:"white",fontSize:12,boxSizing:"border-box"}}
                onCommit={(id,v)=>setRT(p=>({...p,[id]:v}))}/>
              <button onClick={()=>{if(!(rejectTexts[ev.id]||"").trim()){showT("Tulis alasan penolakan dulu","warn");return;}askConfirm("Tolak Jadwal?","Jadwal '"+ev.namaAcara+"' akan ditolak dan dikembalikan ke Admin RK dengan alasan di atas. Admin RK dapat memperbaiki dan mengajukan ulang.",()=>{const catatan=rejectTexts[ev.id]||"Perlu diperbaiki";upd(ev.id,{alur:"ditolak",catatanTolak:catatan,_requiresEdit:true});showT("Jadwal ditolak — dikembalikan ke Admin RK","warn");const u=loadUsers().find(x=>x.username===ev.submittedBy);if(u?.noWA)sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,event:"rejected",catatanTolak:catatan,submittedBy:getNamaByUsername(ev.submittedBy)});sendPush({targetUser:ev.submittedBy,title:"❌ Jadwal Ditolak Kabag",body:ev.namaAcara+": "+catatan,url:"/",tag:"rejected-"+ev.id});setExpanded(null);},"Ya, Tolak","#991B1B")}}
                style={{width:"100%",padding:"10px",border:"none",background:"#FEE2E2",color:"#991B1B",cursor:"pointer",fontSize:12,fontWeight:700}}>
                ❌ Tolak Jadwal
              </button>
            </div>
          </div>
        </div>}
      </div>
    );
  };

  const JadwalCard=({ev})=>{
    const exp=expandedId===ev.id;
    const personilList=(ev.personil||[]).map(un=>({un,nama:getNamaByUsername(un)}));
    const pctConfirm=[ev.statusWK,ev.statusWWK].filter(Boolean).length;
    return(
      <div style={{background:"white",borderRadius:14,marginBottom:10,overflow:"hidden",border:"1.5px solid #D1FAE5",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
        <div style={{padding:"13px 16px",cursor:"pointer",display:"flex",gap:12,alignItems:"flex-start"}} onClick={()=>setExpanded(exp?null:ev.id)}>
          <div style={{width:46,textAlign:"center",background:"#ECFDF5",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
            <div style={{fontSize:17,fontWeight:900,color:GREEN}}>{ev.tanggal.slice(8)}</div>
            <div style={{fontSize:12,color:"#64748B"}}>{fmtShort(ev.tanggal).split(" ")[1]}</div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:800,color:"#0F172A",marginBottom:3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B"}}>🕐 {fmtJam(ev)} · {ev.penyelenggara||"—"}</div>
            <div style={{marginTop:3}}><TujuanBadge ev={ev}/></div>
            <div style={{fontSize:13,color:"#94A3B8",marginTop:2}}>
              👥 {personilList.length>0?personilList.map(p=>p.nama).join(", "):"Belum ada personil"}
            </div>
          </div>
          <span style={{fontSize:14,color:"#94A3B8",flexShrink:0}}>{exp?"▲":"▼"}</span>
        </div>
        {exp&&<div style={{borderTop:"1px solid #ECFDF5",padding:"12px 16px",background:"#FAFFFC"}}>
          {/* Penugasan detail */}
          {personilList.length>0&&<div style={{marginBottom:12}}>
            <div style={{fontSize:13,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>Personil Bertugas</div>
            {personilList.map(p=>(
              <div key={p.un} style={{display:"flex",gap:8,alignItems:"center",padding:"7px 10px",background:"white",borderRadius:9,marginBottom:5,border:"1px solid #E2E8F0"}}>
                <div style={{width:28,height:28,borderRadius:8,background:"#EFF6FF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:NAVY,flexShrink:0}}>{p.nama.slice(0,1)}</div>
                <div>
                  <div style={{fontSize:12,fontWeight:700,color:"#1E293B"}}>{p.nama}</div>
                  <div style={{fontSize:12,color:"#94A3B8"}}>{loadUsers().find(u=>u.username===p.un)?.role?.replace("_"," ")||""}</div>
                </div>
              </div>
            ))}
          </div>}
          {personilList.length===0&&<div style={{background:"#FFF7ED",borderRadius:9,padding:"10px 12px",marginBottom:12,fontSize:12,color:"#92400E",fontWeight:600}}>⚠️ Belum ada personil yang ditugaskan</div>}
          {/* Catatan penolakan pembatalan */}
          {ev.alurHapus&&<div style={{background:"#FFF1F2",borderRadius:9,padding:"10px 12px",marginBottom:12,fontSize:12,color:"#B91C1C",fontWeight:600}}>🚫 Ada permintaan batal tayang dari staf — lihat tab Batal Tayang</div>}
          {/* Kabag: batalkan tayang (setelah disetujui) */}
          {ev.alur==="disetujui"&&!ev.alurHapus&&<>
            <div style={{display:"flex",alignItems:"center",gap:8,margin:"8px 0 6px"}}>
              <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
              <span style={{fontSize:12,color:"#94A3B8",fontWeight:600}}>tindakan koreksi</span>
              <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
            </div>
            <div style={{borderRadius:10,overflow:"hidden",border:"1.5px solid #FCD34D",background:"#FFFBEB"}}>
              <div style={{padding:"8px 11px",fontSize:13,color:"#92400E",fontWeight:600}}>
                ⚠️ Tarik jadwal dari publikasi dan kembalikan ke Kasubbag untuk diperbaiki
              </div>
              <RejectTextarea evId={ev.id+"_recall"} placeholder="Alasan penarikan (wajib)..." rows={2}
                style={{width:"100%",padding:"8px 11px",border:"none",borderTop:"1px solid #FCD34D",resize:"none",fontSize:12,boxSizing:"border-box",color:"#334155",background:"white"}}
                onCommit={(id,v)=>setRT(p=>({...p,[id]:v}))}/>
              <button onClick={()=>{
                if(!(rejectTexts[ev.id+"_recall"]||"").trim()){showT("Tulis alasan penarikan dulu","warn");return;}
                askConfirm(
                  "Tarik dari Publikasi?",
                  "Jadwal '"+ev.namaAcara+"' akan DITARIK dari dashboard Pimpinan & Ajudan, lalu dikembalikan ke Kasubbag untuk diperbaiki. Jadwal TIDAK dihapus — bisa diajukan ulang setelah revisi.",
                  ()=>{
                    upd(ev.id,{alur:"menunggu_kasubbag",catatanKabag:rejectTexts[ev.id+"_recall"]||"Perlu perbaikan",_kabagRecall:true,alurEdit:null,usulanEdit:null,alasanEdit:""});
                    showT("Jadwal ditarik — dikembalikan ke Kasubbag","warn");
                    // Notifikasi kasubbag
                    kabarDitarik(ev,rejectTexts[ev.id+"_recall"]||"");
                    setExpanded(null);
                  },"Ya, Tarik","#D97706"
                );
              }} style={{width:"100%",padding:"10px",border:"none",background:"#FEF3C7",color:"#92400E",cursor:"pointer",fontSize:12,fontWeight:700}}>
                ↩ Tarik dari Publikasi
              </button>
            </div>
          </>}
        </div>}
      </div>
    );
  };

  return(
    <div style={{flex:1,overflowY:"auto",background:"#F4F7FF"}}>
      {/* Header */}
      <div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1B3360 100%)",padding:isMobile?"16px 16px 20px":"22px 28px 26px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-20,right:-20,width:100,height:100,borderRadius:"50%",background:"rgba(201,168,76,0.08)"}}/>
        <div style={{color:"rgba(255,255,255,0.55)",fontSize:13,marginBottom:2}}>Dashboard</div>
        <div style={{color:"white",fontSize:isMobile?17:21,fontWeight:900,marginBottom:3}}>{user?.nama||"Kepala Bagian"}</div>
        <div style={{color:GOLD,fontSize:13,fontWeight:600}}>{antrian.length} menunggu persetujuan · {upcoming.length} jadwal mendatang</div>
      </div>

      {/* Sub-tab */}
      {/* HP: lima kolom sama lebar, ikon di atas label pendek — dulu label
          terlipat dua baris dan tab "Riwayat Alur" terpotong di tepi kanan. */}
      <div style={{background:"white",display:"flex",borderBottom:"1px solid #E2E8F0",padding:isMobile?"0 4px":"0 12px",flexShrink:0}}>
        {tabs.map(t=>{
          const aktif=activeTab===t.key;
          const badge=t.badge>0&&<span style={{background:"#EF4444",color:"white",borderRadius:9,minWidth:17,height:17,padding:"0 4px",boxSizing:"border-box",display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900}}>{t.badge}</span>;
          return isMobile
            ?<button key={t.key} onClick={()=>setActiveTab(t.key)} aria-label={t.label} style={{flex:"1 1 0",minWidth:0,padding:"9px 2px 8px",border:"none",background:"none",borderBottom:"2.5px solid "+(aktif?NAVY:"transparent"),color:aktif?NAVY:"#94A3B8",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3,transition:"all 0.15s"}}>
              <span style={{position:"relative",fontSize:18,lineHeight:1}}>
                {t.icon}
                {badge&&<span style={{position:"absolute",top:-6,left:"100%",marginLeft:-6}}>{badge}</span>}
              </span>
              <span style={{fontSize:12,fontWeight:aktif?800:600,whiteSpace:"nowrap"}}>{t.pendek}</span>
            </button>
            :<button key={t.key} onClick={()=>setActiveTab(t.key)} style={{flex:1,padding:"12px 6px",border:"none",background:"none",borderBottom:"2.5px solid "+(aktif?NAVY:"transparent"),color:aktif?NAVY:"#94A3B8",cursor:"pointer",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:5,transition:"all 0.15s",whiteSpace:"nowrap"}}>
              <span>{t.icon}</span>
              <span>{t.label}</span>
              {badge}
            </button>;
        })}
      </div>

      <div style={{padding:isMobile?"12px 14px":"18px 24px"}}>
        {/* TAB ANTRIAN */}
        {activeTab==="antrian"&&<>
          <PintasanNaskah/>
          {antrian.length===0
            ?<div style={{textAlign:"center",padding:"48px 20px",color:"#94A3B8"}}>
              <div style={{fontSize:40,marginBottom:10}}>✅</div>
              <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>Tidak ada jadwal dalam antrian</div>
            </div>
            :antrian.map(ev=><AntrianCard key={ev.id} ev={ev}/>)}
        </>}

        {/* TAB JADWAL TAYANG */}
        {activeTab==="jadwal"&&<>
          {/* Alert agenda berdekatan */}
          {(()=>{const _pr=getOverlappingPairs(upcoming);if(!_pr.length)return null;return(
            <div style={{background:"#FEF2F2",border:"1.5px solid #FECACA",borderRadius:12,padding:"12px 14px",marginBottom:12}}>
              <div style={{display:"flex",gap:8,alignItems:"flex-start"}}>
                <span style={{fontSize:18,flexShrink:0}}>⚡</span>
                <div style={{flex:1}}>
                  <div style={{fontSize:12,fontWeight:700,color:"#991B1B",marginBottom:5}}>{_pr.length} pasang agenda berdekatan</div>
                  {_pr.map((p,i)=>(
                    <div key={i} style={{background:"white",borderRadius:7,padding:"6px 9px",marginBottom:4,border:"1px solid #FECACA",fontSize:13,color:"#374151"}}>
                      <span style={{fontWeight:800,color:"#991B1B"}}>{jamLayar(p.a)}</span> {p.a.namaAcara}
                      <span style={{color:"#9CA3AF",margin:"0 5px"}}>↔</span>
                      <span style={{fontWeight:800,color:"#991B1B"}}>{jamLayar(p.b)}</span> {p.b.namaAcara}
                      <span style={{color:"#9CA3AF",marginLeft:6,fontSize:12}}>({p.diff} mnt)</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>);})()}

          {/* ── BAGIAN 1: MENDATANG — semua ditampilkan, tombol batalkan langsung kelihatan ── */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
            <div style={{fontSize:13,fontWeight:800,color:NAVY,letterSpacing:1.2,textTransform:"uppercase"}}>
              📅 Mendatang ({upcoming.length})
            </div>
            <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
            <span style={{fontSize:12,color:"#94A3B8",fontWeight:600}}>Semua bisa dibatalkan</span>
          </div>
          {upcoming.length===0
            ?<div style={{background:"#F0FDF4",borderRadius:10,padding:"12px 14px",marginBottom:16,fontSize:12,color:"#065F46",fontWeight:600,textAlign:"center"}}>✅ Tidak ada agenda mendatang</div>
            :<div style={{marginBottom:20}}>
              {upcoming.map(ev=>{
                const exp=expandedId===ev.id;
                const personilList=(ev.personil||[]).map(un=>({un,nama:getNamaByUsername(un)}));
                return(
                  <div key={ev.id} style={{background:"white",borderRadius:14,marginBottom:10,overflow:"hidden",border:"1.5px solid #D1FAE5",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                    {/* Header kartu — clickable */}
                    <div style={{padding:"13px 16px",cursor:"pointer",display:"flex",gap:12,alignItems:"flex-start"}} onClick={()=>setExpanded(exp?null:ev.id)}>
                      <div style={{width:46,textAlign:"center",background:"#ECFDF5",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
                        <div style={{fontSize:17,fontWeight:900,color:GREEN}}>{ev.tanggal.slice(8)}</div>
                        <div style={{fontSize:12,color:"#64748B"}}>{fmtShort(ev.tanggal).split(" ")[1]}</div>
                      </div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:800,color:"#0F172A",marginBottom:3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                        <div style={{fontSize:13,color:"#64748B"}}>🕐 {fmtJam(ev)} · {ev.penyelenggara||"—"}</div>
                        <div style={{marginTop:3}}><TujuanBadge ev={ev}/></div>
                        <div style={{fontSize:13,color:personilList.length>0?"#065F46":"#D97706",marginTop:2,fontWeight:600}}>
                          {personilList.length>0?"👥 "+personilList.map(p=>p.nama).join(", "):"⚠️ Belum ada personil"}
                        </div>
                        <TandaTerusan ev={ev}/>
                      </div>
                      <span style={{fontSize:14,color:"#94A3B8",flexShrink:0}}>{exp?"▲":"▼"}</span>
                    </div>
                    {/* Tombol batalkan — SELALU TERLIHAT tanpa perlu expand */}
                    {!ev.alurHapus&&<div style={{padding:"0 16px 12px",display:"flex",gap:8,alignItems:"flex-start",flexWrap:"wrap"}}>
                      <RejectTextarea evId={ev.id+"_recall"} placeholder="Alasan batalkan tayang (wajib)..." rows={1}
                        style={{flex:1,minWidth:160,padding:"7px 10px",borderRadius:8,border:"1.5px solid #FCD34D",resize:"none",fontSize:13,boxSizing:"border-box",color:"#334155",background:"#FFFBEB"}}
                        onCommit={(id,v)=>setRT(p=>({...p,[id]:v}))}/>
                      <button onClick={()=>{
                        if(!(rejectTexts[ev.id+"_recall"]||"").trim()){showT("Tulis alasan penarikan dulu","warn");return;}
                        askConfirm("Tarik dari Publikasi?","Jadwal '"+ev.namaAcara+"' akan DITARIK dari dashboard Pimpinan & Ajudan, lalu dikembalikan ke Kasubbag untuk diperbaiki. Jadwal TIDAK dihapus.",()=>{
                          upd(ev.id,{alur:"menunggu_kasubbag",catatanKabag:rejectTexts[ev.id+"_recall"]||"Perlu perbaikan",_kabagRecall:true,alurEdit:null,usulanEdit:null,alasanEdit:""});
                          showT("Jadwal ditarik — dikembalikan ke Kasubbag","warn");
                          kabarDitarik(ev,rejectTexts[ev.id+"_recall"]||"");
                          setExpanded(null);
                        },"Ya, Tarik","#D97706");
                      }} style={{flexShrink:0,padding:"7px 12px",borderRadius:8,border:"none",background:"#F59E0B",color:"white",cursor:"pointer",fontSize:13,fontWeight:700,whiteSpace:"nowrap"}}>
                        ↩ Tarik dari Publikasi
                      </button>
                    </div>}
                    {ev.alurHapus&&<div style={{padding:"0 16px 12px",fontSize:13,color:"#B91C1C",fontWeight:600}}>🚫 Ada permintaan batal dari staf</div>}
                    {/* Detail expand */}
                    {exp&&<div style={{borderTop:"1px solid #ECFDF5",padding:"12px 16px",background:"#FAFFFC"}}>
                      {[{l:"Tanggal",v:fmt(ev.tanggal)},{l:"Penyelenggara",v:ev.penyelenggara},{l:"Lokasi",v:ev.lokasi},{l:"Pakaian",v:ev.pakaian},{l:"Catatan",v:ev.catatan}].filter(f=>f.v).map(f=>(
                        <div key={f.l} style={{display:"flex",gap:8,marginBottom:5}}>
                          <span style={{minWidth:90,fontSize:13,color:"#94A3B8",fontWeight:600}}>{f.l}</span>
                          <span style={{fontSize:12,color:"#1E293B",flex:1}}>{f.v}</span>
                        </div>
                      ))}
                      {personilList.length>0&&<div style={{marginTop:8}}>
                        <div style={{fontSize:13,fontWeight:700,color:"#475569",marginBottom:6}}>Personil:</div>
                        {personilList.map(p=><div key={p.un} style={{fontSize:12,color:"#334155",padding:"4px 0"}}>• {p.nama}</div>)}
                      </div>}
                    </div>}
                  </div>
                );
              })}
            </div>
          }

          {/* ── BAGIAN 2: RIWAYAT — bisa dicari ── */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
            <div style={{fontSize:13,fontWeight:800,color:"#64748B",letterSpacing:1.2,textTransform:"uppercase"}}>
              📁 Riwayat ({riwayat.length})
            </div>
            <div style={{flex:1,height:1,background:"#E2E8F0"}}/>
          </div>
          {/* Search riwayat */}
          <div style={{position:"relative",marginBottom:12}}>
            <span style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",fontSize:14,color:"#94A3B8"}}>🔍</span>
            <input
              value={searchQ}
              onChange={e=>setSearchQ(e.target.value)}
              placeholder="Cari nama acara, penyelenggara, tanggal..."
              style={{width:"100%",padding:"9px 11px 9px 34px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:12,color:"#334155",background:"white",boxSizing:"border-box",outline:"none"}}
            />
            {searchQ&&<button onClick={()=>setSearchQ("")}
              style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:"#94A3B8",fontSize:14}}>✕</button>}
          </div>
          {searchQ&&<div style={{fontSize:13,color:"#1D4ED8",fontWeight:600,marginBottom:8}}>
            Menampilkan {riwayatFiltered.length} dari {riwayat.length} riwayat
          </div>}
          {riwayatFiltered.length===0
            ?<div style={{textAlign:"center",padding:"24px",color:"#94A3B8",fontSize:12}}>
              {searchQ?"Tidak ada hasil untuk '"+searchQ+"'":"Belum ada riwayat agenda"}
            </div>
            :<div>
              {riwayatFiltered.map(ev=><JadwalCard key={ev.id} ev={ev}/>)}
            </div>
          }
        </>}

        {/* TAB USULAN UBAH — perubahan jadwal terbit yang diajukan Admin RK */}
        {activeTab==="usulan"&&<>
          <div style={{background:"#EFF6FF",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1.5px solid #BFDBFE",fontSize:12,color:"#1D4ED8",fontWeight:600,lineHeight:1.6}}>
            ✏️ Usulan perubahan jadwal yang sudah terbit, diajukan Admin RK dan sudah ditinjau Kasubbag Protokol. Selama menunggu keputusan Anda, jadwal tetap tayang dengan data lama.
          </div>
          {usulanPerubahan.length===0
            ?<div style={{textAlign:"center",padding:"40px 20px",color:"#94A3B8"}}><div style={{fontSize:36,marginBottom:8}}>✅</div><div style={{fontSize:13,fontWeight:600}}>
              {usulanDiKasubbag.length>0?"Belum ada usulan yang menunggu keputusan Anda":"Tidak ada usulan perubahan"}
            </div></div>
            :usulanPerubahan.map(ev=>(
              <div key={ev.id} style={{background:"white",borderRadius:14,marginBottom:10,border:"2px solid #BFDBFE",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                <div style={{background:"#EFF6FF",padding:"10px 14px",borderBottom:"1px solid #BFDBFE"}}>
                  <div style={{fontSize:13,fontWeight:800,color:"#1D4ED8"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                  <div style={{fontSize:13,color:"#64748B",marginTop:2}}>🕐 {fmtJam(ev)} · 📅 {fmt(ev.tanggal)}</div>
                  <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>Diusulkan oleh: {getNamaByUsername(ev.usulanEditOleh||ev.submittedBy)}</div>
                  <UmurUsulan ev={ev}/><TandaUrgensi ev={ev} jenis="usulan"/>
                </div>
                <div style={{padding:"12px 14px"}}>
                  <UsulanEditKabag ev={ev} upd={upd} showT={showT} askConfirm={askConfirm} rejectTexts={rejectTexts} setRT={setRT} user={user}/>
                </div>
              </div>
            ))}

          {/* ── Pantau: usulan yang belum sampai ke meja Kabag ── */}
          {usulanDiKasubbag.length>0&&<>
            <div style={{fontSize:13,fontWeight:800,color:"#475569",marginTop:usulanPerubahan.length?20:4,marginBottom:4}}>
              👁️ Masih di Kasubbag Protokol ({usulanDiKasubbag.length})
            </div>
            <div style={{fontSize:12,color:"#94A3B8",marginBottom:10,lineHeight:1.55}}>
              Ditampilkan agar Anda mengetahui apa yang sedang berjalan. <b>Belum dapat diputus</b> —
              keputusan Anda tersedia setelah Kasubbag Protokol meneruskannya.
            </div>
            {usulanDiKasubbag.map(ev=>
              <UsulanPantau key={"p"+ev.id} ev={ev} labelTahap={"tinjauan "+sebutKasubbagProtokol()}/>
            )}
          </>}
        </>}

        {/* TAB BATAL TAYANG */}
        {activeTab==="batal"&&<>
          <div style={{background:"#FFF1F2",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1.5px solid #FECDD3",fontSize:12,color:"#B91C1C",fontWeight:600}}>
            🚫 Berikut adalah jadwal yang diminta untuk dibatalkan tayangnya. Setujui untuk menariknya (datanya tetap tersimpan di arsip), atau tolak untuk mempertahankan.
          </div>
          {permintaanBatal.length===0
            ?<div style={{textAlign:"center",padding:"40px 20px",color:"#94A3B8"}}><div style={{fontSize:36,marginBottom:8}}>✅</div><div style={{fontSize:13,fontWeight:600}}>Tidak ada permintaan batal tayang</div></div>
            :permintaanBatal.map(ev=>(
              <div key={ev.id} style={{background:"white",borderRadius:14,marginBottom:10,border:"2px solid #FECDD3",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                <div style={{background:"#FFF1F2",padding:"10px 14px",borderBottom:"1px solid #FECDD3"}}>
                  <div style={{fontSize:13,fontWeight:800,color:"#B91C1C"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                  <div style={{fontSize:13,color:"#64748B",marginTop:2}}>🕐 {fmtJam(ev)} · 📅 {fmt(ev.tanggal)}</div>
                  <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>Diajukan oleh: {getNamaByUsername(ev.alurHapusOleh||ev.submittedBy)}</div>
                  <div style={{fontSize:13,color:"#7F1D1D",marginTop:4,lineHeight:1.5}}><b>Alasan:</b> {ev.alasanHapus||"tidak dicantumkan"}</div>
                  <TandaUrgensi ev={ev} jenis="batal"/>
                </div>
                <div style={{padding:"12px 14px",display:"flex",gap:8}}>
                  <button onClick={()=>askConfirm("Setujui Pembatalan?","Jadwal '"+ev.namaAcara+"' ditarik dari semua layar dan kalender, dan pihak terkait diberi tahu. Datanya tetap tersimpan di arsip jadwal dibatalkan.",()=>{kabarDibatalkan(ev);batalkanJadwal(ev.id);showT("Jadwal dibatalkan & diarsipkan","warn");},"Setujui Pembatalan","#DC2626")}
                    style={{flex:1,padding:"10px",borderRadius:10,border:"none",background:"#B91C1C",color:"white",cursor:"pointer",fontSize:12,fontWeight:700}}>
                    🚫 Setujui Pembatalan
                  </button>
                  <button onClick={()=>{upd(ev.id,{alurHapus:null,alasanHapus:"",alurHapusOleh:null});const _p=ev.alurHapusOleh||ev.submittedBy;if(_p)sendPush({targetUser:_p,title:"↩ Permintaan Pembatalan Ditolak",body:ev.namaAcara+" tetap tayang",url:"/",tag:"batal-tolak-"+ev.id});showT("Permintaan batal ditolak");}}
                    style={{flex:1,padding:"10px",borderRadius:10,border:"1.5px solid #94A3B8",background:"white",color:"#334155",cursor:"pointer",fontSize:12,fontWeight:700}}>
                    ↩ Tolak, Pertahankan
                  </button>
                </div>
              </div>
            ))}
          <ArsipBatal muat={dbLoadArsipBatal} pulih={pulihkanJadwal} nama={getNamaByUsername} Riwayat={AuditTimeline}/>
        </>}

        {/* TAB RIWAYAT ALUR */}
        {activeTab==="riwayat"&&<KabagRiwayatTab events={events} user={user}/>}
      </div>
    </div>
  );
}

// Inline Riwayat Alur (sub-tab Kabag dashboard) — embedded mode
function KabagRiwayatTab({events,user}){
  return <AuditPage events={events} user={user} role="kabag" isMobile={true} embedded={true}/>;
}

// ═══════════════════════════════════════════════════════
// DASHBOARD KASUBBAG — Antrian + Penugasan Staf Hierarki
// ═══════════════════════════════════════════════════════
function KasubbagDashboard({events, user, upd, showT, askConfirm, isMobile, onPenugasan}){
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";
  const role=peranEfektif(user);   // ikut berlaku bagi PLH
  // Peran asli ikut dihitung: Kasubbag Protokol yang menjadi PLH Komdokpim
  // membuka dasbor ini lewat tab Antrian peran aslinya.
  const isProto=role==="kasubbag_protokol"||punyaPeran(user,"kasubbag_protokol");
  const [activeTab, setActiveTab] = useState("antrian");
  const [expandedId, setExpanded] = useState(null);
  // Tahan polling realtime selama kartu dibuka agar tidak ter-refresh saat dibaca
  useHoldRefresh(expandedId!=null);
  const [rejectTexts, setRT] = useState({});
  const [cabutTarget, setCabutTarget] = useState(null); // {evId, un, nama}
  useTombolKembali(()=>setCabutTarget(null),!!cabutTarget);
  const [alasanCabut, setAlasanCabut] = useState("");
  // LocalRejectTA — textarea terisolasi agar tidak re-render list saat mengetik
  function LocalRejectTA({evId, onCommit}){
    const[v,setV]=useState(rejectTexts[evId]||"");
    React.useEffect(()=>{setV(rejectTexts[evId]||"");},[evId]);
    return <textarea placeholder="Catatan penolakan (wajib diisi untuk kembalikan)..." value={v} rows={2}
      style={{width:"100%",padding:"9px 11px",border:"none",resize:"none",fontSize:12,boxSizing:"border-box",color:"#334155"}}
      onChange={e=>setV(e.target.value)} onBlur={e=>onCommit(evId,e.target.value)}/>;
  }
  const fmt=t=>new Date(t).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"});
  const fmtShort=t=>new Date(t).toLocaleDateString("id-ID",{day:"numeric",month:"short"});
  const getNamaByUsername=un=>loadUsers().find(u=>u.username===un)?.nama||un;

  // Hierarki staf sesuai kasubbag
  const stafBawahan=React.useMemo(()=>{
    const allUsers=loadUsers();
    // Mode Bagian Umum: Kasubbag gabungan membawahi staf protokol dan Timkom.
    const gabung=samaPeran(role,"kasubbag_komdokpim")&&isProto;
    if(isProto)return allUsers.filter(u=>[...PERAN_PETUGAS,"admin_rk",...(gabung?["timkom"]:[])].includes(u.role));
    return allUsers.filter(u=>u.role==="timkom");
  },[role]);

  const antrian=events.filter(e=>e.alur==="menunggu_kasubbag"&&!e.alurHapus).sort((a,b)=>urutAcara(a,b));
  // Usulan perubahan jadwal terbit — hanya ditinjau Kasubbag Protokol
  const usulanUbah=isProto?events.filter(e=>e.alurEdit==="menunggu_kasubbag").sort(bandingUsulan):[];
  // Permintaan batal tayang tahap Kasubbag. Dulu tidak punya tempat di dasbor ini,
  // padahal ikut dihitung pada angka antrean tab Antrian.
  const permintaanBatal=events.filter(e=>e.alurHapus==="menunggu_kasubbag").sort((a,b)=>urutAcara(a,b));
  const approved=events.filter(e=>e.alur==="disetujui").sort((a,b)=>urutAcara(a,b));

  // Penugasan per staf
  const penugasanPerStaf=React.useMemo(()=>{
    return stafBawahan.map(staf=>{
      const tugasan=approved.filter(e=>(e.personil||[]).includes(staf.username));
      return {...staf,tugasan};
    });
  },[stafBawahan,approved]);

  const tabs=[
    {key:"antrian",label:"Antrian",icon:"📋",badge:antrian.length},
    ...(isProto?[{key:"usulan",label:"Usulan Ubah",icon:"✏️",badge:usulanUbah.length}]:[]),
    {key:"batal",label:"Batal Tayang",icon:"🚫",badge:permintaanBatal.length},
    {key:"jadwal",label:"Jadwal",icon:"🗓️",badge:0},
    {key:"personil",label:"Personil",icon:"👥",badge:0},
    {key:"riwayat",label:"Riwayat Alur",icon:"🕓",badge:0},
  ];

  const AntrianCard=({ev})=>{
    const exp=expandedId===ev.id;
    const [periksa,setPeriksa]=useState({siap:false,ringkasan:""});
    return(
      <div style={{background:"white",borderRadius:14,marginBottom:10,overflow:"hidden",border:"1.5px solid #DBEAFE",boxShadow:"0 2px 8px rgba(10,22,40,0.06)"}}>
        <div style={{padding:"13px 16px",cursor:"pointer",display:"flex",gap:12,alignItems:"flex-start"}} onClick={()=>setExpanded(exp?null:ev.id)}>
          <div style={{width:46,textAlign:"center",background:"#EFF6FF",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
            <div style={{fontSize:17,fontWeight:900,color:NAVY}}>{ev.tanggal.slice(8)}</div>
            <div style={{fontSize:12,color:"#64748B"}}>{fmtShort(ev.tanggal).split(" ")[1]}</div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:800,color:"#0F172A",marginBottom:3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B"}}>🕐 {fmtJam(ev)} · {ev.penyelenggara||ev.lokasi||"—"}</div>
            <div style={{fontSize:13,color:"#94A3B8",marginTop:2}}>Diajukan: {getNamaByUsername(ev.submittedBy)}</div>
            <TandaUrgensi ev={ev}/>
          </div>
          <span style={{fontSize:14,color:"#94A3B8",flexShrink:0}}>{exp?"▲":"▼"}</span>
        </div>
        {exp&&<div style={{borderTop:"1px solid #EFF6FF",padding:"12px 16px",background:"#FAFBFF"}}>
          {/* Rincian lengkap. Sebelumnya layar ini — yang justru layar bawaan
              Kasubbag dan tempat keputusan diambil — hanya menampilkan nama,
              jam, dan penyelenggara. Pakaian, narahubung, nomor surat, tujuan
              undangan, dan BERKAS UNDANGANNYA sendiri tidak terlihat sama
              sekali, sehingga persetujuan diberikan tanpa dasar yang utuh. */}
          <div style={{marginBottom:10}}>
            {[{l:"Tanggal",v:fmt(ev.tanggal)},
              {l:"Jam",v:fmtJamWita(ev)},
              {l:"Untuk",v:(ev.untukPimpinan||[]).map(x=>x==="walikota"?"Wali Kota":"Wakil Wali Kota").join(" & ")},
              {l:"Jenis",v:ev.jenisKegiatan},
              {l:"Penyelenggara",v:ev.penyelenggara},
              {l:"Lokasi",v:ev.lokasi},
              {l:"Pakaian",v:ev.pakaian},
              {l:"Narahubung",v:ev.kontak},
              {l:"No. Surat",v:ev.buktiUndangan},
              {l:"Catatan",v:ev.catatan}].filter(f=>f.v).map(f=>(
              <div key={f.l} style={{display:"flex",gap:8,marginBottom:5}}>
                <span style={{minWidth:96,fontSize:12.5,color:"#94A3B8",fontWeight:600,flexShrink:0}}>{f.l}</span>
                <span style={{fontSize:12.5,color:"#1E293B",flex:1,minWidth:0,overflowWrap:"anywhere"}}>{f.v}</span>
              </div>
            ))}
          </div>

          {ev._kabagRecall&&<div style={{background:"#FEF2F2",border:"1.5px solid #FECACA",borderRadius:9,padding:"9px 12px",marginBottom:10,fontSize:12,color:"#991B1B",fontWeight:600}}>
  ↩ Jadwal ini ditarik Kabag — periksa, edit, atau ajukan ulang
  {ev.catatanKabag&&<div style={{marginTop:6,padding:"6px 10px",background:"white",borderRadius:7,border:"1px solid #FECACA",fontSize:12,color:"#7C2D12",fontWeight:500,lineHeight:1.5}}>
    <div style={{fontWeight:700,marginBottom:2}}>📝 Alasan Kabag menarik (perlu ditindaklanjuti):</div>{ev.catatanKabag}
  </div>}
</div>}
          {/* Riwayat alur (audit) */}
          <div style={{marginTop:8,marginBottom:10}}><AuditTimeline ev={ev} compact/></div>
          {bolehMemutus(user,ev)&&<DaftarPeriksa ev={ev} tahap="kasubbag" events={events}
            onBerubah={v=>setPeriksa(p=>(p.siap===v.siap&&p.ringkasan===v.ringkasan)?p:v)}/>}
          {!bolehMemutus(user,ev)?<div style={{background:"#FFFBEB",border:"1.5px solid #FCD34D",borderRadius:9,padding:"10px 13px",fontSize:12,color:"#78350F",lineHeight:1.6}}>
            🛡️ Jadwal ini Anda sendiri yang mengajukan. Selama bertindak sebagai PLH, pengajuan dan pemeriksaan tidak boleh berada pada satu orang. Mintakan kepada Kabag — beliau dapat mengambil alih tahap ini.
          </div>:
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <button disabled={!periksa.siap} onClick={()=>askConfirm(
              "Verifikasi & Teruskan ke Kabag?",
              "Jadwal '"+ev.namaAcara+"' akan diteruskan ke "+kabagSingkat()+" untuk persetujuan akhir. Pastikan dokumen undangan, lokasi, dan pakaian sudah benar.",
              ()=>{
                upd(ev.id,{alur:"menunggu_kabag",_kabagRecall:false,_periksa:periksa.ringkasan});showT("Diteruskan ke Kabag ✓","ok");
                loadUsers().filter(u=>u.role==="kabag"&&u.noWA).forEach(u=>sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,lokasi:ev.lokasi,event:"kasubbag_approve"}));
                sendPush({targetRole:"kabag",title:"✅ Menunggu Persetujuan Anda",body:ev.namaAcara+" — "+fmtJamDuaZona(ev),url:"/",tag:"approve-"+ev.id});
                setExpanded(null);
              },
              "Ya, Teruskan",GREEN
            )}
              style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:periksa.siap?GREEN:"#94A3B8",color:"white",cursor:periksa.siap?"pointer":"not-allowed",fontSize:13,fontWeight:800}}>
              {periksa.siap?"✅ Verifikasi & Teruskan ke Kabag":"Lengkapi daftar periksa di atas"}
            </button>
            <div style={{borderRadius:10,overflow:"hidden",border:"1.5px solid #FECACA"}}>
              <LocalRejectTA evId={ev.id} onCommit={(id,v)=>setRT(p=>({...p,[id]:v}))}/>
              <button onClick={()=>askConfirm("Kembalikan untuk Diperbaiki?","Jadwal '"+ev.namaAcara+"' dikembalikan ke Admin RK dengan catatan di atas. Admin RK dapat mengedit dan mengajukan kembali — tidak perlu input dari awal.",()=>{upd(ev.id,{alur:"ditolak",catatanTolak:rejectTexts[ev.id]||"",_requiresEdit:true});showT("Dikembalikan ke Admin RK untuk diperbaiki","warn");const u=loadUsers().find(x=>x.username===ev.submittedBy);if(u?.noWA)sendWA({to:u.noWA,namaAcara:ev.namaAcara,tanggal:ev.tanggal,jam:ev.jam,jamSelesai:ev.jamSelesai,zona:ev.zona,penyelenggara:ev.penyelenggara,event:"rejected",catatanTolak:rejectTexts[ev.id]||"",submittedBy:getNamaByUsername(ev.submittedBy)});sendPush({targetUser:ev.submittedBy,title:"↩ Jadwal Perlu Diperbaiki",body:ev.namaAcara+": "+(rejectTexts[ev.id]||"Perlu perbaikan"),url:"/",tag:"rejected-"+ev.id});setExpanded(null);},"Ya, Kembalikan","#92400E")}
                style={{width:"100%",padding:"10px",border:"none",background:"#FFFBEB",color:"#92400E",borderTop:"1.5px solid #FDE68A",cursor:"pointer",fontSize:12,fontWeight:700}}>
                ↩ Kembalikan untuk Diperbaiki
              </button>
            </div>
          </div>}
        </div>}
      </div>
    );
  };

  const JadwalKasubbagCard=({ev})=>{
    const exp=expandedId===ev.id;
    const personilList=(ev.personil||[]).map(un=>({un,nama:getNamaByUsername(un)}));
    return(
      <div style={{background:"white",borderRadius:14,marginBottom:10,overflow:"hidden",border:"1.5px solid #D1FAE5",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
        <div style={{padding:"13px 16px",cursor:"pointer",display:"flex",gap:12,alignItems:"flex-start"}} onClick={()=>setExpanded(exp?null:ev.id)}>
          <div style={{width:46,textAlign:"center",background:"#ECFDF5",borderRadius:10,padding:"6px 4px",flexShrink:0}}>
            <div style={{fontSize:17,fontWeight:900,color:GREEN}}>{ev.tanggal.slice(8)}</div>
            <div style={{fontSize:12,color:"#64748B"}}>{fmtShort(ev.tanggal).split(" ")[1]}</div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:800,color:"#0F172A",marginBottom:3}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
            <div style={{fontSize:13,color:"#64748B"}}>🕐 {fmtJam(ev)} · {ev.penyelenggara||"—"}</div>
            {personilList.length>0
              ?<div style={{fontSize:13,color:"#065F46",marginTop:2,fontWeight:600}}>👥 {personilList.map(p=>p.nama).join(", ")}</div>
              :<div style={{display:"flex",alignItems:"center",gap:5,marginTop:4,background:"#FEF3C7",borderRadius:6,padding:"3px 8px",width:"fit-content"}}>
                <span style={{fontSize:13}}>⚠️</span>
                <span style={{fontSize:12,fontWeight:800,color:"#92400E"}}>Belum ada personil — segera tugaskan!</span>
              </div>
            }
            <TandaTerusan ev={ev}/>
          </div>
          <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4}}>
            <button onClick={e=>{e.stopPropagation();onPenugasan(ev);}}
              style={{padding:"5px 10px",borderRadius:8,border:"none",
                background:personilList.length>0?NAVY:"#D97706",
                color:"white",cursor:"pointer",fontSize:12,fontWeight:700,
                boxShadow:personilList.length===0?"0 2px 6px rgba(217,119,6,0.35)":"none"}}>
              {personilList.length>0?"Edit Tugas":"⚠️ Tugaskan!"}
            </button>
            <span style={{fontSize:14,color:"#94A3B8"}}>{exp?"▲":"▼"}</span>
          </div>
        </div>
        {exp&&<div style={{borderTop:"1px solid #ECFDF5",padding:"12px 16px",background:"#FAFFFC"}}>
          {ev.undanganFile&&<div style={{display:"flex",gap:7,marginBottom:10}}>
            <TombolBerkas url={ev.undanganFile} nama={ev.undanganNama} judul="Berkas Undangan" subjudul={ev.namaAcara} style={{flex:1,padding:"7px",borderRadius:8,border:"1.5px solid #0284c7",background:"white",color:"#0284c7",textAlign:"center",fontSize:12,fontWeight:700}}>👁 Lihat Undangan</TombolBerkas>
            <a href={ev.undanganFile} download={ev.undanganNama||"undangan"} style={{flex:1,padding:"7px",borderRadius:8,border:"none",background:"#0284c7",color:"white",textDecoration:"none",textAlign:"center",fontSize:12,fontWeight:700}}>⬇ Unduh</a>
          </div>}
          {personilList.length>0&&<><div style={{fontSize:13,fontWeight:800,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>Personil Bertugas</div>
          {personilList.map(p=>{
            const uObj=loadUsers().find(u=>u.username===p.un);
            const pRole=uObj?.role||"";
            const myScope=isProto?ASSIGN_ROLES.kasubbag_protokol:["timkom","kasubbag_komdokpim"];
            const bisaCabut=myScope.includes(pRole);
            return <div key={p.un} style={{display:"flex",gap:10,alignItems:"center",padding:"8px 10px",background:bisaCabut?"#FAFCFF":"white",borderRadius:9,marginBottom:5,border:"1.5px solid "+(bisaCabut?"#BFDBFE":"#E2E8F0")}}>
              <div style={{width:30,height:30,borderRadius:8,background:"#EFF6FF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,color:NAVY,flexShrink:0}}>{p.nama.slice(0,1)}</div>
              <div style={{flex:1}}>
                <div style={{fontSize:12,fontWeight:700,color:"#1E293B"}}>{p.nama}</div>
                <div style={{fontSize:12,color:"#94A3B8",textTransform:"capitalize"}}>{pRole.replace(/_/g," ")}</div>
              </div>
              {bisaCabut&&<button onClick={e=>{e.stopPropagation();setCabutTarget({evId:ev.id,un:p.un,nama:p.nama});setAlasanCabut("");}}
                style={{padding:"5px 10px",borderRadius:8,border:"1.5px solid #FCA5A5",background:"white",color:"#DC2626",fontSize:13,fontWeight:700,cursor:"pointer",flexShrink:0}}>Cabut</button>}
            </div>;
          })}
          </>}
        </div>}
      </div>
    );
  };

  return(
    <div style={{flex:1,overflowY:"auto",background:"#F4F7FF"}}>
      {/* Header */}
      <div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1B3360 100%)",padding:isMobile?"16px 16px 20px":"22px 28px 26px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-20,right:-20,width:100,height:100,borderRadius:"50%",background:"rgba(201,168,76,0.08)"}}/>
        <div style={{color:"rgba(255,255,255,0.55)",fontSize:13,marginBottom:2}}>Dashboard</div>
        <div style={{color:"white",fontSize:isMobile?16:20,fontWeight:900,marginBottom:3}}>
          {user?.nama||(isProto?ROLE_LABEL.kasubbag_protokol:"Kasubbag Komunikasi & Dokumentasi")}
        </div>
        <div style={{color:GOLD,fontSize:13,fontWeight:600}}>
          {antrian.length} menunggu review · {stafBawahan.length} personil di bawah
        </div>
      </div>

      {/* Sub-tab — bisa digeser bila tidak muat di layar HP */}
      <div style={{background:"white",display:"flex",borderBottom:"1px solid #E2E8F0",padding:"0 12px",overflowX:"auto",WebkitOverflowScrolling:"touch"}}>
        {tabs.map(t=>(
          <button key={t.key} onClick={()=>setActiveTab(t.key)} style={{flex:"1 0 auto",whiteSpace:"nowrap",padding:"12px 10px",border:"none",background:"none",borderBottom:"2.5px solid "+(activeTab===t.key?NAVY:"transparent"),color:activeTab===t.key?NAVY:"#94A3B8",cursor:"pointer",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:5}}>
            <span>{t.icon}</span>
            <span>{t.label}</span>
            {t.badge>0&&<span style={{background:"#EF4444",color:"white",borderRadius:"50%",width:17,height:17,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:900}}>{t.badge}</span>}
          </button>
        ))}
      </div>

      <div style={{padding:isMobile?"12px 14px":"18px 24px"}}>
        {/* TAB ANTRIAN */}
        {activeTab==="antrian"&&<>
          <PintasanNaskah/>
          {antrian.length===0
            ?<div style={{textAlign:"center",padding:"48px 20px",color:"#94A3B8"}}>
              <div style={{fontSize:40,marginBottom:10}}>✅</div>
              <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>Tidak ada jadwal dalam antrian</div>
            </div>
            :antrian.map(ev=><AntrianCard key={ev.id} ev={ev}/>)}
        </>}

        {/* TAB USULAN UBAH — perubahan jadwal terbit yang diajukan Admin RK */}
        {activeTab==="usulan"&&<>
          <div style={{background:"#EFF6FF",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1.5px solid #BFDBFE",fontSize:12,color:"#1D4ED8",fontWeight:600,lineHeight:1.6}}>
            ✏️ Usulan perubahan jadwal yang sudah terbit. Jadwal tetap tayang dengan data lama sampai Anda teruskan dan Kabag menyetujui.
          </div>
          {usulanUbah.length===0
            ?<div style={{textAlign:"center",padding:"48px 20px",color:"#94A3B8"}}>
              <div style={{fontSize:40,marginBottom:10}}>✅</div>
              <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>Tidak ada usulan perubahan</div>
            </div>
            :usulanUbah.map(ev=>(
              <div key={ev.id} style={{background:"white",borderRadius:14,marginBottom:10,border:"2px solid #BFDBFE",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                <div style={{background:"#EFF6FF",padding:"10px 14px",borderBottom:"1px solid #BFDBFE"}}>
                  <div style={{fontSize:13,fontWeight:800,color:"#1D4ED8"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                  <div style={{fontSize:13,color:"#64748B",marginTop:2}}>🕐 {fmtJam(ev)} · 📅 {fmt(ev.tanggal)}</div>
                  <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>Diusulkan oleh: {getNamaByUsername(ev.usulanEditOleh||ev.submittedBy)}</div>
                  <UmurUsulan ev={ev}/><TandaUrgensi ev={ev} jenis="usulan"/>
                </div>
                <div style={{padding:"12px 14px"}}>
                  <UsulanEditKasubbag ev={ev} upd={upd} showT={showT} askConfirm={askConfirm} rejectTexts={rejectTexts} setRT={setRT} user={user}/>
                </div>
              </div>
            ))}
        </>}

        {/* TAB BATAL TAYANG — diteruskan ke Kabag atau ditolak */}
        {activeTab==="batal"&&<>
          <div style={{background:"#FFF1F2",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1.5px solid #FECDD3",fontSize:12,color:"#B91C1C",fontWeight:600,lineHeight:1.6}}>
            🚫 Jadwal yang diminta dibatalkan tayangnya. Teruskan ke Kabag untuk diputus, atau tolak agar tetap tayang.
          </div>
          {permintaanBatal.length===0
            ?<div style={{textAlign:"center",padding:"48px 20px",color:"#94A3B8"}}>
              <div style={{fontSize:40,marginBottom:10}}>✅</div>
              <div style={{fontSize:14,fontWeight:700,color:"#475569"}}>Tidak ada permintaan batal tayang</div>
            </div>
            :permintaanBatal.map(ev=>(
              <div key={ev.id} style={{background:"white",borderRadius:14,marginBottom:10,border:"2px solid #FECDD3",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
                <div style={{background:"#FFF1F2",padding:"10px 14px",borderBottom:"1px solid #FECDD3"}}>
                  <div style={{fontSize:13,fontWeight:800,color:"#B91C1C"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                  <div style={{fontSize:13,color:"#64748B",marginTop:2}}>🕐 {fmtJam(ev)} · 📅 {fmt(ev.tanggal)}</div>
                  <div style={{fontSize:13,color:"#94A3B8",marginTop:1}}>Diajukan oleh: {getNamaByUsername(ev.alurHapusOleh||ev.submittedBy)}</div>
                </div>
                <div style={{padding:"12px 14px"}}>
                  <KeputusanBatal ev={ev} tahap="menunggu_kasubbag" upd={upd} showT={showT} askConfirm={askConfirm}
                    rejectTexts={rejectTexts} setRT={setRT} user={user}/>
                </div>
              </div>
            ))}
          <ArsipBatal muat={dbLoadArsipBatal} nama={getNamaByUsername} Riwayat={AuditTimeline}/>
        </>}

        {/* TAB JADWAL */}
        {activeTab==="jadwal"&&<>
          {/* ── Summary bar: agenda belum ada personil ── */}
          {(()=>{
            const now=new Date();
            const belumAda=approved.filter(e=>(!e.personil||e.personil.length===0)&&tglAcara(e)>=now);
            if(belumAda.length===0)return(
              <div style={{background:"#F0FDF4",borderRadius:12,padding:"11px 14px",marginBottom:14,border:"1px solid #86EFAC",display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:16}}>✅</span>
                <div style={{fontSize:12,fontWeight:700,color:"#065F46"}}>Semua agenda sudah memiliki personil bertugas</div>
              </div>
            );
            return(
              <div style={{background:"#FFFBEB",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1.5px solid #FDE68A"}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <span style={{fontSize:18}}>🚨</span>
                  <div>
                    <div style={{fontSize:13,fontWeight:800,color:"#92400E"}}>{belumAda.length} agenda belum ada personil yang ditugaskan</div>
                    <div style={{fontSize:13,color:"#B45309",marginTop:1}}>Segera tugaskan agar tidak kosong saat hari H</div>
                  </div>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:5}}>
                  {belumAda.slice(0,5).map(e=>(
                    <div key={e.id} style={{display:"flex",alignItems:"center",gap:8,background:"white",borderRadius:8,padding:"7px 10px",border:"1px solid #FECACA"}}>
                      <span style={{fontSize:12,fontWeight:800,color:"#991B1B",background:"#FEE2E2",padding:"2px 7px",borderRadius:6,flexShrink:0}}>{e.tanggal.slice(8)} {["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"][parseInt(e.tanggal.slice(5,7))-1]}</span>
                      <span style={{fontSize:12,fontWeight:600,color:"#1E293B",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.namaAcara}</span>
                      <span style={{fontSize:12,color:"#92400E",fontWeight:700,flexShrink:0}}>{fmtJamWita(e)}</span>
                    </div>
                  ))}
                  {belumAda.length>5&&<div style={{fontSize:13,color:"#B45309",textAlign:"center",fontWeight:600}}>...dan {belumAda.length-5} agenda lainnya</div>}
                </div>
              </div>
            );
          })()}
          <div style={{fontSize:13,fontWeight:800,color:"#64748B",letterSpacing:1.2,textTransform:"uppercase",marginBottom:12}}>{approved.length} Jadwal Disetujui</div>
          {approved.length===0
            ?<div style={{textAlign:"center",padding:"40px 20px",color:"#94A3B8"}}><div style={{fontSize:36,marginBottom:8}}>📭</div><div style={{fontSize:13,fontWeight:600}}>Belum ada jadwal</div></div>
            :approved.map(ev=><JadwalKasubbagCard key={ev.id} ev={ev}/>)}
        </>}

        {/* TAB PERSONIL */}
        {activeTab==="personil"&&<>
          <div style={{background:"#EFF6FF",borderRadius:12,padding:"11px 14px",marginBottom:14,border:"1px solid #BFDBFE",fontSize:12,color:"#1D4ED8",fontWeight:600}}>
            👥 {isProto?(samaPeran(role,"kasubbag_komdokpim")?"Di bawah Kasubbag Protokol, Komunikasi, dan Dokumentasi Pimpinan: Staf Protokol, Admin RK, dan Staf Komunikasi Pimpinan (Timkom)":"Di bawah Kasubbag Protokol: Staf Protokol, Staf Input, Admin RK"):"Di bawah Kasubbag Komunikasi: Staf Komunikasi Pimpinan (Timkom)"}
          </div>
          {stafBawahan.map(staf=>{
            const ps=penugasanPerStaf.find(p=>p.username===staf.username);
            const tugasan=ps?.tugasan||[];
            return(
              <div key={staf.username} style={{background:"white",borderRadius:14,marginBottom:12,border:"1.5px solid #E2E8F0",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
                <div style={{padding:"13px 16px",display:"flex",gap:12,alignItems:"center"}}>
                  <div style={{width:40,height:40,borderRadius:11,background:"linear-gradient(135deg,"+NAVY+",#1E3254)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:800,color:"white",flexShrink:0}}>{staf.nama.slice(0,1)}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:800,color:"#0F172A"}}>{staf.nama}</div>
                    <div style={{fontSize:12,color:"#94A3B8",textTransform:"capitalize"}}>{staf.role?.replace(/_/g," ")||""}</div>
                    <div style={{fontSize:13,color:tugasan.length>0?GREEN:"#94A3B8",fontWeight:600,marginTop:2}}>
                      {tugasan.length>0?tugasan.length+" jadwal ditugaskan":"Belum ada penugasan"}
                    </div>
                  </div>
                </div>
                {tugasan.length>0&&<div style={{borderTop:"1px solid #F1F5F9",padding:"8px 14px 12px"}}>
                  {tugasan.slice(0,3).map(ev=>(
                    <div key={ev.id} style={{display:"flex",gap:8,alignItems:"center",padding:"6px 8px",background:"#F8FAFF",borderRadius:8,marginBottom:4}}>
                      <span style={{fontSize:12,fontWeight:700,color:NAVY,minWidth:40}}>{ev.tanggal.slice(5)}</span>
                      <span style={{fontSize:13,color:"#334155",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</span>
                      <span style={{fontSize:12,color:"#64748B"}}><JamRingkas ev={ev}/></span>
                    </div>
                  ))}
                  {tugasan.length>3&&<div style={{fontSize:13,color:"#94A3B8",textAlign:"center",paddingTop:4}}>+{tugasan.length-3} lainnya</div>}
                </div>}
              </div>
            );
          })}
          {stafBawahan.length===0&&<div style={{textAlign:"center",padding:"40px 20px",color:"#94A3B8"}}><div style={{fontSize:36,marginBottom:8}}>👤</div><div style={{fontSize:13,fontWeight:600}}>Belum ada staf terdaftar di bawah Anda</div></div>}
        </>}

        {/* TAB RIWAYAT ALUR */}
        {activeTab==="riwayat"&&<AuditPage events={events} user={user} role="kasubbag_protokol" isMobile={true} embedded={true}/>}
    {/* ── MODAL CABUT PENUGASAN ── */}
    {cabutTarget&&<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"flex-end",zIndex:9999}}
      onClick={e=>{if(e.target===e.currentTarget){setCabutTarget(null);setAlasanCabut("");}}}>
      <div style={{background:"white",borderRadius:"18px 18px 0 0",padding:"20px 18px 32px",width:"100%",maxWidth:520,margin:"0 auto",boxSizing:"border-box"}}>
        <div style={{fontSize:15,fontWeight:800,color:"#1E293B",marginBottom:4}}>Cabut Penugasan</div>
        <div style={{fontSize:12,color:"#64748B",marginBottom:12}}>Cabut penugasan <strong>{cabutTarget.nama}</strong> dari kegiatan ini?</div>
        <div style={{marginBottom:12}}>
          <label style={{fontSize:12,fontWeight:700,color:"#475569",display:"block",marginBottom:5}}>Alasan pencabutan <span style={{color:"#DC2626"}}>*</span></label>
          <textarea value={alasanCabut} onChange={e=>setAlasanCabut(e.target.value)}
            placeholder="Contoh: Berhalangan hadir, ditugaskan kegiatan lain..."
            rows={2} style={{width:"100%",padding:"9px 11px",borderRadius:9,border:"1.5px solid #E2E8F0",fontSize:12,resize:"none",boxSizing:"border-box"}}/>
        </div>
        <div style={{background:"#EFF6FF",borderRadius:9,padding:"8px 11px",marginBottom:14,fontSize:13,color:"#1E40AF"}}>📱 Notifikasi aplikasi dikirim ke <strong>{cabutTarget.nama}</strong>; WhatsApp ikut dikirim bila kegiatannya hari ini atau besok.</div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={()=>{setCabutTarget(null);setAlasanCabut("");}} style={{flex:1,padding:"12px",borderRadius:10,border:"1.5px solid #E2E8F0",background:"white",color:"#64748B",cursor:"pointer",fontWeight:700,fontSize:13}}>Batal</button>
          <button onClick={()=>{
            if(!alasanCabut.trim()){showT("Alasan pencabutan wajib diisi","error");return;}
            const ev=events.find(e=>e.id===cabutTarget.evId);if(!ev)return;
            upd(cabutTarget.evId,{personil:(ev.personil||[]).filter(x=>x!==cabutTarget.un)});
            // Notifikasi aplikasi menyusul WhatsApp. Sebelumnya jalur ini hanya
            // mengirim WA, sementara jalur cabut cepat tidak mengirim apa pun —
            // dua perilaku berbeda untuk tindakan yang sama.
            sendPush({targetUser:cabutTarget.un,title:"❌ Penugasan Dicabut",
              body:(ev.namaAcara||"Kegiatan")+" · "+(ev.tanggal||"")+" "+fmtJamDuaZona(ev)+
                   (alasanCabut.trim()?" · "+alasanCabut.trim():""),
              url:"/",tag:"cabut-"+ev.id+"-"+cabutTarget.un});
            // WA hanya bila kegiatannya hari ini/besok (supaya tidak terlanjur
            // berangkat); selebihnya push sudah cukup — sama seperti kabar
            // "Anda Ditugaskan" yang memang hanya lewat push.
            const tUser=loadUsers().find(u=>u.username===cabutTarget.un);
            if(tUser?.noWA&&acaraDekat(ev.tanggal)){
              const sby=role==="kasubbag_protokol"?ROLE_LABEL.kasubbag_protokol:"Kasubbag Komdokpim";
              const pesan="\u274C *Pencabutan Penugasan*\n\nYth. "+cabutTarget.nama+",\n\nPenugasan Anda pada kegiatan berikut telah dicabut:\n\n\uD83D\uDCCC *"+untukPesan(ev).namaAcara+"*\n\uD83D\uDCC5 "+ev.tanggal+"\n\u23F0 "+fmtJamWita(ev)+""+(ev.lokasi&&!isTerbatas(ev)?"\n\uD83D\uDCCD "+ev.lokasi:"")+"\n\n\uD83D\uDCDD Alasan: "+alasanCabut+"\n\nJika ada pertanyaan silakan hubungi "+sby+".\n\n_Prokopim Kota Tarakan_\n_prokopim.tarakankota.go.id_";
              sesiFetch("/api/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({event:"broadcast",jenis:"cabut_penugasan",pesan,to:tUser.noWA})}).catch(e=>console.warn("Sync:",e?.message||e));
            }
            showT("Penugasan "+cabutTarget.nama+" dicabut & diberi tahu","warn");
            setCabutTarget(null);setAlasanCabut("");
          }} style={{flex:1,padding:"12px",borderRadius:10,border:"none",background:"#DC2626",color:"white",cursor:"pointer",fontWeight:800,fontSize:13}}>Ya, Cabut Penugasan</button>
        </div>
      </div>
    </div>}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAMPILAN KHUSUS WALI KOTA / WAKIL WALI KOTA
// Simpel, elegan, fokus acara + disposisi
// ═══════════════════════════════════════════════════════
// ─── Helper: cari pasangan jadwal yang berdekatan (< 90 menit selisih) ───
function getOverlappingPairs(evList){
  const pairs=[];
  const approved=evList.filter(e=>e.alur==="disetujui");
  for(let i=0;i<approved.length;i++){
    for(let j=i+1;j<approved.length;j++){
      const a=approved[i],b=approved[j];
      if(a.tanggal!==b.tanggal)continue;
      // Hanya jika ada pimpinan yang sama
      const shared=a.untukPimpinan.some(p=>b.untukPimpinan.includes(p))||
                   (a.delegasiKeWWK&&b.untukPimpinan.includes("wakilwalikota"))||
                   (b.delegasiKeWWK&&a.untukPimpinan.includes("wakilwalikota"));
      if(!shared)continue;
      const diff=Math.abs(epochMulai(a)-epochMulai(b))/60000;
      if(diff>0&&diff<90)pairs.push({a,b,diff});
    }
  }
  return pairs;
}



// ══════════════════════════════════════════════════════════════════
// HALAMAN E-KINERJA — dua format: kinerja harian juknis BKPSDM (bawaan)
// dan format lama "tanggal | indikator | teks" untuk bot versi lama.
// ══════════════════════════════════════════════════════════════════
function EKinerjaHalaman({ events, role, user, isMobile, upd }) {
  const [mode, setMode] = React.useState("harian");
  const allUsers = React.useMemo(() => loadUsers(), []);
  const NAVY = "#0A1628";
  return (
    <div>
      <div style={{ display:"flex", gap:4, background:"white", padding:4, borderRadius:12, border:"1px solid #E2E8F0", margin:"0 auto 14px", width:"fit-content", maxWidth:"100%", flexWrap:"wrap" }}>
        {[["harian","Kinerja harian (juknis BKPSDM)"],["lama","Format lama (bot)"]].map(([k,l])=>(
          <button key={k} onClick={()=>setMode(k)} style={{ padding:"8px 16px", borderRadius:9, border:"none", background:mode===k?NAVY:"transparent", color:mode===k?"white":"#64748B", cursor:"pointer", fontSize:13, fontWeight:700 }}>{l}</button>
        ))}
      </div>
      {mode==="harian"
        ? <KinerjaHarianGenerator events={events} role={role} user={user} allUsers={allUsers} isMobile={isMobile} upd={upd}/>
        : <EKinerjaGenerator events={events} role={role} user={user} isMobile={isMobile}/>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// EKINERJA GENERATOR — laporan harian massal untuk bot Chrome Extension
// Format output: YYYY-MM-DD | [Deskripsi Kegiatan]
// ══════════════════════════════════════════════════════════════════
function EKinerjaGenerator({ events, role, user, isMobile }) {
  const NAVY = "#0A1628", GOLD = "#C9A84C";

  // Template kalimat per role — 8 varian per role, dirotasi berbasis index
  // agar laporan harian/mingguan tidak tampak copy-paste. Struktur sinkron
  // dengan api/ekinerja.js sehingga output client & server selaras.
  const TEMPLATE = {
    kabag: [
      (n) => "Melakukan executive review dan persetujuan akhir terhadap draf jadwal pimpinan pada acara " + n + ".",
      (n) => "Menelaah substansi dan memberikan persetujuan akhir atas usulan agenda " + n + ".",
      (n) => "Melaksanakan telaah eksekutif dan mengotorisasi jadwal pimpinan untuk kegiatan " + n + ".",
      (n) => "Memberikan disposisi persetujuan final atas draf jadwal pimpinan pada kegiatan " + n + ".",
      (n) => "Melakukan verifikasi tingkat akhir dan menetapkan kelayakan jadwal pimpinan pada acara " + n + ".",
      (n) => "Melakukan kajian akhir dan memutuskan penetapan jadwal pimpinan pada kegiatan " + n + ".",
      (n) => "Menelaah kelayakan substantif dan administratif serta menandatangani persetujuan jadwal pimpinan untuk acara " + n + ".",
      (n) => "Mengesahkan hasil telaah jadwal pimpinan dan memberikan persetujuan tayang pada kegiatan " + n + ".",
    ],
    kasubbag_protokol: [
      (n) => "Mengoordinasikan pembagian tugas dan menetapkan penugasan personel staf protokol untuk kegiatan " + n + ".",
      (n) => "Melakukan verifikasi kelengkapan dokumen dan mengatur penugasan personel protokol pada acara " + n + ".",
      (n) => "Menyusun skenario keprotokolan dan menetapkan tim pendamping pimpinan untuk kegiatan " + n + ".",
      (n) => "Mengkaji teknis keprotokolan dan mendistribusikan penugasan staf pada acara " + n + ".",
      (n) => "Mengoordinasikan persiapan protokoler dan menetapkan personel bertugas pada kegiatan " + n + ".",
      (n) => "Melakukan supervisi teknis keprotokolan dan memetakan penugasan personel pada acara " + n + ".",
      (n) => "Mengatur distribusi tugas dan memastikan kesiapan tim protokol untuk kegiatan " + n + ".",
      (n) => "Melakukan verifikasi teknis dan menetapkan jadwal pendampingan pimpinan pada acara " + n + ".",
    ],
    kasubbag_komdokpim: [
      (n) => "Menetapkan penugasan personel Tim Komdokpim dan mengarahkan angle pemberitaan untuk kegiatan " + n + ".",
      (n) => "Mengoordinasikan tim dokumentasi dan menyusun rencana peliputan pada acara " + n + ".",
      (n) => "Mengarahkan strategi publikasi dan menugaskan personel Tim Komdokpim untuk kegiatan " + n + ".",
      (n) => "Menetapkan tim peliput dan merumuskan sudut pandang pemberitaan pada acara " + n + ".",
      (n) => "Mengoordinasikan kegiatan dokumentasi dan komunikasi publik untuk acara " + n + ".",
      (n) => "Melakukan supervisi kegiatan dokumentasi dan menetapkan narasi publikasi untuk acara " + n + ".",
      (n) => "Merumuskan rencana peliputan dan mengatur penugasan tim komunikasi pada kegiatan " + n + ".",
      (n) => "Menyusun strategi komunikasi publik dan mengoordinasikan tim dokumentasi untuk acara " + n + ".",
    ],
    admin_rk: [
      (n) => "Melakukan data entry dan menginput draf usulan jadwal pimpinan ke dalam sistem untuk kegiatan " + n + ".",
      (n) => "Menginput data administratif dan menyiapkan draf jadwal pimpinan pada acara " + n + ".",
      (n) => "Melaksanakan pencatatan dan pengarsipan digital draf jadwal pimpinan untuk kegiatan " + n + ".",
      (n) => "Menyusun draf administrasi dan memverifikasi kelengkapan data jadwal pimpinan pada acara " + n + ".",
      (n) => "Mendokumentasikan usulan jadwal pimpinan ke sistem dan memastikan kelengkapan atribut data untuk kegiatan " + n + ".",
      (n) => "Melakukan entry data dan memastikan validasi informasi draf jadwal pimpinan pada acara " + n + ".",
      (n) => "Menyiapkan kelengkapan administrasi dan menginput draf jadwal pimpinan ke sistem untuk kegiatan " + n + ".",
      (n) => "Melakukan administrasi dan rekapitulasi draf usulan jadwal pimpinan pada kegiatan " + n + ".",
    ],
    staf: [
      (n) => "Melaksanakan tugas pendampingan teknis dan memastikan kesiapan lokasi pimpinan pada acara " + n + ".",
      (n) => "Melakukan pengecekan kesiapan teknis venue dan mendampingi pelaksanaan keprotokolan pada kegiatan " + n + ".",
      (n) => "Melaksanakan dukungan teknis keprotokolan dan memfasilitasi kelancaran acara " + n + ".",
      (n) => "Mendampingi tim protokol dan melakukan sinkronisasi teknis pelaksanaan pada kegiatan " + n + ".",
      (n) => "Memastikan kesiapan sarana dan pendampingan operasional pimpinan pada acara " + n + ".",
      (n) => "Melakukan persiapan teknis lapangan dan mendampingi pelaksanaan kegiatan " + n + ".",
      (n) => "Mengatur kesiapan sarana prasarana dan melakukan pendampingan protokoler pada acara " + n + ".",
      (n) => "Menjalankan tugas keprotokolan di lapangan dan memastikan kelancaran pelaksanaan kegiatan " + n + ".",
    ],
    timkom: [
      (n) => "Melaksanakan pengambilan dokumentasi visual dan menyusun draf rilis/caption untuk kegiatan " + n + ".",
      (n) => "Melakukan peliputan foto/video dan menyiapkan materi publikasi acara " + n + ".",
      (n) => "Melaksanakan dokumentasi kegiatan dan menyusun narasi pemberitaan untuk acara " + n + ".",
      (n) => "Mengambil dokumentasi audiovisual dan merumuskan draf siaran pers pada kegiatan " + n + ".",
      (n) => "Melakukan peliputan dan menyusun konten komunikasi publik untuk acara " + n + ".",
      (n) => "Melakukan dokumentasi fotografi dan videografi serta menyusun draf rilis untuk acara " + n + ".",
      (n) => "Menjalankan peliputan dan menyiapkan materi publikasi digital pada kegiatan " + n + ".",
      (n) => "Melaksanakan pendokumentasian dan menyusun konten pemberitaan resmi untuk acara " + n + ".",
    ],
    ajudan_walikota: [
      (n) => "Mendampingi dan memfasilitasi kehadiran Wali Kota pada acara " + n + ".",
      (n) => "Melaksanakan tugas pendampingan protokoler Wali Kota pada kegiatan " + n + ".",
      (n) => "Menjalankan fungsi ajudansi dan koordinasi kehadiran Wali Kota pada acara " + n + ".",
      (n) => "Menyiapkan dan mendampingi agenda kehadiran Wali Kota pada kegiatan " + n + ".",
      (n) => "Melakukan pengawalan dan pendampingan teknis Wali Kota pada acara " + n + ".",
      (n) => "Memfasilitasi mobilitas dan kelancaran agenda Wali Kota pada kegiatan " + n + ".",
      (n) => "Menyelenggarakan dukungan ajudansi dan koordinasi protokoler Wali Kota pada acara " + n + ".",
      (n) => "Mendampingi Wali Kota serta memastikan kesiapan agenda pada kegiatan " + n + ".",
    ],
    ajudan_wakilwalikota: [
      (n) => "Mendampingi dan memfasilitasi kehadiran Wakil Wali Kota pada acara " + n + ".",
      (n) => "Melaksanakan tugas pendampingan protokoler Wakil Wali Kota pada kegiatan " + n + ".",
      (n) => "Menjalankan fungsi ajudansi dan koordinasi kehadiran Wakil Wali Kota pada acara " + n + ".",
      (n) => "Menyiapkan dan mendampingi agenda kehadiran Wakil Wali Kota pada kegiatan " + n + ".",
      (n) => "Melakukan pengawalan dan pendampingan teknis Wakil Wali Kota pada acara " + n + ".",
      (n) => "Memfasilitasi mobilitas dan kelancaran agenda Wakil Wali Kota pada kegiatan " + n + ".",
      (n) => "Menyelenggarakan dukungan ajudansi dan koordinasi protokoler Wakil Wali Kota pada acara " + n + ".",
      (n) => "Mendampingi Wakil Wali Kota serta memastikan kesiapan agenda pada kegiatan " + n + ".",
    ],
  };
  const getTemplate = (nama, idx) => {
    // Mode Bagian Umum: Kasubbag gabungan memakai kalimat kedua Kasubbag lama, bergantian.
    const variants = role === "kasubbag_protokol" && samaPeran(role, "kasubbag_komdokpim")
      ? TEMPLATE.kasubbag_protokol.flatMap((f, i) => [f, TEMPLATE.kasubbag_komdokpim[i]].filter(Boolean))
      : TEMPLATE[role];
    if (!variants || !variants.length) return "Melaksanakan tugas pada acara " + nama + ".";
    return variants[idx % variants.length](nama);
  };

  const today = new Date(Date.now() + 8*3600000).toISOString().slice(0,10);
  const weekAgo = new Date(Date.now() + 8*3600000 - 7*86400000).toISOString().slice(0,10);

  const [startDate,      setStartDate]      = React.useState(weekAgo);
  const [endDate,        setEndDate]        = React.useState(today);
  const [nomorIndikator, setNomorIndikator] = React.useState("");
  const [output,         setOutput]         = React.useState("");
  const [copied,         setCopied]         = React.useState(false);
  const [loading,        setLoading]        = React.useState(false);

  const generate = () => {
    setLoading(true);
    setTimeout(() => {
      // Filter events dalam rentang tanggal, sudah disetujui
      let filtered = events.filter(ev => {
        if (ev.alur !== "disetujui") return false;
        if (ev.tanggal < startDate || ev.tanggal > endDate) return false;
        // Untuk staf/timkom: hanya jadwal yang mereka ditugaskan
        if ([...PERAN_PETUGAS,"timkom"].includes(role)) {
          return (ev.personil||[]).includes(user?.username);
        }
        return true;
      }).sort((a,b) => urutAcara(a,b));

      if (filtered.length === 0) {
        setOutput("// Tidak ada agenda dalam rentang tanggal ini.");
        setLoading(false);
        return;
      }

      const noInd = nomorIndikator.trim();
      const lines = filtered.map((ev, i) => {
        const deskripsi = getTemplate(ev.namaAcara, i);
        return ev.tanggal + " | " + (noInd ? noInd + " | " : "") + deskripsi;
      });

      setOutput(lines.join("\n"));
      setLoading(false);
    }, 300);
  };

  const copyAll = () => {
    if (!output || output.startsWith("//")) return;
    navigator.clipboard.writeText(output).catch(() => {
      const ta = document.createElement("textarea");
      ta.value = output;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    });
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const lineCount = output ? output.split("\n").filter(l => !l.startsWith("//")).length : 0;
  const ROLE_LABEL = {
    kabag:"Kepala Bagian",kasubbag_protokol:ROLE_LABEL_UTAMA.kasubbag_protokol,
    kasubbag_komdokpim:"Kasubbag Komdokpim",admin_rk:"Admin RK",
    staf:"Staf Protokol",timkom:"Tim Komdokpim",
    ajudan_walikota:"Ajudan Wali Kota",ajudan_wakilwalikota:"Ajudan Wakil Wali Kota",
  };

  return (
    <div style={{ maxWidth:680, margin:"0 auto" }}>
      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,"+NAVY+",#1A2F50)", borderRadius:16, padding:"20px 22px", marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
          <span style={{ fontSize:24 }}>📊</span>
          <div>
            <div style={{ fontSize:16, fontWeight:800, color:"white" }}>Generator Laporan E-Kinerja</div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,0.55)" }}>
              Output siap salin untuk bot Chrome Extension
            </div>
          </div>
        </div>
        <div style={{ background:"rgba(255,255,255,0.1)", borderRadius:9, padding:"8px 12px", display:"flex", alignItems:"center", gap:8 }}>
          <span style={{ fontSize:13 }}>👤</span>
          <div style={{ fontSize:12, color:"rgba(255,255,255,0.8)" }}>
            Role aktif: <span title={"Role sistem: "+(ROLE_LABEL[role]||role)} style={{ fontWeight:700, color:GOLD, cursor:"help" }}>{ROLE_LABEL[role]||role}</span>
            &nbsp;·&nbsp;8 varian kalimat sesuai jabatan, dirotasi per agenda
          </div>
        </div>
      </div>

      {/* Filter tanggal */}
      <div style={{ background:"white", borderRadius:14, padding:"16px 18px", marginBottom:14, border:"1.5px solid #E2E8F0", boxShadow:"0 2px 8px rgba(0,0,0,0.04)" }}>
        <div style={{ fontSize:13, fontWeight:800, color:"#475569", textTransform:"uppercase", letterSpacing:0.8, marginBottom:12 }}>
          Rentang Tanggal
        </div>
        <div style={{ display:"flex", gap:10, alignItems:"flex-end", flexWrap:"wrap" }}>
          <div style={{ flex:1, minWidth:130 }}>
            <label style={{ display:"block", fontSize:13, color:"#64748B", fontWeight:600, marginBottom:4 }}>Dari Tanggal</label>
            <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}
              style={{ width:"100%", padding:"9px 11px", borderRadius:8, border:"1.5px solid #E2E8F0", fontSize:13, color:NAVY, boxSizing:"border-box" }}/>
          </div>
          <div style={{ flex:1, minWidth:130 }}>
            <label style={{ display:"block", fontSize:13, color:"#64748B", fontWeight:600, marginBottom:4 }}>Sampai Tanggal</label>
            <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}
              style={{ width:"100%", padding:"9px 11px", borderRadius:8, border:"1.5px solid #E2E8F0", fontSize:13, color:NAVY, boxSizing:"border-box" }}/>
          </div>
          <div style={{ flex:1, minWidth:120 }}>
            <label style={{ display:"block", fontSize:13, color:"#64748B", fontWeight:600, marginBottom:4 }}>Nomor Indikator</label>
            <input type="number" min="1" step="1" value={nomorIndikator} onChange={e=>setNomorIndikator(e.target.value)}
              placeholder="cth: 1"
              style={{ width:"100%", padding:"9px 11px", borderRadius:8, border:"1.5px solid #E2E8F0", fontSize:13, color:NAVY, boxSizing:"border-box" }}/>
          </div>
          <button onClick={generate} disabled={loading}
            style={{ padding:"10px 20px", borderRadius:9, border:"none",
              background:loading?"#94A3B8":"linear-gradient(135deg,"+NAVY+",#1A2F50)",
              color:"white", fontWeight:700, fontSize:13, cursor:loading?"not-allowed":"pointer",
              display:"flex", alignItems:"center", gap:7, flexShrink:0, height:42 }}>
            {loading
              ? <><span style={{width:14,height:14,borderRadius:"50%",border:"2px solid rgba(255,255,255,0.3)",borderTopColor:"white",display:"inline-block",animation:"spin 0.7s linear infinite"}}/> Generate</>
              : <><span>⚡</span> Generate Laporan</>}
          </button>
        </div>
        {/* Shortcut pilihan cepat */}
        <div style={{ display:"flex", gap:6, marginTop:10, flexWrap:"wrap" }}>
          {[
            ["Hari Ini",    () => { const t=new Date(Date.now()+8*3600000).toISOString().slice(0,10); setStartDate(t);setEndDate(t); }],
            ["Minggu Ini",  () => { const now=new Date(Date.now()+8*3600000);const day=now.getDay();const mon=new Date(now);mon.setDate(now.getDate()-(day||7)+1);const sun=new Date(mon);sun.setDate(mon.getDate()+6);setStartDate(mon.toISOString().slice(0,10));setEndDate(sun.toISOString().slice(0,10)); }],
            ["Bulan Ini",   () => { const now=new Date(Date.now()+8*3600000);const y=now.getFullYear(),m=now.getMonth();setStartDate(new Date(y,m,1).toISOString().slice(0,10));setEndDate(new Date(y,m+1,0).toISOString().slice(0,10)); }],
            ["7 Hari Lalu", () => { const t=new Date(Date.now()+8*3600000).toISOString().slice(0,10);const w=new Date(Date.now()+8*3600000-7*86400000).toISOString().slice(0,10);setStartDate(w);setEndDate(t); }],
          ].map(([label, fn]) => (
            <button key={label} onClick={fn}
              style={{ padding:"4px 11px", borderRadius:20, border:"1.5px solid #E2E8F0", background:"white", color:"#475569", fontSize:13, fontWeight:600, cursor:"pointer" }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Output */}
      {output && (
        <div style={{ background:"white", borderRadius:14, border:"1.5px solid #E2E8F0", boxShadow:"0 2px 8px rgba(0,0,0,0.04)", overflow:"hidden" }}>
          <div style={{ padding:"12px 16px", borderBottom:"1px solid #E2E8F0", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ fontSize:13 }}>📋</span>
              <div style={{ fontSize:12, fontWeight:700, color:NAVY }}>Hasil Laporan</div>
              {lineCount > 0 && (
                <span style={{ background:"#EFF6FF", color:"#1D4ED8", borderRadius:20, padding:"1px 8px", fontSize:12, fontWeight:700 }}>
                  {lineCount} baris
                </span>
              )}
            </div>
            {lineCount > 0 && (
              <button onClick={copyAll}
                style={{ padding:"7px 16px", borderRadius:8, border:"none",
                  background:copied?"#059669":"linear-gradient(135deg,#0A1628,#1A2F50)",
                  color:"white", fontWeight:700, fontSize:12, cursor:"pointer",
                  display:"flex", alignItems:"center", gap:7, transition:"all 0.2s" }}>
                {copied ? <><span>✓</span> Tersalin!</> : <><span>📋</span> Copy Semua untuk Bot E-Kinerja</>}
              </button>
            )}
          </div>
          <textarea readOnly value={output} rows={Math.min(lineCount+2, 15)}
            style={{ width:"100%", padding:"14px 16px", border:"none", outline:"none", fontSize:12,
              fontFamily:"'Courier New', monospace", lineHeight:1.7, resize:"vertical",
              color: output.startsWith("//")?"#94A3B8":NAVY, boxSizing:"border-box",
              background: output.startsWith("//")?"#F8FAFC":"white" }}/>
          {lineCount > 0 && (
            <div style={{ padding:"8px 16px", borderTop:"1px solid #F1F5F9", background:"#F8FAFC",
              fontSize:13, color:"#64748B", display:"flex", alignItems:"center", gap:6 }}>
              <span>ℹ️</span>
              Format: <code style={{background:"#E2E8F0",padding:"1px 5px",borderRadius:3}}>YYYY-MM-DD | nomor_indikator | Teks Laporan</code>
              &nbsp;· Tempel ke bot Chrome Extension untuk submit e-Kinerja massal
            </div>
          )}
        </div>
      )}

      {!output && (
        <div style={{ textAlign:"center", padding:"32px 20px", background:"white", borderRadius:14, border:"1.5px solid #E2E8F0", color:"#94A3B8" }}>
          <div style={{ fontSize:36, marginBottom:10 }}>📅</div>
          <div style={{ fontSize:13, fontWeight:600, marginBottom:4 }}>Pilih rentang tanggal lalu klik Generate</div>
          <div style={{ fontSize:13 }}>Laporan akan menggunakan template kalimat sesuai jabatan Anda</div>
        </div>
      )}
    </div>
  );
}

// ── SorotanKhususWWK — kartu sorotan kiri untuk Wakil Wali Kota ──────────────
// Filter: hanya agenda untuk WWK (untukPimpinan includes wakilwalikota atau
// delegasiKeWWK dari WK, atau perwakilanWK = Wakil Wali Kota)
function SorotanKhususWWK({ events, upd, showT, setDelegTarget, setExpandedId }) {
  const NAVY = "#0A1628", GOLD = "#C9A84C", GREEN = "#059669";
  const now   = new Date();
  const todayISO = new Date(Date.now() + 8*3600000).toISOString().slice(0,10);
  const BULAN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  const fmtDate = t => { const [y,m,d]=t.split("-"); const hari=["Min","Sen","Sel","Rab","Kam","Jum","Sab"][new Date(+y,+m-1,+d).getDay()]; return hari+", "+d+" "+BULAN[+m-1]; };

  // Agenda khusus WWK: untuk beliau langsung ATAU disposisi dari WK
  const myEvs = events.filter(ev => {
    if (ev.alur !== "disetujui") return false;
    const untukWWK = (ev.untukPimpinan||[]).includes("wakilwalikota");
    const delegasiWWK = !!ev.delegasiKeWWK;
    return untukWWK || delegasiWWK;
  }).sort((a,b) => urutAcara(a,b));

  const upcoming = myEvs.filter(ev => tglAcara(ev,"23:59") >= now);
  const hariIni  = upcoming.filter(ev => ev.tanggal === todayISO);
  const belumKonfirmasi = upcoming.filter(ev => !ev.statusWWK);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
      {/* Statistik ringkas */}
      <div style={{ background:"linear-gradient(135deg,#0A1628,#1B3360)", borderRadius:14, padding:"14px 16px" }}>
        <div style={{ fontSize:12, fontWeight:800, color:"rgba(255,255,255,0.6)", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
          Jadwal Saya
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
          {[
            { v: upcoming.length,          l: "Akan Datang", c: "white" },
            { v: hariIni.length,           l: "Hari Ini",    c: GOLD },
            { v: belumKonfirmasi.length,   l: "Belum Konfirmasi", c: belumKonfirmasi.length > 0 ? "#FCA5A5" : "#86EFAC" },
            { v: myEvs.filter(ev => tglAcara(ev,"23:59") < now).length, l: "Selesai", c: "#86EFAC" },
          ].map(s => (
            <div key={s.l} style={{ background:"rgba(255,255,255,0.08)", borderRadius:9, padding:"9px 10px" }}>
              <div style={{ fontSize:20, fontWeight:900, color:s.c }}>{s.v}</div>
              <div style={{ fontSize:12, color:"rgba(255,255,255,0.55)", marginTop:1 }}>{s.l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Agenda belum dikonfirmasi */}
      {belumKonfirmasi.length > 0 && (
        <div style={{ background:"white", borderRadius:14, overflow:"hidden", border:"1.5px solid #FDE68A", boxShadow:"0 2px 8px rgba(0,0,0,0.06)" }}>
          <div style={{ background:"#FFFBEB", padding:"10px 14px", borderBottom:"1px solid #FDE68A", fontSize:13, fontWeight:800, color:"#92400E", display:"flex", alignItems:"center", gap:6 }}>
            <span>🔔</span> {belumKonfirmasi.length} Agenda Belum Dikonfirmasi
          </div>
          <div style={{ maxHeight:280, overflowY:"auto" }}>
            {belumKonfirmasi.slice(0,5).map(ev => {
              const isHariIni = ev.tanggal === todayISO;
              const isDelegasi = !!ev.delegasiKeWWK;
              return (
                <div key={ev.id} style={{ padding:"11px 14px", borderBottom:"1px solid #F8FAFC", cursor:"pointer" }}
                  onClick={() => setExpandedId && setExpandedId(ev.id)}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:8, marginBottom:6 }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:700, color:NAVY, lineHeight:1.3, marginBottom:2 }}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                      <div style={{ fontSize:13, color:"#64748B" }}>{fmtDate(ev.tanggal)} · {fmtJamWita(ev)}</div>
                    </div>
                    <div style={{ display:"flex", flexDirection:"column", gap:3, flexShrink:0 }}>
                      {isHariIni && <span style={{ background:"#FEF3C7", color:"#92400E", borderRadius:20, padding:"1px 7px", fontSize:12, fontWeight:700 }}>Hari ini</span>}
                      {isDelegasi && <span style={{ background:"#EDE9FE", color:"#5B21B6", borderRadius:20, padding:"1px 7px", fontSize:12, fontWeight:700 }}>↩ Disposisi WK</span>}
                    </div>
                  </div>
                  {/* Tombol konfirmasi inline */}
                  <div style={{ display:"flex", gap:6 }}>
                    <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"hadir",statusWWK_by:"wakilwalikota",delegasiWWKJajaran:false,perwakilanWWK:""});showT("✓ Hadir dikonfirmasi");}}
                      style={{ flex:1, padding:"6px", borderRadius:7, border:"none", background:GREEN, color:"white", fontWeight:700, fontSize:13, cursor:"pointer" }}>
                      ✓ Hadir
                    </button>
                    <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"tidak_hadir",statusWWK_by:"wakilwalikota"});showT("Tidak hadir dicatat","warn");}}
                      style={{ flex:1, padding:"6px", borderRadius:7, border:"1.5px solid #FCA5A5", background:"white", color:"#DC2626", fontWeight:700, fontSize:13, cursor:"pointer" }}>
                      ✗ Tidak
                    </button>
                    <button onClick={e=>{e.stopPropagation();setDelegTarget({id:ev.id,side:"wwk"});}}
                      style={{ padding:"6px 8px", borderRadius:7, border:"1.5px solid #C4B5FD", background:"white", color:"#7C3AED", fontWeight:700, fontSize:13, cursor:"pointer" }}>
                      →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Agenda hari ini yang sudah dikonfirmasi */}
      {hariIni.filter(ev=>ev.statusWWK).length > 0 && (
        <div style={{ background:"white", borderRadius:14, overflow:"hidden", border:"1.5px solid #BBF7D0" }}>
          <div style={{ background:"#F0FDF4", padding:"10px 14px", borderBottom:"1px solid #BBF7D0", fontSize:13, fontWeight:800, color:"#065F46", display:"flex", alignItems:"center", gap:6 }}>
            <span>✅</span> Sudah Dikonfirmasi Hari Ini
          </div>
          {hariIni.filter(ev=>ev.statusWWK).map(ev => (
            <div key={ev.id} style={{ padding:"10px 14px", borderBottom:"1px solid #F0FDF4", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:NAVY }}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
                <div style={{ fontSize:13, color:"#64748B" }}>{fmtJamWita(ev)} · {ev.lokasi||"-"}</div>
              </div>
              <span style={{ fontSize:13, fontWeight:700, padding:"2px 9px", borderRadius:20,
                background: ev.statusWWK==="hadir"?"#D1FAE5":ev.statusWWK==="tidak_hadir"?"#FEE2E2":"#EDE9FE",
                color: ev.statusWWK==="hadir"?"#065F46":ev.statusWWK==="tidak_hadir"?"#DC2626":"#5B21B6" }}>
                {ev.statusWWK==="hadir"?"✓ Hadir":ev.statusWWK==="tidak_hadir"?"✗ Tidak Hadir":"→ Diwakilkan"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PimpinanView({events, role, user, onDisposisi, onCatatanSave, setDelegTarget, upd, showT, isMobile, initialExpandedId, onExpandConsumed}){
  const NAVY="#0A1628",GOLD="#C9A84C",GREEN="#0D6B4F";
  const now=new Date();
  const todayStr=()=>localDateStr();
  const tomorrowStr=()=>{const d=new Date();d.setDate(d.getDate()+1);return localDateStr(d);};
  const getHari=t=>{const d=new Date(t);return d.toLocaleDateString("id-ID",{weekday:"long"});};
  const fmt=t=>{const d=new Date(t);return d.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});};

  const myEvs=(
    role==="walikota"
      ?events.filter(e=>e.alur==="disetujui"&&e.untukPimpinan.includes("walikota"))
    :role==="wakilwalikota"
      ?events.filter(e=>e.alur==="disetujui"&&(e.untukPimpinan.includes("wakilwalikota")||e.delegasiKeWWK))
    :role==="kasubbag_protokol"||role==="kasubbag_komdokpim"
      ?events.filter(e=>e.alur==="menunggu_kasubbag"||e.alur==="disetujui")
    :role==="kabag"
      ?events.filter(e=>e.alur==="menunggu_kabag"||e.alur==="menunggu_kasubbag"||e.alur==="disetujui")
    :(role==="ajudan_walikota"||role==="ajudan_wakilwalikota")
      ?events.filter(e=>e.alur==="disetujui")
    // staf, admin_rk, timkom — jadwal disetujui + yang ditugaskan ke mereka
    :events.filter(e=>e.alur==="disetujui")
  ).sort((a,b)=>urutAcara(a,b));

  // Mulai dari besok ke atas, lalu hari ini, lalu lampau di bawah
  const tomorrow = tomorrowStr();
  const today = todayStr();
  // Untuk kasubbag_protokol/kabag: pisahkan antrian vs disetujui
  const isPending = e => e.alur==="menunggu_kasubbag"||e.alur==="menunggu_kabag";
  // Yang sedang berlangsung tetap di "akan datang" sampai selesai.
  const upcoming = myEvs.filter(e=>!isPending(e)&&e.tanggal&&!sudahSelesai(e,now));
  const pendingApproval = myEvs.filter(e=>isPending(e));
  const past = myEvs.filter(e=>!isPending(e)&&sudahSelesai(e,now)).reverse();

  const [expandedId, setExpanded] = React.useState(null);
  useHoldRefresh(expandedId!=null);
  const [catatanLocal, setCatatanLocal] = React.useState({});
  // Auto-expand dari goToPending
  React.useEffect(()=>{
    if(initialExpandedId){
      setExpanded(initialExpandedId);
      if(onExpandConsumed)onExpandConsumed();
      setTimeout(()=>{const el=document.getElementById("ev-"+initialExpandedId);if(el)el.scrollIntoView({behavior:"smooth",block:"center"});},250);
    }
  },[initialExpandedId]);

  const statusWK = role==="walikota" 
    ? (ev) => ev.statusWK
    : (ev) => ev.statusWWK;
  const byAjudan = role==="walikota"
    ? (ev) => ev.statusWK_by
    : (ev) => ev.statusWWK_by;
  const KonfirmasiByBadge = ({by}) => {
    if(!by || by==="walikota" || by==="wakilwalikota") return null;
    const label = by==="ajudan"?"diisi oleh Ajudan":by==="admin_rk"?"diisi oleh Admin RK":"diisi oleh "+by;
    const bg = by==="ajudan"?"#FFF8DC":by==="admin_rk"?"#FEF3C7":"#F1F5F9";
    const color = by==="ajudan"?"#B45309":by==="admin_rk"?"#92400E":"#64748B";
    const border = by==="ajudan"?"1px solid #FCD34D":by==="admin_rk"?"1px solid #FDE68A":"1px solid #E2E8F0";
    return <span style={{background:bg,color,borderRadius:4,padding:"1px 5px",fontSize:12,fontWeight:800,border}}>✏️ {label}</span>;
  };

  const DisposisiBar = ({ev}) => {
    const st = statusWK(ev);
    const byAdj = byAjudan(ev);
    // Untuk role non-pimpinan: hanya tampilkan status kehadiran + badge ajudan
    const isViewer = !["walikota","wakilwalikota"].includes(role);
    if(isViewer) {
      // Kumpulkan status kedua pimpinan yang relevan untuk event ini
      const items = [];
      if(ev.untukPimpinan.includes("walikota")) {
        const stWK = ev.statusWK;
        const byWK = ev.statusWK_by;
        const labWK = ev.delegasiKeWWK?"Delegasi ke Wawali":stWK==="hadir"?"Hadir":stWK==="tidak_hadir"?"Tidak Hadir":stWK==="diwakilkan"?(ev.perwakilanWK?"→ "+ev.perwakilanWK:"Diwakilkan"):"Belum konfirmasi";
        const clrWK = ev.delegasiKeWWK||stWK==="hadir"?"#065f46":stWK==="tidak_hadir"?"#991b1b":stWK?"#92400e":"#b45309";
        const bgWK  = ev.delegasiKeWWK||stWK==="hadir"?"#D1FAE5":stWK==="tidak_hadir"?"#FEE2E2":stWK?"#FEF3C7":"#FFFBEB";
        items.push({label:"WK",status:labWK,color:clrWK,bg:bgWK,byAdj:byWK});
      }
      if(ev.untukPimpinan.includes("wakilwalikota")||ev.delegasiKeWWK) {
        const stWWK = ev.statusWWK;
        const byWWK = ev.statusWWK_by;
        const labWWK = stWWK==="hadir"?"Hadir":stWWK==="tidak_hadir"?"Tidak Hadir":stWWK==="diwakilkan"?(ev.perwakilanWWK?"→ "+ev.perwakilanWWK:"Diwakilkan"):"Belum konfirmasi";
        const clrWWK = stWWK==="hadir"?"#065f46":stWWK==="tidak_hadir"?"#991b1b":stWWK?"#92400e":"#b45309";
        const bgWWK  = stWWK==="hadir"?"#D1FAE5":stWWK==="tidak_hadir"?"#FEE2E2":stWWK?"#FEF3C7":"#FFFBEB";
        items.push({label:ev.delegasiKeWWK?"WWK (delegasi)":"WWK",status:labWWK,color:clrWWK,bg:bgWWK,byAdj:byWWK});
      }
      if(items.length===0) return null;
      return (
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:4}}>
          {items.map(it=>(
            <div key={it.label} style={{display:"flex",alignItems:"center",gap:4}}>
              <span title={it.label==="WK"?"Wali Kota":it.label.startsWith("WWK")?"Wakil Wali Kota":it.label} style={{fontSize:12,fontWeight:700,color:"#94A3B8",textTransform:"uppercase",cursor:"help"}}>{it.label}:</span>
              <span style={{background:it.bg,color:it.color,borderRadius:20,padding:"2px 8px",fontSize:13,fontWeight:700}}>{it.status}</span>
              <KonfirmasiByBadge by={it.byAdj}/>
            </div>
          ))}
        </div>
      );
    }
    if(!st && !ev.delegasiKeWWK) return (
      <div style={{background:"#FEF9EC",border:"1px solid #F59E0B",borderRadius:8,padding:"8px 12px",display:"flex",alignItems:"center",gap:8,fontSize:12}}>
        <span>🔔</span><span style={{color:"#92400E",fontWeight:600}}>Belum ada konfirmasi kehadiran</span>
      </div>
    );
    const badges = {
      hadir: {bg:"#D1FAE5",color:"#065F46",icon:"✓",text:"Hadir"},
      tidak_hadir: {bg:"#FEE2E2",color:"#991B1B",icon:"✗",text:"Tidak Hadir"},
      diwakilkan: {bg:"#FEF3C7",color:"#92400E",icon:"↗",text:ev.delegasiKeWWK?"Delegasi ke Wakil":"Diwakilkan"},
    };
    const bk = st==="diwakilkan"||ev.delegasiKeWWK?"diwakilkan":st;
    const b = badges[bk]||{bg:"#F1F5F9",color:"#64748B",icon:"–",text:"–"};
    return (
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <span style={{background:b.bg,color:b.color,borderRadius:20,padding:"4px 12px",fontSize:12,fontWeight:800}}>{b.icon} {b.text}</span>
        <KonfirmasiByBadge by={byAdj}/>
        {ev.delegasiKeWWK&&role==="walikota"&&<span style={{fontSize:12,color:"#7C3AED",background:"#EDE9FE",borderRadius:4,padding:"2px 6px"}}>→ Wawali</span>}
        {ev.perwakilanWK&&role==="walikota"&&<span style={{fontSize:12,color:"#92400E",background:"#FEF3C7",borderRadius:4,padding:"2px 6px"}}>→ {ev.perwakilanWK}</span>}
        {ev.perwakilanWWK&&role==="wakilwalikota"&&<span style={{fontSize:12,color:"#92400E",background:"#FEF3C7",borderRadius:4,padding:"2px 6px"}}>→ {ev.perwakilanWWK}</span>}
      </div>
    );
  };

  const EventBlock = ({ev}) => {
    const isToday = ev.tanggal===today;
    const isTomorrow = ev.tanggal===tomorrow;
    const evDt = tglAcara(ev);
    const hoursLeft = (evDt-now)/(1000*60*60);
    const isExpanded = expandedId===ev.id;
    const isUrgent = hoursLeft>0&&hoursLeft<=3;
    const st = statusWK(ev);
    const kehadiranLocked = isKehadiranLocked(ev);

    return (
      <div style={{background:"white",borderRadius:18,marginBottom:10,overflow:"hidden",boxShadow:"0 2px 16px rgba(10,22,40,0.08)",border:"1.5px solid "+(isToday?"#C9A84C":isUrgent?"#FCA5A5":"#E8EDF4")}}>
        {/* Header strip */}
        {(isToday||isTomorrow||isUrgent)&&<div style={{background:isToday?"linear-gradient(90deg,"+NAVY+",#1B4080)":isUrgent?"#FEF2F2":"#F0F4FF",padding:"5px 16px",display:"flex",alignItems:"center",gap:6}}>
          <span style={{fontSize:12,fontWeight:800,color:isToday?GOLD:isUrgent?"#DC2626":"#4F46E5",letterSpacing:1,textTransform:"uppercase"}}>
            {isToday?"● HARI INI":isUrgent?"⚠️ "+Math.round(hoursLeft)+" JAM LAGI":"BESOK"}
          </span>
        </div>}

        {/* Main card — clickable to expand */}
        <div onClick={()=>setExpanded(isExpanded?null:ev.id)} style={{padding:"16px",cursor:"pointer",userSelect:"none"}}>
          <div style={{display:"flex",gap:14,alignItems:"flex-start"}}>
            {/* Date block */}
            <div style={{minWidth:52,textAlign:"center",background:isToday?"linear-gradient(135deg,"+NAVY+",#1B4080)":"#F8FAFF",borderRadius:12,padding:"8px 4px",flexShrink:0}}>
              <div style={{fontSize:12,fontWeight:800,color:isToday?GOLD:"#94A3B8",textTransform:"uppercase",letterSpacing:0.5}}>{getHari(ev.tanggal).slice(0,3)}</div>
              <div style={{fontSize:22,fontWeight:900,color:isToday?"white":"#0F172A",lineHeight:1}}>{ev.tanggal.slice(8)}</div>
              <div style={{fontSize:12,color:isToday?"rgba(255,255,255,0.7)":"#94A3B8",fontWeight:600}}><JamRingkas ev={ev}/></div>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:15,fontWeight:800,color:"#0F172A",lineHeight:1.3,marginBottom:5}}><TandaTerbatas ev={ev}/>{ev.namaAcara}</div>
              <div style={{fontSize:12,color:"#64748B",marginBottom:8}}>{ev.penyelenggara}</div>
              <DisposisiBar ev={ev}/>
              {/* Personil ditugaskan — tampil untuk kabag & kasubbag */}
              {["kabag","kasubbag_protokol","kasubbag_komdokpim"].includes(role)&&(
                (ev.personil||[]).length===0
                  ?<div style={{display:"flex",alignItems:"center",gap:5,marginTop:6}}>
                    <span style={{fontSize:12,color:"#CBD5E1"}}>○</span>
                    <span style={{fontSize:13,color:"#CBD5E1",fontStyle:"italic"}}>Belum ada personil ditugaskan</span>
                  </div>
                  :<div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:7,alignItems:"center"}}>
                    <span style={{fontSize:12,color:"#64748B",fontWeight:600,marginRight:2}}>👥</span>
                    {(ev.personil||[]).map((un,i)=>(
                      <span key={i} style={{background:"#EFF6FF",color:"#1D4ED8",borderRadius:5,padding:"2px 7px",fontSize:12,fontWeight:700,border:"1px solid #BFDBFE"}}>
                        {loadUsers().find(u=>u.username===un)?.nama||un}
                      </span>
                    ))}
                  </div>
              )}
            </div>
            <div style={{color:"#C8D4E0",transition:"transform 0.2s",transform:isExpanded?"rotate(180deg)":"none",marginTop:4,fontSize:12}}>▼</div>
          </div>
        </div>

        {/* Detail panel */}
        {isExpanded&&<div style={{borderTop:"1px solid #F1F5F9",padding:"14px 16px",background:"#FAFBFF"}}>
          {/* Info acara */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            {[
              {l:"Tanggal",v:getHari(ev.tanggal)+", "+fmt(ev.tanggal)},
              {l:"Pukul",v:fmtJamWita(ev)},
              {l:"Lokasi",v:ev.lokasi||"-"},
              {l:"Pakaian",v:ev.pakaian},
              {l:"Penyelenggara",v:ev.penyelenggara},
              ev.kontak?{l:"Kontak",v:ev.kontak}:null,
              ev.catatan?{l:"Catatan",v:ev.catatan}:null,
            ].filter(Boolean).map(f=>(
              <div key={f.l} style={{gridColumn:f.l==="Tanggal"||f.l==="Catatan"||f.l==="Penyelenggara"?"span 2":"span 1",minWidth:0}}>
                <div style={{fontSize:12,color:"#94A3B8",fontWeight:700,textTransform:"uppercase",letterSpacing:0.5,marginBottom:2}}>{f.l}</div>
                <div style={{fontSize:13,color:"#0F172A",fontWeight:600,overflowWrap:"anywhere"}}>{f.v}</div>
                {f.l==="Kontak"&&<div style={{marginTop:5}}><KontakActions kontak={ev.kontak}/></div>}
              </div>
            ))}
          </div>

          {/* Naskah sambutan untuk pimpinan — satu baris, buka di pembaca layar penuh */}
          <TombolNaskah ev={ev} varian="baris" jarak={{marginBottom:12}}/>
          {/* Catatan pimpinan jika ada */}
          {ev.catatanPimpinan&&<div style={{background:"#EEF2FF",borderRadius:8,padding:"8px 12px",marginBottom:12,fontSize:12,color:"#3730A3",fontStyle:"italic"}}>
            💬 {ev.catatanPimpinan}
          </div>}

          {/* ── Panel Caption Instagram — muncul setelah acara selesai & caption disetujui ── */}
          {(()=>{
            const sudahSelesai = tglAcara(ev,"23:59") < new Date();
            const captionAda   = ev.captionStatus==="disetujui";
            if (!sudahSelesai||!captionAda) return null;
            const myCaption = role==="walikota" ? ev.captionWK : ev.captionWWK||ev.captionWK;
            if (!myCaption) return null;
            return (
              <div style={{background:"linear-gradient(135deg,#EFF6FF,#F0FDF4)",borderRadius:12,padding:"14px 16px",marginBottom:12,border:"1.5px solid #BFDBFE"}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
                  <span style={{fontSize:16}}>📱</span>
                  <div style={{fontSize:13,fontWeight:800,color:"#1D4ED8",textTransform:"uppercase",letterSpacing:0.8}}>
                    Caption Instagram Anda
                  </div>
                </div>
                <div style={{fontSize:12,lineHeight:1.7,color:"#1E293B",background:"white",padding:"10px 12px",borderRadius:9,whiteSpace:"pre-wrap",marginBottom:10}}>
                  {myCaption}
                </div>
                <button onClick={e=>{e.stopPropagation();navigator.clipboard.writeText(myCaption);showT("Caption disalin ✓");}}
                  style={{width:"100%",padding:"9px",borderRadius:9,border:"none",background:"#1D4ED8",color:"white",fontWeight:700,cursor:"pointer",fontSize:12}}>
                  📋 Salin Caption
                </button>
              </div>
            );
          })()}

          {/* Aksi kehadiran — hanya untuk Wali Kota (WWK punya panel disposisi sendiri di bawah) */}
          {role==="walikota"&&!ev.delegasiKeWWK&&<div style={{marginBottom:10}}>
            <div style={{fontSize:13,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Konfirmasi Kehadiran</div>
            {kehadiranLocked
              ?<KehadiranLockedBanner/>
              :<div style={{display:"flex",gap:8}}>
                {[{s:"hadir",l:"✓  Saya Hadir",c:GREEN},{s:"tidak_hadir",l:"✗  Tidak Hadir",c:"#991B1B"}].map(({s,l,c})=>(
                  <button key={s} onClick={e=>{e.stopPropagation();
                    upd(ev.id,{statusWK:s,delegasiKeWWK:false,perwakilanWK:"",statusWK_by:"walikota"});
                    showT("Kehadiran berhasil dikonfirmasi");
                  }} style={{flex:1,padding:"13px 8px",borderRadius:12,cursor:"pointer",fontWeight:800,fontSize:13,border:"2px solid "+c,background:statusWK(ev)===s?c:"white",color:statusWK(ev)===s?"white":c,transition:"all 0.15s"}}>{l}</button>
                ))}
              </div>
            }
          </div>}

          {/* Disposisi — hanya Wali Kota */}
          {role==="walikota"&&!kehadiranLocked&&<div style={{marginBottom:8}}>
            <div style={{fontSize:13,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Disposisi Kehadiran</div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              <button onClick={e=>{e.stopPropagation();if(ev.delegasiKeWWK){showT("Sudah didelegasikan ke Wakil Wali Kota");return;}
                upd(ev.id,{statusWK:"diwakilkan",delegasiKeWWK:true,perwakilanWK:"",statusWK_by:"walikota"});showT("Didelegasi ke Wakil Wali Kota");
              }} style={{flex:1,minWidth:140,padding:"11px",borderRadius:10,border:"none",cursor:"pointer",fontWeight:700,fontSize:12,background:ev.delegasiKeWWK?GREEN:"#ECFDF5",color:ev.delegasiKeWWK?"white":GREEN}}>
                {ev.delegasiKeWWK?"✓ Delegasi ke Wawali":"Delegasi ke Wakil WK"}
              </button>
              <button onClick={e=>{e.stopPropagation();setDelegTarget({id:ev.id,side:"wk"});}} style={{flex:1,minWidth:140,padding:"11px",borderRadius:10,border:"1.5px solid #CBD5E1",cursor:"pointer",fontWeight:600,fontSize:12,background:"white",color:"#475569"}}>
                Wakilkan Pejabat Lain
              </button>
            </div>
            {(ev.delegasiKeWWK||ev.perwakilanWK)&&<button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWK:null,delegasiKeWWK:false,perwakilanWK:""});showT("Disposisi dicabut","warn");}} style={{marginTop:8,width:"100%",padding:"9px",borderRadius:9,border:"1.5px solid #FCA5A5",background:"white",color:"#EF4444",cursor:"pointer",fontSize:12,fontWeight:700}}>
              Cabut Disposisi
            </button>}
          </div>}

          
          {/* Info disposisi WK — untuk Wakil Wali Kota (terima disposisi) */}
          {role==="wakilwalikota"&&ev.delegasiKeWWK&&<div style={{background:"#EDE9FE",border:"1.5px solid #7c3aed",borderRadius:10,padding:"10px 14px",marginBottom:12}}>
            <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
              <span style={{fontSize:18}}>↩</span>
              <div>
                <div style={{fontSize:12,fontWeight:800,color:"#5b21b6",textTransform:"uppercase",letterSpacing:0.5}}>Disposisi dari Wali Kota</div>
                <div style={{fontSize:12,fontWeight:700,color:"#7c3aed"}}>
                  {ev.statusWK_by==="walikota"?"Ditetapkan langsung oleh Wali Kota":"Diinput oleh Ajudan Wali Kota"}
                </div>
              </div>
            </div>
            <div style={{fontSize:13,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Konfirmasi Kehadiran Wakil Wali Kota</div>
            {kehadiranLocked
              ?<KehadiranLockedBanner/>
              :<><div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:8}}>
                {[{s:"hadir",l:"✓  Saya Hadir",c:GREEN},{s:"tidak_hadir",l:"✗  Tidak Hadir",c:"#991B1B"}].map(({s,l,c})=>(
                  <button key={s} onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:s,statusWWK_by:"wakilwalikota",delegasiWWKJajaran:false,perwakilanWWK:""});showT("Kehadiran berhasil dikonfirmasi");}}
                    style={{flex:1,padding:"11px 8px",borderRadius:11,cursor:"pointer",fontWeight:800,fontSize:12,border:"2px solid "+c,background:ev.statusWWK===s?c:"white",color:ev.statusWWK===s?"white":c,transition:"all 0.15s"}}>{l}</button>
                ))}
              </div>
              <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"diwakilkan",delegasiWWKJajaran:true,statusWWK_by:"wakilwalikota"});showT("Pilih pejabat yang mewakili");}}
              style={{width:"100%",padding:"10px",borderRadius:10,border:"1.5px solid #7c3aed",background:ev.statusWWK==="diwakilkan"?"#7c3aed":"white",color:ev.statusWWK==="diwakilkan"?"white":"#7c3aed",cursor:"pointer",fontSize:12,fontWeight:700,marginBottom:ev.statusWWK==="diwakilkan"?8:0}}>
              {ev.statusWWK==="diwakilkan"?"✓ Didelegasikan ke Jajaran Lain":"→ Delegasikan ke Jajaran Lain"}
            </button>
            {ev.statusWWK==="diwakilkan"&&<div style={{marginTop:4}}>
              <IsianWakil nilai={ev.perwakilanWWK||""} onSimpan={v=>upd(ev.id,{perwakilanWWK:v})}
                placeholder="Nama pejabat yang mewakili..." style={{width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid #CBD5E1",fontSize:12,boxSizing:"border-box"}}/>
            </div>}
            </>}
          </div>}
          {/* Wakilwalikota tanpa disposisi WK — konfirmasi langsung */}
          {role==="wakilwalikota"&&!ev.delegasiKeWWK&&ev.untukPimpinan.includes("wakilwalikota")&&<div style={{marginBottom:10}}>
            <div style={{fontSize:13,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Konfirmasi Kehadiran</div>
            {kehadiranLocked
              ?<KehadiranLockedBanner/>
              :<><div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:8}}>
                {[{s:"hadir",l:"✓  Saya Hadir",c:GREEN},{s:"tidak_hadir",l:"✗  Tidak Hadir",c:"#991B1B"}].map(({s,l,c})=>(
                  <button key={s} onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:s,statusWWK_by:"wakilwalikota",delegasiWWKJajaran:false,perwakilanWWK:""});showT("Kehadiran berhasil dikonfirmasi");}}
                    style={{flex:1,padding:"13px 8px",borderRadius:12,cursor:"pointer",fontWeight:800,fontSize:13,border:"2px solid "+c,background:ev.statusWWK===s?c:"white",color:ev.statusWWK===s?"white":c,transition:"all 0.15s"}}>{l}</button>
                ))}
              </div>
              <button onClick={e=>{e.stopPropagation();upd(ev.id,{statusWWK:"diwakilkan",delegasiWWKJajaran:true,statusWWK_by:"wakilwalikota"});}}
                style={{width:"100%",padding:"10px",borderRadius:10,border:"1.5px solid #7c3aed",background:ev.statusWWK==="diwakilkan"?"#7c3aed":"white",color:ev.statusWWK==="diwakilkan"?"white":"#7c3aed",cursor:"pointer",fontSize:12,fontWeight:700}}>
                {ev.statusWWK==="diwakilkan"?"✓ Didelegasikan":"→ Delegasikan ke Jajaran Lain"}
              </button>
              {ev.statusWWK==="diwakilkan"&&<IsianWakil nilai={ev.perwakilanWWK||""} onSimpan={v=>upd(ev.id,{perwakilanWWK:v})}
                placeholder="Nama pejabat yang mewakili..." style={{width:"100%",marginTop:8,padding:"8px 10px",borderRadius:8,border:"1.5px solid #CBD5E1",fontSize:12,boxSizing:"border-box"}}/>}
              </>
            }
          </div>}

          {/* Catatan pimpinan — hanya pimpinan yang bisa edit */}
          {(role==="walikota"||role==="wakilwalikota")&&<div>
            <div style={{fontSize:13,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,marginBottom:6}}>Arahan / Catatan untuk Tim</div>
            <CatatanInput
              evId={ev.id}
              initial={ev.catatanPimpinan}
              onSave={v=>{upd(ev.id,{catatanPimpinan:v});showT("Catatan disimpan");}}
              label={null}
              placeholder="Ketik arahan atau catatan khusus..."
            />
          </div>}
          {/* Catatan pimpinan — tampil saja untuk role lain jika ada isi */}
          {!(role==="walikota"||role==="wakilwalikota")&&ev.catatanPimpinan&&<div style={{background:"#EEF2FF",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#3730A3",fontStyle:"italic"}}>
            💬 Arahan: {ev.catatanPimpinan}
          </div>}
        </div>}
      </div>
    );
  };

  const greetingHour = new Date().getHours();
  const greeting = greetingHour<11?"Selamat Pagi":greetingHour<15?"Selamat Siang":greetingHour<18?"Selamat Sore":"Selamat Malam";
  const roleTitle = {
    walikota:"Wali Kota Tarakan",wakilwalikota:"Wakil Wali Kota Tarakan",
    kabag:jabatanKabag(),
    kasubbag_protokol:ROLE_LABEL.kasubbag_protokol,kasubbag_komdokpim:"Kasubbag Komdokpim",
    ajudan:"Ajudan Pimpinan",
    staf:"Staf Protokol",
    timkom:"Staf Komunikasi & Dokumentasi",
  mitra_kerja:"Mitra Kerja Pemkot",
  };
  const title = roleTitle[role]||"Pengguna";

  return (
    <div style={{flex:1,overflowY:"auto",background:"#F4F7FF"}}>
      {/* Greeting header */}
      <div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1B3360 100%)",padding:isMobile?"20px 18px 24px":"28px 36px 32px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-30,right:-30,width:140,height:140,borderRadius:"50%",background:"rgba(201,168,76,0.08)"}}/>
        <div style={{position:"absolute",bottom:-20,right:40,width:80,height:80,borderRadius:"50%",background:"rgba(201,168,76,0.05)"}}/>
        <div style={{color:"rgba(255,255,255,0.6)",fontSize:12,marginBottom:4}}>{greeting},</div>
        <div style={{color:"white",fontSize:isMobile?20:24,fontWeight:900,marginBottom:2}}>{user?.nama||title}</div>
        <div style={{color:GOLD,fontSize:12,fontWeight:600}}>
          {fmt(todayStr())} &nbsp;·&nbsp;{" "}
          {(role==="kasubbag_protokol"||role==="kasubbag_komdokpim"||role==="kabag")
            ?pendingApproval.length+" menunggu approval · "+upcoming.length+" akan datang"
            :upcoming.length+" agenda akan datang"
          }
        </div>
      </div>

      <div style={{padding:isMobile?"14px":"20px 28px"}}>
        {/* ── Kartu Sorotan Hari Ini — dengan agenda belum konfirmasi ── */}
        {(role==="walikota"||role==="wakilwalikota")
          ?<KartuSorotanHariIni events={myEvs} filterPimpinan={role==="wakilwalikota"?"wakilwalikota":undefined} isMobile={isMobile} showUnconfirmed={true}/>
          :<KartuSorotanHariIni events={myEvs} isMobile={isMobile}/>
        }
        {/* ── Layout Side-by-Side khusus Wakil Wali Kota ───────────── */}
        {role==="wakilwalikota"&&!isMobile&&(
          <div style={{display:"grid",gridTemplateColumns:"340px 1fr",gap:16,marginBottom:16}}>
            {/* Sisi kiri: Kartu Sorotan Khusus WWK */}
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <SorotanKhususWWK events={myEvs} upd={upd} showT={showT}
                setDelegTarget={setDelegTarget} setExpandedId={setExpanded}/>
            </div>
            {/* Sisi kanan: Daftar Jadwal hanya preview 3 terdekat */}
            <div>
              {upcoming.slice(0,3).map(ev=><EventBlock key={ev.id} ev={ev}/>)}
              {upcoming.length>3&&<div style={{textAlign:"center",fontSize:12,color:"#94A3B8",padding:"8px 0"}}>
                + {upcoming.length-3} agenda lagi di bawah
              </div>}
            </div>
          </div>
        )}
        {/* Alert kontekstual per role */}
        {(role==="walikota"||role==="wakilwalikota")&&upcoming.filter(e=>!statusWK(e)&&!e.delegasiKeWWK).length>0&&(
          <div style={{background:"#FFFBEB",border:"1.5px solid #F59E0B",borderRadius:12,padding:"12px 16px",marginBottom:14,display:"flex",gap:10,alignItems:"center"}}>
            <span style={{fontSize:20}}>📋</span>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:"#92400E"}}>Ada agenda yang belum dikonfirmasi</div>
              <div style={{fontSize:12,color:"#B45309",marginTop:2}}>{upcoming.filter(e=>!statusWK(e)&&!e.delegasiKeWWK).length} jadwal menunggu konfirmasi kehadiran</div>
            </div>
          </div>
        )}
        {(role==="kasubbag_protokol"||role==="kasubbag_komdokpim"||role==="kabag")&&pendingApproval.length>0&&(
          <div style={{background:"#F5F3FF",border:"1.5px solid #A78BFA",borderRadius:12,padding:"12px 16px",marginBottom:14,display:"flex",gap:10,alignItems:"center"}}>
            <span style={{fontSize:20}}>⏳</span>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:"#5B21B6"}}>{pendingApproval.length} jadwal menunggu persetujuan Anda</div>
              <div style={{fontSize:12,color:"#7C3AED",marginTop:2}}>Klik kartu untuk review dan setujui</div>
            </div>
          </div>
        )}
        {/* ── Ringkasan Eksekutif — khusus kabag ── */}
        {role==="kabag"&&(()=>{
          const now2=new Date();
          const todayS=localDateStr();
          const thisMonth=todayS.slice(0,7);
          const acaraHariIni=myEvs.filter(e=>e.tanggal===todayS&&e.alur==="disetujui").length;
          const menungguPersetujuan=myEvs.filter(e=>e.alur==="menunggu_kabag").length;
          const selesaiBulanIni=myEvs.filter(e=>e.alur==="disetujui"&&e.tanggal.startsWith(thisMonth)&&tglAcara(e)<now2).length;
          const belumKonfirmasi=myEvs.filter(e=>e.alur==="disetujui"&&tglAcara(e)>=now2&&(e.untukPimpinan||[]).some(p=>p==="walikota"?!e.statusWK:!e.statusWWK)).length;
          const stats=[
            {label:"Hari Ini",value:acaraHariIni,icon:"📅",color:"#1D4ED8",bg:"#EFF6FF",border:"#BFDBFE"},
            {label:"Menunggu Persetujuan",value:menungguPersetujuan,icon:"⏳",color:menungguPersetujuan>0?"#92400E":"#065F46",bg:menungguPersetujuan>0?"#FEF3C7":"#F0FDF4",border:menungguPersetujuan>0?"#FDE68A":"#86EFAC"},
            {label:"Belum Konfirmasi",value:belumKonfirmasi,icon:"🔔",color:belumKonfirmasi>0?"#B45309":"#065F46",bg:belumKonfirmasi>0?"#FFFBEB":"#F0FDF4",border:belumKonfirmasi>0?"#FDE68A":"#86EFAC"},
            {label:"Selesai Bulan Ini",value:selesaiBulanIni,icon:"✅",color:"#065F46",bg:"#F0FDF4",border:"#86EFAC"},
          ];
          return(
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:16}}>
              {stats.map(s=>(
                <div key={s.label} style={{background:s.bg,border:"1.5px solid "+s.border,borderRadius:12,padding:"12px 10px",textAlign:"center"}}>
                  <div style={{fontSize:20,marginBottom:4}}>{s.icon}</div>
                  <div style={{fontSize:isMobile?22:28,fontWeight:900,color:s.color,lineHeight:1}}>{s.value}</div>
                  <div style={{fontSize:12,color:s.color,fontWeight:600,marginTop:4,lineHeight:1.3}}>{s.label}</div>
                </div>
              ))}
            </div>
          );
        })()}
        {/* Evaluasi reminder untuk staf/timkom */}
        {myEvs.filter(e=>(e.personil||[]).includes(user.username)&&tglAcara(e,"23:59")<now&&!pengisiEvaluasi(e,user.username,loadUsers())&&e.alur==="disetujui").length>0&&(
            <div style={{background:"#FEF3C7",border:"1.5px solid #F59E0B",borderRadius:12,padding:"12px 16px",marginBottom:14,display:"flex",gap:10,alignItems:"center",cursor:"pointer"}}
              onClick={()=>showT("Buka kartu kegiatan → tombol 📝 Isi Evaluasi","info")}>
              <span style={{fontSize:20,flexShrink:0}}>📝</span>
              <div style={{flex:1}}>
                <div style={{fontSize:13,fontWeight:700,color:"#92400E"}}>{myEvs.filter(e=>(e.personil||[]).includes(user.username)&&tglAcara(e,"23:59")<now&&!pengisiEvaluasi(e,user.username,loadUsers())&&e.alur==="disetujui").length} kegiatan belum dievaluasi</div>
                <div style={{fontSize:12,color:"#B45309",marginTop:2}}>Buka kartu kegiatan yang sudah selesai → tombol "Isi Evaluasi"</div>
              </div>
              <span style={{fontSize:18,color:"#B45309"}}>→</span>
            </div>
        )}

        {/* Peringatan acara berdekatan — hanya untuk agenda hari ini atau mendatang */}
        {(()=>{const _now=new Date();const _futureEvs=myEvs.filter(e=>tglAcara(e,"00:00")>=_now);const _pairs=getOverlappingPairs(_futureEvs);if(_pairs.length===0)return null;return(
            <div style={{background:"#FEF2F2",border:"1.5px solid #FECACA",borderRadius:12,padding:"12px 16px",marginBottom:14,cursor:"default"}}>
              <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                <span style={{fontSize:20,flexShrink:0}}>⚡</span>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:700,color:"#991B1B",marginBottom:5}}>
                    {_pairs.length} pasang agenda berdekatan
                  </div>
                  {_pairs.map((p,i)=>(
                    <div key={i} style={{background:"white",borderRadius:8,padding:"7px 10px",marginBottom:i<_pairs.length-1?5:0,border:"1px solid #FECACA"}}>
                      <div style={{fontSize:13,color:"#374151",fontWeight:600,lineHeight:1.4}}>
                        <span style={{color:"#991B1B",fontWeight:800}}>{jamLayar(p.a)}</span> {p.a.namaAcara}
                        <span style={{color:"#9CA3AF",margin:"0 6px"}}>vs</span>
                        <span style={{color:"#991B1B",fontWeight:800}}>{jamLayar(p.b)}</span> {p.b.namaAcara}
                      </div>
                      <div style={{fontSize:12,color:"#9CA3AF",marginTop:3}}>
                        Selisih {p.diff} menit · {new Date(p.a.tanggal).toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"})}
                        {p.a.untukPimpinan.some(x=>p.b.untukPimpinan.includes(x))&&
                          <span style={{marginLeft:6,background:"#FEE2E2",color:"#991B1B",padding:"1px 5px",borderRadius:4,fontWeight:700}}>
                            {p.a.untukPimpinan.filter(x=>p.b.untukPimpinan.includes(x)).map(x=>x==="walikota"?<abbr key={x} title="Wali Kota" style={{textDecoration:"none"}}>WK</abbr>:<abbr key={x} title="Wakil Wali Kota" style={{textDecoration:"none"}}>WWK</abbr>).reduce((acc,cur,i)=>i===0?[cur]:[...acc," & ",cur],[])}
                          </span>
                        }
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
        );})()}
        {/* Antrian Approval untuk kasubbag_protokol/kabag */}
        {pendingApproval.length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:"#7C3AED",letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
            <span>⏳</span> Menunggu Persetujuan Anda ({pendingApproval.length})
          </div>
          {pendingApproval.map(ev=><EventBlock key={ev.id} ev={ev}/>)}
          <div style={{marginBottom:14}}/>
        </>}
        {/* Agenda akan datang */}
        {upcoming.length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:NAVY,letterSpacing:1.5,textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
            <span>📅</span> Agenda Mendatang
          </div>
          {upcoming.map(ev=><EventBlock key={ev.id} ev={ev}/>)}
        </>}

        {upcoming.length===0&&(
          <div style={{textAlign:"center",padding:"50px 20px",color:"#94A3B8"}}>
            <div style={{fontSize:48,marginBottom:10}}>✅</div>
            <div style={{fontSize:16,fontWeight:700,color:"#334155",marginBottom:4}}>Tidak ada agenda mendatang</div>
            <div style={{fontSize:13}}>Semua agenda telah selesai atau belum dijadwalkan.</div>
          </div>
        )}

        {/* Riwayat singkat */}
        {past.length>0&&<>
          <div style={{fontSize:13,fontWeight:800,color:"#94A3B8",letterSpacing:1.5,textTransform:"uppercase",margin:"20px 0 8px",borderTop:"1px solid #E2E8F0",paddingTop:16,display:"flex",alignItems:"center",gap:6}}>
            <span>📁</span> Riwayat Terakhir
          </div>
          {past.slice(0,3).map(ev=><EventBlock key={ev.id} ev={ev}/>)}
          {past.length>3&&<div style={{textAlign:"center",fontSize:12,color:"#94A3B8",marginTop:4}}>+ {past.length-3} agenda sebelumnya</div>}
        </>}
      </div>
    </div>
  );
}

// ==================== FORM ====================
  // FormView is a top-level component (defined outside App) to prevent re-mount on every keystroke


  // ==================== MAIN CONTENT ====================
  const pageTitle=tab==="agenda_terbatas"?"Agenda Terbatas":tab==="jam_kerja"?"Jam Kerja Tim":tab==="naskah"?"Naskah Sambutan":tab==="survei_ruangan"?"Survei Kepuasan Ruangan":tab==="survei_pimpinan"?"Survei Layanan":tab==="indikator_kinerja"?"Indikator Kinerja":tab==="beranda"?"Beranda":tab==="sekda"?"Agenda Sekda":tab==="monitor_wa"?"Monitor WA":tab==="kalender_bersama"?"Kalender Bersama":tab==="ekinerja"?"Generator E-Kinerja":tab==="tayang"?"Agenda Kegiatan Pimpinan":tab==="pantau"?"Input & Pantau Jadwal":tab==="undangan"?"Generator Undangan Resmi":tab==="form"?"Input Jadwal Baru":tab==="semua"?"Semua Jadwal":tab==="penugasan"?"Penugasan Saya":tab==="audit"?"Riwayat Alur Jadwal":tab==="dashboard"?"Dashboard":tab==="newsroom"?"Newsroom":tab==="tamu"?"Tamu":tab==="ajudan"?"Konfirmasi Kehadiran":tab==="jadwal"?KASUBBAG_ROLES.includes(role)||role==="kabag"?"Antrian Approval":"Jadwal":"Jadwal";

  // ═══════════════════════════════════════════════════════════════
  // FITUR 1: SAPAAN CERDAS + RINGKASAN PAGI
  // ═══════════════════════════════════════════════════════════════
  const nowHr=new Date().getHours();
  const isMorningWindow=nowHr>=5&&nowHr<10;
  const todayEvents=events.filter(e=>e.alur==="disetujui"&&e.tanggal===todayStr()).sort((a,b)=>urutAcara(a,b));
  const tmrwEvents=events.filter(e=>e.alur==="disetujui"&&e.tanggal===tomorrowStr());
  // Usulan perubahan dan permintaan pembatalan sama-sama menunggu tindakan,
  // meski `alur`-nya sudah "disetujui". Menghitung `alur` saja membuat sapaan
  // ini menyebut angka yang lebih kecil daripada lencana "Pending Approval"
  // di layar yang sama.
  const pendingMyAction=events.filter(e=>{
    if(role==="admin_rk"&&(e.alur==="draft"||e.alur==="ditolak")&&e.submittedBy===user?.username)return true;
    // Usulan perubahan hanya urusan Kasubbag Protokol; pembatalan urusan keduanya.
    if(KASUBBAG_ROLES.includes(role))
      return e.alur==="menunggu_kasubbag"||e.alurHapus==="menunggu_kasubbag"
        ||(role==="kasubbag_protokol"&&e.alurEdit==="menunggu_kasubbag");
    if(role==="kabag")
      return e.alur==="menunggu_kabag"||e.alurEdit==="menunggu_kabag"||e.alurHapus==="menunggu_kabag";
    // Ajudan: agenda yang belum dimulai (angka "belum dikonfirmasi" di dasbornya)
    // ditambah agenda hari ini yang sudah dimulai tapi kehadirannya belum dicatat
    // (kelompok "Sudah Dimulai" di dasbor yang sama).
    if((role==="ajudan_walikota"||role==="ajudan_wakilwalikota")&&e.alur==="disetujui"&&perluKonfirmasiAjudan(e,role))
      return tglAcara(e,"08:00")>=new Date()||e.tanggal===localDateStr(new Date());
    return false;
  });
  const myAssigned=events.filter(e=>e.alur==="disetujui"&&(e.personil||[]).includes(user?.username));
  const nextEvent=todayEvents.find(e=>{const evTime=tglAcara(e);return evTime>new Date();});

  const smartGreetText=(()=>{
    const nm=user?.nama||"";
    const greetW=nowHr<11?"Pagi":nowHr<15?"Siang":nowHr<18?"Sore":"Malam";
    if(pendingMyAction.length>0)return`${greetW}, ${nm} — ${pendingMyAction.length} hal menunggu tindakan Anda`;
    if(nextEvent)return`${greetW}, ${nm} — acara berikutnya: ${nextEvent.namaAcara} pukul ${jamLayar(nextEvent)}`;
    if(todayEvents.length>0)return`${greetW}, ${nm} — ${todayEvents.length} jadwal hari ini`;
    if(tmrwEvents.length>0)return`${greetW}, ${nm} — besok ada ${tmrwEvents.length} jadwal`;
    return`${greetW}, ${nm} — tidak ada jadwal mendekati, semua terkendali`;
  })();

  const showMorningSummary=isMorningWindow&&!morningDismissed&&(todayEvents.length>0||pendingMyAction.length>0);

  const MorningSummaryCard=()=>{
    if(!showMorningSummary)return null;
    // Agenda selain pimpinan: satu baris saja; acaranya sudah ada di daftar.
    if(agendaStaf){
      const tugasHariIni=myAssigned.filter(e=>e.tanggal===hariIniWita()&&!sudahSelesai(e,Date.now())).length;
      const isi=[pendingMyAction.length>0&&pendingMyAction.length+" perlu tindakan",tugasHariIni>0&&tugasHariIni+" tugas Anda hari ini"].filter(Boolean).join(" · ");
      if(!isi)return null;
      return <div style={{display:"flex",alignItems:"center",background:"white",border:"1px solid #E2E8F0",borderRadius:12,padding:"2px 4px 2px 14px",marginBottom:10,fontSize:13,fontWeight:700,color:"#334155"}}>
        <span style={{flex:1}}>{isi}</span>
        <button aria-label="Tutup ringkasan pagi" onClick={()=>setMorningDismissed(true)} style={{width:36,height:36,border:"none",background:"transparent",color:"#64748B",cursor:"pointer",fontSize:14}}>✕</button>
      </div>;
    }
    return <div style={{background:"linear-gradient(135deg,#0A1628,#1B3360)",borderRadius:16,padding:"18px",marginBottom:14,position:"relative",overflow:"hidden",animation:"upSpring 0.4s ease both"}}>
      <div style={{position:"absolute",top:-20,right:-20,width:100,height:100,borderRadius:"50%",background:"rgba(201,168,76,0.08)"}}/>
      <button onClick={()=>setMorningDismissed(true)} style={{position:"absolute",top:10,right:12,background:"rgba(255,255,255,0.15)",border:"none",borderRadius:6,color:"rgba(255,255,255,0.6)",cursor:"pointer",padding:"2px 8px",fontSize:13}}>✕</button>
      <div style={{color:"#C9A84C",fontSize:12,fontWeight:800,letterSpacing:1.5,textTransform:"uppercase",marginBottom:8}}>Briefing Pagi</div>
      <div style={{color:"white",fontSize:15,fontWeight:800,lineHeight:1.4,marginBottom:12}}>{smartGreetText}</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        {todayEvents.length>0&&<div style={{background:"rgba(255,255,255,0.1)",borderRadius:10,padding:"8px 12px",flex:1,minWidth:100}}>
          <div style={{fontSize:20,fontWeight:900,color:"white"}}>{todayEvents.length}</div>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.6)",fontWeight:600}}>Jadwal hari ini</div>
        </div>}
        {pendingMyAction.length>0&&<div style={{background:"rgba(245,158,11,0.15)",borderRadius:10,padding:"8px 12px",flex:1,minWidth:100,border:"1px solid rgba(245,158,11,0.3)"}}>
          <div style={{fontSize:20,fontWeight:900,color:"#FCD34D"}}>{pendingMyAction.length}</div>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.6)",fontWeight:600}}>Perlu tindakan</div>
        </div>}
        {myAssigned.length>0&&<div style={{background:"rgba(34,197,94,0.12)",borderRadius:10,padding:"8px 12px",flex:1,minWidth:100}}>
          <div style={{fontSize:20,fontWeight:900,color:"#86EFAC"}}>{myAssigned.length}</div>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.6)",fontWeight:600}}>Ditugaskan ke Anda</div>
        </div>}
        {nextEvent&&<div style={{width:"100%",background:"rgba(255,255,255,0.08)",borderRadius:10,padding:"10px 12px",display:"flex",alignItems:"center",gap:10,marginTop:2}}>
          <div style={{background:"#C9A84C",color:"#0A1628",borderRadius:8,padding:"4px 8px",fontSize:13,fontWeight:900,flexShrink:0}}>{jamLayar(nextEvent)}</div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:12,fontWeight:700,color:"white",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nextEvent.namaAcara}</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,0.5)"}}>{nextEvent.penyelenggara} · {nextEvent.lokasi||"-"}</div>
          </div>
        </div>}
      </div>
    </div>;
  };

  // ═══════════════════════════════════════════════════════════════
  // FITUR 2: STREAK & STATISTIK PRIBADI
  // ═══════════════════════════════════════════════════════════════
  const UserStreakCard=()=>{
    const mySubmitted=events.filter(e=>e.submittedBy===user?.username);
    const approved=mySubmitted.filter(e=>e.alur==="disetujui");
    const rejected=mySubmitted.filter(e=>e.alur==="ditolak");
    const thisMonth=mySubmitted.filter(e=>{const d=new Date(e.tanggal);const now=new Date();return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();});
    // Streak: berapa hari berturut-turut ada jadwal disetujui tanpa ditolak
    const approvedDates=[...new Set(approved.map(e=>e.tanggal))].sort().reverse();
    let streak=0;
    if(approvedDates.length>0){
      const today=new Date();
      for(let i=0;i<60;i++){
        const d=new Date(today);d.setDate(d.getDate()-i);
        const ds=d.toISOString().slice(0,10);
        if(approvedDates.includes(ds))streak++;
        else if(i>0)break;
      }
    }
    const successRate=mySubmitted.length>0?Math.round(approved.length/mySubmitted.length*100):0;
    if(mySubmitted.length===0)return null;
    return <div style={{background:"white",borderRadius:14,padding:"14px 16px",marginBottom:14,boxShadow:"0 2px 8px rgba(0,0,0,0.04)",border:"1px solid #E8EDF4"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
        <span style={{fontSize:16}}>📊</span>
        <div style={{fontSize:12,fontWeight:800,color:NAVY}}>Statistik Anda</div>
        <div style={{marginLeft:"auto",fontSize:12,color:"#94A3B8"}}>{new Date().toLocaleDateString("id-ID",{month:"long",year:"numeric"})}</div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
        <div style={{textAlign:"center",padding:"10px 4px",background:"#F8FAFF",borderRadius:10}}>
          <div style={{fontSize:22,fontWeight:900,color:NAVY}}>{thisMonth.length}</div>
          <div style={{fontSize:12,color:"#64748B",fontWeight:700,marginTop:2}}>Bulan Ini</div>
        </div>
        <div style={{textAlign:"center",padding:"10px 4px",background:successRate>=80?"#F0FDF4":"#FFFBEB",borderRadius:10}}>
          <div style={{fontSize:22,fontWeight:900,color:successRate>=80?GREEN:"#D97706"}}>{successRate}%</div>
          <div style={{fontSize:12,color:"#64748B",fontWeight:700,marginTop:2}}>Approval Rate</div>
        </div>
        <div style={{textAlign:"center",padding:"10px 4px",background:streak>0?"#EEF2FF":"#F8FAFF",borderRadius:10}}>
          <div style={{fontSize:22,fontWeight:900,color:streak>0?"#4F46E5":"#94A3B8"}}>{streak||"-"}</div>
          <div style={{fontSize:12,color:"#64748B",fontWeight:700,marginTop:2}}>{streak>0?"Hari Streak":"Streak"}</div>
        </div>
      </div>
      {streak>=7&&<div style={{marginTop:10,background:"linear-gradient(90deg,#EEF2FF,#F5F3FF)",borderRadius:8,padding:"6px 10px",fontSize:13,color:"#4338CA",fontWeight:700,textAlign:"center"}}>🔥 {streak} hari berturut-turut jadwal disetujui!</div>}
    </div>;
  };

  // ═══════════════════════════════════════════════════════════════
  // FITUR 4: VIEW TOGGLE (Cards / Timeline) + FAB
  // ═══════════════════════════════════════════════════════════════

  // ── AppCtx value ──
  const _ctxValue={
    expandedId,setExp,role,user,isMobile,events,
    getHari,fmt,fmtShort,todayStr,
    handleUndanganUpload,handleSambutanUpload,commitSambutan,discardSambutan,updAndSync,storageDelete,
    showT,upd,setDelegTarget,setTab,setForm,setEditId,setUsulanMode,setPenugasanEv,setEvaluasiEv,
    rejectTexts,setRT,askConfirm,deleteAndSync,batalkanJadwal,PersonilBanner,cabutPersonilSatu,
    getNamaByUsername,
  };

  const alatPimpinan=layarPimpinan?{role,upd,showT,bukaId:expandedId,setBuka:setExp,rincian:ev=><ExpandedDetail ev={ev} hariEv={getHari(ev.tanggal)}/>,
    hadirOleh,tujuan:tujuanPimpinanLabel,perluNaskah:needsSambutan,terkunci:isKehadiranLocked}:null;
  const daftarStaf=agendaStaf&&<DaftarAgendaStaf daftar={listEvents} rentang={saringStaf.rentang} mencari={!!cariTunda.trim()} isMobile={isMobile}
    tampilan={tampilanStaf} setTampilan={v=>{setTampilanStaf(v);simpanTampilan(v);}}
    onSemua={()=>{setSaringStaf({rentang:"semua",tanggal:"",dari:"",sampai:""});setAgendaFilter("semua");}}/>;

  const mainContentJSX=(<div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",background:"#F0F4FA",overflow:"hidden"}}>
    {/* ── Penanda PLH ──────────────────────────────────────────────
        Selalu terlihat selama masa pendelegasian, supaya yang bersangkutan
        sadar sedang memakai kewenangan pinjaman dan tahu kapan berakhirnya. */}
    {plh&&<div style={{background:"linear-gradient(90deg,#92400E,#B45309)",color:"white",
      padding:isMobile?"7px 12px":"8px 32px",fontSize:isMobile?11.5:12.5,fontWeight:700,
      display:"flex",alignItems:"center",gap:8,flexShrink:0,flexWrap:"wrap"}}>
      <span aria-hidden="true">🛡️</span>
      <span>Anda bertindak sebagai PLH {LABEL_PERAN[plh.untuk]||plh.untuk} s.d. {fmtShort(plh.selesai)}</span>
      {plh.dasar&&<span style={{fontWeight:500,opacity:.85}}>· {plh.dasar}</span>}
    </div>}
    {/* ── Eskalasi: tahap Kasubbag dapat diambil alih Kabag ── */}
    {role==="kabag"&&tab==="jadwal"&&(()=>{
      const diKasubbag=events.filter(e=>e.alur==="menunggu_kasubbag"||e.alurHapus==="menunggu_kasubbag"||e.alurEdit==="menunggu_kasubbag");
      const n=diKasubbag.length;
      if(!n)return null;
      const perlu=diKasubbag.filter(e=>bolehDiambilAlih(e)).length;
      return (
        <div style={{background:"#FFF8E7",borderBottom:"1px solid #FDE68A",color:"#78350F",
          padding:isMobile?"7px 12px":"8px 32px",fontSize:isMobile?11.5:12.5,
          display:"flex",alignItems:"center",gap:10,flexShrink:0,flexWrap:"wrap"}}>
          <span style={{fontWeight:700}}>{n} jadwal masih menunggu Kasubbag</span>
          <button onClick={()=>setAmbilAlihKasubbag(v=>!v)}
            style={{padding:"3px 10px",borderRadius:7,border:"1.5px solid #B45309",
              background:ambilAlihKasubbag?"#B45309":"white",color:ambilAlihKasubbag?"white":"#B45309",
              cursor:"pointer",fontSize:11.5,fontWeight:700}}>
            {ambilAlihKasubbag?"Sembunyikan lagi":"Ambil alih"}
          </button>
          {perlu>0
            ?<span style={{fontWeight:700,color:"#B91C1C"}}>⚡ {perlu} mendesak atau segera dan sudah boleh Anda ambil alih.</span>
            :<span style={{opacity:.75}}>Dipakai bila Kasubbag berhalangan dan belum ditunjuk PLH.</span>}
        </div>
      );
    })()}
    {!isMobile&&<PitaStatus luring={isOffline} galat={dbError} tanya={askConfirm}/>}
    {/* ── Desktop top bar ── */}
    {!isMobile&&<div style={{background:"white",borderBottom:"1px solid #E4EAF2",padding:"14px 32px",display:"flex",alignItems:"center",gap:16,flexShrink:0,boxShadow:"0 1px 8px rgba(0,0,0,0.04)"}}>
      <div style={{flex:1}}>
        <div style={{fontSize:20,fontWeight:800,color:NAVY,letterSpacing:"-0.4px"}}>{pageTitle}</div>
        {!layarPimpinan&&<div style={{fontSize:13.5,color:"#64748B",marginTop:2,fontWeight:500}}>{smartGreetText}</div>}
        {nuansa&&<div style={{fontSize:12.5,color:"#94A3B8",marginTop:2,fontStyle:"italic"}}>{nuansa}</div>}
      </div>
      {pendingList.length>0&&["kasubbag_protokol","kasubbag_komdokpim","kabag","admin_rk"].includes(role)&&<button onClick={goToPending} className="btn-ios" style={{padding:"9px 16px",borderRadius:10,border:"none",background:"linear-gradient(135deg,#EF4444,#DC2626)",color:"white",cursor:"pointer",fontSize:12,fontWeight:700,display:"flex",alignItems:"center",gap:7,boxShadow:"0 4px 14px rgba(220,38,38,0.35)"}}>
        <span style={{background:"rgba(255,255,255,0.25)",borderRadius:"50%",width:20,height:20,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:900}}>{pendingList.length}</span>
        {role==="kasubbag_komdokpim"?"Caption Menunggu":"Pending Approval"}
      </button>}
      <button aria-label="Notifikasi" onClick={()=>setShowNotifCenter(true)} style={{position:"relative",width:38,height:38,borderRadius:10,border:"1.5px solid #E2E8F0",background:"white",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>
        🔔
        {jumlahLonceng>0&&<span style={{position:"absolute",top:-4,right:-4,background:"#EF4444",color:"white",borderRadius:"50%",width:16,height:16,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:900}}>{jumlahLonceng}</span>}
      </button>
      {role==="admin_rk"&&tab==="jadwal"&&<button onClick={bukaInputBaru} className="btn-ios" style={{padding:"9px 18px",borderRadius:10,border:"none",background:"linear-gradient(135deg,"+NAVY+",#1E3254)",color:"white",cursor:"pointer",fontSize:13,fontWeight:700,boxShadow:"0 4px 14px rgba(10,22,40,0.3)"}}>+ Input Jadwal Baru</button>}
    </div>}

    {/* ── Filters — hanya tampil di tab yang menampilkan list event ── */}
    {agendaStaf&&<BarisSaringAgenda isMobile={isMobile} saring={saringStaf} setSaring={setSaringStaf}
      kehadiran={agendaFilter} setKehadiran={setAgendaFilter} cari={searchQ} setCari={setSearchQ} bukaCari={showSearch} setBukaCari={setShowSearch} jumlah={listEvents.length}/>}
    {agendaPimpinan&&<SaringPimpinan isMobile={isMobile} saring={saringStaf} setSaring={setSaringStaf} cari={searchQ} setCari={setSearchQ}
      bukaCari={showSearch} setBukaCari={setShowSearch} timeline={viewMode==="timeline"} setTimeline={v=>setViewMode(v?"timeline":"cards")}/>}
    {!showForm&&!isPantau&&tab!=="tayang"&&(tab==="semua"||(tab==="jadwal"&&!["kasubbag_protokol","kasubbag_komdokpim","kabag"].includes(role))||tab==="mitra")&&<>
    {/* Search bar — expandable */}
    <div style={{background:"white",borderBottom:"1px solid #E4EAF2",padding:"8px "+(isMobile?"14px":"32px"),display:"flex",gap:8,alignItems:"center",flexShrink:0}}>
      {showSearch
        ?<div style={{flex:1,display:"flex",gap:7,alignItems:"center"}}>
          <div style={{flex:1,display:"flex",alignItems:"center",gap:8,background:"#F8FAFC",borderRadius:12,padding:"8px 12px",border:"2px solid "+NAVY}}>
            <span style={{fontSize:15,flexShrink:0}}>🔍</span>
            <input
              autoFocus
              value={searchQ}
              onChange={e=>setSearchQ(e.target.value)}
              placeholder="Cari nama acara, penyelenggara, lokasi, no. surat..."
              style={{flex:1,border:"none",background:"transparent",fontSize:13,color:"#1E293B",outline:"none",minWidth:0}}
            />
            {searchQ&&<button onClick={()=>setSearchQ("")} style={{border:"none",background:"none",color:"#94A3B8",cursor:"pointer",fontSize:16,lineHeight:1,padding:"0 2px",flexShrink:0}}>✕</button>}
          </div>
          <button onClick={()=>{setShowSearch(false);setSearchQ("");}} style={{padding:"8px 14px",borderRadius:10,border:"1.5px solid #E2E8F0",background:"white",color:"#64748B",cursor:"pointer",fontSize:12,fontWeight:700,flexShrink:0}}>Tutup</button>
        </div>
        :<>
          <button onClick={()=>setShowSearch(true)} className="btn-ios" style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:20,border:"1.5px solid #E4EAF2",background:"white",color:"#64748B",cursor:"pointer",fontSize:12,fontWeight:700,flexShrink:0}}>
            <span style={{fontSize:14}}>🔍</span> Cari
          </button>
          {/* View toggle */}
          <div style={{display:"flex",gap:0,background:"#F1F5F9",borderRadius:8,padding:2,flexShrink:0}}>
            <button onClick={()=>setViewMode("cards")} style={{padding:"5px 10px",borderRadius:6,border:"none",background:viewMode==="cards"?"white":"transparent",color:viewMode==="cards"?NAVY:"#94A3B8",cursor:"pointer",fontSize:13,fontWeight:700,boxShadow:viewMode==="cards"?"0 1px 3px rgba(0,0,0,0.1)":"none"}}>Kartu</button>
            <button onClick={()=>setViewMode("timeline")} style={{padding:"5px 10px",borderRadius:6,border:"none",background:viewMode==="timeline"?"white":"transparent",color:viewMode==="timeline"?NAVY:"#94A3B8",cursor:"pointer",fontSize:13,fontWeight:700,boxShadow:viewMode==="timeline"?"0 1px 3px rgba(0,0,0,0.1)":"none"}}>Timeline</button>
          </div>
          <div style={{flex:1}}/>
          <span style={{fontSize:13,color:"#94A3B8",fontWeight:500,flexShrink:0}}>{listEvents.length} agenda</span>
        </>}
    </div>
    {searchQ.trim()&&<div style={{background:"#EFF6FF",padding:"5px "+(isMobile?"14px":"32px"),borderBottom:"1px solid #DBEAFE",display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
      <span style={{fontSize:13,background:NAVY,color:"white",borderRadius:20,padding:"2px 10px",fontWeight:700,letterSpacing:0.5}}>CARI</span>
      <span style={{fontSize:12,color:"#1D4ED8",fontWeight:600}}>"{searchQ}" — {listEvents.length} hasil ditemukan</span>
      <button onClick={()=>{setSearchQ("");setShowSearch(false);}} style={{marginLeft:"auto",padding:"3px 10px",borderRadius:8,border:"1.5px solid #BFDBFE",background:"white",color:"#1D4ED8",cursor:"pointer",fontSize:13,fontWeight:700}}>✕ Hapus</button>
    </div>}
    <div style={{background:"white",borderBottom:"1px solid #E4EAF2",padding:"10px "+(isMobile?"14px":"32px"),display:"flex",gap:6,overflowX:"auto",flexShrink:0,alignItems:"center",scrollbarWidth:"none"}}>
      <style>{"div::-webkit-scrollbar{display:none;}"}</style>
      {[{l:"Hari Ini",v:todayStr()},{l:"Besok",v:tomorrowStr()},{l:"Minggu Ini",v:"week"},{l:"Semua",v:""}].map(q=>{
        const active=(q.v==="week"?filterDate==="week":filterDate===q.v)&&(q.v!==""||filterDate==="");
        return <button key={q.l} onClick={()=>setFDate(q.v==="week"?"week":q.v)} className="btn-ios" style={{padding:"6px 14px",borderRadius:20,border:"1.5px solid "+(active?NAVY:"#E4EAF2"),background:active?"linear-gradient(135deg,"+NAVY+",#1E3254)":"white",color:active?"white":"#64748B",cursor:"pointer",fontSize:13,fontWeight:700,whiteSpace:"nowrap",flexShrink:0,boxShadow:active?"0 2px 8px rgba(10,22,40,0.2)":"none"}}>{q.l}</button>;
      })}
      <input type="date" value={filterDate==="week"||filterDate==="range"?"":filterDate} onChange={e=>setFDate(e.target.value)} style={{padding:"5px 12px",borderRadius:20,border:"1.5px solid #E4EAF2",fontSize:13,color:"#64748B",background:"white",flexShrink:0}}/>
      <button onClick={()=>{setFDate("range");setShowRangeFilter(p=>!p);}} className="btn-ios" style={{padding:"6px 14px",borderRadius:20,border:"1.5px solid "+(filterDate==="range"?NAVY:"#E4EAF2"),background:filterDate==="range"?"linear-gradient(135deg,"+NAVY+",#1E3254)":"white",color:filterDate==="range"?"white":"#64748B",cursor:"pointer",fontSize:13,fontWeight:700,whiteSpace:"nowrap",flexShrink:0}}>📆 Rentang</button>
      {filterDate&&<button onClick={()=>{setFDate("");setFilterFrom("");setFilterTo("");setShowRangeFilter(false);}} className="btn-ios" style={{padding:"6px 11px",borderRadius:20,border:"none",background:"#FEF2F2",color:"#DC2626",cursor:"pointer",fontSize:13,fontWeight:700,flexShrink:0}}>✕ Reset</button>}
    </div>
    {(filterDate&&filterDate!=="all")&&<div style={{background:"#EFF6FF",padding:"6px "+(isMobile?"14px":"32px"),borderBottom:"1px solid #DBEAFE",display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
      <span style={{fontSize:13,background:"#0A1628",color:"white",borderRadius:20,padding:"2px 10px",fontWeight:700,letterSpacing:0.5}}>FILTER AKTIF</span>
      <span style={{fontSize:12,color:"#1D4ED8",fontWeight:600}}>{filterDate==="today"?"Hari Ini":filterDate==="week"?"Minggu Ini":"Rentang: "+filterFrom+" — "+filterTo}</span>
      <button onClick={()=>{setFDate("");setFilterFrom("");setFilterTo("");setShowRangeFilter(false);}} style={{marginLeft:"auto",padding:"3px 10px",borderRadius:8,border:"1.5px solid #BFDBFE",background:"white",color:"#1D4ED8",cursor:"pointer",fontSize:13,fontWeight:700}}>✕ Hapus</button>
    </div>}
    {showRangeFilter&&filterDate==="range"&&<div style={{background:"#F0F4FF",padding:"10px "+(isMobile?"14px":"32px"),borderBottom:"1px solid #E4EAF2",display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
      <span style={{fontSize:13,color:"#475569",fontWeight:700}}>Dari</span>
      <input type="date" value={filterFrom} onChange={e=>setFilterFrom(e.target.value)} style={{padding:"5px 12px",borderRadius:9,border:"1.5px solid #CBD5E1",fontSize:12,color:"#334155",background:"white"}}/>
      <span style={{fontSize:13,color:"#475569",fontWeight:700}}>Sampai</span>
      <input type="date" value={filterTo} onChange={e=>setFilterTo(e.target.value)} style={{padding:"5px 12px",borderRadius:9,border:"1.5px solid #CBD5E1",fontSize:12,color:"#334155",background:"white"}}/>
      {filterFrom&&filterTo&&<span style={{fontSize:13,color:"#0A1628",fontWeight:700,background:"#C9A84C22",padding:"4px 10px",borderRadius:6,border:"1px solid #C9A84C44"}}>{filterFrom} — {filterTo}</span>}
    </div>}
    </>}

    {/* ── Content area ── */}
    <div id="isi-layar" style={{flex:1,overflowY:"auto",padding:isMobile?"12px 14px calc(env(safe-area-inset-bottom,0px) + 72px)":"24px 32px 48px"}}>
      {/* ── Summary bar penugasan — kasubbag protokol & komdokpim di tab tayang ── */}
      {tab==="tayang"&&["kasubbag_protokol","kasubbag_komdokpim"].includes(role)&&(()=>{
        const now=new Date();
        const belumAda=events.filter(e=>e.alur==="disetujui"&&(!e.personil||e.personil.length===0)&&tglAcara(e)>=now);
        if(belumAda.length===0)return(
          <div style={{background:"#F0FDF4",borderRadius:12,padding:"11px 14px",marginBottom:14,border:"1px solid #86EFAC",display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:16}}>✅</span>
            <div style={{fontSize:12,fontWeight:700,color:"#065F46"}}>Semua agenda sudah memiliki personil bertugas</div>
          </div>
        );
        return(
          <div style={{background:"#FFFBEB",borderRadius:12,padding:"12px 14px",marginBottom:14,border:"1.5px solid #FDE68A"}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
              <span style={{fontSize:18}}>⚠️</span>
              <div>
                <div style={{fontSize:13,fontWeight:800,color:"#92400E"}}>{belumAda.length} agenda belum ada personil yang ditugaskan</div>
                <div style={{fontSize:13,color:"#B91C1C",marginTop:1}}>Segera tugaskan agar tidak kosong saat hari H</div>
              </div>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {belumAda.slice(0,5).map(e=>(
                <div key={e.id} style={{display:"flex",alignItems:"center",gap:8,background:"white",borderRadius:8,padding:"7px 10px",border:"1px solid #FDE68A"}}>
                  <span style={{fontSize:12,fontWeight:800,color:"#92400E",background:"#FEF3C7",padding:"2px 7px",borderRadius:6,flexShrink:0}}>
                    {e.tanggal.slice(8)} {["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"][parseInt(e.tanggal.slice(5,7))-1]}
                  </span>
                  <span style={{fontSize:12,fontWeight:600,color:"#1E293B",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.namaAcara}</span>
                  <span style={{fontSize:12,color:"#92400E",fontWeight:700,flexShrink:0}}>{fmtJamWita(e)}</span>
                </div>
              ))}
              {belumAda.length>5&&<div style={{fontSize:13,color:"#B45309",textAlign:"center",fontWeight:600}}>...dan {belumAda.length-5} agenda lainnya</div>}
            </div>
          </div>
        );
      })()}


      {/* ── Ajakan survei kepuasan layanan (IKU 1) — hanya selama formulir terbuka dan belum diisi ── */}
      {(role==="walikota"||role==="wakilwalikota")&&tab==="tayang"&&
        <React.Suspense fallback={null}><AjakanSurveiPimpinan ambil={sesiFetch} isMobile={isMobile} onBuka={()=>setTab("survei_pimpinan")}/></React.Suspense>}

      {/* ── Cuaca hari ini — selain pimpinan; disembunyikan selama pencarian ── */}
      {agendaStaf&&!cariTunda.trim()&&<KartuSorotanHariIni events={[]} ringkas/>}
      {/* ── Morning Summary + Streak ── */}
      {agendaStaf&&!cariTunda.trim()&&<MorningSummaryCard/>}
      {agendaStaf&&!isMobile&&<div style={{background:"linear-gradient(135deg,"+NAVY+" 0%,#1E3254 100%)",padding:"18px 22px",borderRadius:16,marginBottom:20,display:"flex",alignItems:"center",gap:14,boxShadow:"0 6px 24px rgba(10,22,40,0.22)"}}>
        <div style={{width:46,height:46,borderRadius:14,background:"rgba(212,175,90,0.18)",border:"1.5px solid rgba(212,175,90,0.4)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>🏛️</div>
        <div>
          <div style={{fontSize:15,fontWeight:800,color:"white",letterSpacing:"-0.2px"}}>Agenda Pimpinan Kota Tarakan</div>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.55)",marginTop:2}}>{events.filter(e=>e.alur==="disetujui").length} kegiatan disetujui · terlihat semua pengguna</div>
        </div>
      </div>}
      {/* ══ CONTENT ROUTING — setiap tab×role HARUS punya handler ══ */}
      {/* 1. Penugasan (semua role yang punya tab ini) */}
      {tab==="jam_kerja"&&bolehRekapTim
        ?<React.Suspense fallback={<_LazyFallback />}><JamKerjaTim events={events} allUsers={loadUsers()} isMobile={isMobile}/></React.Suspense>
      :tab==="naskah"&&bolehTabNaskah
        ?<HalamanNaskahTab/>
      :tab==="daftar_hadir"&&DAFTAR_HADIR_ROLES.includes(role)
        ?<React.Suspense fallback={<_LazyFallback />}><DaftarHadirAdmin user={user} isMobile={isMobile} showT={showT}/></React.Suspense>
      :tab==="monitor_wa"&&bolehMonitorWA
        ?<React.Suspense fallback={<_LazyFallback />}><MonitorWA ambil={sesiFetch} isMobile={isMobile} showT={showT}/></React.Suspense>
      :tab==="kalender_ruangan"&&bolehKalenderRuangan
        ?<React.Suspense fallback={<_LazyFallback />}><RoomCalendarView isMobile={isMobile} user={user}/></React.Suspense>
      :tab==="rekap_saya"&&REKAP_SAYA_ROLES.includes(role)
        ?<RekapPenugasanBulanan mode="saya" events={events} user={user} isMobile={isMobile} allUsers={loadUsers()}/>
      :tab==="survei_ruangan"&&bolehSurveiRuangan
        ?<React.Suspense fallback={<_LazyFallback />}><SurveiKepuasan ambil={sesiFetch} isMobile={isMobile}/></React.Suspense>
      :tab==="survei_pimpinan"&&(role==="walikota"||role==="wakilwalikota")
        ?<React.Suspense fallback={<_LazyFallback />}><SurveiPimpinan ambil={sesiFetch} showT={showT} isMobile={isMobile}/></React.Suspense>
      :tab==="indikator_kinerja"&&bolehRekapTim
        ?<IndikatorKinerja events={agendaUmum} user={user} isMobile={isMobile} allUsers={loadUsers()} ambil={sesiFetch} upd={upd} unggahNaskah={unggahLampiranNaskah}/>
      :tab==="rekap_penugasan"&&bolehRekapTim
        ?<RekapPenugasanBulanan events={events} user={user} isMobile={isMobile} allUsers={loadUsers()}/>
      :showPenugasan&&bolehRekapTim
        ?<RekapEvaluasi events={events} user={user} isMobile={isMobile} allUsers={loadUsers()} RekapPenugasan={RekapPenugasanBulanan}/>
      :showPenugasan
        ?<PenugasanSayaView events={events} user={user} onOpenEvaluasi={setEvaluasiEv} isMobile={isMobile}/>

      /* 2. Ajudan dashboard */
      :(role==="ajudan_walikota"||role==="ajudan_wakilwalikota")&&tab==="ajudan"
        ?<AjudanDashboard events={events} user={user} upd={upd} showT={showT} setDelegTarget={setDelegTarget} isMobile={isMobile} initialExpandedId={pendingExpandTarget} onExpandConsumed={()=>setPendingExpandTarget(null)}/>

      /* 2b. Manajemen Tamu (GuestDashboard) */
      :tab==="tamu"&&(role==="walikota"||role==="wakilwalikota")
        ?<WaliKotaAudiensiDashboard role={role} user={user} showT={showT} isMobile={isMobile} reloadEvents={reloadEvents}/>
      :tab==="tamu"
        ?<React.Suspense fallback={<_LazyFallback />}>
          <GuestDashboard
            role={role}
            user={user}
            events={events}
            showT={showT}
            isMobile={isMobile}
            reloadEvents={reloadEvents}
          />
        </React.Suspense>

        /* 👇 TAMBAHKAN KODE INI UNTUK AI NEWSROOM 👇 */
      :tab==="newsroom"
        ?<NewsroomDashboard events={agendaUmum} user={user} showT={showT} isMobile={isMobile} upd={upd}/>
      /* 👆 BATAS PENAMBAHAN KODE 👆 */
        
        /* 3. Kabag dashboard */
      :role==="kabag"&&tab==="dashboard"
        ?<KabagDashboard events={events} user={user} upd={upd} showT={showT} askConfirm={askConfirm} batalkanJadwal={batalkanJadwal} pulihkanJadwal={pulihkanJadwal} isMobile={isMobile}/>

      /* 4. Kasubbag dashboard */
      /* ── Admin Undangan: Generator Undangan PDF ── */
      :tab==="ekinerja"
      ?<EKinerjaHalaman events={events} role={role} user={user} isMobile={isMobile} upd={upd}/>
      :role==="admin_undangan"&&tab==="undangan"
      ?<UndanganGenerator isMobile={isMobile} showT={showT} user={user}/>
      :["admin_rk"].includes(role)&&tab==="undangan"
        ?<UndanganGenerator isMobile={isMobile} showT={showT} user={user}/>

      /* punyaPeran: Kasubbag Protokol yang menjadi PLH Komdokpim tetap punya tab
         Antrian dari peran aslinya, dan antreannya muncul di lonceng. */
      :punyaPeran(user,"kasubbag_protokol")&&tab==="dashboard"
        ?<KasubbagDashboard events={events} user={user} upd={upd} showT={showT} askConfirm={askConfirm} isMobile={isMobile} onPenugasan={ev=>setPenugasanEv(ev)}/>

      /* 5. Admin RK: Input & Pantau terpadu */
      :(["admin_rk","kasubbag_protokol","kabag"].includes(role)&&tab==="audit")
        ?<AuditPage events={events} user={user} role={role} isMobile={isMobile}/>

      :(bolehInputJadwal&&tab==="pantau")
        ?<DraftProgressView events={events} user={user} upd={upd} showT={showT} askConfirm={askConfirm} setTab={setTab} isMobile={isMobile} setForm={setForm} setEditId={(id)=>{setUsulanMode(false);setEditId(id);}} deleteAndSync={deleteAndSync} onAddNew={bukaInputBaru} bukaId={pendingExpandTarget} onTerbuka={()=>setPendingExpandTarget(null)}/>

      /* 6. Admin RK: Form input jadwal */
      :showForm
        ?<div data-draf=""><FormView user={user} tersimpan={editId!==null?events.find(e=>e.id===editId):null} form={form} setForm={setForm} editId={editId} usulanMode={usulanMode} setEditId={setEditId} setTab={setTab} isMobile={isMobile} onSubmit={submit} onCancel={()=>{hapusDraf(kunciDrafForm);setForm(emptyForm);setEditId(null);setUsulanMode(false);setTab(bolehInputJadwal?"pantau":"jadwal");}} onOpenAI={()=>setShowAI(true)} onUndanganUpload={handleUndanganUpload} showT={showT} canUploadUndangan={bolehInputJadwal} drafPulih={drafJadwal.pulih} onKosongkanDraf={drafJadwal.kosongkan}/></div>

      /* 7. Admin RK: Rencana Kegiatan ──> SUDAH DIHAPUS SEPENUHNYA DARI SINI */

      /* 8. Kasubbag/Kabag: Antrian Approval (tab jadwal) */
      :(["kasubbag_protokol","kabag"].includes(role)&&tab==="jadwal")
        ?<ApprovalQueueView events={events} role={role} user={user} upd={upd} showT={showT} askConfirm={askConfirm} batalkanJadwal={batalkanJadwal} isMobile={isMobile}/>

      /* 8b. Peminjaman Ruangan — dashboard admin */
      :tab==="agenda_terbatas"&&bolehMenuTerbatas
        ?<LayarTerbatas events={events} users={loadUsers()} user={user} hariIni={todayStr()} onInput={bolehInputJadwal?bukaInputTerbatas:null}
          ket={ev=>[tanggalPanjang(ev.tanggal),ev.jam&&fmtJamDuaZona(ev),tujuanPimpinanLabel(ev),ev.alur==="disetujui"?"":{draft:"Draft",ditolak:"Dikembalikan",menunggu_kasubbag:"Di Kasubbag",menunggu_kabag:"Di Kabag"}[ev.alur]].filter(Boolean).join(" · ")}
          onSimpan={(ev,isi)=>{upd(ev.id,isi);showT(isi.terbatas?"Daftar yang boleh melihat disimpan":"Agenda dibuka kembali untuk semua pegawai");}}/>
      :tab==="kalender_bersama"&&bolehAturKalender
        ?<KalenderBersamaView events={agendaUmum} upd={upd} showT={showT} isMobile={isMobile}/>
      :tab==="plh"&&(role==="kabag"||role==="superadmin")
        ?<React.Suspense fallback={<_LazyFallback />}><PlhManagement user={user} isMobile={isMobile}/></React.Suspense>
      :tab==="ruangan"&&(role==="kabag"||user?.can_manage_rooms)
        ?<BookingDashboard user={user} isMobile={isMobile}/>

      /* 9. Mitra Kerja — Joyful MitraView */
      :role==="mitra_kerja"&&(tab==="mitra"||tab==="jadwal")
        ?<>
          <div style={{margin:"12px 14px 0",background:"#EFF6FF",border:"1.5px solid #BFDBFE",borderRadius:12,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:18,flexShrink:0}}>ℹ️</span>
            <div style={{flex:1}}>
              <div style={{fontSize:12,fontWeight:700,color:"#1D4ED8"}}>Anda masuk sebagai Mitra Kerja Pemkot</div>
              <div style={{fontSize:13,color:"#3B82F6",marginTop:1}}>Hanya dapat melihat jadwal kegiatan yang telah dipublikasikan. Untuk kebutuhan lain, hubungi {namaBagianPendek()}.</div>
            </div>
          </div>
          <MitraView events={events} isMobile={isMobile}/>
        </>

      /* 10. Walpri & Sespri — hanya lihat agenda & personil bertugas */
      :(role==="walpri"||PERAN_SESPRI.includes(role))&&(tab==="tayang"||tab==="jadwal")
        ?<>
          <div style={{margin:"12px 14px 0",background:"#F0FDF4",border:"1.5px solid #86EFAC",borderRadius:12,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:18,flexShrink:0}}>👁️</span>
            <div style={{flex:1}}>
              <div style={{fontSize:12,fontWeight:700,color:"#065F46"}}>Anda masuk sebagai {ROLE_LABEL[role]||"Walpri"}</div>
              <div style={{fontSize:13,color:"#16A34A",marginTop:1}}>{PERAN_SESPRI.includes(role)?"Hanya dapat melihat agenda "+(role==="sespri_walikota"?"Wali Kota":"Wakil Wali Kota")+" dan personil yang bertugas.":"Hanya dapat melihat agenda dan personil yang bertugas."}</div>
            </div>
          </div>
          {agendaStaf?daftarStaf
            :listEvents.length===0
            ?<EmptyState icon="📭" message="Belum ada agenda" sub="Jadwal akan muncul setelah disetujui Kabag."/>
            :(!filterDate||filterDate===""||filterDate==="week")&&!cariTunda.trim()
              ?<GroupedEventList evList={listEvents} isMobile={isMobile} viewMode={viewMode}/>
              :<BatasTampil list={listEvents}>{daftar=>viewMode==="timeline"
              ?<TimelineView evList={daftar}/>
              :isMobile
                ?<div>{daftar.map(ev=><EventCard key={ev.id} ev={ev}/>)}</div>
                :<TableView evList={daftar}/>}</BatasTampil>
          }
        </>

      :layarSekda&&tab!=="tayang"
        ?<React.Suspense fallback={<_LazyFallback/>}><LayarSekretarisSekda events={events} username={user?.username||""} showT={showT}/></React.Suspense>

      /* 11. Pimpinan: Beranda (dan tab lama "jadwal") serta Agenda — components/LayarPimpinan.jsx */
      :layarPimpinan&&(tab==="beranda"||tab==="jadwal")
        ?<BerandaPimpinan events={events} sisi={sisiPimpinan(role)} alat={alatPimpinan} isMobile={isMobile}/>
      :agendaPimpinan
        ?<AgendaPimpinan daftar={listEvents} sisi={sisiPimpinan(role)} alat={alatPimpinan} isMobile={isMobile} saring={saringStaf} setSaring={setSaringStaf}
            mencari={!!cariTunda.trim()} timeline={viewMode==="timeline"} tampilTimeline={d=><TimelineView evList={d}/>}/>
      :tab==="jadwal"
        ?<ZenDashboard
            events={events} role={role} user={user}
            upd={upd} showT={showT} isMobile={isMobile}
            setDelegTarget={setDelegTarget}
          />
        
      /* 11. Tayang / Semua — generic event list untuk semua role */
      :(tab==="tayang"||tab==="semua")
        ?<>{role!=="kabag"&&<div style={{padding:isMobile?"12px 14px 0":"16px 24px 0"}}><PintasanNaskah/></div>}
          {agendaStaf?daftarStaf
          :listEvents.length===0
          ?<EmptyState
              icon={filterDate&&filterDate!=="all" ? "🔍" : "📭"}
              message={filterDate&&filterDate!=="all" ? "Tidak ada jadwal ditemukan" : "Belum ada agenda"}
              sub={filterDate&&filterDate!=="all"
                ? "Coba ubah filter atau hapus filter aktif."
                : "Jadwal akan muncul setelah disetujui Kabag."
              }
            />
          :(!filterDate||filterDate===""||filterDate==="week")&&!cariTunda.trim()
              // Semua / Minggu Ini — tampilkan dengan pemisah upcoming/past
              ?<GroupedEventList evList={listEvents} isMobile={isMobile} viewMode={viewMode}/>
              :<BatasTampil list={listEvents}>{daftar=>viewMode==="timeline"
              ?<TimelineView evList={daftar}/>
              :isMobile
                ?<div>{daftar.map(ev=><EventCard key={ev.id} ev={ev}/>)}</div>
                :<TableView evList={daftar}/>}</BatasTampil>
        }</>

      /* 12. Notif — ditangani oleh bell icon, tidak perlu render */
      :tab==="notif"
        ?null

      /* 13. FALLBACK SAFETY NET — tidak pernah blank */
      :<div style={{textAlign:"center",padding:"60px 24px",background:"white",borderRadius:20,boxShadow:"0 2px 16px rgba(0,0,0,0.06)"}}>
          <div style={{fontSize:52,marginBottom:12}}>📋</div>
          <div style={{fontSize:16,fontWeight:700,color:"#334155",marginBottom:6}}>Tidak ada konten</div>
          <div style={{fontSize:13,color:"#94A3B8",marginBottom:16}}>Halaman ini belum tersedia</div>
          <button onClick={()=>setTab(tabAwal(role))} style={{padding:"10px 20px",borderRadius:10,border:"none",background:NAVY,color:"white",cursor:"pointer",fontSize:13,fontWeight:700}}>Kembali ke Halaman Awal</button>
        </div>
      }
    </div>
  </div>);

  // ==================== RENDER ====================
  return (<AppCtx.Provider value={_ctxValue}><KonteksAgenda.Provider value={events}>
  <div className={layarPimpinan?undefined:"layar-kerja"} style={{minHeight:"100vh",width:"100%",background:NAVY,display:"flex"}}>
    <style>{CSS}</style>
    {toast&&<Toast msg={toast.msg} type={toast.type}/>}
    <GlobalLoadingBar active={globalLoading}/>

    {/* ── Pull-to-refresh indicator ── */}
    {pullRefreshing&&<div className="pull-refresh-bar">
      <div className="pull-refresh-spinner"/>
      <span style={{color:"white",fontSize:12,fontWeight:700,marginLeft:10}}>Memperbarui data...</span>
    </div>}

    {/* ── Session Timeout Warning ── */}
    {sessionWarn&&<div className="session-warn">
      <span>⏱️</span>
      <span>Sesi akan berakhir dalam 5 menit karena tidak aktif</span>
      <button onClick={()=>{touchActivity();setSessionWarn(false);}}>Perpanjang</button>
    </div>}

    {/* ── Scroll to Top ── */}
    {showScrollTop&&isMobile&&<button className="scroll-top-btn" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})} aria-label="Kembali ke atas">↑</button>}

    {/* ── FAB: Quick Add for admin_rk ── */}
    {isMobile&&role==="admin_rk"&&tab==="jadwal"&&!showForm&&<button onClick={()=>{bukaInputBaru();haptic(60);}} aria-label="Input jadwal baru" style={{position:"fixed",bottom:76,right:isMobile&&showScrollTop?60:16,zIndex:260,width:52,height:52,borderRadius:16,border:"none",background:"linear-gradient(135deg,#0A1628,#1E3254)",color:"#C9A84C",cursor:"pointer",fontSize:24,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 6px 24px rgba(10,22,40,0.4),0 0 0 3px rgba(201,168,76,0.15)",transition:"all 0.2s cubic-bezier(0.34,1.56,0.64,1)"}}>+</button>}

    {showOnboarding&&user&&<OnboardingModal role={user.role} onClose={()=>{
      setShowOnboarding(false);
      try{const s=JSON.parse(localStorage.getItem("jp_seen_onboarding")||"{}");s[user.username]=true;localStorage.setItem("jp_seen_onboarding",JSON.stringify(s));}catch{}
    }}/>}
    {confirmDlg&&<ConfirmModal
      title={confirmDlg.title}
      body={confirmDlg.body}
      confirmLabel={confirmDlg.confirmLabel}
      confirmColor={confirmDlg.confirmColor}
      onConfirm={confirmDlg.onConfirm}
      onCancel={()=>setConfirmDlg(null)}
    />}

    {/* Notif bar pengesahan naskah — hanya saat genting (acara hari ini/besok),
        supaya bilah ini tidak selalu nongol untuk acara yang masih lama */}
    {role==="kabag"&&tab!=="form"&&(()=>{
      const besok=localDateStr(new Date(Date.now()+86400000));
      const genting=notifSahkan.filter(e=>e.tanggal<=besok);
      if(genting.length===0)return null;
      return <div style={{position:"fixed",bottom:isMobile?70:20,left:"50%",transform:"translateX(-50%)",zIndex:2000,background:"#5B21B6",color:"white",borderRadius:12,padding:"10px 18px",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",gap:10,boxShadow:"0 4px 20px rgba(0,0,0,0.3)",maxWidth:380,width:"calc(100% - 32px)",cursor:"pointer"}}
        onClick={()=>setShowNotifCenter(true)}>
        <span style={{fontSize:18}}>🎤</span>
        <div style={{minWidth:0}}>
          <div>{genting.length} naskah menunggu pengesahan Anda</div>
          <div style={{fontSize:12,opacity:0.85,fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
            Acara hari ini/besok — {genting.map(e=>e.namaAcara).join(", ")}
          </div>
        </div>
        <button onClick={e=>{e.stopPropagation();setNotifSahkan([]);}} style={{marginLeft:"auto",background:"rgba(255,255,255,0.2)",border:"none",color:"white",borderRadius:6,padding:"2px 8px",cursor:"pointer",fontSize:12,flexShrink:0}}>✕</button>
      </div>;
    })()}

    {/* Notif bar tugas menyusun naskah sambutan — untuk penyusun yang ditunjuk */}
    {notifSambutan.filter(e=>!e.sambutanFile).length>0&&tab!=="form"&&pitaH12.length===0&&
      <div style={{position:"fixed",bottom:isMobile?70:20,left:"50%",transform:"translateX(-50%)",zIndex:2000,background:"#5B21B6",color:"white",borderRadius:12,padding:"10px 18px",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",gap:10,boxShadow:"0 4px 20px rgba(0,0,0,0.3)",maxWidth:380,width:"calc(100% - 32px)",cursor:"pointer"}}
        onClick={()=>setShowNotifCenter(true)}>
        <span style={{fontSize:18}}>🎤</span>
        <div style={{minWidth:0}}>
          <div>{notifSambutan.filter(e=>!e.sambutanFile).length} naskah sambutan ditugaskan ke Anda</div>
          <div style={{fontSize:12,opacity:0.85,fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
            {notifSambutan.filter(e=>!e.sambutanFile).map(e=>e.namaAcara).join(", ")}
          </div>
        </div>
        <button onClick={e=>{e.stopPropagation();setNotifSambutan([]);}} style={{marginLeft:"auto",background:"rgba(255,255,255,0.2)",border:"none",color:"white",borderRadius:6,padding:"2px 8px",cursor:"pointer",fontSize:12,flexShrink:0}}>✕</button>
      </div>
    }

    {/* Notif bar jadwal belum ditugaskan (H-12) */}
    {pitaH12.length>0&&
      <div style={{position:"fixed",bottom:isMobile?70:20,left:"50%",transform:"translateX(-50%)",zIndex:2000,background:"#7c2d12",color:"white",borderRadius:12,padding:"10px 18px",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",gap:10,boxShadow:"0 4px 20px rgba(0,0,0,0.3)",maxWidth:360,width:"calc(100% - 32px)",cursor:"pointer"}}
        onClick={()=>showT(pitaH12.map(e=>e.namaAcara).join(", ")+" — belum ada personil","warn")}>
        <span style={{fontSize:18}}>⚠️</span>
        <div>
          <div>{pitaH12.length} jadwal belum ditugaskan personil</div>
          <div style={{fontSize:13,opacity:0.8,fontWeight:500}}>Kurang dari 12 jam sebelum acara dimulai</div>
        </div>
        <button onClick={e=>{e.stopPropagation();setPitaDitutup(s=>new Set([...s,...pitaH12.map(x=>x.id)]));}} style={{marginLeft:"auto",background:"rgba(255,255,255,0.2)",border:"none",color:"white",borderRadius:6,padding:"2px 8px",cursor:"pointer",fontSize:12}}>✕</button>
      </div>
    }

    {/* PenugasanModal */}
    {evaluasiEv&&<EvaluasiModal
      ev={evaluasiEv}
      onClose={()=>setEvaluasiEv(null)}
      onSave={(entry)=>{saveEvaluasi(evaluasiEv.id,entry);}}
      currentUser={user}
    />}

    {penugasanEv&&<PenugasanModal
      ev={penugasanEv}
      onClose={()=>setPenugasanEv(null)}
      onSave={(personil,catatan,alasan)=>savePenugasan(penugasanEv.id,personil,catatan,alasan)}
      currentUser={user}
      allUsers={loadUsers()}
      allEvents={events}
    />}
    {showNotifCenter&&<NotifCenter events={events} user={user} onClose={tutupLonceng} isMobile={isMobile} dilihat={dilihatLonceng} onBuka={ev=>{tutupLonceng();setTujuan({agenda:String(ev.id),bagian:""});}}/>}
    {lembarPasang&&<LembarPasang onTutup={()=>setLembarPasang(false)}/>}
    {showForgot&&<ForgotPasswordModal onClose={()=>setShowForgot(false)}/>}
    {showAI&&<AIModal onFill={d=>{
      // undanganFile sudah berupa URL Supabase (atau base64 fallback) — sudah dikompresi & diupload di dalam AIModal
      const{undanganFile,undanganNama,...formData}=d;
      setForm(p=>({...p,...formData,...(undanganFile?{undanganFile,undanganNama,_undanganFromAI:true}:{})}));
      setShowAI(false);setTab("form");
      showT(undanganFile?"Form terisi dari AI ✓ — berkas undangan tersimpan":"Form terisi dari AI ✓","warn");
    }} onClose={()=>setShowAI(false)}/>}
    {showTautan&&<div onClick={()=>setShowTautan(false)} style={{position:"fixed",inset:0,zIndex:9700,background:"rgba(10,22,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:isMobile?"flex-end":"center",justifyContent:"center"}}>
      <div onClick={e=>e.stopPropagation()} role="dialog" aria-label="Tautan layanan publik" style={{width:isMobile?"100%":420,background:"#F0F4FA",borderRadius:isMobile?"20px 20px 0 0":18,padding:isMobile?"14px 14px calc(env(safe-area-inset-bottom,0px) + 14px)":18,boxShadow:"0 -8px 40px rgba(0,0,0,0.25)"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <div style={{fontSize:15,fontWeight:800,color:NAVY}}>🔗 Tautan Audiensi &amp; Ruangan</div>
          <button onClick={()=>setShowTautan(false)} aria-label="Tutup" style={{width:32,height:32,borderRadius:9,border:"1px solid #E4EAF2",background:"white",cursor:"pointer",fontSize:15,color:"#64748B"}}>✕</button>
        </div>
        <TautanPublik showT={showT}/>
      </div>
    </div>}
    {showSummary&&<SummaryModal events={agendaUmum} onToggleHide={id=>upd(id,{tersembunyi:!events.find(e=>e.id===id)?.tersembunyi})} onClose={()=>setShowSummary(false)}/>}
    {showAdmin&&<AdminModal onClose={()=>setShowAdmin(false)} showT={showT} events={events} updAndSync={updAndSync} tabAwal={typeof showAdmin==="string"?showAdmin:"users"}/>}
    {showBroadcast&&<BroadcastModal onClose={()=>setShowBroadcast(false)} showT={showT} senderNama={user?.nama||jabatanKabag()}/>}
    {showReport&&<ReportingModal events={agendaUmum} kabagNama={kabagNama} cetakOleh={user?.nama||user?.username||""} onClose={()=>setShowReport(false)}/>}
    {showProfile&&<ProfileModal user={user} onClose={updated=>{setShowProfile(false);if(updated)setUser(updated);}} showT={showT} kata={kataHariIni} onKataBerubah={setKataHariIni} putaran={putaran} onPutaranBerubah={setPutaran}/>}
    {showReportTamu&&<ReportingTamuModal user={user} cetakOleh={user?.nama||user?.username||"Sistem"} showT={showT} onClose={()=>setShowReportTamu(false)}/>}
    {showLaporan&&<LaporanModal events={agendaUmum} kabagNama={kabagNama} cetakOleh={user?.nama||user?.username||""} onClose={()=>setShowLaporan(false)}/>}
    {showArsip&&<ArsipModal events={events} user={user} onClose={()=>setShowArsip(false)}/>}
    {showUndanganTool&&(
      <div style={{position:"fixed",inset:0,zIndex:9800,background:"rgba(10,22,40,0.72)",backdropFilter:"blur(6px)",display:"flex",flexDirection:"column",overflowY:"auto"}}>
        <div style={{background:"linear-gradient(135deg,#0A1628,#1E3A5F)",padding:"14px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,boxShadow:"0 2px 12px rgba(0,0,0,0.3)"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:22}}>📋</span>
            <div>
              <div style={{color:"white",fontSize:15,fontWeight:800,letterSpacing:"-0.2px"}}>Generator Undangan Resmi</div>
              <div style={{color:"rgba(255,255,255,0.5)",fontSize:13}}>Tools Protokol &amp; Komunikasi Pimpinan</div>
            </div>
          </div>
          <button onClick={()=>setShowUndanganTool(false)} style={{width:36,height:36,borderRadius:10,border:"1.5px solid rgba(255,255,255,0.2)",background:"rgba(255,255,255,0.08)",color:"white",cursor:"pointer",fontSize:18,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
        </div>
        <div style={{flex:1,overflowY:"auto"}}>
          <UndanganGenerator isMobile={isMobile} showT={showT} user={user}/>
        </div>
      </div>
    )}
    {delegTarget&&<DelegateModal ev={events.find(e=>e.id===delegTarget.id)} label={delegTarget.side==="wk"||delegTarget.side==="wk_adminrk"?"Wali Kota":"Wakil Wali Kota"} onConfirm={name=>{const byWK=role==="walikota"?"walikota":role==="admin_rk"?"admin_rk":"ajudan";const byWWK=role==="wakilwalikota"?"wakilwalikota":role==="admin_rk"?"admin_rk":"ajudan";if(delegTarget.side==="wk")upd(delegTarget.id,{statusWK:"diwakilkan",perwakilanWK:name,delegasiKeWWK:false,statusWK_by:byWK});else if(delegTarget.side==="wk_adminrk")upd(delegTarget.id,{statusWK:"diwakilkan",perwakilanWK:name,delegasiKeWWK:false,statusWK_by:"admin_rk"});else upd(delegTarget.id,{statusWWK:"diwakilkan",perwakilanWWK:name,statusWWK_by:byWWK});setDelegTarget(null);showT("Diwakilkan ke "+name);}} onCancel={()=>setDelegTarget(null)}/>}
    {isMobile
      ?<div style={{width:"100%",minHeight:"100vh",display:"flex",flexDirection:"column",background:"#F0F4FA",paddingTop:"env(safe-area-inset-top,0px)"}}>
        {mobileHeaderJSX}
        {mainContentJSX}
       </div>
      :<div style={{width:"100%",minHeight:"100vh",display:"flex",background:NAVY}}>{sidebarJSX}{mainContentJSX}</div>
    }
  </div>
  </KonteksAgenda.Provider></AppCtx.Provider>);
}
