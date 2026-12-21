import '@milesming/ai-assistant/theme.css';
import { WorkbenchBridge, type WorkbenchEditorTarget } from '@milesming/ai-assistant/adapters';
import type { WritingTaskType } from '@milesming/ai-assistant/core';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ChatComposer } from './ChatComposer';
import { ChatMessageList } from './ChatMessageList';
import type { ChatMessageItem } from './types';
import { useAiChat } from './use-ai-chat';
import { parseWritingMetadata, writingBody } from './writing-reply';

const PRESETS = [
  {
    task: 'outline',
    label: '扩充提纲',
    prompt: '根据当前文稿的主题和已有结构，补充一份可以继续展开的提纲。',
  },
  {
    task: 'expand',
    label: '续写段落',
    prompt: '延续已有文稿的内容和语气，写出下一段可以插入正文的内容。',
  },
  {
    task: 'polish',
    label: '润色正文',
    prompt: '润色选中的内容；如没有选区，润色当前正文，保留原意、技术事实和必要的格式。',
  },
  {
    task: 'seo-extract',
    label: '提炼 SEO 与标签',
    prompt: '根据当前文稿提炼标题、摘要和标签，有适用字段时提供分享文案。输出 JSON。',
  },
] satisfies Array<{ task: WritingTaskType; label: string; prompt: string }>;

interface AiWritingDrawerProps {
  target: WorkbenchEditorTarget;
  title: string;
  collection: 'blog' | 'stories';
  locale: 'zh' | 'en';
  dark: boolean;
  cursor?: { end: number; source: string };
  selectedText?: string;
  onClose: () => void;
}

export default function AiWritingDrawer({
  target,
  title,
  collection,
  locale,
  dark,
  cursor,
  selectedText,
  onClose,
}: AiWritingDrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState<ChatMessageItem | null>(null);
  const [writeback, setWriteback] = useState<{ ok: boolean; message: string }>();
  const chat = useAiChat((prompt, task) => ({
    task,
    prompt,
    title,
    targetLocale: locale,
    collection,
    currentContent: target.getCurrentBody().slice(0, 4001),
    selectedText: selectedText?.slice(0, 2000),
  }));

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  const canInsertAtCursor = cursor?.source === target.getCurrentBody();

  function apply(message: ChatMessageItem, action: 'replace' | 'insert' | 'metadata') {
    const bridge = new WorkbenchBridge(target);
    try {
      if (action === 'metadata') {
        bridge.applyMetadata(parseWritingMetadata(message.content, collection));
      } else {
        const markdown = writingBody(message.content);
        if (!markdown) throw new Error('回复中没有可写入的正文');
        if (action === 'replace') bridge.replaceContent(markdown);
        else bridge.insertAtCursor(markdown, canInsertAtCursor ? cursor?.end : undefined);
      }
      setConfirmation(null);
      setWriteback({ ok: true, message: '已应用到编辑器。关闭面板后可保存草稿。' });
    } catch (error) {
      setConfirmation(null);
      setWriteback({
        ok: false,
        message: error instanceof Error ? error.message : '应用到编辑器失败',
      });
    }
  }

  function renderReplyActions(message: ChatMessageItem) {
    const index = chat.messages.indexOf(message);
    const task = chat.messages[index - 1]?.task;
    const button = 'rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted';
    if (task === 'seo-extract') {
      return (
        <button type="button" className={button} onClick={() => apply(message, 'metadata')}>
          应用文章属性
        </button>
      );
    }
    return (
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => apply(message, 'insert')}>
          {canInsertAtCursor ? '插入光标处' : '追加到正文'}
        </button>
        <button type="button" className={button} onClick={() => setConfirmation(message)}>
          覆写正文
        </button>
      </div>
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ai-writing-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="ai-assistant-root fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[30rem] border-l border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <h2 id="ai-writing-title" className="font-semibold">
              AI 写作
            </h2>
            <p className="truncate text-xs text-muted-foreground">{title || '未命名文章'}</p>
          </div>
          <button
            type="button"
            aria-label="关闭写作面板"
            onClick={onClose}
            className="rounded-md p-1.5 hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
          {PRESETS.map(({ task, label, prompt }) => (
            <button
              key={task}
              type="button"
              disabled={chat.isStreaming}
              onClick={() => {
                setWriteback(undefined);
                setConfirmation(null);
                void chat.sendMessage(prompt, [], task);
              }}
              className="rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
            >
              {label}
            </button>
          ))}
        </div>

        <div
          ref={chat.scrollRef}
          onScroll={chat.handleScroll}
          className="min-h-0 flex-1 overflow-y-auto p-4"
        >
          {chat.messages.length ? (
            <ChatMessageList
              messages={chat.messages}
              isStreaming={chat.isStreaming}
              isDark={dark}
              copiedId={chat.copiedId}
              onCopy={chat.handleCopy}
              onRegenerate={chat.handleRegenerate}
              renderReplyActions={renderReplyActions}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              选择写作任务，或输入需求。生成时会将当前文稿片段{selectedText ? '和所选文字' : ''}
              提交给所选模型。
            </p>
          )}
        </div>

        {confirmation && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3 text-xs">
            <p className="flex-1">用此回复替换编辑器中的整篇正文？</p>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              className="rounded border border-border px-2 py-1"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => apply(confirmation, 'replace')}
              className="rounded bg-destructive px-2 py-1 text-white"
            >
              确认覆写
            </button>
          </div>
        )}
        {chat.errorMessage && (
          <p role="alert" className="px-4 pt-2 text-xs text-destructive">
            {chat.errorMessage}
          </p>
        )}
        {writeback && (
          <p role={writeback.ok ? 'status' : 'alert'} className="px-4 pt-2 text-xs">
            {writeback.message}
          </p>
        )}
        <div className="border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <ChatComposer
            input={chat.input}
            isStreaming={chat.isStreaming}
            selectedModel={chat.selectedModel}
            textareaRef={chat.textareaRef}
            onInputChange={chat.handleInputChange}
            onSubmit={() => {
              setWriteback(undefined);
              setConfirmation(null);
              const task = chat.messages.findLast((message) => message.role === 'user')?.task;
              void chat.sendMessage(undefined, undefined, task);
            }}
            onAbort={chat.handleAbort}
            onSelectModel={chat.setSelectedModel}
          />
        </div>
      </div>
    </dialog>
  );
}
