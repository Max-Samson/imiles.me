'use client';

import '@/registry/beautiful-ui/showcase.css';

import { Check, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  LoadingState,
  type LoadingStateVariant,
  StreamingText,
  ThinkingState,
  type ThinkingVariant,
  ToolChips,
} from '@/registry/beautiful-ui';
import { Button } from '@/registry/shadcn/button';

/**
 * 1. ThinkingState 深度思考状态交互展台
 */
export function ThinkingStateShowcase() {
  const [variant, setVariant] = useState<ThinkingVariant>('Steps');
  const [replayKey, setReplayKey] = useState(0);

  const variants: Array<{ id: ThinkingVariant; label: string; desc: string }> = [
    { id: 'Steps', label: 'Steps (步骤清单)', desc: '递进步骤、旋转加载到完成对勾' },
    { id: 'Reasoning', label: 'Reasoning (深度推理)', desc: '思维链自然语言散文式推理轨迹' },
    { id: 'Search', label: 'Search (检索轨迹)', desc: '外链检索与资料匹配进度' },
    { id: 'Coding', label: 'Coding (代码调用)', desc: '代码编辑与命令执行行数统计' },
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      {/* 控制器 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {variants.map((v) => (
            <Button
              key={v.id}
              variant={variant === v.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setVariant(v.id);
                setReplayKey((k) => k + 1);
              }}
              className="h-7 text-xs cursor-pointer"
            >
              {v.label}
            </Button>
          ))}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setReplayKey((k) => k + 1)}
          className="h-7 gap-1.5 text-xs cursor-pointer"
        >
          <RotateCcw className="size-3" />
          <span>重新演练</span>
        </Button>
      </div>

      {/* 展台演示区 */}
      <div className="relative flex min-h-[220px] w-full items-start justify-center rounded-2xl border border-border/70 bg-card/40 p-6 backdrop-blur-xl">
        <div className="w-full max-w-xl">
          <ThinkingState key={`${variant}-${replayKey}`} variant={variant} />
        </div>
      </div>
    </div>
  );
}

/**
 * 2. LoadingState 像素矩阵加载态交互展台
 */
export function LoadingStateShowcase() {
  const [variant, setVariant] = useState<LoadingStateVariant>('Drive');
  const [labelPreset, setLabelPreset] = useState('DeepSeek 正在推理…');
  const [replayKey, setReplayKey] = useState(0);

  const variants: Array<{ id: LoadingStateVariant; label: string; desc: string }> = [
    { id: 'Drive', label: 'Drive (矩阵波前)', desc: '方形像素波前循环推进' },
    { id: 'Dots', label: 'Dots (圆点波纹)', desc: '平滑圆点矩阵波纹' },
    { id: 'Orbit', label: 'Orbit (轨道彗星)', desc: '外围轨道彗星循环旋转' },
  ];

  const presets = [
    'DeepSeek 正在推理…',
    '正在检索全站博文…',
    '正在组织结构化草稿…',
    '正在执行代码校验…',
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      {/* 变体切换 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {variants.map((v) => (
            <Button
              key={v.id}
              variant={variant === v.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setVariant(v.id);
                setReplayKey((k) => k + 1);
              }}
              className="h-7 text-xs cursor-pointer"
            >
              {v.label}
            </Button>
          ))}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setReplayKey((k) => k + 1)}
          className="h-7 gap-1.5 text-xs cursor-pointer"
        >
          <RotateCcw className="size-3" />
          <span>重置秒表</span>
        </Button>
      </div>

      {/* 文案预设 */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">文案预设：</span>
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setLabelPreset(preset)}
            className={`rounded-md border px-2.5 py-1 transition-colors cursor-pointer ${
              labelPreset === preset
                ? 'border-primary/50 bg-primary/10 text-primary font-medium'
                : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/50'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      {/* 展台演示区 */}
      <div className="relative flex min-h-[160px] w-full flex-col items-center justify-center gap-4 rounded-2xl border border-border/70 bg-card/40 p-8 backdrop-blur-xl">
        <LoadingState key={replayKey} variant={variant} label={labelPreset} />
      </div>
    </div>
  );
}

/**
 * 3. StreamingText 流式输出与后续追问展台
 */
export function StreamingTextShowcase() {
  const [replayKey, setReplayKey] = useState(0);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const sampleContent =
    '通过引入 Beautiful UI 原生交互规范，AI 助手的输出体验获得了质的飞跃。推理思维链被收拢在独立折叠树中，毫秒级流式呼吸光标跟随字符递进，并在完结时自动触发针对当前上下文的高阶操作芯片，彻底告别单调文本的机械跳跃。';

  const sampleSources = [
    {
      name: 'Beautiful UI Primitives',
      domain: 'beautifului.dev',
      href: 'https://www.beautifului.dev/',
    },
    {
      name: 'Markstream React',
      domain: 'npmjs.com',
      href: 'https://www.npmjs.com/package/markstream-react',
    },
  ];

  const sampleFollowUps = [
    '将此内容插入文章当前光标处',
    '为本段生成 SEO Meta 描述',
    '翻译为地道英文版本',
    '提炼 3 个关键结论点',
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      {/* 控制栏 */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          <span>点击操作芯片体验交互联动，或点击重新打字查看流式渐显</span>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setLastAction(null);
            setReplayKey((k) => k + 1);
          }}
          className="h-7 gap-1.5 text-xs cursor-pointer"
        >
          <RotateCcw className="size-3" />
          <span>重新打字演示</span>
        </Button>
      </div>

      {/* 展台演示区 */}
      <div className="relative flex min-h-[220px] w-full flex-col items-center justify-start rounded-2xl border border-border/70 bg-card/40 p-6 backdrop-blur-xl">
        <div className="w-full max-w-xl">
          <StreamingText
            key={replayKey}
            content={sampleContent}
            simulateTyping
            wordIntervalMs={35}
            sources={sampleSources}
            followUps={sampleFollowUps}
            onFollowUp={(action) => setLastAction(action)}
          />

          {lastAction && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary animate-in fade-in slide-in-from-bottom-1">
              <Check className="size-3.5 stroke-[3]" />
              <span>已触发动作回调：</span>
              <span className="font-semibold">{lastAction}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 4. ToolChips 工具调用状态展台
 */
export function ToolChipsShowcase() {
  const [isWorking, setIsWorking] = useState(false);

  return (
    <div className="flex w-full flex-col gap-6">
      {/* 控制器 */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
        <span className="text-xs text-muted-foreground">
          点击任意工具调用行可展开/收起代码行 Diff 或工具执行终端日志
        </span>

        <Button
          variant={isWorking ? 'default' : 'outline'}
          size="sm"
          onClick={() => setIsWorking((w) => !w)}
          className="h-7 text-xs cursor-pointer"
        >
          {isWorking ? '模拟完成' : '模拟运行中'}
        </Button>
      </div>

      {/* 展台演示区 */}
      <div className="relative flex min-h-[200px] w-full items-start justify-center rounded-2xl border border-border/70 bg-card/40 p-6 backdrop-blur-xl">
        <div className="w-full max-w-xl">
          <ToolChips isWorking={isWorking} />
        </div>
      </div>
    </div>
  );
}
