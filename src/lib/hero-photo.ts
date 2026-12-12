import type { Theme } from './theme';

interface PhotoSet {
  src: string;
  sources: { type: string; srcset: string }[];
}

function photoParts(theme: Theme): { img: HTMLImageElement; pic: HTMLElement; set: PhotoSet } | null {
  const img = document.querySelector<HTMLImageElement>('img[data-hero-photo]');
  const pic = img?.parentElement;
  const raw = pic?.getAttribute(theme === 'light' ? 'data-photo-light' : 'data-photo-dark');
  if (!img || !pic || !raw) return null;
  try {
    return { img, pic, set: JSON.parse(raw) as PhotoSet };
  } catch {
    return null;
  }
}

/**
 * Show the hero portrait for `theme` (the light theme has its own photo). Resolves once the new
 * image is decoded, so a theme transition can wait for it before capturing the new page.
 * Pages without the hero, or a hero without a light photo, are left alone.
 */
export function syncHeroPhoto(theme: Theme): Promise<void> {
  const parts = photoParts(theme);
  if (!parts) return Promise.resolve();
  const { img, pic, set } = parts;
  const shown = pic.getAttribute('data-photo-theme') ?? 'dark';
  if (shown === theme) return Promise.resolve();
  pic.setAttribute('data-photo-theme', theme);
  pic.querySelectorAll('source').forEach((s) => {
    const m = set.sources.find((x) => x.type === s.type);
    s.srcset = m ? m.srcset : set.src;
  });
  img.src = set.src;
  return img.decode().catch(() => undefined);
}

/** Warm the cache with the other theme's portrait, so a switch shows it at once. */
export function prefetchHeroPhoto(theme: Theme): void {
  const parts = photoParts(theme);
  if (!parts) return;
  const pic = parts.pic.cloneNode(true) as HTMLElement;
  const img = pic.querySelector('img');
  if (!img) return;
  img.removeAttribute('data-hero-photo');
  img.loading = 'eager';
  pic.querySelectorAll('source').forEach((s) => {
    const m = parts.set.sources.find((x) => x.type === s.type);
    s.srcset = m ? m.srcset : parts.set.src;
  });
  img.src = parts.set.src;
  img.decode().catch(() => undefined);
}
