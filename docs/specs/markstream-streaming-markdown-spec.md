# Markstream 流式 Markdown 渲染引擎接入与功能模块架构 Spec

> 当前后台对话和 CMS 写作共用 Markstream 浏览器入口。CMS 在已完成的回复上提供回写操作，已有文章和草稿预览继续沿用 Pageel 的渲染流程。实际接入边界见 [包说明](../../packages/ai-assistant/README.md)。

- 日期：2026-11-02
- 状态：方案设计定型，待落地实施
- 目标：面向本站 AI 助手高频流式输出与 CMS 文章工作台渲染场景，基于 `markstream-react` 体系构建下一代流式 Markdown 解析与节点渲染架构，彻底解决未闭合语法闪烁、全量重排性能衰减与滚动打架问题。
- 参考基准：
  - Markstream 官方文档：[React 快速开始](https://markstream.simonhe.me/zh/guide/react-quick-start.html)
  - Markstream 架构设计：[Next.js 流式 Markdown 渲染器](https://markstream.simonhe.me/zh/frameworks/next.html) 与 [React Next SSR](https://markstream.simonhe.me/zh/guide/react-next-ssr.html)
  - 本站 AI 基础设施规范：[ai-assistant-infrastructure-spec.md](./ai-assistant-infrastructure-spec.md)

---

## 1. 需求背景与痛点对比

在当前 Astro 5 + React 19 + Cloudflare Workers 架构下，AI 助手已打通 Cloudflare AI Gateway 与 DeepSeek/GPT 模型的多流式端点。但传统的 Markdown 渲染方案（如 `react-markdown` 或 `marked + dangerouslySetInnerHTML`）在处理高频 Token 流时暴露出 5 个根本性缺陷：

| 痛点维度 | 传统方案（`react-markdown` / `marked`） | Markstream 体系解决方案 |
| :--- | :--- | :--- |
| **未闭合语法闪烁** | 流式阶段遇到半开的代码围栏（` ```ts `）、公式（`$$`）或标签，会导致下方所有后续文本被错误吞并入代码块，直到闭合才瞬时跳变还原，视觉闪烁剧烈。 | **原子代码围栏提交 (Atomic Code Fence Commit)**：解析器在未闭合的代码块或标签处挂起该原子单元，禁止半截标签提前暴露造成布局塌陷。 |
| **高频重绘性能损耗** | 每秒数十个 Token 到达，每次均触发全文重新词法分析、重新生成 AST、React Fiber 全量 Diff 与 DOM 重排，长会话下主线程严重掉帧。 | **增量 AST 解析与 Dirty-Tail 节点复用**：已完成的上方段落节点引用被冻结保持不变，仅更新末尾处于活跃态的 dirty 节点。 |
| **突发 Token 顿挫感** | 某些模型或网关是几百字符一批突发推送，导致前端一会儿卡顿、一会儿瞬时刷屏。 | **Backlog-Aware 平滑流控 (Smooth Pacing)**：解耦服务端接收内容（`source`）与用户可见内容（`visible`），根据积压字符量动态平滑推进。 |
| **重型内容阻塞主线程** | 代码语法高亮（Shiki）、Mermaid 图表、KaTeX 随文本每次 token 变化重复解析渲染，严重阻塞 UI 线程。 | **视口优先级 (Viewport Priority) 与延迟挂载**：文字先流式输出，重型图表与高亮延迟到接近视口或流结束后异步渲染。 |
| **滚动打架 (Scroll Thrash)** | 前端每次收到 chunk 粗暴调用 `scrollTop = scrollHeight`，用户一旦想向上滚动查看历史，会被频繁强制拖拽回底端。 | **意图感知贴底 (`useStickToBottom` + rAF 合并)**：监听向上滚动意图并自动脱钩；贴底时通过 `requestAnimationFrame` 合并每帧最多一次写入。 |

---

## 2. Markstream 多入口架构核查与本站场景映射

根据官方文档规范，`markstream-react` 提供了三套职责高度隔离的分支入口，彻底打破了传统 Markdown 渲染库“要么只能纯静态、要么只能强制 client-only”的限制：

```mermaid
flowchart TD
    subgraph HostApp ["imiles.me 站点应用场景"]
        A["Cloudflare AI Gateway (SSE 实时流)"] --> B["AI 助手页面 (AiAssistantAdmin.tsx)"]
        C["CMS 文章编辑与草稿预览"] --> D["工作台预览 (PostDetailView.tsx)"]
        E["静态故事与博客预览/导出"] --> F["服务端/构建时导出通道"]
    end

    subgraph MarkstreamEntries ["Markstream 多入口映射"]
        B --> M1["markstream-react (Root Client Package)"]
        D --> M2["markstream-react/next (SSR-first + 客户端增强)"]
        F --> M3["markstream-react/server (Pure Server-Only)"]
    end

    subgraph OutputCapabilities ["能力输出"]
        M1 --> O1["实时平滑 Pacing + <think> 流式推理 + 原子代码围栏"]
        M2 --> O2["首包 SSR HTML + Hydration 延迟激活"]
        M3 --> O3["零客户端 JS 开销 + 纯标准 HTML"]
    end
```

| 入口路径 | 运行环境 | 渲染机制 | 对应本站应用场景 |
| :--- | :--- | :--- | :--- |
| **`markstream-react`** (根入口) | **Client Component** (`client:only="react"`) | 包含内置 Pacing 调速、状态机、增量 AST 解析与打字机光标，专门消费动态 SSE/WebSocket Token 流 | **AI 管理助手对话页** (`/admin/ai-assistant`)、写作辅助抽屉 |
| **`markstream-react/next`** | **SSR-First 混合模式** | 首屏直接由服务端输出真实完整 HTML，客户端 Hydration 后异步增强重型节点（图表、复杂代码块） | **CMS 文章工作台预览区** (`PostDetailView.tsx`) |
| **`markstream-react/server`** | **Pure Server-Only** | 纯服务端无副作用渲染，不注入任何客户端事件与交互运行时，体积最小 | **RSS 全文生成**、静态 HTML 预生成或 Edge Worker 离线导出 |

---

## 3. 宿主工程环境适配与样式分层

### 3.1 Astro 5 Islands 客户端边界
本站后台 `/admin/ai-assistant` 页面通过 `<AdminApp section="ai-assistant" client:only="react" />` 挂载，天然处于纯客户端 Island 边界内部，不需要额外的 SSR 隔离胶水代码。直接在客户端组件中引入 `markstream-react` 根包。

### 3.2 Tailwind CSS v4 与 CSS Layer 隔离规范
Tailwind CSS v4 取消了旧版 JS 配置文件，采用 `@import "tailwindcss";` 原生 CSS 机制。为了防止 Tailwind 的 Preflight 重置样式把 Markdown 的表格、列表和引用边框抹平，必须将 Markstream 样式挂载到 CSS `layer(components)`：

```css
/* src/styles/global.css 或 packages/ai-assistant/src/client/theme.css */
@import "tailwindcss";
@import "markstream-react/index.css" layer(components);

/* 基于 customId 进行严格作用域定制，适配站点的 Liquid Glass 毛玻璃风格 */
[data-custom-id="chat"] {
  --markstream-bg: var(--card);
  --markstream-border: var(--border);
  --markstream-fg: var(--foreground);
}
```

### 3.3 依赖安装规划
遵循软件工程模块化原则，`markstream-react` 作为 `@milesming/ai-assistant` 基础设施包的私有运行时依赖直接引入，不污染顶层根业务依赖：
```bash
# 核心流式渲染器 (内聚安装至 packages/ai-assistant)
pnpm --filter @milesming/ai-assistant add markstream-react

# 可选：语法高亮与 Diff 增强 (按需推荐)
pnpm --filter @milesming/ai-assistant add stream-diffs

# 可选：数学公式与图表 (按需引入)
pnpm --filter @milesming/ai-assistant add katex mermaid
```

---

## 4. 核心功能模块架构设计 (Package 内层实现)

所有对 `markstream-react` 的接入与扩展逻辑全部内聚在 `packages/ai-assistant/src/client/renderer/` 下。包外无论是独立对话页面（`AiAssistantAdmin.tsx`）、文章工作台写作抽屉（`AiWritingDrawer.tsx`）还是前台向导（`SiteAssistantIsland.tsx`），均通过统一的高阶组件 `<AiStreamRenderer />` 开箱即用，严格杜绝外层代码直接耦合底层 Markdown 编译细节。

```
packages/ai-assistant/src/client/
├── index.ts                      # 统一对外导出
├── runtime.ts                    # 既有传输层与状态定义
├── theme.css                     # Tailwind v4 适配主题与 CSS Layer
├── ui/
│   └── QuickActionChips.tsx      # 快捷指令胶囊条
└── renderer/                     # ★ Markstream 流式渲染引擎内聚实现
    ├── index.ts                  # 导出 AiStreamRenderer 与相关类型
    ├── AiStreamRenderer.tsx      # 顶层核心流式渲染组件 (封装官方 MarkdownRender)
    ├── ThinkingAccordion.tsx     # DeepSeek <think> 原生折叠组件 (defineStreamingComponents)
    ├── ArtifactActionNode.tsx    # 工作台回写联动插槽 (<artifact>)
    ├── codeblock-config.ts       # stream-diffs 语法高亮与深浅色映射
    └── useStickToBottom.ts       # 防脱钩平滑吸底滚动 Hook
```

### 4.1 顶层核心流式渲染组件 (`AiStreamRenderer.tsx`)

严格遵循官方文档 API 指导，不添加脱离官方规范的额外包装。`AiStreamRenderer` 对外提供最符合 React 与 AI 生成直觉的 Props：

```tsx
// packages/ai-assistant/src/client/renderer/AiStreamRenderer.tsx
import MarkdownRender from 'markstream-react';
import type * as React from 'react';
import { useMemo } from 'react';
import type { WorkbenchEditorTarget } from '../../adapters/workbench-bridge';
import { createArtifactActionComponent } from './ArtifactActionNode';
import { getCodeBlockOptions } from './codeblock-config';
import { chatStreamingComponents } from './ThinkingAccordion';

export interface AiStreamRendererProps {
  /** 当前收到的 Markdown 文本流 */
  content: string;
  /** 是否处于活跃流式生成中 */
  isStreaming?: boolean;
  /** 是否是生成完毕的最终状态（默认 !isStreaming） */
  isDone?: boolean;
  /** 是否启用暗色主题 */
  isDark?: boolean;
  /** 自定义作用域 key（用于 CSS 隔离，默认 'chat'） */
  customId?: string;
  /** 外层附加样式类 */
  className?: string;
  /** 可选：工作台回写目标接口，若传入则自动激活 <artifact> 回写动作 */
  workbenchTarget?: WorkbenchEditorTarget;
  /** 代码复制事件通知 */
  onCopyCode?: (code: string) => void;
}

export function AiStreamRenderer({
  content,
  isStreaming = false,
  isDone = !isStreaming,
  isDark = false,
  customId = 'chat',
  className = '',
  workbenchTarget,
  onCopyCode,
}: AiStreamRendererProps): React.JSX.Element {
  // 当传入 workbenchTarget 时，动态挂载 <artifact> 标签回写能力
  const htmlComponents = useMemo(() => {
    if (!workbenchTarget) return undefined;
    return {
      artifact: createArtifactActionComponent(workbenchTarget),
    };
  }, [workbenchTarget]);

  return (
    <div className={`ai-stream-renderer-root ${className}`} data-custom-id={customId}>
      <MarkdownRender
        customId={customId}
        mode="chat" // 内置 chat 预设：smooth-streaming 调速、maxLiveNodes=0、关闭冗余 fade
        content={content}
        final={isDone}
        typewriter={isStreaming} // 仅在实时生成时呈现打字机呼吸光标
        isDark={isDark}
        viewportPriority={true} // 离屏重型图表延迟挂载，保证文字流 60 FPS
        streamingComponents={chatStreamingComponents} // 自动折叠 DeepSeek-R1 <think>
        htmlComponents={htmlComponents} // 工作台 <artifact> 插槽
        codeBlockOptions={getCodeBlockOptions(isDark)} // stream-diffs 高亮主题与排版
        onCopy={onCopyCode}
      />
    </div>
  );
}
```
### 4.2 DeepSeek-R1 `<think>` 思考流原生折叠组件

在 `markstream-react` 中，通过 `defineStreamingComponents` 注册的组件，会在流式阶段自动注入带有 `loading` 状态的 AST 节点契约：

```tsx
// packages/ai-assistant/src/client/renderer/ThinkingAccordion.tsx
import type { NodeComponentProps } from 'markstream-react';
import { defineStreamingComponents } from 'markstream-react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface ThinkingNode {
  type: 'think';
  tag: 'think';
  content: string;
  loading?: boolean; // 流未结束时为 true，闭合后变为 false
}

export function ThinkingBlock({ node }: NodeComponentProps<ThinkingNode>) {
  const isThinking = Boolean(node.loading);
  const [isOpen, setIsOpen] = useState(isThinking);

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-primary/20 bg-primary/5 text-xs">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between px-3 py-2 font-medium text-primary hover:bg-primary/10 transition-colors cursor-pointer select-none"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className={`size-3.5 ${isThinking ? 'animate-spin' : ''}`} />
          <span>{isThinking ? '正在深度思考架构推演…' : '已完成深度思考'}</span>
        </span>
        <ChevronDown
          className={`size-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="border-t border-primary/15 bg-background/50 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap">
          {node.content}
        </div>
      )}
    </div>
  );
}

// 导出经过类型系统校验的 streaming 组件映射表
export const chatStreamingComponents = defineStreamingComponents({
  think: ThinkingBlock,
});
```

### 4.3 代码块与语法高亮（`stream-diffs`）配置

Markstream 原生带有代码复制按钮、语言徽标以及未闭合原子围栏保护。通过 `stream-diffs` 赋予代码块 Shiki 高亮与深浅主题自适应：

```typescript
// packages/ai-assistant/src/client/renderer/codeblock-config.ts
import type { CodeBlockOptions } from 'markstream-react';

export function getCodeBlockOptions(isDark: boolean): CodeBlockOptions {
  return {
    fontSize: 12,
    lineHeight: 1.6,
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    maxHeight: 460,
    tabSize: 2,
    theme: isDark ? 'pierre-dark' : 'pierre-light',
  };
}
```

### 4.4 智能防脱钩贴底滚动 (`useStickToBottom`)
解耦滚动控制逻辑，避免高频 token 触发的强制吸底打扰用户手动翻看历史：

// packages/ai-assistant/src/client/renderer/useStickToBottom.ts
import { useCallback, useEffect, useRef } from 'react';

export function useStickToBottom(scrollContainerRef: React.RefObject<HTMLDivElement | null>) {
  const isPinnedRef = useRef(true);
  const rafIdRef = useRef<number | null>(null);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    // 距离底部 100px 视为用户希望保持贴底
    isPinnedRef.current = distanceToBottom < 100;
  }, [scrollContainerRef]);

  const scheduleScrollToBottom = useCallback(() => {
    if (!isPinnedRef.current) return;
    if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);

    rafIdRef.current = requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }, [scrollContainerRef]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, []);

  return { handleScroll, scheduleScrollToBottom, isPinned: isPinnedRef };
}
```

### 4.5 与文章工作台（WorkbenchBridge）的双向动作扩展
通过包内既有的 `workbench-bridge.ts`，将 AI 输出的代码或段落一键插入正在编辑的文章：

```tsx
// packages/ai-assistant/src/client/renderer/ArtifactActionNode.tsx
import type * as React from 'react';
import { ArrowDownToLine, FileText } from 'lucide-react';
import type { WorkbenchEditorTarget } from '../../adapters/workbench-bridge';
import { WorkbenchBridge } from '../../adapters/workbench-bridge';

