import { AiGatewayError } from '../core/errors';
import type { ChatMessage, StreamControlOptions } from '../core/types';
import type { CloudflareAiGatewayDriver } from './gateway';

export interface EdgeStreamRequestParams {
  gateway: CloudflareAiGatewayDriver;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  systemPrompt?: string;
  provider?: string;
  options?: StreamControlOptions;
  thinking?: boolean;
  responseFormat?: 'json_object';
  signal?: AbortSignal;
}

/**
 * 构造标准 SSE 流式 Response
 */
export function createSseStreamResponse(stream: ReadableStream<Uint8Array>): Response {
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

/**
 * 通过 Cloudflare AI Gateway 执行流式转发
 */
export async function forwardAiGatewayStream(params: EdgeStreamRequestParams): Promise<Response> {
  const {
    gateway,
    apiKey,
    model,
    messages,
    systemPrompt,
    provider,
    options,
    thinking,
    responseFormat,
    signal,
  } = params;

  const endpoint = gateway.getEndpoint(provider);
  const customHeaders: Record<string, string> = {};
  const providerKey = apiKey.trim();
  if (providerKey && providerKey !== 'managed-by-cf-gateway') {
    customHeaders.Authorization = `Bearer ${providerKey}`;
  }
  const headers = gateway.buildHeaders(customHeaders, options);

  const payloadMessages: Array<{ role: string; content: string }> = [];
  if (systemPrompt) {
    payloadMessages.push({ role: 'system', content: systemPrompt });
  }
  for (const m of messages) {
    payloadMessages.push({ role: m.role, content: m.content });
  }

  const body = JSON.stringify({
    model,
    messages: payloadMessages,
    stream: true,
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens,
    thinking: thinking === undefined ? undefined : { type: thinking ? 'enabled' : 'disabled' },
    response_format: responseFormat ? { type: responseFormat } : undefined,
  });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body,
    signal,
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new AiGatewayError(`AI Gateway 请求失败 [HTTP ${response.status}]`, response.status);
  }

  if (!response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) {
    await response.body?.cancel().catch(() => {});
    throw new AiGatewayError('AI Gateway 返回了无效的流式响应', 502);
  }

  return createSseStreamResponse(response.body);
}
