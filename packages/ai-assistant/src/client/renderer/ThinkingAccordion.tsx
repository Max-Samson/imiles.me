import { ChevronDown, Sparkles } from 'lucide-react';
import type { NodeComponentProps } from 'markstream-react';
import { defineStreamingComponents } from 'markstream-react';
import type * as React from 'react';
import { useState } from 'react';

export interface ThinkingNode {
  type: string;
  tag: string;
  content: string;
  loading?: boolean;
}

export function ThinkingBlock({
  content,
  isThinking,
}: {
  content: string;
  isThinking: boolean;
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-primary/25 bg-primary/5 text-xs">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between px-3.5 py-2 font-medium text-primary hover:bg-primary/10 transition-colors cursor-pointer select-none"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className={`size-3.5 ${isThinking ? 'animate-spin' : ''}`} />
          <span>{isThinking ? 'DeepSeek 正在深度推理…' : '已完成深度思考'}</span>
        </span>
        <ChevronDown
          className={`size-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="border-t border-primary/15 bg-background/50 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap">
          {content}
        </div>
      )}
    </div>
  );
}

export const chatStreamingComponents = defineStreamingComponents({
  think: ({ node }: NodeComponentProps<ThinkingNode>) => (
    <ThinkingBlock content={node.content} isThinking={Boolean(node.loading)} />
  ),
});
