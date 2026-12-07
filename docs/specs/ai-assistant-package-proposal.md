# @milesming/ai-assistant

> 本文是设计提案。当前包以 pnpm workspace 方式安装，导出 TypeScript 源码，运行时依赖 Markstream React 和 stream-diffs，宿主支持 React 19。实际导出、网关协议和上线步骤见 [包说明](../../packages/ai-assistant/README.md)。

> Cloudflare 生态原生全栈 AI 助手与流式 Markdown 基础设施包。

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Runtime](https://img.shields.io/badge/runtime-Cloudflare_Workers-orange.svg)](https://workers.cloudflare.com/)
[![React](https://img.shields.io/badge/react-18%20%7C%2019-61dafb.svg)](https://react.dev/)
[![Markstream](https://img.shields.io/badge/engine-markstream--react-emerald.svg)](https://markstream.simonhe.me/)

`@milesming/ai-assistant` 是专为 Cloudflare 边缘生态设计的全栈 AI 基础设施包。它基于 100% WHATWG 标准 Web API（无 Node.js 私有依赖），上游直连 **Cloudflare AI Gateway**，下游无缝内聚集成 **Markstream** 流式渲染引擎、DeepSeek-R1 `<think>` 原生思考流折叠与 CMS 文章工作台双向回写桥梁（`WorkbenchBridge`）。

---

## 一、系统总体架构与分层设计

整个包采用经典四层微内核架构设计，各模块边界清晰，高度内聚：

```mermaid
flowchart TD
    subgraph CoreLayer ["1. Core 跨环境抽象层 (@milesming/ai-assistant/core)"]
        direction TB
        C1["types.ts: ChatMessage, StreamControlOptions, AiProvider"]
        C2["contracts.ts: ChatStreamRequest, ChatStreamResponse"]
        C3["errors.ts: AiGatewayError, AiContextError, AiRateLimitError"]
    end

    subgraph ServerLayer ["2. Server 边缘服务端 (@milesming/ai-assistant/server)"]
        direction TB
        S1["gateway.ts: CloudflareAiGatewayDriver (Universal Endpoint / Headers)"]
        S2["stream.ts: forwardAiGatewayStream (Web Standard SSE 流透传)"]
        S3["guard.ts: sanitizeHistoryMessages (Token 截断与安全守卫)"]
        S4["prompt.ts: buildSystemPrompt (技术写作、盘古之白与提示词编排)"]
    end

    subgraph ClientRendererLayer ["3. Client 客户端与流式渲染引擎 (@milesming/ai-assistant/client)"]
        direction TB
        CL1["runtime.ts: 通用请求工厂与会话状态契约"]
        CL2["theme.css: Tailwind v4 / CSS Layer (components) 隔离主题"]
        CL3["renderer/AiStreamRenderer.tsx: 基于 markstream-react 核心流式高阶组件"]
        CL4["renderer/ThinkingAccordion.tsx: DeepSeek-R1 <think> 原生流式折叠契约"]
        CL5["renderer/ArtifactActionNode.tsx: 工作台回写交互插槽 (<artifact>)"]
        CL6["renderer/codeblock-config.ts: stream-diffs 语法高亮与深浅色主题自适应"]
        CL7["renderer/useStickToBottom.ts: rAF 调度与防脱钩吸底滚动 Hook"]
        CL8["ui/QuickActionChips.tsx: 预设指令快捷胶囊条"]
    end

    subgraph AdaptersLayer ["4. Adapters 业务适配桥梁 (@milesming/ai-assistant/adapters)"]
        direction TB
        A1["workbench-bridge.ts: WorkbenchBridge (insertAtCursor, setBody, syncFrontmatter)"]
        A2["context-adapter.ts: extractArticleContext (文章切片与元数据解析)"]
    end

    CoreLayer --> ServerLayer
    CoreLayer --> ClientLayer
    ServerLayer -.-> AdaptersLayer
    ClientLayer -.-> AdaptersLayer
```

---

## 二、模块功能清单

### 1. 跨环境核心抽象 (`@milesming/ai-assistant/core`)
- **零依赖类型契约**：严格定义多轮对话消息规范（`role: 'system' | 'user' | 'assistant' | 'tool'`）、模型厂商枚举（`deepseek` / `openai` / `cloudflare`）；
- **统一领域错误模型**：
  - `AiGatewayError`：上游 HTTP 状态转换（如网关 401/429/500 精准透传）；
  - `AiForbiddenError`：权限或鉴权未通过异常；
  - `AiContextError`：Token 超限与上下文截断错误。

### 2. 边缘服务端驱动 (`@milesming/ai-assistant/server`)
- **100% Web Standards 标准 API**：
  - 完全基于 `fetch`、`Headers`、`ReadableStream`、`TransformStream`，零 Node.js 私有依赖，可稳定运行于 Cloudflare Workers (workerd)、Node 18+ 与 Bun；
- **Cloudflare AI Gateway 原生集成 (`CloudflareAiGatewayDriver`)**：
  - 自动拼装 Universal Endpoint；
  - 动态携带网关控制头：`cf-aig-authorization`（网关凭据）、`cf-aig-cache-ttl`（边缘缓存）、`cf-aig-collect-log`（私有草稿跳过审计日志）；
  - 托管密钥（Managed Keys）自动避让机制：若网关已配置托管密钥，自动避免发送空 Authorization 破坏网关鉴权；
- **安全守卫与滑动窗口截断 (`guard.ts`)**：
  - 上下文滑动窗口截断：默认保留最近 12 条历史消息，总字数限制在 6000 字符内，防护 Prompt 注入与 Token 预算溢出；
- **系统提示词与文风编排 (`prompt.ts`)**：
  - 内置汉英留白（盘古之白）规范、客观严谨的技术语调编排，支持动态注入文章上下文切片。

### 3. 客户端与 Markstream 流式渲染引擎 (`@milesming/ai-assistant/client`)
- **核心高阶组件 (`AiStreamRenderer`)**：
  - 深度封装 `markstream-react` 的 `MarkdownRender`；
  - 自动启用 `mode="chat"`（平滑 Backlog Pacing 调速、maxLiveNodes=0、关闭 fade）；
  - 开启 `viewportPriority={true}`（文字流式优先，延迟视口外图表/重节点计算，保证 60 FPS 稳定帧率）；
  - 原子代码围栏提交（未闭合反引号自动原子暂存，彻底根除半开语法吞并页面的视觉闪烁）；
- **DeepSeek-R1 `<think>` 原生流式折叠 (`ThinkingAccordion`)**：
  - 采用官方 `defineStreamingComponents` 标准契约，自动接收 `node.loading` 状态机；
  - 流式生成中展示旋转 Loader 与折叠卡片，流结束自动切换为已完成态；
- **代码块语法高亮与主题切换 (`codeblock-config`)**：
  - 支持 `stream-diffs`，自动根据 `isDark` 映射深浅主题对 `[pierre-dark, pierre-light]`；
  - 原生提供代码一键复制与复制状态反馈；
- **智能防脱钩吸底滚动 Hook (`useStickToBottom`)**：
  - 监听用户手动上滑并自动脱钩，停止抢夺用户阅读视口；滑回底端自动恢复吸附，并通过 `requestAnimationFrame` 合并每帧最多一次写入；
- **样式隔离与 Tailwind v4 适配 (`theme.css`)**：
  - 挂载于 `@layer(components)`，通过 `[data-custom-id="chat"]` 作用域实现 CSS 变量穿透与深色毛玻璃（Liquid Glass）视觉体系。

### 4. 业务适配器与工作台桥梁 (`@milesming/ai-assistant/adapters`)
- **富文本回写协议 (`WorkbenchBridge`)**：
  - 仅依赖最小接口契约（`getCurrentBody`、`setBody`、`insertAtCursor`、`syncFrontmatter`）；
  - 解耦支持任何 React 编辑器（如 Pageel 文章工作台 `PostDetailView`），AI 输出中的 `<artifact>` 标签可一键触发展开、光标插入与正文覆写；
- **文章切片与 Frontmatter 解析 (`context-adapter`)**：
  - 毫秒级提取文章元数据（标题、描述、标签、Slug），裁剪前 3000 字正文作为 AI 任务的上下文背景。

---

## 三、依赖与运行环境矩阵

| 依赖类别 | 依赖名称 | 版本约束 | 说明 |
| :--- | :--- | :--- | :--- |
| **Peer 依赖** | `react` | `>=18.0.0` | 客户端渲染所需 |
| **Peer 依赖** | `react-dom` | `>=18.0.0` | 客户端渲染所需 |
| **Peer 依赖** | `markstream-react` | `>=2.0.0` | 核心流式渲染引擎 (官方推荐) |
| **可选 Peer** | `stream-diffs` | `>=1.0.0` | 代码块语法高亮与 Diff 对比 |
| **可选 Peer** | `katex` | `>=0.16.0` | 数学公式渲染支持 |
| **可选 Peer** | `mermaid` | `>=11.0.0` | 流程图与时序图渲染支持 |
| **运行依赖** | *无私有依赖* | - | 服务端 100% 运行于 Cloudflare Workers / Web Standards |

---

## 四、快速上手与使用示例

### 1. 服务端 Edge 路由调用 (Cloudflare Workers / Astro)

```typescript
import {
  CloudflareAiGatewayDriver,
  forwardAiGatewayStream,
  sanitizeHistoryMessages,
  buildSystemPrompt,
} from '@milesming/ai-assistant/server';

export async function handleAiChat(request: Request, env: any) {
  const { messages: rawMessages, model = 'deepseek-flash', provider = 'deepseek' } = await request.json();

  // 1. 安全过滤与历史截断
  const messages = sanitizeHistoryMessages(rawMessages, 12, 6000);
  const systemPrompt = buildSystemPrompt();

  // 2. 初始化网关驱动
  const gateway = new CloudflareAiGatewayDriver({
    accountId: env.CF_AI_GATEWAY_ACCOUNT_TAG,
    gatewayId: env.CF_AI_GATEWAY_ID,
    apiToken: env.AI_GATEWAY_TOKEN,
    defaultProvider: provider,
  });

  // 3. 流式转发 SSE 响应
  return await forwardAiGatewayStream({
    gateway,
    apiKey: env.DEEPSEEK_API_KEY || '',
    model,
    messages,
    systemPrompt,
    provider,
    options: {
      skipCache: true,
      skipLogging: true, // 保护私有创作不记录网关日志
    },
    signal: request.signal,
  });
}
```

### 2. 客户端 React 界面装配 (`AiStreamRenderer`)

```tsx
import { AiStreamRenderer, useStickToBottom } from '@milesming/ai-assistant/client';
import '@milesming/ai-assistant/theme.css';
import { useRef } from 'react';

export function ChatView({ messages, isStreaming, isDark }: any) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { handleScroll } = useStickToBottom(scrollRef);

  return (
    <div ref={scrollRef} onScroll={handleScroll} className="h-full overflow-y-auto">
      {messages.map((message: any, index: number) => {
        const isLastAssistant = message.role === 'assistant' && index === messages.length - 1;

        return (
          <div key={message.id} className="p-4">
            {message.role === 'user' ? (
              <div className="bg-primary text-primary-foreground p-3 rounded-xl">{message.content}</div>
            ) : (
              <AiStreamRenderer
                content={message.content}
                isStreaming={isStreaming && isLastAssistant}
                isDone={!isStreaming || !isLastAssistant}
                isDark={isDark}
                onCopyCode={(code) => console.log('代码已复制:', code)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
```

---

## 五、发布与维护

本包作为独立的 npm 模块进行版本维护。详细的语义化发版步骤、npm 凭据配置、发布前检查清单与 CI/CD 自动化流水线详见：

👉 **[发布与维护指南 (PUBLISHING.md)](./PUBLISHING.md)**

---

## 六、开源协议

[Apache License 2.0](LICENSE) © [Miles Ming](https://imiles.me)
