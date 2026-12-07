'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export type LoadingStateVariant = 'Drive' | 'Dots' | 'Orbit';

export interface LoadingStateProps {
  /** 动效几何形态：Drive (方形脉冲波前) · Dots (圆点波前) · Orbit (外围轨道彗星) */
  variant?: LoadingStateVariant;
  /** 提示文案 */
  label?: string;
  /** 外部传入的秒表秒数；若未提供则内部自动按 100ms 计时 */
  elapsedSeconds?: number;
  /** 是否隐藏秒表显示 */
  hideTimer?: boolean;
  /** 外层容器样式 */
  className?: string;
}

const chevron = Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3);
  const c = i % 3;
  return (c + Math.abs(r - 1)) * 90;
});

const ORBIT_ORDER = [0, 1, 2, 5, 8, 7, 6, 3];
const orbit = Array.from({ length: 9 }, (_, i) => {
  const k = ORBIT_ORDER.indexOf(i);
  return k === -1 ? null : k * 110;
});

const PATTERNS: Record<
  LoadingStateVariant,
  { delays: (number | null)[]; dur: number; round: boolean }
> = {
  Drive: { delays: chevron, dur: 650, round: false },
  Dots: { delays: chevron, dur: 650, round: true },
  Orbit: { delays: orbit, dur: 950, round: false },
};

function LoaderGrid({
  delays,
  dur,
  round,
}: {
  delays: (number | null)[];
  dur: number;
  round: boolean;
}) {
  return (
    <span aria-hidden className="grid shrink-0 grid-cols-[repeat(3,4.5px)] gap-[2px]">
      {delays.map((delay, index) => {
        const isMuted = delay === null;
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 9 fixed matrix cells
            key={index}
            className={cn(
              'size-[4.5px] bg-primary transition-opacity',
              round ? 'rounded-full' : 'rounded-[1px]',
            )}
            style={{
              opacity: isMuted ? 0.08 : 0.2,
              animation: isMuted ? 'none' : `pixel-on ${dur}ms ease-in-out ${delay}ms infinite`,
            }}
          />
        );
      })}
    </span>
  );
}

export function LoadingState({
  variant = 'Drive',
  label = '正在思考…',
  elapsedSeconds,
  hideTimer = false,
  className,
}: LoadingStateProps) {
  const [internalElapsed, setInternalElapsed] = useState(0);

  useEffect(() => {
    if (elapsedSeconds !== undefined) return;
    const start = performance.now();
    const timer = setInterval(() => {
      setInternalElapsed((performance.now() - start) / 1000);
    }, 100);
    return () => clearInterval(timer);
  }, [elapsedSeconds]);

  const activeElapsed = elapsedSeconds ?? internalElapsed;
  const cfg = PATTERNS[variant] ?? PATTERNS.Drive;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2.5 rounded-full border border-border/60 bg-muted/30 px-3 py-1.5 text-xs select-none backdrop-blur-xs',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <LoaderGrid delays={cfg.delays} dur={cfg.dur} round={cfg.round} />
      <span className="font-medium tracking-tight text-foreground/85 animate-pulse">{label}</span>
      {!hideTimer && (
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground/75">
          {activeElapsed.toFixed(1)}s
        </span>
      )}
    </div>
  );
}
export default LoadingState;
