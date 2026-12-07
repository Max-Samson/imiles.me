import type { SmoothMarkdownStreamOptions } from 'markstream-react';
import MarkdownRender from 'markstream-react';
import type * as React from 'react';
import { useMemo } from 'react';
import type { WorkbenchEditorTarget } from '../../adapters/workbench-bridge';
import { createArtifactActionComponents } from './ArtifactActionNode';
import { getCodeBlockOptions } from './codeblock-config';
import { chatStreamingComponents, ThinkingBlock } from './ThinkingAccordion';

/**
 * 流式上屏节奏：保留逐字浮现的观感，但把滞后压到 3–5 帧。
 * markstream 默认值（40–1000 字/秒、900ms 目标延迟、每帧上限 80 字）
 * 在上游成批到达时会积压，表现为“响应结束后还在打字”。
 */
const STREAM_PACING: SmoothMarkdownStreamOptions = {
  startDelayMs: 0,
  targetLatencyMs: 90,
  catchUpLatencyMs: 45,
  catchUpThreshold: 120,
  minCharsPerSecond: 240,
  maxCharsPerSecond: 12_000,
  maxCharsPerCommit: 2048,
  maxCommitFps: 60,
};

export interface AiStreamRendererProps {
  /** 当前收到的 Markdown 文本流 */
  content: string;
  reasoning?: string;
  reasoningActive?: boolean;
  /** 是否处于活跃流式生成中 */
  isStreaming?: boolean;
  /** 是否是生成完毕的最终状态（默认 !isStreaming） */
  isDone?: boolean;
  /** 是否启用暗色主题 */
  isDark?: boolean;
  /** 自定义作用域 key（用于 CSS 隔离，默认 'chat'） */
  customId?: string;
  /** 外层附加样式类 */
  className?: string;
  /** 可选：工作台回写目标接口，若传入则自动激活 <artifact> 回写动作 */
  workbenchTarget?: WorkbenchEditorTarget;
  /** 代码复制事件通知 */
  onCopyCode?: (code: string) => void;
}

export function AiStreamRenderer({
  content,
  reasoning,
  reasoningActive = false,
  isStreaming = false,
  isDone = !isStreaming,
  isDark = false,
  customId = 'chat',
  className = '',
  workbenchTarget,
  onCopyCode,
}: AiStreamRendererProps): React.JSX.Element {
  const htmlComponents = useMemo(() => {
    return createArtifactActionComponents(workbenchTarget);
  }, [workbenchTarget]);

  return (
    <div className={`ai-stream-renderer-root ${className}`} data-custom-id={customId}>
      {reasoning && <ThinkingBlock content={reasoning} isThinking={reasoningActive} />}
      {content && (
        <MarkdownRender
          customId={customId}
          content={content}
          htmlPolicy="safe"
          final={isDone}
          typewriter={isStreaming}
          // 平滑重放仅在流式期间（typewriter）启用；节奏由 STREAM_PACING 收敛，
          // 不做关闭，避免整块跳字。
          smoothStreaming="auto"
          smoothStreamingOptions={STREAM_PACING}
          isDark={isDark}
          viewportPriority={true}
          renderCodeBlocksAsPre={false}
          themes={['pierre-dark', 'pierre-light']}
          codeBlockDarkTheme="pierre-dark"
          codeBlockLightTheme="pierre-light"
          streamingComponents={chatStreamingComponents}
          htmlComponents={htmlComponents}
          codeBlockOptions={getCodeBlockOptions(isDark)}
          onCopy={onCopyCode}
        />
      )}
    </div>
  );
}
