import type { WritingTaskRequest } from '@milesming/ai-assistant/core';
import { CloudflareAiGatewayDriver, forwardAiGatewayStream } from '@milesming/ai-assistant/server';
import { resolveAiModel, SUPPORTED_MODELS } from '../../../shared/ai/models';
import { AppError, RateLimitError, ValidationError } from '../../errors';
import { defineRestRoute } from '../../rest';
import { readBoundedBytes } from '../../rest/body';
import { authorizeAdmin } from '../../security/access';
import { requireSameOrigin } from '../../security/origin';
import { extractArticleContext } from './context-adapter';
import { buildSystemPrompt, formatWritingTaskPrompt } from './prompt';

const WRITING_TASKS = ['draft', 'outline', 'polish', 'expand', 'seo-extract', 'translate'] as const;

function readWritingTask(raw: unknown): WritingTaskRequest {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const task = WRITING_TASKS.find((value) => value === data.task);
  const prompt = typeof data.prompt === 'string' ? data.prompt.trim().slice(0, 6000) : '';
  if (!task || !prompt) throw new ValidationError('请选择写作任务并填写创作需求');

  return {
    task,
    prompt,
    currentContent:
      typeof data.currentContent === 'string'
        ? extractArticleContext(data.currentContent)
        : undefined,
    selectedText:
      typeof data.selectedText === 'string' ? data.selectedText.trim().slice(0, 2000) : undefined,
    title: typeof data.title === 'string' ? data.title.trim().slice(0, 300) : undefined,
    targetLocale:
      data.targetLocale === 'zh' || data.targetLocale === 'en' ? data.targetLocale : undefined,
    collection: data.collection === 'stories' ? 'stories' : 'blog',
  };
}

function readConversation(raw: unknown) {
  if (!Array.isArray(raw) || !raw.length) throw new ValidationError('消息列表不能为空');
  const messages = raw.slice(-12).map((message: unknown) => {
    const row = message && typeof message === 'object' ? (message as Record<string, unknown>) : {};
    if (
      (row.role !== 'user' && row.role !== 'assistant') ||
      typeof row.content !== 'string' ||
      !row.content.trim()
    ) {
      throw new ValidationError('对话仅接受非空的用户与助手消息');
    }
    return { role: row.role, content: row.content.trim().slice(0, 6000) } as const;
  });
  if (messages.at(-1)?.role !== 'user') throw new ValidationError('最后一条消息必须来自用户');
  return messages;
}

function createChatRoute(surface: 'admin' | 'cms') {
  return defineRestRoute({
    POST: async ({ env }, { request }) => {
      if (request.headers.has('Origin')) requireSameOrigin(request, env);
      const actor = await authorizeAdmin(
        request,
        env,
        surface === 'cms' ? 'admin:write' : 'admin:read',
      );
      if (actor.kind !== 'service' && !request.headers.has('Origin'))
        requireSameOrigin(request, env);

      if (env.AI_CHAT_RATE_LIMITER) {
        const { success } = await env.AI_CHAT_RATE_LIMITER.limit({ key: actor.id });
        if (!success) throw new RateLimitError('AI 请求过于频繁，请稍后重试');
      }

      const bytes = await readBoundedBytes(request.body, 512 * 1024);
      let payload: Record<string, unknown>;
      try {
        const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError();
        payload = data as Record<string, unknown>;
      } catch {
        throw new ValidationError('请求体不是合法的 JSON 对象');
      }

      const messages = readConversation(payload.messages);
      const selectedModel = resolveAiModel(payload.model, payload.provider);
      if (!selectedModel) {
        throw new ValidationError(
          `不支持的模型配置，可用模型：${SUPPORTED_MODELS.map(({ id }) => id).join(', ')}`,
        );
      }

      const writing = surface === 'cms' ? readWritingTask(payload.writing) : undefined;
      const { id: model, provider, reasoning } = selectedModel;
      const gateway = new CloudflareAiGatewayDriver({
        accountId:
          env.CF_AI_GATEWAY_ACCOUNT_TAG ||
          env.CLOUDFLARE_ACCOUNT_ID ||
          '4e43dbdc3855c41ab85cb84837885775',
        gatewayId: env.CF_AI_GATEWAY_ID || 'astra-stack-ai-gateway',
        apiToken: env.AI_GATEWAY_TOKEN,
        defaultProvider: provider,
      });

      try {
        return await forwardAiGatewayStream({
          gateway,
          apiKey: (provider === 'deepseek' ? env.DEEPSEEK_API_KEY : env.OPENAI_API_KEY) ?? '',
          model,
          provider,
          messages: writing
            ? [
                ...messages.slice(0, -1),
                { role: 'user', content: formatWritingTaskPrompt(writing) },
              ]
            : messages,
          systemPrompt: buildSystemPrompt(writing),
          responseFormat: writing?.task === 'seo-extract' ? 'json_object' : undefined,
          thinking: provider === 'deepseek' ? reasoning : undefined,
          options: { skipCache: true, skipLogging: true, maxTokens: 8192 },
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(180_000)]),
        });
      } catch (error) {
        if (error instanceof Error && error.name === 'TimeoutError') {
          throw new AppError('等待 AI 网关响应超时，请重试', 504, 'AI_GATEWAY_TIMEOUT');
        }
        if (error instanceof Error && error.name === 'AiGatewayError') {
          const { statusCode } = error as { statusCode?: number };
          if (statusCode === 401 || statusCode === 403) {
            throw new AppError(
              'AI 网关鉴权失败，请核对网关令牌和提供商密钥配置',
              502,
              'AI_GATEWAY_UNAUTHORIZED',
            );
          }
          if (statusCode === 429) {
            throw new AppError('AI 网关请求过于频繁，请稍后重试', 429, 'AI_GATEWAY_RATE_LIMITED');
          }
          throw new AppError('AI 网关暂时无法完成请求，请稍后重试', 502, 'AI_GATEWAY_ERROR');
        }
        throw error;
      }
    },
  });
}

export const adminAiChatRoute = createChatRoute('admin');
export const adminCmsAiChatRoute = createChatRoute('cms');
