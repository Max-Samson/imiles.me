import type { Locale } from '@/lib/i18n';

export interface ProjectContributionSection {
  title: string;
  entries: {
    title: string;
    description: string;
    links: { label: string; href: string }[];
  }[];
}

const rome = 'https://github.com/rome-os/rome/pull/';
const dsh = 'https://github.com/Max-Samson/dsh-usage-chart/';

const romeContributions = {
  en: {
    title: 'Merged contributions',
    entries: [
      {
        title: 'Attachment previews in chat',
        description:
          'I added image thumbnails with a zoomable preview and compact previews of text files, so users can confirm what they are about to send. Numbered cards preserve the order of attachments.',
        links: [{ label: 'Attachment previews #663', href: `${rome}663` }],
      },
      {
        title: 'New-chat draft recovery',
        description:
          'I added recovery for unsent text and selected context after navigation or reload. Review narrowed the implementation to one validated sessionStorage record. The final change covers failed sends before session creation and clears stale drafts when users sign out.',
        links: [{ label: 'Draft recovery #1034', href: `${rome}1034` }],
      },
      {
        title: 'Mermaid exports and Workflow Studio',
        description:
          'I fixed Mermaid SVG and PNG exports and moved the format picker out of clipped chat cards, with keyboard navigation. I also migrated the Workflow Studio launcher to Rome’s shared UI components and associated the form label with its input.',
        links: [
          { label: 'Mermaid exports #521', href: `${rome}521` },
          { label: 'Workflow Studio #909', href: `${rome}909` },
        ],
      },
    ],
  },
  zh: {
    title: '已合并的开发贡献',
    entries: [
      {
        title: '聊天附件预览',
        description:
          '我为聊天输入框加入了可放大的图片缩略图和文本文件预览，用户可以在发送前确认附件内容。卡片按发送顺序编号。',
        links: [{ label: '附件预览 #663', href: `${rome}663` }],
      },
      {
        title: '新会话草稿恢复',
        description:
          '我实现了切页或刷新后恢复未发送的文字和已选上下文。评审后，方案收敛为一条经过校验的 sessionStorage 记录，并处理了创建会话前发送失败、退出登录后清除旧草稿等情况。',
        links: [{ label: '草稿恢复 #1034', href: `${rome}1034` }],
      },
      {
        title: 'Mermaid 导出与 Workflow Studio',
        description:
          '我修复了 Mermaid 的 SVG 和 PNG 导出，并解决聊天卡片裁切下载菜单的问题，支持键盘选取格式。另外，我把 Workflow Studio 启动页迁移到 Rome 的共享 UI 组件，补全表单标签关联。',
        links: [
          { label: 'Mermaid 导出 #521', href: `${rome}521` },
          { label: 'Workflow Studio #909', href: `${rome}909` },
        ],
      },
    ],
  },
};

const dshContributions = {
  en: {
    title: 'Maintenance and community contributions',
    entries: [
      {
        title: 'Consistent cost estimates',
        description:
          'I aligned the pricing and currency rules behind the live indicator, session history, and per-turn badges. The release adds regression tests for currency changes and marks estimates with unpriced turns as lower bounds.',
        links: [
          { label: 'Pricing consistency #21', href: `${dsh}pull/21` },
          { label: 'Release v1.1.9', href: `${dsh}releases/tag/v1.1.9` },
        ],
      },
      {
        title: 'Per-turn totals and DSH compatibility',
        description:
          'rezon-aki made the session total add up each turn at its own model price and billing period. ChthoIly added DSH 0.2.x compatibility while retaining support for 0.1.x.',
        links: [
          { label: 'Per-turn totals by rezon-aki #15', href: `${dsh}pull/15` },
          { label: 'DSH 0.2.x by ChthoIly #19', href: `${dsh}pull/19` },
        ],
      },
    ],
  },
  zh: {
    title: '维护与社区贡献',
    entries: [
      {
        title: '统一成本估算口径',
        description:
          '我统一了实时指示器、会话历史面板和逐轮徽标背后的计价与币种规则，并补上币种切换的回归测试。遇到未定价轮次时，界面会将可计算的总额标为下限。',
        links: [
          { label: '计价一致性 #21', href: `${dsh}pull/21` },
          { label: 'v1.1.9 发布记录', href: `${dsh}releases/tag/v1.1.9` },
        ],
      },
      {
        title: '逐轮汇总与 DSH 版本兼容',
        description:
          'rezon-aki 让会话总额按每轮实际使用的模型和计价时段累加。ChthoIly 补充了 DSH 0.2.x 兼容支持，同时保留对 0.1.x 的支持。',
        links: [
          { label: 'rezon-aki 的逐轮汇总 #15', href: `${dsh}pull/15` },
          { label: 'ChthoIly 的 DSH 0.2.x 适配 #19', href: `${dsh}pull/19` },
        ],
      },
    ],
  },
};

export const projectContributions: Partial<
  Record<string, Record<Locale, ProjectContributionSection>>
> = {
  rome: romeContributions,
  'dsh-usage-chart': dshContributions,
};
