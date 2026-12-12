import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Fixed hero asset paths: replacing these files needs no code change. */
export const HERO_PHOTO = '/hero/photo.png';
export const HERO_ALT = '/hero/alt.png';
/** Main photo in the light theme (swapped in by src/lib/hero-photo.ts). */
export const HERO_PHOTO_LIGHT = '/hero/photo-light.png';

/**
 * Responsive copies made from the PNGs by scripts/hero-images.mjs (before every build and dev
 * run) into public/hero/generated/. Build-time only (reads the file system).
 */
export const HERO_WIDTHS = [480, 800] as const;
/** The hero frame: min(92vw, 26rem) (hero.css `.ribbon`). */
export const HERO_SIZES = '(max-width: 767px) 92vw, 26rem';

export type HeroName = 'photo' | 'alt' | 'photo-light';
export interface HeroSource {
  type: 'image/avif' | 'image/webp';
  srcset: string;
}
export interface HeroImage {
  /** PNG fallback (the owner's file). */
  src: string;
  /** Best format first; only formats whose every width was generated. Empty: PNG only. */
  sources: HeroSource[];
  sizes: string;
}

const FORMATS = [
  ['avif', 'image/avif'],
  ['webp', 'image/webp'],
] as const;

const SRC: Record<HeroName, string> = { photo: HERO_PHOTO, alt: HERO_ALT, 'photo-light': HERO_PHOTO_LIGHT };

const generated = (name: HeroName, w: number, ext: string) => `/hero/generated/${name}-${w}.${ext}`;
const exists = (url: string) => existsSync(join(process.cwd(), 'public', url));

export function heroImage(name: HeroName): HeroImage {
  const sources: HeroSource[] = [];
  for (const [ext, type] of FORMATS) {
    const urls = HERO_WIDTHS.map((w) => generated(name, w, ext));
    if (urls.every(exists)) sources.push({ type, srcset: urls.map((u, i) => `${u} ${HERO_WIDTHS[i]}w`).join(', ') });
  }
  return { src: SRC[name], sources, sizes: HERO_SIZES };
}

/** One small copy for thumbnails (WebP 480 when generated, else the PNG). */
export function heroThumb(name: HeroName): string {
  const url = generated(name, HERO_WIDTHS[0], 'webp');
  return exists(url) ? url : SRC[name];
}
