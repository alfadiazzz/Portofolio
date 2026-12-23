import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import { energy, parseQuakes, storyStats, type QuakeFile } from '../../src/lib/gempa/data';

const { story, cloud } = parseQuakes(JSON.parse(readFileSync('public/gempa/quakes.json', 'utf8')) as QuakeFile);
const { count, topShare, top, deepest } = storyStats(story);
const total = story.reduce((sum, q) => sum + energy(q.m), 0);
const others = total - energy(top.m);
const largest = [...story].sort((a, b) => b.m - a.m);
const shareIf = (m: number) => energy(m) / (energy(m) + others);

describe.each(['id', 'en'] as const)('studi kasus gempa (%s)', (locale) => {
  const { data, content } = matter(readFileSync(`src/content/projects/gempa.${locale}.md`, 'utf8'));
  const num = (n: number, digits = 0) => n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const pct = (n: number, digits = 0) => `${num(n * 100, digits)}%`;
  const shallow = story.filter((q) => q.d < 70).length;
  const deep = story.filter((q) => q.d >= 300).length;

  it('temuan di kartu cocok dengan data', () => {
    expect(data.findings.map((f: { value: string }) => f.value)).toEqual([pct(topShare), `${num(deepest.d)} km`, num(count)]);
    expect(data.title).toContain(pct(topShare));
  });
  it('angka di badan cocok dengan data', () => {
    const facts = [
      pct(topShare, 1),
      pct(energy(largest[1]!.m) / total, 1),
      pct(energy(largest[2]!.m) / total, 1),
      pct(largest.slice(0, 3).reduce((s, q) => s + energy(q.m), 0) / total, 1),
      pct(shareIf(top.m - 0.1)),
      pct(shareIf(top.m + 0.1)),
      num(cloud.length + story.length),
      `${shallow} `,
      pct(shallow / count),
      `${deep} `,
      `${num(deepest.d)} km`,
      `M&nbsp;${num(deepest.m, 1)}`,
      num(energy(1), 1),
    ];
    for (const fact of facts) expect(content, fact).toContain(fact);
    // Phones draw fewer background dots (see `light` in the director).
    expect(content).toContain(locale === 'en' ? `(${num(6, 1)} and above on phones)` : `(${num(6, 1)} ke atas di HP)`);
    // "About a fifth" sit at exactly the two default depths.
    expect(story.filter((q) => q.d === 10 || q.d === 33).length / count).toBeCloseTo(0.2, 1);
  });
});
