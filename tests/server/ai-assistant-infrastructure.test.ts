import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorkbenchBridge, type WorkbenchEditorTarget } from '@milesming/ai-assistant/adapters';
import { getCodeBlockOptions, resolveCodeLineHeight } from '@milesming/ai-assistant/client';
import { AiForbiddenError, AiGatewayError } from '@milesming/ai-assistant/core';
import {
  AssistantSecurityGuard,
  CloudflareAiGatewayDriver,
  createSseStreamResponse,
  forwardAiGatewayStream,
} from '@milesming/ai-assistant/server';
import {
  extractArticleContext,
  mergeSystemPromptWithContext,
  parseFrontmatterQuick,
} from '../../src/server/admin/ai/context-adapter';
import { buildSystemPrompt, formatWritingTaskPrompt } from '../../src/server/admin/ai/prompt';

test('AI Gateway 驱动器：正确构造 Universal Endpoint 与网关请求头', () => {
  const driver = new CloudflareAiGatewayDriver({
    accountId: 'acc-12345',
    gatewayId: 'imiles-gateway',
    apiToken: 'cf-secret-token',
    defaultProvider: 'openai',
  });

  // Universal Endpoint 验证
  assert.equal(
    driver.getEndpoint('deepseek'),
    'https://gateway.ai.cloudflare.com/v1/acc-12345/imiles-gateway/deepseek/chat/completions',
  );
  assert.equal(
    driver.getEndpoint(),
    'https://gateway.ai.cloudflare.com/v1/acc-12345/imiles-gateway/openai/chat/completions',
  );

  // 网关指令 Headers 验证 (缓存与鉴权)
  const cachedHeaders = driver.buildHeaders({}, { cacheTtl: 3600 });
  assert.equal(cachedHeaders.get('cf-aig-authorization'), 'Bearer cf-secret-token');
  assert.equal(cachedHeaders.get('cf-aig-cache-ttl'), '3600');
  assert.equal(cachedHeaders.get('cf-aig-skip-cache'), null);

  // 创作跳过缓存与日志脱敏 (保护隐私草稿)
  const privateHeaders = driver.buildHeaders({}, { skipCache: true, skipLogging: true });
  assert.equal(privateHeaders.get('cf-aig-skip-cache'), 'true');
  assert.equal(privateHeaders.get('cf-aig-collect-log'), 'false');
});

test('安全守卫：身份校验与上下文截断', () => {
  // 管理员权限检查
  assert.throws(
    () => AssistantSecurityGuard.assertAdmin({ isAdmin: false }),
    (err: unknown) =>
      err instanceof AiForbiddenError && (err as AiForbiddenError).statusCode === 403,
  );
  assert.doesNotThrow(() => AssistantSecurityGuard.assertAdmin({ isAdmin: true }));

  // 对话历史净化与截断
  const rawHistory = [
    { role: 'user', content: 'hello' },
    { role: 'assistant', content: 'hi' },
    { role: 'malicious-role', content: 'test' },
    { role: 'user', content: 'a'.repeat(9000) },
  ];

  const cleaned = AssistantSecurityGuard.sanitizeMessages(rawHistory, 2, 500);
  // 保留最近 2 轮
  assert.equal(cleaned.length, 2);
  // 非法 role 降级为 user
  assert.equal(cleaned[0].role, 'user');
  assert.equal(cleaned[0].content, 'test');
  // 超长单条消息被截断至 500 字符
  assert.equal(cleaned[1].content.length, 500);
});

test('工作台回写桥梁：覆写、光标插入与 Frontmatter 元数据同步', () => {
  let bodyState = '# 原文标题\n\n初始段落内容。';
  let frontmatterState: Record<string, unknown> = {
    title: '旧标题',
    description: '旧描述',
    tags: ['astro'],
  };
  let versionCount = 0;
  let isDirty = false;

  const target: WorkbenchEditorTarget = {
    getCurrentBody: () => bodyState,
    setBody: (val) => {
      bodyState = val;
    },
    getFrontmatter: () => frontmatterState,
    setFrontmatter: (updater) => {
      frontmatterState = updater(frontmatterState);
    },
    bumpVersion: () => {
      versionCount++;
    },
    markDirty: () => {
      isDirty = true;
    },
  };

  const bridge = new WorkbenchBridge(target);

  // 1. 全文覆写
  bridge.replaceContent('# 新文章标题\n\n全新生成的正文内容。');
  assert.equal(bodyState, '# 新文章标题\n\n全新生成的正文内容。');
  assert.equal(versionCount, 1);
  assert.equal(isDirty, true);

  // 2. 光标处插入
  isDirty = false;
  bridge.insertAtCursor('\n【插入的重点分析】\n', 8);
  assert.ok(bodyState.includes('【插入的重点分析】'));
  assert.equal(versionCount, 2);
  assert.equal(isDirty, true);

  // 3. 元数据应用与去重合并
  bridge.applyMetadata({
    title: 'AI 优化后标题',
    description: '自动提取的精炼摘要',
    tags: ['react', 'cloudflare', 'ai'],
    shareText: '推荐阅读这篇全栈文章',
  });

  assert.equal(frontmatterState.title, 'AI 优化后标题');
  assert.equal(frontmatterState.description, '自动提取的精炼摘要');
  assert.deepEqual(frontmatterState.tags, ['astro', 'react', 'cloudflare', 'ai']);
  assert.equal(frontmatterState.shareText, '推荐阅读这篇全栈文章');
});

