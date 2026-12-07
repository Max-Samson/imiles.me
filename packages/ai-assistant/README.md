# `@milesming/ai-assistant`

主站 AI 助手的内部基础设施模块，当前通过 pnpm workspace 直接供 `imiles.me` 使用。它按 SDK 的方向组织代码，但目前**不是已发布的 npm SDK**：不产出独立构建目录，也不承诺外部项目的兼容性。

当前目标是让客户端渲染、共享协议和通用服务端转发逻辑有清楚边界，同时由宿主应用保留业务决策。等有第二个真实项目接入并验证公共接口后，再评估构建、版本管理和 npm 分发。

## 架构定位

这是主站模块化单体中的一个内部能力包，不是单独部署的服务。请求仍经由宿主应用的 API 路由，并在同一服务端运行时中调用本包的工具。

封装按运行环境分层：`core` 提供无 UI 的共享契约；`client` 是基于 React 的 UI 绑定；`server` 使用 Web 标准 API，不绑定具体 Web 框架；`adapters` 用窄接口连接宿主能力。这里的框架无关指服务端和宿主接入契约不依赖某个框架，并不表示 React UI 可以脱离 React 使用。

```mermaid
flowchart LR
  subgraph Package["@milesming/ai-assistant workspace 包"]
    Core["core：类型、契约、错误"]
    Client["client：React 渲染与交互原语"]
    Server["server：消息净化、Gateway 转发"]
    Adapters["adapters：可选宿主集成接口"]
  end

  AdminUI["宿主管理后台 UI"] --> Client
  AdminUI -->|"HTTP + SSE"| HostAPI["宿主 API / 业务编排"]
  HostAPI --> Core
  HostAPI --> Server
  Server --> Gateway["Cloudflare AI Gateway"]
  Gateway --> Model["上游模型"]
  Client -. 可选目标接口 .-> Adapters
```

### 职责边界

**本包提供：**

- 跨客户端和服务端使用的消息类型、请求契约与错误类型。
- Cloudflare AI Gateway 的端点和请求头构造，以及 Web 标准 `fetch` / `Response` 流式转发。
- 对话历史净化工具。
- 基于 `markstream-react` 的 Markdown 流式渲染器、思考块和吸底滚动 Hook。
- 可选的编辑器目标接口，供宿主集成 AI 产物回写。

**宿主应用负责：**

- 用户身份认证、权限策略、同源/CSRF 策略和 API 路由。
- 模型目录、模型授权、密钥来源和模型选择策略。
- 系统提示词、业务上下文、数据读取与持久化。
- 页面布局、聊天会话体验、产品文案以及编辑器状态管理。

不要把宿主的管理员身份、CMS 数据结构或博客写作提示词迁入通用包。服务端密钥必须留在宿主服务端，不传给客户端。

## 当前导出入口

导出映射定义在 [`package.json`](./package.json)。

| 导入路径 | 内容 |
| --- | --- |
| `@milesming/ai-assistant/core` | 消息、模型与流事件类型；写作任务契约；领域错误 |
| `@milesming/ai-assistant/server` | Cloudflare Gateway Driver、SSE 转发、历史消息净化 |
| `@milesming/ai-assistant/client` | `AiStreamRenderer`、`useStickToBottom`、快捷操作组件及客户端辅助类型 |
| `@milesming/ai-assistant/adapters` | `WorkbenchBridge` 与编辑器目标契约 |
| `@milesming/ai-assistant/theme.css` | 渲染器样式变量 |

这些是当前 workspace 的源码入口，不代表已经稳定的外部 SDK API。新增或调整导出时，应先确认它是通用能力，且没有泄漏宿主业务细节。

## 当前实际接入状态

聊天功能的主要链路如下：

1. 宿主管理后台维护聊天状态，并向宿主 API 发送消息、模型 ID 和 provider。
2. 宿主 API 执行同源与管理员校验，验证模型白名单并构建系统提示词。
3. 宿主 API 调用本包净化历史消息，并通过 Gateway Driver 转发请求。
4. SSE 响应回到宿主前端；宿主解析流并更新消息，渲染器负责 Markdown、代码块和思考块显示。

