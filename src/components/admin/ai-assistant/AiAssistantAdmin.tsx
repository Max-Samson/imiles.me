'use client';

import { ArrowDown } from 'lucide-react';
import '@milesming/ai-assistant/theme.css';
import type { AdminSession } from '../../../shared/admin/session-contract';
import { AssistantHeader } from './AssistantHeader';
import { ChatComposer } from './ChatComposer';
import { ChatMessageList } from './ChatMessageList';
import { EmptyState } from './EmptyState';
import { useAiChat } from './use-ai-chat';
import { useIsDarkTheme } from './use-is-dark-theme';

export function AiAssistantAdmin({ session: _session }: { session: AdminSession }) {
  const chat = useAiChat();
  const isDark = useIsDarkTheme();

  return (
    <div className="ai-assistant-root relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card/60 shadow-xs">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="h-[460px] w-[620px] rounded-full bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.16)_0%,rgba(129,140,248,0.08)_40%,transparent_70%)] blur-3xl dark:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12)_0%,rgba(99,102,241,0.06)_45%,transparent_75%)]" />
      </div>

      <AssistantHeader
        selectedModel={chat.selectedModel}
        isStreaming={chat.isStreaming}
        errorMessage={chat.errorMessage}
        hasMessages={chat.messages.length > 0}
        copiedId={chat.copiedId}
        confirmClear={chat.confirmClear}
        onCopyAll={chat.handleCopyAll}
        onDownloadMarkdown={chat.handleDownloadMarkdown}
        onRequestClear={() => chat.setConfirmClear(true)}
        onConfirmClear={chat.handleClearConfirm}
        onDismissError={() => chat.setErrorMessage(null)}
      />

      <div
        ref={chat.scrollRef}
        onScroll={chat.handleScroll}
        className="z-10 flex flex-1 flex-col overflow-y-auto p-4 sm:p-6"
      >
        {chat.messages.length === 0 ? (
          <EmptyState
            input={chat.input}
            isStreaming={chat.isStreaming}
            selectedModel={chat.selectedModel}
            textareaRef={chat.textareaRef}
            onInputChange={chat.handleInputChange}
            onSubmit={chat.sendMessage}
            onAbort={chat.handleAbort}
            onSelectModel={chat.setSelectedModel}
            onSelectPreset={chat.sendMessage}
          />
        ) : (
          <ChatMessageList
            messages={chat.messages}
            isStreaming={chat.isStreaming}
            isDark={isDark}
            copiedId={chat.copiedId}
            onCopy={chat.handleCopy}
            onRegenerate={chat.handleRegenerate}
          />
        )}
      </div>

      {chat.showScrollBottom && (
        <button
          type="button"
          onClick={chat.scrollToLatest}
          className="absolute bottom-28 right-6 z-20 flex animate-in items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-md backdrop-blur-md transition-all hover:bg-muted fade-in slide-in-from-bottom-2 cursor-pointer"
        >
          <ArrowDown className="size-3.5" />
          <span>回到最新</span>
        </button>
      )}

      {chat.messages.length > 0 && (
        <div className="z-10 border-t border-border/70 bg-card/60 p-3 backdrop-blur-xs sm:p-4">
          <ChatComposer
            input={chat.input}
            isStreaming={chat.isStreaming}
            selectedModel={chat.selectedModel}
            textareaRef={chat.textareaRef}
            onInputChange={chat.handleInputChange}
            onSubmit={chat.sendMessage}
            onAbort={chat.handleAbort}
            onSelectModel={chat.setSelectedModel}
          />
          <div className="mx-auto mt-1.5 hidden w-full max-w-4xl text-center text-[11px] text-muted-foreground/60 select-none sm:block">
            Shift + Enter 换行
          </div>
        </div>
      )}
    </div>
  );
}
