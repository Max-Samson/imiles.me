export interface ExtractedHeading {
  depth: number;
  slug: string;
  text: string;
}

/** 从已渲染的 HTML 中提取 h2/h3 标题供目录 (TOC) 展示 */
export function extractHeadingsFromHtml(html: string): ExtractedHeading[] {
  const matches = [...html.matchAll(/<h([23])[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h[23]>/g)];
  return matches.map((m) => ({
    depth: Number(m[1]),
    slug: m[2],
    text: m[3].replace(/<[^>]+>/g, ''),
  }));
}

/** Applies to published HTML already stored in D1 as well as newly published Markdown. */
export function normalizeArticleHeadings(html: string): string {
  const seen = new Set<string>();
  let previousDepth = 1;
  return html.replace(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi, (_, tag, attributes, content) => {
    const depth = Math.min(Math.max(Number(tag), 2), previousDepth + 1);
    previousDepth = depth;
    const attrs = attributes.replace(
      /(\s)id="([^"]*)"/i,
      (_match: string, space: string, id: string) => {
        let unique = id;
        let suffix = 1;
        while (seen.has(unique)) unique = `${id}-${suffix++}`;
        seen.add(unique);
        return `${space}id="${unique}"`;
      },
    );
    return `<h${depth}${attrs}>${content}</h${depth}>`;
  });
}

export function addArticleImageLoading(html: string): string {
  return html.replace(/<img\b(?:[^"'<>]|"[^"]*"|'[^']*')+>/gi, (tag) => {
    const attributes = tag.replace(/"[^"]*"|'[^']*'/g, '""');
    const loading = /\sloading\s*=/i.test(attributes) ? '' : ' loading="lazy"';
    const decoding = /\sdecoding\s*=/i.test(attributes) ? '' : ' decoding="async"';
    return tag.replace(/\/?>$/, (end) => loading + decoding + end);
  });
}
