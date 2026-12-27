import { existsSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';

const DIR = '/projects/';

/** Display widths of the project pictures (work.css, sections.css), for `sizes`. */
export const PROJECT_SIZES = {
  card: '(max-width: 767px) calc(100vw - 3.5rem), (max-width: 1023px) calc(100vw - 6rem), 36rem',
  /** On wide screens the picture fills a tall box, so it is drawn wider than the box itself. */
  featured: '(max-width: 767px) calc(100vw - 3.5rem), (max-width: 1023px) calc(100vw - 6rem), 60rem',
  case: '(max-width: 767px) calc(100vw - 2.5rem), 72rem',
  thumb: '10rem',
} as const;

type Manifest = Record<string, { width: number; widths: number[] }>;

/**
 * The files to pick from for a project picture, smallest first: its WebP copies, and the original where
 * no copy is lighter at full width. Build time only; empty when no copies were made.
 */
export function projectCopies(src: string, publicDir = join(process.cwd(), 'public')): { url: string; width: number }[] {
  const path = join(publicDir, DIR, 'generated/manifest.json');
  if (!src.startsWith(DIR) || !existsSync(path)) return [];
  const file = src.slice(DIR.length);
  const made = (JSON.parse(readFileSync(path, 'utf8')) as Manifest)[file];
  if (!made?.widths.length) return [];
  const copies = made.widths.map((width) => ({ url: `${DIR}generated/${parse(file).name}-${width}.webp`, width }));
  return made.widths.includes(made.width) ? copies : [...copies, { url: src, width: made.width }];
}

/** `srcset` + `sizes` for an `<img>` whose `src` stays the original. */
export function projectSrcset(src: string, use: keyof typeof PROJECT_SIZES): { srcset?: string; sizes?: string } {
  const copies = projectCopies(src);
  if (!copies.length) return {};
  return { srcset: copies.map((c) => `${c.url} ${c.width}w`).join(', '), sizes: PROJECT_SIZES[use] };
}

/** The smallest copy, for tiny thumbnails (the original when there is none). */
export const projectThumb = (src: string): string => projectCopies(src)[0]?.url ?? src;
