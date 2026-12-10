import {
  siDuckdb, siGit, siGithub, siJavascript, siJupyter, siLaravel, siMysql, siNumpy, siPandas,
  siPhp, siPlotly, siPostgresql, siPython, siReact, siScikitlearn, siStreamlit, siTailwindcss,
  siTensorflow,
} from 'simple-icons';

/** Tech `icon` slug -> simple-icons entry. Slugs absent here (excel, powerbi, sql, tableau, vscode) get a monogram. */
const ICONS = {
  duckdb: siDuckdb, git: siGit, github: siGithub, javascript: siJavascript, jupyter: siJupyter,
  laravel: siLaravel, mysql: siMysql, numpy: siNumpy, pandas: siPandas, php: siPhp,
  plotly: siPlotly, postgresql: siPostgresql, python: siPython, react: siReact,
  sklearn: siScikitlearn, streamlit: siStreamlit, tailwind: siTailwindcss, tensorflow: siTensorflow,
} as const;

export function iconPath(slug: string): string | null {
  return (ICONS as Record<string, { path: string }>)[slug]?.path ?? null;
}

export function monogram(name: string): string {
  return name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2);
}
