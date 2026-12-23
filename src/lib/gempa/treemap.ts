import { energy, type Quake } from './data';

export type Box = { q: Quake; x: number; y: number; w: number; h: number };

/** Worst aspect ratio in a row of areas laid along a side of length `side`. */
const worst = (sum: number, max: number, min: number, side: number): number =>
  Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));

/** Box areas are proportional to energy and fill the w x h screen, largest first. */
export function energyBoxes(story: Quake[], w: number, h: number): Box[] {
  const sorted = [...story].sort((a, b) => b.m - a.m);
  const total = sorted.reduce((sum, q) => sum + energy(q.m), 0);
  const areas = sorted.map((q) => (energy(q.m) / total) * w * h);
  const [top, ...rest] = sorted;
  if (!top) return [];

  // The largest quake takes a full edge instead of being squarified, so its share reads at a glance.
  const wide = w > h;
  const first: Box = { q: top, x: 0, y: 0, w: wide ? areas[0]! / h : w, h: wide ? h : areas[0]! / w };
  const boxes = [first];
  let x = wide ? first.w : 0;
  let y = wide ? 0 : first.h;

  for (let i = 0; i < rest.length; ) {
    const free = { w: w - x, h: h - y };
    const column = free.w > free.h;
    const side = column ? free.h : free.w;

    // Areas are descending, so the row's first is its max and the candidate its min.
    const max = areas[i + 1]!;
    let sum = max;
    let end = i + 1;
    while (end < rest.length) {
      const next = areas[end + 1]!;
      if (worst(sum + next, max, next, side) > worst(sum, max, areas[end]!, side)) break;
      sum += next;
      end++;
    }

    const thick = sum / side;
    let along = column ? y : x;
    for (; i < end; i++) {
      const len = areas[i + 1]! / thick;
      boxes.push(
        column
          ? { q: rest[i]!, x, y: along, w: thick, h: len }
          : { q: rest[i]!, x: along, y, w: len, h: thick },
      );
      along += len;
    }
    if (column) x += thick;
    else y += thick;
  }
  return boxes;
}
