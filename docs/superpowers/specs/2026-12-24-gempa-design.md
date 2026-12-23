# Halaman cerita data "Gempa": rancangan

Status: **disetujui 24 Desember 2026**. Desain visual: file Figma "Evicraft", halaman "Page 1", sembilan frame berawalan "Gempa". Gambar latarnya ada di `~/figcraft/gempa-desain`.

Tanda *(keputusan pembangun)* berarti pilihan yang belum pernah kamu setujui secara khusus. Silakan diubah.

## 1. Maksud

Satu halaman di portofolio yang menceritakan gempa besar di Indonesia dan sekitarnya sejak 1970 lewat gerakan, 3D, dan satu temuan kuat: **satu gempa, Aceh 2004, melepas sekitar 56% energi dari 215 gempa.** Rasa visualnya mengacu pada propagande.studio: gelap, berbutir, huruf raksasa, satu gagasan per layar. Nama, logo, teks, dan aset milik Propagande tidak dipakai.

Anggapan yang belum kamu koreksi: halaman ini menjadi proyek data unggulan untuk rekruter dan klien.

**Tujuan**
- Orang awam memahami temuannya tanpa membaca penjelasan panjang.
- Rekruter bisa memeriksa asal setiap angka.
- Tetap nyaman di HP dan bagi pengunjung yang mematikan animasi.

**Bukan tujuan:** data langsung (real-time), prakiraan gempa, peringatan dini, filter atau dasbor.

**Gagal walau "jalan" kalau**
- Terasa seperti empat halaman yang ditumpuk.
- Ada angka di teks yang tidak cocok dengan datanya.
- Tragedi 2004 diperlakukan sebagai efek. Layar 2004 tidak pernah bergetar.

## 2. Pendekatan

| | Cara | Untung | Rugi |
|---|---|---|---|
| **A (dipilih)** | Halaman di portofolio, `/gempa/` | Langsung ditemukan rekruter, memakai fondasi yang ada | Harus ringan di HP |
| B | Situs sendiri | Bebas | Satu proyek lagi untuk diurus |
| C | Poles prototipe tanpa 3D | Cepat | Hampir tidak beda dari prototipe |

**Perubahan dari yang kusebut saat kamu memilih A:** waktu itu kusebut Three.js. Setelah membaca kodenya, aku menyarankan **WebGL langsung tanpa Three.js** *(keputusan pembangun)*. Adegannya hanya titik, garis, dan satu bidang peta, dan potret hero di portofoliomu sudah dibuat dengan cara yang sama. Halamannya jadi lebih ringan. Ruginya, kode kameranya kita tulis sendiri.

## 3. Alur halaman

| # | Layar | Yang terjadi saat di-scroll |
|---|---|---|
| 1 | **GEMPA** | Latar merah mengalir dan bergetar mengikuti urutan 215 gempa. Magnitudo, tempat, dan tahun gempa yang sedang "lewat" tampil di kanan atas. Tombol "Guncang layar". |
| 2 | **2004** | Getaran berhenti, latar meredup. Empat fakta, tanpa animasi lain. |
| 3 | **Peta dari atas** | Titik muncul menurut tahun, 1970 sampai 2026. Judul: "Dari atas, semuanya tampak dangkal". |
| 4 | **Miring** | Peta rebah, titik jatuh ke kedalamannya, garis menyusul. Judul: "Miringkan petanya, gempa jatuh ke kedalaman aslinya". |
| 5 | **Menyelam** | Kamera turun ke samping. Angka kedalaman naik sampai 642 km, lalu titik terdalam ditandai. |
| 6 | **56%** | Titik Aceh membesar sampai menjadi bidang terang. Gempa lain menyusun diri jadi kotak di sebelahnya. Luas sebanding dengan energi. |
| 7 | **Data dan metode** | Sumber, batasan, dan tautan ke studi kasus serta kembali ke portofolio. |

Layar 3 sampai 5 adalah **satu adegan 3D yang sama**, jadi tidak ada potongan di antaranya. Layar 7 belum ada di Figma. Bentuknya teks sederhana di latar gelap.

Kamera (derajat, jarak dalam derajat bujur). Angka awal dari gambar Figma, boleh disetel:

| | pusat bujur, lintang | miring | putar | jarak | tinggi pusat di layar |
|---|---|---|---|---|---|
| Peta | 118, −1,6 | 89 | 0 | 52 | 53% |
| Miring | 118,5, −4 | 27 | −12 | 46 | 36% |
| Menyelam | 121, −5 | 4 | −6 | 33 | 17% |
| HP, miring | 121, −5 | 30 | −32 | 40 | 30% |

Kedalaman diperbesar supaya terlihat. Di Figma nilainya berbeda antarlayar. Di halaman jadi nilainya **satu untuk setiap ukuran layar**, dan kalimat "diperbesar … kali" mengambil angka itu.

## 4. Data

Sumber: katalog USGS, 1 Januari 1970 sampai 23 Desember 2026, 94–141,1° BT dan 11,5° LS–6,5° LU. Tanggal akhirnya dibekukan supaya angka di cerita tidak berubah.

| Kumpulan | Isi | Dipakai untuk |
|---|---|---|
| **Cerita** | M 6,7 ke atas, 215 gempa | Semua angka, judul, dan kotak energi |
| **Awan** | M 5,5 ke atas | Titik kecil redup di layar 3 sampai 5, supaya bentuk lempeng terlihat |

