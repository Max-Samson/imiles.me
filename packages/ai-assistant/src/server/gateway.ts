import type { AiProvider, StreamControlOptions } from '../core/types';

export interface CloudflareAiGatewayConfig {
  accountId: string;
  gatewayId: string;
  apiToken?: string;
  defaultProvider?: AiProvider;
}

export interface GatewayStreamOptions extends StreamControlOptions {
  provider?: AiProvider;
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant' | 'tool'; content: string }>;
}

export class CloudflareAiGatewayDriver {
  constructor(private readonly config: CloudflareAiGatewayConfig) {}

  public get accountId(): string {
    return this.config.accountId;
  }

  public get gatewayId(): string {
    return this.config.gatewayId;
  }

  /**
   * 构造 Cloudflare AI Gateway 统一端点 URL (Universal Endpoint)
   */
  getEndpoint(provider = this.config.defaultProvider || 'openai'): string {
    const cleanAccount = encodeURIComponent(this.config.accountId);
    const cleanGateway = encodeURIComponent(this.config.gatewayId);
    const cleanProvider = encodeURIComponent(provider);
    return `https://gateway.ai.cloudflare.com/v1/${cleanAccount}/${cleanGateway}/${cleanProvider}/chat/completions`;
  }

  /**
   * 构造携带网关策略指令的 Headers
   */
  buildHeaders(
    customHeaders: Record<string, string> = {},
    options?: StreamControlOptions,
  ): Headers {
    const headers = new Headers({
      'Content-Type': 'application/json',
      ...customHeaders,
    });

    if (this.config.apiToken) {
      headers.set('cf-aig-authorization', `Bearer ${this.config.apiToken}`);
    }

    if (options?.cacheTtl && options.cacheTtl > 0) {
      headers.set('cf-aig-cache-ttl', options.cacheTtl.toString());
    } else if (options?.skipCache) {
      headers.set('cf-aig-skip-cache', 'true');
    }

    if (options?.skipLogging) {
      headers.set('cf-aig-collect-log', 'false');
    }

    return headers;
  }
}
