import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { buildBoundaries } from '../../scripts/build-boundaries.mjs';
import { extractHeadingsFromHtml } from '../../src/lib/content-headings.ts';

test('类型检查覆盖站点源码和工作台，跳过复制的 vendor 资源', () => {
  const config = JSON.parse(readFileSync('tsconfig.json', 'utf8'));
  const extensions = [
    { extension: '.astro', isMixedContent: true, scriptKind: ts.ScriptKind.Deferred },
  ];
  const project = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    process.cwd(),
    undefined,
    undefined,
    undefined,
    extensions,
  );
  for (const file of [
    '/src/layouts/BaseLayout.astro',
    '/src/server/content/read-repository.ts',
    '/packages/pageel-workbench/upstream/components/PostDetailView.tsx',
    '/public/sw.js',
  ]) {
    assert.ok(
      project.fileNames.some((name) => name.endsWith(file)),
      `类型检查未覆盖 ${file}`,
    );
  }
  assert.ok(!project.fileNames.some((name) => name.includes('/public/vendor/')));
});

test('文章目录提取二级和三级标题及正文文本', () => {
  assert.deepEqual(
    extractHeadingsFromHtml(
      '<h1 id="top">忽略</h1><h2 id="hello"><b>你好</b></h2><h3 id="detail">详情</h3>',
    ),
    [
      { depth: 2, slug: 'hello', text: '你好' },
      { depth: 3, slug: 'detail', text: '详情' },
    ],
  );
});

test('SSR 构建拒绝浏览器专属模块', () => {
  for (const id of [
    '/x/node_modules/three/build/three.js',
    '/x/node_modules/@react-three/fiber/index.js',
    '/x/node_modules/@mdxeditor/editor/index.js',
    '/x/src/components/admin/AdminApp.tsx',
  ]) {
    const plugin = buildBoundaries();
    plugin.configResolved({ build: { ssr: true } });
    assert.throws(
      () =>
        plugin.generateBundle.call(
          {
            error(message) {
              throw new Error(message);
            },
          },
          {},
          {
            x: {
              type: 'chunk',
              code: 'x',
              fileName: 'x.js',
              modules: { [id]: { renderedLength: 1 } },
            },
          },
        ),
      /浏览器专属/,
    );
  }
});
