import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectCopies } from '../../src/lib/project-image';

const dir = mkdtempSync(join(tmpdir(), 'project-image-'));
mkdirSync(join(dir, 'projects/generated'), { recursive: true });
writeFileSync(
  join(dir, 'projects/generated/manifest.json'),
  JSON.stringify({
    'a.png': { hash: 'x', width: 1400, widths: [320, 640, 1400] },
    'b.webp': { hash: 'x', width: 1600, widths: [320, 640] },
  }),
);

describe('projectCopies', () => {
  it('lists the copies, smallest first', () => {
    expect(projectCopies('/projects/a.png', dir).map((c) => c.width)).toEqual([320, 640, 1400]);
    expect(projectCopies('/projects/a.png', dir)[0]!.url).toBe('/projects/generated/a-320.webp');
  });

  it('ends with the original when no copy at full width is lighter', () => {
    expect(projectCopies('/projects/b.webp', dir).at(-1)).toEqual({ url: '/projects/b.webp', width: 1600 });
  });

  it('is empty for a picture without copies or outside /projects/', () => {
    expect(projectCopies('/projects/new.png', dir)).toEqual([]);
    expect(projectCopies('/about/card.jpg', dir)).toEqual([]);
    expect(projectCopies('/projects/a.png', join(dir, 'nowhere'))).toEqual([]);
  });
});
