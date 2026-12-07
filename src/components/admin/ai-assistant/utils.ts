import type { ChatMessageItem } from './types';

export function formatTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function buildTranscriptMarkdown(messages: ChatMessageItem[]): string {
  return messages
    .map(
      (message) =>
        `### ${message.role === 'user' ? '用户' : 'AI 助手'} (${formatTime(message.timestamp)})\n\n${message.content}`,
    )
    .join('\n\n---\n\n');
}

export function buildExportMarkdown(
  messages: ChatMessageItem[],
  modelName: string,
  provider: string,
): string {
  return `# AI 助手对话记录 (${new Date().toLocaleDateString()})\n\n模型: ${modelName} (${provider})\n\n---\n\n${buildTranscriptMarkdown(messages)}`;
}
