# Prokopim Hibot: catatan untuk sesi kerja

Aplikasi agenda dan layanan pimpinan Bagian Umum, Sekretariat Daerah Kota Tarakan.
React + Vite (PWA), data di Supabase, tayang di Vercel. Bahasa antarmuka, dokumen,
dan nama di kode: Indonesia. Semua waktu memakai WITA (UTC+8).

**Repositori ini publik.** Jangan menulis kunci, kata sandi, token, data pribadi
(NIK, nomor HP pejabat, tanda tangan), foto kegiatan, ekspor data, atau rincian
celah keamanan di kode, dokumen, commit, maupun PR.

## Perintah

- `npx vitest run` (bagi dua dengan `--shard=1/2` dan `--shard=2/2`), `npm run build`, `npm run cek:api`. Ketiganya harus lulus sebelum digabung ke `main`.
- PDF dokumen: `node scripts/sop-pdf.mjs --dir docs/<sop|juknis|ik|telaah>-2027`; kuesioner IKU 1: `node scripts/survei-pimpinan-pdf.mjs`.
- PDF di `docs/*-2027/` tidak dimasukkan ke git; PDF di `docs/survei/` dimasukkan.

## Batasan

- Vercel paket gratis: kuota 12 fungsi `api/` sudah penuh. Tambahkan fitur peladen sebagai modul berawalan `_` yang dipanggil fungsi yang ada.
- Cron paling sering sekali sehari per entri, dan dapat terlambat hingga 59 menit.
- `api/*.js` memakai CommonJS dan tidak boleh mengimpor `src/`; `api/*.mjs` boleh.
- Supabase paket gratis: hindari kueri berulang atau berat. Migrasi di `supabase-migrations/` dijalankan pemilik sendiri di SQL Editor; harus aman dijalankan berulang, dan aplikasi harus tetap berjalan sebelum migrasi dipasang.
- `SUPABASE_SERVICE_KEY` tidak pernah diberi awalan `VITE_`.

## Peta singkat

- `src/ProkopimApp.jsx`: aplikasi utama. Riwayat agenda dicatat di `appendTimelineEntries`; label aksinya di `TIMELINE_LABEL`.
- `api/notif-cron.mjs`: pesan WA terjadwal. `api/room-booking.mjs`: ruang rapat, survei, struktur, masuk. `api/drive.js`: arsip Google Drive.
- `src/lib/plh.js`: aturan peran dan PLH. `src/lib/urgensi.js`: hari kerja, jam kerja, kegiatan mendadak.

## Akses data dan cara masuk

- Peramban **tidak pernah** membaca atau menulis basis data langsung. Akun, agenda, dan berkas lewat `api/_data.mjs` (`/api/room-booking?op=akun_* | data_* | sa_*`), dipanggil dari `src/lib/dataPeladen.js`. Kebutuhan baru dibuat sebagai operasi bernama dengan pemeriksaan peran, bukan kueri bebas; kolom rahasia tidak pernah dikirim.
- Agenda yang sudah ada disimpan lewat `data_jadwal_ubah`: hanya bagian yang berubah (`src/lib/ubahAgenda.js`), diterapkan peladen pada isi terbaru. Jangan menulis ulang seluruh baris dari layar; `data_jadwal_simpan` hanya untuk agenda baru.
- Konfirmasi kehadiran hanya kosong bila tanggal, jam, atau zona berubah (`bedaWaktu`), bukan karena lokasi.
- Sandi diperiksa peladen (`api/_sandi.js`). Sesi berupa token bertanda tangan (`api/_token.js`), berlaku 30 hari dan diperpanjang saat aplikasi dibuka (superadmin 12 jam). Menaikkan `users.session_version` mengeluarkan semua perangkat akun itu.
- Migrasi `2026-12-26_akses_peladen.sql` (tahap 1) mencabut akses langsung; `_2.sql` (tahap 2, 1-2 hari kerja kemudian) mulai menyimpan sandi dalam bentuk baru dan menutup cara masuk versi lama; pembatalan keduanya di berkas `_BATAL`. Tabel baru: nyalakan RLS dan cabut hak `anon`.
- Uji memakai basis data tiruan `src/test/bantu/basisTiruan.mjs`; demo tangkapan layar menjalankan peladen sungguhan di atasnya.

## Indikator kinerja (menu Indikator Kinerja)

