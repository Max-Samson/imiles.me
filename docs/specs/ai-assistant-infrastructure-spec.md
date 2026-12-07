# AI 模块基础设施与 assistant-ui 集成开发 Spec

> 当前实现以 [工作区使用与上线说明](../../packages/ai-assistant/README.md) 为准。客户端使用自有 React 对话状态与 Chat Completions SSE。本文保留 assistant-ui 和 AI SDK 的早期选型记录。

- 日期：2026-11-02
- 状态：后台对话、CMS 写作和 Markstream 集成已实现。生产验证见下方说明。
- 目标：在当前 Astro 5 + React 19 + Tailwind CSS v4 + Cloudflare Workers 全栈架构中，构建专为 Cloudflare 生态设计的通用 AI 基础设施包（`@milesming/ai-assistant`），为后续对接 Cloudflare AI Gateway 与拓展“CMS 文章写作助手”、“博客前台向导”及“自动化风控”提供坚实底座。
- 选型决策：
  1. **客户端原语**：直接引入官方 `@assistant-ui/react` 与 `@assistant-ui/ai-sdk` 核心包，复用其高度成熟的流式打字机、状态机（Streaming/Abort/Reload）与交互原语；
  2. **协议与流式传输**：锁定 Vercel AI SDK（`ai`）UI Message Stream 工业标准协议，纯基于 Web Standards（`ReadableStream`, `TransformStream`），与 Cloudflare Workers 边缘运行零开销协同；
  3. **模型中枢与网关**：预留 Cloudflare AI Gateway 驱动适配器（Universal Endpoint、边缘响应缓存、预算熔断、多模型容灾回退、日志脱敏）；
  4. **工程架构**：在 `packages/ai-assistant` 建立 Monorepo 独立子包；通过 `WorkbenchBridge` 适配器解耦对接现有的文章工作台（`PostDetailView.tsx`）。

---

## 1. 目标与硬约束

### 1.1 核心目标
1. **基建先行**：将网关代理、流式协议、权限门禁、客户端 Runtime 抽象为可复用独立 Package，避免业务硬编码；
2. **深植 Cloudflare 生态**：代码 100% 运行在 Cloudflare Workers 边缘容器中，无缝接入 Cloudflare Access、Rate Limiter、Turnstile 与 Cloudflare AI Gateway；
3. **工作台深度联动**：为 CMS 文章工作台提供结构化 Markdown 内容直接回写能力（覆写正文、光标插入、Frontmatter 属性提炼），无缝触发现有 D1 草稿的脏检查与快照版本更新；
4. **多场景平滑扩展**：基建包同时作为前台问答助手（Miles AI）与后台批量合规审查的底层引擎。

### 1.2 硬约束
- **零 Node.js 私有依赖**：服务端代码必须基于 WHATWG 标准 Web API（`fetch`, `Headers`, `ReadableStream`, `Response`），不得引入 `node:fs` 或仅在 Node 环境生效的专用包；
- **零首屏性能衰减**：严格遵守 `pnpm perf:budget`。前端重型包（`assistant-ui` 等）仅在后台编辑器按需载入，前台若挂载必须使用 `client:idle` 懒加载；
- **权限与数据隐私隔离**：
  - 后台 CMS AI 端点必须强制校验 Cloudflare Access JWT 凭据与 `admin:write` 权限；
  - 创作未发布草稿时，网关请求头默认携带 `cf-aig-collect-log: false`，杜绝未公开内容落入持久化网关日志；
  - 公开端点必须挂载 Turnstile 人机验证与 IP 级 Rate Limiter。

---

## 2. 系统总体架构与分层设计

