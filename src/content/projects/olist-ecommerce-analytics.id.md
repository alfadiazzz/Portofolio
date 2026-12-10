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

![Dasbor Olist E-Commerce Analytics](/projects/olist-dashboard.png)

## Pertanyaan

Apa yang mendorong pendapatan, mengapa pelanggan tidak kembali, dan bagaimana keterlambatan pengiriman merusak rating?

## Data

- **Sumber:** [Brazilian E-Commerce Public Dataset by Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce), sekitar 100 ribu pesanan dalam 9 tabel, lisensi CC BY-NC-SA 4.0. Data mentah tidak disertakan di repo.
- **Jangka waktu:** pesanan yang dibeli 1 Januari 2017 sampai 31 Agustus 2018, untuk semua angka. Volume sebelum dan sesudah rentang itu terlalu sedikit untuk dibandingkan, sehingga 2018 hanya mencakup Januari sampai Agustus.
- **Pendapatan:** jumlah harga item pada pesanan berstatus `delivered`, tanpa ongkos kirim.
- **Pelanggan:** dikenali lewat `customer_unique_id`. Olist membuat `customer_id` baru untuk setiap pesanan, jadi menghitung dengan kolom itu akan menunjukkan 0% pembeli ulang.
- **Pelanggan berulang:** pelanggan dengan 2 pesanan terkirim atau lebih dalam rentang tersebut.
- **Terlambat:** tiba di hari kalender yang lebih akhir daripada tanggal estimasi.

## Metode

- Query SQL (DuckDB) dengan CTE, window function (`ROW_NUMBER`, `PERCENT_RANK`) dan logika kohort. Aturan bersama ada di satu berkas, `00_base.sql`, dan setiap analisis membaca dari view-nya.
- Segmentasi RFM: Recency dan Monetary diberi skor 1 sampai 5 berdasarkan persentil. Karena kebanyakan pelanggan hanya memesan sekali, Frequency memakai skor tetap: 1, 2, atau 3+ pesanan.
- Dasbor Streamlit + Plotly yang membaca berkas Parquet kecil hasil ekspor SQL, plus notebook analisis dengan matplotlib.
- 25 tes pytest, termasuk pemeriksaan kewajaran pada angka data asli.

## Temuan

Cakupan: pesanan terkirim Januari 2017 sampai Agustus 2018 di Olist, marketplace Brasil.

1. **Pertumbuhan mendatar.** Pendapatan R$ 13,2 juta dari 96,2 ribu pesanan, nilai pesanan rata-rata sekitar R$ 137. Pendapatan bulanan tumbuh sekitar 8 kali lipat selama 2017 dan memuncak saat Black Friday (R$ 988 ribu pada November 2017). Sepanjang 2018 tetap datar di R$ 0,83 sampai 0,98 juta per bulan. Lima kategori teratas menyumbang 40% pendapatan, dan negara bagian São Paulo saja 38%.
2. **Hampir tidak ada yang membeli dua kali.** Hanya 3,0% dari 93,1 ribu pelanggan yang melakukan pesanan kedua. Jika dua pesanan di hari yang sama dihitung satu kunjungan, angkanya turun menjadi 2,2%. Rata-rata hanya 0,5% dari satu kohort bulanan yang memesan lagi di bulan berikutnya.
3. **Keterlambatan menghancurkan rating.** 6,8% pesanan tiba setelah tanggal yang dijanjikan. Rata-rata rating 4,29 untuk pesanan tepat waktu, 3,29 untuk terlambat 1 sampai 3 hari, dan sekitar 1,7 untuk terlambat 8 hari atau lebih. Pesanan terlambat adalah 33% dari ulasan bintang 1 sampai 2, tetapi hanya 2% dari ulasan bintang 4 sampai 5.
4. **Pendapatan bertumpu pada pembeli sekali jalan.** Pelanggan "At Risk" (belanja besar, lama tidak aktif) adalah 15% pelanggan dan menyumbang 29% pendapatan. Pelanggan dengan dua pesanan atau lebih hanya 3% pelanggan dan menyumbang 5% pendapatan.

## Rekomendasi

1. Mulai alur pasca-pembelian dalam 30 hari pertama: permintaan ulasan, lalu voucher untuk kategori yang relevan. Tingkat pembelian ulang hanya 3%, dan pesanan kedua median datang 29 hari setelah yang pertama.
2. Tandai pesanan yang kemungkinan melewati estimasi pengiriman, beri tahu pelanggan lebih awal, dan tawarkan voucher kecil. Pesanan terlambat kehilangan 1 sampai 2,6 poin rating.
3. Jalankan kampanye win-back untuk pelanggan "At Risk" dan penawaran pembelian kedua untuk "New High-Value". Keduanya bersama adalah 30% pelanggan dan 58% pendapatan.
4. Perlakukan Black Friday sebagai playbook (kalender kampanye, stok, logistik) dan terapkan ke puncak musiman lain. Itu satu-satunya bulan yang menembus dataran 2018.

## Tautan

- [Dasbor interaktif](https://olist-ecommerce-analytics-dw9lqbcdzqsap7tthyiftx.streamlit.app/)
- [Notebook analisis](https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/main/notebooks/analysis.ipynb)
- [Query SQL](https://github.com/alfadiazzz/olist-ecommerce-analytics/tree/main/sql)
- [Repositori](https://github.com/alfadiazzz/olist-ecommerce-analytics)
