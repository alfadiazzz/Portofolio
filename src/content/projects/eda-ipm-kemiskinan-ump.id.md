---
slug: "eda-ipm-kemiskinan-ump"
featured: false
order: 2
kind: "data"
group: false
image: "/projects/eda-peta-rasio-ump.png"
stack:
  - "Python"
  - "pandas"
  - "Plotly"
  - "Streamlit"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump"
  live: "https://eda-ipm-kemiskinan-ump-w2n7afd2pueuwe3ewowz7f.streamlit.app/"
  notebook: "https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/notebooks/analisis.ipynb"
locale: "id"
title: "IPM, Kemiskinan, dan UMP 34 Provinsi"
summary: "Analisis data eksploratif data BPS 34 provinsi Indonesia (2015 sampai 2024): apakah IPM tinggi sejalan dengan kemiskinan rendah dan upah minimum tinggi?"
question: "Apakah provinsi dengan IPM tinggi juga punya kemiskinan rendah dan upah minimum tinggi, dan provinsi mana yang menyimpang dari pola itu?"
findings:
  - value: "r = −0,68"
    label: "IPM vs kemiskinan (2024): IPM tinggi sejalan dengan kemiskinan rendah"
  - value: "r = −0,07"
    label: "IPM vs rasio UMP terhadap garis kemiskinan: tidak sejalan"
  - value: "+40%"
    label: "kenaikan UMP riil selama 2015 sampai 2024"
  - value: "5,2×"
    label: "rasio UMP terhadap garis kemiskinan di puncak 2020, turun ke 4,6× pada 2024"
role: "Pembersihan data, analisis, dan dasbor"
---

## Data

Semua angka berasal dari tabel statistik BPS: IPM (metode baru), persentase penduduk miskin, garis kemiskinan, UMP, inflasi bulanan, dan jumlah penduduk. UMP 2021 sampai 2024 diambil dari BPS Provinsi Jawa Tengah. Tautan tiap tabel ada di [`SUMBER.md`](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/data/raw/SUMBER.md).

- **Cakupan:** 34 provinsi, 2015 sampai 2024.
- **Kemiskinan** memakai angka **Maret**, supaya ada satu nilai per tahun.
- **Papua:** data provinsi pemekaran digabung kembali ke provinsi induknya supaya tren 10 tahun konsisten. IPM, kemiskinan, dan garis kemiskinan memakai rata-rata tertimbang jumlah penduduk. UMP memakai nilai provinsi induk.
- **Data kosong dibiarkan kosong.** BPS tidak menerbitkan UMP 2017, dan UMP 2016 untuk Jawa Tengah, DI Yogyakarta, dan Jawa Timur juga tidak ada.

## Metode

1. **Membersihkan.** Nama provinsi dan format angka BPS diseragamkan, lalu semua tabel digabung menjadi satu panel provinsi × tahun ([`clean.py`](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/src/clean.py)).
2. **Membuat UMP bisa dibandingkan.** Rupiah mentah menyesatkan karena biaya hidup tiap daerah berbeda. Metrik utamanya adalah `ump_rasio_gk`, yaitu UMP dibagi garis kemiskinan provinsi pada tahun yang sama. Untuk melihat kenaikan dari waktu ke waktu dipakai `ump_riil`, yaitu UMP dalam rupiah 2024 yang dikoreksi dengan inflasi nasional.
3. **Mengukur hubungan.** Korelasi antarprovinsi dihitung untuk 2024, begitu juga korelasi perubahannya dari 2015 ke 2024.
4. **Mencari penyimpangan.** Provinsi yang paling jauh dari pola dicari dari residual regresi linear sederhana pada 2024.
5. **Menyajikan dan menguji.** Notebook analisis, dasbor Streamlit interaktif, dan 29 tes pytest.

## Temuan

### 1. IPM tinggi sejalan dengan kemiskinan rendah

