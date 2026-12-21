'use client';

import { Icon } from '@iconify/react';
import { Check, Copy, Download, FileText, Trash2 } from 'lucide-react';
import { Button } from '@/registry/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/registry/shadcn/dropdown-menu';
import type { AiModelOption } from '@/shared/ai/models';
import { cn } from '../../../lib/utils';
import { GeminiStarIcon } from './icons';

interface AssistantHeaderProps {
  selectedModel: AiModelOption;
  isStreaming: boolean;
  errorMessage: string | null;
  hasMessages: boolean;
  copiedId: string | null;
  confirmClear: boolean;
  onCopyAll: () => void;
  onDownloadMarkdown: () => void;
  onRequestClear: () => void;
  onConfirmClear: () => void;
  onDismissError: () => void;
}

function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="z-10 flex animate-in items-center justify-between border-b border-destructive/20 bg-destructive/10 px-4 py-2 text-xs text-destructive fade-in">
      <span className="flex items-center gap-1.5">
        <span className="font-semibold">调用失败:</span>
        <span>{message}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-2 underline hover:opacity-80 cursor-pointer"
      >
        关闭
      </button>
    </div>
  );
}

export function AssistantHeader({
  selectedModel,
  isStreaming,
  errorMessage,
  hasMessages,
  copiedId,
  confirmClear,
  onCopyAll,
  onDownloadMarkdown,
  onRequestClear,
  onConfirmClear,
  onDismissError,
}: AssistantHeaderProps) {
  return (
    <>
      <div className="z-10 flex items-center justify-between border-b border-border/70 bg-card/60 px-4 py-2.5 backdrop-blur-xs sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <GeminiStarIcon className="size-5 shrink-0" />
          <h2 className="shrink-0 text-sm font-semibold tracking-tight text-foreground">AI 助手</h2>
          <span className="text-border">·</span>
          <div className="inline-flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground select-none">
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                isStreaming
                  ? 'animate-pulse bg-amber-500'
                  : errorMessage
                    ? 'bg-destructive'
                    : 'bg-emerald-500',
              )}
            />
            {/* 当前模型图标由 models.ts 配置驱动 */}
            <Icon
              icon={selectedModel.icon}
              width={14}
              height={14}
              color={selectedModel.iconColor}
              aria-hidden="true"
            />
            <span className="truncate font-medium text-foreground/85">
              {selectedModel.shortName}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                disabled={!hasMessages}
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-30"
              >
                <Download className="size-3.5" />
                <span className="hidden sm:inline">导出</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="ai-assistant-root w-44">
              <DropdownMenuItem onClick={onCopyAll} className="gap-2 py-1.5 text-xs cursor-pointer">
                {copiedId === 'export-all' ? (
                  <>
                    <Check className="size-3.5 text-emerald-500" />
                    <span className="font-medium text-emerald-500">已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>复制全部 Markdown</span>
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onDownloadMarkdown}
                className="gap-2 py-1.5 text-xs cursor-pointer"
              >
                <FileText className="size-3.5" />
                <span>下载 .md 文件</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {confirmClear ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onConfirmClear}
              className="h-7 animate-in gap-1 px-2.5 text-xs font-medium fade-in cursor-pointer"
            >
              <Check className="size-3.5" />
              <span>确认清空?</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRequestClear}
              disabled={!hasMessages || isStreaming}
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer disabled:opacity-30"
              title="清空记录"
            >
              <Trash2 className="size-3.5" />
              <span className="hidden sm:inline">清空</span>
            </Button>
          )}
        </div>
      </div>

      {errorMessage && <ErrorBanner message={errorMessage} onDismiss={onDismissError} />}
    </>
  );
}
