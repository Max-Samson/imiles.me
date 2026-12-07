'use client';

import { Send, Square } from 'lucide-react';
import type { ChangeEvent, KeyboardEvent, RefObject } from 'react';
import { Button } from '@/registry/shadcn/button';
import type { AiModelOption } from '@/shared/ai/models';
import { COMPOSER_WIDTH_CLASS } from './constants';
import { ModelSelector } from './ModelSelector';

interface ChatComposerProps {
  input: string;
  isStreaming: boolean;
  selectedModel: AiModelOption;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmit: () => void;
  onAbort: () => void;
  onSelectModel: (model: AiModelOption) => void;
}

export function ChatComposer({
  input,
  isStreaming,
  selectedModel,
  textareaRef,
  onInputChange,
  onSubmit,
  onAbort,
  onSelectModel,
}: ChatComposerProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      aria-label="向 AI 助手发送消息"
      className={`group relative flex items-center rounded-full border border-border/80 bg-card/90 px-3.5 py-1.5 shadow-md shadow-primary/5 backdrop-blur-md transition-all hover:border-primary/40 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 ${COMPOSER_WIDTH_CLASS}`}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        maxLength={6000}
        aria-label="消息"
        value={input}
        onChange={onInputChange}
        onKeyDown={handleKeyDown}
        placeholder="输入消息…"
        disabled={isStreaming}
        className="min-h-[38px] max-h-[140px] min-w-0 flex-1 resize-none border-none bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/75 focus:outline-none"
      />

      <div className="flex shrink-0 items-center gap-1.5 pl-1">
        <ModelSelector
          selectedModel={selectedModel}
          onSelect={onSelectModel}
          disabled={isStreaming}
        />

        {isStreaming ? (
          <Button
            type="button"
            variant="destructive"
            size="icon"
            onClick={onAbort}
            className="size-8 rounded-full shadow-xs cursor-pointer"
            title="停止生成"
          >
            <Square className="size-3.5 fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim()}
            className="size-8 rounded-full bg-primary text-primary-foreground shadow-xs hover:opacity-90 disabled:opacity-30 cursor-pointer"
            title="发送"
          >
            <Send className="size-3.5" />
          </Button>
        )}
      </div>
    </form>
  );
}
