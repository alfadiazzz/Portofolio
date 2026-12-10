import { describe, expect, it } from 'vitest';
import { strings, t } from '../../src/i18n/strings';
import { splitEmphasis, switchLocalePath } from '../../src/lib/i18n';
import { SECTION_ORDER } from '../../src/lib/content';

describe('strings', () => {
  it('id and en have identical non-empty keys', () => {
    expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.id).sort());
    for (const loc of ['id', 'en'] as const)
      for (const [k, v] of Object.entries(strings[loc])) expect(v, `${loc}.${k}`).not.toBe('');
  });
  it('has a nav label for every section', () => {
    for (const s of SECTION_ORDER) expect(strings.id).toHaveProperty(`nav.${s}`);
  });
  it('t() looks up by locale', () => {
    expect(t('en', 'heading.contact')).toBe('Start a *conversation*');
    expect(t('id', 'heading.contact')).toBe('Mulai *percakapan*');
    expect(t('en', 'marquee')).toBe('BUILDING THE FUTURE');
  });
});

describe('hero strings', () => {
  it('has bullets, CTA and full name in both locales', () => {
    expect(t('id', 'hero.fullname')).toBe('Muhammad Syahrial Alfadiaz');
    expect(t('en', 'hero.fullname')).toBe('Muhammad Syahrial Alfadiaz');
    expect(t('id', 'hero.role')).toBe('Data Analyst · Malang');
    expect(t('id', 'hero.study')).toBe('Pendidikan TI, Filkom UB');
    expect(t('en', 'hero.study')).toBe('IT Education, Filkom UB');
    expect(t('en', 'hero.stack')).toBe('Python · SQL · Streamlit');
    expect(t('id', 'hero.cta')).toBe('Lihat karya');
    expect(t('en', 'hero.cta')).toBe('See work');
  });
});

describe('splitEmphasis', () => {
  it('splits asterisk-marked parts', () => {
    expect(splitEmphasis('Featured *case studies*')).toEqual([
      { text: 'Featured ', em: false },
      { text: 'case studies', em: true },
    ]);
    expect(splitEmphasis('Tools & *tech* I build')).toEqual([
      { text: 'Tools & ', em: false },
      { text: 'tech', em: true },
      { text: ' I build', em: false },
    ]);
  });
  it('handles plain text and empty', () => {
    expect(splitEmphasis('plain')).toEqual([{ text: 'plain', em: false }]);
    expect(splitEmphasis('')).toEqual([]);
  });
});

describe('switchLocalePath', () => {
  it.each([
    ['/', 'en', '/en/'],
    ['/', 'id', '/'],
    ['/en', 'id', '/'],
    ['/en/', 'id', '/'],
    ['/en', 'en', '/en/'],
    ['/en/', 'en', '/en/'],
    ['/projects/olist/', 'en', '/en/projects/olist/'],
    ['/projects/olist', 'en', '/en/projects/olist'],
    ['/en/projects/olist/', 'id', '/projects/olist/'],
    ['/en/projects/olist', 'id', '/projects/olist'],
    ['/projects/olist/#temuan', 'en', '/en/projects/olist/#temuan'],
    ['/en/#work', 'id', '/#work'],
    ['/#work', 'en', '/en/#work'],
    ['/en?x=1', 'id', '/?x=1'],
    ['/?x=1#a', 'en', '/en/?x=1#a'],
    ['/en/projects/a/?x=1#b', 'id', '/projects/a/?x=1#b'],
    ['/english/', 'en', '/en/english/'],
  ] as const)('%s -> %s = %s', (path, to, expected) => {
    expect(switchLocalePath(path, to)).toBe(expected);
  });
});

describe('edge cases', () => {
  it('keeps an unmatched * literal', () => {
    expect(splitEmphasis('5 * 3')).toEqual([{ text: '5 * 3', em: false }]);
    expect(splitEmphasis('a *b* c*')).toEqual([
      { text: 'a ', em: false },
      { text: 'b', em: true },
      { text: ' c*', em: false },
    ]);
  });
  it('collapses repeated slashes', () => {
    expect(switchLocalePath('//en/', 'id')).toBe('/');
    expect(switchLocalePath('//projects//x/', 'en')).toBe('/en/projects/x/');
  });
});
