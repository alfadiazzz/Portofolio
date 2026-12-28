---
slug: "peringatan-harga-cabai"
featured: false
order: 4
kind: "data"
group: false
image: "/projects/peringatan-harga-cabai.png"
stack:
  - "Python"
  - "scikit-learn"
  - "pandas"
  - "matplotlib"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/peringatan-harga-cabai"
  live: "https://alfadiazzz.github.io/peringatan-harga-cabai/demo/"
  notebook: "https://github.com/alfadiazzz/peringatan-harga-cabai/blob/main/laporan.ipynb"
locale: "id"
title: "Peringatan Harga Cabai Jawa Timur"
summary: "Model peringatan lonjakan harga cabai rawit merah untuk usaha makanan, diuji satu kali pada harga 2025-2026. Hasilnya belum cukup untuk dipakai, dan halaman ini menjelaskan alasannya."
question: "Bisakah lonjakan harga cabai rawit merah di Jawa Timur diperingatkan seminggu sebelumnya?"
findings:
  - value: "7"
    label: "kejadian lonjakan yang bisa menjawab pertanyaannya, di bawah batas minimal 8: belum bisa disimpulkan"
  - value: "43 / 162"
    label: "peringatan model benar (aturan sederhana 35 dari 156)"
  - value: "+3,0%"
    label: "biaya warung kalau mengikuti model, dibanding belanja harian (simulasi, 10% cabai simpanan busuk)"
role: "Analisis data, pemodelan, dan evaluasi"
---

## Data

- **Sumber:** PIHPS Nasional, Bank Indonesia. Harga harian cabai rawit merah di pasar tradisional, rata-rata per provinsi.
- **Latih:** 30 provinsi, 2017 sampai 2024.
- **Uji:** Jawa Timur, 2 Januari 2025 sampai 17 Desember 2026, 511 hari kerja.
- **Lonjakan:** harga naik minimal 20% dalam 5 hari kerja ke depan.
- Harga mentah tidak disertakan di repo. Halaman, laporan, dan repo hanya memuat persen dan skor.

## Metode

1. **Bandingkan dengan aturan sederhana.** Model utamanya regresi logistik. Lawannya aturan "peringatkan kalau harga sudah naik minimal 7% dalam 5 hari terakhir".
2. **Kunci dulu, lalu uji sekali.** Model dan batas peringatan dipilih dari data sampai 2024 dan disimpan di repo. Setelah itu ujian 2025-2026 dijalankan satu kali, tanpa penyetelan ulang.
3. **Nilai di hari tenang.** Pertanyaan utamanya dijawab hanya dari hari saat harga berubah paling banyak 5% dalam 5 hari terakhir, karena di hari itu kenaikannya belum terlihat.
4. **Hitung untung ruginya.** Sebuah simulasi membandingkan biaya warung yang memborong setiap kali diperingatkan dengan warung yang belanja harian.

## Temuan

| Di semua hari ujian | Model | Aturan sederhana |
|---|---|---|
| Peringatan yang benar | 43 dari 162 | 35 dari 156 |
| Hari lonjakan yang tertangkap | 43 dari 76 | 35 dari 76 |
| F1 (0 sampai 1) | 0,361 | 0,302 |
| Biaya warung, 10% busuk | 3,0% lebih mahal | 3,1% lebih mahal |

1. **Pertanyaan utamanya belum bisa dijawab.** Hanya 7 kejadian lonjakan yang punya hari tenang, padahal batas minimalnya 8. Batas itu ditetapkan sebelum datanya diambil.
2. **Model belum terbukti lebih baik daripada aturan sederhana.** Selisih F1-nya 0,060, tetapi rentang 90%-nya dari −0,035 sampai 0,159, jadi masih mungkin kebetulan.
3. **Peringatannya sering terlambat.** Pada 105 dari 162 peringatan, harga sudah naik minimal 7%.
4. **Warung tidak diuntungkan.** Kalau 5%, 10%, atau 20% cabai simpanan busuk, mengikuti model 1,1%, 3,0%, atau 7,5% lebih mahal daripada belanja harian.

## Batasan

- **Model ini belum layak dipakai untuk memutuskan belanja.** Demonya memutar ulang tanggal di masa ujian, bukan peringatan untuk hari ini.
- **Harganya rata-rata provinsi**, bukan harga di satu pasar.
- **Kebutuhan 1 kg per hari dan bagian yang busuk adalah asumsi**, bukan hasil survei.
- **Harga di hari libur mungkin hanya salinan.** Pada 40 dari 511 hari ujian, lebih dari 80% provinsi mengulang harga hari sebelumnya.
