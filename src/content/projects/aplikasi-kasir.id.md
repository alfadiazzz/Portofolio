---
slug: "aplikasi-kasir"
locale: "id"
title: "Aplikasi Kasir"
kind: "web"
featured: false
order: 6
summary: "Aplikasi kasir berbasis Laravel dengan halaman Barang Masuk untuk PDA SEUIC, satu server untuk semua perangkat di toko."
stack:
  - "Laravel"
  - "PHP"
  - "MySQL / MariaDB"
role: "Aplikasi web Laravel"
image: "/projects/aplikasi-kasir.png"
links:
  repo: "https://github.com/alfadiazzz/aplikasi-kasir"
group: false
---

Satu server Laravel untuk semua perangkat di toko: laptop atau tablet kasir untuk transaksi, dan PDA SEUIC untuk Barang Masuk (scan barcode barang datang, stok langsung bertambah). Data tersimpan di MySQL/MariaDB.

## Fitur

- Login PIN dengan empat peran: kasir, admin, owner, dan staf stok.
- Transaksi dengan pembayaran tunai, QRIS, kartu, atau e-wallet, struk yang bisa dicetak, dan PPN 11%.
- Beberapa cabang, dengan stok dan harga jual per cabang.
- Manajemen produk dan laporan penjualan: total, laba kotor, grafik per hari, produk terlaris, dan stok menipis. Kasir bisa mengirim laporan harian.
- Barang Masuk lewat PDA: scan barcode, atur jumlah, simpan ke stok (semua berhasil atau tidak sama sekali).
- Tes otomatis dengan SQLite di memori, dijalankan di GitHub Actions.

## Stack

Laravel, PHP, MySQL / MariaDB.

## Tautan

- [Repositori](https://github.com/alfadiazzz/aplikasi-kasir)
