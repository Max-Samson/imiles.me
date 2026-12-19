'use client';

import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/utils';

export interface MacOSFolderProps {
  /** Primary preview image displayed in the center peeking sheet. */
  previewImage?: {
    src: string;
    alt?: string;
  };
  /** Custom fallback visual when a project has no static cover image. */
  previewFallback?: ReactNode;
  /** Decorative preview content for the left fanned sheet. */
  leftSheetContent?: ReactNode;
  /** Decorative preview content for the right fanned sheet. */
  rightSheetContent?: ReactNode;
  /** Embossed icon glyph centered on the front folder cover. */
  emblem?: ReactNode;
  /** Compact corner indicator placed on the front cover. */
  cornerBadge?: ReactNode;
  /** Programmatically hold the folder in its fanned-open state. */
  open?: boolean;
  /** Disable spatial tilt and fan-out motion when reduced motion is preferred. */
  reducedMotion?: boolean;
  /** Optional class overrides for the folder wrapper. */
  className?: string;
}

/**
 * Adaptive macOS Finder-style folder visual featuring a continuous tabbed back plate,
 * recessed pocket cavity, fanned document sheets, letterpress-embossed emblem,
 * and translucent Finder blue glass front cover.
 */
export function MacOSFolder({
  previewImage,
  previewFallback,
  leftSheetContent,
  rightSheetContent,
  emblem,
  cornerBadge,
  open = false,
  reducedMotion = false,
  className,
}: MacOSFolderProps) {
  const uid = useId();
  const lightGradientId = `macos-folder-back-light-${uid}`;
  const darkGradientId = `macos-folder-back-dark-${uid}`;

  return (
    <div
      data-open={open ? 'true' : undefined}
      className={cn(
        'macos-folder relative mx-auto aspect-[5/4] w-[216px] max-w-full select-none [perspective:950px]',
        reducedMotion && 'macos-folder--reduced',
        className,
      )}
    >
      {/* Grounded Finder desktop contact shadow */}
      <div
        aria-hidden="true"
        className="macos-folder-shadow pointer-events-none absolute inset-x-[9%] -bottom-1.5 h-3.5 rounded-full bg-sky-950/18 blur-md transition-[transform,opacity] duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] dark:bg-black/75"
      />

      {/* Layer 1: Continuous SVG back plate with authentic Finder S-curve tab */}
      <svg
        viewBox="0 0 240 192"
        fill="none"
        aria-hidden="true"
        className="macos-folder-back pointer-events-none absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_6px_14px_oklch(0.45_0.12_242_/_0.18)] dark:drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)]"
      >
        <defs>
          <linearGradient
            id={lightGradientId}
            x1="120"
            y1="10"
            x2="120"
            y2="186"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#4BB4F8" />
            <stop offset="55%" stopColor="#359AE8" />
            <stop offset="100%" stopColor="#237BC9" />
          </linearGradient>
          <linearGradient
            id={darkGradientId}
            x1="120"
            y1="10"
            x2="120"
            y2="186"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#3B82C4" stopOpacity="0.92" />
            <stop offset="60%" stopColor="#245B92" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#163C66" stopOpacity="0.98" />
          </linearGradient>
        </defs>

        {/* Light back silhouette — lower corners tucked cleanly behind front cover */}
        <path
          d="M 16 10 H 84 C 94 10, 99 15, 105 21 C 110 27, 115 30, 125 30 H 224 A 12 12 0 0 1 235 42 V 173 A 12 12 0 0 1 223 185 H 17 A 12 12 0 0 1 5 173 V 22 A 12 12 0 0 1 16 10 Z"
          fill={`url(#${lightGradientId})`}
          className="stroke-sky-900/10 dark:hidden"
          strokeWidth="1"
        />
        {/* Light top edge specular highlight along tab & shoulder */}
        <path
          d="M 16 11 H 84 C 94 11, 99 16, 105 22 C 110 28, 115 31, 125 31 H 224"
          className="stroke-white/50 dark:hidden"
          strokeWidth="1.25"
          strokeLinecap="round"
        />

        {/* Dark back silhouette — lower corners tucked cleanly behind front cover */}
        <path
          d="M 16 10 H 84 C 94 10, 99 15, 105 21 C 110 27, 115 30, 125 30 H 224 A 12 12 0 0 1 235 42 V 173 A 12 12 0 0 1 223 185 H 17 A 12 12 0 0 1 5 173 V 22 A 12 12 0 0 1 16 10 Z"
          fill={`url(#${darkGradientId})`}
          className="hidden stroke-sky-200/20 dark:block"
          strokeWidth="1"
        />
        {/* Dark top edge rim light */}
        <path
          d="M 16 11 H 84 C 94 11, 99 16, 105 22 C 110 28, 115 31, 125 31 H 224"
          className="hidden stroke-sky-200/35 dark:block"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>

      {/* Layer 2: Recessed interior pocket shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[3.5%] top-[17%] h-[18%] rounded-t-[10px] bg-gradient-to-b from-sky-950/32 via-sky-950/15 to-transparent dark:from-slate-950/75 dark:via-slate-950/40 dark:to-transparent"
      />

      {/* Layer 3: Fanned document preview sheets tucked inside the pocket */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {/* Left fanned sheet */}
        <div
          aria-hidden="true"
          className="macos-folder-sheet macos-folder-sheet-left will-change-transform [backface-visibility:hidden] absolute top-[22%] left-[10%] h-[56%] w-[45%] rounded-[9px] border border-black/8 bg-white/96 p-2 shadow-sm transition-[transform,opacity] duration-350 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] dark:border-white/15 dark:bg-slate-900/95"
        >
          {leftSheetContent ?? (
            <div className="space-y-1.5 opacity-60">
              <div className="h-1.5 w-2/3 rounded-full bg-slate-300 dark:bg-slate-600" />
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-4/5 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
          )}
        </div>

        {/* Right fanned sheet */}
        <div
          aria-hidden="true"
          className="macos-folder-sheet macos-folder-sheet-right will-change-transform [backface-visibility:hidden] absolute top-[22%] right-[10%] h-[56%] w-[45%] rounded-[9px] border border-black/8 bg-white/96 p-2 shadow-sm transition-[transform,opacity] duration-350 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] dark:border-white/15 dark:bg-slate-900/95"
        >
          {rightSheetContent ?? (
            <div className="space-y-1.5 opacity-60">
              <div className="h-1.5 w-1/2 rounded-full bg-sky-200 dark:bg-sky-700/70" />
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-3/4 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
          )}
        </div>

        {/* Center primary sheet — pure crisp white rim peeking at rest, Quick-Look card reveal on hover */}
        <div
          aria-hidden="true"
          className="macos-folder-sheet macos-folder-sheet-center will-change-transform [backface-visibility:hidden] absolute inset-x-[6.2%] top-[18.75%] h-[68%] overflow-hidden rounded-[9px] border border-black/10 bg-slate-50 shadow-[0_-1px_4px_rgba(0,0,0,0.08)] transition-[transform,box-shadow] duration-350 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] dark:border-white/20 dark:bg-slate-900"
        >
          {/* Crisp white top edge strip — matches classic Finder peeking white sheet cleanly at rest */}
          <div className="h-[10px] w-full bg-gradient-to-b from-white to-slate-100 dark:from-slate-100 dark:to-slate-200" />
          <div className="relative h-[calc(100%-10px)] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
            {previewImage ? (
              <img
                src={previewImage.src}
                alt={previewImage.alt ?? ''}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            ) : (
              (previewFallback ?? null)
            )}
          </div>
        </div>
      </div>

      {/* Layer 4: Adaptive Finder Blue Glass front pocket */}
      <div
        aria-hidden="true"
        className={cn(
          'macos-folder-front will-change-transform [backface-visibility:hidden] absolute inset-x-[1.5%] top-[23.75%] bottom-[2%] z-20 flex flex-col justify-between overflow-hidden rounded-[5.2%/8.4%] border p-2.5 backdrop-blur-md transition-[transform,box-shadow] duration-350 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] [transform-origin:bottom_center] sm:p-3',
          'border-white/55 bg-[linear-gradient(180deg,rgba(128,212,255,0.96)_0%,rgba(78,185,252,0.97)_48%,rgba(45,152,232,0.99)_100%)] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.78),inset_0_-1.5px_4px_rgba(12,74,136,0.16)]',
          'dark:border-sky-300/30 dark:bg-[linear-gradient(180deg,rgba(64,158,240,0.84)_0%,rgba(34,110,188,0.9)_52%,rgba(19,70,132,0.96)_100%)] dark:shadow-[inset_0_1.5px_0_rgba(186,230,253,0.52),inset_0_-2px_6px_rgba(4,18,40,0.35)]',
        )}
      >
        {/* Top-left ambient glass sheen */}
        <div className="macos-folder-sheen pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_26%_14%,rgba(255,255,255,0.32),transparent_56%)] opacity-85 transition-opacity duration-350 dark:bg-[radial-gradient(ellipse_at_26%_14%,rgba(186,230,253,0.2),transparent_58%)]" />

        {/* Subtle bottom inner edge depth */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-sky-950/15 to-transparent dark:from-black/28" />

        <div className="relative flex justify-end">{cornerBadge}</div>

        {/* Center letterpress-debossed category emblem (authentic macOS folder engraving) */}
        <div className="relative flex flex-1 items-center justify-center">
          <div className="macos-folder-emblem text-sky-950/32 drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] transition-transform duration-350 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] dark:text-sky-950/55 dark:drop-shadow-[0_1px_0_rgba(186,230,253,0.24)]">
            {emblem}
          </div>
        </div>

        {/* Bottom spacer for optical centering of embossed glyph */}
        <div className="h-2" />
      </div>
    </div>
  );
}
