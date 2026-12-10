import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { composeDraftSource } from '../../packages/pageel-workbench/integration/draft-source';
import {
  resolveImportedDraftTarget,
  suggestedImportSlug,
} from '../../packages/pageel-workbench/integration/import-content';
import {
  resolveExistingContentTarget,
  resolveNewContentTarget,
} from '../../src/lib/content-routing';
import { parseSourceDocument, updateSourceFields } from '../../src/lib/content-source';

test('新建文章目标与站点实际的中英文 URL 规则一致', () => {
  assert.deepEqual(resolveNewContentTarget({ collection: 'blog', lang: 'zh', slug: 'hello' }), {
    collection: 'blog',
    lang: 'zh',
    format: 'mdx',
    slug: 'hello',
    path: 'content/blog/hello-zh.mdx',
    entryId: 'hello-zh',
    publicPath: '/zh/blog/hello',
    publicUrl: 'https://imiles.me/zh/blog/hello',
  });
  assert.equal(
    resolveNewContentTarget({ collection: 'stories', lang: 'zh', slug: 'hello' }).publicPath,
    '/zh/stories/hello',
  );
  assert.equal(
    resolveExistingContentTarget('stories', 'zh', 'content/stories/fragments.md').publicPath,
    '/zh/stories/fragments',
  );
  const fragments = resolveNewContentTarget({
    collection: 'stories',
    lang: 'en',
    slug: 'fragments',
  });
  assert.equal(fragments.path, 'content/stories/fragments-en.md');
  assert.equal(fragments.publicPath, '/stories/fragments');
  assert.deepEqual(
    resolveNewContentTarget({ collection: 'stories', lang: 'en', slug: 'fragment' }),
    fragments,
  );
  for (const slug of ['', '../x', '含中文', 'a/b', 'A', 'a--b']) {
    assert.throws(() => resolveNewContentTarget({ collection: 'blog', lang: 'en', slug }));
  }
  assert.throws(() =>
    resolveNewContentTarget({ collection: 'stories', lang: 'en', slug: 'a', format: 'mdx' }),
  );
});

test('中文文件名导入需要显式指定地址标识', () => {
  const filename = '中文文章.md';
  assert.equal(suggestedImportSlug(filename, { title: '中文文章' }), '');
  assert.throws(() => resolveImportedDraftTarget('blog', 'zh', filename, ''));
});

test('真实 MDX 打开关闭逐字保真，更新属性保留正文和未改 YAML', () => {
  const source = readFileSync('content/blog/miles.mdx', 'utf8');
  const parsed = parseSourceDocument(source);
  assert.ok(parsed.hasFrontmatter);
  assert.equal(updateSourceFields(source, {}), source);
  assert.equal(updateSourceFields(source, { title: parsed.fields.title }), source);
  const changes = { title: '新的标题', shareText: '新的分享文案' };
  const updated = parseSourceDocument(updateSourceFields(source, changes));
  assert.deepEqual(updated.fields, { ...parsed.fields, ...changes });
  assert.equal(updated.body, parsed.body);
});

test('字段级 YAML 更新保留注释、换行风格与故事正文', () => {
  const source = '---\r\ntitle: old # 注释\r\ntags: [one, two]\r\n---\r\n\r\n我醒来。\r\n';
  const updated = updateSourceFields(source, { title: 'new', tags: ['one', 'three'] });
  assert.ok(updated.includes('title: "new" # 注释'));
  assert.ok(updated.includes('tags: ["one","three"]'));
  assert.equal(parseSourceDocument(updated).body, '\r\n\r\n我醒来。\r\n');
  assert.equal(
    updateSourceFields('正文\n', { title: '新文稿' }),
    '---\ntitle: "新文稿"\n---\n正文\n',
  );
});

test('编辑台只改属性或正文时保留另一部分，真实 MDX 可无编辑往返', () => {
  const source = readFileSync('content/blog/miles.mdx', 'utf8');
  const { fields, body } = parseSourceDocument(source);
  assert.equal(composeDraftSource(source, fields, fields, body, false), source);
  const withTitle = composeDraftSource(
    source,
    fields,
    { ...fields, title: '修订标题' },
    body.trim(),
    false,
  );
  assert.equal(parseSourceDocument(withTitle).body, body);
  const withBody = composeDraftSource(source, fields, fields, `${body}\n新增内容`, true);
  assert.equal(withBody.slice(0, -'\n新增内容'.length), source);
  const replacement = "import { Highlighter } from 'highlighter';";
  const replaced = parseSourceDocument(
    composeDraftSource(source, fields, fields, replacement, true),
  );
  assert.deepEqual(replaced.fields, fields);
  assert.equal(replaced.body, `\n${replacement}`);
});