Pada 2024 hubungannya kuat (r = −0,68). Penyimpangan terbesar ada di **DI Yogyakarta**: IPM-nya tertinggi kedua di Indonesia (81,6), tetapi kemiskinannya 10,8%, padahal garis tren memperkirakan sekitar 2%.

<!-- chart: ipm-poverty -->

**Papua** juga lebih miskin daripada yang diperkirakan dari IPM-nya: 26,4%, sekitar 6 poin di atas garis tren. Kalimantan Barat, Kalimantan Selatan, dan Maluku Utara menyimpang ke arah sebaliknya, 5 sampai 6 poin di bawah garis.

### 2. IPM tinggi tidak berarti upah minimum tinggi

Relatif terhadap garis kemiskinan, upah minimum praktis tidak berhubungan dengan IPM (r = −0,07). Lima dari enam provinsi **Sulawesi** menetapkan UMP 6,2 sampai 7,5 kali garis kemiskinan, melampaui DKI Jakarta (6,1×).

<!-- chart: ipm-wage -->

Sebaliknya, **Jawa** punya rata-rata IPM tertinggi tetapi rata-rata rasio terendah (4,3×). DI Yogyakarta berada paling bawah dari 34 provinsi (3,5×).

### 3. Upah minimum naik, lalu tertinggal

Median UMP riil naik sekitar 40% selama 2015 sampai 2024. Namun relatif terhadap garis kemiskinan, puncaknya terjadi pada **2020** (5,2×). Setelah itu rasionya turun ke 4,6× pada 2024, sedikit di bawah level 2015 (4,7×).

<!-- chart: ipm-trend -->

### 4. Kemiskinan turun bersama kenaikan IPM, bukan kenaikan UMP

Provinsi yang IPM-nya naik lebih banyak selama 2015 sampai 2024 cenderung mengalami penurunan kemiskinan yang lebih besar (r = −0,55). Hubungannya dengan kenaikan UMP riil jauh lebih lemah (r = −0,20).

## Rekomendasi

1. **Jangan menilai provinsi dari IPM saja.** DI Yogyakarta menunjukkan IPM tinggi bisa menutupi kemiskinan yang juga tinggi. Baca keduanya berdampingan.
2. **Bandingkan upah minimum dengan garis kemiskinan setempat, bukan dalam rupiah.** UMP DKI Jakarta paling tinggi dalam rupiah, tetapi hanya peringkat ketujuh menurut rasio.
3. **Pantau rasio itu setiap tahun.** UMP riil yang naik bisa menyembunyikan upah yang tertinggal dari garis kemiskinan, seperti yang terjadi sejak 2020.
4. **Teliti penyimpangannya lebih dulu.** Langkah lanjutan yang paling berguna adalah membedah DI Yogyakarta, Papua, dan Sulawesi, misalnya dengan komponen IPM dan data pekerja informal.

## Keterbatasan

- **Korelasi, bukan sebab-akibat,** dengan sampel kecil (n = 34).
- **Rasio hanya untuk membandingkan.** Garis kemiskinan dihitung per orang, sedangkan UMP adalah upah satu pekerja. Rasio ini tidak menjawab apakah UMP cukup untuk satu keluarga.
- **UMP hanya berlaku untuk pekerja formal.**
- **Angka gabungan Papua adalah pendekatan.** Bobotnya memakai penduduk 2025 untuk semua tahun. Cara ini membuat garis kemiskinan Papua naik semu 15% pada 2024, jadi penurunan rasionya dari 5,6× ke 5,1× sebagian besar adalah efek metode.
- **Sebagian data UMP janggal.** Nilai Jawa Barat 2014 sampai 2016 di tabel BPS tidak wajar, sehingga kenaikannya sejak 2015 terlihat lebih besar dari kenyataannya.
- **Inflasi yang dipakai adalah angka nasional,** bukan indeks harga tiap provinsi.
