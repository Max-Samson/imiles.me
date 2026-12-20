const topics = [
  {
    pattern: /introduction|自我介绍|关于我/i,
    kind: 'profile',
    zh: '个人档案',
    en: 'Profile',
    wash: '#edb497',
  },
  {
    pattern: /\b(seo|geo|search)\b|搜索引擎/i,
    kind: 'search',
    zh: '搜索路径',
    en: 'Search',
    wash: '#e9bb9d',
  },
  {
    pattern: /\b(design|ui|ux|figma)\b|原型|界面/i,
    kind: 'design',
    zh: '界面原型',
    en: 'Prototype',
    wash: '#f4c896',
  },
  {
    pattern: /\b(queue|sse|workflow|pipeline)\b|队列|编排/i,
    kind: 'flow',
    zh: '任务流',
    en: 'Workflow',
    wash: '#a8c9ed',
  },
  {
    pattern: /\b(astro|nuxt|vite|cloudflare|fullstack|vue|react|deploy)\b|全栈|部署/i,
    kind: 'stack',
    zh: '技术栈',
    en: 'Stack',
    wash: '#9dcfbe',
  },
] as const;

const fallback = { kind: 'book', zh: '随笔', en: 'Essay', wash: '#d4bde7' } as const;

export type EssayKind = (typeof topics)[number]['kind'] | typeof fallback.kind;

export function getEssayTopic(title: string, tags: string[]) {
  const keywords = [title, ...tags].join(' ');
  return topics.find(({ pattern }) => pattern.test(keywords)) ?? fallback;
}