- **IKU 1, kepuasan pimpinan** (`src/lib/surveiPimpinan.js`, `api/_surveiPimpinan.mjs`): 17 butir, **sekali setahun** (keputusan pemilik, 28 Desember 2026), diisi Wali Kota dan Wakil Wali Kota tanggal 1-15 Januari lewat aplikasi, atau di kertas yang dimasukkan Kabag sejak 1 Desember. Disimpan dengan kode `<tahun>-T4`. Target berupa predikat **Sangat baik (87,50-100)**, tercapai mulai 87,50 (keputusan pemilik, 28 Desember 2026). Kategori nilai (`kategoriNilai`) ditetapkan sendiri supaya jawaban "Baik" (75) berkategori Baik; tabel PermenPAN-RB hanya untuk survei ruangan. Jawabannya tertutup dan sengaja tidak ikut cadangan mingguan. Pindaian lembar asli (`src/components/LembarSurvei.jsx`) disimpan di bucket privat `aset-ttd` di bawah `survei-pimpinan/`; tautan bacanya berlaku 1 jam.
- **IKU 2, standar keprotokolan** (`src/lib/standarProtokol.js`): lima syarat; evaluasi petugas paling lambat 2 hari kerja, cukup satu pengisi. Catatan evaluasi adalah bahan perbaikan dan **tidak mengurangi nilai**; jangan memakai istilah "penyimpangan". Admin RK dan Pramu Tamu dihitung.
- **IKU 3, layanan komunikasi** (`src/lib/indikatorKinerja.js`): dua layanan. Naskah sambutan paling lambat 12 jam kerja sebelum acara, diukur saat selesai di tangan tim; kegiatan mendadak cukup sebelum acara dimulai. Publikasi dan dokumentasi paling lambat 24 jam sesudah acara. Berita yang terbit berarti kegiatan sudah terdokumentasikan; **tidak ada penilaian dokumentasi tersendiri**.
- Aturan ini juga tertulis di `docs/juknis-2027/` (JT-12 untuk IKU 1, JT-11 untuk IKU 2, JT-03 untuk IKU 3), SOP, dan IK. Bila rumus berubah, ubah dokumennya juga.

## E-Kinerja (menu E-Kinerja)

- `src/lib/kinerjaHarian.js` menyusun kinerja harian sesuai juknis BKPSDM dari riwayat agenda dan penugasan; tampilannya `src/KinerjaHarianGenerator.jsx`. Triwulan dan rentang tanggal (`susunPeriode`) disusun dari hasil per bulan, jadi kalimat dan jam sebuah kegiatan sama di semua periode.
- Nama kegiatan paling panjang 255 karakter. Semua yang disalin atau diunduh hanya memuat kegiatan yang sudah terlaksana (`sudahTerlaksana`).
- Ekspor untuk Bot e-Kinerja myASN: Excel dua lembar (`src/lib/excelBot.js`), kolomnya sama dengan berkas contoh bot versi 1.7.0. CSV tetap ada untuk bot lama.
- Supervisi lapangan: `supervisi[username]` di agenda, hanya ditandai oleh pegawai itu sendiri. Menunya hanya untuk Kabag dan Kasubbag (`PERAN_SUPERVISI`; keputusan pemilik, 29 Desember 2026); kegiatan lapangan staf dihitung dari penugasannya. Belum menambah jam di Jam Kerja Tim.
- Link bukti hanya dari Arsip Prokopim Hibot di Google Drive (`docs/arsip-drive/`), tidak pernah dari alamat penyimpanan Supabase. Perubahan `ArsipProkopim.gs` baru berlaku sesudah ditempel ulang di script.google.com.
- Caption dan rilis **sengaja tidak dihitung** sebagai kinerja harian: AI Newsroom hanya alat bantu.

## Cara kerja

