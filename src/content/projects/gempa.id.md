---
slug: "gempa"
featured: true
order: 2
kind: "data"
group: false
image: "/projects/gempa.png"
card: "/projects/gempa-card.webp"
stack:
  - "WebGL"
  - "TypeScript"
  - "Astro"
  - "GSAP"
  - "USGS API"
links:
  repo: "https://github.com/alfadiazzz/gempa-indonesia"
  live: "https://alfadiaz.vercel.app/gempa/"
locale: "id"
title: "Gempa: 56% energi dalam satu gempa"
summary: "Cerita data yang digerakkan gulir tentang 215 gempa besar di Indonesia dan sekitarnya sejak 1970: dari peta, turun ke kedalaman 642 km, sampai satu gempa yang melepas lebih dari separuh energinya."
question: "Seberapa besar bagian satu gempa dari seluruh energi gempa besar di Indonesia dan sekitarnya sejak 1970, dan sedalam apa gempa-gempa itu terjadi?"
findings:
  - value: "56%"
    label: "energi berasal dari satu gempa, Aceh 2004"
  - value: "642 km"
    label: "kedalaman gempa besar terdalam, di utara Flores pada 2009"
  - value: "215"
    label: "gempa bermagnitudo 6,7 ke atas sejak 1970"
role: "Analisis data, visualisasi, dan pengembangan web"
---

## Data

- **Sumber:** [katalog gempa USGS](https://earthquake.usgs.gov/fdsnws/event/1/), diambil lewat API-nya.
- **Jangka waktu:** 1 Januari 1970 sampai sebelum 23 Desember 2026. Tanggal akhirnya dibekukan supaya angka di cerita tidak berubah sendiri.
- **Wilayah:** 94–141,1° BT dan 11,5° LS–6,5° LU.
- **Kumpulan cerita:** 215 gempa bermagnitudo 6,7 ke atas. Semua angka gempa di halaman dihitung dari kumpulan ini.
- **Titik latar:** gempa bermagnitudo 5,5 (6,0 ke atas di HP) sampai di bawah 6,7. Titik kecil ini hanya memperlihatkan pola sebaran di peta dan tidak ikut dihitung. Di laptop, bersama kumpulan cerita, jumlahnya 3.559 gempa.
- **Sumber lain:** panjang patahan dan jumlah korban 2004 dari [NOAA JetStream](https://www.noaa.gov/jetstream/2004tsu_max), garis pantai dari [Natural Earth](https://www.naturalearthdata.com/).

## Metode

1. **Ambil dan bekukan.** Sebuah skrip mengambil katalog USGS sekali, lalu menulisnya ke satu berkas ringkas yang disimpan di repo. Halaman membaca berkas itu, jadi browser pengunjung tidak pernah menghubungi USGS.
2. **Hitung energi.** Magnitudo adalah skala logaritmik: naik satu angka berarti energinya sekitar 31,6 kali lipat. Karena itu energi relatif tiap gempa dihitung sebagai 10^(1,5 × M), lalu dibandingkan dengan jumlah energi 215 gempa.
3. **Cocokkan teks dengan data.** Tes otomatis menghitung ulang angka utama di cerita dan studi kasus ini dari berkas data. Kalau teks dan data berbeda, tesnya gagal.
4. **Gambar.** Peta, titik, dan garis kedalaman digambar dengan WebGL tanpa pustaka 3D, dan GSAP ScrollTrigger menghubungkannya dengan posisi gulir. Kedalaman diperbesar 2 kali di laptop dan 3 kali di HP supaya terlihat, dan halamannya menyebutkan itu.
5. **Siapkan versi diam.** Kalau animasi dimatikan atau WebGL tidak tersedia, setiap adegan tampil sebagai gambar diam dengan cerita yang sama.

## Temuan

Cakupan: 215 gempa bermagnitudo 6,7 ke atas di wilayah dan rentang waktu di atas.

1. **Satu gempa melepas lebih dari separuh energi.** Aceh 2004 (M&nbsp;9,1) menyumbang 55,7% dari total, lebih banyak daripada 214 gempa lainnya digabung.
2. **Sisanya pun tidak merata.** Nias 2005 (M&nbsp;8,6) menyumbang 9,9% dan Bengkulu 2007 (M&nbsp;8,4) 5,0%. Bersama Aceh, tiga gempa ini memegang 70,5% energi.
3. **Kebanyakan gempa besar itu dangkal.** 168 dari 215 gempa (78%) berada di kedalaman kurang dari 70 km. Hanya 21 yang terjadi di kedalaman 300 km atau lebih.
4. **Yang terdalam ada di utara Flores.** Gempa M&nbsp;6,9 pada 2009 itu berasal dari kedalaman 642 km. Di peta datar letaknya terlihat biasa saja, dan baru terasa jauhnya ketika peta dimiringkan.

## Batasan

- **Angka 56% peka terhadap magnitudo Aceh.** Kalau magnitudonya 9,0, bagiannya menjadi 47%. Kalau 9,2, menjadi 64%. Baca angka ini sebagai "sekitar separuh atau lebih", bukan hasil ukur yang pasti.
- **Jenis magnitudo di katalog bercampur**, jadi energinya adalah perkiraan.
- **Wilayahnya berbentuk kotak.** Sebagian Filipina dan negara tetangga ikut terhitung, jadi 215 bukan jumlah gempa di Indonesia saja.
- **Kedalaman gempa dangkal tidak selalu teliti.** Sekitar seperlima dari 215 gempa tercatat di 10 atau 33 km. Itu biasanya nilai bawaan saat kedalaman sulit ditentukan.
- **"Terdalam" hanya berlaku untuk kumpulan ini**, bukan untuk semua gempa di wilayah tersebut.
- **Ini bukan alat prakiraan.** Halaman ini menceritakan gempa yang sudah terjadi dan tidak memakai data langsung.
