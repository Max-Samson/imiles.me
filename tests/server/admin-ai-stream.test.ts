import assert from 'node:assert/strict';
import { test } from 'node:test';
import { streamAssistantReply } from '../../src/components/admin/ai-assistant/stream-chat';
import { DEFAULT_MODEL } from '../../src/shared/ai/models';

const bytes = new TextEncoder();

test('SSE 解析分片 UTF-8、推理和正文，并在 DONE 时结束', async (context) => {
  const wire = bytes.encode(
    ': heartbeat\r\n\r\ndata: {"choices":[{"delta":{"reasoning_content":"推理"}}]}\r\n\r\n' +
      'data: {"choices":[{"delta":{"content":"正文"}}]}\n\ndata: [DONE]\n\n',
  );
  context.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of wire) controller.enqueue(Uint8Array.of(byte));
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      ),
  );
  const updates: unknown[] = [];
  await streamAssistantReply({
    messages: [],
    model: DEFAULT_MODEL,
    signal: AbortSignal.timeout(1000),
    onDelta: (content, reasoning) => updates.push({ content, reasoning }),
  });
  assert.deepEqual(updates, [
    { content: '', reasoning: '推理' },
    { content: '正文', reasoning: '推理' },
  ]);
});

test('SSE 解析拒绝流内错误、空回复和意外中断', async (context) => {
  for (const [wire, error] of [
    ['data: {"error":{"message":"private upstream details"}}\n\n', /上游生成失败/],
    ['data: [DONE]\n\n', /没有返回正文/],
    ['data: {"choices":[{"delta":{"content":"部分回复"}}]}\n\n', /意外中断/],
  ] as const) {
    const mock = context.mock.method(
      globalThis,
      'fetch',
      async () => new Response(wire, { headers: { 'Content-Type': 'text/event-stream' } }),
    );
    await assert.rejects(
      streamAssistantReply({
        messages: [],
        model: DEFAULT_MODEL,
        signal: AbortSignal.timeout(1000),
        onDelta() {},
      }),
      error,
    );
    mock.mock.restore();
  }
});
