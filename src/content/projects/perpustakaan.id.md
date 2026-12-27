---
slug: "perpustakaan"
locale: "id"
title: "Perpustakaan"
kind: "web"
featured: false
order: 7
summary: "Logika inti perpustakaan di Laravel: data buku, stok, dan peminjaman, dengan tes otomatis. Belum punya halaman. Proyek kelompok."
stack:
  - "Laravel"
  - "PHP"
  - "PHPUnit"
role: "Proyek kelompok"
image: "/projects/perpustakaan.png"
links:
  repo: "https://github.com/alfadiazzz/perpustakaan"
group: true
---

Logika inti perpustakaan di Laravel: data buku, stok, serta peminjaman dan pengembalian. Isinya model, tabel database, dan tes; halaman untuk pengguna belum dibuat. Proyek kelompok.

## Fitur

- Data buku: judul, penulis, dan stok.
- Meminjam buku mengurangi stok dan mencatat nama peminjam beserta tanggalnya. Peminjaman ditolak bila stok habis.
- Mengembalikan buku menambah stok lagi. Peminjaman yang sama tidak bisa dikembalikan dua kali.
- Tes otomatis untuk keempat aturan itu.

## Stack

Laravel, PHP, PHPUnit.