export function createArtifactActionComponent(target: WorkbenchEditorTarget) {
  const bridge = new WorkbenchBridge(target);

  return function ArtifactActionNode({ children, title }: any): React.JSX.Element {
    const rawContent = String(children || '').trim();

    return (
      <div className="my-3 rounded-xl border border-border bg-muted/40 p-3 text-xs">
        <div className="flex items-center justify-between border-b border-border/60 pb-2 mb-2">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            <FileText className="size-3.5 text-primary" />
            <span>{title || 'AI 建议代码/正文片段'}</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => bridge.insertAtCursor(rawContent)}
              className="inline-flex items-center gap-1 rounded bg-background border border-border px-2 py-0.5 text-[11px] text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <ArrowDownToLine className="size-3" />
              <span>插入光标处</span>
            </button>
            <button
              type="button"
              onClick={() => bridge.setBody(rawContent)}
              className="inline-flex items-center gap-1 rounded bg-primary px-2 py-0.5 text-[11px] text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer font-medium"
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
  };
}
```

### 4.6 外层宿主应用极简装配规范 (`AiAssistantAdmin.tsx`)

外层代码不再包含任何 Markdown 语法解析器、DOMPurify 或代码卡片 HTML 拼接，直接消费 `@milesming/ai-assistant` 导出的能力：

```tsx
// src/components/admin/ai-assistant/AiAssistantAdmin.tsx
import { AiStreamRenderer, useStickToBottom } from '@milesming/ai-assistant';

