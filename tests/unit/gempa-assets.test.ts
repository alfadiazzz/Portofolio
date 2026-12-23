import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const LAND = 'public/gempa/land.webp';

describe('aset peta gempa', () => {
  it('peta dan data muat dalam 80 KB', async () => {
    const meta = await sharp(LAND).metadata();
    expect([meta.width, meta.height]).toEqual([2048, 956]);
    const total = statSync(LAND).size + gzipSync(readFileSync('public/gempa/quakes.json')).length;
    expect(total).toBeLessThanOrEqual(80_000);
  });

  it('Jawa ditandai Indonesia; tetangga dan laut tidak', async () => {
    const { data, info } = await sharp(LAND).raw().toBuffer({ resolveWithObject: true });
    const at = (lon: number, lat: number) => {
      const x = Math.round(((lon - 88) / 60) * 2047);
      const y = Math.round(((12 - lat) / 28) * 955);
      const i = (y * info.width + x) * info.channels;
      return { indonesia: data[i], neighbour: data[i + 1] };
    };
    expect(at(110, -7.3).indonesia).toBeGreaterThan(200);
    expect(at(110, -7.3).neighbour).toBeLessThan(60);
    // North of the border on Borneo, and Australia.
    for (const [lon, lat] of [[114.5, 3.5], [134, -14.5]] as const) {
      expect(at(lon, lat).indonesia).toBeLessThan(60);
      expect(at(lon, lat).neighbour).toBeGreaterThan(200);
    }
    const sea = at(112, -13);
    expect(Math.max(sea.indonesia, sea.neighbour)).toBeLessThan(60);
  });
});
