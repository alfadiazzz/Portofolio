# Portofolio Syahrial Alfadiaz

Situs portofolio pribadi **Muhammad Syahrial Alfadiaz** (data analyst, Malang) dalam dua bahasa:
Indonesia di `/` dan Inggris di `/en/`. Isinya studi kasus proyek data dan web, tech stack,
keahlian, angka sorotan, tentang saya, dan kontak.

README ini ditulis untuk mahasiswa yang ingin memahami, mengubah, atau memakai ulang
struktur proyeknya. Silakan pelajari kodenya, tapi ganti isi, foto, dan nama dengan milikmu sendiri.

## Isi

- [Stack](#stack)
- [Menjalankan di komputer sendiri](#menjalankan-di-komputer-sendiri)
- [Peta folder](#peta-folder)
- [Cara menambah proyek](#cara-menambah-proyek)
- [Fitur interaktif](#fitur-interaktif)
- [Halaman gempa](#halaman-gempa)
- [Mengganti foto hero](#mengganti-foto-hero)
- [Bagian yang muncul otomatis saat datanya ada](#bagian-yang-muncul-otomatis-saat-datanya-ada)
- [Draf yang perlu ditinjau](#draf-yang-perlu-ditinjau)
- [Keputusan pembangun yang perlu dikonfirmasi](#keputusan-pembangun-yang-perlu-dikonfirmasi)
- [Memperbarui CV](#memperbarui-cv)
- [Kontak dan tautan sosial](#kontak-dan-tautan-sosial)
- [Deploy ke Vercel](#deploy-ke-vercel)
- [Statistik pengunjung](#statistik-pengunjung)

## Stack

| Bagian | Dipakai |
|---|---|
| Framework | [Astro 5](https://astro.build) (situs statis, tanpa server) |
| Komponen interaktif | React 19 sebagai "pulau" (island) Astro |
| Animasi | GSAP, CSS, dan WebGL1 tanpa pustaka tambahan (potret hero dan halaman gempa) |
| Gulir halus | [Lenis](https://github.com/darkroomengineering/lenis) |
| Isi | Astro content collections (file `.md` / `.json` per item, divalidasi skema Zod) |
| Font | Anton, Instrument Serif, JetBrains Mono, dan Archivo khusus halaman gempa (via `@fontsource`, `font-display: swap`) |
| SEO | meta description, Open Graph, hreflang, `@astrojs/sitemap`, `robots.txt` |
| Tes | Vitest (unit) dan Playwright (end-to-end di browser) |
| Hosting | Vercel |

Bagian yang berat (galeri 3D acara, kartu lanyard, form kontak) baru dimuat saat terlihat di
layar; hujan kode di latar dimuat saat browser sedang senggang (`client:idle`). Semuanya
disederhanakan di layar < 768 px. Animasi pembuka (dan GSAP-nya) hanya dimuat di halaman beranda
(`/` dan `/en/`) pada kunjungan pertama di sesi itu. Halaman gempa memuat GSAP-nya sendiri. Semua animasi mengikuti setelan
`prefers-reduced-motion` di perangkat pengunjung.

## Menjalankan di komputer sendiri

Butuh **Node.js 22** dan npm.

```bash
npm i              # pasang dependensi
npm run dev        # server pengembangan di http://localhost:4321
npm run build      # build produksi ke folder dist/
npm run preview    # sajikan hasil build di http://127.0.0.1:4321
```

Tes:

```bash
npm test           # tes unit (Vitest): skema isi, tanggal, i18n, dsb.
npm run test:e2e   # tes browser (Playwright): build asli + build "fixtures"
```

`npm run test:e2e` menjalankan Playwright dua kali: sekali terhadap build asli, sekali terhadap
build dengan data contoh (`CONTENT_FIXTURES=1`, isi dari `tests/fixtures/content/`) untuk menguji
bagian yang di build asli masih kosong (pengalaman, acara, sertifikat, testimoni) dan form kontak.
Jalankan `npm run build` dulu sebelum `npm run test:e2e`. Playwright butuh Chromium
(`npx playwright install chromium` kalau belum ada).

Cek Lighthouse (opsional, butuh Chrome/Chromium): jalankan `npm run preview` di satu terminal,
lalu `npm run lighthouse` di terminal lain. Laporannya ditulis ke `lighthouse-report.html`
(tidak ikut di-commit).

## Peta folder

```
public/
  hero/photo.png, hero/alt.png   foto hero (lokasi tetap, lihat "Mengganti foto hero")
  hero/photo-light.png           foto utama hero untuk tema terang
  hero/generated/                salinan AVIF/WebP hasil scripts/hero-images.mjs (tidak di-commit)
  about/card.jpg                 foto depan kartu lanyard
  projects/*.png                 gambar proyek
  gempa/                         data gempa beku, peta, dan gambar diam (hasil skrip, ikut di-commit)
  audio/ambient.mp3              suara ambien (mati secara bawaan)
  favicon.svg, og.png            ikon situs dan gambar pratinjau tautan (1200x630)
src/
  pages/                         rute: index.astro (ID), en/index.astro (EN), projects/[slug].astro,
                                 gempa.astro dan en/gempa.astro
  layouts/BaseLayout.astro       <head> (SEO), nav, intro, footer
  components/
    hero/                        nama besar + potret WebGL (RibbonReveal.tsx, portrait-gl.ts,
                                 burn.ts untuk cadangan 2D, ribbon-paths.ts untuk pita di HP)
    intro/                       animasi pembuka: huruf A, deretan gambar, lalu foto hero
    shell/                       pill nav, tema, bahasa, hujan kode, bar bawah
    work/                        kartu proyek, filter, halaman studi kasus
    sections/                    stack, keahlian, sorotan, pengalaman, acara, sertifikat, testimoni, marquee, footer
    about/                       bagian Tentang + kartu lanyard
    contact/                     bagian Kontak + form Web3Forms
    gempa/                       halaman gempa: teks, gaya, WebGL, dan pengatur gulir
  content/<koleksi>/             ISI SITUS: satu file per item per bahasa (<slug>.id.* dan <slug>.en.*)
  content.config.ts              skema setiap koleksi
  i18n/strings.ts                semua teks antarmuka (ID dan EN)
  config.ts                      tautan sosial dan email
  lib/                           logika kecil yang dites (tanggal, i18n, bagian yang tampil, dsb.)
  lib/gempa/                     statistik gempa, kamera peta, dan kotak energi (fungsi murni, dites)
  lib/smooth-scroll.ts           gulir halus Lenis dan marquee yang ikut kecepatan gulir
  styles/                        token warna (tokens.css) dan gaya global
scripts/                         gambar hero serta data, peta, dan potret halaman gempa
tests/
  unit/                          tes Vitest
  e2e/                           tes Playwright
  fixtures/content/              data contoh untuk tes (bukan isi asli)
docs/
  screenshots/                   tangkapan layar hasil akhir
  reference/                     bingkai referensi desain (hanya acuan, jangan dipakai ulang)
```

## Cara menambah proyek

1. **Siapkan gambar** proyek (tangkapan layar, sebaiknya rasio 16:10, lebar ±1600 px, PNG/JPG)
   dan simpan di `public/projects/nama-proyek.png`.
2. **Buat dua file isi** di `src/content/projects/`: `nama-proyek.id.md` dan `nama-proyek.en.md`.
   Cara termudah: salin pasangan file proyek yang mirip (misalnya `pinjamlab.*.md` untuk proyek web,
   `olist-ecommerce-analytics.*.md` untuk proyek data), lalu ganti isinya. Di kedua file, `slug`
   harus sama dengan nama file (`nama-proyek`) dan `locale` harus `id` atau `en` sesuai akhiran
   nama file. Field penting: `title`, `kind` (`data` / `web` / `other`), `featured`, `order`
   (urutan tampil), `summary`, `stack`, `role`, `image` (`/projects/nama-proyek.png`), `card`
   (opsional: salinan ringan dari `image` untuk kartu beranda), `links`,
   `group` (`true` untuk proyek kelompok). `question` dan `findings` opsional, untuk studi kasus data.
   Isi di bawah `---` adalah badan studi kasus dalam Markdown, **hanya** untuk bagian seperti
   Data, Metode, Temuan, Fitur, Stack. Jangan tulis ulang di badan hal yang sudah diambil
   halaman dari frontmatter: gambar utama (`image`) tampil di atas, kotak pertanyaan dari
   `question`, angka dari `findings`, dan tombol tautan dari `links` (`live`, `repo`,
   `notebook`; tautan `live` ke halaman di situs ini sendiri otomatis mengikuti bahasa pengunjung
   dan berlabel "Buka ceritanya"). Jadi badan tidak perlu `## Pertanyaan`, `## Tautan`, atau gambar pembuka; tautan
   lain cukup ditaruh di kalimat yang relevan. Gambar tambahan di badan sebaiknya ditulis sebagai
   `<img src="/projects/x.png" alt="..." width="1600" height="1000" loading="lazy" />` (ukuran
   asli gambar) supaya halaman tidak melompat saat gambar dimuat.
3. **Cek**: jalankan `npm test` (memastikan ID dan EN punya slug yang sama dan skemanya valid),
   lalu `npm run dev` dan buka `/` serta `/en/`. Kartu proyek, filter, angka sorotan, dan halaman
   `/projects/nama-proyek/` muncul otomatis.

Catatan: tes unit `content-data.test.ts` membaca daftar proyek langsung dari folder, jadi menambah
atau menghapus proyek tidak perlu mengubah tes. Tes itu memeriksa bahwa setiap proyek punya pasangan
ID dan EN dengan field yang sama (`kind`, `featured`, `order`, `image`, `card`, `stack`, `group`, `links`),
minimal ada satu proyek `featured`, gambarnya ada di `public/`, dan badan tidak mengulang
pertanyaan, tautan, atau gambar utama.

## Fitur interaktif

Fitur di bawah hanya tambahan di atas halaman yang sudah lengkap: tanpa JavaScript isinya
tetap terlihat, dan dengan `prefers-reduced-motion: reduce` gerakannya dimatikan.

### Gulir halus (Lenis)

Kodenya di `src/lib/smooth-scroll.ts`, dipasang untuk semua halaman dari
`src/layouts/BaseLayout.astro` (`initSmoothScroll()`).

- **Kapan aktif**: Lenis baru dipasang setelah animasi pembuka selesai (menunggu kelas
  `intro-pending` di `<html>` hilang). Halaman yang dibuka lagi dari cache tombol Back
  (`pageshow`) memasang ulang Lenis; `pagehide` melepasnya.
- **Rasa gulir**: roda mouse dan touchpad dihaluskan (`lerp: 0.095`), sedangkan gulir sentuh di HP
  tetap bawaan browser (`syncTouch: false`). Area yang punya gulir sendiri tetap bisa digulir
  (`allowNestedScroll`), dan elemen bertanda `data-lenis-prevent` dikecualikan.
- **Tautan ke bagian**: klik tautan `#bagian` di halaman yang sama meluncur selama 1,05 detik dengan
  kurva ease-out eksponensial, berhenti 76 px di atas judul supaya tidak tertutup nav melayang,
  dan menulis `#bagian` ke alamat. Skip link dan tombol bahasa tidak ikut ditangani. Bar bawah
  memakai fungsi yang sama (`scrollToSection`).
- **Marquee ikut kecepatan**: saat digulir cepat, marquee berjalan sampai 4,2x lebih cepat, strip
  tools di bawah hero sampai 3,2x, dan marquee sedikit miring (paling banyak 3,5°). Semuanya
  kembali normal 140 ms setelah gulir berhenti.
- **Hero** ikut tergulir 1:1, tanpa efek parallax.
- **Ganti tema**: saat transisi tema dimulai, luncuran Lenis dihentikan di tempat supaya halaman
  tidak bergeser di bawah gambar transisi.
- **Gerakan dikurangi**: Lenis tidak dipasang, dan dilepas kalau setelan itu dinyalakan saat halaman
  terbuka. Tanpa JavaScript, gulir memakai CSS bawaan (`scroll-behavior: smooth`,
  `scroll-padding-top`).

Kelas CSS yang dibutuhkan Lenis ada di `src/styles/global.css`. Tes: `tests/unit/smooth-scroll.test.ts`
(kurva dan angka kecepatan) dan `tests/e2e/shell.spec.ts`.

### Tangan robot dan surat di bagian Kontak (Blender)

Keduanya dimodelkan dan dirender oleh `scripts/blender/contact.py` (tanpa aset luar), lalu disusun
`scripts/contact-sprites.mjs` menjadi `public/contact/*.webp`. `handReach.ts` memilih frame lewat `--frame`:
tangan membuka (20), surat berputar (88), tutup surat membuka (10), dan kantong depan yang menutupi form (1).
Untuk merender ulang, jalankan satu per satu untuk `hand` (lebar 1000), `flap`, `pocket`, dan `spin` (lebar 640):

```bash
blender -b --factory-startup -P scripts/blender/contact.py -- hand FOLDER_FRAME 1000 64
node scripts/contact-sprites.mjs FOLDER_FRAME
```

### Potret hero (WebGL)

Potret di kanan hero adalah pulau React `src/components/hero/RibbonReveal.tsx` (dimuat saat
terlihat). Ada dua foto yang ditumpuk, `photo.png` dan `alt.png` (lihat "Mengganti foto hero"),
plus satu `<canvas>`. Shader-nya ada di `src/components/hero/portrait-gl.ts`: WebGL1 biasa, tanpa
pustaka 3D.

- **Efek bakar**: perpindahan antar foto memakai noise FBM (4 oktaf). Foto lama "terbakar" dalam
  bercak tak beraturan selama 1,3 detik, dan tepi bakarnya menyala kuning.
- **Saat halaman dibuka** (gerakan diizinkan): halaman mulai dari `alt.png`, lalu setelah animasi
  pembuka selesai potret terbakar menjadi `photo.png`. Bakar ini hanya terjadi kalau `alt.png`
  sudah siap saat pulau dimuat; kalau belum, potret langsung menampilkan `photo.png`. Karena itu
  `BaseLayout` mem-preload `alt.png`; dengan gerakan dikurangi yang di-preload `photo.png`.
- **Jejak kursor** (desktop, mouse atau pen): gerakan kursor di atas potret melubangi foto utama
  dan memperlihatkan `alt.png`, dengan tepi tipis yang menyala. Jejaknya digambar di kanvas 2D kecil
  (192 x 240) dengan kuas sekitar 10% lebar potret, lalu memudar dan hilang sekitar 2,2 detik
  setelah kursor berhenti. Pudarnya dihitung per waktu, jadi sama di layar 60 Hz maupun 120 Hz.
- **Tombol "Mode aura / Foto asli"** di kanan atas hero, atau klik langsung di potret, membakar
  seluruh potret ke foto yang lain. Labelnya dari `src/i18n/strings.ts` (`hero.showAlt`,
  `hero.showPhoto`, `hero.switchSub`), dan tombolnya memakai `aria-pressed`.
- **Aura angka** (`src/components/hero/aura.ts`, `aura-gl.ts`): selama "Mode aura" menyala, angka dan
  simbol menguap dari siluet `alt.png` di belakang potret, dengan warna sendiri untuk tema gelap dan
  terang. Bentuknya dihitung dari alpha gambar, jadi ikut berubah kalau `alt.png` diganti. Kodenya
  baru dimuat saat tombol pertama kali ditekan, berhenti saat hero di luar layar, dan menjadi satu
  gambar diam kalau gerakan dikurangi. Tanpa WebGL2 potretnya tampil tanpa aura.
- **HP (< 768 px)**: tidak ada jejak kursor. Sebagai gantinya pita bergerak sendiri mengikuti path
  `RIBBON_MOBILE` di `src/components/hero/ribbon-paths.ts`, pertama 0,5 detik setelah siap lalu
  setiap 2 detik istirahat. Resolusi kanvas dibatasi 1,5x (desktop 2x).
- **Hemat baterai**: animasi hanya berjalan selama ada yang bergerak. Setelah selesai, kanvas
  dikosongkan dan yang tampil lagi gambar `<img>` biasa. Animasi berhenti saat hero di luar layar
  atau tab tersembunyi, dan aman kalau konteks WebGL hilang.
- **Cadangan**: kalau browser tidak punya WebGL, efek bakar digambar dengan kanvas 2D
  (`src/components/hero/burn.ts`), tanpa jejak kursor. Kalau kanvas juga tidak ada, potret diam di
  `photo.png`.
- **Gerakan dikurangi**: tanpa bakar pembuka, jejak, dan pita; tombol menukar foto seketika.
  **Tanpa JavaScript**: `photo.png` tampil sebagai gambar biasa dan tombolnya disembunyikan.
- **Warna tepi bakar**: variabel `--ribbon-glow` / `--ribbon-burn` (bawaan `#ffd43b`) di
  `src/components/hero/hero.css`, dibaca saat animasi berjalan.

Tes: `tests/unit/portrait-gl.test.ts` (salinan matematika shader di CPU),
`tests/unit/ribbon-paths.test.ts`, dan `tests/e2e/hero.spec.ts`.

## Halaman gempa

`/gempa/` dan `/en/gempa/` adalah cerita data tentang gempa besar di Indonesia dan sekitarnya
sejak 1970. Semua teksnya HTML biasa di `src/components/gempa/Gempa.astro`, dengan isi ID dan EN di
`src/components/gempa/copy.ts`. Di belakangnya ada satu kanvas WebGL yang berubah mengikuti gulir
(`director.ts`). Tanpa JavaScript, tanpa WebGL, atau dengan gerakan dikurangi, yang tampil adalah
gambar diam dengan teks yang sama.

Versi mandirinya ada di [gempa-indonesia](https://github.com/alfadiazzz/gempa-indonesia). Kedua salinan
tidak tersambung otomatis, jadi perubahan di satu tempat perlu disalin ke tempat lain.

Datanya beku. Build dan browser pengunjung tidak pernah menghubungi USGS; yang dibaca hanya
`public/gempa/quakes.json`.

| Skrip | Hasil | Jalankan kalau |
|---|---|---|
| `node scripts/gempa-data.mjs` | `public/gempa/quakes.json` | tanggal akhir atau batas data berubah (butuh internet) |
| `node scripts/gempa-land.mjs` | `public/gempa/land.webp` | wilayah atau gaya peta berubah |
| `node scripts/gempa-stills.mjs` | `public/gempa/still-*.webp` dan sampul `public/projects/gempa*.png`, `gempa-card*.webp` (ID dan EN) | data, peta, atau tampilan adegan berubah (butuh `npm run build` dulu) |

### Memperbarui data gempa

1. Ganti `UNTIL` di `scripts/gempa-data.mjs` **dan** di `src/components/gempa/copy.ts` dengan tanggal
   yang sama. Tanggal ini tidak ikut terhitung: `2026-12-23` berarti sampai sebelum 23 Desember 2026
   pukul 00.00 UTC.
2. Kalau tahunnya berganti, sesuaikan juga `YEARS` di `src/components/gempa/timeline.ts` (tahun
   sesudah tahun terakhir) dan batas `2026` di `src/components/gempa/director.ts`.
3. Jalankan ketiga skrip, dengan build sebelum dan sesudah memotret:

   ```bash
   node scripts/gempa-data.mjs
   node scripts/gempa-land.mjs
   npm run build
   node scripts/gempa-stills.mjs
   npm run build
   ```

   Kalau USGS tidak bisa dihubungi dari terminal, unduh hasil kueri GeoJSON lewat browser dengan
   parameter yang sama seperti di skrip, lalu jalankan `node scripts/gempa-data.mjs berkas.geojson`.
   Cara ini hanya menyaring magnitudo, tidak memeriksa tanggal dan wilayah.
4. Jalankan `npm test`. Angka di halaman ikut berubah sendiri, tetapi beberapa hal ditulis tangan dan
   tesnya akan gagal sampai disesuaikan:
   - angka di `src/content/projects/gempa.id.md` dan `gempa.en.md`;
   - angka acuan di `tests/unit/gempa-*.test.ts` dan `tests/e2e/gempa.spec.ts` (jumlah gempa,
     persentase, kedalaman, tanggal);
   - kata "utara Flores" / "north of Flores" di `copy.ts`, kalau gempa terdalamnya berganti;
   - nama tempat baru dari USGS yang belum diterjemahkan (`PLACES_ID` di `copy.ts`) atau yang hanya
     berupa nama kejadian (`NAMED` di `src/lib/gempa/data.ts`).

   Tanggal akhir dan nama tempat di kedua berkas studi kasus tidak dijaga tes, jadi periksa sendiri.
5. Jalankan `npm run test:e2e`, lalu lihat halamannya di laptop dan HP.

## Mengganti foto hero

Foto hero hanya dipakai di hero (kartu lanyard memakai `public/about/card.jpg`). Untuk
menggantinya, timpa file berikut, tanpa mengubah kode:

- `public/hero/photo.png`: foto utama (tema gelap).
- `public/hero/photo-light.png`: foto utama untuk tema terang. Saat tema diganti, sumber foto
  ditukar (`src/lib/hero-photo.ts`) dan teksturnya diunggah ulang ke WebGL.
- `public/hero/alt.png`: versi lain dari foto yang sama (sekarang: jas almamater), yang muncul
  lewat efek bakar, jejak kursor, pita di HP, dan tombol "Mode aura".

Syarat:

- **PNG transparan** (latar dihapus), rasio **4:5** (contoh 1000 x 1250 px), badan menempel di
  tepi bawah.
- `alt.png` dan `photo-light.png` harus **pose dan posisi yang sama persis** dengan `photo.png`
  (ukuran kanvas sama), supaya pergantian dan jejak kursor tidak bergeser.
- Usahakan ukuran file di bawah ±300 KB (kompres dengan TinyPNG/Squoosh).

Setiap `npm run dev` dan `npm run build` menjalankan `scripts/hero-images.mjs`, yang membuat salinan
AVIF dan WebP selebar 480 dan 800 px (masing-masing paling besar ±70 KB) di
`public/hero/generated/`. Folder itu tidak di-commit. Kalau salinannya tidak ada, halaman tetap
memakai PNG.

Pita di HP mengikuti path `RIBBON_MOBILE` di `src/components/hero/ribbon-paths.ts` (koordinat dalam
bingkai 400 x 500). Kalau foto baru membuat pita tidak melintas di wajah dan bahu, setel path itu
lalu jalankan `npm test` (`ribbon-paths.test.ts` memeriksa bentuk dan waktunya).

## Bagian yang muncul otomatis saat datanya ada

Bagian **Pengalaman**, **Acara**, **Sertifikat**, dan **Testimoni** sekarang tersembunyi
(tidak ada isi palsu). Begitu ada file di folder koleksinya, bagian itu muncul di halaman dan di
nav, lengkap dengan nomor urutnya. Contoh format ada di `tests/fixtures/content/<koleksi>/`.

| Koleksi | Folder | Field |
|---|---|---|
| Pengalaman | `src/content/experience/` | `slug`, `locale`, `type` (`education` / `work` / `organization`), `title`, `place`, `start` (`YYYY-MM`), `end` (opsional), `description` |
| Acara | `src/content/events/` | `slug`, `locale`, `title`, `date` (`YYYY-MM`), `image` |
| Sertifikat | `src/content/certificates/` | `slug`, `locale`, `title`, `issuer`, `date` (`YYYY-MM`), `category`, `image`, `url` (opsional) |
| Testimoni | `src/content/testimonials/` | `slug`, `locale`, `quote`, `name`, `role` |

Setiap item butuh dua file (`<slug>.id.json` dan `<slug>.en.json`). Gambar acara dan sertifikat
disimpan di `public/` (misalnya `public/events/`, `public/certificates/`). Bulan harus `01`–`12`;
tanggal ditampilkan sebagai "Agu 2025" / "Aug 2025".

Catatan: tahun di footer diambil saat build, jadi situs perlu di-build ulang (deploy ulang) setiap
tahun baru.

## Draf yang perlu ditinjau

Teks Tentang dan Keahlian sudah ditinjau (`draft: false`). Kalau nanti ada teks baru yang belum
diperiksa, tandai `draft: true` di filenya. Itu **hanya penanda tinjauan**: teksnya tetap tampil
di situs, dan build produksi di Vercel menampilkan peringatan (bukan gagal) berisi daftar file
yang masih `draft: true`.

## Keputusan pembangun yang perlu dikonfirmasi

- **Nama hero dua baris** `SYAHRIAL` / `ALFADIAZ`, dengan nama lengkap kecil di bawahnya
  (`src/components/hero/Hero.astro`).
- **Warna tepi bakar** potret hero: kuning `#ffd43b` (variabel `--ribbon-glow` dan `--ribbon-burn`
  di `src/components/hero/hero.css`).
- **Kata-kata `role`** di setiap proyek (`src/content/projects/*.md`), misalnya "Analisis, SQL,
  dan dasbor" atau "Proyek kelompok": pastikan sesuai peranmu yang sebenarnya.
- Monogram ikon untuk teknologi tanpa logo di `simple-icons` (Excel, Power BI, SQL, Tableau, VS Code) di bagian Stack.

## Memperbarui CV

CV satu halaman (ID dan EN) ada di `public/cv/`, ditautkan dari hero dan bagian Tentang.
Isinya di `src/data/cv.json`; kontak diambil dari `src/config.ts`, tautan proyek dari
`src/content/projects/`. Setelah mengubah isinya, jalankan `npm run cv` lalu commit PDF-nya.
Skrip ini gagal kalau isinya lebih dari satu halaman. Kalau angka di studi kasus berubah,
sesuaikan juga `cv.json`.

## Kontak dan tautan sosial

- **Tautan sosial dan email**: isi di `src/config.ts` (`github` sudah terisi; `email`, `linkedin`,
  `instagram` opsional). Field yang kosong tidak ditampilkan.
- **Form kontak** memakai [Web3Forms](https://web3forms.com). Buat access key gratis di sana, lalu
  isi variabel lingkungan `PUBLIC_WEB3FORMS_KEY`:
  - lokal: buat file `.env` berisi `PUBLIC_WEB3FORMS_KEY=kunci-kamu` (file ini tidak di-commit);
  - Vercel: Project Settings → Environment Variables.

  Access key Web3Forms memang dirancang untuk ditaruh di kode browser, jadi aman sebagai variabel
  `PUBLIC_`. Tanpa key, form diganti tombol email (kalau `email` diisi) atau hanya tautan sosial.
  Tanpa JavaScript, form tetap terkirim langsung ke Web3Forms lalu kembali ke halaman ini.

## Deploy ke Vercel

1. Push repo ini ke GitHub.
2. Di [vercel.com](https://vercel.com): **Add New → Project → Import** repo ini. Framework
   terdeteksi sebagai **Astro**; build command `npm run build`, output `dist`. Tidak perlu
   `base` path, situs disajikan di root domain (`/` dan `/en/`).
3. **Environment Variables** (opsional):
   - `PUBLIC_WEB3FORMS_KEY`: access key Web3Forms (lihat di atas).
   - `SITE_URL`: alamat situs lengkap, misalnya `https://namadomain.com`, kalau memakai domain
     sendiri. Tanpa ini dipakai domain produksi Vercel secara otomatis
     (untuk canonical, hreflang, Open Graph, dan sitemap). **Set `SITE_URL` begitu domainnya
     sudah final**, lalu deploy ulang.
   - **Jangan** set `CONTENT_FIXTURES`; itu hanya untuk tes, dan build di Vercel sengaja gagal
     kalau variabel itu ada.
4. Klik **Deploy**. Setiap push ke branch utama akan deploy ulang otomatis.

`vercel.json` mengatur trailing slash (`/en/`, `/projects/slug/`) agar sama dengan build Astro,
header keamanan dasar, dan cache panjang untuk aset `/_astro/`.

## Statistik pengunjung

Setiap halaman memuat [Vercel Web Analytics](https://vercel.com/docs/analytics) lewat
`src/layouts/BaseLayout.astro`, tanpa cookie. Aktifkan sekali di dasbor Vercel: buka proyek ini,
pilih **Analytics**, klik **Enable**, lalu deploy ulang. Panel **Pages** menunjukkan proyek yang
paling sering dibuka (`/projects/...` untuk Indonesia, `/en/projects/...` untuk Inggris).

Di luar Vercel (lokal) skripnya tidak ada, jadi kunjungan tidak dihitung; pesan "Failed to load
script" di konsol browser itu wajar. Paket Hobby mencakup 50.000 kunjungan halaman per bulan
dengan data satu bulan terakhir.
