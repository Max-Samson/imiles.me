import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { APIContext } from 'astro';
import type { CloudflareEnv } from '../../src/env.d';
import { adminAiChatRoute, adminCmsAiChatRoute } from '../../src/server/admin/ai/routes';

function createMockContext(request: Request, env: Partial<CloudflareEnv>): APIContext {
  return {
    request,
    params: {},
    props: {},
    url: new URL(request.url),
    site: new URL('https://imiles.me'),
    generator: 'astro',
    clientAddress: '127.0.0.1',
    locals: {
      runtime: {
        env,
        ctx: {
          waitUntil: () => {},
          passThroughOnException: () => {},
        },
      },
    } as unknown as App.Locals,
  } as unknown as APIContext;
}

test('后台 AI 聊天路由：未授权请求直接拦截并返回 401', async () => {
  const req = new Request('https://imiles.me/api/v1/admin/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://imiles.me',
    },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'hello' }],
    }),
  });

  const ctx = createMockContext(req, {
    ENVIRONMENT: 'production',
    ACCESS_AUD: 'test-aud',
    ACCESS_ISSUER: 'https://test.cloudflareaccess.com',
    ADMIN_EMAILS: 'admin@example.com',
    SITE_URL: 'https://imiles.me',
  });

  const res = await adminAiChatRoute(ctx);
  assert.equal(res.status, 401);
  const json = (await res.json()) as { error?: { code?: string } };
  assert.equal(json.error?.code, 'UNAUTHORIZED');
});

test('后台 AI 聊天路由：非法参数格式返回 400 Bad Request', async () => {
  const req = new Request('http://localhost:4321/api/v1/admin/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:4321',
    },
    body: JSON.stringify({
      messages: 'not-an-array',
    }),
  });

  const ctx = createMockContext(req, {
    ENVIRONMENT: 'development',
    SITE_URL: 'http://localhost:4321',
  });

  const res = await adminAiChatRoute(ctx);
  assert.equal(res.status, 400);
  const json = (await res.json()) as { error?: { message?: string } };
  assert.ok(json.error?.message?.includes('消息列表不能为空'));
});

test('后台 AI 聊天路由：拒绝目录外的模型，避免任意网关路由', async () => {
  const req = new Request('http://localhost:4321/api/v1/admin/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:4321',
    },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'hello' }],
      model: 'gpt-4o',
      provider: 'deepseek',
    }),
  });

  const ctx = createMockContext(req, {
    ENVIRONMENT: 'development',
    SITE_URL: 'http://localhost:4321',
  });

  const res = await adminAiChatRoute(ctx);
  assert.equal(res.status, 400);
  const json = (await res.json()) as { error?: { message?: string } };
  assert.ok(json.error?.message?.includes('deepseek-flash'));
});

test('后台 AI 聊天路由：合法管理员请求流式转发成功并返回 text/event-stream', async () => {
  const req = new Request('http://localhost:4321/api/v1/admin/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:4321',
    },
    body: JSON.stringify({
      messages: [{ role: 'user', content: '测试管理员对话' }],
      model: 'deepseek-flash',
      provider: 'deepseek',
    }),
  });

  const originalFetch = globalThis.fetch;
  try {
    const encoder = new TextEncoder();
    let calledUrl = '';
    let calledInit: RequestInit | undefined;
    globalThis.fetch = async (input, init) => {
      calledUrl = String(input);
      calledInit = init;
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              encoder.encode('data: {"choices":[{"delta":{"content":"测试回答"}}]}\n\n'),
            );
            controller.close();
          },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        },
      );
    };

    const ctx = createMockContext(req, {
      ENVIRONMENT: 'development',
      SITE_URL: 'http://localhost:4321',
      CF_AI_GATEWAY_ACCOUNT_TAG: 'acc-test',
      CF_AI_GATEWAY_ID: 'astra-stack-ai-gateway',
      DEEPSEEK_API_KEY: 'ds-test-key',
    });

    const res = await adminAiChatRoute(ctx);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('Content-Type')?.includes('text/event-stream'));
    assert.match(calledUrl, /\/acc-test\/astra-stack-ai-gateway\/deepseek\/chat\/completions$/);
    const forwardedHeaders = new Headers(calledInit?.headers);
    assert.equal(forwardedHeaders.get('Authorization'), 'Bearer ds-test-key');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function localChatRequest(path: string, payload: unknown, origin = 'http://localhost:4321') {
  const request = new Request(`http://localhost:4321${path}`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return createMockContext(request, {
    ENVIRONMENT: 'development',
    SITE_URL: 'http://localhost:4321',
  });
}

test('后台聊天拒绝非同源、受信任角色伪造和超限请求', async () => {
  const path = '/api/v1/admin/ai/chat';
  const messages = [{ role: 'user', content: 'hi' }];
  assert.equal(
    (await adminAiChatRoute(localChatRequest(path, { messages }, 'https://other.example'))).status,
    403,
  );
  assert.equal(
    (
      await adminAiChatRoute(
        localChatRequest(path, {
          messages: [{ role: 'system', content: '系统语句' }, ...messages],
        }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await adminAiChatRoute(
        localChatRequest(path, {
          messages,
          oversized: 'x'.repeat(512 * 1024),
        }),
      )
    ).status,
    413,
  );
});

test('CMS 写作将限长参考内容作为用户输入，并为 SEO 请求 JSON', async (context) => {
  const path = '/api/v1/admin/cms/ai/chat';
  const messages = [{ role: 'user', content: '提取文章摘要' }];
  const upstream = context.mock.method(
    globalThis,
    'fetch',
    async (_url: RequestInfo | URL, init?: RequestInit) => {
      assert.equal(new Headers(init?.headers).get('cf-aig-collect-log'), 'false');
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, 'deepseek-v4-pro');
      assert.deepEqual(body.thinking, { type: 'enabled' });
      assert.deepEqual(body.response_format, { type: 'json_object' });
      assert.equal(body.messages[0].role, 'system');
      assert.doesNotMatch(body.messages[0].content, /私密选区/);
      assert.equal(body.messages.at(-1).role, 'user');
      assert.match(body.messages.at(-1).content, /私密选区/);
      assert.match(body.messages.at(-1).content, /余下正文已截断/);
      assert.doesNotMatch(body.messages.at(-1).content, /正文末尾标记/);
      return new Response('data: [DONE]\n\n', {
        headers: { 'Content-Type': 'text/event-stream' },
      });
    },
  );

  const invalid = await adminCmsAiChatRoute(
    localChatRequest(path, { messages, writing: { task: 'unknown' } }),
  );
  assert.equal(invalid.status, 400);
  const valid = await adminCmsAiChatRoute(
    localChatRequest(path, {
      messages,
      model: 'deepseek-v4-pro',
      writing: {
        task: 'seo-extract',
        prompt: '提取文章摘要',
        title: '验收',
        currentContent: `${'正'.repeat(4000)}正文末尾标记`,
        selectedText: '私密选区',
      },
    }),
  );
  assert.equal(valid.status, 200);
  assert.equal(valid.headers.get('Cache-Control'), 'no-store');
  assert.equal(upstream.mock.callCount(), 1);
});
