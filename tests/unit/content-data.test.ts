import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const root = path.resolve(__dirname, '../..');
const contentDir = (name: string) => path.join(root, 'src/content', name);

type Entry = { file: string; slug: string; locale: string; data: Record<string, any>; body: string };

function load(name: string): Entry[] {
  const dir = contentDir(name);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /\.(md|json)$/.test(f)).map((file) => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8');
    const m = file.match(/^(.+)\.(id|en)\.(md|json)$/);
    if (!m) throw new Error(`bad file name ${name}/${file}`);
    if (m[3] === 'json') return { file, slug: m[1], locale: m[2], data: JSON.parse(raw), body: '' };
    const parsed = matter(raw);
    return { file, slug: m[1], locale: m[2], data: parsed.data, body: parsed.content };
  });
}

const projects = load('projects');
const expertise = load('expertise');
const about = load('about');
const tech = load('tech');

const PROJECT_SLUGS = [
  'olist-ecommerce-analytics', 'eda-ipm-kemiskinan-ump', 'pinjamlab', 'logikaku',
  'kantor-ai', 'aplikasi-kasir', 'perpustakaan',
];
const DEFERRED = ['golaundry', 'washpoint', 'kelompok-8-didiaz', 'didiaz', 'apologize-letter'];

const slugsOf = (es: Entry[], locale: string) => es.filter((e) => e.locale === locale).map((e) => e.slug).sort();

describe('content files', () => {
  it.each([['projects', projects], ['expertise', expertise], ['about', about], ['tech', tech]] as const)(
    '%s: slug and locale fields match the file name',
    (_n, entries) => {
      expect(entries.length).toBeGreaterThan(0);
      for (const e of entries) {
        expect(e.data.slug, e.file).toBe(e.slug);
        expect(e.data.locale, e.file).toBe(e.locale);
      }
    },
  );

  it.each([['projects', projects], ['expertise', expertise], ['about', about], ['tech', tech]] as const)(
    '%s: same slugs in id and en',
    (_n, entries) => {
      expect(slugsOf(entries, 'id')).toEqual(slugsOf(entries, 'en'));
    },
  );

  it('has all seven projects in both locales', () => {
    expect(slugsOf(projects, 'id')).toEqual([...PROJECT_SLUGS].sort());
    expect(slugsOf(projects, 'en')).toEqual([...PROJECT_SLUGS].sort());
  });

  it('has no deferred project', () => {
    for (const e of projects) expect(DEFERRED).not.toContain(e.slug);
  });

  it('has exactly one featured project: olist-ecommerce-analytics (per locale)', () => {
    for (const loc of ['id', 'en']) {
      const f = projects.filter((p) => p.locale === loc && p.data.featured === true);
      expect(f.map((p) => p.slug)).toEqual(['olist-ecommerce-analytics']);
    }
  });

  it('marks the two data projects as kind data and perpustakaan as group', () => {
    for (const p of projects) {
      const isData = ['olist-ecommerce-analytics', 'eda-ipm-kemiskinan-ump'].includes(p.slug);
      expect(p.data.kind === 'data', p.file).toBe(isData);
      expect(p.data.group, p.file).toBe(p.slug === 'perpustakaan');
    }
  });

  it('every project image exists under public/', () => {
    for (const p of projects) {
      expect(p.data.image, p.file).toMatch(/^\/projects\//);
      expect(fs.existsSync(path.join(root, 'public', p.data.image)), `${p.file}: ${p.data.image}`).toBe(true);
    }
  });

  it('hero placeholders exist', () => {
    expect(fs.existsSync(path.join(root, 'public/hero/photo.png'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/hero/alt.png'))).toBe(true);
  });

  it('has exactly the five expertise drafts, all draft, linking real projects', () => {
    expect(expertise.length).toBe(10);
    for (const e of expertise) {
      expect(e.data.draft, e.file).toBe(true);
      expect(e.data.projects.length, e.file).toBeGreaterThan(0);
      for (const s of e.data.projects) expect(PROJECT_SLUGS, `${e.file} -> ${s}`).toContain(s);
    }
    expect(slugsOf(expertise, 'id')).toEqual([
      'data-cleaning-eda', 'data-visualization', 'machine-learning', 'sql-analytics', 'web-development',
    ]);
  });

  it('about main exists and is a draft', () => {
    expect(slugsOf(about, 'id')).toEqual(['main']);
    for (const a of about) expect(a.data.draft).toBe(true);
  });

  it('data projects have findings and a case study body with a links section', () => {
    for (const p of projects.filter((p) => p.data.kind === 'data')) {
      expect(p.data.findings.length, p.file).toBeGreaterThanOrEqual(3);
      expect(p.data.links.live, p.file).toMatch(/^https:\/\//);
      expect(p.body.length, p.file).toBeGreaterThan(400);
    }
  });

  it('verified numbers appear with locale formatting', () => {
    const find = (slug: string, loc: string) => JSON.stringify(projects.find((p) => p.slug === slug && p.locale === loc)!.data.findings);
    expect(find('olist-ecommerce-analytics', 'id')).toContain('3,0%');
    expect(find('olist-ecommerce-analytics', 'en')).toContain('3.0%');
    expect(find('eda-ipm-kemiskinan-ump', 'id')).toContain('−0,68');
    expect(find('eda-ipm-kemiskinan-ump', 'en')).toContain('−0.68');
  });

  it('tech entries have an icon slug and a note', () => {
    for (const t of tech) {
      expect(t.data.icon, t.file).toMatch(/^[a-z0-9-]+$/);
      expect(t.data.note.length, t.file).toBeGreaterThan(0);
    }
  });
});
