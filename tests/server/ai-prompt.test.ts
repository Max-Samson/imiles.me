import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BLOG_ALLOWED_COMPONENTS,
  buildSystemPrompt,
  formatWritingTaskPrompt,
} from '../../src/server/admin/ai/prompt';

test('系统提示词包含允许使用的博客组件', () => {
  const prompt = buildSystemPrompt();
  for (const component of BLOG_ALLOWED_COMPONENTS) {
    assert.ok(prompt.includes(`<${component}>`));
  }
});

test('写作任务包含任务类型、创作需求、参考正文和选中文本', () => {
  const request = {
    task: 'polish',
    prompt: '润色下面这段文字',
    currentContent: '现有文章正文',
    selectedText: '需要润色的段落',
  } as const;
  const prompt = formatWritingTaskPrompt(request);

  for (const value of Object.values(request)) {
    assert.ok(prompt.includes(value), `写作任务缺少输入：${value}`);
  }
});

test('未提供的参考内容不会产生空段落', () => {
  const prompt = formatWritingTaskPrompt({
    task: 'outline',
    prompt: '设计文章大纲',
  });

  assert.ok(!prompt.includes('【参考已有正文】'));
  assert.ok(!prompt.includes('【选中的目标段落】'));
});
