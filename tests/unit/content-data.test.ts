import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import sharp from 'sharp';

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

// Projects are discovered from the folder, so adding or removing a project pair needs no test change.
const PROJECT_SLUGS = slugsOfAll(projects);
const DEFERRED = ['golaundry', 'washpoint', 'kelompok-8-didiaz', 'didiaz', 'apologize-letter'];

function slugsOfAll(es: Entry[]): string[] {
  return [...new Set(es.map((e) => e.slug))].sort();
}
const pair = (slug: string) => ({
  id: projects.find((p) => p.slug === slug && p.locale === 'id')!,
  en: projects.find((p) => p.slug === slug && p.locale === 'en')!,
});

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

  it('every project exists in both locales', () => {
    expect(PROJECT_SLUGS.length).toBeGreaterThan(0);
    expect(slugsOf(projects, 'id')).toEqual(PROJECT_SLUGS);
    expect(slugsOf(projects, 'en')).toEqual(PROJECT_SLUGS);
  });

  it('id and en files of a project agree on the language-neutral fields', () => {
    for (const slug of PROJECT_SLUGS) {
      const { id, en } = pair(slug);
      for (const key of ['kind', 'featured', 'order', 'image', 'card', 'stack', 'group', 'links']) {
        // A picture with a word in it may have an English version, named with `-en`.
        const value = key === 'image' || key === 'card' ? en.data[key]?.replace(/-en(?=\.\w+$)/, '') : en.data[key];
        expect(value, `${slug}: ${key}`).toEqual(id.data[key]);
      }
    }
  });

  it('has no deferred project', () => {
    for (const e of projects) expect(DEFERRED).not.toContain(e.slug);
  });

  it('has at least one featured project, the same in both locales', () => {
    const featured = (loc: string) => projects.filter((p) => p.locale === loc && p.data.featured === true).map((p) => p.slug).sort();
    expect(featured('id').length).toBeGreaterThan(0);
    expect(featured('en')).toEqual(featured('id'));
  });

  it('the shipped data projects are kind data and perpustakaan is a group project', () => {
    for (const p of projects) {
      if (['olist-ecommerce-analytics', 'eda-ipm-kemiskinan-ump'].includes(p.slug)) expect(p.data.kind, p.file).toBe('data');
      if (p.slug === 'perpustakaan') expect(p.data.group, p.file).toBe(true);
    }
  });

  it('case study bodies do not repeat what the page renders from frontmatter', () => {
    for (const p of projects) {
      // question box, links and hero image come from `question`, `links` and `image`
      expect(p.body, p.file).not.toMatch(/^##\s+(Question|Pertanyaan|Links|Tautan)\s*$/m);
      expect(p.body.trimStart(), p.file).not.toMatch(/^!\[/);
    }
  });

  it('every project image exists under public/', () => {
    for (const p of projects) {
      expect(p.data.image, p.file).toMatch(/^\/projects\//);
      expect(fs.existsSync(path.join(root, 'public', p.data.image)), `${p.file}: ${p.data.image}`).toBe(true);
    }
  });

  it('a card image, where a project has one, is a small 16:10 WebP', async () => {
    const cards = [...new Set(projects.flatMap((p) => p.data.card ?? []))];
    expect(cards).toContain('/projects/gempa-card.webp');
    for (const card of cards) {
      const file = path.join(root, 'public', card);
      expect(fs.statSync(file).size, card).toBeLessThanOrEqual(90_000);
      const { width, height, format } = await sharp(file).metadata();
      expect(format).toBe('webp');
      expect(width! / height!).toBeCloseTo(1.6, 2);
    }
  });

  it('hero placeholders exist', () => {
    expect(fs.existsSync(path.join(root, 'public/hero/photo.png'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/hero/alt.png'))).toBe(true);
  });

  it('expertise entries link real projects', () => {
    for (const e of expertise) {
      expect(typeof e.data.draft, e.file).toBe('boolean');
      expect(e.data.projects.length, e.file).toBeGreaterThan(0);
      for (const s of e.data.projects) expect(PROJECT_SLUGS, `${e.file} -> ${s}`).toContain(s);
    }
  });

  it('every data and web project is linked from an expertise entry', () => {
    for (const locale of ['id', 'en']) {
      const linked = new Set(expertise.filter((e) => e.locale === locale).flatMap((e) => e.data.projects));
      for (const p of projects.filter((p) => p.locale === locale && p.data.kind !== 'other')) expect([...linked], p.file).toContain(p.slug);
    }
  });

  it('about main exists and has a draft flag', () => {
    expect(slugsOf(about, 'id')).toEqual(['main']);
    for (const a of about) expect(typeof a.data.draft).toBe('boolean');
  });

  it('data projects have findings, a live page or a notebook to open, and a case study body', () => {
    for (const p of projects.filter((p) => p.data.kind === 'data')) {
      expect(p.data.findings.length, p.file).toBeGreaterThanOrEqual(3);
      expect(p.data.links.live ?? p.data.links.notebook, p.file).toMatch(/^https:\/\//);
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

describe('certificates', () => {
  const certs = load('certificates');
  it('every certificate has id and en entries with matching slug/locale and shared facts', () => {
    expect(certs.length).toBeGreaterThan(0);
    expect(slugsOf(certs, 'id')).toEqual(slugsOf(certs, 'en'));
    for (const c of certs) {
      expect(c.data.slug, c.file).toBe(c.slug);
      expect(c.data.locale, c.file).toBe(c.locale);
      const other = certs.find((o) => o.slug === c.slug && o.locale !== c.locale)!;
      for (const k of ['date', 'image', 'full', 'url', 'featured', 'issuer']) expect(c.data[k], `${c.file} ${k}`).toEqual(other.data[k]);
    }
  });
  it('certificate images exist in public/', () => {
    for (const c of certs) {
      for (const k of ['image', 'full']) {
        if (c.data[k]) expect(fs.existsSync(path.join(root, 'public', c.data[k])), `${c.file} ${k}`).toBe(true);
      }
    }
  });
});
