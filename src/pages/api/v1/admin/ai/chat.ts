import { adminAiChatRoute } from '@/server/admin/ai/routes';

/**
 * 管理后台专属 AI 助手流式对话 API
 *
 * 路径: POST /api/v1/admin/ai/chat
 * 权限: 强制要求管理员身份 (Cloudflare Access JWT 验证，至少具备 admin:read 权限)
 *
 * 底层基于 Cloudflare AI Gateway 驱动 (astra-stack-ai-gateway) 与 DeepSeek 模型，
 * 采用 SSE (text/event-stream) 格式向后台前端打字机流式回传生成结果。
 */
export const prerender = false;

export const ALL = adminAiChatRoute;
