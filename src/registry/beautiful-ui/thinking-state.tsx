'use client';

import { Check, ChevronDown, Sparkles } from 'lucide-react';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type ThinkingVariant = 'Steps' | 'Reasoning' | 'Search' | 'Coding';

export interface ThinkingRow {
  primary: string;
  secondary?: string;
  mono?: boolean;
  add?: number;
  del?: number;
  href?: string;
}

export interface ThinkingStateProps {
  /** 呈现形态：Steps (步骤清单) · Reasoning (推理散文) · Search (搜索轨迹) · Coding (代码调用) */
  variant?: ThinkingVariant;
  /** 自定义展示行数据 */
  rows?: ThinkingRow[];
  /** 活跃运行中文案 (默认："正在深度推理…") */
  active?: string;
  /** 完成后文案 (默认："已完成深度思考") */
  done?: string;
  /** 外部控制是否正在思考中；若未提供则内部自动按演示时序结算 */
  isThinking?: boolean;
  /** 外部控制耗时秒数 (如 4.2) */
  elapsedSeconds?: number;
  /** 默认是否展开 */
  defaultExpanded?: boolean;
  /** 完成结算时的回调 */
  onSettled?: () => void;
  /** 头部自定义图标 */
  icon?: ReactNode;
  /** 自定义子元素 (如实时思考流文本) */
  children?: ReactNode;
  /** 自定义 CSS 类名 */
  className?: string;
}

const DEFAULT_VARIANTS: Record<
  ThinkingVariant,
  { active: string; done: string; rows: ThinkingRow[]; query?: string }
> = {
  Steps: {
    active: '正在规划与分析…',
    done: '已完成规划步骤',
    rows: [
      { primary: '读取上下文与历史会话' },
      { primary: '检索文章库与相关元数据' },
      { primary: '构建语义对齐与逻辑骨架', secondary: '3 个参考段落' },
      { primary: '组织生成最终排版回复' },
    ],
  },
  Reasoning: {
    active: '正在深度思考…',
    done: '已完成深度思考',
    rows: [
      { primary: '用户正在询问后台对话交互与页面解耦的具体实现方案。' },
      { primary: '需同时考虑抽屉式伴随（Drawer）、悬浮状态胶囊（HUD）与全屏工作台的多维场景。' },
      { primary: '将思维链与正文流式输出解耦，避免 DOM 重绘产生布局闪烁。' },
    ],
  },
  Search: {
    active: '正在检索相关文档…',
    done: '已完成文档检索',
    query: 'site:beautifului.dev components/primitives',
    rows: [
      {
        primary: 'ThinkingState 原语规范',
        secondary: 'beautifului.dev',
        href: 'https://www.beautifului.dev/',
      },
      {
        primary: 'StreamingText 实时光标机制',
        secondary: 'github.com/slev12397',
        href: 'https://github.com/slev12397/beautiful-ui',
      },
      {
        primary: 'Tailwind v4 动效样式定义',
        secondary: 'tailwindcss.com',
        href: 'https://tailwindcss.com/',
      },
    ],
  },
  Coding: {
    active: '正在执行工具调用…',
    done: '已执行 3 项工具操作',
    rows: [
      { primary: 'Read', secondary: 'AiAssistantAdmin.tsx', mono: true },
      { primary: 'Edit', secondary: 'ThinkingState.tsx', mono: true, add: 56, del: 12 },
      { primary: 'Run', secondary: 'pnpm exec biome check', mono: true },
    ],
  },
};

