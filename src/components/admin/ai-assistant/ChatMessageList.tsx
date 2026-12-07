'use client';

import { AiStreamRenderer } from '@milesming/ai-assistant/client';
import { Check, Copy, RefreshCw, RotateCcw, User } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { cn } from '../../../lib/utils';
import { CHAT_CONTENT_CLASS } from './constants';
import { GeminiStarIcon } from './icons';
import type { ChatMessageItem } from './types';
import { formatTime } from './utils';

interface ChatMessageListProps {
  messages: ChatMessageItem[];
  isStreaming: boolean;
  isDark: boolean;
  copiedId: string | null;
  onCopy: (id: string, text: string) => void;
  onRegenerate: (assistantMessageId: string) => void;
  renderReplyActions?: (message: ChatMessageItem) => ReactNode;
}

export function ChatMessageList({
  messages,
  isStreaming,
  isDark,
  copiedId,
  onCopy,
  onRegenerate,
  renderReplyActions,
}: ChatMessageListProps) {
  const lastAssistantIndex = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index--) {
      if (messages[index].role === 'assistant') return index;
    }
    return -1;
  }, [messages]);

  return (
    <div className={cn(CHAT_CONTENT_CLASS, 'space-y-6')}>
      {messages.map((message, index) => {
        const isUser = message.role === 'user';
        const isLastAssistant = !isUser && index === lastAssistantIndex;

        return (
          <div
            key={message.id}
            className={cn('flex gap-3 leading-relaxed', isUser ? 'justify-end' : 'justify-start')}
          >
            {!isUser && (
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 shadow-2xs">
                <GeminiStarIcon className="size-4" />
              </div>
            )}

            <div
              className={cn(
                'group relative min-w-0 rounded-2xl px-4 py-3 text-sm shadow-2xs transition-all',
                isUser
                  ? 'max-w-[90%] rounded-tr-xs bg-primary text-primary-foreground sm:max-w-[75%]'
                  : cn(
                      'max-w-[92%] rounded-tl-xs border border-border/80 bg-card/80 backdrop-blur-xs sm:max-w-[88%]',
                      message.content ? 'w-full' : 'w-fit',
                    ),
              )}
            >
              {isUser ? (
                <div className="whitespace-pre-wrap break-words font-sans text-sm">
                  {message.content}
                </div>
              ) : message.content || message.reasoning ? (
                <AiStreamRenderer
                  customId={`chat-${message.id}`}
                  content={message.content}
                  reasoning={message.reasoning}
                  reasoningActive={isStreaming && isLastAssistant && !message.content}
                  isStreaming={isStreaming && isLastAssistant}
                  isDone={!isStreaming || !isLastAssistant}
                  isDark={isDark}
                />
              ) : isStreaming && isLastAssistant ? (
                <span className="inline-flex items-center gap-2 py-1 text-xs text-muted-foreground">
                  <RefreshCw className="size-3.5 animate-spin text-primary" />
                  <span>思考中…</span>
                </span>
              ) : null}
              {message.status && (
                <p className="text-xs text-muted-foreground">
                  {message.status === 'error' ? '回复失败' : '已停止生成'}
                </p>
              )}
              {!isUser &&
                message.content &&
                !message.status &&
                !(isLastAssistant && isStreaming) &&
                renderReplyActions?.(message)}

              <div
                className={cn(
                  'mt-2 flex items-center justify-between gap-3 border-t pt-1.5 text-[11px]',
                  isUser
                    ? 'border-primary-foreground/20 text-primary-foreground/75'
                    : 'border-border/40 text-muted-foreground',
                )}
              >
                <div className="flex select-none items-center gap-2">
                  <span>{formatTime(message.timestamp)}</span>
                </div>

                <div className="flex items-center gap-2 opacity-70 transition-opacity group-hover:opacity-100">
                  {!isUser && isLastAssistant && !isStreaming && (
                    <button
                      type="button"
                      onClick={() => onRegenerate(message.id)}
                      className="inline-flex items-center gap-1 transition-colors hover:text-foreground cursor-pointer"
                      title="重新生成"
                    >
                      <RotateCcw className="size-3" />
                      <span>重新生成</span>
                    </button>
                  )}

                  {message.content && (
                    <button
                      type="button"
                      onClick={() => onCopy(message.id, message.content)}
                      className={cn(
                        'inline-flex items-center gap-1 transition-colors cursor-pointer',
                        isUser ? 'hover:text-primary-foreground' : 'hover:text-foreground',
                      )}
                      title="复制内容"
                    >
                      {copiedId === message.id ? (
                        <>
                          <Check className="size-3 text-emerald-500" />
                          <span className="font-medium text-emerald-500">已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {isUser && (
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground shadow-2xs">
                <User className="size-4" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
