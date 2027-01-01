import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import cv from '../../src/data/cv.json';

const root = path.resolve(__dirname, '../..');
const content = (file: string) => fs.readFileSync(path.join(root, 'src/content', file), 'utf8');

describe.each(['id', 'en'] as const)('CV %s', (locale) => {
  const c = cv[locale];

  it('has a generated one-page PDF', () => {
    const pdf = fs.readFileSync(path.join(root, 'public/cv', c.file), 'latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
  });

  it('only quotes numbers that the case study states', () => {
    for (const p of c.projects) {
      const source = content(`projects/${p.slug}.${locale}.md`);
      const numbers = p.bullets.join(' ').match(/\d+(?:[.,]\d+)*/g) ?? [];
      for (const n of numbers) expect(source, `${p.slug}: ${n}`).toContain(n);
    }
  });

  it('only lists certificates that are on the site', () => {
    for (const x of c.certificates) {
      const year = JSON.parse(content(`certificates/${x.slug}.${locale}.json`)).date.slice(0, 4);
      expect(x.date).toContain(year);
    }
  });
});

it('ID and EN list the same projects and certificates', () => {
  const slugs = (l: 'id' | 'en') => [...cv[l].projects, ...cv[l].web, ...cv[l].certificates].map((x) => x.slug);
  expect(slugs('en')).toEqual(slugs('id'));
});
