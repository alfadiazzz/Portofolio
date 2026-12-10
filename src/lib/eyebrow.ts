/** Section eyebrow text, e.g. eyebrow(2, 'Stack') → "02 · STACK". */
export function eyebrow(index: number, label: string): string {
  return `${String(index).padStart(2, '0')} · ${label.toUpperCase()}`;
}
