import { defineMiddleware } from 'astro:middleware';
import { isRetiredStoryPath } from '@/config/content-collections';

export const onRequest = defineMiddleware(
  async ({ request, url, redirect, isPrerendered }, next) => {
    if (isPrerendered) return next();
    if (request.method !== 'GET' && request.method !== 'HEAD') return next();
    const { pathname, search } = url;
    const canonical = pathname.replace(/\/+$/, '');
    if (isRetiredStoryPath(canonical)) {
      return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }
    if (
      canonical &&
      canonical !== pathname &&
      !/^\/(?:admin|api)(?:\/|$)/.test(canonical) &&
      !canonical.startsWith('//') &&
      !/\.[^/]+$/.test(canonical)
    ) {
      const response = await next();
      if (response.ok && response.headers.get('Content-Type')?.includes('text/html')) {
        void response.body?.cancel().catch(() => {});
        return redirect(canonical + search, 308);
      }
      return response;
    }
    return next();
  },
);
