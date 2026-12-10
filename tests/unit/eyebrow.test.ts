import { describe, expect, it } from 'vitest';
import { eyebrow } from '../../src/lib/eyebrow';

describe('eyebrow', () => {
  it('pads the index and upper-cases the label', () => {
    expect(eyebrow(2, 'Stack')).toBe('02 · STACK');
    expect(eyebrow(10, 'Kontak')).toBe('10 · KONTAK');
  });
});
