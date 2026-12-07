/**
 * AI Gateway 模型目录（前后端共享）
 *
 * 模型 ID 必须与 Cloudflare AI Gateway `/v1/:account/:gateway/:provider` 上游
 * 实际支持的模型名保持一致；前端下拉展示与后端路由白名单均以此为唯一来源。
 */

export type AiProviderId = 'deepseek' | 'openai';

export interface AiModelOption {
  /** 上游模型 ID，直接作为 `model` 字段发送给网关 */
  id: string;
  /** Cloudflare AI Gateway 的 provider 路径段 */
  provider: AiProviderId;
  /** 完整显示名称 */
  name: string;
  /** 紧凑显示名称（选择器触发器） */
  shortName: string;
  /** 超窄屏紧凑名称 */
  compactName: string;
  /** 能力标牌 */
  badge: string;
  /** 适用场景文案 */
  description: string;
  /** 模型图标（Iconify 名称，离线数据见 src/data/tech-icons.json） */
  icon: string;
  /** 模型图标品牌色（HEX；下拉背景自动取同色 10% 透明度） */
  iconColor: string;
  /** 是否为推理模型（流式响应可能包含思维链） */
  reasoning: boolean;
}

/** 前端展示、图标与后端网关白名单共用的唯一模型目录。 */
export const SUPPORTED_MODELS: readonly AiModelOption[] = [
  {
    id: 'deepseek-flash',
    provider: 'deepseek',
    name: 'DeepSeek-V4.1-Flash',
    shortName: 'DeepSeek V4.1 Flash',
    compactName: 'V4.1',
    badge: '快速响应',
    description: '日常答疑、技术写作和代码解释（默认）',
    icon: 'simple-icons:deepseek',
    iconColor: '#5786fe',
    reasoning: false,
  },
  {
    id: 'deepseek-v4-pro',
    provider: 'deepseek',
    name: 'DeepSeek-V4-Pro',
    shortName: 'DeepSeek V4 Pro',
    compactName: 'V4 Pro',
    badge: '旗舰推理',
    description: '复杂架构推演、深度代码审计与长上下文工程决策',
    icon: 'simple-icons:deepseek',
    iconColor: '#5786fe',
    reasoning: true,
  },
] as const;

export const DEFAULT_MODEL: AiModelOption = SUPPORTED_MODELS[0];

/**
 * 将请求中的 model/provider 解析为受支持的配置。
 * - 两者均为空：回落默认模型；
 * - 仅提供 provider：取该提供商的首个模型；
 * - model 必须命中目录，且 provider 不可与目录声明冲突。
 */
export function resolveAiModel(
  requestedModel?: unknown,
  requestedProvider?: unknown,
): AiModelOption | null {
  const model =
    typeof requestedModel === 'string' && requestedModel.trim() ? requestedModel.trim() : undefined;
  const provider =
    typeof requestedProvider === 'string' && requestedProvider.trim()
      ? requestedProvider.trim()
      : undefined;

  if (!model) {
    if (!provider) return DEFAULT_MODEL;
    return SUPPORTED_MODELS.find((option) => option.provider === provider) ?? null;
  }

  const matched = SUPPORTED_MODELS.find((option) => option.id === model);
  if (!matched) return null;
  if (provider && matched.provider !== provider) return null;
  return matched;
}
