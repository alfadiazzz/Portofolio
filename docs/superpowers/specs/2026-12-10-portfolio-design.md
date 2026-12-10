# Web portofolio Muhammad Syahrial Alfadiaz — rancangan

Tanggal: 2026-12-10 · Status: disetujui pengguna (2026-12-10)

## 1. Maksud dan alasan

Web portofolio pribadi untuk Muhammad Syahrial Alfadiaz (Diaz), mahasiswa Pendidikan Teknologi Informasi, Filkom Universitas Brawijaya, Malang. Ia ingin dikenal sebagai **data analyst / data scientist (in progress)**.

Dua kelompok pengunjung:

1. **Rekruter.** Waktunya sedikit. Harus cepat tahu siapa Diaz, keahliannya, dan proyek mana yang membuktikannya.
2. **Anak SMA yang ingin membuat portofolio sendiri.** Bagi mereka, web ini sendiri adalah contoh. Desain dan animasinya harus terasa digarap serius, dan repo-nya harus rapi untuk dijadikan referensi.

## 2. Referensi visual (keputusan pengguna)

Pengguna memberikan tiga video. Video asli ada di `/mnt/user-data/uploads/` (hanya di sesi ini). Cuplikan gambarnya disimpan di `docs/reference/`.

| Bagian web | Referensi | Cuplikan |
|---|---|---|
| Animasi pembuka | Video portofolio "Angga" (`94655290-v1c025g50000dbi824nog65ubthpn78g.MP4`), detik 0–4 | `intro_start.png`, `intro.png` |
| Hero nama dan foto | Video portofolio "Rin Layheang" (`8d97df2e-v1c044g50000daue7v7og65ocvfsohvg.MP4`) | `photo_hero.png`, `photo.png` |
| Seluruh web lainnya | Video portofolio "Jervin Paul Romualdo" (`a58d4b1c-snaptik_7708219297692306696_v3.MP4`) | `site.png`, `site_start.png`, `base-site/ref_*.jpg` (satu bingkai tiap 2 detik) |

Kata pengguna: seluruh web harus **"persis"** seperti video Jervin, **kecuali** animasi pembuka (pakai Angga) dan hero nama + foto (pakai Rin). Yang ditiru adalah tata letak, gaya, dan perilaku. Teks, foto, dan isi orang lain tidak dipakai. Semua isi diganti milik Diaz.

### 2.1 Animasi pembuka (gaya Angga, huruf "A")

- Menggantikan layar loading video Jervin (kata "Design / Create / Inspire" + penghitung 000–100). Itu **tidak dipakai**.
- Urutan: layar putih → beberapa potongan hitam (jajaran genjang) muncul dan menyusun huruf **A** besar yang tebal, bergaya stensil dengan celah diagonal → A sempat diam sebentar → A membesar memenuhi layar (berubah abu-abu saat membesar) → di balik/menembus A terlihat hero dengan foto Diaz → masuk ke halaman utama.
- Durasi total sekitar 3–4 detik. Hanya diputar saat kunjungan pertama dalam satu sesi browser. Ada tombol "Lewati". Dengan `prefers-reduced-motion`, animasi diganti fade singkat.
- Logo di menu juga huruf A yang sama (video Angga memakai A dalam lingkaran di kiri atas).

### 2.2 Hero (gaya Rin)

