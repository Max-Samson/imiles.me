'use client';

import {
  BarChart3,
  Bot,
  Check,
  Copy,
  Eye,
  FolderCode,
  Layers,
  Monitor,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { MacOSFolder } from '@/components/ui/macos-folder';
import { cn } from '@/lib/utils';

type PresetMode = 'image' | 'canvas' | 'chart';
type EmblemKey = 'monitor' | 'sparkles' | 'bot' | 'folder' | 'none';
type StageTheme = 'dots' | 'finder-light' | 'obsidian';

const EMBLEM_OPTIONS: { id: EmblemKey; label: string }[] = [
  { id: 'monitor', label: 'Monitor' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'bot', label: 'Bot' },
  { id: 'folder', label: 'Folder' },
  { id: 'none', label: '无图标' },
];

const STAGE_THEMES: { id: StageTheme; label: string }[] = [
  { id: 'dots', label: 'Finder 画布' },
  { id: 'finder-light', label: '浅色桌面' },
  { id: 'obsidian', label: '深空桌面' },
];

function renderEmblemIcon(key: EmblemKey): ReactNode {
  const iconClass = 'h-10 w-10 sm:h-11 sm:w-11';
  switch (key) {
    case 'monitor':
      return <Monitor className={iconClass} strokeWidth={1.6} />;
    case 'sparkles':
      return <Sparkles className={iconClass} strokeWidth={1.6} />;
    case 'bot':
      return <Bot className={iconClass} strokeWidth={1.6} />;
    case 'folder':
      return <FolderCode className={iconClass} strokeWidth={1.6} />;
    case 'none':
      return null;
  }
}

function ParticleFallbackPreview() {
  const dots = [
    { id: 'd1', left: '18%', top: '28%', size: 4, opacity: 0.45 },
    { id: 'd2', left: '34%', top: '58%', size: 6, opacity: 0.7 },
    { id: 'd3', left: '48%', top: '34%', size: 8, opacity: 0.95 },
    { id: 'd4', left: '63%', top: '64%', size: 5, opacity: 0.6 },
    { id: 'd5', left: '76%', top: '30%', size: 7, opacity: 0.85 },
  ];

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-slate-950 p-2.5 text-sky-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_55%_38%,rgba(56,189,248,0.28),transparent_65%)]" />
      {dots.map((dot) => (
        <span
          key={dot.id}
          style={{
            left: dot.left,
            top: dot.top,
            width: `${dot.size}px`,
            height: `${dot.size}px`,
            opacity: dot.opacity,
          }}
          className="absolute rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.8)]"
        />
      ))}
      <div className="relative flex items-center justify-between font-mono text-[9px] text-sky-200/80">
        <span>Canvas 2D</span>
        <span className="rounded bg-sky-400/20 px-1 py-0.5 text-[8px] text-sky-200">Live</span>
      </div>
      <div className="relative rounded bg-white/10 px-1.5 py-1 font-mono text-[8px] text-sky-100/90">
        scale = fov / (fov + pz)
      </div>
    </div>
  );
}

function TelemetryFallbackPreview() {
  const bars = [
    { id: 'b1', height: '42%' },
    { id: 'b2', height: '68%' },
    { id: 'b3', height: '54%' },
    { id: 'b4', height: '88%' },
    { id: 'b5', height: '74%' },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-900 to-sky-950 p-2.5 text-slate-100">
      <div className="flex items-center justify-between font-mono text-[8px] text-sky-300/90">
        <span>CPU / GPU</span>
        <span>94%</span>
      </div>
      <div className="flex h-12 items-end gap-1.5 pt-1">
        {bars.map((bar) => (
          <div
            key={bar.id}
            style={{ height: bar.height }}
            className="flex-1 rounded-t-sm bg-gradient-to-t from-sky-500 to-cyan-300"
          />
        ))}
      </div>
    </div>
  );
}

const RICH_LEFT_SHEET = (
  <div className="space-y-1.5 font-mono text-[8px] text-slate-500 dark:text-slate-300">
    <div className="flex items-center gap-1">
      <span className="size-1.5 rounded-full bg-rose-400" />
      <span className="size-1.5 rounded-full bg-amber-400" />
      <span className="size-1.5 rounded-full bg-emerald-400" />
    </div>
    <div className="h-1.5 w-3/4 rounded-full bg-sky-500/30" />
    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
    <div className="h-1.5 w-2/3 rounded-full bg-slate-200 dark:bg-slate-700" />
  </div>
);