相关业务入口位于 `src/components/admin/ai-assistant` 和 `src/server/admin/ai`。包中目前**已接入主聊天链路**的主要能力是 `AiStreamRenderer`、`useStickToBottom`、`sanitizeHistoryMessages`、`CloudflareAiGatewayDriver` 和 `forwardAiGatewayStream`。

### 已定义但尚未进入主聊天链路的能力

- `buildAssistantTransportConfig`：包内传输配置辅助函数；当前宿主聊天请求在 `src/components/admin/ai-assistant/stream-chat.ts` 中自行实现。
- `QuickActionChips`：可复用快捷操作 UI；当前主聊天界面使用宿主自己的预设入口。
- `AiStreamRenderer` 的 `workbenchTarget` 支持预留的 `<artifact>` 节点。当前 CMS 回写由答复下方的操作按钮触发。
- `assertAdminCapability`：包内通用权限断言；当前路由使用宿主的 `authorizeAdmin`，因此它不是实际鉴权路径。

这些能力目前属于可选原语或预留扩展。对外描述和架构图不应把它们写成已经完成的端到端功能。后续应在确认真实使用场景后接入、收敛或删除。

## 在宿主中的使用方式

客户端组件可以直接使用流式渲染器：

```tsx
import { AiStreamRenderer } from '@milesming/ai-assistant/client';
import '@milesming/ai-assistant/theme.css';

<AiStreamRenderer
  content={assistantText}
  isStreaming={isStreaming}
  isDone={!isStreaming}
  isDark={isDark}
/>
```

服务端路由保留宿主业务校验，再调用本包的通用转发能力：

```ts
import {
  CloudflareAiGatewayDriver,
  forwardAiGatewayStream,
  sanitizeHistoryMessages,
} from '@milesming/ai-assistant/server';

// 先在宿主 API 中完成身份、权限、请求和模型校验，再组装以下参数。
const messages = sanitizeHistoryMessages(rawMessages, 12, 6000);
const gateway = new CloudflareAiGatewayDriver({ accountId, gatewayId, apiToken });

return forwardAiGatewayStream({
  gateway,
  apiKey,
  model,
  messages,
  systemPrompt,
  provider,
  options: { skipCache: true, skipLogging: true },
  signal: request.signal,
});
```

## 样式与运行时约定

- 客户端样式使用宿主的 Tailwind CSS v4 和设计 token。本站通过 `src/styles/global.css` 扫描本包源码，并在管理后台组件中导入 `theme.css`。
- React 和 React DOM 是 peer dependencies；本包不应在客户端 bundle 中引入第二份 React。
- 服务端转发使用 Web 标准 API（`fetch`、`Headers`、`ReadableStream`、`Response`），不依赖 Node.js 专属 API。宿主仍需验证其部署平台允许对目标 Gateway 发起网络请求并支持响应流。
- 当前 SSE 内容遵循上游 OpenAI Chat Completions 风格的数据块；本包负责透传，宿主客户端负责解析并更新自己的状态。
- 本包不包含任何 Web 框架专用适配层。宿主只需提供 React 客户端渲染环境、HTTP 请求入口和 CSS 构建配置；服务端能力通过标准 Web API 接入。当前 workspace 源码入口尚未对外承诺兼容性。

## Workspace 开发

根目录通过 pnpm workspace 和 `workspace:*` 依赖直接引用本包。导出指向 TypeScript 源码，适用于当前仓库的工具链；包目录没有独立构建、打包或发布脚本。

日常修改应保持以下依赖方向：

```text
core       ← client
core       ← server
adapters   ← client renderer（可选集成）
host app   → core / client / server / adapters
```

`core` 保持轻量并避免框架依赖。`client` 和 `server` 不互相导入。宿主业务依赖本包，而本包不依赖 `src/` 中的站点模块。

## 面向未来的 SDK 演进

当前阶段是 **workspace 内的 SDK 形态探索**，不是 npm 发布阶段。

有第二个真实消费者时，再根据接入反馈完成以下工作：

