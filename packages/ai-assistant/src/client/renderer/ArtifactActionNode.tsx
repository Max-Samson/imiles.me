import { ArrowDownToLine, FileText } from 'lucide-react';
import { defineHtmlComponents } from 'markstream-react';
import type * as React from 'react';
import { WorkbenchBridge, type WorkbenchEditorTarget } from '../../adapters/workbench-bridge';

export function createArtifactActionComponents(target?: WorkbenchEditorTarget) {
  if (!target) return undefined;
  const bridge = new WorkbenchBridge(target);

  return defineHtmlComponents({
    artifact: ({ children, title }: { children?: React.ReactNode; title?: string }) => {
      const rawContent = typeof children === 'string' ? children : String(children ?? '').trim();

      return (
        <div className="my-3 overflow-hidden rounded-xl border border-border bg-muted/40 p-3 text-xs">
          <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-2">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <FileText className="size-3.5 text-primary" />
              <span>{title || 'AI 建议片段'}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => bridge.insertAtCursor(rawContent)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[11px] text-foreground transition-colors hover:bg-muted"
              >
                <ArrowDownToLine className="size-3" />
                <span>插入光标处</span>
              </button>
              <button
                type="button"
                onClick={() => bridge.replaceContent(rawContent)}
                className="inline-flex cursor-pointer items-center gap-1 rounded bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>覆写正文</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg bg-background/60 p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
            {children}
          </div>
        </div>
      );
    },
  });
}
