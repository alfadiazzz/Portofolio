---
slug: "deteksi-judol"
locale: "id"
title: "Deteksi Komentar Promosi Judol"
summary: "IndoBERT dilatih pada 8.934 komentar YouTube untuk mengenali promosi judi online, lalu diuji pada nama situs yang belum pernah dilihatnya."
question: "Apakah model mengenali pola promosi judi online, atau hanya hafal nama situsnya? Nama situs terus berganti, jadi model yang hanya hafal nama akan cepat usang."
findings:
  - value: "87,3%"
    label: "promosi dari situs baru tertangkap IndoBERT (98,4% pada situs yang pernah dilihat)"
  - value: "44,0%"
    label: "promosi dari situs baru tertangkap model ringan (94,9% pada situs yang pernah dilihat)"
  - value: "4,2%"
    label: "obrolan biasa di sumber lain salah dituduh IndoBERT, model ringan 0,15%"
  - value: "8.934"
    label: "komentar YouTube untuk melatih dan menguji"
role: "Pelatihan model, evaluasi, dan demo"
kind: "data"
featured: false
order: 3
group: false
image: "/projects/deteksi-judol.png"
stack:
  - "Python"
  - "PyTorch"
  - "Transformers (IndoBERT)"
  - "scikit-learn"
  - "pandas"
  - "Gradio"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/deteksi-judol"
  notebook: "https://github.com/alfadiazzz/deteksi-judol/blob/main/laporan.ipynb"
---

## Data

- **Latih dan uji:** dataset [Judi Online](https://www.kaggle.com/datasets/yaemico/judionline) dari Kaggle, berisi komentar video YouTube. Setelah duplikat dan teks berlabel ganda dibuang, tersisa 8.934 komentar, 2.918 di antaranya promosi.
- **Uji di sumber lain:** dataset [Deteksi Judi Online](https://www.kaggle.com/datasets/yaemico/deteksi-judi-online), satu live chat YouTube berisi 2.656 obrolan biasa dan 36 promosi. Data ini tidak pernah dipakai untuk melatih.
- **Pemeriksaan label:** 100 komentar dilabeli ulang tanpa melihat label aslinya, dan 96% cocok.

Data mentah dan model tidak disertakan di repo. Nama situs disensor di laporan.

## Metode

1. **Dua model.** [IndoBERT](https://huggingface.co/indobenchmark/indobert-base-p1) yang dilatih lanjut dibandingkan dengan model ringan, yaitu TF-IDF potongan huruf dan Logistic Regression.
2. **Tiga cara membagi data, masing-masing 5 lipatan.** Acak, video baru, dan situs baru. Pada ujian situs baru, promosi dari satu situs hanya ada di satu lipatan, jadi model diuji pada nama yang belum pernah dilihatnya.
3. **Batas putusan ditetapkan sebelum pelatihan.** Kalau tangkapan pada situs baru turun kurang dari 5 poin, modelnya mengenali pola. Turun 5 sampai 15 poin berarti campuran, dan lebih dari 15 poin berarti hafal nama.
4. **Dua ujian tambahan.** Kedua model dicoba di live chat dari sumber lain, lalu pada promosi yang nama situsnya disamarkan dengan angka, spasi, atau huruf mirip.
5. **Demo.** Halaman Gradio menilai satu komentar dan menyorot kata yang paling berpengaruh. Gambar di atas adalah demo itu, dengan nama situs karangan.

## Temuan

### 1. Uji acak menyembunyikan perbedaannya

Dengan pembagian acak, F1 kedua model hampir sama: 96,2% dan 96,7%. Pada situs baru, model ringan jatuh ke 66,9%, sedangkan IndoBERT bertahan di 92,8%.

<!-- chart: judol-tests -->

### 2. IndoBERT tidak hanya hafal nama

Tangkapan IndoBERT turun 11,1 poin pada situs baru, jadi putusannya "campuran". Model ringan turun 50,9 poin, jadi putusannya "hafal nama".

<!-- chart: judol-recall -->

Sebagian keunggulan itu datang dari IndoBERT yang lebih mudah menuduh. Kalau kedua model disetel agar menuduh sekitar 1% komentar biasa, selisihnya di situs baru menyusut menjadi 15,1 poin (88,5% lawan 73,4%). Hitungan ini dibuat setelah hasilnya diketahui, jadi putusan di atas tidak berubah.

### 3. Di sumber lain, salah tuduhnya sulit ditebak

Pada live chat, IndoBERT menuduh rata-rata 4,2% obrolan biasa, sedangkan model ringan 0,15%. Lima model IndoBERT yang hanya berbeda data latihnya menuduh dari 0,15% sampai 11,7%. Model yang paling sering menuduh juga menangkap promosi paling banyak, 29 dari 36. Model ringan hanya menangkap 2.

<!-- chart: judol-chat -->

### 4. Nama yang disamarkan lebih sering lolos dari model ringan

Saat nama situs ditulis dengan samaran, tangkapan IndoBERT turun paling banyak 9,0 poin dan model ringan 36,3 poin.

## Rekomendasi

1. **Pakai untuk menandai, bukan menghapus.** Sebagian komentar yang salah dituduh justru keluhan atau sindiran tentang judi. Keputusan akhirnya sebaiknya tetap di tangan manusia.
2. **Uji dengan nama situs yang belum pernah dilihat.** Skor dari pembagian acak saja akan membuat model ringan terlihat sama baiknya.
3. **Ukur salah tuduh di tempat model akan dipakai,** lalu setel ambangnya di sana. Satu angka rata-rata tidak cukup, karena hasil antar model sangat berbeda.

## Keterbatasan

- **Satu dataset, satu live chat.** Ketiga ujian utama memakai komentar dari dataset yang sama, dan sumber lainnya hanya punya 36 promosi.
- **Satu situs mendominasi.** Situs itu muncul di 36% promosi. Saat menjadi situs baru, model juga dilatih dengan contoh promosi paling sedikit, jadi kedua sebab itu tidak bisa dipisahkan.
- **Beberapa situs kecil tidak dikenali** oleh daftar nama, sehingga bisa muncul di data latih dan data uji sekaligus.
- **Label bisa salah.** Pemeriksaan ulang hanya mencakup 100 komentar oleh satu orang.
- **Tanpa uji signifikansi.** Skor berasal dari 5 lipatan dengan satu seed.