```mermaid
flowchart TD
    subgraph Monorepo ["Monorepo 架构 (imiles.me)"]
        subgraph Infrastructure ["AI 基础设施包 (packages/ai-assistant)"]
            Core["core/ (类型契约 / 异常模型 / 消息规范)"]
            Server["server/ (CF AI Gateway 驱动 / Web Stream 引擎 / 安全守卫)"]
            Client["client/ (assistant-ui Runtime 工厂 / Tailwind v4 基础主题)"]
            Adapters["adapters/ (工作台回写桥梁 / 知识库上下文切片)"]

            Core --> Server
            Core --> Client
            Client --> Adapters
        end

        subgraph HostApp ["宿主应用与业务落地 (src/ & packages/pageel-workbench)"]
            APIRoute["/api/v1/admin/cms/ai/chat (Astro Edge API)"]
            Workbench["PostDetailView.tsx (文章详情编辑页)"]
            Drawer["AiWritingDrawer.tsx (写作辅助抽屉)"]
            PublicBot["SiteAssistantIsland.tsx (预留前台向导)"]

            Server --> APIRoute
            Adapters --> Workbench
            Client --> Drawer
            Drawer --> Workbench
            Client --> PublicBot
        end
    end

    subgraph CloudflarePlatform ["Cloudflare 边缘平台生态"]
        Access["Cloudflare Access (Zero Trust JWT 验证)"]
        AIGateway["Cloudflare AI Gateway (imiles-gateway)"]
        D1[(D1 Database: BLOG-DB)]
        RateLimit["Rate Limiting (频次与配额)"]
        Upstream["大模型上游 (DeepSeek / Claude / Workers AI)"]

        APIRoute --> Access
        APIRoute --> RateLimit
        APIRoute --> AIGateway
        Workbench --> D1
        AIGateway --> Upstream
    end
```

---

## 3. Monorepo 基础设施包结构（`packages/ai-assistant`）

在根目录 `packages/` 下新增独立包：

```
packages/ai-assistant/
├── package.json               # 声明 @milesming/ai-assistant 及其依赖
├── tsconfig.json              # 独立编译配置，继承根配置
├── README.md                  # 包使用说明与架构文档
├── src/
│   ├── index.ts               # 统一对外导出出口
│   │
│   ├── core/                  # 1. 协议、类型与异常定义 (零外部依赖)
│   │   ├── types.ts           # 统一 Message, Role, StreamChunk, ModelTarget
│   │   ├── contracts.ts       # 写作任务契约 (GenerateDraft, Polish, ExtractMeta)
│   │   └── errors.ts          # 统一异常定义 (GatewayError, QuotaError, AuthError)
│   │
│   ├── server/                # 2. Cloudflare 边缘服务端运行时
│   │   ├── gateway.ts         # Cloudflare AI Gateway 客户端驱动器
│   │   ├── stream.ts          # Web Standard SSE 流式透传控制器
│   │   ├── prompt.ts          # MDX 写作与结构化系统提示词编排器
│   │   └── guard.ts           # 安全护栏 (Access 校验辅助、上下文截断防溢出)
│   │
│   ├── client/                # 3. 客户端运行时与 assistant-ui 原语
│   │   ├── runtime.ts         # assistant-ui useChatRuntime 封装工厂
│   │   ├── theme.css          # 与 Tailwind v4 对齐的毛玻璃与暗色样式
│   │   └── ui/                # 预置交互原语 (ActionChips, MessageActions)
│   │
│   └── adapters/              # 4. 业务扩展适配器
│       ├── workbench-bridge.ts# CMS 文章工作台核心回写桥梁
│       └── context-adapter.ts # 知识库切片适配器 (静态 llms.txt / 动态元数据)
```

### 3.1 `package.json` 依赖规划
```json
{
  "name": "@milesming/ai-assistant",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "dependencies": {
    "@ai-sdk/openai": "^1.1.9",
    "@assistant-ui/ai-sdk": "^0.15.32",
    "@assistant-ui/react": "^0.15.32",
    "ai": "^4.1.17"
  },
  "peerDependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  }
}
```

---

## 4. 核心接口与代码契约设计

### 4.1 Cloudflare AI Gateway 网关驱动器（`server/gateway.ts`）
预留完整的 Cloudflare AI Gateway 端点拼接、缓存头控制、预算与日志脱敏能力：

