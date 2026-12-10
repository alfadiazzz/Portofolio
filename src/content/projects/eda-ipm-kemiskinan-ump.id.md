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

![IPM vs kemiskinan](/projects/eda-ipm-vs-miskin.png)

## Pertanyaan

Apakah provinsi dengan IPM tinggi juga punya kemiskinan rendah dan upah minimum tinggi, dan provinsi mana yang menyimpang dari pola itu?

## Data

- **Sumber:** tabel statistik BPS untuk IPM (metode baru), persentase penduduk miskin, garis kemiskinan, UMP, inflasi bulanan, dan jumlah penduduk. Rincian dan tautan tiap tabel ada di repositori.
- **34 provinsi, 2015 sampai 2024.** Data provinsi pemekaran Papua digabung kembali ke provinsi induknya supaya tren 10 tahun konsisten. Untuk IPM, kemiskinan, dan garis kemiskinan dipakai rata-rata tertimbang jumlah penduduk. Untuk UMP dipakai nilai provinsi induk.
- Kemiskinan memakai angka **Maret**, supaya ada satu nilai per tahun.

## Metode

- UMP tidak dibandingkan dalam rupiah mentah. `ump_rasio_gk` adalah UMP dibagi garis kemiskinan provinsi, metrik utama yang bisa dibandingkan antarprovinsi dan antartahun. `ump_riil` adalah UMP dalam rupiah 2024, dikoreksi dengan inflasi nasional.
- Provinsi yang menyimpang dicari dari residual regresi linear sederhana pada tahun 2024.
- Hasilnya dirangkum dalam notebook analisis dan dasbor Streamlit interaktif, dengan 29 tes pytest.

## Temuan

1. **IPM tinggi sejalan dengan kemiskinan rendah** (r = −0,68, tahun 2024). Penyimpangan terbesar ada di **DI Yogyakarta**: IPM-nya tertinggi kedua di Indonesia (81,6), tetapi kemiskinannya 10,8%, padahal garis tren memperkirakan sekitar 2%. **Papua** juga tetap lebih miskin daripada yang diperkirakan dari IPM-nya yang sudah rendah.
2. **IPM tidak sejalan dengan upah minimum relatif terhadap biaya hidup** (r = −0,07). Lima dari enam provinsi **Sulawesi** menetapkan UMP 6,2 sampai 7,5 kali garis kemiskinan, melampaui DKI Jakarta (6,1×). Sebaliknya, **Jawa** punya rata-rata IPM tertinggi tetapi rasio UMP terendah (4,3×).
3. **UMP riil naik sekitar 40% selama 2015 sampai 2024**, tetapi relatif terhadap garis kemiskinan, UMP **mencapai puncak pada 2020** (5,2×), lalu turun ke 4,6× pada 2024, sedikit di bawah level 2015 (4,7×).

![Peta rasio UMP terhadap garis kemiskinan](/projects/eda-peta-rasio-ump.png)

**Keterbatasan:** analisis ini korelasional, bukan sebab-akibat, dengan sampel kecil (n = 34). Garis kemiskinan dihitung per orang, sedangkan UMP adalah upah satu pekerja, jadi rasionya hanya untuk membandingkan provinsi satu dengan lainnya. UMP hanya berlaku untuk pekerja formal, dan BPS tidak menerbitkan UMP 2017.

## Tautan

- [Dasbor interaktif](https://eda-ipm-kemiskinan-ump-w2n7afd2pueuwe3ewowz7f.streamlit.app/)
- [Notebook analisis](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/notebooks/analisis.ipynb)
- [Repositori](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump)
