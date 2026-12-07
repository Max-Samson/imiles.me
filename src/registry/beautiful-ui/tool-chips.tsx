'use client';

import { Check, ChevronDown, Code2, FileCode, FileSearch, Sparkles, Terminal } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { cn } from '@/lib/utils';

export interface ToolDetailLine {
  text: string;
  tone?: 'add' | 'del' | 'ctx';
}

export interface ToolStep {
  id?: string;
  type: 'think' | 'read' | 'write' | 'run' | 'search';
  label: string;
  target?: string;
  mono?: boolean;
  add?: number;
  del?: number;
  detail?: ToolDetailLine[];
}

export interface ToolChipsProps {
  /** 工具调用明细行 */
  steps?: ToolStep[];
  /** 整体状态标签 */
  header?: string;
  /** 是否处于运行中 */
  isWorking?: boolean;
  /** 自定义外层样式 */
  className?: string;
}

const DEFAULT_STEPS: ToolStep[] = [
  {
    type: 'think',
    label: 'Planning schedule',
    target: '文章润色方案规划…',
    detail: [
      { text: '分析用户写作目标与受众画像。', tone: 'ctx' },
      { text: '制定由浅入深的技术演进叙事结构。', tone: 'ctx' },
    ],
  },
  {
    type: 'read',
    label: 'Read context',
    target: 'content/blog/astro-v5.mdx',
    mono: true,
    detail: [
      { text: 'import { Aside } from "../components";', tone: 'ctx' },
      { text: 'export const frontmatter = { title: "Astro v5 发布" };', tone: 'ctx' },
    ],
  },
  {
    type: 'write',
    label: 'Draft section',
    target: 'content/blog/astro-v5.mdx',
    mono: true,
    add: 48,
    del: 12,
    detail: [
      { text: '- 传统的 SSR 模式在流式输出时存在连接阻塞。', tone: 'del' },
      { text: '+ 采用 Astro v5 的 Content Layer 架构实现毫秒级预加载。', tone: 'add' },
      { text: '+ 配合 React 19 Client Islands 实现解耦异步渲染。', tone: 'add' },
    ],
  },
  {
    type: 'run',
    label: 'Run check',
    target: 'pnpm check',
    mono: true,
    detail: [
      { text: '▶ astro check --minimumFailingSeverity error', tone: 'ctx' },
      { text: '✔ Completed type-checking with 0 errors.', tone: 'ctx' },
    ],
  },
];

function getToolIcon(type: ToolStep['type']): ReactNode {
  switch (type) {
    case 'think':
      return <Sparkles className="size-3 text-amber-500" />;
    case 'read':
      return <FileSearch className="size-3 text-sky-500" />;
    case 'write':
      return <FileCode className="size-3 text-emerald-500" />;
    case 'run':
      return <Terminal className="size-3 text-purple-500" />;
    case 'search':
      return <Code2 className="size-3 text-indigo-500" />;
  }
}

export function ToolChips({
  steps = DEFAULT_STEPS,
  header,
  isWorking = false,
  className,
}: ToolChipsProps) {
  const [selectedToolId, setSelectedToolId] = useState<number | null>(null);

  const resolvedHeader =
    header ??
    (isWorking
      ? `正在执行 ${steps.length} 项工具调用…`
      : `已完成 ${steps.length} 项工具调用与审查`);

  return (
    <div
      className={cn(
        'flex w-full flex-col overflow-hidden rounded-xl border border-border/70 bg-card/60 shadow-2xs backdrop-blur-xs',
        className,
      )}
    >
      {/* 状态标头 */}
      <div className="flex items-center justify-between border-b border-border/40 px-3.5 py-2 text-xs text-muted-foreground select-none">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          {isWorking ? (
            <span className="size-2 rounded-full bg-primary animate-ping" />
          ) : (
            <Check className="size-3 text-emerald-500 stroke-[3]" />
          )}
          <span>{resolvedHeader}</span>
        </span>
        <span className="font-mono text-[10.5px]">Tools Execution</span>
      </div>

      {/* 紧凑工具调用行 */}
      <div className="flex flex-col divide-y divide-border/30 p-1.5">
        {steps.map((step, index) => {
          const isSelected = selectedToolId === index;
          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed steps list
              key={index}
              className="flex flex-col transition-colors"
            >
              <button
                type="button"
                onClick={() => setSelectedToolId(isSelected ? null : index)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors hover:bg-muted/50 cursor-pointer',
                  isSelected && 'bg-muted/60',
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex size-5 shrink-0 items-center justify-center rounded bg-muted/80">
                    {getToolIcon(step.type)}
                  </div>
                  <span className="font-medium text-foreground">{step.label}</span>
                  {step.target && (
                    <span
                      className={cn(
                        'truncate text-muted-foreground',
                        step.mono && 'font-mono text-[11px]',
                      )}
                    >
                      {step.target}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {step.add !== undefined && (
                    <span className="font-mono text-[10.5px] tabular-nums">
                      <span className="text-emerald-500 font-medium">+{step.add}</span>{' '}
                      <span className="text-destructive font-medium">−{step.del}</span>
                    </span>
                  )}
                  <ChevronDown
                    className={cn(
                      'size-3 text-muted-foreground transition-transform duration-200',
                      isSelected ? 'rotate-180' : 'rotate-0',
                    )}
                  />
                </div>
              </button>

              {/* 展开的执行细节 */}
              {isSelected && step.detail && (
                <div className="my-1 rounded-md border border-border/50 bg-background/80 p-2 font-mono text-[11px] leading-relaxed shadow-inner">
                  {step.detail.map((line, lineIdx) => (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: line index
                      key={lineIdx}
                      className={cn(
                        'whitespace-pre-wrap break-all',
                        line.tone === 'add' && 'text-emerald-600 dark:text-emerald-400 font-medium',
                        line.tone === 'del' && 'text-destructive font-medium',
                        line.tone === 'ctx' && 'text-muted-foreground',
                      )}
                    >
                      {line.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ToolChips;
