import { placeName, type storyStats } from '../../lib/gempa/data';
import type { Locale } from '../../lib/i18n';

/** What the frozen catalogue covers; the unit test checks these against the data file. */
export const SINCE = 1970;
export const UNTIL = '2026-12-23';
export const MIN_MAGNITUDE = 6.7;

/** From NOAA JetStream (see `sources`), not from the catalogue. */
const RUPTURE_KM = 1300;
const VICTIMS = 228_000;

type Stats = ReturnType<typeof storyStats>;

export interface GempaCopy {
  title: string;
  description: string;
  /** `live` follows `lead` and is only true while the backdrop moves. */
  hero: { title: string; lead: string; live: string; nowMag: string; nowPlace: string; shake: string; scroll: string; back: string };
  aceh: { title: string; text: string; facts: { value: string; label: string }[] };
  map: { title: string; years: string; count: string; countLabel: string; note: string };
  /** The exaggeration factor sits between `noteBefore` and `noteAfter`. */
  tilt: { title: string; noteBefore: string; noteAfter: string };
  dive: { depth: string; unit: string; note: string; deepest: string };
  energy: { share: string; title: string; note: string; boxes: string };
  method: {
    title: string;
    intro: string;
    energy: string;
    limitsTitle: string;
    limits: string[];
    sourcesTitle: string;
    sources: { name: string; use: string; href: string }[];
    caseStudy: string;
    back: string;
  };
}

const year = (t: number) => new Date(t).getUTCFullYear();

