import { switchLocalePath, t, type Locale } from './i18n';

const OWN_HOST = 'alfadiaz.vercel.app';

/** A project whose "live" page is part of this site rather than an app hosted elsewhere. */
export function isOwnPage(url: string): boolean {
  return new URL(url).host === OWN_HOST;
}

/** Content files share one link per project; pages of this site also exist per language. */
export function localizeLive(url: string, locale: Locale): string {
  if (!isOwnPage(url)) return url;
  const u = new URL(url);
  u.pathname = switchLocalePath(u.pathname, locale);
  return u.href;
}

const KEYS = ['live', 'repo', 'notebook'] as const;

/** The links a project shows, in order, with their labels. */
export function projectLinks(links: Partial<Record<(typeof KEYS)[number], string>>, locale: Locale) {
  return KEYS.flatMap((key) => {
    const url = links[key];
    if (!url) return [];
    if (key !== 'live' || !isOwnPage(url)) return [{ key, href: url, label: t(locale, `project.${key}`), external: true }];
    // Without the host, so a preview deployment links to its own copy of the page.
    return [{ key, href: new URL(localizeLive(url, locale)).pathname, label: t(locale, 'project.story'), external: false }];
  });
}
