import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { appConfig } from '@/config/app';
import { getCuratedContentEntries } from '@/lib/curated-content';
import { escapeXml, respondDiscoveryXml } from '@/server/content/discovery-xml';
import { getDiscoveryEntries } from '@/server/content/public-index';

export async function GET(context: APIContext) {
  const content = await getDiscoveryEntries(context.locals);
  if (content instanceof Response) return content;
  const [posts, stories] = content;
  const site = context.site ?? appConfig.siteUrl;
  const feedUrl = escapeXml(new URL('/rss.xml', site).toString());
  const datedEntries = [...posts, ...stories].sort(
    (a, b) =>
      b.pubDate.valueOf() - a.pubDate.valueOf() || a.publicPath.localeCompare(b.publicPath, 'en'),
  );

  const response = await rss({
    title: 'imiles.me',
    description: 'Writing, stories, projects, and notes from Miles',
    site,
    trailingSlash: false,
    xmlns: { atom: 'http://www.w3.org/2005/Atom', dcterms: 'http://purl.org/dc/terms/' },
    customData: `<atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />`,
    items: [
      ...datedEntries.map((entry) => ({
        title: entry.title,
        description: entry.description,
        pubDate: entry.pubDate,
        link: entry.publicPath,
        categories: entry.tags,
        customData: [
          `<dcterms:language>${entry.lang === 'zh' ? 'zh-CN' : 'en'}</dcterms:language>`,
          entry.updatedDate
            ? `<dcterms:modified>${entry.updatedDate.toISOString()}</dcterms:modified>`
            : '',
        ].join(''),
      })),
      ...getCuratedContentEntries().map((entry) => ({
        title: entry.title,
        description: entry.description,
        link: entry.path,
        categories: [entry.kind, ...entry.tags],
        customData: `<dcterms:language>${entry.lang === 'zh' ? 'zh-CN' : 'en'}</dcterms:language>`,
      })),
    ],
  });
  return respondDiscoveryXml(context.request, await response.text(), 'application/rss+xml');
}

export const HEAD = GET;
