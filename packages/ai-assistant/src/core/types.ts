export type MessageRole = 'system' | 'user' | 'assistant' | 'tool';

export interface ChatMessage {
  id?: string;
  role: MessageRole;
  content: string;
  name?: string;
  createdAt?: number;
}

export type AiProvider = 'openai' | 'anthropic' | 'workers-ai' | 'deepseek' | string;

export interface AiModelTarget {
  provider: AiProvider;
  model: string;
}

export interface StreamControlOptions {
  temperature?: number;
  maxTokens?: number;
  cacheTtl?: number;
  skipCache?: boolean;
  skipLogging?: boolean;
}

export interface AiUsageMetrics {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface StreamEventPayload {
  type: 'delta' | 'reasoning' | 'tool-call' | 'error' | 'done';
  delta?: string;
  toolCall?: {
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  };
  error?: string;
  usage?: AiUsageMetrics;
}
