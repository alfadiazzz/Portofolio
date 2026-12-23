import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { energy, parseQuakes, placeName, storyStats, type QuakeFile } from '../../src/lib/gempa/data';

const file = JSON.parse(readFileSync('public/gempa/quakes.json', 'utf8')) as QuakeFile;
const { story, cloud } = parseQuakes(file);

describe('data gempa', () => {
  it('memuat kumpulan cerita yang dibekukan', () => {
    expect(file.until).toBe('2026-12-23');
    expect(story).toHaveLength(215);
    expect(Math.min(...story.map((q) => q.m))).toBeGreaterThanOrEqual(6.7);
  });
  it('temuan utama cocok dengan data', () => {
    const s = storyStats(story);
    expect(s.count).toBe(215);
    expect(Math.round(s.topShare * 100)).toBe(56);
    expect(new Date(s.top.t).getUTCFullYear()).toBe(2004);
    expect(Math.round(s.deepest.d)).toBe(642);
    expect(new Date(s.deepest.t).getUTCFullYear()).toBe(2009);
  });
  it('awan tidak mengulang cerita dan tidak terlalu berat', () => {
    expect([5.5, 6]).toContain(file.cloudMin);
    expect(cloud.length).toBeGreaterThan(700);
    expect(cloud.length).toBeLessThanOrEqual(4000);
    expect(Math.max(...cloud.map((q) => q.m))).toBeLessThan(6.7);
  });
  it('waktu dibaca sebagai milidetik dan urut', () => {
    expect(new Date(story[0]!.t).getUTCFullYear()).toBeGreaterThanOrEqual(1970);
    for (const list of [story, cloud]) {
      expect(list.every((q, i) => i === 0 || list[i - 1]!.t <= q.t)).toBe(true);
    }
  });
  it('data mentah cukup kecil', () => {
    expect(gzipSync(readFileSync('public/gempa/quakes.json')).length).toBeLessThan(50_000);
  });
  it('energi naik 10^1,5 per satuan magnitudo', () => {
    expect(energy(8) / energy(7)).toBeCloseTo(10 ** 1.5);
  });
  it('menyederhanakan nama tempat', () => {
    expect(placeName('72 km N of Palu, Indonesia', 0)).toBe('Palu');
    expect(placeName('2004 Great Sumatra-Andaman Islands Earthquake', Date.UTC(2004, 11, 26))).toBe('Aceh');
    expect(placeName('Flores Sea', 0)).toBe('Flores Sea');
  });
});
