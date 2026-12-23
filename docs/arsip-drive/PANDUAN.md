# Memasang Arsip ke Google Drive

Dikerjakan sekali, sekitar 15 menit, memakai **laptop**. Sesudah itu semuanya berjalan sendiri.

| Yang dihasilkan | Waktu | Letak di Drive |
|---|---|---|
| Salinan undangan dan naskah sambutan sah dari kegiatan yang sudah lewat | Setiap malam, pukul 01.00–02.00 WITA | Arsip Prokopim Hibot → tahun → bulan |
| Daftar berkas yang sudah diarsipkan | Bersamaan | Lembar **Indeks Arsip** |
| Cadangan data aplikasi, tanpa kata sandi dan kunci masuk | Setiap Minggu, pukul 03.00–04.00 WITA | Arsip Prokopim Hibot → Cadangan Data |

Skrip hanya menyalin. Berkas di aplikasi tidak berubah, dan folder di Drive tidak dibagikan
kepada siapa pun.

## Langkah 1. Membuat kunci

Buat satu kata kunci panjang, **paling sedikit 24 huruf atau angka**, tanpa spasi. Huruf saja boleh.
Kunci ini tidak perlu dihafal dan **tidak boleh dikirim lewat pesan**.

## Langkah 2. Menaruh kunci di Vercel

1. Buka vercel.com, pilih proyek **jadwal-pimpinan**, lalu **Settings** → **Environment Variables**.
2. Tambahkan nama `KUNCI_ARSIP`, isinya kunci dari langkah 1, lingkungan **Production**. Simpan.
3. Buka **Deployments**, pilih yang teratas, tekan **⋯** → **Redeploy**.

## Langkah 3. Memasang skrip di Google

1. Masuk ke akun Google **kantor**, bukan akun pribadi.
2. Buka script.google.com, tekan **Proyek baru**, beri nama **Arsip Prokopim**.
3. Hapus isi yang ada, lalu tempel seluruh isi berkas `ArsipProkopim.gs`. Simpan.
4. Tekan **Setelan Proyek** (ikon roda gigi) → **Properti Skrip** → **Tambahkan properti skrip**.
   Nama: `KUNCI_ARSIP`. Nilai: kunci yang sama dengan langkah 1. Simpan.
5. Kembali ke **Editor**, pilih fungsi **pasang** di bilah atas, lalu tekan **Jalankan**.
6. Google meminta izin. Pilih akun kantor. Bila muncul "Google belum memverifikasi aplikasi ini",
   tekan **Lanjutan** → **Buka Arsip Prokopim**, lalu **Izinkan**. Peringatan itu muncul karena
   skrip dibuat sendiri, bukan diunduh dari toko Google.

## Langkah 4. Memeriksa hasilnya

1. Di Google Drive kantor muncul folder **Arsip Prokopim Hibot**.
2. Di aplikasi, buka **Baitul Arsip**. Kotak **Arsip Google Drive** menampilkan waktu arsip dan
   cadangan terakhir.

Bila berkas lama banyak, arsip pertama dikerjakan bertahap dan berlanjut sendiri setiap beberapa
menit sampai selesai.

## Langkah 5. Bukti dukung e-Kinerja dari Drive

Menu E-Kinerja di aplikasi memakai berkas di folder **Arsip Prokopim Hibot** sebagai link bukti
dukung, bukan berkas di penyimpanan aplikasi. Tautannya dikirim skrip setiap malam sesudah arsip.

1. Perbarui skrip: tempel ulang seluruh isi `ArsipProkopim.gs` di script.google.com, lalu simpan.
2. Supaya penilai e-Kinerja bisa membuka bukti, berkas perlu dibuka untuk "siapa saja yang memiliki
   link, hanya melihat". Bila setuju, tambahkan Properti Skrip `BAGIKAN_BUKTI` dengan nilai `ya`.
   Yang dibuka hanya berkas undangan dan sambutan. Folder dan Cadangan Data tetap tertutup.
   Tanpa properti ini, tautan tetap dikirim, tetapi hanya bisa dibuka oleh pemilik Drive.
3. Pilih fungsi **kirimTautanSekarang**, lalu **Jalankan**, untuk mengirim tautan berkas yang sudah ada.
   Sesudah itu tautan baru terkirim sendiri setiap malam.
4. Bila `BAGIKAN_BUKTI` baru diisi, membuka ratusan berkas tidak muat dalam satu jalan (batas Google
   6 menit). Lihat **Log eksekusi**: selama tertulis "Belum dibuka: … berkas", jalankan
   **kirimTautanSekarang** lagi sampai tertulis "Semua berkas sudah dibuka untuk pemegang link".

## Bila ada masalah

| Yang tampak | Penyebab | Yang dilakukan |
|---|---|---|
| "Kunci ditolak aplikasi" | Kunci di Vercel dan di skrip berbeda, atau belum Redeploy | Samakan, lalu ulangi Redeploy |
| "KUNCI_ARSIP belum diisi" | Langkah 3 nomor 4 terlewat | Isi Properti Skrip |
| Kotak di aplikasi berwarna merah | Arsip lebih dari 3 hari atau cadangan lebih dari 10 hari tidak berhasil | Buka script.google.com → **Eksekusi** untuk melihat sebabnya, lalu jalankan ulang fungsinya |
| Pemegang akun kantor berganti | Skrip melekat pada akun yang memasangnya | Pasang ulang di akun baru, lalu hapus pemicu di akun lama |

Cadangan berisi data pribadi pegawai dan tamu. Folder **Cadangan Data** tidak dibagikan, dan
berkasnya tidak dikirim lewat pesan atau surel.
