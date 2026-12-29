import type { Locale } from './i18n';

export function formatNumber(v: number, locale: Locale, digits = 0): string {
  return v.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace('-', '−');
}
export const percent = (v: number, locale: Locale, digits = 1) => `${formatNumber(v * 100, locale, digits)}%`;
