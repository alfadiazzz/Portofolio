import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sceneAt } from '../../src/components/gempa/director';
import { calmAt, progressRange, SCENES, sceneIdAt, shakeGain, textAt, type Mark, type SceneId } from '../../src/components/gempa/timeline';
import { createTremor } from '../../src/components/gempa/tremor';
import { KEYS } from '../../src/lib/gempa/camera';
import { parseQuakes, storyStats, type QuakeFile } from '../../src/lib/gempa/data';

const { story } = parseQuakes(JSON.parse(readFileSync('public/gempa/quakes.json', 'utf8')) as QuakeFile);
const at = (o: Partial<Record<SceneId, number>>, kind: 'desktop' | 'phone' = 'desktop') =>
  sceneAt({ hero: 0, aceh: 0, map: 0, tilt: 0, dive: 0, energy: 0, ...o }, kind);

// Screen heights from the plan, laid out on a 1000 px viewport.
const V = 1000;
const marks = (() => {
  let top = 0;
  const lengths = { hero: 1, aceh: 1.3, map: 1.6, tilt: 1.4, dive: 1.6, energy: 1.3 };
  return Object.fromEntries(
    SCENES.map((id) => {
      const mark = { top, hold: top + (lengths[id] - 1) * V };
      top += lengths[id] * V;
      return [id, mark];
    }),
  ) as Record<SceneId, Mark>;
})();
const END = 8200;
const progressAt = (y: number) =>
  Object.fromEntries(
    SCENES.map((id) => {
      const [a, b] = progressRange(id, marks[id], V);
      return [id, Math.min(1, Math.max(0, (y - a) / (b - a)))];
    }),
  ) as Record<SceneId, number>;

describe('sceneAt', () => {
  it('memetakan scroll ke adegan', () => {
    expect(at({ hero: 0.5 })).toMatchObject({ field: 1, scene: 0, fall: 0 });
    expect(at({ hero: 1, aceh: 0.5 }).ember).toBeLessThan(at({ hero: 0.5 }).ember);
    expect(at({ hero: 1, aceh: 1, map: 0 }).year).toBe(1970);
    expect(at({ hero: 1, aceh: 1, map: 1 })).toMatchObject({ scene: 1, year: 2027, fall: 0, cam: KEYS.desktop.map });
    expect(at({ hero: 1, aceh: 1, map: 1, tilt: 1 })).toMatchObject({ fall: 1, cam: KEYS.desktop.tilt });
    expect(at({ hero: 1, aceh: 1, map: 1, tilt: 1, dive: 1 }).cam).toEqual(KEYS.desktop.dive);
    expect(at({ hero: 1, aceh: 1, map: 1, tilt: 1, dive: 1 }, 'phone').cam).toEqual(KEYS.phone.dive);
    expect(at({ hero: 1, aceh: 1, map: 1, tilt: 1, dive: 1, energy: 1 })).toMatchObject({ energy: 1, scene: 1, year: 2027 });
  });

  it('hitungan gempa sudah lengkap sebelum teks peta pergi', () => {
    expect(sceneAt(progressAt(marks.map.hold - 0.1 * V), 'desktop').year).toBe(2027);
  });

  it('tidak pernah melompat di sepanjang cerita', () => {
    for (const kind of ['desktop', 'phone'] as const) {
      let last = sceneAt(progressAt(0), kind);
      for (let y = 5; y <= END; y += 5) {
        const now = sceneAt(progressAt(y), kind);
        for (const key of ['field', 'ember', 'scene', 'fall', 'energy'] as const)
          expect(Math.abs(now[key] - last[key]), `${key} di ${y}`).toBeLessThan(0.04);
        expect(Math.abs(now.year - last.year)).toBeLessThan(1);
        for (const key of ['lon', 'lat', 'pitch', 'yaw', 'dist'] as const)
          expect(Math.abs(now.cam[key] - last.cam[key]), `kamera ${key} di ${y}`).toBeLessThan(1);
        last = now;
      }
    }
  });
});

describe('pergantian teks', () => {
  it('tidak pernah ada dua teks sekaligus, dan tiap teks punya waktu penuh', () => {
    const full = Object.fromEntries(SCENES.map((id) => [id, 0]));
    for (let y = 0; y <= END; y += 5) {
      const shown = SCENES.filter((id) => textAt(id, y, marks[id], V) > 0);
      expect(shown.length, `${shown} di ${y}`).toBeLessThanOrEqual(1);
      for (const id of SCENES) if (textAt(id, y, marks[id], V) === 1) full[id] += 5;
    }
    expect(textAt('hero', 0, marks.hero, V)).toBe(1);
    for (const id of SCENES.slice(1)) expect(full[id], id).toBeGreaterThanOrEqual(300);
  });

  it('layar 2004 diam total selama teksnya terbaca', () => {
    let first: ReturnType<typeof sceneAt> | undefined;
    for (let y = 0; y <= END; y += 5) {
      if (sceneIdAt(y, marks, V) !== 'hero') expect(shakeGain(progressAt(y))).toBe(0);
      if (textAt('aceh', y, marks.aceh, V) < 1) continue;
      expect(calmAt(progressAt(y))).toBe(1);
      first ??= sceneAt(progressAt(y), 'desktop');
      expect(sceneAt(progressAt(y), 'desktop')).toEqual(first);
    }
    expect(first).toBeDefined();
    expect(calmAt(progressAt(0))).toBe(0);
    expect(calmAt(progressAt(marks.map.top))).toBe(0);
  });
});

describe('pemutar getaran', () => {
  const top = storyStats(story).top;
  const run = (t: ReturnType<typeof createTremor>, seconds: number) => {
    for (let i = 0; i < seconds * 100; i++) t.step(0.01);
  };
  it('mulai dari gempa pertama, lalu berurutan; gempa besar mendapat waktu lebih lama', () => {
    const t = createTremor(story);
    for (const q of story.slice(0, story.indexOf(top) + 2)) {
      expect(t.quake).toBe(q);
      let steps = 0;
      for (; t.quake === q; steps++) t.step(0.01);
      expect(Math.abs(steps - (q.m >= 8 ? 260 : 75))).toBeLessThanOrEqual(1);
    }
  });
  it('tombol mengguncang kuat tanpa mengubah gempa yang sedang lewat', () => {
    const t = createTremor(story);
    const plain = createTremor(story);
    for (const each of [t, plain]) run(each, 1);
    t.jolt();
    expect(t.quake).toBe(plain.quake);
    let [last, most] = [t.level, 0];
    for (let i = 0; i < 400; i++) {
      t.step(0.01);
      plain.step(0.01);
      expect(t.quake).toBe(plain.quake);
      expect(Math.abs(t.level - last)).toBeLessThan(0.2);
      last = t.level;
      most = Math.max(most, last);
    }
    expect(most).toBeGreaterThan(0.8);
    expect(most).toBeLessThanOrEqual(1.5);
    expect(t.level - plain.level).toBeLessThan(0.02);
  });
  it('getaran meluruh', () => {
    const t = createTremor(story.slice(story.indexOf(top)));
    run(t, 0.2);
    const early = t.level;
    run(t, 1);
    expect(t.level / early).toBeCloseTo(Math.exp(-1.5), 1);
  });
  it('melewati gempa terakhir kembali ke yang pertama', () => {
    const t = createTremor(story.slice(-2));
    run(t, 10);
    expect(story.slice(-2)).toContain(t.quake);
  });
});
