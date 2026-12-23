# Panduan Menyambungkan Instagram @humas_tarakan

Untuk **IKU 3 — persentase layanan komunikasi pimpinan yang diselesaikan tepat
waktu**. Setelah tersambung, aplikasi membaca postingan @humas_tarakan sendiri
dan menganggap berita kegiatan selesai saat postingannya **terbit**, paling
lambat 24 jam sesudah acara.

## Cara yang dipakai: unggah berkas ekspor (tanpa token)

1. Admin Humas membuka **business.facebook.com** → **Insight** → **Konten**,
   memilih akun Instagram **@humas_tarakan**, menentukan rentang tanggal (paling
   lama sekitar 92 hari), lalu **Ekspor data** sebagai CSV.
2. Kabag atau Kasubbag Komdokpim membuka **Indikator Kinerja** → kartu IKU 3 →
   **Unggah berkas ekspor Instagram**, dan memilih berkas itu. Jangan dibuka atau
   disimpan ulang di Excel lebih dulu.
3. Periode dikenali sendiri dari berkas dan dirinci per bulan. Periksa
   ringkasannya, lalu tekan **Simpan dan cocokkan**. Beberapa berkas boleh dipilih
   sekaligus. Jangan ganti nama berkasnya: rentang ekspornya dibaca dari sana
   (bila sudah diganti, dipakai tanggal postingan pertama sampai terakhir).

- Ulangi sedikitnya sebulan sekali. Ambil rentang yang bersambung atau sedikit
  bertumpuk dengan unggahan sebelumnya; postingan yang sama tidak tercatat dua kali.
- Semua bulan di dalam berkas ikut dihitung, termasuk sebelum Oktober 2026,
  selama agendanya ada di aplikasi. Kehadiran yang belum dikonfirmasi dianggap
  hadir bila berita yang tertaut menyebut Wali Kota atau Wakil Wali Kota.
- Acara di luar rentang yang sudah diunggah tidak dianggap terlambat; dipakai jam
  terbit yang dicatat manual atau jam persetujuan caption.
- Jam di berkas Meta memakai waktu Pasifik. Aplikasi mengubahnya ke WITA sendiri.
- Bila tampil *Tabel Instagram belum dibuat*, jalankan Langkah 6 di bawah sekali.

Langkah-langkah berikut hanya diperlukan bila kelak ingin sambungan otomatis.

---

- **Aplikasi hanya membaca** profil dan daftar postingan. Tidak ada bagian
  aplikasi yang mengunggah, menghapus, membalas komentar, atau membaca pesan.
- **Cukup sekali.** Pilih token tanpa batas waktu bila Meta menanyakannya.
- **Aplikasi Meta yang dibuat sejak akhir 2026 memakai "Unified login".** Menu
  *Penyiapan API dengan login Instagram* tidak lagi muncul. Aplikasi mendukung
  keduanya dan mengenalinya sendiri dari tokennya.
- Perkiraan waktu: 20–30 menit, lebih nyaman di komputer.
- Nama menu di situs Meta kadang berubah sedikit; ikuti yang paling mirip.

> **Token adalah kunci.** Jangan kirim lewat WhatsApp, surel, atau ke siapa pun —
> termasuk ke Claude. Tempelkan langsung di Vercel (Langkah 5).

---

## Persiapan

1. **@humas_tarakan harus akun Profesional** (Bisnis atau Kreator).
   Periksa di aplikasi Instagram: Profil → ☰ → *Pengaturan dan aktivitas* →
   *Jenis akun dan alat*. Bila masih akun pribadi, ubah ke *akun profesional*
   (sebaiknya dengan sepengetahuan pengelola Humas).
2. **Akun Facebook pribadi Bapak** untuk masuk ke developers.facebook.com.
   Aplikasi Meta hanya "wadah" token; tidak terhubung ke Halaman Facebook mana pun.
3. **Sebaiknya Humas diberi tahu**: aplikasi "Prokopim Hibot" akan tampil di
   menu *Aplikasi dan situs web* milik @humas_tarakan. Bila dicabut dari sana,
   pembacaan berhenti dan menu Indikator Kinerja langsung memberi peringatan.

## Langkah 1 — Buat aplikasi Meta

