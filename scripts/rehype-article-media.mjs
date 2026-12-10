import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { imageSize } from 'image-size';

const publicDir = resolve('public');
const dimensions = new Map();

function localDimensions(src) {
  const filename = resolve(publicDir, `.${src.split(/[?#]/, 1)[0]}`);
  if (!filename.startsWith(publicDir + sep)) return undefined;
  if (!dimensions.has(filename)) {
    try {
      const { width, height } = imageSize(readFileSync(filename));
      dimensions.set(filename, { width, height });
    } catch {
      dimensions.set(filename, undefined);
    }
  }
  return dimensions.get(filename);
}

export default function rehypeArticleMedia({ imageAliases = {} } = {}) {
  return (root, file) => {
    if (!file.path?.includes(`${sep}content${sep}blog${sep}`)) return;

    function visit(node) {
      if (node.type === 'element' && node.tagName === 'img') {
        const props = node.properties ??= {};
        if (typeof props.src === 'string' && Object.hasOwn(imageAliases, props.src)) {
          props.src = imageAliases[props.src];
        }
        const size = typeof props.src === 'string' && props.src.startsWith('/')
          ? localDimensions(props.src)
          : undefined;
        if (size && !props.width && !props.height) {
          props.width = size.width;
          props.height = size.height;
        }
        props.loading ??= 'lazy';
        props.decoding ??= 'async';
      }
      for (const child of node.children ?? []) visit(child);
    }

    visit(root);
  };
}
