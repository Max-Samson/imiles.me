export class AiAssistantError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, code = 'AI_ERROR', statusCode = 500, details?: unknown) {
    super(message);
    this.name = 'AiAssistantError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class AiGatewayError extends AiAssistantError {
  constructor(message: string, statusCode = 502, details?: unknown) {
    super(message, 'AI_GATEWAY_ERROR', statusCode, details);
    this.name = 'AiGatewayError';
  }
}

export class AiQuotaExceededError extends AiAssistantError {
  constructor(message = 'AI 额度或调用频率已超限，请稍后重试', details?: unknown) {
    super(message, 'AI_QUOTA_EXCEEDED', 429, details);
    this.name = 'AiQuotaExceededError';
  }
}

export class AiUnauthorizedError extends AiAssistantError {
  constructor(message = '未经授权的 AI 请求', details?: unknown) {
    super(message, 'AI_UNAUTHORIZED', 401, details);
    this.name = 'AiUnauthorizedError';
  }
}

export class AiForbiddenError extends AiAssistantError {
  constructor(message = '无权访问 AI 核心设施：需管理员权限', details?: unknown) {
    super(message, 'AI_FORBIDDEN', 403, details);
    this.name = 'AiForbiddenError';
  }
}

export class AiInvalidRequestError extends AiAssistantError {
  constructor(message: string, details?: unknown) {
    super(message, 'AI_INVALID_REQUEST', 400, details);
    this.name = 'AiInvalidRequestError';
  }
}
