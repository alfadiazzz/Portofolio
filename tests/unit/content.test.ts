import { describe, expect, it } from 'vitest';
import { byLocale, sortProjects, visibleSections } from '../../src/lib/content';

describe('sortProjects', () => {
  it('puts data first, featured first within kind, then order ascending', () => {
    const web = { kind: 'web', featured: false, order: 1 } as const;
    const data = { kind: 'data', featured: false, order: 2 } as const;
    const dataFeatured = { kind: 'data', featured: true, order: 3 } as const;
    expect(sortProjects([web, data, dataFeatured])).toEqual([dataFeatured, data, web]);
  });
});

describe('visibleSections', () => {
  it('drops empty sections but always keeps contact', () => {
    expect(
      visibleSections({
        work: 2, stack: 5, expertise: 3, highlights: 3, about: 1,
        experience: 0, events: 0, certificates: 0, testimonials: 0, contact: 0,
      }),
    ).toEqual(['work', 'stack', 'expertise', 'highlights', 'about', 'contact']);
  });
});

describe('byLocale', () => {
  it('keeps only entries of the given locale', () => {
    const entries = [
      { data: { locale: 'id' as const, n: 1 } },
      { data: { locale: 'en' as const, n: 2 } },
    ];
    expect(byLocale(entries, 'en')).toEqual([entries[1]]);
  });
});
