import { getCollection } from 'astro:content';
import {
  englishFragments,
  isRetiredStoryPath,
  resolveContentPublicPath,
} from '@/config/content-collections';
import { getContentUpdatedDate } from '@/lib/content-dates';
import type { Locale } from '@/lib/i18n';
import { normalizeTags } from '@/lib/tags';
import { getServerEnv } from '../env';
import { contentReadRepository } from './read-repository';

export type PublicCollection = 'blog' | 'stories';

export interface PublicContentEntry {
  id: string;
  publicPath: string;
  lang: Locale;
  title: string;
  description: string;
  pubDate: Date;
  updatedDate?: Date;
  tags: string[];
  body: string;
  heroImage?: string;
}

function parseTags(value: string): string[] {
  try {
    return normalizeTags(JSON.parse(value));
  } catch {
    return [];
  }
}

/** Match the public pages: a published D1 row replaces the bundled article at the same URL. */
export async function getPublicContentEntries(
  locals: Partial<App.Locals>,
  collection: PublicCollection,
  {
    lang,
    requireComplete = false,
    includeBody = true,
  }: {
    lang?: Locale;
    requireComplete?: boolean;
    includeBody?: boolean;
  } = {},
): Promise<PublicContentEntry[]> {
  const entries = new Map<string, PublicContentEntry>();

  try {
    const staticEntries =
      collection === 'blog' ? await getCollection('blog') : await getCollection('stories');
    for (const post of staticEntries) {
      if (lang && post.data.lang !== lang) continue;
      const publicPath = resolveContentPublicPath(collection, post.data.lang, post.id);
      entries.set(publicPath, {
        id: post.id,
        publicPath,
        lang: post.data.lang,
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.pubDate,
        updatedDate: post.data.updatedDate,
        tags: post.data.tags,
        body: includeBody ? (post.body ?? '') : '',
        heroImage:
          collection === 'blog'
            ? 'heroImage' in post.data
              ? post.data.heroImage
              : undefined
            : undefined,
      });
    }
  } catch (error) {
    if (requireComplete) throw error;
    // Keep D1 content available if the bundled collection cannot be read.
  }

  try {
    const env = getServerEnv(locals);
    const dbPosts = env.DB
      ? await contentReadRepository(env).listPublishedSummary(collection, { lang, includeBody })
      : [];
    const hasCanonicalFragments = dbPosts.some(
      (post) => post.publicPath === englishFragments.canonicalPath,
    );
    for (const post of dbPosts) {
      const fromFormerPath =
        collection === 'stories' && post.publicPath === englishFragments.formerPath;
      if (fromFormerPath ? hasCanonicalFragments : isRetiredStoryPath(post.publicPath)) continue;
      const publicPath = fromFormerPath ? englishFragments.canonicalPath : post.publicPath;
      entries.set(publicPath, {
        id: post.slug,
        publicPath,
        lang: post.lang,
        title: post.title,
        description: post.description ?? '',
        pubDate: new Date(post.pubDate),
        updatedDate: getContentUpdatedDate(
          new Date(post.pubDate),
          new Date(post.updatedDate ?? post.updatedAt),
        ),
        tags: parseTags(post.tags),
        body: 'contentRaw' in post && typeof post.contentRaw === 'string' ? post.contentRaw : '',
        heroImage: post.heroImage ?? undefined,
      });
    }
  } catch (error) {
    if (requireComplete) throw error;
    // Preserve bundled content when D1 is temporarily unavailable.
  }

  return Array.from(entries.values()).sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());
}

/** A transient source failure must not publish a sitemap or feed that appears to remove pages. */
export async function getDiscoveryEntries(locals: App.Locals) {
  try {
    return await Promise.all([
      getPublicContentEntries(locals, 'blog', { requireComplete: true, includeBody: false }),
      getPublicContentEntries(locals, 'stories', { requireComplete: true, includeBody: false }),
    ]);
  } catch (error) {
    console.error('Public content discovery unavailable', error);
    return new Response(null, {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    });
  }
}
