/**
 * src/lib/push.js — pendaftaran notifikasi (Web Push) perangkat ini.
 *
 * Dulu registerPush menelan semua kegagalan dan tombol "Aktifkan Notifikasi"
 * langsung menampilkan "berhasil" tanpa memeriksa apa pun. Bila pendaftaran
 * gagal diam-diam (peladen menolak, kunci VAPID berganti, langganan hilang),
 * layar tetap berkata berhasil; begitu aplikasi dibuka ulang, statusnya
 * kembali "belum aktif". Di sini setiap langkah diperiksa dan hasilnya
 * dikembalikan apa adanya: {ok:true} atau {ok:false, alasan:"…"}.
 *
 * Modul murni: semua ketergantungan peramban dapat disuntikkan (tes).
 */

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const sama = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** Perangkat ini benar-benar punya langganan push (bukan sekadar izin)? */
export async function adaLangganan(nav = typeof navigator !== "undefined" ? navigator : null) {
  try {
    if (!nav || !nav.serviceWorker) return false;
    const reg = await nav.serviceWorker.ready;
    return !!(reg.pushManager && (await reg.pushManager.getSubscription()));
  } catch {
    return false;
  }
}

/**
 * Pastikan perangkat ini berlangganan dan tersimpan di peladen.
 *
 *  - kunci VAPID diambil dari peladen; langganan lama dengan kunci berbeda
 *    dibuang lalu dibuat ulang (kalau tidak, push ditolak tanpa sepengetahuan);
 *  - langganan disimpan lewat `ambilSesi` dan jawabannya diperiksa;
 *  - `bolehMinta`: boleh memunculkan permintaan izin (hanya dari ketukan
 *    pengguna). Saat dipakai otomatis di latar, izin tidak pernah diminta.
 */
export async function daftarkanPush({
  username, role, ambil, ambilSesi,
  bolehMinta = true,
  nav = typeof navigator !== "undefined" ? navigator : null,
  notif = typeof Notification !== "undefined" ? Notification : null,
}) {
  try {
    if (!nav || !nav.serviceWorker || !notif) return { ok: false, alasan: "Browser ini tidak mendukung notifikasi." };
    if (notif.permission === "denied") return { ok: false, alasan: "Izin notifikasi diblokir di pengaturan perangkat." };

    await nav.serviceWorker.register("/sw.js");
    const reg = await nav.serviceWorker.ready;
    if (!reg.pushManager) return { ok: false, alasan: "Browser ini tidak mendukung push notification." };

    const k = await ambil("/api/webpush");
    if (!k.ok) return { ok: false, alasan: "Peladen notifikasi tidak menjawab (kode " + k.status + ")." };
    const { publicKey } = await k.json();
    if (!publicKey) return { ok: false, alasan: "Kunci notifikasi belum diatur di peladen." };
    const kunci = urlBase64ToUint8Array(publicKey);

    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      const lama = sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
      if (lama && !sama(lama, kunci)) {
        // Kunci peladen berganti sejak langganan dibuat: langganan lama tidak
        // akan pernah menerima push. Buat ulang.
        await sub.unsubscribe();
        sub = null;
      }
    }

    if (!sub) {
      if (notif.permission !== "granted") {
        if (!bolehMinta) return { ok: false, alasan: "Izin notifikasi belum diberikan." };
        const izin = await notif.requestPermission();
        if (izin !== "granted") return { ok: false, alasan: "Izin ditolak." };
      }
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunci });
    }

    const simpan = await ambilSesi("/api/webpush", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "subscribe", subscription: sub, username, role }),
    });
    if (!simpan.ok) {
      return {
        ok: false,
        alasan: simpan.status === 403
          ? "Sesi tidak valid. Keluar lalu masuk lagi, kemudian coba kembali."
          : "Peladen menolak pendaftaran (kode " + simpan.status + ").",
      };
    }
    return { ok: true, sub };
  } catch (e) {
    return { ok: false, alasan: (e && e.message) || "Pendaftaran notifikasi gagal." };
  }
}
