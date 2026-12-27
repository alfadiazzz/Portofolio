---
slug: "olist-ecommerce-analytics"
featured: true
order: 1
kind: "data"
group: false
image: "/projects/olist-dashboard.png"
stack:
  - "DuckDB"
  - "SQL"
  - "Python"
  - "pandas"
  - "Streamlit"
  - "Plotly"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/olist-ecommerce-analytics"
  live: "https://olist-ecommerce-analytics-dw9lqbcdzqsap7tthyiftx.streamlit.app/"
  notebook: "https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/main/notebooks/analysis.ipynb"
locale: "id"
title: "Olist E-Commerce Analytics"
summary: "Analisis SQL + Python atas 96 ribu pesanan marketplace sungguhan: pendorong pendapatan, pelanggan yang tidak kembali, dan dampak keterlambatan pengiriman pada rating."
question: "Apa yang mendorong pendapatan, mengapa pelanggan tidak kembali, dan bagaimana keterlambatan pengiriman merusak rating?"
findings:
  - value: "3,0%"
    label: "pelanggan yang memesan lagi (dari 93,1 ribu pelanggan)"
  - value: "6,8%"
    label: "pesanan tiba setelah tanggal yang dijanjikan"
  - value: "4,29 → ~1,7"
    label: "rata-rata rating: tepat waktu vs terlambat 8+ hari"
  - value: "R$ 13,2 jt"
    label: "pendapatan dari 96,2 ribu pesanan terkirim"
role: "Analisis, SQL, dan dasbor"
---

## Data

[Brazilian E-Commerce Public Dataset by Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) berisi sekitar 100 ribu pesanan dalam 9 tabel, dengan lisensi CC BY-NC-SA 4.0. Data mentahnya tidak disertakan di repo.

Sebelum menghitung apa pun, istilahnya ditetapkan dulu:

- **Jangka waktu:** pesanan yang dibeli 1 Januari 2017 sampai 31 Agustus 2018. Volume di luar rentang itu terlalu sedikit untuk dibandingkan, jadi 2018 hanya mencakup Januari sampai Agustus.
- **Pendapatan:** jumlah harga item pada pesanan berstatus `delivered`, tanpa ongkos kirim.
- **Pelanggan:** dikenali lewat `customer_unique_id`. Olist membuat `customer_id` baru untuk setiap pesanan, jadi menghitung dengan kolom itu akan menunjukkan 0% pembeli ulang.
- **Pelanggan berulang:** pelanggan dengan 2 pesanan terkirim atau lebih dalam rentang tersebut.
- **Terlambat:** tiba di hari kalender yang lebih akhir daripada tanggal estimasi.
- **Rating:** satu nilai rata-rata per pesanan. Pesanan dengan dua ulasan dihitung sekali, dan pesanan tanpa ulasan tidak ikut.

## Metode