const RICH_RIGHT_SHEET = (
  <div className="flex h-full flex-col justify-between text-[8px] text-slate-500 dark:text-slate-300">
    <div className="flex items-center justify-between">
      <span className="rounded bg-emerald-500/15 px-1 py-0.5 font-mono text-emerald-600 dark:text-emerald-300">
        60 FPS
      </span>
      <span className="font-mono text-slate-400">v2.1</span>
    </div>
    <div className="space-y-1">
      <div className="h-1.5 w-4/5 rounded-full bg-sky-400/35" />
      <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
    </div>
  </div>
);

const STATUS_DOT_BADGE = (
  <span className="inline-flex items-center gap-1 rounded-full bg-white/30 px-1.5 py-0.5 font-mono text-[9px] font-medium text-sky-950 backdrop-blur-xs dark:bg-sky-950/55 dark:text-sky-100">
    <span className="size-1.5 rounded-full bg-emerald-500" />
    <span>Active</span>
  </span>
);

/**
 * Curated hero showcase for ComponentPreview displaying image cover, live canvas fallback,
 * and custom telemetry sheet variants with click-to-pin open state support.
 */
export function MacOSFolderShowcase() {
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  const showcaseItems = [
    {
      id: 'cover',
      label: '封面图预览 · Image Sheet',
      props: {
        previewImage: {
          src: '/projects/mtimer/mtimer-cover-zh.jpeg',
          alt: 'MTimer 应用预览',
        },
        emblem: <Monitor className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={1.6} />,
        cornerBadge: STATUS_DOT_BADGE,
      },
    },
    {
      id: 'fallback',
      label: '自定义画布 · UI Fallback',
      props: {
        previewFallback: <ParticleFallbackPreview />,
        leftSheetContent: RICH_LEFT_SHEET,
        rightSheetContent: RICH_RIGHT_SHEET,
        emblem: <Sparkles className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={1.6} />,
      },
    },
    {
      id: 'telemetry',
      label: '数据面板 · Telemetry Sheets',
      props: {
        previewFallback: <TelemetryFallbackPreview />,
        leftSheetContent: RICH_LEFT_SHEET,
        rightSheetContent: RICH_RIGHT_SHEET,
        emblem: <BarChart3 className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={1.6} />,
      },
    },
  ];

  return (
    <div className="flex w-full flex-col items-center gap-6 pt-10">
      <div className="grid w-full max-w-3xl grid-cols-1 gap-y-10 sm:grid-cols-3 sm:gap-6">
        {showcaseItems.map((item) => {
          const isOpen = pinnedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPinnedId((prev) => (prev === item.id ? null : item.id))}
              aria-pressed={isOpen}
              className={cn(
                'group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--playground-accent,#0ea5e9)]',
                isOpen
                  ? 'border-[var(--playground-accent,#0ea5e9)]/40 bg-[var(--playground-accent,#0ea5e9)]/8'
                  : 'border-transparent hover:bg-muted/30',
              )}
            >
              <MacOSFolder
                {...item.props}
                open={isOpen}
                className="max-w-[172px] sm:max-w-[188px]"
              />
              <div className="flex flex-col items-center gap-1.5">
                <span className="font-mono text-xs text-muted-foreground transition-colors group-hover:text-foreground">
                  {item.label}
                </span>
                <span
                  className={cn(
                    'inline-flex h-5 min-w-[92px] items-center justify-center rounded-full border px-2 font-mono text-[10px] leading-none transition-colors',
                    isOpen
                      ? 'border-[var(--playground-accent,#0ea5e9)]/40 bg-[var(--playground-accent,#0ea5e9)]/15 text-[var(--playground-accent,#0ea5e9)] font-semibold'
                      : 'border-border/50 bg-muted/30 text-muted-foreground/80',
                  )}
                >
                  {isOpen ? 'Pinned · Open' : '点击锁定展开'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-center font-mono text-[11px] text-muted-foreground/80">
        桌面端悬停即可触发 3D 扇形弹出；点击任意文件夹可锁定展开态（适配移动端触控查看）
      </p>
    </div>
  );
}

/**
 * Interactive playground sandbox for configuring MacOSFolder props and testing open,
 * sheet, emblem, badge, and reduced-motion combinations in real time.
 */
export default function MacOSFolderDemo() {
  const [preset, setPreset] = useState<PresetMode>('image');
  const [emblem, setEmblem] = useState<EmblemKey>('monitor');
  const [stageTheme, setStageTheme] = useState<StageTheme>('dots');
  const [open, setOpen] = useState(false);
  const [showCornerBadge, setShowCornerBadge] = useState(true);
  const [customSheets, setCustomSheets] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [copied, setCopied] = useState(false);

  const stageBgClass = useMemo(() => {
    switch (stageTheme) {
      case 'dots':
        return 'bg-muted/20 bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.12)_1px,transparent_1px)] [background-size:18px_18px]';
      case 'finder-light':
        return 'bg-gradient-to-br from-slate-100 via-sky-50 to-slate-200 text-slate-900';
      case 'obsidian':
        return 'bg-gradient-to-br from-neutral-950 via-slate-950 to-sky-950/60 text-slate-100';
    }
  }, [stageTheme]);

  const generatedSnippet = useMemo(() => {
    const props: string[] = [];
    if (preset === 'image') {
      props.push(
        `  previewImage={{ src: '/projects/mtimer/mtimer-cover-zh.jpeg', alt: 'MTimer 应用预览' }}`,
      );
    } else if (preset === 'canvas') {
      props.push(
        '  previewFallback={<div className="h-full bg-slate-950 p-3 text-sky-300">Canvas 2D</div>}',
      );
    } else {
      props.push(
        '  previewFallback={<div className="h-full bg-sky-950 p-3 text-white">CPU / GPU · 94%</div>}',
      );
    }
    if (customSheets) {
      props.push('  leftSheetContent={<code className="text-xs">index.tsx</code>}');
      props.push('  rightSheetContent={<span className="text-xs">60 FPS</span>}');
    }
    const imports = ["import { MacOSFolder } from '@/components/ui/macos-folder';"];
    if (emblem !== 'none') {
      const iconName = {
        monitor: 'Monitor',
        sparkles: 'Sparkles',
        bot: 'Bot',
        folder: 'FolderCode',
      }[emblem];
      imports.push(`import { ${iconName} } from 'lucide-react';`);
      props.push(`  emblem={<${iconName} className="h-11 w-11" strokeWidth={1.6} />}`);
    }
    if (showCornerBadge) {
      props.push(
        '  cornerBadge={<span className="rounded-full bg-white/30 px-2 text-xs">Active</span>}',
      );
    }
    if (open) props.push('  open');
    if (reducedMotion) props.push('  reducedMotion');

    return `${imports.join('\n')}

export default function FolderExample() {
  return (
    <MacOSFolder
${props.map((prop) => `    ${prop}`).join('\n')}
    />
  );
}`;
  }, [preset, customSheets, emblem, showCornerBadge, open, reducedMotion]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard write unavailable in restricted contexts.
    }
  };

  const handleReset = () => {
    setPreset('image');
    setEmblem('monitor');
    setStageTheme('dots');
    setOpen(false);
    setShowCornerBadge(true);
    setCustomSheets(true);
    setReducedMotion(false);
  };

  const previewProps = useMemo(() => {
    if (preset === 'image') {
      return {
        previewImage: {
          src: '/projects/mtimer/mtimer-cover-zh.jpeg',
          alt: 'MTimer 应用预览',
        },
      };
    }
    if (preset === 'canvas') {
      return { previewFallback: <ParticleFallbackPreview /> };
    }
    return { previewFallback: <TelemetryFallbackPreview /> };
  }, [preset]);

  return (
    <div className="overflow-hidden rounded-3xl border border-border/70 bg-card/40 shadow-xl backdrop-blur-xl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 bg-muted/20 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--playground-accent,#0ea5e9)]/15 text-[var(--playground-accent,#0ea5e9)]">
            <Sliders className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">MacOSFolder 交互调参台</h3>
            <p className="text-[11px] text-muted-foreground">
              测试内页预览内容、扇形折页、凹凸徽章、展开锁定与无障碍降级状态
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border/70 bg-background/70 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>重置默认</span>
        </button>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Stage */}
        <div
          className={cn(
            'relative flex min-h-[360px] flex-col items-center justify-center gap-6 border-b border-border/60 p-8 pt-14 lg:col-span-6 lg:min-h-[480px] lg:border-r lg:border-b-0',
            stageTheme === 'obsidian' && 'dark',
            stageBgClass,
          )}
        >
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-pressed={open}
            className="flex w-full max-w-[232px] cursor-pointer justify-center rounded-2xl p-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--playground-accent,#0ea5e9)]"
          >
            <MacOSFolder
              {...previewProps}
              leftSheetContent={customSheets ? RICH_LEFT_SHEET : undefined}
              rightSheetContent={customSheets ? RICH_RIGHT_SHEET : undefined}
              emblem={renderEmblemIcon(emblem)}
              cornerBadge={showCornerBadge ? STATUS_DOT_BADGE : undefined}
              open={open}
              reducedMotion={reducedMotion}
            />
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className={cn(
                'inline-flex min-w-[260px] cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 transition-colors',
                open
                  ? 'border-[var(--playground-accent,#0ea5e9)]/60 bg-[var(--playground-accent,#0ea5e9)]/15 text-[var(--playground-accent,#0ea5e9)] font-medium'
                  : stageTheme === 'finder-light'
                    ? 'border-slate-300/90 bg-white/80 text-slate-600 hover:text-slate-900'
                    : 'border-border/70 bg-background/80 text-muted-foreground hover:text-foreground',
              )}
            >
              <Eye className="size-3 shrink-0" aria-hidden="true" />
              <span>{open ? '展开锁定：已开启 (open=true)' : '悬停预览 · 点击切换锁定展开'}</span>
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col justify-between gap-5 p-6 lg:col-span-6">
          <div className="space-y-5">
            {/* Content Preset */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Layers
                  className="size-3.5 text-[var(--playground-accent,#0ea5e9)]"
                  aria-hidden="true"
                />
                <span>中心预览内容 (previewImage / previewFallback)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'image', label: '封面截图' },
                  { id: 'canvas', label: '粒子画布' },
                  { id: 'chart', label: '统计图表' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item.id as PresetMode)}
                    className={cn(
                      'cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                      preset === item.id
                        ? 'playground-accent-active font-semibold'
                        : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Emblem */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-foreground">
                封面活版凹印微章 (emblem)
              </span>
              <div className="flex flex-wrap gap-2">
                {EMBLEM_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEmblem(item.id)}
                    className={cn(
                      'cursor-pointer rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-colors',
                      emblem === item.id
                        ? 'playground-accent-active font-semibold'
                        : 'border-border/60 bg-muted/20 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stage Theme */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-foreground">舞台背景环境</span>
              <div className="flex flex-wrap gap-2">
                {STAGE_THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStageTheme(item.id)}
                    className={cn(
                      'cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
                      stageTheme === item.id
                        ? 'playground-accent-active font-semibold'
                        : 'border-border/60 bg-muted/20 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Boolean Flags */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setCustomSheets((prev) => !prev)}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition-colors',
                  customSheets
                    ? 'border-[var(--playground-accent,#0ea5e9)]/45 bg-[var(--playground-accent,#0ea5e9)]/10 text-foreground'
                    : 'border-border/60 bg-muted/20 text-muted-foreground',
                )}
              >
                <span>自定义左右扇页</span>
                <span className="w-14 text-right font-mono text-[11px] tabular-nums">
                  {customSheets ? 'ON' : 'DEFAULT'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowCornerBadge((prev) => !prev)}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition-colors',
                  showCornerBadge
                    ? 'border-[var(--playground-accent,#0ea5e9)]/45 bg-[var(--playground-accent,#0ea5e9)]/10 text-foreground'
                    : 'border-border/60 bg-muted/20 text-muted-foreground',
                )}
              >
                <span>角标指示器 (cornerBadge)</span>
                <span className="w-14 text-right font-mono text-[11px] tabular-nums">
                  {showCornerBadge ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition-colors',
                  open
                    ? 'border-[var(--playground-accent,#0ea5e9)]/45 bg-[var(--playground-accent,#0ea5e9)]/10 text-foreground'
                    : 'border-border/60 bg-muted/20 text-muted-foreground',
                )}
              >
                <span>强制展开 (open)</span>
                <span className="w-14 text-right font-mono text-[11px] tabular-nums">
                  {open ? 'TRUE' : 'FALSE'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setReducedMotion((prev) => !prev)}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition-colors',
                  reducedMotion
                    ? 'border-amber-500/50 bg-amber-500/10 text-foreground'
                    : 'border-border/60 bg-muted/20 text-muted-foreground',
                )}
              >
                <span>减弱动态 (reducedMotion)</span>
                <span className="w-14 text-right font-mono text-[11px] tabular-nums">
                  {reducedMotion ? 'TRUE' : 'FALSE'}
                </span>
              </button>
            </div>
          </div>

          {/* Live Code (fixed container height prevents vertical page jitter when toggling props) */}
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-neutral-950 text-sky-300">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] font-mono text-neutral-400">
              <span>Live JSX</span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex cursor-pointer items-center gap-1 text-neutral-300 transition-colors hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="size-3 text-emerald-400" aria-hidden="true" />
                    <span>已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3" aria-hidden="true" />
                    <span>复制</span>
                  </>
                )}
              </button>
            </div>
            <pre className="h-[188px] overflow-auto scrollbar-none p-4 text-xs leading-relaxed">
              <code>{generatedSnippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
