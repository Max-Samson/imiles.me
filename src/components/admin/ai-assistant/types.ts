import type { WritingTaskType } from '@milesming/ai-assistant/core';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  reasoning?: string;
  task?: WritingTaskType;
  status?: 'error' | 'stopped';
}

export interface StarterCardItem {
  id: string;
  label: string;
  prompt: string;
}
