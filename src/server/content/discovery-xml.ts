import { freshContentCache } from '@/lib/content-dates';
import { checkEtagMatch } from '../rest/cache';
import { sha256 } from '../security/hash';
import { formatEtag } from '../types/etag';

export function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export async function respondDiscoveryXml(request: Request, xml: string, contentType: string) {
  // Intermediaries may compress the response, so the validator describes the XML across encodings.
  const etag = formatEtag(`W/"${await sha256(xml)}"`);
  const headers = { 'Cache-Control': freshContentCache, ETag: etag };
  if (checkEtagMatch(request, etag)) return new Response(null, { status: 304, headers });

  return new Response(request.method === 'HEAD' ? null : xml, {
    headers: { ...headers, 'Content-Type': `${contentType}; charset=utf-8` },
  });
}
