import { buildBoundaries } from './scripts/build-boundaries.mjs';
import rehypeArticleMedia from './scripts/rehype-article-media.mjs';
import rehypeExternalLinks from './scripts/rehype-external-links.mjs';
// @ts-check
import { appConfig } from './src/config/app';
import imageAliases from './src/config/public-image-aliases.json';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import remarkMath from 'remark-math';
import { remarkCjkFriendly } from './src/lib/markdown-cjk';
import rehypeKatex from 'rehype-katex';
import rehypeSlug from 'rehype-slug';
import cloudflare from '@astrojs/cloudflare';
// https://astro.build/config
export default defineConfig({
  site: appConfig.siteUrl,
  output: 'server',
  adapter: cloudflare(),
  i18n: {
    locales: ['en', 'zh'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [react(), mdx()],
  markdown: {
    remarkPlugins: [remarkCjkFriendly, remarkMath],
    rehypePlugins: [rehypeKatex, rehypeSlug, rehypeExternalLinks, [rehypeArticleMedia, { imageAliases }]],
  },
  vite: {
    plugins: [tailwindcss(), buildBoundaries()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@pageel/plugin-mdx': new URL('./packages/pageel-workbench/plugin-mdx/index.ts', import.meta.url).pathname,
        '@pageel/plugin-types': new URL('./packages/pageel-workbench/plugin-types/index.ts', import.meta.url).pathname,
      },
    },
    optimizeDeps: {
      include: ['motion', 'motion/react'],
    },
    ssr: {
      noExternal: ['motion'],
    },
  },
});