- Kiri: nama sangat besar, tebal, rapat, huruf kapital, sans-serif condensed, bertumpuk dua baris: `MUHAMMAD SYAHRIAL` / `ALFADIAZ` (atau `SYAHRIAL` / `ALFADIAZ`, lihat §8). Di bawahnya 3 poin pendek berikon kecil (misalnya "Data Analyst · Malang", "Pendidikan TI, Filkom UB", "Python · SQL · Streamlit"), lalu tombol CTA kecil.
- Kanan: foto Diaz setengah badan **tanpa latar** (PNG transparan).
- Efek khas: sebuah "pita" bertekstur bergerak, melilit, dan menyapu wajah/tubuh. Di area yang dilewati pita, terlihat **versi lain** Diaz (di video: patung krom 3D bermotif). Pita kemudian menghilang dan foto asli kembali. Kadang versi lain terlihat penuh sebentar, lalu kembali. Berulang secara periodik dan saat kursor diarahkan.
- Dibuat dengan dua gambar ber-pose identik yang ditumpuk. Gambar "lain" ditampilkan lewat mask berbentuk pita yang dianimasikan (SVG path atau canvas + GSAP).
- Aset: **foto asli** dan **versi lain** dibuat pengguna. Versi lain sedang dibuat di AI lain dan **menyusul**. Sampai itu ada, pakai gambar pengganti (misalnya foto asli dengan filter krom/duotone CSS). Penggantian aset tidak boleh perlu mengubah kode: cukup timpa `public/hero/photo.png` dan `public/hero/alt.png`.
- Video Rin berlatar terang. Di mode gelap (default web Jervin), susunan hero tetap sama dengan warna dibalik (nama putih di latar gelap, hujan kode tetap di latar).

### 2.3 Seluruh web lainnya (gaya Jervin)

Gaya umum:
- Default tema **gelap** (hampir hitam), dengan **tombol tema terang/gelap**. Mode terang berlatar putih keabuan, seperti satu bingkai di video.
- Latar: hujan karakter kode samar (gaya matrix, sangat redup) di canvas, ikut bergerak pelan.
- Menu berbentuk **pil melayang** di tengah atas: logo A · Home · Work · Tech Stack · Expertise · Highlights · Gallery · Credentials · Resume · tombol bahasa ID/EN · tombol tema · tombol "Say hi". Item aktif berpindah sesuai bagian yang sedang dilihat.
- Judul bagian: serif miring dengan sebagian kata tegak, misalnya "Featured *case studies*", "Tools & *technologies* I build with". Label kecil huruf kapital mono di atas judul (misalnya `01 · SELECTED WORKS`).
- Kursor dan detail kecil: bar bawah kiri "Keyboard nav", kanan "Ambient soundscape" (tombol suara latar; boleh dibuat tetapi bawaan **mati**).
- Animasi masuk per bagian saat di-scroll.

Bagian berurutan (lihat `base-site/ref_*.jpg`):

1. **Hero** (diganti gaya Rin, §2.2).
2. **Featured case studies.** Filter berupa pil kategori. Satu proyek unggulan tampil besar dengan gambar, lalu kartu-kartu lain. Klik membuka detail proyek (panel atau halaman) berisi ringkasan, peran, stack, dan tautan.
3. **Tools & technologies I build with.** Barisan ikon, filter kategori, kartu per teknologi (nama, versi, keterangan singkat).
4. **Expertise.** Daftar yang bisa dibuka-tutup (accordion), bernomor `01`, `02`, dst.
5. **Highlights.** Angka besar: tahun kuliah, jumlah proyek, jumlah sertifikat, dst. Angka dihitung dari data, bukan ditulis tangan.
6. **About.** "Crafting *systems* with clarity & motion" + teks + **kartu ID bergantung pada tali (lanyard)** yang bisa diayun dan dibalik (depan foto, belakang logo A).
7. **Experience / Education.** Timeline dengan tab.
8. **Events & milestones.** Galeri foto yang melayang dalam ruang 3D.
9. **Verified certificates & trust.** Grid sertifikat dengan filter.
10. **Testimonials.** "Trusted by …", kartu kutipan.
11. **Marquee.** Teks besar berjalan "BUILDING THE FUTURE ·" serif miring.
12. **Contact.** "Start a *conversation*" form kontak, lalu ajakan "Let's build your next *data story* together" + email + tautan sosial, footer.

## 3. Tujuan, bukan-tujuan, anti-tujuan

**Tujuan**
- Rekruter melihat dua studi kasus data terbaik dalam beberapa detik setelah animasi pembuka.
- Tampilan dan animasi setia pada ketiga referensi.
- Dua bahasa ID/EN untuk seluruh teks.
- Menambah proyek, sertifikat, atau pengalaman cukup dengan menambah satu file data, tanpa menyentuh komponen.
- Repo rapi dan README jelas, layak jadi referensi anak SMA.

