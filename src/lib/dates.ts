import type { Locale } from './content';

/** Matches "YYYY-MM" with a real month (01–12). */
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Static short month names, so server and client render the same text on any runtime/ICU build. */
const MONTHS: Record<Locale, readonly string[]> = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** "2025-08" (or "2025-08-14") -> "Aug 2025" / "Agu 2025"; anything else is returned unchanged. */
export function formatMonth(value: string, locale: Locale): string {
  const m = /^(\d{4})-(0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?$/.exec(value);
  if (!m) return value;
  return `${MONTHS[locale][Number(m[2]) - 1]} ${m[1]}`;
}

export function formatRange(start: string, end: string | undefined, locale: Locale, presentLabel: string): string {
  return `${formatMonth(start, locale)} – ${end ? formatMonth(end, locale) : presentLabel}`;
}
