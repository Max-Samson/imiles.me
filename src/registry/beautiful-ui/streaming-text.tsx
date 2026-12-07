'use client';

import { ArrowUpRight, BookOpen, ChevronRight, CornerDownLeft, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export interface StreamingSource {
  name: string;
  domain: string;
  href: string;
  image?: string;
}

export interface StreamingTextProps {
  /** 文本正文 */
  content: string;
  /** 是否处于活跃流式吐字中 */
  isStreaming?: boolean;
  /** 是否启用模拟逐词打字效果 (演示时使用) */
  simulateTyping?: boolean;
  /** 打字速度 (毫秒/词) */
  wordIntervalMs?: number;
  /** 引用的参考资料源 */
  sources?: StreamingSource[];
  /** 后续追问或推荐操作芯片 */
  followUps?: string[];
  /** 点击后续操作回调 */
  onFollowUp?: (actionText: string, index: number) => void;
  /** 生成完毕回调 */
  onDone?: () => void;
  /** 自定义外层样式 */
  className?: string;
}

export function StreamingText({
  content,
  isStreaming = false,
  simulateTyping = false,
  wordIntervalMs = 45,
  sources,
  followUps,
  onFollowUp,
  onDone,
  className,
}: StreamingTextProps) {
  const words = content.split(' ');
  const [revealedCount, setRevealedCount] = useState(simulateTyping ? 0 : words.length);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const isInternalStreaming = simulateTyping && revealedCount < words.length;
  const activeStreaming = isStreaming || isInternalStreaming;
  const isDone = !activeStreaming;

  useEffect(() => {
    if (!simulateTyping) {
      setRevealedCount(words.length);
      return;
    }
    if (revealedCount >= words.length) {
      onDone?.();
      return;
    }
    const timer = setTimeout(() => {
      setRevealedCount((prev) => prev + 1);
    }, wordIntervalMs);
    return () => clearTimeout(timer);
  }, [revealedCount, simulateTyping, wordIntervalMs, words.length, onDone]);

  const displayedText = simulateTyping ? words.slice(0, revealedCount).join(' ') : content;

  return (
    <div className={cn('flex flex-col gap-3 text-sm leading-relaxed text-foreground', className)}>
      {/* 文本展示与流式光标 */}
      <div className="relative font-sans whitespace-pre-wrap break-words">
        {displayedText}
        {activeStreaming && <span className="stream-caret is-streaming" aria-hidden="true" />}
      </div>

      {/* 引用来源抽屉 (Sources) */}
      {sources && sources.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setSourcesOpen((prev) => !prev)}
            className="flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer select-none"
          >
            <BookOpen className="size-3 text-primary" />
            <span>参考来源 ({sources.length})</span>
            <ChevronRight
              className={cn(
                'size-3 transition-transform duration-200',
                sourcesOpen ? 'rotate-90' : 'rotate-0',
              )}
            />
          </button>

          {sourcesOpen && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 pt-0.5">
              {sources.map((source) => (
                <a
                  key={source.domain + source.name}
                  href={source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs text-foreground transition-all hover:border-primary/40 hover:bg-muted/60"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex size-4 shrink-0 items-center justify-center rounded bg-primary/10 text-[10px] font-bold text-primary">
                      {source.name.charAt(0)}
                    </span>
                    <span className="truncate font-medium">{source.name}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-[11px] font-mono text-muted-foreground group-hover:text-primary">
                    <span>{source.domain}</span>
                    <ArrowUpRight className="size-3" />
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 后续操作与追问引导芯片 (Follow-ups) */}
      {isDone && followUps && followUps.length > 0 && (
        <div
          className="mt-2 flex flex-col gap-1.5 border-t border-border/40 pt-3"
          style={{ animation: 'fade-up 320ms cubic-bezier(0.23, 1, 0.32, 1) both' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3 text-primary" />
            <span>推荐下一步操作</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-0.5">
            {followUps.map((action, index) => (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed actions
                key={index}
                type="button"
                onClick={() => onFollowUp?.(action, index)}
                className="group flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-3 py-1 text-xs text-foreground/85 shadow-2xs transition-all hover:border-primary/50 hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <CornerDownLeft className="size-3 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary" />
                <span>{action}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default StreamingText;
