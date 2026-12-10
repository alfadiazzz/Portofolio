import type { Locale } from './content';

/** "2025-08" (or "2025-08-14") -> "Aug 2025" / "Agu 2025"; anything else is returned unchanged. */
export function formatMonth(value: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value);
  if (!m) return value;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(d)
    .replace(/\./g, '');
}

export function formatRange(start: string, end: string | undefined, locale: Locale, presentLabel: string): string {
  return `${formatMonth(start, locale)} – ${end ? formatMonth(end, locale) : presentLabel}`;
}
