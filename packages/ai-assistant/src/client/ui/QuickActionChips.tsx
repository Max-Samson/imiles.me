import type * as React from 'react';

export interface ActionChipItem {
  id: string;
  label: string;
  prompt: string;
  icon?: string;
}

export const DEFAULT_WRITING_CHIPS: readonly ActionChipItem[] = [
  {
    id: 'outline',
    label: '📋 提炼扩充大纲',
    prompt: '请帮我梳理这篇文章的大纲，补充关键论据，指出目前缺失的技术深入点。',
  },
  {
    id: 'polish',
    label: '✨ 技术润色留白',
    prompt: '请对正文进行技术润色，修正错别字、标点与中英文留白，保持专业严谨客观的工程语气。',
  },
  {
    id: 'seo-tags',
    label: '🏷️ 提炼 SEO & Tags',
    prompt: '请根据全文总结出一句 120 字以内的文章描述 description，并提取 3-5 个技术标签 tags。',
  },
  {
    id: 'code-review',
    label: '💻 审查代码块',
    prompt: '请检查正文中的所有代码块与配置示例，验证语法规范、变量命名与最佳实践。',
  },
];

export interface QuickActionChipsProps {
  chips?: readonly ActionChipItem[];
  onSelect: (chip: ActionChipItem) => void;
  disabled?: boolean;
  className?: string;
}

export function QuickActionChips({
  chips = DEFAULT_WRITING_CHIPS,
  onSelect,
  disabled = false,
  className = '',
}: QuickActionChipsProps): React.JSX.Element {
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(chip)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--ai-border,rgba(255,255,255,0.1))] bg-[var(--ai-bg,rgba(255,255,255,0.03))] px-2.5 py-1 text-xs text-[var(--ai-fg,#ededed)] transition-all hover:bg-[var(--ai-border,rgba(255,255,255,0.1))] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed select-none"
        >
          <span>{chip.label}</span>
        </button>
      ))}
    </div>
  );
}
