import { Icon } from '@iconify/react';
import type { CSSProperties, ReactNode } from 'react';
import collection from '@/data/manuscript-icons.json';
import { cn } from '@/lib/utils';
import './manuscript-stack.css';

export type ManuscriptIcon = `lucide:${keyof typeof collection.icons}`;

export interface ManuscriptStackProps {
  /** 必填的封面短标题。完整可访问标题由外层链接提供。 */
  title: string;
  /** 封面序号，至少显示两位。省略时只显示 ESSAY。 */
  number?: number;
  /** 本地 manuscript-icons.json 中的 Iconify 名称，如 lucide:layers。省略或名称无效时用 lucide:book-open。 */
  icon?: ManuscriptIcon;
  /** 回形针、纸边和图案的 CSS 强调色。默认亮色 #397c66，暗色 #86c6ad。 */
  accentColor?: string;
  /** 默认 true，悬停、按下或外层链接键盘聚焦时展开。false 时保持合拢。 */
  interactive?: boolean;
  /** default 随视口调整，最大宽度 203px。compact 最大宽度 140px。默认 default。 */
  variant?: 'default' | 'compact';
  /** 附加到 figure 的 CSS 类名，默认无附加类。 */
  className?: string;
  /** 自定义 SVG 或其他 ReactNode，优先于 icon。仅在 null 或 undefined 时使用图标。 */
  children?: ReactNode;
}

// Pass data directly to Iconify so even an invalid runtime name cannot start a request.
// Source: api.iconify.design/lucide.json (see NOTICE).
function coverIcon(icon?: ManuscriptIcon) {
  const { icons, width, height, prefix } = collection;
  const name = icon?.slice(prefix.length + 1) as keyof typeof icons;
  const key = icon?.startsWith(`${prefix}:`) && Object.hasOwn(icons, name) ? name : 'book-open';
  return <Icon ssr icon={{ ...icons[key], width, height }} data-icon={`${prefix}:${key}`} />;
}

/** 装饰性封面，由外层提供键盘操作。文章主题与标签匹配由 Astro 层处理。 */
export function ManuscriptStack({
  title,
  number,
  icon,
  accentColor,
  interactive = true,
  variant = 'default',
  className,
  children,
}: ManuscriptStackProps) {
  return (
    <figure
      aria-hidden="true"
      className={cn('manuscript-stack', className)}
      data-interactive={interactive}
      data-variant={variant}
      style={{ '--accent-ink': accentColor } as CSSProperties}
    >
      <div className="back" />
      <div className="middle" />
      <div className="page">
        <div className="line">
          {number != null && (
            <>
              <b>{String(number).padStart(2, '0')}</b> /{' '}
            </>
          )}
          ESSAY
        </div>
        <div className="copy">
          <strong>{title}</strong>
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="drawing">{children ?? coverIcon(icon)}</div>
        <div className="veil" />
      </div>
      <div className="clip" />
    </figure>
  );
}
