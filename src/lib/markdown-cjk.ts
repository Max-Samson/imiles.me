import { Marked, type MarkedExtension, type Renderer, type TokenizerObject } from 'marked';
import type { Root } from 'mdast';
import type {} from 'remark-parse';
import type { Data, Plugin } from 'unified';

export type CjkMicromarkExtension = NonNullable<Data['micromarkExtensions']>[number];
type MicromarkConstruct = Extract<
  NonNullable<NonNullable<CjkMicromarkExtension['text']>[number]>,
  { tokenize: unknown }
>;
type MicromarkState = ReturnType<MicromarkConstruct['tokenize']>;

/**
 * CJK Markdown 兼容工具集
 *
 * 解决 CommonMark / GFM 在「标点紧贴非空白字符」时的侧翼分隔符判定限制：
 * 例如 `**SDK（Software Development Kit，软件开发工具包）**关注的是...`
 * 中闭合 `**` 前为全角标点 `）`、后为汉字 `关`，按原生规则无法闭合。
 *
 * 同时为 micromark（MDXEditor / remark / Astro）、mdast-util-to-markdown（编辑器回写）
 * 与 marked（后台预览 / 服务端发布 HTML）提供一致的 CJK 边界判定。
 */

interface MdastNode {
  type: string;
  children?: MdastNode[];
}

interface TrackerPoint {
  line?: number;
  column?: number;
  lineShift?: number;
}

interface ToMarkdownInfo extends TrackerPoint {
  before: string;
  after: string;
}

interface ToMarkdownState {
  options: {
    strong?: string;
    emphasis?: string;
  };
  enter: (name: string) => () => void;
  createTracker: (info: ToMarkdownInfo) => {
    move: (value: string) => string;
    current: () => TrackerPoint;
  };
  containerPhrasing: (node: MdastNode, info: ToMarkdownInfo) => string;
  attentionEncodeSurroundingInfo?: { before: boolean; after: boolean };
}

export interface CjkToMarkdownExtension {
  handlers: Record<
    string,
    (
      node: MdastNode,
      parent: MdastNode | undefined,
      state: ToMarkdownState,
      info: ToMarkdownInfo,
    ) => string
  >;
}

/** 判断码点是否属于无空格分词的东亚文字（汉字、假名、谚文、注音、彝文）。 */
export function isCjkCodePoint(code: number | null | undefined): boolean {
  if (code == null || code < 0x1100) return false;
  return (
    (code >= 0x4e00 && code <= 0x9fff) || // CJK Unified Ideographs
    (code >= 0x3400 && code <= 0x4dbf) || // CJK Ext A
    (code >= 0xf900 && code <= 0xfaff) || // CJK Compatibility Ideographs
    (code >= 0x2e80 && code <= 0x2fdf) || // CJK Radicals / Kangxi
    (code >= 0x3040 && code <= 0x30ff) || // Hiragana & Katakana
    (code >= 0x3100 && code <= 0x312f) || // Bopomofo
    (code >= 0x3130 && code <= 0x318f) || // Hangul Compatibility Jamo
    (code >= 0x31a0 && code <= 0x31ff) || // Bopomofo Ext & Katakana Phonetic Ext
    (code >= 0x1100 && code <= 0x11ff) || // Hangul Jamo
    (code >= 0xac00 && code <= 0xd7af) || // Hangul Syllables
    (code >= 0xa000 && code <= 0xa4cf) || // Yi
    (code >= 0xff65 && code <= 0xff9f) || // Halfwidth Katakana
    (code >= 0x20000 && code <= 0x323af) || // CJK Ext B-I
    (code >= 0x2f800 && code <= 0x2fa1f) // CJK Compatibility Ideographs Supplement
  );
}

