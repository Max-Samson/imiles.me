'use client';

import './styles.css';

import { useStickToBottom } from '@milesming/ai-assistant/client';
import type { WritingTaskRequest, WritingTaskType } from '@milesming/ai-assistant/core';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type AiModelOption, DEFAULT_MODEL, resolveAiModel } from '@/shared/ai/models';
import { STORAGE_KEY_MESSAGES, STORAGE_KEY_MODEL } from './constants';
import { streamAssistantReply } from './stream-chat';
import type { ChatMessageItem } from './types';
import { buildExportMarkdown, buildTranscriptMarkdown } from './utils';

function restoreMessages(): ChatMessageItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY_MESSAGES);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatMessageItem =>
        item !== null &&
        typeof item === 'object' &&
        typeof (item as ChatMessageItem).id === 'string' &&
        ((item as ChatMessageItem).role === 'user' ||
          (item as ChatMessageItem).role === 'assistant') &&
        typeof (item as ChatMessageItem).content === 'string' &&
        typeof (item as ChatMessageItem).timestamp === 'number',
    );
  } catch {
    return [];
  }
}

function restoreSelectedModel(): AiModelOption {
  if (typeof window === 'undefined') return DEFAULT_MODEL;
  try {
    return resolveAiModel(sessionStorage.getItem(STORAGE_KEY_MODEL)) ?? DEFAULT_MODEL;
  } catch {
    return DEFAULT_MODEL;
  }
}

/**
 * AI 对话状态机：消息持久化、流式请求、重试/复制/导出等交互统一收敛。
 */
export function useAiChat(
  getWritingRequest?: (prompt: string, task: WritingTaskType) => WritingTaskRequest,
) {
  const [messages, setMessages] = useState<ChatMessageItem[]>(() =>
    getWritingRequest ? [] : restoreMessages().filter(({ content, status }) => content || status),
  );
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [selectedModel, setSelectedModel] = useState<AiModelOption>(restoreSelectedModel);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { handleScroll, scheduleScrollToBottom, scrollToBottom, showScrollBottom } =
    useStickToBottom(scrollRef);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  // CMS 草稿对话只驻留在当前抽屉内。
  useEffect(() => {
    if (getWritingRequest) return;
    try {
      sessionStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(messages));
    } catch {
      // 忽略存储错误
    }
  }, [getWritingRequest, messages]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY_MODEL, selectedModel.id);
    } catch {
      // 忽略存储错误
    }
  }, [selectedModel]);

  // 清空二次确认 3.5s 后自动复原，避免误触常驻。
  useEffect(() => {
    if (!confirmClear) return;
    const timer = setTimeout(() => setConfirmClear(false), 3500);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  useEffect(() => {
    if (messages.length > 0) {
      scheduleScrollToBottom();
    }
  }, [messages, scheduleScrollToBottom]);

  const sendMessage = useCallback(
    async (
      textToSend?: string,
      history: ChatMessageItem[] = messages,
      task: WritingTaskType = 'draft',
    ) => {
      const content = (textToSend ?? input).trim();
      if (!content || abortControllerRef.current) return;
      const writing = getWritingRequest?.(content, task);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setErrorMessage(null);
      const now = Date.now();
      const assistantMessageId = crypto.randomUUID();
      const userMessage: ChatMessageItem = {
        id: crypto.randomUUID(),
        role: 'user',
        task: writing?.task,
        content,
        timestamp: now,
      };
      const initialAssistantMessage: ChatMessageItem = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: now,
      };

      const updatedHistory = [...history, userMessage];
      setMessages([...updatedHistory, initialAssistantMessage]);
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
      setIsStreaming(true);

      try {
        await streamAssistantReply({
          messages: updatedHistory,
          model: selectedModel,
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(180_000)]),
          writing,
          onDelta: (content, reasoning) => {
            setMessages((prev) =>
              prev.map((message) =>
                message.id === assistantMessageId ? { ...message, content, reasoning } : message,
              ),
            );
          },
        });
      } catch (err: unknown) {
        if (controller.signal.aborted) {
          setMessages((prev) =>
            prev.map((message) =>
              message.id === assistantMessageId ? { ...message, status: 'stopped' } : message,
            ),
          );
          return;
        }
        const errorText =
          err instanceof Error && err.name === 'TimeoutError'
            ? '等待 AI 响应超时，请重试'
            : err instanceof Error
              ? err.message
              : '连接 AI 网关服务失败';
        setErrorMessage(errorText);
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantMessageId ? { ...message, status: 'error' } : message,
          ),
        );
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [getWritingRequest, input, messages, selectedModel],
  );

  const handleAbort = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleClearConfirm = useCallback(() => {
    if (isStreaming) handleAbort();
    setMessages([]);
    setErrorMessage(null);
    setConfirmClear(false);
    if (getWritingRequest) return;
    try {
      sessionStorage.removeItem(STORAGE_KEY_MESSAGES);
    } catch {
      // 忽略
    }
  }, [getWritingRequest, handleAbort, isStreaming]);

  const handleRegenerate = useCallback(
    (assistantMessageId: string) => {
      if (isStreaming) return;
      const targetIndex = messages.findIndex((message) => message.id === assistantMessageId);
      if (targetIndex === -1) return;

      let lastUserMessage: ChatMessageItem | null = null;
      for (let index = targetIndex - 1; index >= 0; index--) {
        if (messages[index].role === 'user') {
          lastUserMessage = messages[index];
          break;
        }
      }
      if (!lastUserMessage) return;

      const truncatedHistory = messages.slice(0, messages.indexOf(lastUserMessage));
      void sendMessage(lastUserMessage.content, truncatedHistory, lastUserMessage.task);
    },
    [isStreaming, messages, sendMessage],
  );

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // 忽略剪贴板权限错误
    }
  }, []);

  const handleCopyAll = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(buildTranscriptMarkdown(messages));
      setCopiedId('export-all');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // 忽略剪贴板权限错误
    }
  }, [messages]);

  const handleDownloadMarkdown = useCallback(() => {
    const text = buildExportMarkdown(messages, selectedModel.name, selectedModel.provider);
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ai-chat-${new Date().toISOString().slice(0, 10)}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [messages, selectedModel]);

  const handleInputChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    const element = event.target;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, []);

  return {
    messages,
    input,
    isStreaming,
    copiedId,
    errorMessage,
    confirmClear,
    selectedModel,
    setSelectedModel,
    setErrorMessage,
    setConfirmClear,
    scrollRef,
    textareaRef,
    handleScroll,
    scrollToLatest: () => scrollToBottom(true),
    showScrollBottom,
    sendMessage,
    handleAbort,
    handleClearConfirm,
    handleRegenerate,
    handleCopy,
    handleCopyAll,
    handleDownloadMarkdown,
    handleInputChange,
  };
}
