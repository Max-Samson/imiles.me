import type { StarterCardItem } from './types';

export const STORAGE_KEY_MESSAGES = 'imiles_ai_chat_messages_v1';
export const STORAGE_KEY_MODEL = 'imiles_ai_chat_model_v1';

/** 对话消息列：更宽的内容区，充分利用后台主视口。 */
export const CHAT_CONTENT_CLASS = 'mx-auto w-full max-w-6xl';

/** 输入胶囊：略窄于消息列，保持输入聚焦同时避免过度收窄。 */
export const COMPOSER_WIDTH_CLASS = 'mx-auto w-full max-w-4xl';

export const PRESET_CHIPS: StarterCardItem[] = [
  {
    id: 'arch',
    label: '站点架构设计',
    prompt:
      '请简明总结本站 (imiles.me) 的技术架构设计要点，涵盖 Astro 5, Cloudflare Workers, D1 和 AI Gateway。',
  },
  {
    id: 'outline',
    label: '构思博客大纲',
    prompt: '请帮我设计一篇深入解析《Cloudflare AI Gateway 生产级容灾与边缘缓存实践》的博客大纲。',
  },
  {
    id: 'polish',
    label: '专业文字润色',
    prompt: '请对以下文字进行专业润色，保证汉英留白（盘古之白）与严谨客观的技术文风：',
  },
  {
    id: 'seo',
    label: '提炼 SEO 元数据',
    prompt: '请基于全栈工程实践，提炼一句 120 字以内的精炼文章 description 与 4 个技术标签 tags。',
  },
];