/** 判断码点是否属于常见的东亚/全角标点与中文排版符号。 */
export function isCjkPunctuationCodePoint(code: number | null | undefined): boolean {
  if (code == null || code < 0x00b7) return false;
  return (
    code === 0x00b7 || // ·
    code === 0x2014 || // —
    code === 0x2018 || // ‘
    code === 0x2019 || // ’
    code === 0x201c || // “
    code === 0x201d || // ”
    code === 0x2026 || // …
    (code >= 0x3001 && code <= 0x303f) || // CJK Symbols and Punctuation (excluding 0x3000 space)
    (code >= 0xfe10 && code <= 0xfe1f) || // Vertical Forms
    (code >= 0xfe30 && code <= 0xfe6f) || // CJK Compatibility & Small Form Variants
    (code >= 0xff01 && code <= 0xff0f) || // Fullwidth ASCII punctuation (! .. /)
    (code >= 0xff1a && code <= 0xff20) || // Fullwidth : .. @
    (code >= 0xff3b && code <= 0xff40) || // Fullwidth [ .. `
    (code >= 0xff5b && code <= 0xff65) || // Fullwidth { .. ･
    (code >= 0xffe0 && code <= 0xffee) // Fullwidth currency/symbol variants
  );
}

/** 判断「标点 + 非空白字符」组合是否处于 CJK 上下文。 */
export function isCjkContext(
  outsideOrTextCode: number | null | undefined,
  insideOrPunctCode: number | null | undefined,
): boolean {
  return isCjkCodePoint(outsideOrTextCode) || isCjkPunctuationCodePoint(insideOrPunctCode);
}

/** 与 micromark-util-classify-character 对齐：1 = 空白/EOF，2 = Unicode 标点符号，undefined = 其他字符。 */
function classifyCharCode(code: number | null): 1 | 2 | undefined {
  if (code === null || code < 0 || code === 32) return 1;
  const ch = String.fromCharCode(code);
  if (/\s/.test(ch)) return 1;
  if (/\p{P}|\p{S}/u.test(ch)) return 2;
  return undefined;
}

/**
 * 为 micromark 提供 CJK 友好的 `*` / `_` attention tokenizer。
 * 复用默认内置 `resolveAllAttention`，仅放宽 `*` 在 CJK 上下文中的侧翼标点限制，
 * `_` 仍保留严格的词内保护以避免误伤下划线标识符。
 */
export function cjkMicromarkExtension(): CjkMicromarkExtension {
  const attentionTokenizer: MicromarkConstruct = {
    name: 'cjk-attention',
    resolveAll(events, context) {
      const list = context.parser.constructs.text[42];
      const constructs = Array.isArray(list) ? list : list ? [list] : [];
      const builtin = constructs.find((c) => c.name === 'attention');
      return builtin?.resolveAll ? builtin.resolveAll(events, context) : events;
    },
    tokenize(effects, ok, nok) {
      const attentionMarkers = this.parser.constructs.attentionMarkers.null ?? [];
      const disabled = this.parser.constructs.disable.null ?? [];
      const previous = this.previous;
      const before = classifyCharCode(previous);
      let marker: number;

      const start: MicromarkState = (code) => {
        if (code === null || disabled.includes('attention')) return nok(code);
        marker = code;
        effects.enter('attentionSequence');
        return inside(code);
      };

      const inside: MicromarkState = (code) => {
        if (code === marker) {
          effects.consume(code);
          return inside;
        }
        const token = effects.exit('attentionSequence') as { _open?: boolean; _close?: boolean };
        const after = classifyCharCode(code);
        const openStandard =
          !after || (after === 2 && Boolean(before)) || attentionMarkers.includes(code);
        const closeStandard =
          !before || (before === 2 && Boolean(after)) || attentionMarkers.includes(previous);
        const open = openStandard || (marker === 42 && after === 2 && isCjkContext(previous, code));
        const close =
          closeStandard || (marker === 42 && before === 2 && isCjkContext(code, previous));
        token._open = Boolean(marker === 42 ? open : open && (before || !close));
        token._close = Boolean(marker === 42 ? close : close && (after || !open));
        return ok(code);
      };

      return start;
    },
  };

  return {
    text: {
      42: attentionTokenizer,
      95: attentionTokenizer,
    },
  };
}

