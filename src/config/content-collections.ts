/** 后台和公开路由共同使用的文章集合定义；这里不能放仓库凭据。 */
export const contentCollections = {
  blog: {
    directory: 'content/blog',
    extensions: ['.md', '.mdx'],
    defaultExtension: '.mdx',
    route: { en: '/blog', zh: '/zh/blog' },
  },
  stories: {
    directory: 'content/stories',
    extensions: ['.md'],
    defaultExtension: '.md',
    route: { en: '/stories', zh: '/zh/stories' },
  },
} as const;

export type ContentCollection = keyof typeof contentCollections;
export type ContentLanguage = 'en' | 'zh';

export const englishFragments = {
  entryId: 'fragments-en',
  slug: 'fragments',
  canonicalPath: '/stories/fragments',
  formerPath: '/stories/fragment',
} as const;

export function isRetiredStoryPath(pathname: string): boolean {
  return /^\/(?:zh\/)?stories\/(?:fragment|fragments-en)$/.test(pathname);
}

/** Astro collection entry.id 到公开路径的唯一映射。 */
export function resolveContentPublicPath(
  collection: ContentCollection,
  lang: ContentLanguage,
  entryId: string,
): string {
  let routeId = collection === 'blog' && lang === 'zh' ? entryId.replace(/-zh$/, '') : entryId;
  if (collection === 'stories' && lang === 'en' && entryId === englishFragments.entryId)
    routeId = englishFragments.slug;
  return `${contentCollections[collection].route[lang]}/${routeId}`;
}
