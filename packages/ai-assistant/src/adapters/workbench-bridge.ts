import type { ExtractedMetadata } from '../core/contracts';

export interface WorkbenchEditorTarget {
  getCurrentBody: () => string;
  setBody: (body: string) => void;
  getFrontmatter?: () => Record<string, unknown>;
  setFrontmatter: (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => void;
  bumpVersion: () => void;
  markDirty: () => void;
}

export class WorkbenchBridge {
  constructor(private readonly target: WorkbenchEditorTarget) {}

  /**
   * 全文/整块覆写正文
   */
  replaceContent(newMarkdown: string): void {
    this.target.setBody(newMarkdown);
    this.target.bumpVersion();
    this.target.markDirty();
  }

  /**
   * 光标处就地插入或末尾追加
   */
  insertAtCursor(content: string, cursorIndex?: number): void {
    const current = this.target.getCurrentBody();
    let updated: string;

    if (cursorIndex !== undefined && cursorIndex >= 0 && cursorIndex <= current.length) {
      updated = current.slice(0, cursorIndex) + content + current.slice(cursorIndex);
    } else {
      const trimmed = current.trimEnd();
      updated = trimmed ? `${trimmed}\n\n${content}\n` : `${content}\n`;
    }

    this.target.setBody(updated);
    this.target.bumpVersion();
    this.target.markDirty();
  }

  /**
   * 应用提取出的 Frontmatter 元数据 (Title, Description, Tags 等)
   */
  applyMetadata(fields: ExtractedMetadata): void {
    this.target.setFrontmatter((prev) => {
      const prevTags = Array.isArray(prev.tags) ? (prev.tags as string[]) : [];
      const mergedTags = fields.tags
        ? Array.from(new Set([...prevTags, ...fields.tags]))
        : prev.tags;

      return {
        ...prev,
        ...(fields.title !== undefined ? { title: fields.title } : {}),
        ...(fields.description !== undefined ? { description: fields.description } : {}),
        ...(fields.shareText !== undefined ? { shareText: fields.shareText } : {}),
        ...(mergedTags !== undefined ? { tags: mergedTags } : {}),
      };
    });
    this.target.markDirty();
  }
}
