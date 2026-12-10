---
slug: "pinjamlab"
locale: "id"
title: "PinjamLab"
kind: "web"
featured: false
order: 3
summary: "Web peminjaman lab komputer untuk mahasiswa Filkom Universitas Brawijaya: mahasiswa mengajukan dari web, admin lab meninjau dan menyetujui."
stack:
  - "Laravel"
  - "Inertia"
  - "React"
  - "TypeScript"
  - "Tailwind CSS"
  - "MariaDB / MySQL"
  - "Pest"
role: "Proyek portofolio pribadi"
image: "/projects/pinjamlab.png"
links:
  repo: "https://github.com/alfadiazzz/PinjamLab"
group: false
---

PinjamLab memindahkan pengajuan peminjaman lab komputer Filkom Universitas Brawijaya ke web. Sebelumnya peminjam harus datang ke lab, memindai barcode, lalu mengisi formulir di tempat. Kini mahasiswa melihat sesi kosong dan mengajukan dari mana saja, admin lab meninjau dan menyetujui, sedangkan penukaran KTM dengan kartu akses tetap dilakukan langsung di lab pada hari-H. Proyek portofolio, bukan sistem resmi kampus.

## Fitur

- Login dengan NIM + password, peran mahasiswa dan admin, impor data mahasiswa dari `.csv` dan `.xlsx`.
- Jadwal lab per minggu dengan status tiap sesi, dan pengajuan 1 sampai 3 sesi berurutan beserta surat BEM.
- Alur persetujuan oleh admin (tinjau, setujui atau tolak), pengajuan kedaluwarsa otomatis lewat penjadwal Laravel, serta pembatalan dengan sanksi blokir.
- Pengaturan aturan peminjaman, kalender akademik, dan notifikasi di dalam web.

## Peran

Proyek portofolio pribadi.

## Stack

Laravel, Inertia, React, TypeScript, Tailwind CSS, Laravel Fortify, MariaDB / MySQL, Pest.

## Tautan

- [Repositori](https://github.com/alfadiazzz/PinjamLab)
