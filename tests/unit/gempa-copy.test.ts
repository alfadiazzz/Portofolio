import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gempaCopy, placeLabel, MIN_MAGNITUDE, SINCE, UNTIL } from '../../src/components/gempa/copy';
import { parseQuakes, placeName, storyStats, type QuakeFile } from '../../src/lib/gempa/data';

const file = JSON.parse(readFileSync('public/gempa/quakes.json', 'utf8')) as QuakeFile;
const { story } = parseQuakes(file);
const stats = storyStats(story);

describe('teks gempa', () => {
  it('setiap angka di teks berasal dari data', () => {
    const id = JSON.stringify(gempaCopy('id', stats));
    const en = JSON.stringify(gempaCopy('en', stats));
    for (const n of ['215', '214', '56%', '642', '2009', '6,9', '9,1']) expect(id).toContain(n);
    for (const n of ['215', '214', '56%', '642', '2009', '6.9', '9.1']) expect(en).toContain(n);
    const fake = JSON.stringify(gempaCopy('id', { ...stats, count: 999, topShare: 0.12 }));
    expect(fake).toContain('999');
    expect(fake).toContain('998');
    expect(fake).toContain('12%');
    expect(fake).not.toContain('215');
    expect(fake).not.toContain('214');
    expect(fake).not.toContain('56%');
  });
  it('ID dan EN punya kunci yang sama', () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => [k, ...(v && typeof v === 'object' ? keys(v).map((c) => `${k}.${c}`) : [])]);
    expect(keys(gempaCopy('en', stats))).toEqual(keys(gempaCopy('id', stats)));
  });
  it('rentang tahun dan batas magnitudo di teks sama dengan datanya', () => {
    expect(UNTIL).toBe(file.until);
    expect(SINCE).toBe(new Date(story[0]!.t).getUTCFullYear());
    // Stored magnitudes keep two decimals; the threshold itself is a hard floor.
    expect(Math.min(...story.map((q) => q.m))).toBe(MIN_MAGNITUDE);
  });
  it('tanggal akhir di teks metode dibentuk dari UNTIL', () => {
    expect(UNTIL).toBe('2026-12-23');
    expect(gempaCopy('id', stats).method.intro).toContain('sebelum 23 Desember 2026');
    expect(gempaCopy('en', stats).method.intro).toContain('not including, 23 December 2026');
  });
  it('"utara Flores" adalah letak gempa terdalam', () => {
    // USGS: 211 km NE of Maumere, a town on the north coast of Flores.
    expect(stats.deepest.place).toContain('Maumere');
    expect([stats.deepest.lon, stats.deepest.lat]).toEqual([123.43, -7.15]);
    expect(gempaCopy('id', stats).dive.note).toContain('utara Flores');
    expect(gempaCopy('en', stats).dive.note).toContain('north of Flores');
  });
  it('pencacah judul dibuka dengan gempa pertama, bukan 2004', () => {
    const { nowMag, nowPlace } = gempaCopy('id', stats).hero;
    expect([nowMag, nowPlace]).toEqual(['M\u00a06,7', 'Palu, 1970']);
    expect(stats.first).toBe(story[0]);
  });
  it('angka mengikuti format bahasanya', () => {
    expect(gempaCopy('id', stats).aceh.facts.map((f) => f.value)).toEqual(['M\u00a09,1', '±\u00a01.300\u00a0km', '±\u00a0228.000']);
    expect(gempaCopy('en', stats).aceh.facts.map((f) => f.value)).toEqual(['M\u00a09.1', '±\u00a01,300\u00a0km', '±\u00a0228,000']);
  });
});

describe('nama tempat per bahasa', () => {
  it('menerjemahkan nama Inggris ke ID', () => {
    const pairs = {
      'Flores Sea': 'Laut Flores',
      'Banda Sea': 'Laut Banda',
      'Molucca Sea': 'Laut Maluku',
      'south of Java': 'selatan Jawa',
      'southwest of Sumatra': 'barat daya Sumatra',
      'Near the south coast of Papua': 'pesisir selatan Papua',
      'Pulau Pulau Tanimbar': 'Kepulauan Tanimbar',
      'Jambi City': 'Kota Jambi',
      'Palimbang, Philippines': 'Palimbang, Filipina',
      'Kiunga, Papua New Guinea': 'Kiunga, Papua Nugini',
      Aceh: 'Aceh',
    };
    for (const [name, id] of Object.entries(pairs)) expect(placeLabel(name, 'id')).toBe(id);
  });
  it('EN membiarkan nama kecuali Kepulauan Tanimbar', () => {
    expect(placeLabel('Pulau Pulau Tanimbar', 'en')).toBe('Tanimbar Islands');
    expect(placeLabel('Flores Sea', 'en')).toBe('Flores Sea');
    expect(placeLabel('Palimbang, Philippines', 'en')).toBe('Palimbang, Philippines');
  });
  it('tidak ada kata Inggris tersisa di nama tempat ID', () => {
    const left = story
      .map((q) => placeLabel(placeName(q.place ?? '', q.t), 'id'))
      .filter((n) => !n || /\b(Sea|of|coast|City|Philippines|Guinea|Near|the|south|north|Islands?|Java|Earthquake)\b/.test(n));
    expect(left).toEqual([]);
  });
});