// Non-breaking spaces keep "M 6,9" and "642 km" on one line.
export const magnitude = (m: number, locale: Locale): string =>
  `M\u00a0${m.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;

export function gempaCopy(locale: Locale, s: Stats): GempaCopy {
  const { count } = s;
  const rest = count - 1;
  const share = `${Math.round(s.topShare * 100)}%`;
  const depth = String(Math.round(s.deepest.d));
  const topM = magnitude(s.top.m, locale);
  const deepM = magnitude(s.deepest.m, locale);
  const deepYear = year(s.deepest.t);
  const minM = MIN_MAGNITUDE.toLocaleString(locale);
  const rupture = `±\u00a0${RUPTURE_KM.toLocaleString(locale)}\u00a0km`;
  const victims = `±\u00a0${VICTIMS.toLocaleString(locale)}`;
  const years = `${SINCE}–${UNTIL.slice(0, 4)}`;
  const until = new Date(UNTIL).toLocaleDateString(locale === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const topYear = String(year(s.top.t));
  // The backdrop plays the quakes from the first one, so its counter opens there.
  const nowMag = magnitude(s.first.m, locale);
  const nowPlace = `${placeLabel(placeName(s.first.place ?? '', s.first.t), locale)}, ${year(s.first.t)}`;
  const usgs = 'https://earthquake.usgs.gov/fdsnws/event/1/';
  const noaa = 'https://www.noaa.gov/jetstream/2004tsu_max';
  const naturalEarth = 'https://www.naturalearthdata.com/';

  if (locale === 'en')
    return {
      title: `Quake: ${share} of the energy in one earthquake · Syahrial Alfadiaz`,
      description: `An interactive data story about ${count} major earthquakes in and around Indonesia since ${SINCE}, from the map down to ${depth} km.`,
      hero: {
        title: 'QUAKE',
        lead: `${count} major earthquakes have shaken Indonesia and its surroundings since ${SINCE}.`,
        live: 'This background trembles in the order they struck.',
        nowMag,
        nowPlace,
        shake: 'Shake the screen',
        scroll: 'Scroll to go down',
        back: 'Portfolio',
      },
      aceh: {
        title: topYear,
        text: '26 December, 07:58 local time. The seabed west of Sumatra ruptured, and a tsunami spread across the Indian Ocean.',
        facts: [
          { value: topM, label: 'largest in this data' },
          { value: rupture, label: 'length of the rupture' },
          { value: victims, label: 'people dead or missing' },
        ],
      },
      map: {
        title: 'From above, everything looks shallow',
        years,
        count: String(count),
        countLabel: `earthquakes, magnitude ${minM} and above`,
        note: 'The bigger the dot, the bigger the earthquake.',
      },
      tilt: {
        title: 'Tilt the map, and the quakes fall to their true depth',
        noteBefore: 'Each line drops to where the quake began. Depth is exaggerated ',
        noteAfter: ' times so you can see it.',
      },
      dive: {
        depth,
        unit: 'km',
        note: `The deepest major quake in this data: north of Flores, ${deepYear}, ${deepM}.`,
        deepest: 'Deepest point',
      },
      energy: {
        share,
        title: 'of all the energy, in one earthquake',
        note: `Aceh ${topYear} released more energy than the other ${rest} earthquakes combined. Each box is sized by its energy.`,
        boxes: `One box per earthquake, sized by its energy. Aceh ${topYear} fills ${share} of the area; the other ${rest} earthquakes share the rest.`,
      },
      method: {
        title: 'Where the numbers come from',
        intro: `Every earthquake figure here is computed from the USGS catalogue, from 1 January ${SINCE} up to, but not including, ${until}, for the area 94–141.1°\u00a0E and 11.5°\u00a0S–6.5°\u00a0N. The story uses the ${count} earthquakes of magnitude ${minM} and above.`,
        energy: 'The relative energy of an earthquake is 10 to the power of 1.5 times its magnitude. The rupture length and the number of victims in 2004 come from NOAA.',
        limitsTitle: 'What to keep in mind',
        limits: [
          'The area is a rectangle, so parts of the Philippines and other neighbouring countries are counted too.',
          'The catalogue mixes different types of magnitude, so the energy is an estimate.',
          'Many shallow earthquakes are listed at exactly 10 or 33 km. That is usually a default value, used when the depth is hard to determine.',
          `“Deepest” means the deepest of these ${count} major earthquakes.`,
        ],
        sourcesTitle: 'Sources',
        sources: [
          { name: 'USGS', use: 'earthquake catalogue', href: usgs },
          { name: 'NOAA JetStream', use: `facts about ${topYear}`, href: noaa },
          { name: 'Natural Earth', use: 'coastlines', href: naturalEarth },
        ],
        caseStudy: 'Read the case study',
        back: 'Back to the portfolio',
      },
    };

  return {
    title: `Gempa: ${share} energi dalam satu gempa · Syahrial Alfadiaz`,
    description: `Cerita data interaktif tentang ${count} gempa besar di Indonesia dan sekitarnya sejak ${SINCE}, dari peta sampai kedalaman ${depth} km.`,
    hero: {
      title: 'GEMPA',
      lead: `${count} gempa besar mengguncang Indonesia dan sekitarnya sejak ${SINCE}.`,
      live: 'Latar ini bergetar mengikuti urutannya.',
      nowMag,
      nowPlace,
      shake: 'Guncang layar',
      scroll: 'Gulir untuk turun',
      back: 'Portofolio',
    },
    aceh: {
      title: topYear,
      text: '26 Desember, pukul 07.58 WIB. Dasar laut di barat Sumatra patah, lalu tsunami menyebar ke seluruh Samudra Hindia.',
      facts: [
        { value: topM, label: 'terbesar dalam data ini' },
        { value: rupture, label: 'panjang patahan' },
        { value: victims, label: 'orang meninggal atau hilang' },
      ],
    },
    map: {
      title: 'Dari atas, semuanya tampak dangkal',
      years,
      count: String(count),
      countLabel: `gempa, magnitudo ${minM} ke atas`,
      note: 'Makin besar titiknya, makin besar gempanya.',
    },
    tilt: {
      title: 'Miringkan petanya, gempa jatuh ke kedalaman aslinya',
      noteBefore: 'Setiap garis turun ke titik asal gempanya. Kedalaman diperbesar ',
      noteAfter: ' kali supaya terlihat.',
    },
    dive: {
      depth,
      unit: 'km',
      note: `Gempa besar terdalam di data ini: utara Flores, ${deepYear}, ${deepM}.`,
      deepest: 'Titik terdalam',
    },
    energy: {
      share,
      title: 'dari seluruh energi, dalam satu gempa',
      note: `Aceh ${topYear} melepas lebih banyak energi daripada ${rest} gempa lainnya digabung. Luas tiap kotak sebanding dengan energinya.`,
      boxes: `Satu kotak untuk tiap gempa, luasnya sebanding dengan energinya. Aceh ${topYear} mengisi ${share} bidang; ${rest} gempa lainnya berbagi sisanya.`,
    },
    method: {
      title: 'Dari mana angkanya',
      intro: `Semua angka gempa di sini dihitung dari katalog USGS, 1 Januari ${SINCE} sampai sebelum ${until}, untuk wilayah 94–141,1°\u00a0BT dan 11,5°\u00a0LS–6,5°\u00a0LU. Cerita ini memakai ${count} gempa bermagnitudo ${minM} ke atas.`,
      energy: 'Energi relatif sebuah gempa adalah 10 pangkat 1,5 kali magnitudonya. Panjang patahan dan jumlah korban 2004 berasal dari NOAA.',
      limitsTitle: 'Yang perlu diingat',
      limits: [
        'Wilayahnya berbentuk kotak, jadi sebagian Filipina dan negara tetangga ikut terhitung.',
        'Jenis magnitudo di katalog bercampur, jadi energi adalah perkiraan.',
        'Banyak gempa dangkal tercatat tepat 10 atau 33 km. Itu biasanya nilai bawaan saat kedalaman sulit ditentukan.',
        `“Terdalam” berarti terdalam di antara ${count} gempa besar ini.`,
      ],
      sourcesTitle: 'Sumber',
      sources: [
        { name: 'USGS', use: 'katalog gempa', href: usgs },
        { name: 'NOAA JetStream', use: `fakta ${topYear}`, href: noaa },
        { name: 'Natural Earth', use: 'garis pantai', href: naturalEarth },
      ],
      caseStudy: 'Baca studi kasusnya',
      back: 'Kembali ke portofolio',
    },
  };
}

const PLACES_ID: Record<string, string> = {
  'Flores Sea': 'Laut Flores',
  'Banda Sea': 'Laut Banda',
  'Molucca Sea': 'Laut Maluku',
  'south of Java': 'selatan Jawa',
  'southwest of Sumatra': 'barat daya Sumatra',
  'Near the south coast of Papua': 'pesisir selatan Papua',
  'Pulau Pulau Tanimbar': 'Kepulauan Tanimbar',
  'Jambi City': 'Kota Jambi',
  Java: 'Jawa',
};

/** A `placeName()` result in the page language. */
export function placeLabel(name: string, locale: Locale): string {
  if (locale === 'en') return name === 'Pulau Pulau Tanimbar' ? 'Tanimbar Islands' : name;
  return (PLACES_ID[name] ?? name)
    .replace(/, Philippines$/, ', Filipina')
    .replace(/, Papua New Guinea$/, ', Papua Nugini');
}