// 在渲染 Assistant 消息气泡时：
<AiStreamRenderer
  content={message.content}
  isStreaming={isStreaming && isLastAssistant}
  isDone={!isStreaming || !isLastAssistant}
  isDark={isDarkTheme}
  onCopyCode={(code) => {
    // 外层可选的埋点或全局反馈通知
  }}
/>
```

---

## 5. 业务应用支持与落地场景规范 (Business Application Support)

通过在 `@milesming/ai-assistant` 包内部内聚流式渲染引擎，本站的三大核心业务场景与未来扩展端均获得标准化的业务级赋能：

### 5.1 场景一：后台独立 AI 对话工作区 (`/admin/ai-assistant`)
- **业务目标**：为管理员提供全功能技术咨询、架构方案梳理、长文博客大纲推演与 SEO 元数据提炼；
- **核心交互支持**：
  - **多模型切换支持**：无缝对接 DeepSeek-V4.1-Flash（极速多模态）、DeepSeek-V4-Pro（旗舰推理）等模型；
  - **推理流折叠**：当切换至 `deepseek-v4-pro` 时，`<think>` 思考过程自动折叠为带旋转指示器的手风琴卡片，避免长篇思维链淹没核心回答；
  - **代码与 Diff 交互**：通过 `stream-diffs` 赋予生成的 TypeScript、SQL、YAML 配置代码块实时高亮与一键复制；
  - **智能吸底与持久化**：搭配 `useStickToBottom` 实现用户上滑翻看历史时不抢夺视口，结合 `sessionStorage` 防止切标签时意外丢失会话。

### 5.2 场景二：CMS 文章工作台写作辅助抽屉 (`AiWritingDrawer.tsx`)
- **业务目标**：在 Pageel 文章编辑器（`PostDetailView.tsx`）右侧嵌入 AI 写作侧边栏，支持边写边问、一键润色、大纲补充与正文回写；
- **核心交互支持**：
  - **紧凑空间优化**：流式渲染引擎设置 `renderCodeBlocksAsPre={true}` 或自适应排版，在宽度较窄的右侧抽屉中保持高性能与整洁排版；
  - **工作台双向联动 (`WorkbenchBridge`)**：
    - 抽屉挂载时，将当前文章正文、标题与选中文本作为上下文喂给 AI；
    - AI 回复中的代码块或 `<artifact>` 节点渲染专用动作条（「插入光标处」、「覆写正文」、「采纳为 Description」）；
    - 点击后直接调用 Bridge 注入编辑器，自动触发现有 D1 数据库草稿暂存流程，管理员无需手动复制粘贴。

### 5.3 场景三：博客前台智能问答向导 (`SiteAssistantIsland.tsx`)
- **业务目标**：在博客前台右下角提供轻量级悬浮问答向导，解答读者关于博文技术方案、个人履历与全站架构的提问；
- **核心交互支持**：
  - **体积与水合严格受限**：基于 Astro `client:idle` 延迟水合，不影响首屏 LCP；
  - **内存安全模式**：针对前台轻量界面，配置 `maxLiveNodes={50}` 启动节点窗口虚拟化，限制 DOM 树深度；
  - **安全防护**：前台端点联动 Turnstile 人机验证与 IP 级速率限制，渲染层通过 `htmlPolicy="safe"` 严格剥离不安全脚本。

### 5.4 场景四：静态文章与工作台草稿预览 (SSR-first / Server-only)
- **业务目标**：在需要由服务端直接输出真实 HTML、避免客户端首屏白屏的内容预览场景中提供一致的排版体验；
- **核心技术支持**：
  - 采用 `@milesming/ai-assistant` 中对应的 `markstream-react/next` 入口；
  - 服务端首包直出语义化真实 HTML（SEO 友好、可索引），客户端仅对交互式代码块执行 Hydration 增强，兼顾渲染性能与搜索引擎抓取。

---

## 6. 实施路线图与验收检查清单

### Phase 1：安装与样式分层配置
- [x] 执行 `pnpm add markstream-react`；
- [x] 在 `theme.css` 中引入并收口至 `[data-custom-id="chat"]` 作用域；
- [x] 验证 Tailwind CSS v4 构建与类型检查无冲突。

### Phase 2：包内流式渲染器与自定义节点开发
- [x] 在 `packages/ai-assistant/src/client/renderer/` 下编写 `ThinkingAccordion.tsx`，实现 `ThinkingBlock`（支持 DeepSeek-R1 `<think>` 流式实时折叠与展开）；
- [x] 编写 `codeblock-config.ts`，对接本站暗色/亮色主题；
- [x] 编写 `ArtifactActionNode.tsx`，打通 `WorkbenchBridge`；
- [x] 编写 `AiStreamRenderer.tsx` 顶层统一高阶组件，并在 `packages/ai-assistant/src/client/index.ts` 导出。

### Phase 3：`AiAssistantAdmin.tsx` 无缝替换
- [x] 将原有的 `MarkdownMessageView` 替换为配置完善的 `MarkdownRender`；
- [x] 接入 `useStickToBottom` 滚动协同 Hook；
- [x] 验证流式 Token 推进平滑度（Backlog Pacing）与半闭合代码块抗闪烁表现；
- [ ] 运行浏览器端 E2E 截图测试验证双主题视觉。

### Phase 4：工作台联动与全站扩展
- [x] 已通过回复动作与 `WorkbenchBridge` 完成文章撰写、润色、正文和元数据回写。
- [ ] （可选）在文章详情页预览中评估引入 `markstream-react/next` 做 SSR 增强的可行性。
