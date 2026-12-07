/**
 * 助手品牌标识（非模型图标）。
 * 模型图标由 src/shared/ai/models.ts 的 icon / iconColor 配置，使用处直接渲染 Iconify <Icon />。
 */
export function GeminiStarIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label="Gemini"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>Gemini</title>
      <path
        d="M12 2C12 7.52285 7.52285 12 2 12C7.52285 12 12 16.4771 12 22C12 16.4771 16.4771 12 22 12C16.4771 12 12 7.52285 12 2Z"
        fill="url(#gemini-star-gradient)"
      />
      <defs>
        <linearGradient
          id="gemini-star-gradient"
          x1="2"
          y1="2"
          x2="22"
          y2="22"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#38bdf8" />
          <stop offset="0.45" stopColor="#818cf8" />
          <stop offset="0.8" stopColor="#c084fc" />
          <stop offset="1" stopColor="#fb7185" />
        </linearGradient>
      </defs>
    </svg>
  );
}
