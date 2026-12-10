import type { APIContext } from 'astro';
import { appConfig } from '@/config/app';
import { getCuratedContentEntries } from '@/lib/curated-content';
import { escapeXml, respondDiscoveryXml } from '@/server/content/discovery-xml';
import { getDiscoveryEntries } from '@/server/content/public-index';

// Static public pages are discovered from Astro's page files. Parameterized
// routes are expanded by their content sources below.
const pages = Object.keys(
  import.meta.glob(['/src/pages/**/*.{astro,md,mdx}', '!/src/pages/{admin,api}/**']),
)
  .filter((file) => !/(?:\/[_[]|\])/.test(file))
  .map(
    (file) =>
      file
        .replace('/src/pages', '')
        .replace(/\.(?:astro|mdx?)$/, '')
        .replace(/\/index$/, '') || '/',
  )
  .filter((path) => path !== '/notes');

export async function GET(context: APIContext) {
  const content = await getDiscoveryEntries(context.locals);
  if (content instanceof Response) return content;
  const [posts, stories] = content;
  const site = context.site ?? appConfig.siteUrl;
  const entries = new Map<string, Date | undefined>();
  for (const path of [...pages, ...getCuratedContentEntries().map((entry) => entry.path)]) {
    entries.set(path, undefined);
  }
  for (const entry of [...posts, ...stories]) {
    entries.set(entry.publicPath, entry.updatedDate ?? entry.pubDate);
  }

  const urls = [...entries]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([path, lastmod]) => {
      const loc = escapeXml(new URL(path, site).toString());
      return `  <url>
    <loc>${loc}</loc>${lastmod ? `\n    <lastmod>${lastmod.toISOString()}</lastmod>` : ''}
  </url>`;
    });
  return respondDiscoveryXml(
    context.request,
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
    'application/xml',
  );
}

export const HEAD = GET;
