import type { APIRoute } from 'astro';

const source = 'https://romeos.cc/public-og-20260825.jpg';

export const GET: APIRoute = async ({ request, redirect }) => {
  try {
    const options = {
      method: request.method,
      redirect: 'error' as const,
      signal: AbortSignal.timeout(3500),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200': 86400, '400-599': 0 } },
    };
    const upstream = await fetch(source, options);
    if (upstream.ok && upstream.headers.get('Content-Type')?.startsWith('image/jpeg')) {
      return new Response(upstream.body, {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
        },
      });
    }
    await upstream.body?.cancel();
  } catch {
    // Keep the project image usable if the credited upstream is unavailable.
  }
  return redirect('/og/index.png', 302);
};

export const HEAD = GET;
