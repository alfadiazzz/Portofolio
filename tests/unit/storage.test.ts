import { afterEach, describe, expect, it, vi } from 'vitest';
import { safeGet, safeSet } from '../../src/lib/storage';

describe('storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('safeGet returns null and safeSet falls back to memory when storage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    vi.stubGlobal('localStorage', broken);
    vi.stubGlobal('sessionStorage', broken);
    expect(safeGet('local', 'theme')).toBeNull();
    expect(() => safeSet('local', 'theme', 'light')).not.toThrow();
    expect(safeGet('local', 'theme')).toBe('light');
    safeSet('session', 'intro-seen', '1');
    expect(safeGet('session', 'intro-seen')).toBe('1');
  });

  it('works without any storage global', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(safeGet('local', 'x')).toBeNull();
  });
});
