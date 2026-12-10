export type Locale = 'id' | 'en';

export const SECTION_ORDER = [
  'work',
  'stack',
  'expertise',
  'highlights',
  'about',
  'experience',
  'events',
  'certificates',
  'testimonials',
  'contact',
] as const;

export type SectionId = (typeof SECTION_ORDER)[number];

/** Data projects first; within a kind, featured first, then `order` ascending. */
export function sortProjects<T extends { kind: string; featured: boolean; order: number }>(
  items: T[],
): T[] {
  const kindRank = (k: string) => (k === 'data' ? 0 : 1);
  return [...items].sort(
    (a, b) =>
      kindRank(a.kind) - kindRank(b.kind) ||
      Number(b.featured) - Number(a.featured) ||
      a.order - b.order,
  );
}

/** Section ids in page order, omitting empty ones; `contact` is always kept. */
export function visibleSections(counts: Record<SectionId, number>): SectionId[] {
  return SECTION_ORDER.filter((id) => id === 'contact' || counts[id] > 0);
}

export function byLocale<T extends { data: { locale: Locale } }>(entries: T[], locale: Locale): T[] {
  return entries.filter((e) => e.data.locale === locale);
}
