'use client';

import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

type Grid = {
  rows: number;
  cols: number;
};

const DEFAULT_GRIDS: Record<string, Grid> = {
  '6x4': { rows: 4, cols: 6 },
  '8x8': { rows: 8, cols: 8 },
  '8x3': { rows: 3, cols: 8 },
  '4x6': { rows: 6, cols: 4 },
  '3x8': { rows: 8, cols: 3 },
};

type PredefinedGridKey = keyof typeof DEFAULT_GRIDS;

interface PixelImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  grid?: PredefinedGridKey;
  customGrid?: Grid;
  grayscaleAnimation?: boolean;
  pixelFadeInDuration?: number; // in ms
  maxAnimationDelay?: number; // in ms
  colorRevealDelay?: number; // in ms
  className?: string;
}

export const PixelImage = ({
  src,
  alt,
  width,
  height,
  grid = '6x4',
  grayscaleAnimation = true,
  pixelFadeInDuration = 1000,
  maxAnimationDelay = 1200,
  colorRevealDelay = 1300,
  customGrid,
  className,
}: PixelImageProps) => {
  const [isVisible, setIsVisible] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [showColor, setShowColor] = useState(false);

  const MIN_GRID = 1;
  const MAX_GRID = 16;

  const { rows, cols } = useMemo(() => {
    const isValidGrid = (grid?: Grid) => {
      if (!grid) return false;
      const { rows, cols } = grid;
      return (
        Number.isInteger(rows) &&
        Number.isInteger(cols) &&
        rows >= MIN_GRID &&
        cols >= MIN_GRID &&
        rows <= MAX_GRID &&
        cols <= MAX_GRID
      );
    };

    return isValidGrid(customGrid) ? customGrid! : DEFAULT_GRIDS[grid];
  }, [customGrid, grid]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setAnimate(true);
    const frame = requestAnimationFrame(() => setIsVisible(true));
    const colorTimeout = setTimeout(() => setShowColor(true), colorRevealDelay);
    const finishTimeout = setTimeout(
      () => setAnimate(false),
      Math.max(colorRevealDelay, maxAnimationDelay) + pixelFadeInDuration,
    );
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(colorTimeout);
      clearTimeout(finishTimeout);
    };
  }, [colorRevealDelay, maxAnimationDelay, pixelFadeInDuration]);

  const pieces = useMemo(() => {
    const total = rows * cols;
    return Array.from({ length: total }, (_, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;

      const clipPath = `polygon(
        ${col * (100 / cols)}% ${row * (100 / rows)}%,
        ${(col + 1) * (100 / cols)}% ${row * (100 / rows)}%,
        ${(col + 1) * (100 / cols)}% ${(row + 1) * (100 / rows)}%,
        ${col * (100 / cols)}% ${(row + 1) * (100 / rows)}%
      )`;

      const delay = (((index * 31) % 101) / 100) * maxAnimationDelay;
      return {
        clipPath,
        delay,
      };
    });
  }, [rows, cols, maxAnimationDelay]);

  return (
    <div className={cn('relative aspect-square w-full select-none overflow-hidden', className)}>
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className={cn('h-full w-full rounded-[2.5rem] object-cover', animate && 'opacity-0')}
        draggable={false}
      />
      {animate &&
        pieces.map((piece) => (
          <div
            key={piece.clipPath}
            aria-hidden="true"
            className={cn(
              'absolute inset-0 rounded-[2.5rem] bg-cover bg-center transition-all ease-out',
              isVisible ? 'opacity-100' : 'opacity-0',
              grayscaleAnimation && !showColor && 'grayscale',
            )}
            style={{
              backgroundImage: `url(${JSON.stringify(src)})`,
              clipPath: piece.clipPath,
              transitionDelay: `${piece.delay}ms`,
              transitionDuration: `${pixelFadeInDuration}ms`,
            }}
          />
        ))}
    </div>
  );
};
