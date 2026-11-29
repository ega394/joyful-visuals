/**
 * src/lib/struktur.js — Struktur organisasi yang dipakai aplikasi.
 *
 * Dua mode, dipilih Superadmin dan berlaku untuk semua pengguna:
 *
 *   prokopim     Bagian Protokol dan Komunikasi Pimpinan: Kabag + Kasubbag
 *                Protokol + Kasubbag Komdokpim (susunan sekarang).
 *   bagian_umum  Bagian Umum (usulan Pasal 17–20): Kabag + satu Kasubbag
 *                Protokol, Komunikasi dan Dokumentasi Pimpinan yang memegang
 *                kewenangan kedua Kasubbag lama.
 *
 * Di mode Bagian Umum, akun Kasubbag gabungan memakai kode peran
 * `kasubbag_protokol` — kode lama tidak diganti, sehingga data, riwayat, dan
 * pemeriksaan kewenangan yang sudah ada tetap berlaku dan mode bisa
 * dikembalikan tanpa migrasi. Akun Kasubbag lain dinonaktifkan atau dialihkan
 * perannya; keadaan sebelumnya dicatat agar dapat dipulihkan.
 *
 * Berkas ini murni (tanpa fetch) dan dipakai peramban maupun peladen.
 */

export const MODE_LAMA = "prokopim";
export const MODE_BARU = "bagian_umum";
export const KUNCI_PENGATURAN = "struktur_organisasi";

export const PERAN_KASUBBAG = ["kasubbag_protokol", "kasubbag_komdokpim"];
/** Kode peran yang dipakai akun Kasubbag gabungan di mode Bagian Umum. */
export const PERAN_GABUNGAN = "kasubbag_protokol";

export const LABEL_MODE = {
  [MODE_LAMA]: "Prokopim",
  [MODE_BARU]: "Bagian Umum",
};

export const NAMA_UNIT = {
  [MODE_LAMA]: "Bagian Protokol dan Komunikasi Pimpinan",
  [MODE_BARU]: "Bagian Umum",
};

/** Perlakuan bagi akun Kasubbag yang tidak dipilih sebagai Kasubbag gabungan. */
export const PERLAKUAN_LAIN = {
  nonaktif: "Nonaktifkan akun",
  timkom: "Jadikan Tim Komdokpim",
  staf: "Jadikan Staf Protokol",
};

const LABEL_PERAN = {
  kasubbag_protokol: "Kasubbag Protokol",
  kasubbag_komdokpim: "Kasubbag Komdokpim",
  timkom: "Tim Komdokpim",
  staf: "Staf Protokol",
};
export const LABEL_KASUBBAG_GABUNGAN = "Kasubbag Protokol, Komunikasi dan Dokumentasi Pimpinan";

/** Mode dari nilai pengaturan tersimpan; apa pun selain mode baru = mode lama. */
export function modeDari(nilai) {
  return nilai && nilai.mode === MODE_BARU ? MODE_BARU : MODE_LAMA;
}

/** Akun Kasubbag aktif — calon Kasubbag gabungan. Kasubbag Protokol didahulukan. */
export function calonKasubbag(users = []) {
  return users
    .filter((u) => u && PERAN_KASUBBAG.includes(u.role) && !u.disabled)
    .sort((a, b) => PERAN_KASUBBAG.indexOf(a.role) - PERAN_KASUBBAG.indexOf(b.role)
      || String(a.username).localeCompare(String(b.username)));
}

const ringkas = (u) => ({ role: u.role, disabled: !!u.disabled });

/**
 * Rencana beralih ke mode Bagian Umum.
 *   users    : daftar akun (username, nama, role, disabled, plh_*)
 *   kasubbag : username yang menjadi Kasubbag gabungan
 *   lainnya  : perlakuan akun Kasubbag lain (kunci PERLAKUAN_LAIN)
 *   hari     : YYYY-MM-DD (WITA), untuk menilai PLH yang masih berlaku
 * Mengembalikan { galat } atau { perubahan, peringatan }.
 * Setiap perubahan: { username, nama, dari:{role,disabled}, ke:{role,disabled}, ket }.
 */
export function rencanaPeralihan(users = [], { kasubbag, lainnya = "nonaktif" } = {}, hari = "") {
  const calon = calonKasubbag(users);
  if (!calon.length) return { galat: "Belum ada akun Kasubbag yang aktif." };
  if (!PERLAKUAN_LAIN[lainnya]) return { galat: "Perlakuan akun Kasubbag lain tidak dikenal." };
  const dipilih = calon.find((u) => u.username === kasubbag);
  if (!dipilih) return { galat: "Pilih akun yang menjadi Kasubbag gabungan." };

  const perubahan = [{
    username: dipilih.username, nama: dipilih.nama || dipilih.username,
    dari: ringkas(dipilih), ke: { role: PERAN_GABUNGAN, disabled: false }, gabungan: true,
    ket: "Menjadi " + LABEL_KASUBBAG_GABUNGAN,
  }];
  for (const u of calon) {
    if (u.username === dipilih.username) continue;
    const ke = lainnya === "nonaktif" ? { role: u.role, disabled: true } : { role: lainnya, disabled: false };
    perubahan.push({
      username: u.username, nama: u.nama || u.username, dari: ringkas(u), ke,
      ket: lainnya === "nonaktif" ? "Dinonaktifkan (riwayatnya tetap tersimpan)" : "Menjadi " + LABEL_PERAN[lainnya],
    });
  }

  const peringatan = [];
  for (const u of users) {
    if (!u || u.disabled || u.plh_untuk !== "kasubbag_komdokpim" || !u.plh_selesai) continue;
    if (hari && u.plh_selesai < hari) continue;
    peringatan.push(
      "PLH Kasubbag Komdokpim atas nama " + (u.nama || u.username) +
      " tidak lagi berarti di mode Bagian Umum. Bila masih diperlukan, tetapkan ulang sebagai PLH Kasubbag Protokol (gabungan)."
    );
  }
  return { perubahan, peringatan };
}

/**
 * Rencana kembali ke mode Prokopim dari catatan peralihan tersimpan.
 * Hanya akun yang masih ada yang dipulihkan, dan hanya bila keadaannya masih
 * sama dengan hasil peralihan — perubahan yang dibuat Superadmin sesudahnya
 * tidak ditimpa diam-diam, melainkan dilaporkan.
 */
export function rencanaPemulihan(users = [], catatan = []) {
  const perubahan = [], peringatan = [];
  for (const c of catatan || []) {
    const u = users.find((x) => x && x.username === c.username);
    if (!u) { peringatan.push("Akun " + (c.nama || c.username) + " sudah tidak ada; dilewati."); continue; }
    const kini = ringkas(u);
    if (kini.role !== c.ke.role || kini.disabled !== c.ke.disabled) {
      peringatan.push("Akun " + (c.nama || c.username) + " sudah diubah sesudah peralihan; tidak dipulihkan otomatis.");
      continue;
    }
    if (kini.role === c.dari.role && kini.disabled === c.dari.disabled) continue;
    perubahan.push({
      username: c.username, nama: c.nama || c.username, dari: kini, ke: { ...c.dari },
      ket: c.dari.disabled ? "Kembali dinonaktifkan" : "Kembali menjadi " + (LABEL_PERAN[c.dari.role] || c.dari.role),
    });
  }
  return { perubahan, peringatan };
}
