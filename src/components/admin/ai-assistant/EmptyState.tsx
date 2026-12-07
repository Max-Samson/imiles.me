'use client';

import type { ChangeEvent, RefObject } from 'react';
import type { AiModelOption } from '@/shared/ai/models';
import { ChatComposer } from './ChatComposer';
import { PRESET_CHIPS } from './constants';

interface EmptyStateProps {
  input: string;
  isStreaming: boolean;
  selectedModel: AiModelOption;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmit: () => void;
  onAbort: () => void;
  onSelectModel: (model: AiModelOption) => void;
  onSelectPreset: (prompt: string) => void;
}

export function EmptyState({
  input,
  isStreaming,
  selectedModel,
  textareaRef,
  onInputChange,
  onSubmit,
  onAbort,
  onSelectModel,
  onSelectPreset,
}: EmptyStateProps) {
  return (
    <div className="relative flex flex-1 animate-in flex-col items-center justify-center px-2 py-12 text-center fade-in-50 duration-200">
      <h1 className="mb-8 text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
        需要我为你做些什么？
      </h1>

      <ChatComposer
        input={input}
        isStreaming={isStreaming}
        selectedModel={selectedModel}
        textareaRef={textareaRef}
        onInputChange={onInputChange}
        onSubmit={onSubmit}
        onAbort={onAbort}
        onSelectModel={onSelectModel}
      />

      <div className="mt-5 flex max-w-3xl flex-wrap items-center justify-center gap-2">
        {PRESET_CHIPS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.prompt)}
            className="rounded-full border border-border/70 bg-card/60 px-3.5 py-1 text-xs text-muted-foreground transition-all hover:border-primary/40 hover:bg-muted/50 hover:text-foreground cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