/**
 * 为启用了 `micromark-extension-gfm-strikethrough` 的解析器（如 MDXEditor、Astro）
 * 提供 CJK 友好的 `~` / `~~` tokenizer，复用内置 `resolveAllStrikethrough`。
 */
export function cjkStrikethroughMicromarkExtension(): CjkMicromarkExtension {
  const strikethroughTokenizer: MicromarkConstruct = {
    name: 'cjk-strikethrough',
    resolveAll(events, context) {
      const list = context.parser.constructs.text[126];
      const constructs = Array.isArray(list) ? list : list ? [list] : [];
      const builtin = constructs.find((c) => c.name === 'strikethrough');
      return builtin?.resolveAll ? builtin.resolveAll(events, context) : events;
    },
    tokenize(effects, ok, nok) {
      const disabled = this.parser.constructs.disable.null ?? [];
      const previous = this.previous;
      const events = this.events;
      let size = 0;

      const start: MicromarkState = (code) => {
        if (disabled.includes('strikethrough')) return nok(code);
        if (previous === 126 && events[events.length - 1]?.[1]?.type !== 'characterEscape') {
          return nok(code);
        }
        effects.enter('strikethroughSequenceTemporary');
        return more(code);
      };

      const more: MicromarkState = (code) => {
        const before = classifyCharCode(previous);
        if (code === 126) {
          if (size > 1) return nok(code);
          effects.consume(code);
          size++;
          return more;
        }
        if (size < 1) return nok(code);
        const token = effects.exit('strikethroughSequenceTemporary') as {
          _open?: boolean;
          _close?: boolean;
        };
        const after = classifyCharCode(code);
        token._open = !after || (after === 2 && (Boolean(before) || isCjkContext(previous, code)));
        token._close =
          !before || (before === 2 && (Boolean(after) || isCjkContext(code, previous)));
        return ok(code);
      };

      return start;
    },
  };

  return {
    text: {
      126: strikethroughTokenizer,
    },
  };
}

function encodeInfoWithCjk(outside: number, inside: number, marker: string) {
  const outsideKind = classifyCharCode(Number.isNaN(outside) ? null : outside);
  const insideKind = classifyCharCode(Number.isNaN(inside) ? null : inside);

  if (outsideKind === undefined) {
    if (insideKind === undefined) {
      return marker === '_' ? { inside: true, outside: true } : { inside: false, outside: false };
    }
    if (insideKind === 1) {
      return { inside: true, outside: true };
    }
    // CJK 场景下 `**（...）**关注` 在回写时不编码外侧汉字为 `&#x5173;`，保持源码可读性。
    if (marker === '*' && !Number.isNaN(outside) && isCjkContext(outside, inside)) {
      return { inside: false, outside: false };
    }
    return { inside: false, outside: true };
  }

  if (outsideKind === 1) {
    return insideKind === 1 ? { inside: true, outside: true } : { inside: false, outside: false };
  }

  return insideKind === 1 ? { inside: true, outside: false } : { inside: false, outside: false };
}

function encodeCharacterReference(code: number): string {
  return `&#x${code.toString(16).toUpperCase()};`;
}