1. Buka **developers.facebook.com/apps**, masuk dengan Facebook Bapak.
   (Bila baru pertama kali, Meta meminta mendaftar sebagai pengembang dan
   memverifikasi nomor HP.)
2. Klik **Buat Aplikasi**.
3. Nama aplikasi: **Prokopim Hibot**. Surel kontak: surel dinas Bapak.
4. Pilih kasus penggunaan **"Kelola pesan dan konten di Instagram"**
   (*Manage messaging & content on Instagram*).
5. Bila ditanya portofolio bisnis, pilih *Saya belum ingin menghubungkan
   portofolio bisnis*. Selesaikan sampai aplikasi dibuat.
6. **Biarkan aplikasi dalam mode Pengembangan.** Tidak perlu diubah ke *Live*
   dan tidak perlu peninjauan Meta, karena yang dibaca hanya akun yang
   didaftarkan sendiri.

## Langkah 2 — Batasi izinnya

Di dasbor aplikasi: **Kasus penggunaan** → *Kelola pesan dan konten di
Instagram* → **Sesuaikan** → **Izin dan fitur**. Cukup **`instagram_basic`**
(jalur lama: `instagram_business_basic`). Tidak perlu menambahkan izin pesan,
komentar, publikasi konten, atau iklan.

## Langkah 3 — Daftarkan @humas_tarakan sebagai penguji

1. Di dasbor aplikasi: **Peran Aplikasi** → **Peran** → **Tambahkan Orang** →
   pilih **Penguji Instagram** → ketik `humas_tarakan` → Tambahkan.
2. Masuk ke **instagram.com** sebagai **@humas_tarakan** (di komputer lebih mudah).
3. Buka **Pengaturan** → **Aplikasi dan situs web** (atau *Izin situs web*) →
   tab **Undangan penguji** → **Terima** undangan dari *Prokopim Hibot*.
   Bila belum muncul, tunggu beberapa menit lalu muat ulang.

> Langkah 3 paling sering terlewat. Tanpa menerima undangan, token tidak akan jadi.
> (Pada sebagian tampilan baru, langkah ini sudah tergabung di Langkah 4.)

## Langkah 4 — Buat token

1. Kembali ke dasbor aplikasi → **Kasus penggunaan** → *Kelola pesan dan
   konten di Instagram* → **Sesuaikan** → **API setup with Unified login**.
2. Bila diminta portofolio bisnis, buat yang gratis atau pilih yang sudah ada.
3. Tambahkan akun **@humas_tarakan**. Pemegang akun masuk sendiri dan menyetujui.
4. Pada baris @humas_tarakan, klik **Generate token**. Salin teks yang muncul
   (berawalan `EAA`). Jangan ditutup sebelum Langkah 5 selesai.

Nama tombol dapat berbeda karena menu ini masih baru.

## Langkah 5 — Simpan token di Vercel

1. Buka **vercel.com** → proyek **jadwal-pimpinan** (bukan *joyfulprokopim*).
2. **Settings** → **Environment Variables** → **Add New**.
   - Key: `IG_TOKEN`
   - Value: tempelkan token
   - Environment: **Production**
3. **Save**, lalu **Deployments** → deployment teratas → ⋯ → **Redeploy**
   (nilai baru baru terbaca sesudah dipasang ulang).

## Langkah 6 — Buat tabelnya di Supabase

Supabase → **SQL Editor** → tempel isi berkas
`supabase-migrations/2026-10-22_instagram.sql` → **Run**.
Pemeriksaan di bagian bawah berkas harus menghasilkan 2 baris.

## Langkah 7 — Periksa

Buka aplikasi → **Indikator Kinerja**. Pada kartu IKU 3 harus muncul kotak hijau:

> 📸 Terhubung ke **@humas_tarakan** · diperbarui …

Pengambilan pertama membaca postingan sejak **1 Oktober 2026** dan bisa memakan
beberapa detik. Sesudah itu aplikasi memeriksa postingan baru paling sering
sekali per 15 menit saat menu dibuka, ditambah pemeriksaan terjadwal harian.

---

## Jalur Facebook (bila Langkah 1–4 gagal)

Postingan Instagram dibaca lewat **Halaman Facebook** Humas yang tertaut ke
@humas_tarakan. Dikerjakan memakai akun Facebook pribadi **admin Humas**, karena
token harus dibuat oleh pengelola Halaman. Nama menu Meta dapat berbeda sedikit.