test('上下文与 Prompt 编排：文章截断、Frontmatter 快速解析与系统提示词', () => {
  const sampleMarkdown = `---
title: 测试文章
tags: cf
---

这是正文第一段。
这是正文第二段。`;

  // 快速 Frontmatter 解析
  const { frontmatter, body } = parseFrontmatterQuick(sampleMarkdown);
  assert.equal(frontmatter.title, '测试文章');
  assert.equal(frontmatter.tags, 'cf');
  assert.ok(body.includes('这是正文第一段'));

  // 文章上下文截断
  const longText = 'x'.repeat(5000);
  const truncated = extractArticleContext(longText, 100);
  assert.ok(truncated.length <= 150);
  assert.ok(truncated.includes('已截断'));

  // 系统提示词组装
  const systemPrompt = buildSystemPrompt();
  assert.ok(systemPrompt.includes('中英文空格规范'));
  assert.ok(systemPrompt.includes('ExploreCard'));
  assert.ok(systemPrompt.includes('KaTeX'));

  const mergedPrompt = mergeSystemPromptWithContext('基础规则', '当前编辑内容');
  assert.ok(mergedPrompt.includes('基础规则'));
  assert.ok(mergedPrompt.includes('当前编辑内容'));

  const taskPrompt = formatWritingTaskPrompt({
    task: 'polish',
    prompt: '请调整语气',
    currentContent: '原始草稿',
  });
  assert.ok(taskPrompt.includes('【任务类型】: polish'));
  assert.ok(taskPrompt.includes('原始草稿'));
});

test('流式透传：SSE 响应头构造与异常处理', async () => {
  const encoder = new TextEncoder();
  const mockStream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode('data: {"delta":"hello"}\n\n'));
      controller.close();
    },
  });

  const response = createSseStreamResponse(mockStream);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'text/event-stream; charset=utf-8');
  assert.equal(response.headers.get('Cache-Control'), 'no-cache, no-transform');

  // 模拟上游网关报错
  const driver = new CloudflareAiGatewayDriver({
    accountId: 'acc',
    gatewayId: 'gw',
  });

  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      new Response('Gateway Timeout', { status: 504, statusText: 'Gateway Timeout' });

    await assert.rejects(
      async () =>
        forwardAiGatewayStream({
          gateway: driver,
          apiKey: 'test-key',
          model: 'gpt-4o',
          messages: [{ role: 'user', content: 'hi' }],
        }),
      (err: unknown) => err instanceof AiGatewayError && (err as AiGatewayError).statusCode === 504,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('代码块排版配置：lineHeight 防御性解析，避免被第三方库拼接为小数 px', () => {
  // 1. 默认配置返回合法的像素值 (20px)
  const defaultOpts = getCodeBlockOptions(false);
  assert.equal(defaultOpts.fontSize, 12);
  assert.equal(defaultOpts.lineHeight, 20);

  // 2. 防御性转换：若传入小数倍数 1.6 时，自动转为 12 * 1.6 = 19px，防止第三方库渲染出 line-height: 1.6px
  assert.equal(resolveCodeLineHeight(1.6, 12), 19);
  assert.equal(resolveCodeLineHeight(1.5, 12), 18);

  // 3. 传入合法像素值时保持原样
  assert.equal(resolveCodeLineHeight(20, 12), 20);
  assert.equal(resolveCodeLineHeight(24, 16), 24);

  // 4. 空值安全兜底
  assert.equal(resolveCodeLineHeight(undefined, 12), 20);
  assert.equal(resolveCodeLineHeight(-1, 12), 20);
});
