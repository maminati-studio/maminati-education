# Maminati Education

**Demo bimbel dan latihan CAT untuk pengembang dan pengajar.** Coba alur siswa, tinjau hasil ujian, lalu masuk sebagai admin untuk mengimpor paket soal rekaan.

> Gunakan akun contoh saja. Simulator menyimpan data lokal di browser, termasuk kata sandi demo. Jangan masukkan data pribadi, lakukan pembayaran, atau menggunakan kata sandi asli. Jadwal dan nilai ambang pada halaman contoh perlu diperiksa kembali sebelum dipakai untuk kegiatan belajar.

## Ruang lingkup

Website bimbingan belajar untuk persiapan seleksi CPNS, sekolah kedinasan, dan Akmil: materi, latihan soal per topik, tryout SKD sistem CAT, rapor belajar, penjualan paket, dan panel admin. Dibuat dengan HTML, CSS, dan JavaScript biasa (tanpa framework dan tanpa langkah build). Versi ini memakai penyimpanan lokal. Integrasi Supabase memerlukan implementasi server terpisah.

Proyek ini adalah versi open source dari website bimbel yang dibuat untuk Maminati Studio. Nama merek, logo, foto, kontak, nomor rekening, kunci, dan data asli sudah diganti dengan contoh fiktif ("Bimbel Contoh").

## Mencoba dalam 1 menit (mode demo)

Mode demo berjalan tanpa Supabase. Semua data fiktif dan tersimpan di browser Anda saja (localStorage).

```bash
python -m http.server 8080 --bind 127.0.0.1
```

Buka `http://127.0.0.1:8080`, lalu masuk dengan salah satu akun demo:

| Peran | Email | Password |
|---|---|---|
| Siswa (akun gratis) | `siswa@contoh.id` | `demo1234` |
| Admin | `admin@contoh.id` | `admin1234` |

Tombol **Atur ulang data** di pojok kiri bawah mengembalikan data demo ke awal. Halaman harus dibuka lewat server lokal seperti di atas, bukan dengan klik ganda file HTML.

Yang bisa dicoba di mode demo: daftar akun baru, tryout mini 12 soal sampai halaman hasil dan pembahasan, latihan soal, materi, paket (transfer manual dengan rekening fiktif), dan panel admin (beri paket ke siswa, kelola paket, impor `contoh/paket-soal-contoh.json`). Pembayaran online, email, dan statistik pengunjung tidak berjalan di mode demo.

## Uji demo

Jalankan `node test-demo.cjs` dari direktori utama dengan Node.js 20 atau lebih baru. Uji memakai penyimpanan sementara di memori. Uji mencakup pemuatan 12 soal, penyimpanan jawaban, kelanjutan sesi ujian, penilaian dan akses contoh admin. Tidak ada data yang dikirim ke server.

## Fitur

**Halaman umum**
- Beranda dengan simulasi CAT singkat (6 soal, 3 menit, tanpa login), kalkulator nilai SKD, kalender seleksi, FAQ, dan berita.
- Daftar akun dengan pilihan kelas, masuk, lupa password, dan reset password.
- Halaman paket, berita, kebijakan privasi, serta syarat dan ketentuan.

**Untuk siswa**
- Dashboard: target soal harian, hari berturut-turut, aktivitas terbaru, jadwal kelas online, pengumuman, dan papan peringkat.
- Materi per bagian (TWK, TIU, TKP) mengikuti kisi-kisi SKD, dengan pencarian dan materi premium.
- Latihan soal per topik dengan kunci dan pembahasan langsung.
- Tryout dan kuis sistem CAT: waktu lokal pada mode demo, tanda ragu-ragu, nomor soal, jawaban tersimpan otomatis, nilai per subtes dengan ambang batas, peringkat, dan pembahasan.
- Rumus (KaTeX), tabel, dan gambar di dalam soal.
- Riwayat nilai, profil, rapor belajar yang bisa dicetak atau disimpan sebagai PDF, dan mode gelap.

