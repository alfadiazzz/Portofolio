export { strings, t } from '../i18n/strings';
export type { StringKey, Locale } from '../i18n/strings';

/** Split a string with *asterisk-marked* emphasis into renderable parts. */
export function splitEmphasis(s: string): { text: string; em: boolean }[] {
  return s
    .split('*')
    .map((text, i) => ({ text, em: i % 2 === 1 }))
    .filter((p) => p.text !== '');
}

/** Map a path (optionally with ?query / #hash) to its equivalent in the other locale. */
export function switchLocalePath(path: string, to: 'id' | 'en'): string {
  const m = /^([^?#]*)(.*)$/.exec(path)!;
  const pathname = m[1] || '/';
  const rest = m[2];
  const stripped =
    pathname === '/en' ? '/' : pathname.startsWith('/en/') ? pathname.slice(3) : pathname;
  if (to === 'id') return stripped + rest;
  return (stripped === '/' ? '/en/' : '/en' + stripped) + rest;
}