- Jumlah gempa M 5,5 ke atas **belum dicek**. Kalau lebih dari 4.000 atau terasa berat, pakai M 6,0 ke atas (981 gempa). HP selalu memakai M 6,0.
- Skrip `scripts/gempa-data.mjs` mengambil data dan menulis berkas ringkas yang ikut disimpan di repo. Pengunjung dan proses build tidak pernah menghubungi USGS.
- Energi relatif = 10^(1,5 × M). Karena hanya memakai kumpulan cerita, hasilnya 55,7%, dibulatkan 56%.
- Garis pantai dari Natural Earth (domain publik) *(keputusan pembangun)*, bukan data OpenStreetMap yang dipakai di gambar Figma, supaya syarat lisensinya sederhana.

**Batasan yang ditulis di halaman**
- Wilayahnya berbentuk kotak, jadi sebagian Filipina dan negara tetangga ikut terhitung.
- Jenis magnitudo di katalog bercampur, jadi energi adalah perkiraan.
- Banyak gempa dangkal tercatat tepat 10 atau 33 km. Itu biasanya nilai bawaan saat kedalaman sulit ditentukan.
- "Terdalam" berarti terdalam di antara 215 gempa besar.

**Fakta 2004.** Dua halaman NOAA berbeda: satu menulis lebih dari 230.000 korban di 14 negara, satu lagi 227.899 orang meninggal atau hilang dengan dampak di 17 negara. Halaman ini memakai **satu sumber saja**, yaitu [NOAA JetStream](https://www.noaa.gov/jetstream/2004tsu_max): M 9,1, patahan sekitar 1.300 km, dan "± 228.000 orang meninggal atau hilang". Teks "230.000+ di 14 negara" di Figma diganti.

## 5. Tampilan

- **Warna:** hitam kemerahan `#120302`, merah `#C4210F`, pucat `#FFE9DF`. Tetap sama di tema terang dan gelap.
- **Huruf:** Anton untuk judul (sudah ada di portofolio), Archivo untuk teks (baru).
- **Judul raksasa** tetap teks asli di HTML, tepinya dikasarkan dengan filter SVG yang diam.
- **Tanpa** hujan kode, menu melayang, dan bar bawah milik portofolio. Gantinya satu tautan kembali dan tombol bahasa di layar 7, ditambah tautan kembali kecil di layar 1.
- **Getaran** hanya menggeser gambar. Terang-gelapnya tidak pernah berkedip.
- **Suara:** tidak ada di versi pertama.

## 6. Perangkat dan aksesibilitas

- **Animasi dimatikan, WebGL tidak ada, atau JavaScript gagal:** tampil gambar diam untuk setiap layar, dengan teks yang sama. Cerita tetap utuh.
- **HP:** titik lebih sedikit, resolusi kanvas dibatasi, kamera sendiri. HP untuk layar 2, 3, 5, dan 7 mengikuti pola tiga layar HP di Figma.
- Kanvas berhenti menggambar saat tidak terlihat atau tab berpindah.
- Semua teks adalah HTML biasa dan terbaca pembaca layar. Tombol bisa dipakai lewat keyboard.
- **Batas berat** *(keputusan pembangun)*: JavaScript halaman ini paling banyak 90 KB dan data 80 KB setelah dikompresi. Gerakan tetap mulus (sekitar 60 fps di laptop, minimal 30 fps di HP kelas menengah). Halaman lain tidak ikut memuat apa pun dari sini.

## 7. Menyatu dengan portofolio

- Rute `/gempa/` dan `/en/gempa/` (judul Inggris: QUAKE). Teks ID dan EN disimpan di satu berkas khusus halaman ini.
- `BaseLayout` mendapat opsi untuk menyembunyikan menu, hujan kode, dan footer. Bagian SEO-nya tetap dipakai.
- Lenis yang sudah ada dipakai untuk gulir halus. GSAP ScrollTrigger mengatur kamera.
- Ada entri proyek baru `gempa` (ID dan EN) dengan studi kasus: pertanyaan, data, metode, temuan, batasan.
- **Posisi kartu:** kedua, setelah Olist *(keputusan pembangun)*. Olist tetap pertama karena analisisnya paling lengkap.
- Aturan isi mewajibkan tautan proyek sama di ID dan EN. Pengunjung versi Inggris tetap diarahkan ke `/en/gempa/` lewat penyesuaian kecil saat tautan ditampilkan.
- Angka "dasbor live" di bagian sorotan tidak ikut naik, karena halaman ini bukan dasbor.
- README ditambah cara memperbarui data gempa.

## 8. Pemeriksaan

- Tes unit: 215 gempa, 56%, 642 km, dan setiap angka di teks dihitung ulang dari berkas data. Tes gagal kalau teks dan data berbeda.
- Tes unit: perhitungan kamera dan luas kotak energi.
- Tes browser: kedua bahasa terbuka, mode tanpa animasi menampilkan semua layar, dan tidak ada gulir menyamping di 360 px.
- Tes portofolio yang sudah ada tetap lulus.
- Pemeriksaan mata di laptop dan HP sungguhan terhadap Figma.

## 9. Pengerjaan

Dikerjakan di cabang `gempa`, dan baru masuk `main` setelah kamu melihat pratinjaunya.

**Diserahkan ke pembangun:** susunan berkas, bentuk shader, durasi dan kurva gerak, cara peta digambar ke bidang 3D, serta bentuk rinci layar 7.