**F1. Periksa syaratnya**
- Facebook Humas harus berupa **Halaman**, bukan profil pribadi. Halaman tampil
  di facebook.com/pages milik admin.
- @humas_tarakan akun **Profesional** dan tertaut ke Halaman itu: buka Halaman →
  *Pengaturan* → *Akun tertaut* → *Instagram*.

**F2. Buat aplikasi Meta** di developers.facebook.com/apps dengan akun admin
Humas. Pilih kasus penggunaan yang menyebut **mengelola Halaman**. Biarkan dalam
mode Pengembangan.

**F3. Buat token** di developers.facebook.com/tools/explorer
1. *Meta App*: aplikasi tadi. *User or Page*: **User Token**.
2. Tambahkan izin `instagram_basic`, `pages_show_list`, `pages_read_engagement`.
   Bila Halaman berada di portofolio bisnis, tambahkan `business_management`.
3. **Generate Access Token**, lalu centang Halaman Humas **dan** @humas_tarakan.
4. Uji: isi kolom alamat dengan
   `me/accounts?fields=name,instagram_business_account{username}` → **Submit**.
   Hasilnya harus memuat `humas_tarakan`. Bila tidak, berhenti dan ulangi F1.

**F4. Perpanjang token** di developers.facebook.com/tools/debug/accesstoken:
tempel token → *Debug* → **Extend Access Token** → salin token barunya. Tanpa
langkah ini token habis dalam hitungan jam, dan aplikasi akan menolaknya.

**F5.** Lanjutkan ke Langkah 5 dengan token baru itu. Aplikasi mengambil dan
menyimpan token Halamannya sendiri.

> Token ini berhenti berlaku bila admin mengganti kata sandi Facebook, tidak lagi
> mengelola Halaman, atau mencabut aplikasinya. Menu Indikator Kinerja akan
> memberi peringatan; ulangi F3–F5.

---

## Bila ada masalah

| Yang tampil | Artinya | Yang dilakukan |
|---|---|---|
| Kuning: *IG_TOKEN belum diisi di Vercel* | Token belum tersimpan atau belum *Redeploy* | Ulangi Langkah 5 |
| Kuning: *Tabel Instagram belum dibuat* | SQL belum dijalankan | Ulangi Langkah 6 |
| Kuning: *Invalid OAuth access token* / *Error validating access token* | Token salah salin, dicabut Humas, atau kata sandi @humas_tarakan diganti | Ulangi Langkah 4, ganti nilai `IG_TOKEN` di Vercel, *Redeploy*. Aplikasi otomatis memakai token baru |
| Kuning: *Token belum diberi akses ke akun @humas_tarakan* | Token dibuat tanpa memilih akun Instagram-nya | Ulangi Langkah 4 dan pastikan @humas_tarakan tercentang, lalu ulangi Langkah 5 |
| Hijau, tetapi ada ⚠️ *Perpanjang token…* | Perpanjangan otomatis gagal | Biasanya pulih sendiri esok hari; bila berulang lebih dari seminggu, buat token baru |

## Cara kerja pencocokan (ringkas)

- Untuk setiap acara yang **dihadiri sendiri** oleh WK/WWK, aplikasi mencari
  postingan @humas_tarakan yang terbit sejak 2 jam sebelum acara sampai 7 hari
  sesudahnya.
- **Otomatis** bila teks postingan memuat caption yang disetujui di Newsroom,
  atau **mirip** dengan nama acaranya mulai dari 10 persen (ditandai *otomatis
  karena mirip* beserta persentasenya). Makin kecil persentasenya, makin perlu
  diperiksa. Yang tetap menunggu dipilih manual: postingan yang menyebut tanggal
  acara lain, yang hanya menyebut pimpinan lain, atau yang tidak memuat satu pun
  kata dari nama acaranya.
- Kabag dan Kasubbag Komdokpim dapat **Pilih postingan** atau menandai
  **Bukan postingan ini** di rincian IKU 3. Setiap pilihan tercatat di riwayat
  agenda (siapa dan kapan).
- Tautan postingan menjadi **bukti dukung** yang dapat dibuka dari rincian.
