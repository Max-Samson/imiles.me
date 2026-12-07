# @milesming/ai-assistant 发布与维护指南

本文档记录未来的 npm 独立发布流程。当前包使用 `private: true`，由本站通过 `workspace:*` 消费。站点部署使用现有 Cloudflare 流程，详见 [上线说明](../../packages/ai-assistant/README.md#上线与验收)。对外发布前需要单独收口包的产物、依赖和消费者兼容性。

---

## 1. 准备工作与凭据前置条件

1. **npm Scope 权限**：
   - 确保当前账号具备 `@milesming` 组织或个人 Scope 的发布权限。
   - 若首次使用该 Scope 发布，包名必须显式指定公开发布级别：`--access public`。
2. **本地环境登录与双因素认证 (2FA)**：
   ```bash
   # 检查当前登录用户
   npm whoami

   # 若未登录，执行登录
   npm login
   ```
3. **包依赖环境**：
   - Node.js `>= 18.20.0`
   - pnpm `>= 9.0.0`

---

## 2. 发布前检查清单 (Pre-flight Checklist)

在每次发版前，必须在项目根目录按顺序执行以下质量门禁，确保无类型错误、无测试回归且包体积健康：

```bash
# 1. 运行服务端与基础设施单元测试
node --import tsx --test tests/server/ai-assistant-infrastructure.test.ts tests/server/admin-ai-chat.test.ts

# 2. 执行 Biome 代码规范与格式化检查
pnpm exec biome check packages/ai-assistant/

# 3. 运行本地打包干跑验证 (Dry Run，检查产物结构与包含文件)
cd packages/ai-assistant && pnpm pack --dry-run
```

### 包体积与文件包含策略
检查 `pnpm pack --dry-run` 的输出，确保仅包含：
- `package.json`
- `README.md`
- `LICENSE`
- `src/` 源码（或经过编译的 `dist/` 产物）
- `src/client/theme.css`
禁止包含 `.env`、临时测试脚本或开发缓存。

---

## 3. 手动发布步骤 (Manual Release Flow)

### Step 1: 升级版本号 (遵循 SemVer 语义化规范)
根据变更范围更新 `packages/ai-assistant/package.json` 中的 `version`：
- **补丁更新 (Patch)**：Bug 修复、样式微调、文档补充（如 `0.1.0` $\rightarrow$ `0.1.1`）
- **功能特性 (Minor)**：新增模型驱动、新增自定义组件（如 `0.1.0` $\rightarrow$ `0.2.0`）
- **重大变更 (Major)**：破坏性 API 调整、接口契约变更（如 `0.1.0` $\rightarrow$ `1.0.0`）

可以通过命令行自动升级：
```bash
# 在 packages/ai-assistant 目录下执行：
pnpm version patch
# 或
pnpm version minor
```

### Step 2: 正式发布至 npm Registry
在包目录下（或通过 pnpm filter）执行发布：

```bash
# 从仓库根目录发布：
pnpm --filter @milesming/ai-assistant publish --access public

# 或直接在 packages/ai-assistant 目录下执行：
cd packages/ai-assistant
npm publish --access public
```

### Step 3: 提交 Git 版本标签
发布成功后，在 Git 中记录对应的发布 Tag 并推送至 GitHub：

```bash
git add packages/ai-assistant/package.json
git commit -m "chore(ai-assistant): release v0.1.0"
git tag v0.1.0
git push origin main --tags
```

---

## 4. Monorepo 内部联动与外部消费

### 4.1 在本站 (imiles.me) 内部的调试模式
本站主工程通过根目录 `tsconfig.json` 的 `paths` 直接映射至源码：
```json
"paths": {
  "@milesming/ai-assistant": ["./packages/ai-assistant/src/index.ts"],
  "@milesming/ai-assistant/*": ["./packages/ai-assistant/src/*"]
}
```
**收益**：在主项目中修改包内代码实时生效（热更新），无需每次先 `build` 或发布再测试。

### 4.2 外部独立项目的消费方式
在外部 Astro、Next.js 或 Vite 项目中：
```bash
# 安装基础核心包
pnpm add @milesming/ai-assistant markstream-react

# 可选：安装语法高亮
pnpm add stream-diffs
```

在外部项目中直接引用：
```typescript
import { AiStreamRenderer } from '@milesming/ai-assistant/client';
import '@milesming/ai-assistant/theme.css';
```

---

## 5. GitHub Actions 自动化发布流水线示例

若后续需要通过 GitHub Actions 实现打 Tag 自动发布，可在 `.github/workflows/publish-ai-assistant.yml` 配置：

```yaml
name: Publish @milesming/ai-assistant to npm

on:
  push:
    tags:
      - 'v*.*.*'

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js & pnpm
        uses: pnpm/action-setup@v4
        with:
          version: 9

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
          registry-url: 'https://registry.npmjs.org'

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Run verification tests
        run: node --import tsx --test tests/server/ai-assistant-infrastructure.test.ts

      - name: Publish to npm
        run: pnpm --filter @milesming/ai-assistant publish --access public --no-git-checks
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

---

## 6. 版本弃用与紧急回滚 (Deprecation & Rollback)

若某版本发布后发现致命安全隐患或紧急缺陷：
```bash
# 标记特定版本为已弃用并附带修复建议
npm deprecate @milesming/ai-assistant@0.1.1 "此版本存在网关鉴权缺陷，请升级至 0.1.2 或回退至 0.1.0"

# （如在发布 72 小时以内且无外部广泛依赖）紧急撤回：
npm unpublish @milesming/ai-assistant@0.1.1
```