1. **Memuat data.** Sembilan berkas CSV dimuat ke DuckDB. Aturan di atas ditulis sekali di [`00_base.sql`](https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/main/sql/00_base.sql), dan setiap analisis membaca dari view-nya.
2. **Satu berkas SQL untuk satu pertanyaan.** [Sepuluh query](https://github.com/alfadiazzz/olist-ecommerce-analytics/tree/main/sql) memakai CTE, window function (`ROW_NUMBER`, `PERCENT_RANK`), dan logika kohort.
3. **Segmentasi RFM.** Recency dan Monetary diberi skor 1 sampai 5 berdasarkan persentil. Kebanyakan pelanggan hanya memesan sekali, jadi Frequency memakai skor tetap: 1, 2, atau 3+ pesanan.
4. **Menyajikan hasil.** Hasil SQL diekspor ke berkas Parquet kecil yang dibaca dasbor Streamlit + Plotly. Notebook analisis menjalankan berkas SQL yang sama.
5. **Menguji.** 25 tes pytest, termasuk pemeriksaan kewajaran pada angka data asli.

## Temuan

### 1. Pertumbuhan berhenti pada 2018

Pendapatan mencapai R$ 13,2 juta dari 96,2 ribu pesanan, dengan nilai pesanan rata-rata sekitar R$ 137. Pendapatan bulanan tumbuh lebih dari 8 kali lipat dari Januari sampai puncak Black Friday pada November 2017 (R$ 988 ribu). Sepanjang 2018 angkanya tertahan di R$ 0,83 sampai 0,98 juta per bulan.

<!-- chart: olist-monthly -->

Pendapatan itu juga terpusat: lima kategori teratas menyumbang 40%, dan negara bagian São Paulo saja 38%.

### 2. Hampir tidak ada yang membeli dua kali

Hanya 3,0% dari 93,1 ribu pelanggan yang melakukan pesanan kedua. Jika dua pesanan di hari yang sama dihitung satu kunjungan, angkanya turun menjadi 2,2%.

<!-- chart: olist-repeat -->

Rata-rata hanya 0,5% dari satu kohort bulanan yang memesan lagi di bulan berikutnya. Di bulan mana pun setelah pembelian pertama, tidak ada kohort yang melewati 0,8%. Bagi yang kembali, median jarak ke pesanan kedua adalah 29 hari.

### 3. Keterlambatan menjatuhkan rating

6,8% pesanan tiba setelah tanggal yang dijanjikan. Terlambat 1 sampai 3 hari saja sudah menurunkan rata-rata rating dari 4,29 menjadi 3,29. Mulai 8 hari, rating berhenti di sekitar 1,7.

<!-- chart: olist-rating -->

Pesanan terlambat adalah 33% dari pesanan berulasan bintang 1 sampai 2, tetapi hanya 2% dari yang berulasan bintang 4 sampai 5.

### 4. Pendapatan bertumpu pada pembeli sekali jalan

"New High-Value" dan "At Risk" sama-sama berisi pembeli sekali jalan yang belanjanya besar. Bersama-sama mereka 30% pelanggan dan 58% pendapatan. Bedanya, kelompok "At Risk" sudah lama tidak aktif. Pelanggan dengan dua pesanan atau lebih ("Loyal" dan "Champions") hanya 3% pelanggan dan 5,5% pendapatan.

<!-- chart: olist-segments -->

## Rekomendasi

1. **Mulai alur pasca-pembelian dalam 30 hari pertama:** permintaan ulasan, lalu voucher untuk kategori yang relevan. Pesanan kedua biasanya datang sekitar hari ke-29. Pantau pembelian ulang di bulan pertama sebagai ukuran keberhasilannya.
2. **Beri tahu lebih awal kalau pesanan akan terlambat,** dan tawarkan voucher kecil. Pesanan terlambat kehilangan 1 sampai 2,6 poin rating. Tinjau juga penjual dan rute yang paling sering terlambat.
3. **Jalankan kampanye win-back untuk "At Risk" dan penawaran pembelian kedua untuk "New High-Value".** Jika 5% dari tiap kelompok memesan sekali lagi, jumlah pelanggan berulang (2,8 ribu) bertambah sekitar setengahnya.
4. **Jadikan Black Friday sebuah playbook** (kalender kampanye, stok, logistik) dan terapkan ke puncak musiman lain. Itu bulan dengan pendapatan tertinggi dalam data.

## Keterbatasan

- **Bukan bukti sebab-akibat.** Data menunjukkan rating rendah muncul bersama keterlambatan, dan pelanggan jarang kembali. Alasan pelanggan tidak kembali tidak tercatat, jadi rekomendasi di atas perlu diuji dulu, misalnya dengan uji A/B.
- **Waktu pengamatan tidak sama.** Pelanggan yang pertama kali membeli pada pertengahan 2018 hanya punya beberapa bulan untuk kembali, sehingga tingkat pembelian ulang mereka cenderung terlihat lebih rendah.
- **Pendapatan bukan laba.** Angkanya adalah harga item. Biaya, komisi, dan ongkos kirim tidak dihitung.
- **Skor RFM bersifat relatif.** "Belanja besar" berarti besar dibandingkan pelanggan lain dalam data ini, bukan di atas batas nominal tertentu.
- **Sebagian kategori tidak diketahui.** Produk tanpa kategori, dan dua kategori yang tidak ada di tabel terjemahan Olist, masuk ke `unknown` (1,4% item).
