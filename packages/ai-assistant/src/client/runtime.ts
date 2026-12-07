export interface AssistantClientConfig {
  apiEndpoint: string;
  getHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
  getBody?: () => Record<string, unknown> | Promise<Record<string, unknown>>;
  onStart?: () => void;
  onChunk?: (delta: string) => void;
  onFinish?: (fullText: string) => void;
  onError?: (error: Error) => void;
}

/**
 * 构造与 assistant-ui 传输层兼容的配置载荷
 */
export function buildAssistantTransportConfig(config: AssistantClientConfig) {
  return {
    api: config.apiEndpoint,
    headers: async () => {
      const custom = config.getHeaders ? await config.getHeaders() : {};
      return {
        'Content-Type': 'application/json',
        ...custom,
      };
    },
    body: async () => {
      return config.getBody ? await config.getBody() : {};
    },
  };
}

export interface WritingSessionState {
  isStreaming: boolean;
  content: string;
  error: string | null;
}
