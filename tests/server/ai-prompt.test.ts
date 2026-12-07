import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BLOG_ALLOWED_COMPONENTS,
  buildSystemPrompt,
  formatWritingTaskPrompt,
} from '../../src/server/admin/ai/prompt';

test('系统提示词保留既定的技术能力与写作原则', () => {
  const prompt = buildSystemPrompt();

  assert.ok(prompt.includes('Staff Full-Stack Engineer'));
  assert.ok(prompt.includes('## 技术能力'));
  assert.ok(prompt.includes('Network & Systems'));
  assert.ok(prompt.includes('现象 → 原因 → 验证 → 解决 → 验证修复 → 预防'));
  assert.ok(prompt.includes('准确 > 华丽'));
  assert.ok(prompt.includes('$E = mc^2$'));
  assert.ok(prompt.includes('```typescript'));
  for (const component of BLOG_ALLOWED_COMPONENTS) {
    assert.ok(prompt.includes(`<${component}>`));
  }
});

test('写作任务包含任务类型、创作需求与参考正文', () => {
  const prompt = formatWritingTaskPrompt({
    task: 'polish',
    prompt: '润色下面这段文字',
    currentContent: '现有文章正文',
    selectedText: '需要润色的段落',
  });

  assert.ok(prompt.includes('【任务类型】: polish'));
  assert.ok(prompt.includes('【创作需求】:\n润色下面这段文字'));
  assert.ok(prompt.includes('【参考已有正文】:\n现有文章正文'));
  assert.ok(prompt.includes('【选中的目标段落】:\n需要润色的段落'));
});

test('未提供的参考内容不会产生空段落', () => {
  const prompt = formatWritingTaskPrompt({
    task: 'outline',
    prompt: '设计文章大纲',
  });

  assert.ok(!prompt.includes('【参考已有正文】'));
  assert.ok(!prompt.includes('【选中的目标段落】'));
  assert.equal(prompt.split('\n\n').length, 2);
});
