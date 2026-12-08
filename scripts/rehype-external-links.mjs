const EXTERNAL_URL_RE = /^https?:\/\//i;
const OWN_HOSTS = new Set(['imiles.me', 'www.imiles.me']);

function isExternalHref(href) {
  if (!EXTERNAL_URL_RE.test(href)) return false;
  try {
    const { hostname } = new URL(href);
    return !OWN_HOSTS.has(hostname.toLowerCase());
  } catch {
    return false;
  }
}

function mergeRel(existing) {
  const tokens = Array.isArray(existing)
    ? existing.flatMap((v) => String(v).split(/\s+/))
    : typeof existing === 'string'
      ? existing.split(/\s+/)
      : [];
  const merged = new Set(tokens.filter(Boolean));
  merged.add('noopener');
  merged.add('noreferrer');
  return Array.from(merged);
}

function visit(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'element' && node.tagName === 'a' && node.properties) {
    const href = typeof node.properties.href === 'string' ? node.properties.href : '';
    if (isExternalHref(href)) {
      if (!node.properties.target) {
        node.properties.target = '_blank';
      }
      node.properties.rel = mergeRel(node.properties.rel);
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      visit(child);
    }
  }
}

/** Adds target="_blank" and rel="noopener noreferrer" to external Markdown/MDX links. */
export default function rehypeExternalLinks() {
  return (tree) => {
    visit(tree);
  };
}
