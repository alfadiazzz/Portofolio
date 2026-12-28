---
slug: "sillo"
locale: "id"
title: "Sillo"
summary: "Toko online decant parfum dengan beranda 3D. Stok dihitung per botol sampai persepuluh ml, jadi isi yang sama tidak bisa terjual dua kali."
role: "Aplikasi web Laravel + React"
kind: "web"
featured: false
order: 1
group: false
image: "/projects/sillo.jpg"
stack:
  - "Laravel"
  - "Inertia"
  - "React"
  - "TypeScript"
  - "Tailwind CSS"
  - "Three.js"
  - "GSAP"
  - "MySQL / MariaDB"
links:
  repo: "https://github.com/alfadiazzz/Sillo"
---

Sillo menjual parfum dalam ukuran 2, 5, dan 10 ml yang dituang dari botol asli. Kodenya sudah mencakup toko, checkout, dan halaman admin. Tokonya belum dibuka: pembayaran Midtrans dan ongkir RajaOngkir baru dicoba dengan versi tiruan.

## Masalah

Tiga ukuran memakai isi botol yang sama, dan dua orang bisa membeli ml terakhir pada saat bersamaan. Stok per ukuran seperti di toko online biasa akan menjual isi yang sebenarnya sudah habis.

## Keputusan utama

- **Stok dicatat per botol fisik,** dalam bilangan bulat persepuluh ml. Tiap tuangan juga menghitung susut 0,3 ml, jadi botol berisi 10 ml tidak bisa menjual dua decant 5 ml.
- **Satu decant berasal dari satu botol.** Dua botol yang masing-masing tersisa 3 ml tidak bisa digabung menjadi 5 ml.
- **Baris botol dikunci saat pesanan dibuat.** Tesnya menjalankan dua proses yang membeli bersamaan, dan hanya satu yang boleh berhasil.
- **Harga dihitung ulang di server.** Status pembayaran hanya berubah lewat notifikasi yang tanda tangannya sah, dan notifikasi ganda tidak diproses dua kali.

## Fitur

- Beranda 3D dengan Three.js. Kalau WebGL mati atau pengguna meminta gerak dikurangi, adegannya diganti gambar diam.
- Kuis lima pertanyaan yang menyarankan parfum dari tag aroma, dan paket coba berisi lima parfum ukuran 2 ml.
- Katalog dengan filter yang tersimpan di alamat, keranjang, checkout tanpa akun, dan pelacakan pesanan.
- Admin dengan verifikasi dua langkah: botol dan riwayat stok, daftar tuang, label, voucher, ulasan, serta laporan untung per parfum.

## Hasil uji

- 220 tes otomatis lulus.
- Pada simulasi HP dengan jaringan 4G lambat, isi utama beranda tampil dalam 1,2 detik dan halaman parfum dalam 2,1 detik.
- Belum dicoba: pembayaran dan ongkir asli, serta Safari.