```typescript
// packages/ai-assistant/src/server/gateway.ts
export interface CloudflareAiGatewayConfig {
  accountId: string;
  gatewayId: string;
  apiToken?: string;
  defaultProvider?: 'openai' | 'anthropic' | 'workers-ai' | 'deepseek';
}

export interface GatewayStreamOptions {
  provider?: string;
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature?: number;
  maxTokens?: number;
  cacheTtl?: number;      // 0: 不缓存; >0: 边缘缓存秒数
  skipLogging?: boolean;  // 保护草稿隐私，跳过网关请求体日志持久化
}

export class CloudflareAiGatewayDriver {
  constructor(private config: CloudflareAiGatewayConfig) {}

  /**
   * 构造 Cloudflare AI Gateway 统一寻址端点 (Universal Endpoint)
   */
  getEndpoint(provider = this.config.defaultProvider || 'openai'): string {
    return `https://gateway.ai.cloudflare.com/v1/${this.config.accountId}/${this.config.gatewayId}/${provider}/chat/completions`;
  }

  /**
   * 构造包含网关控制指令的请求头
   */
  buildHeaders(customHeaders: Record<string, string> = {}, options?: GatewayStreamOptions): Headers {
    const headers = new Headers({
      'Content-Type': 'application/json',
      ...customHeaders,
    });

    if (this.config.apiToken) {
      headers.set('cf-aig-authorization', `Bearer ${this.config.apiToken}`);
    }

    // 缓存策略下发
    if (options?.cacheTtl && options.cacheTtl > 0) {
      headers.set('cf-aig-cache-ttl', options.cacheTtl.toString());
    } else {
      headers.set('cf-aig-skip-cache', 'true');
    }

    // 隐私合规下发
    if (options?.skipLogging) {
      headers.set('cf-aig-skip-logging', 'true');
    }

    return headers;
  }
}
```

### 4.2 Web Standards 边缘流式控制器（`server/stream.ts`）
直接接入 Vercel AI SDK 与 assistant-ui 的标准 UI Message Stream 协议：

```typescript
// packages/ai-assistant/src/server/stream.ts
import { createOpenAI } from '@ai-sdk/openai';
import { frontendTools } from '@assistant-ui/ai-sdk';
import { convertToModelMessages, streamText } from 'ai';
import type { CloudflareAiGatewayDriver, GatewayStreamOptions } from './gateway';

export interface ExecuteAssistantStreamParams {
  gateway: CloudflareAiGatewayDriver;
  apiKey: string;
  options: GatewayStreamOptions;
  systemPrompt: string;
  tools?: any;
  signal?: AbortSignal;
}

export function executeAssistantStream(params: ExecuteAssistantStreamParams): Response {
  const { gateway, apiKey, options, systemPrompt, tools, signal } = params;
  const aiSDKTools = frontendTools(tools);

  // 1. 通过 Gateway Endpoint 实例化模型 Provider
  const openai = createOpenAI({
    baseURL: gateway.getEndpoint(options.provider),
    apiKey,
  });

  // 2. 边缘流式生成
  const result = streamText({
    abortSignal: signal,
    model: openai(options.model),
    system: systemPrompt,
    messages: convertToModelMessages(options.messages, { tools: aiSDKTools }) as any,
    tools: aiSDKTools,
    temperature: options.temperature ?? 0.7,
    maxTokens: options.maxTokens,
  });

  // 3. 返回 assistant-ui 官方消费的 UI Message Stream 响应
  return result.toUIMessageStreamResponse();
}
```

### 4.3 工作台回写桥梁（`adapters/workbench-bridge.ts`）
深度绑定工作台 `PostDetailView.tsx` 现有状态体系，做到纯受控、零侵入、草稿版本同步：

```typescript
// packages/ai-assistant/src/adapters/workbench-bridge.ts
export interface WorkbenchEditorTarget {
  getCurrentBody: () => string;
  setBody: (body: string) => void;
  setFrontmatter: (updater: (prev: Record<string, any>) => Record<string, any>) => void;
  bumpVersion: () => void;
  markDirty: () => void;
}

export class WorkbenchBridge {
  constructor(private target: WorkbenchEditorTarget) {}

  /**
   * 全文/整块覆写正文
   */
  replaceContent(newMarkdown: string): void {
    this.target.setBody(newMarkdown);
    this.target.bumpVersion(); // 触发 externalMarkdownVersion + 1，通知 MDXEditor 重载 AST
    this.target.markDirty();   // 标记 onDirtyChange(true)，唤醒离开保护与保存机制
  }