function createAttentionHandler(kind: 'strong' | 'emphasis') {
  const handler = (
    node: MdastNode,
    _parent: MdastNode | undefined,
    state: ToMarkdownState,
    info: ToMarkdownInfo,
  ): string => {
    const marker = (kind === 'strong' ? state.options.strong : state.options.emphasis) || '*';
    if (marker !== '*' && marker !== '_') {
      throw new Error(`Cannot serialize ${kind} with \`${marker}\`, expected \`*\` or \`_\``);
    }
    const fence = kind === 'strong' ? marker + marker : marker;
    const exit = state.enter(kind);
    const tracker = state.createTracker(info);
    const before = tracker.move(fence);

    let between = tracker.move(
      state.containerPhrasing(node, {
        ...tracker.current(),
        after: marker,
        before,
      }),
    );

    let openOutside = false;
    let closeOutside = false;
    if (between.length > 0) {
      const betweenHead = between.charCodeAt(0);
      const open = encodeInfoWithCjk(
        info.before.charCodeAt(info.before.length - 1),
        betweenHead,
        marker,
      );
      if (open.inside) {
        between = encodeCharacterReference(betweenHead) + between.slice(1);
      }
      openOutside = open.outside;

      const betweenTail = between.charCodeAt(between.length - 1);
      const close = encodeInfoWithCjk(info.after.charCodeAt(0), betweenTail, marker);
      if (close.inside) {
        between = between.slice(0, -1) + encodeCharacterReference(betweenTail);
      }
      closeOutside = close.outside;
    }

    const after = tracker.move(fence);
    exit();

    state.attentionEncodeSurroundingInfo = {
      after: closeOutside,
      before: openOutside,
    };
    return before + between + after;
  };

  handler.peek = (_node: MdastNode, _parent: MdastNode | undefined, state: ToMarkdownState) =>
    (kind === 'strong' ? state.options.strong : state.options.emphasis) || '*';

  return handler;
}

/**
 * 为 `mdast-util-to-markdown`（MDXEditor 序列化）提供 CJK 友好处理器，
 * 避免 `**SDK（...）**关注` 被转义为 `&#x5173;注` 而破坏 Markdown 源码可读性。
 */
export function cjkToMarkdownExtension(): CjkToMarkdownExtension {
  return {
    handlers: {
      strong: createAttentionHandler('strong'),
      emphasis: createAttentionHandler('emphasis'),
    },
  };
}

/** remark 插件：为 Astro / unified 解析管道注入 CJK 侧翼扩展。 */
export const remarkCjkFriendly: Plugin<[], Root> = function remarkCjkFriendly() {
  const data = this.data();
  if (!Array.isArray(data.micromarkExtensions)) {
    data.micromarkExtensions = [];
  }
  const micromarkExtensions = data.micromarkExtensions;
  const hasStrikethrough = micromarkExtensions.some(
    (ext) => typeof ext.text === 'object' && ext.text !== null && 126 in ext.text,
  );
  micromarkExtensions.push(cjkMicromarkExtension());
  if (hasStrikethrough) {
    micromarkExtensions.push(cjkStrikethroughMicromarkExtension());
  }
};

/** 判断 marked `match[3]`（标点 + 标记 + 非空白）是否处于合法的 CJK 闭合边界。 */
function isMarkedCjkPunctCloser(match: RegExpExecArray, tail: string): boolean {
  const group = match[3];
  if (!group) return false;
  const lead = [...match[0]][0];
  if (!lead || /\s/.test(lead)) return false;
  const afterCode = tail.codePointAt(match.index + lead.length + group.length);
  return isCjkContext(afterCode, lead.codePointAt(0));
}

