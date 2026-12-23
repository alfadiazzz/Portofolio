import { describe, expect, it } from 'vitest';
import { computeHighlights } from '../../src/lib/highlights';

const projects = [
  ...Array.from({ length: 2 }, () => ({ kind: 'data', links: { live: 'https://x.streamlit.app' } })),
  ...Array.from({ length: 4 }, () => ({ kind: 'web', links: {} as { live?: string } })),
  { kind: 'other', links: { live: 'https://y.example' } },
];

describe('computeHighlights', () => {
  it('computes year of study (Aug+), counts and omits zero certificates', () => {
    const base = { projects, certificates: 0, intakeYear: 2025 };
    expect(computeHighlights({ ...base, now: new Date(2026, 11, 10) })).toEqual([
      { key: 'year', value: 2 },
      { key: 'projects', value: 7 },
      { key: 'dataProjects', value: 2 },
      { key: 'dashboards', value: 2 },
    ]);
    expect(computeHighlights({ ...base, now: new Date(2026, 2, 1) })[0]).toEqual({ key: 'year', value: 1 });
  });
  it('counts a data story on this site as a data project, not as a dashboard', () => {
    const story = { kind: 'data', links: { live: 'https://alfadiaz.vercel.app/gempa/' } };
    const r = computeHighlights({ projects: [...projects, story], certificates: 0, intakeYear: 2025, now: new Date(2026, 11, 10) });
    expect(r).toContainEqual({ key: 'dataProjects', value: 3 });
    expect(r).toContainEqual({ key: 'dashboards', value: 2 });
  });
  it('includes certificates when > 0', () => {
    const r = computeHighlights({ projects, certificates: 3, intakeYear: 2025, now: new Date(2026, 11, 10) });
    expect(r.at(-1)).toEqual({ key: 'certificates', value: 3 });
  });
});