  /**
   * 光标处就地插入或末尾追加
   */
  insertAtCursor(content: string, cursorIndex?: number): void {
    const current = this.target.getCurrentBody();
    let updated: string;

    if (cursorIndex !== undefined && cursorIndex >= 0) {
      updated = current.slice(0, cursorIndex) + content + current.slice(cursorIndex);
    } else {
      updated = `${current.trimEnd()}\n\n${content}\n`;
    }

    this.target.setBody(updated);
    this.target.bumpVersion();
    this.target.markDirty();
  }

  /**
   * 应用提取出的 Frontmatter 元数据 (Title, Description, Tags 等)
   */
  applyMetadata(fields: {
    title?: string;
    description?: string;
    tags?: string[];
    shareText?: string;
  }): void {
    this.target.setFrontmatter((prev) => {
      const mergedTags = fields.tags
        ? Array.from(new Set([...(prev.tags || []), ...fields.tags]))
        : prev.tags;

      return {
        ...prev,
        ...fields,
        tags: mergedTags,
      };
    });
    this.target.markDirty();
  }
}
```

---

## 5. 服务端端点规范

### 5.1 文章工作台写作端点
- 路径为 `POST /api/v1/admin/cms/ai/chat`，需要 `admin:write`。独立对话使用 `POST /api/v1/admin/ai/chat` 与 `admin:read`。
- 用户身份必须同源，经过授权的 Service Token 可以省略 Origin。两个入口共享每个管理员 20 次/分钟的边缘限流。
- 请求包含 `messages`、`model`、`provider`，CMS 额外传入 `writing` 对象。对象字段为 `task`、`prompt`、`title`、`currentContent`、`selectedText`、`targetLocale` 和 `collection`。
- 仅接收 `user` 和 `assistant` 历史消息。请求体上限为 512 KiB，历史最多 12 条，每条 6000 字符。写作正文参考上限为 4000 字符，选中内容上限为 2000 字符，作为用户参考内容传入模型。
- 返回标准 SSE，响应禁止缓存。网关使用 `cf-aig-skip-cache: true` 和 `cf-aig-collect-log: false`。服务端设定 180 秒时限和 8192 输出 token 上限。

### 5.2 预留博客前台向导端点（公开受限）
- **路径**：`POST /api/v1/assistant/chat`
- **防护**：同源检查 + Turnstile Token 校验 + `FRIEND_LINK_RATE_LIMITER`（IP 级 5 次/分钟）
- **网关策略**：对常见站内问答开启 `cf-aig-cache-ttl: 86400`（24 小时边缘响应缓存，高频命中 0 成本秒回）。

---

## 6. 工作台前端交互与挂载规范

### 6.1 挂载位置（`packages/pageel-workbench/upstream/components/PostDetailView.tsx`）
在编辑页顶部 Sticky Header（`cms-editor-header`）的右侧动作区（`cms-editor-actions`）中挂载入口：

```tsx
// 1. 初始化回写 Bridge
const bridge = useMemo(() => new WorkbenchBridge({
  getCurrentBody: () => editableBody,
  setBody: (body) => setEditableBody(body),
  setFrontmatter: (updater) => setEditableFrontmatter(updater),
  bumpVersion: () => setExternalMarkdownVersion((v) => v + 1),
  markDirty: () => onDirtyChange(true),
}), [editableBody, onDirtyChange]);

// 2. 状态控制
const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);

// 3. 按钮规范 (与后台 Liquid Glass / Notion 风格一致)
<button
  type="button"
  onClick={() => setIsAiDrawerOpen(true)}
  className="cms-editor-ai-trigger flex items-center gap-1.5 h-8 px-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-medium hover:bg-amber-500/20 transition-all cursor-pointer"
>
  <Sparkles className="size-3.5" />
  <span>AI 写作</span>
</button>

// 4. 抽屉挂载
<AiWritingDrawer
  isOpen={isAiDrawerOpen}
  onClose={() => setIsAiDrawerOpen(false)}
  bridge={bridge}
  currentMarkdown={editableBody}