export function ThinkingState({
  variant = 'Steps',
  rows,
  active,
  done,
  isThinking: controlledIsThinking,
  elapsedSeconds,
  defaultExpanded,
  onSettled,
  icon,
  children,
  className,
}: ThinkingStateProps) {
  const base = DEFAULT_VARIANTS[variant] ?? DEFAULT_VARIANTS.Steps;
  const currentRows = rows ?? base.rows;
  const activeLabel = active ?? base.active;

  // 演示模式下的自增时序
  const [demoStage, setDemoStage] = useState(0);
  const [internalExpanded, setInternalExpanded] = useState<boolean>(defaultExpanded ?? true);

  const isControlled = controlledIsThinking !== undefined;
  const working = isControlled ? controlledIsThinking : demoStage < 3;

  // 演示计时与步骤流动
  useEffect(() => {
    if (isControlled) return;
    if (demoStage >= 3) {
      onSettled?.();
      return;
    }
    const timer = setTimeout(() => {
      setDemoStage((s) => s + 1);
    }, 1200);
    return () => clearTimeout(timer);
  }, [demoStage, isControlled, onSettled]);

  const expanded = internalExpanded;
  const visibleCount = isControlled
    ? currentRows.length
    : demoStage === 0
      ? 1
      : demoStage === 1
        ? Math.min(2, currentRows.length)
        : currentRows.length;

  const traceRef = useRef<HTMLDivElement>(null);
  const [lineHeight, setLineHeight] = useState(0);

  useLayoutEffect(() => {
    if (traceRef.current) {
      setLineHeight(traceRef.current.offsetHeight);
    }
  }, [expanded, visibleCount, variant, children]);

  const doneLabel =
    done ??
    (elapsedSeconds !== undefined
      ? `已完成深度思考 (耗时 ${elapsedSeconds.toFixed(1)} 秒)`
      : base.done);

  return (
    <div
      className={cn(
        'group flex w-full flex-col overflow-hidden rounded-xl border border-border/70 bg-card/60 shadow-2xs transition-colors backdrop-blur-xs',
        className,
      )}
    >
      {/* 头部触发展开/折叠栏 */}
      <button
        type="button"
        onClick={() => setInternalExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs text-foreground transition-colors hover:bg-muted/40 cursor-pointer select-none"
      >
        <span className="flex items-center gap-2">
          {icon ??
            (working ? (
              <Sparkles className="size-3.5 text-primary animate-spin" />
            ) : (
              <span className="flex size-3.5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Check className="size-2.5 stroke-[3]" />
              </span>
            ))}
          <span className={cn('font-medium', working ? 'text-primary' : 'text-foreground/90')}>
            {working ? activeLabel : doneLabel}
          </span>
        </span>

        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="text-[11px] opacity-70">{expanded ? '收起思考' : '展开详情'}</span>
          <ChevronDown
            className={cn(
              'size-3.5 transition-transform duration-300',
              expanded ? 'rotate-180' : 'rotate-0',
            )}
          />
        </span>
      </button>

      {/* 渐进展开式轨迹区 */}
      <div
        className="grid transition-[grid-template-rows,opacity] duration-300"
        style={{
          gridTemplateRows: expanded ? '1fr' : '0fr',
          opacity: expanded ? 1 : 0,
          transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      >
        <div className="overflow-hidden">
          <div className="relative border-t border-border/40 px-3.5 py-2.5">
            {/* 贯穿垂直连接线 */}
            <span
              aria-hidden
              className="absolute left-5 w-px bg-border/80 transition-all duration-300"
              style={{
                top: 14,
                height: Math.max(0, lineHeight - 12),
              }}
            />

            <div ref={traceRef} className="flex flex-col gap-1.5 pl-5">
              {children ? (
                <div className="font-mono text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap">
                  {children}
                </div>
              ) : (
                <>
                  {base.query && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground/80 py-0.5">
                      <span className="font-mono text-[10.5px] text-primary">QUERY:</span>
                      <span className="font-mono text-[11px] text-foreground">{base.query}</span>
                    </div>
                  )}

                  {currentRows.slice(0, visibleCount).map((row, index) => {
                    const isStepRunning = working && index === visibleCount - 1;
                    return (
                      <div
                        // biome-ignore lint/suspicious/noArrayIndexKey: list is sequential
                        key={index}
                        className="flex items-center justify-between gap-2 text-xs py-0.5"
                        style={{
                          animation: 'fade-up 240ms cubic-bezier(0.23, 1, 0.32, 1) both',
                        }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {variant === 'Steps' &&
                            (isStepRunning ? (
                              <span className="size-2 rounded-full bg-primary animate-ping" />
                            ) : (
                              <span className="size-1.5 rounded-full bg-muted-foreground/60" />
                            ))}
                          <span
                            className={cn(
                              'truncate',
                              row.mono && 'font-mono text-[11.5px]',
                              isStepRunning
                                ? 'font-medium text-foreground'
                                : 'text-muted-foreground',
                            )}
                          >
                            {row.primary}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {row.secondary && (
                            <span
                              className={cn(
                                'text-[11px] text-muted-foreground/70',
                                row.mono && 'font-mono',
                              )}
                            >
                              {row.secondary}
                            </span>
                          )}

                          {row.add !== undefined && (
                            <span className="font-mono text-[10.5px] tabular-nums">
                              <span className="text-emerald-500 font-medium">+{row.add}</span>{' '}
                              <span className="text-destructive font-medium">−{row.del}</span>
                            </span>
                          )}

                          {row.href && (
                            <a
                              href={row.href}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-sky-500 hover:underline"
                            >
                              查看
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ThinkingState;
