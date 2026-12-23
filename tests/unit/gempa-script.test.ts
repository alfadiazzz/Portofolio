import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('skrip data menolak menulis bila katalognya kosong', () => {
  // The script writes next to itself, so a copy keeps the real data file out of reach.
  const dir = mkdtempSync(join(tmpdir(), 'gempa-'));
  try {
    mkdirSync(join(dir, 'scripts'));
    copyFileSync('scripts/gempa-data.mjs', join(dir, 'scripts/gempa-data.mjs'));
    writeFileSync(join(dir, 'empty.geojson'), JSON.stringify({ features: [] }));
    const run = spawnSync(process.execPath, ['scripts/gempa-data.mjs', 'empty.geojson'], { cwd: dir, encoding: 'utf8' });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('no earthquakes');
    expect(existsSync(join(dir, 'public/gempa/quakes.json'))).toBe(false);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