/>
```

### 6.2 抽屉组件规格（`AiWritingDrawer.tsx`）
- **宽度**：`w-[480px] max-w-[90vw]`，滑出动效 `animate-in slide-in-from-right`；
- **指令胶囊（Quick Chips）**：
  - `📋 扩充提纲`：自动抓取当前大纲并补充技术要点；
  - `✨ 技术润色`：检查错别字、修正技术用词、改善中英文留白；
  - `🏷️ 提炼 SEO & Tags`：自动提取精炼 `description` 与标签；
- **回写操作组（Writeback Action Bar）**：
  在 assistant-ui 输出的每条助手回答底部，提供操作按钮：
  - `[ 覆写整篇正文 ]` -> 调用 `bridge.replaceContent(...)`
  - `[ 插入当前光标 ]` -> 调用 `bridge.insertAtCursor(...)`
  - `[ 应用 Frontmatter ]` -> 调用 `bridge.applyMetadata(...)`

---

## 7. Cloudflare 环境变量与基础设施配置

### 7.1 `wrangler.toml` 配置更新
在 `wrangler.toml` 的 `[vars]` 中注入网关元数据：
```toml
[vars]
# Cloudflare AI Gateway 配置
CF_AI_GATEWAY_ACCOUNT_TAG = "4e43dbdc3855c41ab85cb84837885775"
CF_AI_GATEWAY_ID = "astra-stack-ai-gateway"
```

### 7.2 运行时 Secret 管理
敏感密钥统一通过 Wrangler Secret 托管，严禁进入代码仓库：
```bash
# 写入 DeepSeek 提供商 Key（若在 AI Gateway 控制台配置了托管密钥则无需执行）
wrangler secret put DEEPSEEK_API_KEY