- Kerjakan di cabang sendiri. Gabungkan ke `main` hanya atas permintaan pemilik; `main` langsung tayang.
- Beberapa sesi dapat bekerja bersamaan: ambil `origin/main` terbaru sebelum mulai dan periksa PR yang terbuka.
- Perbaikan tampilan dan kemudahan pakai: layar Wali Kota dan Wakil Wali Kota **tidak diubah tanpa persetujuan pemilik** (keputusan 24 Desember 2026). Bandingkan tangkapan layarnya sebelum dan sesudah.
- Pengecualian yang disetujui pemilik, 28 Desember 2026 (tahap 1): jawaban pejabat tampil di layar dan lonceng pimpinan (`jawabanDisposisi`), peringatan tugas ganda sebelum menunjuk (`src/lib/tugasPejabat.js`), dan "Ubah" yang tidak lagi langsung menghapus jawaban.
- Perapian layar pimpinan (tahap 2) disetujui pemilik, 28 Desember 2026, dan tayang bersama tahap 1: Beranda dan Agenda ada di `src/components/LayarPimpinan.jsx`, susunannya di `src/lib/agendaPimpinan.js`. Satu acara satu kartu di tiap layar; keputusan langsung di kartu; teks paling kecil 13 px, tombol paling kecil 44 px.
- Jawaban Wakil Wali Kota sampai ke Wali Kota (disetujui pemilik, 29 Desember 2026): acara yang didisposisikan ke beliau masuk lonceng, notifikasi, dan kartu (`jawabanWawali`, `kabarUntukWaliKota` di `src/lib/jejakKehadiran.js`); acara untuk keduanya cukup tertulis di kartu. Bila beliau menunjuk pejabat lagi, jawaban pejabat itu ikut sampai ke Wali Kota di tiga tempat yang sama.
- Akun Sekretaris Sekda (`sekretaris_sekda`, disetujui pemilik, 29 Desember 2026): melihat seluruh agenda yang sudah tayang, dan menjawab kehadiran hanya untuk acara yang diwakili Sekda (`src/lib/sekda.js`, `op=konfirmasi_sekretaris`); **tidak** mendisposisikan dan tidak mengusulkan pengganti. Tombol terbuka sesudah WA ke Sekda terkirim; jawaban Sekda sendiri yang terakhir berlaku. Butuh migrasi `2026-12-29_sekretaris_sekda.sql`.
- Pilihan "Diwakilkan kepada siapa?" di semua akun, termasuk pimpinan, berasal dari Buku Pejabat dan dikelompokkan menurut jenjang jabatan (`src/lib/jenjangPejabat.js`); perubahan ini disetujui pemilik, 25 Desember 2026.
- Isian formulir yang belum dikirim disimpan otomatis di perangkat lewat `src/lib/drafIsian.js`; pakai modul itu untuk formulir baru.
- Layar Agenda selain pimpinan (`agendaStaf`, `src/lib/agendaStaf.js`) terbuka di hari ini dan besok, satu baris saringan, dengan pilihan "Lihat timeline". Tombol baru di menu Lainnya diberi `kelompok`.
- Tombol Kembali perangkat: layar penuh, lembar, atau modal baru memanggil `useTombolKembali(tutup)` dari `src/lib/kembali.js`; jangan memakai `history.pushState` atau `replaceState(null)` sendiri.
- Arahan pimpinan untuk tim (`catatanPimpinan`) ditulis lewat `src/components/ArahanPimpinan.jsx` di tabel komputer, timeline, dan kartu, serta masuk lonceng (`src/lib/arahanPimpinan.js`). Tampilan agenda baru untuk petugas harus ikut memuatnya.
- Agenda terbatas (`terbatas`, `bolehLihat`; aturannya di `src/lib/agendaTerbatas.js`, disetujui pemilik, 31 Desember 2026): selalu terlihat oleh Kabag dan Kasubbag Protokol (serta PLH-nya), pembuat, petugas yang ditunjuk, dan pimpinan terkait; yang lain dipilih per agenda. Peladen menyamarkan isinya untuk yang tidak berhak (`tertutup: true`). Jarang dipakai, jadi pengaturannya hanya di menu Lainnya → Agenda Terbatas (`LayarTerbatas`), tidak di formulir dan rincian agenda biasa. Tidak masuk kalender, agenda publik, grup WA, rekap, arsip Drive, IKU 2, dan IKU 3. Jalur baru yang membaca `jadwal` atau mengirim nama agenda wajib memakai modul itu.
- Notifikasi baru: `tag` memuat id agenda (`src/lib/arahNotif.js`) atau `url` berisi `/?agenda=<id>` / `/?tab=<menu>`, supaya ketukan membuka tujuannya.
- Keadaan aplikasi (tanpa sinyal, gangguan, versi baru) hanya lewat `src/components/PitaStatus.jsx`. Formulir yang menyimpan drafnya sendiri diberi atribut `data-draf`.
- Ukuran baca layar petugas ada di kelas `.layar-kerja`; layar pimpinan tidak memakainya.
- Periksa tampilan pada lebar 375 px; sebagian besar pengguna memakai ponsel.
- Bahasa dokumen dan layar singkat dan lugas. Jangan menambah kewajiban yang tidak diminta ke SOP atau juknis.