**Untuk admin**
- Daftar akun dengan unduh CSV, beri paket atau hadiah, kelola harga dan isi paket, riwayat transaksi.
- Rapor siswa (penilaian pengajar ditambah data tryout dan latihan).
- Impor paket soal, bank soal, dan materi dari file JSON (contoh: `contoh/paket-soal-contoh.json`).
- Statistik pengunjung, pendaftar, login, dan pembelian.
- Pena coret di layar untuk menjelaskan saat kelas online.

**Pembayaran**
- Transfer manual (admin mengaktifkan paket setelah bukti dicek).
- Pembayaran online lewat DOKU atau Midtrans (butuh Supabase Edge Function, lihat di bawah).

## Struktur folder

```
index.html, daftar.html, masuk.html, ...   halaman (satu file per halaman)
admin-*.html, statistik.html               panel admin
assets/css/                                gaya tampilan
assets/js/config.js                        pengaturan situs (pengaturan demo dan integrasi)
assets/js/demo-backend.js                  tiruan Supabase untuk mode demo
assets/js/app.js                           fungsi bersama semua halaman
assets/js/<halaman>.js                     logika tiap halaman
assets/js/kisi-data.js                     kategori materi (kisi-kisi SKD)
assets/img/                                logo, gambar, dan kode QR contoh
contoh/paket-soal-contoh.json              contoh file impor soal
supabase/README.md                         tabel dan fungsi database yang dibutuhkan
```

## Menyambungkan ke Supabase

1. Buat proyek di [Supabase](https://supabase.com) dan siapkan tabel, kebijakan RLS, dan fungsi database seperti dijelaskan di `supabase/README.md`.
2. Di **Authentication → URL Configuration**, tambahkan alamat situs Anda serta `.../dashboard.html` dan `.../reset-password.html` sebagai Redirect URL.
3. Isi `assets/js/config.js`: `DEMO_MODE: false`, `SUPABASE_URL`, dan `SUPABASE_KEY` (kunci **anon/publishable**, bukan service_role).
4. Isi kontak (`WHATSAPP`, `INSTAGRAM`, `TIKTOK`) dan data transfer manual (`MANUAL_PAY`) milik Anda.
5. Ganti merek "Bimbel Contoh", logo di `assets/img/`, dan isi halaman privasi serta syarat dan ketentuan.

Catatan penting: paket ini **tidak menyertakan** skema SQL, kebijakan RLS, fungsi database, maupun Edge Function pembayaran, karena kode sisi server versi aslinya tidak ikut tersedia saat paket ini disusun. Daftar lengkap yang dibutuhkan halaman-halaman ini ada di `supabase/README.md`.

## Memasang di internet

Situs ini statis, jadi bisa dipasang di Cloudflare Pages, Netlify, GitHub Pages, atau hosting biasa. Di Cloudflare Pages: kosongkan build command dan isi output directory dengan `/`. Tautan antarhalaman tetap jalan baik dengan maupun tanpa akhiran `.html`.

## Keamanan

- `config.js` hanya boleh berisi kunci publik. Kunci rahasia (service_role Supabase, Server Key Midtrans, kunci DOKU) disimpan sebagai secret di Supabase.
- Semua aturan akses (siapa boleh melihat soal premium, kunci jawaban, data siswa lain) harus ditegakkan di database lewat RLS dan fungsi, bukan hanya di tampilan.
- Jangan commit file `.env`, ekspor database, atau data siswa. Lihat `.gitignore`.

## Berkontribusi

Baca [panduan kontribusi](CONTRIBUTING.md). Sertakan langkah reproduksi dan gunakan data rekaan untuk setiap contoh atau laporan masalah.

## Lisensi

Kode dirilis dengan lisensi MIT (lihat `LICENSE`). Komponen pihak ketiga memakai lisensinya masing-masing, lihat `THIRD_PARTY_NOTICES.md`. Soal, materi, dan data di mode demo adalah contoh fiktif.
