import { type CollectionEntry, getCollection } from 'astro:content';
import type { AstroGlobal } from 'astro';
import {
  type ContentCollection,
  type ContentLanguage,
  contentCollections,
  englishFragments,
  resolveContentPublicPath,
} from '@/config/content-collections';
import { freshContentCache } from '@/lib/content-dates';
import { getLocaleFromPathname } from '@/lib/i18n';
import { getServerEnv } from '../env';
import { contentReadRepository } from './read-repository';

async function findPublicEntry(
  locals: App.Locals,
  collection: ContentCollection,
  lang: ContentLanguage,
  pathname: string,
) {
  const env = getServerEnv(locals);
  const posts = env.DB ? contentReadRepository(env) : undefined;
  const entries: CollectionEntry<ContentCollection>[] = await getCollection(collection);
  const pathFor = (language: ContentLanguage, id: string) =>
    resolveContentPublicPath(collection, language, id);
  const matchedStatic = entries.find(
    (entry) => entry.data.lang === lang && pathFor(lang, entry.id) === pathname,
  );

  async function findPublished(path: string) {
    const row = await posts?.findByPath(path);
    if (row || collection !== 'stories' || path !== englishFragments.canonicalPath) return row;
    return posts?.findByPath(englishFragments.formerPath);
  }

  const row = await findPublished(pathname);
  const d1Post = row?.collection === collection && row.lang === lang ? row : undefined;
  const other = lang === 'en' ? 'zh' : 'en';
  if (!d1Post && !matchedStatic) {
    const wrongLocale = entries.find(
      (entry) => entry.data.lang === other && pathFor(lang, entry.id) === pathname,
    );
    return {
      redirect: wrongLocale ? pathFor(other, wrongLocale.id) : undefined,
      alternateLocales: [lang],
    };
  }

  const canonicalId = pathname.slice(contentCollections[collection].route[lang].length + 1);
  const alternatePath = `${contentCollections[collection].route[other]}/${canonicalId}`;
  const alternateRow = await findPublished(alternatePath);
  const hasAlternate =
    entries.some(
      (entry) => entry.data.lang === other && pathFor(other, entry.id) === alternatePath,
    ) ||
    (alternateRow?.lang === other && alternateRow.collection === collection);
  const alternateLocales: ContentLanguage[] = hasAlternate ? ['en', 'zh'] : [lang];

  return { d1Post, matchedStatic, alternateLocales };
}

export async function loadPublicEntry(
  context: Pick<AstroGlobal, 'url' | 'locals' | 'redirect' | 'response'>,
  collection: ContentCollection,
) {
  const pathname = context.url.pathname.replace(/\/+$/, '') || '/';
  const lang = getLocaleFromPathname(pathname);
  const { d1Post, matchedStatic, redirect, alternateLocales } = await findPublicEntry(
    context.locals,
    collection,
    lang,
    pathname,
  );

  if (redirect) return context.redirect(redirect + context.url.search, 308);

  const source = d1Post
    ? { d1Post, matchedStatic }
    : matchedStatic && { d1Post: undefined, matchedStatic };
  if (!source) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  context.response.headers.set('Cache-Control', freshContentCache);
  const backHref = contentCollections[collection].route[lang];
  const slug = pathname.slice(backHref.length + 1);
  const ogImage = matchedStatic ? `/og${pathname}.png` : undefined;
  return { pathname, lang, backHref, slug, ogImage, alternateLocales, ...source };
}

export type PublicEntryPage = Exclude<Awaited<ReturnType<typeof loadPublicEntry>>, Response>;
