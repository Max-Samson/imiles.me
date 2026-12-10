import { author } from '@/data/author';
import type { ResearchItem } from '@/data/notes';
import type { Project } from '@/data/projects';
import { socialLinks } from '@/data/socialLinks';
import { type Locale, localizePathname, t } from '@/lib/i18n';

export const siteName = author.site.name;
export const authorName = author.name;
export const siteUrl = author.site.url;

const sameAs = socialLinks.map((link) => link.href).filter((href) => href.startsWith('http'));

export const siteSchemas = {
  person: {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${siteUrl}/#person`,
    name: authorName,
    url: siteUrl,
    description:
      'Miles writes about frontend engineering, AI, software projects, and personal research.',
    sameAs,
  },
  website: {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    name: siteName,
    url: siteUrl,
    inLanguage: ['en', 'zh-CN'],
    publisher: {
      '@id': `${siteUrl}/#person`,
    },
  },
};

const sectionSeoKeys = {
  home: ['PageHomeTitle', 'PageHomeDescription'],
  blog: ['PageblogTitle', 'PageBlogDescription'],
  stories: ['PagestoriesTitle', 'PageStoriesDescription'],
  projects: ['PageProjectsTitle', 'PageProjectsDescription'],
  notes: ['PageDailyTitle', 'PageNotesDescription'],
  about: ['PageAboutTitle', 'PageAboutDescription'],
  friends: ['PageFriendsTitle', 'PageFriendsDescription'],
} as const;

export function getSectionSeo(section: keyof typeof sectionSeoKeys, locale: Locale) {
  const [titleKey, descriptionKey] = sectionSeoKeys[section];
  return {
    title: t(titleKey, { site: authorName }, locale),
    description: t(descriptionKey, undefined, locale),
    ogImage: `/og/section/${locale}/${section}.png`,
  };
}

export function getSectionOgEntries() {
  return (['en', 'zh'] as const).flatMap((locale) =>
    (Object.keys(sectionSeoKeys) as Array<keyof typeof sectionSeoKeys>)
      .filter((section) => locale !== 'en' || section !== 'notes')
      .map((section) => getSectionSeo(section, locale)),
  );
}

export function getAbsoluteUrl(pathname: string): string {
  return new URL(pathname, siteUrl).toString();
}

export function getProjectSchema(project: Project, locale: Locale): Record<string, unknown> {
  const url = getAbsoluteUrl(localizePathname(`/projects/${project.slug}`, locale));
  const isContribution = project.role === 'contributor';
  return {
    '@context': 'https://schema.org',
    '@type': isContribution ? 'Article' : 'SoftwareApplication',
    '@id': `${url}${isContribution ? '#article' : '#software'}`,
    name: project.title,
    description: project.description,
    url,
    inLanguage: locale === 'zh' ? 'zh-CN' : 'en-US',
    ...(isContribution
      ? { author: { '@id': `${siteUrl}/#person` }, about: { '@id': project.githubUrl } }
      : { creator: { '@id': `${siteUrl}/#person` } }),
    isPartOf: { '@id': `${siteUrl}/#website` },
    ...(project.coverImage ? { image: getAbsoluteUrl(project.coverImage) } : {}),
  };
}

export function getNoteSchema(note: ResearchItem, locale: Locale): Record<string, unknown> {
  const url = getAbsoluteUrl(localizePathname(`/notes/${note.slug}`, locale));
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    '@id': `${url}#note`,
    name: note.title,
    description: note.description,
    url,
    inLanguage: 'zh-CN',
    keywords: note.tags.join(', '),
    author: { '@id': `${siteUrl}/#person` },
    isPartOf: { '@id': `${siteUrl}/#website` },
    ...(note.notePicItems?.[0]?.src ? { image: getAbsoluteUrl(note.notePicItems[0].src) } : {}),
  };
}
