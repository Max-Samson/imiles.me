import type { AiProvider, ChatMessage, StreamControlOptions } from './types';

export type WritingTaskType =
  | 'draft'
  | 'outline'
  | 'polish'
  | 'expand'
  | 'seo-extract'
  | 'translate';

export interface WritingTaskRequest {
  task: WritingTaskType;
  prompt: string;
  currentContent?: string;
  selectedText?: string;
  title?: string;
  collection?: 'blog' | 'stories';
  targetLocale?: 'zh' | 'en';
  metadata?: Record<string, unknown>;
}

export interface ExtractedMetadata {
  title?: string;
  description?: string;
  tags?: string[];
  shareText?: string;
}

export interface ChatStreamRequest {
  messages: ChatMessage[];
  systemContext?: string;
  model?: string;
  provider?: AiProvider;
  options?: StreamControlOptions;
}
