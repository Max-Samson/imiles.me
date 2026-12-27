import { getProjects } from '@/data/projects';
import type { Locale } from './i18n';

export interface CuratedContentEntry {
  kind: 'project';
  lang: Locale;
  path: string;
  title: string;
  description: string;
  tags: string[];
}

/** Only detail pages that the site actually renders belong in discovery outputs. */
export function getCuratedContentEntries(): CuratedContentEntry[] {
  const entries: CuratedContentEntry[] = [];

  for (const lang of ['en', 'zh'] as const) {
    const prefix = lang === 'zh' ? '/zh' : '';
    for (const project of getProjects(lang)) {
      if (!project.hasDetailPage) continue;
      entries.push({
        kind: 'project',
        lang,
        path: `${prefix}/projects/${project.slug}`,
        title: project.title,
        description: project.description,
        tags: project.tags ?? [],
      });
    }
  }

  return entries;
}
