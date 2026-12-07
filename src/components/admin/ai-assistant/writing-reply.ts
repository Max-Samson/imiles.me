import type { ExtractedMetadata } from '@milesming/ai-assistant/core';
import { normalizeTags } from '@/lib/tags';

export function parseWritingMetadata(
  reply: string,
  collection: 'blog' | 'stories',
): ExtractedMetadata {
  const json = reply.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(json);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError();
  } catch {
    throw new Error('回复中的文章属性格式有误，请重新提炼');
  }

  const metadata: ExtractedMetadata = {};
  const fields =
    collection === 'blog'
      ? (['title', 'description', 'shareText'] as const)
      : (['title', 'description'] as const);
  for (const field of fields) {
    if (typeof value[field] === 'string' && value[field].trim()) {
      metadata[field] = value[field].trim();
    }
  }
  if (Array.isArray(value.tags)) {
    const tags = normalizeTags(
      value.tags
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => tag.toLowerCase()),
    );
    if (tags.length) metadata.tags = tags;
  }
  if (!Object.keys(metadata).length) throw new Error('回复中没有可应用的文章属性');
  return metadata;
}

export function writingBody(reply: string): string {
  const cleaned = reply.replace(/^\s*<think\b[^>]*>[\s\S]*?<\/think>\s*/i, '').trim();
  return cleaned
    .replace(/^(?:```|~~~)(?:markdown|mdx?)\s*\r?\n([\s\S]*?)\r?\n(?:```|~~~)$/i, '$1')
    .replace(/^---\r?\n(?=[\w-]+:\s)[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
    .trim();
}
