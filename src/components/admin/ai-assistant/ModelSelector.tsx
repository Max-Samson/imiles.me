'use client';

import { Icon } from '@iconify/react';
import { BrainCircuit, Check, ChevronDown, Zap } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/registry/shadcn/dropdown-menu';
import { type AiModelOption, SUPPORTED_MODELS } from '@/shared/ai/models';
import { cn } from '../../../lib/utils';

interface ModelSelectorProps {
  selectedModel: AiModelOption;
  onSelect: (model: AiModelOption) => void;
  disabled?: boolean;
}

export function ModelSelector({ selectedModel, onSelect, disabled = false }: ModelSelectorProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`切换模型，当前 ${selectedModel.name}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 py-1 pl-2 pr-2.5 text-xs font-medium text-foreground/85 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer transition-colors"
          title={`切换 DeepSeek 模型 · ${selectedModel.description}`}
        >
          {/* 图标与品牌色均来自模型配置 */}
          <Icon
            icon={selectedModel.icon}
            width={14}
            height={14}
            color={selectedModel.iconColor}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{selectedModel.shortName}</span>
          <span className="sm:hidden">{selectedModel.compactName}</span>
          <ChevronDown className="size-3 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="ai-assistant-root w-72 max-w-[calc(100vw-2rem)] p-1.5"
      >
        {SUPPORTED_MODELS.map((model) => {
          const isSelected = selectedModel.id === model.id;
          return (
            <DropdownMenuItem
              key={model.id}
              onClick={() => onSelect(model)}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 text-xs',
                isSelected && 'bg-primary/10',
              )}
            >
              {/* 模型卡片图标直接使用 Iconify，无需包装组件 */}
              <span
                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md"
                style={{ backgroundColor: `${model.iconColor}1a` }}
              >
                <Icon
                  icon={model.icon}
                  width={16}
                  height={16}
                  color={model.iconColor}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    {model.name}
                    {isSelected && <Check className="size-3 text-primary" />}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                    {model.reasoning ? (
                      <BrainCircuit className="size-2.5" />
                    ) : (
                      <Zap className="size-2.5" />
                    )}
                    {model.badge}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-normal leading-relaxed text-muted-foreground">
                  {model.description}
                </p>
              </div>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <div className="px-2 py-1 text-[10px] text-muted-foreground/70">
          Cloudflare AI Gateway · DeepSeek
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