# 写入 Cloudflare Gateway Token (用于网关鉴权)
wrangler secret put AI_GATEWAY_TOKEN
```

### 7.3 TypeScript 类型声明扩展（`src/env.d.ts` 与 `src/server/env.ts`）
```typescript
export interface CloudflareEnv {
  // ...既有绑定
  CF_AI_GATEWAY_ACCOUNT_TAG?: string;
  CF_AI_GATEWAY_ID?: string;
  AI_GATEWAY_TOKEN?: string;
  DEEPSEEK_API_KEY?: string;
  OPENAI_API_KEY?: string;
}
```

---

## 8. 实施路线图与验收检查项

### Phase 1：构建 `@milesming/ai-assistant` 基础设施包 (已完成)
- [x] 在 `tsconfig.json` 中配置 `@milesming/ai-assistant` 路径映射；
- [x] 创建 `packages/ai-assistant` 独立包结构；
- [x] 编写 `core/types.ts`、`core/contracts.ts`、`core/errors.ts`；
- [x] 编写 `server/gateway.ts`（Cloudflare AI Gateway 统一客户端驱动）；
- [x] 编写 `server/stream.ts`（Web Standard SSE 流式透传控制器）；
- [x] 编写 `server/prompt.ts`（内置白名单组件与中英文技术写作提示词）；
- [x] 编写 `server/guard.ts`（安全守卫与历史截断防溢出）；
- [x] 编写 `adapters/workbench-bridge.ts`（工作台回写适配器）；
- [x] 编写 `adapters/context-adapter.ts`（文章上下文切片与 Frontmatter 解析）；
- [x] 编写 `client/runtime.ts`、`client/theme.css`、`client/ui/QuickActionChips.tsx`；
- [x] 编写单元测试 `tests/server/ai-assistant-infrastructure.test.ts`（5/5 测试通过）；
- [x] 全量静态类型检查与生产构建校验通过。

### Phase 2：服务端安全路由与后台管理入口落地 (已完成)
- [x] `wrangler.toml` 注入 `CF_AI_GATEWAY_ACCOUNT_TAG` 与 `CF_AI_GATEWAY_ID`；
- [x] `src/env.d.ts` 与 `src/server/env.ts` 强类型映射网关环境变量；
- [x] 实现受 Cloudflare Access 保护的流式端点 `POST /api/v1/admin/ai/chat`；
- [x] 接入同源检查 (CSRF 防护) 与 Access JWT 鉴权 (`admin:read` 权限断言)；
- [x] 后台主导航 `nav.ts` 注册「AI 助手」模块；
- [x] 实现后台管理 AI 对话主页面 `AiAssistantAdmin.tsx`；
- [x] 在 `AdminShell.tsx` 中挂载懒加载入口并新增 `/admin/ai-assistant.astro` 直链路由；
- [x] 编写单元测试 `tests/server/admin-ai-chat.test.ts`（3/3 测试通过）。
### Phase 2.5：AI 助手页面 UI/UX 细节完善 (已完成)
- [x] 顶部工具栏多模型下拉选择器（DeepSeek-V4.1-Flash / DeepSeek-V4-Pro，含 Iconify 品牌图标、能力标牌与场景文案）；
- [x] 实时连接状态指示胶囊（就绪 / 输出中 / 异常三态切换）；
- [x] 空状态居中欢迎看板与四分类交互式指令卡片（全栈架构、技术大纲、文风润色、SEO 提炼）；
- [x] 对话导出菜单（复制 Markdown 全文 / 导出 `.md` 文件）；
- [x] 清空历史记录防误触确认机制（二次确认按钮与 3.5s 自动复原计时器）；
- [x] 会话持久化（`sessionStorage` 自动存储与恢复消息记录及所选模型）；
- [x] 自适应高度弹性输入框（单行到多行平滑扩展，Enter 发送与 Shift+Enter 换行）；
- [x] 浮动「回到最新」按钮（浏览历史脱钩与一键贴底平滑滚动）；
- [x] 深浅两套主题全量适配（Tailwind v4 CSS 变量穿透与边框对比度强化）。

### Phase 3：CMS 写作、回写与草稿保存
- [x] 在 `packages/pageel-workbench` 编辑器 Header 挂载「✨ AI 写作」触发按钮；
- [x] 引入 `AiWritingDrawer` 写作抽屉组件；
- [x] 实例化 `WorkbenchBridge` 双向连接 `PostDetailView` 的核心状态；
- [x] 支持大纲扩充、段落续写、润色和 SEO 提炼。回写进入现有编辑状态，使用原有草稿保存流程写入 D1。

### Phase 4：Markstream React 流式渲染
- [x] 接入 `markstream-react` 核心包，在 `theme.css` 配置 `@layer(components)` 隔离；
- [x] 实现 DeepSeek-R1 `<think>` 标签流式折叠卡片（`streamingComponents` 契约）；
- [x] 视口优先级与防抖吸底滚动器（`useStickToBottom` + rAF 合并调度）；
- [x] 接入 `stream-diffs` 提供代码块实时高亮与差异对比；
- [x] CMS 在已完成的回复下提供回写操作，正文覆写需二次确认。源码模式有有效选区或光标时可准确插入，其他情况可追加到正文末尾。

### Phase 5：前台向导与全量 RAG 知识库扩展 (未来规划)
- [ ] 博客前台引入悬浮式 `SiteAssistantIsland`（`client:idle` 水合）；
- [ ] 开放带 Turnstile 与 IP 限流的公开问答接口；
- [ ] 网关配置 24 小时边缘响应缓存（`cf-aig-cache-ttl: 86400`）。
---

## 9. 生产落地实战记录与排错避坑指南

### 9.1 Cloudflare AI Gateway 鉴权与托管密钥 (Managed Keys) 冲突排查
- **现象**：
  调用网关报错返回 HTTP 401，网关内部错误码 `{"code": 2009, "message": "Unauthorized"}`。
- **原因剖析**：
  1. **网关认证模式差异**：若在 Cloudflare 控制台网关设置中开启了 **Authenticated Gateway (On)**，网关强制要求客户端携带带有 `AI Gateway Run` 权限的 Cloudflare API Token（通过 `cf-aig-authorization` 头传递）；
  2. **托管密钥覆盖陷阱**：如果在 Cloudflare 控制台已配置了提供商密钥（Managed Keys / BYOK，例如 DeepSeek Key 托管在网关），客户端在发起请求时**绝对不能发送空或伪造的 `Authorization: Bearer <placeholder>` 头**。一旦存在 `Authorization` 请求头，Cloudflare AI Gateway 会认为客户端正在显式提供 Provider Key，从而跳过已托管的有效密钥，导致模型提供商校验失败报 401；
  3. **Account ID 缺失**：若环境变量未填，端点拼接出现双斜杠（`.../v1//gateway/...`），网关会返回 `code: 2035 "Account ID missing from request path"`。
