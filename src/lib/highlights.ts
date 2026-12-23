import { isOwnPage } from './project-links';

export type HighlightKey = 'year' | 'projects' | 'dataProjects' | 'dashboards' | 'certificates';

export interface HighlightInput {
  projects: { kind: string; links: { live?: string } }[];
  certificates: number;
  intakeYear: number;
  now: Date;
}

/** Year of study counts from the intake year and rolls over in August (month index >= 7). */
export function computeHighlights({ projects, certificates, intakeYear, now }: HighlightInput) {
  const isDashboard = (live?: string) => !!live && !isOwnPage(live);
  const out: { key: HighlightKey; value: number }[] = [
    { key: 'year', value: now.getFullYear() - intakeYear + (now.getMonth() >= 7 ? 1 : 0) },
    { key: 'projects', value: projects.length },
    { key: 'dataProjects', value: projects.filter((p) => p.kind === 'data').length },
    { key: 'dashboards', value: projects.filter((p) => p.kind === 'data' && isDashboard(p.links.live)).length },
  ];
  if (certificates > 0) out.push({ key: 'certificates', value: certificates });
  return out;
}