**Bukan tujuan**
- Halaman admin/CMS atau database.
- Blog.
- Fitur "Resume" selain tautan unduh PDF CV (jika ada).

**Anti-tujuan (gagal walau "jalan")**
- Isi palsu: testimoni, sertifikat, angka, atau events contoh yang tampil di web publik. **Bagian yang datanya kosong disembunyikan otomatis**, termasuk itemnya di menu.
- Proyek data tenggelam di antara proyek web.
- Web terasa lambat: animasi pembuka menahan rekruter terlalu lama, atau halaman berat di HP.
- Memakai teks, foto, atau aset milik pemilik web referensi.

## 4. Isi

### 4.1 Proyek

Proyek data ditonjolkan (tampil pertama dan sebagai unggulan). Proyek lain tetap tercantum.

| Proyek | Repo | Jenis | Catatan isi |
|---|---|---|---|
| Olist E-Commerce Analytics | `alfadiazzz/olist-ecommerce-analytics` | **Data, unggulan** | Dashboard Streamlit live, 4 temuan, rekomendasi, SQL. Gambar: `docs/dashboard.png` |
| IPM, Kemiskinan, dan UMP 34 Provinsi | `alfadiazzz/eda-ipm-kemiskinan-ump` | **Data** | Dashboard live, 3 temuan, peta. Gambar: `images/*.png` |
| PinjamLab | `alfadiazzz/PinjamLab` | Web | Peminjaman lab Filkom, Laravel |
| LogikaKu | `alfadiazzz/LogikaKu` | Web | Media belajar logika, Laravel + Supabase, live di GitHub Pages |
| Kantor AI | `alfadiazzz/kantor-ai` | Lainnya | Tim agen AI + kantor 3D Three.js |
| Aplikasi Kasir | `alfadiazzz/aplikasi-kasir` | Web | Laravel, kasir + PDA |
| Perpustakaan | `alfadiazzz/perpustakaan` | Web (kelompok) | Laravel, JWT |
| GoLaundry, Washpoint, Kelompok-8 DiDiaz | repo teman | Web (kelompok) | **Ditunda** (keputusan pengguna): tidak tampil di versi pertama sampai pengguna menjelaskan isi dan perannya |

Proyek data ditampilkan sebagai **studi kasus**: pertanyaan → data → metode → temuan (angka besar) → tautan dashboard, notebook, repo. Isi diambil dari README masing-masing repo dan ditulis ulang dalam ID dan EN. Repo private (`Apologize-letter`) tidak dicantumkan.

### 4.2 Data lain

Tools/tech stack bisa diisi dari README profil `alfadiazzz/alfadiazzz` dan stack proyek. Sertifikat, pengalaman, events, testimoni, dan foto events disediakan pengguna nanti. Sampai ada, bagiannya tersembunyi.

### 4.3 Teks About, Expertise, dan Highlights *(keputusan Claude, dicek pengguna)*

- **About** dan **Expertise** adalah bagian inti, jadi tidak disembunyikan. Pembangun menulis **draf** ID dan EN hanya dari fakta yang ada: README profil `alfadiazzz/alfadiazzz` (kampus, jurusan, peran, fokus: data cleaning, EDA, visualisasi, statistik, machine learning sebagai "in progress", web dev sebagai side quest, motto) dan README proyek. Expertise per item: judul, deskripsi singkat, stack, dan tautan ke proyek terkait (thumbnail diambil dari gambar proyek itu). Draf ditandai untuk ditinjau pengguna sebelum terbit, tanpa klaim yang tidak ada sumbernya.
- **Highlights** dihitung dari data: jumlah proyek, jumlah proyek data, jumlah dashboard live. "Tahun kuliah" diambil dari angkatan (NIM berawalan 25 → angkatan 2025). Sertifikat hanya tampil jika datanya ada.

### 4.4 Foto

