import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseQuakes, storyStats, type QuakeFile } from '../../lib/gempa/data';

// Build time only: read from disk, since Vite does not allow importing files from public/.
const file = JSON.parse(readFileSync(join(process.cwd(), 'public/gempa/quakes.json'), 'utf8')) as QuakeFile;

export const { story } = parseQuakes(file);
export const stats = storyStats(story);
