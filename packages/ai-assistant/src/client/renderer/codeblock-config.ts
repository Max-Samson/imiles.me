export interface CodeBlockCustomOptions {
  fontSize?: number;
  lineHeight?: number;
  fontFamily?: string;
  maxHeight?: number;
  tabSize?: number;
  theme?: string;
}

/**
 * 将 lineHeight 统一校准为 markstream-react 所需的绝对像素数值 (px)。
 * 如果传入 <= 4 的相对倍数（例如 1.5 或 1.6），自动按 fontSize 换算为像素，
 * 避免第三方包 markstream-react 内部执行 `${lineHeight}px` 导致渲染出 `line-height: 1.6px`。
 */
export function resolveCodeLineHeight(lineHeight?: number, fontSize = 12): number {
  if (typeof lineHeight !== 'number' || !Number.isFinite(lineHeight) || lineHeight <= 0) {
    return 20;
  }
  // 若传入的是比例倍数（如 1.5, 1.6 等），转换为对应字号的像素值
  if (lineHeight <= 4) {
    return Math.round(fontSize * lineHeight);
  }
  return Math.round(lineHeight);
}

export function getCodeBlockOptions(
  isDark: boolean,
  overrides?: Partial<CodeBlockCustomOptions>,
): CodeBlockCustomOptions {
  const fontSize = overrides?.fontSize ?? 12;
  const lineHeight = resolveCodeLineHeight(overrides?.lineHeight, fontSize);

  return {
    fontSize,
    lineHeight,
    fontFamily:
      overrides?.fontFamily ??
      '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    maxHeight: overrides?.maxHeight ?? 520,
    tabSize: overrides?.tabSize ?? 2,
    theme: overrides?.theme ?? (isDark ? 'pierre-dark' : 'pierre-light'),
  };
}