- Foto asli tanpa latar (`public/hero/photo.png`) **belum ada** (jawaban pengguna), dan versi lain (`alt.png`) sedang dibuat. Keduanya menyusul. Sampai ada, dipakai siluet netral sebagai pengganti untuk keduanya (versi lain = siluet dengan filter krom), sehingga efek pita tetap bisa dibangun dan diuji. Foto yang sama dipakai di hero, animasi pembuka, dan depan kartu lanyard.

### 4.5 Kontak

Email dan tautan GitHub (`alfadiazzz`), LinkedIn, dan Instagram diisi pengguna. Form kontak dikirim lewat Web3Forms. Access key Web3Forms memang dirancang untuk ditaruh di kode browser, jadi cukup disimpan sebagai variabel lingkungan publik saat build, tanpa fungsi server.

### 4.6 Hosting *(keputusan Claude)*

**Vercel**, disajikan di root domain (`/` untuk ID, `/en/` untuk EN), jadi tidak perlu `base` path. Domain sendiri bisa ditambahkan nanti tanpa mengubah kode.

## 5. Batasan

- Situs statis. Hosting gratis (Vercel atau GitHub Pages).
- Dua bahasa: URL `/` (ID, bawaan) dan `/en/`. Tombol bahasa mempertahankan posisi halaman.
- Harus tetap nyaman di HP: efek berat (hujan kode, galeri 3D, kartu lanyard) disederhanakan di layar kecil dan di perangkat lemah.
- Hormati `prefers-reduced-motion`.
- Aksesibilitas dasar: navigasi keyboard (seperti petunjuk "Keyboard nav" di referensi), kontras cukup, alt text.
- Animasi pembuka tidak boleh menunda konten lebih dari ~4 detik, dan bisa dilewati.

## 6. Pendekatan yang dipertimbangkan

| | Pendekatan | Kelebihan | Kekurangan |
|---|---|---|---|
| **A (dipilih)** | **Astro + React (pulau interaktif) + GSAP, statis** | Isi sebagai file data per item, ID/EN rapi; animasi berat via GSAP/canvas; cepat; hosting gratis; repo rapi untuk referensi | Astro baru bagi pengguna (bagian interaktif tetap React) |
| B | Laravel + Inertia + React | Stack yang sudah dikuasai; bisa ada admin | Butuh server PHP berbayar, lebih lambat, berlebihan untuk isi statis |
| C | HTML/CSS/JS murni | Paling mudah dipelajari | Dua bahasa dan banyak bagian membuat kode cepat berantakan; tiap proyek ditulis manual dua kali |

Pengguna memilih **A**.

## 7. Bagian "bagaimana" yang sudah diputuskan

- Astro, React untuk komponen interaktif, GSAP (termasuk ScrollTrigger) untuk animasi.
- Isi disimpan sebagai content collections Astro (satu file per proyek/sertifikat/pengalaman, ID dan EN), divalidasi skema.
- Angka Highlights dihitung dari data.
- Bagian kosong disembunyikan otomatis.
- Aset hero di lokasi tetap, bisa ditimpa tanpa ubah kode.
- Dua bahasa, ID bawaan.

## 8. Diserahkan ke pembangun

- Pustaka tambahan untuk 3D/fisika (misalnya Three.js untuk galeri events, lanyard dengan simulasi fisika) dipilih pembangun, asalkan ringan dan dimuat hanya saat bagiannya terlihat.
- Font: sans condensed tebal untuk nama hero, serif miring untuk judul, mono untuk label. Pilih font gratis yang paling mirip referensi.
- Teks nama hero dua baris: pilih yang terbaca paling kuat di lebar layar (usul: `SYAHRIAL` / `ALFADIAZ`, nama lengkap di bawah dalam ukuran kecil). Ditandai sebagai keputusan pembangun, untuk dicek pengguna.
- Bentuk persis potongan huruf A, kurva pita, dan efek ambient soundscape.
- Bentuk detail proyek (panel geser atau halaman sendiri).
- Tes: minimal tes skema isi, tes "bagian kosong tersembunyi", dan pemeriksaan build. Animasi dicek secara visual.
