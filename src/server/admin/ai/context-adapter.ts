/**
 * 提取当前文章的截断上下文（默认 4000 字符以内），供写作助手参考
 */
export function extractArticleContext(markdown: string, maxLength = 4000): string {
  if (!markdown) return '';
  const trimmed = markdown.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength)}\n\n[...余下正文已截断...]`;
}

/**
 * 极轻量的 Frontmatter 快速提取器
 */
export function parseFrontmatterQuick(content: string): {
  frontmatter: Record<string, string>;
  body: string;
} {
  const frontmatter: Record<string, string> = {};
  if (!content.startsWith('---')) {
    return { frontmatter, body: content };
  }

  const endMatch = content.indexOf('\n---', 3);
  if (endMatch === -1) {
    return { frontmatter, body: content };
  }

  const rawYml = content.slice(3, endMatch).trim();
  const body = content.slice(endMatch + 4).trimStart();

  for (const line of rawYml.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim();
      const val = line
        .slice(colonIdx + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
      if (key) {
        frontmatter[key] = val;
      }
    }
  }

  return { frontmatter, body };
}

/**
 * 将业务上下文与基础系统提示词组合
 */
export function mergeSystemPromptWithContext(basePrompt: string, context?: string): string {
  if (!context || !context.trim()) {
    return basePrompt;
  }
  return `${basePrompt}\n\n【当前正在编辑的文章内容参考】:\n${context.trim()}`;
}