/** 为 marked 提供 CJK 友好的 `emStrong` 与 `del` 分词器。 */
export function cjkMarkedExtension(): MarkedExtension {
  const tokenizer: TokenizerObject = {
    emStrong(src, maskedSrc, prevChar = '') {
      const openMatch = this.rules.inline.emStrongLDelim.exec(src);
      if (
        !openMatch ||
        (!openMatch[1] && !openMatch[2] && !openMatch[3] && !openMatch[4]) ||
        (openMatch[4] && prevChar.match(this.rules.other.unicodeAlphaNumeric))
      ) {
        return;
      }

      const isStar = src[0] === '*';
      const openPunct = openMatch[1] || openMatch[3] || '';
      const canOpenWithPrev =
        !openPunct ||
        !prevChar ||
        Boolean(this.rules.inline.punctuation.exec(prevChar)) ||
        (isStar &&
          Boolean(openMatch[1]) &&
          isCjkContext(prevChar.codePointAt(0), openMatch[1].codePointAt(0)));
      if (!canOpenWithPrev) return;

      const s = [...openMatch[0]].length - 1;
      const rDelim = isStar
        ? this.rules.inline.emStrongRDelimAst
        : this.rules.inline.emStrongRDelimUnd;
      let l = s;
      let p = 0;
      const tail = maskedSrc.slice(-1 * src.length + s);
      rDelim.lastIndex = 0;

      for (let match = rDelim.exec(tail); match !== null; match = rDelim.exec(tail)) {
        const delim = match[1] || match[2] || match[3] || match[4] || match[5] || match[6];
        if (!delim) continue;
        let o = [...delim].length;

        const isCjkPunctCloser = isStar && isMarkedCjkPunctCloser(match, tail);
        if ((match[3] && !isCjkPunctCloser) || match[4]) {
          l += o;
          continue;
        }
        if ((match[5] || match[6] || isCjkPunctCloser) && s % 3 && !((s + o) % 3)) {
          p += o;
          continue;
        }

        l -= o;
        if (l > 0) continue;

        o = Math.min(o, o + l + p);
        const leadLen = [...match[0]][0].length;
        const raw = src.slice(0, s + match.index + leadLen + o);
        if (Math.min(s, o) % 2) {
          const text = raw.slice(1, -1);
          return {
            type: 'em',
            raw,
            text,
            tokens: this.lexer.inlineTokens(text),
          };
        }
        const text = raw.slice(2, -2);
        return {
          type: 'strong',
          raw,
          text,
          tokens: this.lexer.inlineTokens(text),
        };
      }
      return undefined;
    },

    del(src, maskedSrc, prevChar = '') {
      const openMatch = this.rules.inline.delLDelim.exec(src);
      if (!openMatch) return;

      const canOpenWithPrev =
        !openMatch[1] ||
        !prevChar ||
        Boolean(this.rules.inline.punctuation.exec(prevChar)) ||
        isCjkContext(prevChar.codePointAt(0), openMatch[1].codePointAt(0));
      if (!canOpenWithPrev) return;

      const s = [...openMatch[0]].length - 1;
      const rDelim = this.rules.inline.delRDelim;
      let l = s;
      const tail = maskedSrc.slice(-1 * src.length + s);
      rDelim.lastIndex = 0;

      for (let match = rDelim.exec(tail); match !== null; match = rDelim.exec(tail)) {
        const delim = match[1] || match[2] || match[3] || match[4] || match[5] || match[6];
        if (!delim) continue;
        let o = [...delim].length;
        if (o !== s) continue;

        const isCjkPunctCloser = isMarkedCjkPunctCloser(match, tail);
        if ((match[3] && !isCjkPunctCloser) || match[4]) {
          l += o;
          continue;
        }
        l -= o;
        if (l > 0) continue;

        o = Math.min(o, o + l);
        const leadLen = [...match[0]][0].length;
        const raw = src.slice(0, s + match.index + leadLen + o);
        const text = raw.slice(s, -s);
        return {
          type: 'del',
          raw,
          text,
          tokens: this.lexer.inlineTokens(text),
        };
      }
      return undefined;
    },
  };

  return { tokenizer };
}

/** 创建带 CJK 兼容与统一换行策略（GFM + breaks）的隔离 Marked 实例。 */
export function createCjkMarked(): Marked {
  return new Marked({ gfm: true, breaks: true }).use(cjkMarkedExtension());
}

/** 预览与草稿校验共享的 CJK 友好 Markdown → HTML 渲染入口（与编辑器及发布端对齐）。 */
export function parseMarkdownWithCjk(markdown: string, options?: { renderer?: Renderer }): string {
  return cjkMarkedInstance.parse(markdown, {
    async: false,
    gfm: true,
    breaks: true,
    ...(options?.renderer ? { renderer: options.renderer } : {}),
  });
}

const cjkMarkedInstance = createCjkMarked();
