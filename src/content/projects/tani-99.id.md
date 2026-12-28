---
slug: "tani-99"
locale: "id"
title: "Tani 99"
summary: "Sistem kasir dan stok untuk usaha keluarga di bidang pertanian: satu server, tiga aplikasi Flutter, dan toko online yang memakai stok gudang yang sama."
role: "Server Laravel, aplikasi Flutter, dan toko online"
kind: "web"
featured: false
order: 2
group: false
image: "/projects/tani-99.jpg"
stack:
  - "Laravel"
  - "PHP"
  - "MySQL"
  - "Flutter"
  - "Dart"
  - "Riverpod"
links:
  repo: "https://github.com/alfadiazzz/Kasir"
---

Tani 99 adalah usaha keluarga yang menjual pestisida dan perlengkapan pertanian, dengan satu gudang pusat dan lima cabang. Sistem ini menggantikan versi lama yang tidak dilanjutkan. Kodenya sudah selesai sampai tahap siap pakai, tetapi masih perlu diuji di komputer kasir, PDA, dan server sungguhan. Gambar di atas adalah toko onlinenya.

## Masalah

- Kasir yang dipakai lambat, dan stok di sistem sering tidak sama dengan stok di rak.
- Toko tani punya kebiasaan yang jarang didukung kasir biasa: bon petani, harga langganan, barang curah, dan tanggal kedaluwarsa.
- Pemilik ingin melihat omzet semua cabang dari HP.

## Yang dibangun

| Bagian | Dipakai untuk |
|---|---|
| Server Laravel | Semua aturan stok, uang, dan hak akses diperiksa di sini |
| Kasir (Windows) | Penjualan, bon, retur, dan tutup kas |
| Gudang (Android, PDA) | Barang masuk, kiriman antar lokasi, dan stok opname dengan scan |
| Manajemen (iPhone, Android, Mac) | Omzet, laporan, dan persetujuan dari pemilik |
| Toko online | Pembeli memesan dari rumah, dikirim dari Pusat |

## Keputusan utama

- **Stok tidak pernah berubah tanpa jejak.** Setiap perubahan punya dokumen, waktu, dan orangnya. Batch yang paling cepat kedaluwarsa keluar lebih dulu.
- **Kiriman ulang tidak tercatat dua kali.** Kalau koneksi putus saat kasir menekan Bayar, permintaan yang sama dikirim lagi dengan kunci yang sama.
- **Kasir tidak bisa mengubah harga sendiri.** Cabang mengajukan harga baru, lalu pemilik menyetujui atau menolaknya dari HP.
- **Toko online membaca stok gudang langsung,** tanpa sinkronisasi. Barang yang sudah dijatah untuk cabang tidak bisa dibeli online.

## Pengujian

Server punya 608 tes otomatis yang dijalankan di MySQL, bukan SQLite, supaya penguncian baris diuji seperti di pemakaian nyata. Aplikasi Flutter punya tesnya sendiri, dan semuanya dijalankan di GitHub Actions.
