import type { WritingTaskRequest } from '../core/contracts';
import { AiForbiddenError, AiInvalidRequestError } from '../core/errors';
import type { ChatMessage } from '../core/types';

export interface SecurityUserContext {
  isAdmin?: boolean;
  userEmail?: string;
  clientIp?: string;
}

/**
 * 校验管理后台操作权限
 */
export function assertAdminCapability(context: SecurityUserContext): void {
  if (!context.isAdmin) {
    throw new AiForbiddenError('无权访问 AI 核心设施：需管理员权限');
  }
}

/**
 * 净化并截断对话历史，防止超长上下文注入攻击
 */
export function sanitizeHistoryMessages(
  messages: unknown,
  maxHistory = 12,
  maxSingleLength = 8000,
): ChatMessage[] {
  if (!Array.isArray(messages)) {
    return [];
  }

  const validRoles: Record<string, true> = {
    system: true,
    user: true,
    assistant: true,
    tool: true,
  };

  const cleaned: ChatMessage[] = [];
  for (const raw of messages) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const role = typeof r.role === 'string' && validRoles[r.role] ? r.role : 'user';
    const rawContent = typeof r.content === 'string' ? r.content : '';
    const content =
      rawContent.length > maxSingleLength ? rawContent.slice(0, maxSingleLength) : rawContent;

    cleaned.push({
      role: role as ChatMessage['role'],
      content,
      id: typeof r.id === 'string' ? r.id : undefined,
      name: typeof r.name === 'string' ? r.name : undefined,
    });
  }

  return cleaned.slice(-maxHistory);
}

/**
 * 校验写作任务请求体
 */
export function validateWritingTaskPayload(
  payload: unknown,
): asserts payload is WritingTaskRequest {
  if (!payload || typeof payload !== 'object') {
    throw new AiInvalidRequestError('写作任务请求体无效');
  }
  const p = payload as Record<string, unknown>;
  if (typeof p.task !== 'string' || !p.task) {
    throw new AiInvalidRequestError('写作任务类型缺失');
  }
  if (typeof p.prompt !== 'string' || !p.prompt.trim()) {
    throw new AiInvalidRequestError('写作提示词不能为空');
  }
}

export const AssistantSecurityGuard = {
  assertAdmin: assertAdminCapability,
  sanitizeMessages: sanitizeHistoryMessages,
  validateWritingTask: validateWritingTaskPayload,
};
