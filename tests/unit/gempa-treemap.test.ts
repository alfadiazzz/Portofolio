import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { energy, parseQuakes, type QuakeFile } from '../../src/lib/gempa/data';
import { energyBoxes } from '../../src/lib/gempa/treemap';

const { story } = parseQuakes(JSON.parse(readFileSync('public/gempa/quakes.json', 'utf8')) as QuakeFile);

describe('kotak energi', () => {
  for (const [w, h] of [[1440, 900], [390, 844]] as const) {
    it(`luas sebanding energi, tanpa celah (${w}x${h})`, () => {
      const b = energyBoxes(story, w, h), total = story.reduce((s, q) => s + energy(q.m), 0);
      expect(b).toHaveLength(215);
      expect(new Date(b[0]!.q.t).getUTCFullYear()).toBe(2004);
      for (const r of b) {
        expect((r.w * r.h) / (w * h)).toBeCloseTo(energy(r.q.m) / total, 6);
        expect(r.x + r.w).toBeLessThanOrEqual(w + 0.01);
        expect(r.y + r.h).toBeLessThanOrEqual(h + 0.01);
      }
      expect(w > h ? b[0]!.h : b[0]!.w).toBeCloseTo(w > h ? h : w, 3);
    });

    it(`kotak tidak saling menimpa (${w}x${h})`, () => {
      const b = energyBoxes(story, w, h);
      let worst = 0;
      for (let i = 0; i < b.length; i++) {
        const p = b[i]!;
        expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(0);
        for (const r of b.slice(i + 1)) {
          const ox = Math.max(0, Math.min(p.x + p.w, r.x + r.w) - Math.max(p.x, r.x));
          const oy = Math.max(0, Math.min(p.y + p.h, r.y + r.h) - Math.max(p.y, r.y));
          worst = Math.max(worst, ox * oy);
        }
      }
      expect(worst).toBeLessThan(1e-6);
    });
  }
});