- **落地修正规范**：
  - 在 `server/stream.ts` 中精细化组装 Headers：仅当 `apiKey` 存在且非空时才注入 `Authorization` 头，未配置时留空交由 Cloudflare 网关自动代填托管密钥；
  - 在 `server/routes.ts` 中为 `accountId` 补充项目默认常量兜底；
  - 在网关返回 401 时抛出友好的 `AppError`，在前端直接提示用户检查网关认证开关与 `.env` 配置，替代笼统的 500 报错。

### 9.2 Markdown 流式排版解析与渲染选型权衡
- **现象**：
  AI 助手返回的标准 GFM Markdown（标题、数据表格、引用块、列表）在界面上显示为未排版的原始字符。
- **原因剖析**：
  1. `assistant-ui` 核心包 `@assistant-ui/react` 聚焦于对话状态机与交互原语，本身**不内置 Markdown 编译器**，官方将 Markdown 能力抽离至独立的 `@assistant-ui/react-markdown`；
  2. 视图层若直接输出 `{message.content}` 纯字符串，浏览器无法感知 Markdown 语法；
  3. Tailwind CSS v4 默认开启 Preflight CSS 重置，即使生成原生 HTML 标签（如 `<h2>`, `<table>`），也会丢失默认排版边框与字号。
- **架构权衡与决策**：
  - **方案 A（官方插件）**：引入 `@assistant-ui/react-markdown`。优点是官方生态一致，缺点是基于 `remark/unified` 生态引入 10+ 辅助 AST 包，额外增加 60KB+ 打包体积；
  - **方案 B（本项目定制方案，已采纳）**：基于项目既有依赖 **`marked` (17.0.6) + `dompurify` (3.4.14)** 封装 `MarkdownMessageView`，配合 `theme.css` 的 `.ai-markdown-prose`：
    - **零新增依赖**：100% 复用博客 CMS 现存库；
    - **极致单帧性能**：`marked` 毫秒级同步解析，完美适配 AI 每秒数十次的高频打字重绘；
    - **天然容错性**：面对流式阶段未闭合的代码块或标签，自动安全闭合；
    - **严格 XSS 沙箱**：通过 `DOMPurify.sanitize` 剔除所有恶意执行代码。

### 9.3 边缘异常处理与错误提示可观测性
- **问题**：全局异常过滤器为防止敏感信息泄露，默认将未继承 `AppError` 的未知异常统一遮蔽为 `500 INTERNAL_SERVER_ERROR`，导致网关配置错误难以诊断；
- **改进**：网关驱动层统一将上游 HTTP 状态精准转换为应用层可见错误，并在前端通过卡片红色提示条清晰透传，形成开发排障与生产安全的平衡。

### 9.4 Markstream 流式渲染架构演进与独立功能设计

针对流式 Markdown 在高频 Token 与长文会话场景下的重绘开销与排版跳变缺陷，已独立立项并编制专门的功能架构规范。完整的设计标准、多入口映射、DeepSeek-R1 `<think>` 思考流组件契约、CSS Layer 隔离与智能贴底调度详见专属规范文档：

👉 **[Markstream 流式 Markdown 渲染引擎接入与功能模块架构 Spec](./markstream-streaming-markdown-spec.md)**

