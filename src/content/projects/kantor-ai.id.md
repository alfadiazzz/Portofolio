---
slug: "kantor-ai"
locale: "id"
title: "Kantor AI"
kind: "other"
featured: false
order: 5
summary: "Tim agen AI yang diorganisasi dalam departemen, dengan arsip laporan dan kantor 3D (Three.js) yang menampilkan status tiap tugas."
stack:
  - "Three.js"
  - "Python"
  - "GitHub Actions"
  - "GitHub Pages"
role: "Repositori agen AI, pemeriksa laporan & kantor 3D"
image: "/projects/kantor-ai.png"
links:
  repo: "https://github.com/alfadiazzz/kantor-ai"
group: false
---

Kantor AI adalah tim agen AI yang diorganisasi dalam departemen. Seorang Manajer membagi tugas ke departemen Kuliah, Coding, Kerja, Maintenance, LogikaKu, Kebersihan, dan Trading, dan setiap tugas meninggalkan satu berkas laporan di repositori.

![Kantor 3D](/projects/kantor-ai.png)

## Fitur

- Arsip laporan dan aturan penulisan laporan, dengan daftar karyawan dalam `karyawan.json`.
- Pemeriksa laporan (`tools/cek_laporan.py`, Python, hanya pustaka standar) dan tes pytest, dijalankan otomatis oleh GitHub Actions.
- Kantor 3D statis (Three.js, tanpa build tool) yang menggabungkan data karyawan dan laporan, dan diterbitkan ke GitHub Pages.

## Stack

Three.js, Python, GitHub Actions, GitHub Pages.

## Tautan

- [Repositori](https://github.com/alfadiazzz/kantor-ai)
