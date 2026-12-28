import assert from 'node:assert/strict';
import { test } from 'node:test';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import {
  cjkMicromarkExtension,
  cjkStrikethroughMicromarkExtension,
  cjkToMarkdownExtension,
  parseMarkdownWithCjk,
  remarkCjkFriendly,
} from '../../src/lib/markdown-cjk';
import { renderMarkdownToHtml } from '../../src/server/admin/cms/markdown';

test('marked 预览与服务端渲染均正确解析中文标点紧贴加粗、斜体与删除线', () => {
  const cases: Array<[string, string]> = [
    [
      '- **SDK（Software Development Kit，软件开发工具包）**关注的是如何把某个平台、服务或能力封装成易于使用的开发接口。',
      '<strong>SDK（Software Development Kit，软件开发工具包）</strong>关注的是如何把某个平台、服务或能力封装成易于使用的开发接口。',
    ],
    [
      '- **SDK（Software Development\nKit，软件开发工具包）**关注的是如何把某个平台、服务或能力封装成易于使用的开发接口。',
      '<strong>SDK（Software Development<br>Kit，软件开发工具包）</strong>关注的是如何把某个平台、服务或能力封装成易于使用的开发接口。',
    ],
    [
      '- **SDK (Software Development Kit)**关注的是开发接口。',
      '<strong>SDK (Software Development Kit)</strong>关注的是开发接口。',
    ],
    ['- 这是**（重要）**提示', '这是<strong>（重要）</strong>提示'],
    ['- 这是**"重要"**提示', '这是<strong>&quot;重要&quot;</strong>提示'],
    [
      '- 包含**C++**语言与**A（x）**和**B（y）**比较',
      '包含<strong>C++</strong>语言与<strong>A（x）</strong>和<strong>B（y）</strong>比较',
    ],
    ['- *（斜体说明）*关注点', '<em>（斜体说明）</em>关注点'],
    ['- ~~SDK（废弃）~~新版接口', '<del>SDK（废弃）</del>新版接口'],
    ['- 在~~（旧版）~~中', '在<del>（旧版）</del>中'],
  ];

  for (const [markdown, expectedSnippet] of cases) {
    const previewHtml = parseMarkdownWithCjk(markdown);
    const publishHtml = renderMarkdownToHtml(markdown);
    assert.ok(previewHtml.includes(expectedSnippet), `预览未匹配: ${previewHtml}`);
    assert.ok(publishHtml.includes(expectedSnippet), `发布未匹配: ${publishHtml}`);
  }
});

test('代码块、行内代码与英文蛇形命名不会被 CJK 扩展误解析', () => {
  const markdown = [
    '`*（保持原样）*` 与 `**SDK（a）**b`',
    '',
    '```md',
    '**SDK（a）**b',
    '```',
    '',
    '变量名 `foo_bar_baz` 与文本 foo_bar_baz 以及英文 foo**(bar)**baz。',
  ].join('\n');

  const previewHtml = parseMarkdownWithCjk(markdown);
  assert.ok(previewHtml.includes('<code>*（保持原样）*</code>'));
  assert.ok(previewHtml.includes('<code>**SDK（a）**b</code>'));
  assert.ok(previewHtml.includes('foo_bar_baz'));
  assert.ok(!previewHtml.includes('<em>bar</em>'));
  assert.ok(!previewHtml.includes('<strong>(bar)</strong>'));
});

test('remarkCjkFriendly 为 Astro/MDX AST 正确解析中文标点紧贴加粗', () => {
  const markdown = [
    '- **SDK（Software Development Kit，软件开发工具包）**关注的是如何把某个平台、服务或能力封装成易于使用的开发接口。',
    '- 这是**（重要）**提示',
    '- [链接**（详情）**查看](https://example.com)',
  ].join('\n');

  const tree = unified().use(remarkParse).use(remarkCjkFriendly).use(remarkMdx).parse(markdown) as {
    children: Array<{
      children: Array<{
        children: Array<{
          children: Array<{ type: string; children?: Array<{ type: string }> }>;
        }>;
      }>;
    }>;
  };

  const listItems = tree.children[0].children;
  assert.equal(listItems[0].children[0].children[0].type, 'strong');
  assert.equal(listItems[1].children[0].children[1].type, 'strong');
  const linkChildren = listItems[2].children[0].children[0].children ?? [];
  assert.ok(linkChildren.some((node) => node.type === 'strong'));
});

test('MDXEditor 底层 micromark 与 toMarkdown 往返保持无损且不转义外侧汉字', async () => {
  const { fromMarkdown } = await import(
    '../../node_modules/.pnpm/mdast-util-from-markdown@2.0.3/node_modules/mdast-util-from-markdown/index.js'
  );
  const { toMarkdown } = await import(
    '../../node_modules/.pnpm/mdast-util-to-markdown@2.1.2/node_modules/mdast-util-to-markdown/index.js'
  );
  const { gfmStrikethrough } = await import(
    '../../node_modules/.pnpm/micromark-extension-gfm-strikethrough@2.1.0/node_modules/micromark-extension-gfm-strikethrough/index.js'
  );
  const { gfmStrikethroughFromMarkdown, gfmStrikethroughToMarkdown } = await import(
    '../../node_modules/.pnpm/mdast-util-gfm-strikethrough@2.0.0/node_modules/mdast-util-gfm-strikethrough/index.js'
  );

  const md = [
    '* **SDK（Software Development Kit，软件开发工具包）**关注的是如何把某个平台、服务或能力封装成易于使用的开发接口。',
    '* 这是**（重要）**提示，以及~~（旧版）~~说明。',
  ].join('\n');

  const tree = fromMarkdown(md, {
    extensions: [gfmStrikethrough(), cjkMicromarkExtension(), cjkStrikethroughMicromarkExtension()],
    mdastExtensions: [gfmStrikethroughFromMarkdown()],
  });
  const listItems = tree.children[0].type === 'list' ? tree.children[0].children : [];
  assert.equal(listItems[0].children[0].type, 'paragraph');
  assert.equal(listItems[0].children[0].children[0].type, 'strong');

  const serialized = toMarkdown(tree, {
    listItemIndent: 'one',
    extensions: [gfmStrikethroughToMarkdown(), cjkToMarkdownExtension()],
  });
  assert.equal(serialized.trim(), md);
  assert.ok(!serialized.includes('&#x'));
  assert.ok(!serialized.includes('\\*\\*'));
});