1. 固化请求、流事件、错误和配置的公共契约，删除或调整不稳定的实验性导出。
2. 验证 React 客户端渲染、样式导入、流式请求和 Web 标准服务端接口在消费者构建环境中的兼容性；不为单一框架增加专用入口。
3. 将 Cloudflare Gateway 实现保持为可选 provider adapter，避免它成为 core 或客户端的隐式前提。
4. 提供独立构建产物、类型声明、明确的 `exports`/样式入口、接入文档和兼容性策略。
5. 再决定通过 npm 私有仓库或公开 npm 分发，并采用语义化版本管理。

在此之前，保持 workspace 直连源码即可；不要为尚未出现的消费者提前增加框架专用适配层、发布流程或过度通用的 provider 抽象。

## 许可证

仓库代码采用 Apache License 2.0。当前 workspace 配置为私有，外部使用和 npm 发布均未开放。


## CMS 写作

在 `/admin/edit` 打开文章后，具有 `admin:write` 权限的管理员可以使用「AI 写作」。面板支持扩充提纲、续写、润色以及提炼 SEO 和标签，也可以输入自己的要求。每个预设开启一项新的写作任务，输入框可以追问当前任务。关闭面板会结束正在运行的请求。

- 在源码模式定位光标或选中文字后打开面板，可以在原位置插入。正文发生变化或没有有效源码位置时，提供追加到正文的操作。可视化编辑器中的选中文字可作为生成参考。
- 覆写正文需要确认。提炼 SEO 后可应用标题、摘要、标签，以及博客专属的分享文案。既有标签会合并保留。
- 应用后的内容进入 Pageel 当前编辑状态。使用「保存草稿」写入 D1，并使用现有修订记录与离开保护。通过 CMS 原有的发布入口可以发布已校验的内容。
- 写作对话驻留在当前面板。正文参考最多 4000 字符，选中内容最多 2000 字符，不写入后台对话的浏览器会话缓存。

## 上线与验收

项目通过 `workspace:*` 引用本包，由站点构建直接打包。两个 AI API 分别需要 `admin:read` 和 `admin:write`。同源用户和授权的机器身份走现有 Cloudflare Access 配置。后台每个身份每分钟最多 20 次 AI 请求，Cloudflare 边缘限流是近似额度。

后台「控制面板 → 全站云基础设施配置」的 Cloudflare AI Gateway 卡片显示生效的网关 ID、模型、Worker 凭据状态和限流绑定。卡片从 Worker 读取配置。显示「由网关侧处理」时，可以通过卡片的控制台入口检查 DeepSeek 托管凭据。「连通性未验证」表示当前还需要通过 AI 助手实际发送一条消息来确认调用。

1. 在 Worker 配置网关账号和实例标识。需要认证的网关配置 `AI_GATEWAY_TOKEN`。DeepSeek 使用网关托管密钥，或配置 Worker 的 `DEEPSEEK_API_KEY`。两个模型 ID 为 `deepseek-flash` 与 `deepseek-v4-pro`。
2. 确认后台请求跳过 AI Gateway 缓存和日志采集。若网关配置了独立 Logpush 导出，另行核实私有文稿的导出策略，因为 Cloudflare 的采集标头与 Logpush 设置分别生效。参阅 [AI Gateway 日志说明](https://developers.cloudflare.com/ai-gateway/observability/logging/)。
3. 执行 `pnpm lint`、`pnpm format:check`、`pnpm check`、`pnpm check:server`、`pnpm test:server`、`pnpm test:boundaries`、`pnpm build` 和 `pnpm perf:budget`。按 [站点发布流程](../../docs/cloudflare-release.md) 从已提交的构建产物发布。AI 功能复用现有 D1 草稿和修订表。
4. 在发布环境确认匿名 API 请求被拦截。登录后台后分别测试 Flash 和 Pro、停止与重试、Markdown 代码块和对话导出。用一篇测试草稿验证生成、插入、覆写确认、SEO 属性应用、保存和重新打开。公开 Playground 的四个示例使用演示数据。