核心演进要点概要：
1. **多入口体系**：实时 AI 聊天走 `markstream-react`（客户端 Island 消费 SSE 流）；文章工作台预览走 `markstream-react/next`（SSR-first 首包 HTML + 客户端异步增强）；离线导出走 `markstream-react/server`。
2. **原子代码围栏提交 (Atomic Fence Commit)**：未闭合反引号（` ``` `）自动原子挂起，杜绝半开语法打乱页面排版。
3. **Backlog Pacing 流控**：双状态模型（`source` 与 `visible`）平滑突发 Token，流结束等待追平（`caughtUp === true`）。
4. **DeepSeek-R1 `<think>` 流式组件化**：利用 `defineStreamingComponents` 与 `node.loading` 自动切换思考中与已完成折叠态。
5. **工作台动作桥梁**：通过 `<artifact>` 交互标签打通 `WorkbenchBridge` 实现正文回写与光标插入。
---

## 10. AI 助手后台页面 UI/UX 规范与状态机设计

### 10.1 顶栏状态指示三态机
- **Ready (就绪态)**：展示翠绿色小圆点（`animate-pulse`），标注 `AI Gateway 就绪`；
- **Streaming (生成态)**：展示琥珀色旋转 Loader（`animate-spin`），标注 `流式输出中`；
- **Error (异常态)**：展示深红警示圆点，标注 `服务异常`，并在主视口下方展示红底错误原因条。

### 10.2 模型路由与元数据规范
| 模型键名 (model) | 厂商 (provider) | 显示标牌 | 适用场景与系统提示重点 |
| :--- | :--- | :--- | :--- |
| `deepseek-flash` | `deepseek` | **DeepSeek-V4.1-Flash · 极速多模态** | 技术写作、代码智能体、图文理解；1M 上下文，支持 low/high/max 推理档位（默认推荐） |
| `deepseek-v4-pro` | `deepseek` | **DeepSeek-V4-Pro · 旗舰推理** | 复杂架构推演、深度代码审计、长上下文工程决策 |

- **单一事实来源**：模型 ID、provider、展示名、能力标牌、图标（Iconify 名称 + 品牌色）与场景文案统一收敛在 `src/shared/ai/models.ts`；前端选择器与后端网关白名单共用同一目录，服务端拒绝目录外的 `model` 或 provider 冲突请求。
- **选择器展示**：触发器展示 DeepSeek 品牌图标 + 紧凑模型名；下拉项展示品牌图标、完整模型名、能力标牌（Flash 用 `Zap`，V4-Pro 用 `BrainCircuit`）、场景文案与选中勾选，底部注明 `Cloudflare AI Gateway · DeepSeek`。品牌图标统一使用 `@iconify/react` 的 `simple-icons:deepseek`，图标 ID 与品牌色由 `models.ts` 的 `icon` / `iconColor` 提供，使用处直接渲染 `<Icon />`，离线数据收录于 `src/data/tech-icons.json`。
- **网关密钥**：优先在 AI Gateway 控制台为 DeepSeek 配置托管密钥；仅在直连或未托管时通过 `DEEPSEEK_API_KEY` 下发，避免无谓地把密钥写入 Worker 环境。
- **状态文案**：顶栏状态胶囊按三态显示 `AI Gateway 就绪` / `流式输出中` / `服务异常`，并同步当前模型图标与短名。

### 10.3 空状态与快捷指令交互规范
- **首屏欢迎看板**：当会话消息为空时，主视口居中呈现呼吸微光图标、当前登录管理员专属问候，以及 4 组结构化建议卡片（全栈架构、技术大纲、文风润色、SEO 提炼）；
- **活跃会话流**：当产生对话后，居中看板平滑折叠，转入标准气泡消息流；输入框上方展示可横向滑动的常用指令紧凑胶囊条；
- **浮动贴底按钮**：用户主动上滑翻看历史记录时，右下角自动弹出「回到最新」按钮，点击带平滑滚动吸附并重置跟随状态。

### 10.4 会话持久化与数据防丢
- 采用 `sessionStorage` 键 `imiles_ai_chat_messages_v1` 与 `imiles_ai_chat_model_v1` 进行前台工作区状态保持；
- 在管理员跨后台标签（例如切换到「文章工作台」复制段落再切回「AI 助手」）时，对话记录与所选模型完整保留，避免无意丢失思考与问答成果；
- 清空记录采用二次确认机制（按钮切换为红色 `确认清空?` 并附带 3.5s 倒计时），避免误触导致数据清空。

### 10.5 宽屏布局与组件拆分
- **消息列宽度**：对话内容使用 `max-w-6xl` 居中列，充分利用后台主视口；底部输入胶囊独立使用 `max-w-4xl`，避免再次收窄视觉重心。
- **消息气泡**：助手回答在有内容时占满消息列可用宽度（上限 `88%`），用户消息保持内容自适应；助手头像固定在左侧，用户头像固定在右侧。
- **组件职责**：`AiAssistantAdmin` 仅负责组合；`useAiChat` 管理会话状态与持久化；`stream-chat` 负责 SSE 解析；`AssistantHeader`、`ChatMessageList`、`ChatComposer`、`EmptyState`、`ModelSelector` 各自独立，便于后续接入写作抽屉与前台助手。
