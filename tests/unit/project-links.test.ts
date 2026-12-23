import { describe, expect, it } from 'vitest';
import { isOwnPage, localizeLive, projectLinks } from '../../src/lib/project-links';

const own = 'https://alfadiaz.vercel.app/gempa/';
const app = 'https://x.streamlit.app/';

describe('tautan proyek', () => {
  it('mengarahkan halaman sendiri ke bahasa yang sesuai', () => {
    expect(localizeLive(own, 'id')).toBe(own);
    expect(localizeLive(own, 'en')).toBe('https://alfadiaz.vercel.app/en/gempa/');
    expect(localizeLive(app, 'en')).toBe(app);
  });
  it('mengenali halaman sendiri dari host, bukan dari potongan teks', () => {
    expect(isOwnPage(own)).toBe(true);
    expect(isOwnPage(app)).toBe(false);
    expect(isOwnPage('https://example.com/?u=alfadiaz.vercel.app')).toBe(false);
  });
  it('halaman sendiri dibuka di situs yang sedang dilihat, dengan labelnya sendiri', () => {
    const repo = 'https://github.com/x/y';
    expect(projectLinks({ repo, live: own }, 'id')).toEqual([
      { key: 'live', href: '/gempa/', label: 'Buka ceritanya', external: false },
      { key: 'repo', href: repo, label: 'Repositori', external: true },
    ]);
    expect(projectLinks({ live: own }, 'en')).toEqual([{ key: 'live', href: '/en/gempa/', label: 'Open the story', external: false }]);
    expect(projectLinks({ live: app }, 'en')).toEqual([{ key: 'live', href: app, label: 'Live dashboard', external: true }]);
    expect(projectLinks({}, 'id')).toEqual([]);
  });
});
