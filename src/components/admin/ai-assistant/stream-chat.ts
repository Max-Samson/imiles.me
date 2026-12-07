import type { WritingTaskRequest } from '@milesming/ai-assistant/core';
import type { AiModelOption } from '@/shared/ai/models';
import type { ChatMessageItem } from './types';

interface StreamAssistantReplyOptions {
  messages: ChatMessageItem[];
  model: AiModelOption;
  signal: AbortSignal;
  writing?: WritingTaskRequest;
  onDelta: (content: string, reasoning: string) => void;
}

async function readErrorMessage(response: Response): Promise<string> {
  if (response.headers.get('Content-Type')?.includes('application/json')) {
    const body = await response.json().catch(() => null);
    if (typeof body?.error?.message === 'string') return body.error.message;
  }
  return `AI 请求失败（HTTP ${response.status}）`;
}

interface ChatChunk {
  error?: unknown;
  choices?: Array<{
    finish_reason?: string;
    delta?: { content?: string; reasoning_content?: string };
  }>;
}

/** 解码网关的 Chat Completions SSE，分别回传累计正文与推理。 */
export async function streamAssistantReply({
  messages,
  model,
  signal,
  writing,
  onDelta,
}: StreamAssistantReplyOptions): Promise<void> {
  const response = await fetch(writing ? '/api/v1/admin/cms/ai/chat' : '/api/v1/admin/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: messages
        .filter(({ content, status }) => content.trim() && status !== 'error')
        .slice(-12)
        .map(({ role, content }) => ({ role, content: content.slice(0, 6000) })),
      model: model.id,
      provider: model.provider,
      writing,
    }),
    signal,
  });

  if (!response.ok) throw new Error(await readErrorMessage(response));
  if (!response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) {
    throw new Error('未收到有效的 AI 流式响应');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let content = '';
  let reasoning = '';
  let buffer = '';
  let dataLines: string[] = [];

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error('AI 响应意外中断，请重试');

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
        if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).replace(/^ /, ''));
        }
        if (line || !dataLines.length) continue;

        const data = dataLines.join('\n');
        dataLines = [];
        if (data === '[DONE]') {
          if (!content.trim()) throw new Error('AI 没有返回正文，请重试');
          return;
        }

        let event: ChatChunk | null;
        try {
          event = JSON.parse(data);
        } catch {
          throw new Error('AI 网关返回了无效的流式数据');
        }
        if (event?.error) throw new Error('AI 上游生成失败，请重试');
        const choice = event?.choices?.[0];
        if (choice?.finish_reason === 'length')
          throw new Error('AI 回复达到长度上限，请缩小任务范围后重试');
        const delta = choice?.delta;
        const nextContent = typeof delta?.content === 'string' ? delta.content : '';
        const nextReasoning =
          typeof delta?.reasoning_content === 'string' ? delta.reasoning_content : '';
        if (nextContent || nextReasoning) {
          content += nextContent;
          reasoning += nextReasoning;
          onDelta(content, reasoning);
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
