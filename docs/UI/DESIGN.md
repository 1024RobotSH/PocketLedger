---
version: 1.0.0
name: 简账 Pocket Ledger
description: 轻松友好的现代 iOS 极简记账工具；本地优先、数据准确、表情化元素辅助表达但不喧宾夺主；iPhone 390×844 为首要画布
colors:
  primary: "#16A34A"
  primary-dark: "#22C55E"
  on-primary: "#FFFFFF"
  on-primary-dark: "#08160D"
  income: "#16A34A"
  expense: "#DC2626"
  expense-dark: "#F87171"
  wechat: "#15803D"
  wechat-dark: "#4ADE80"
  zhihu: "#2563EB"
  zhihu-dark: "#60A5FA"
  other: "#6B7280"
  other-dark: "#9CA3AF"
  ink: "#1C1C1E"
  ink-dark: "#F5F5F7"
  ink-2: "#6B7280"
  ink-2-dark: "#9CA3AF"
  canvas: "#F5F5F7"
  canvas-dark: "#111113"
  surface: "#FFFFFF"
  surface-dark: "#1C1C1E"
  line: "#E5E7EB"
  line-dark: "#38383A"
  tint-green: "#DCFCE7"
  tint-green-dark: "#14361F"
  tint-red: "#FEE2E2"
  tint-red-dark: "#3B1616"
  tint-blue: "#DBEAFE"
  tint-blue-dark: "#152640"
  warning-bg: "#FEF3C7"
  warning-bg-dark: "#3A2E10"
  warning-ink: "#92400E"
  warning-ink-dark: "#FCD34D"
  stage: "#EEF0F3"
typography:
  amount-hero:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 44px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -1.5px
  balance:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 34px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -1px
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 26px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: -0.6px
  title-sub:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.3px
  section:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0px
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0px
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0px
  micro:
    fontFamily: "-apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0px
rounded:
  none: 0px
  sm: 12px
  md: 14px
  lg: 18px
  card: 22px
  pill: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  section: 24px
  block: 44px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.card}"
    padding: 16px 20px
    shadow: "0 6px 16px rgba(22,163,74,.28)"
    pressed: "transform: scale(0.97)"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: 18px 20px
    shadow: "0 2px 10px rgba(0,0,0,.035)"
  card-tight:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: 14px 16px
  summary:
    background: "linear-gradient(135deg, {colors.primary}, {colors.primary-dark})"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.card}"
    padding: 20px 22px
    shadow: "0 8px 20px rgba(22,163,74,.22)"
  list-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    dividerColor: "{colors.line}"
    padding: 14px 2px
    rounded: "{rounded.none}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    borderColor: "{colors.line}"
    rounded: "{rounded.pill}"
    padding: 7px 13px
    typography: "{typography.caption}"
  chip-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    borderColor: "{colors.primary}"
  tab-bar:
    backgroundColor: "{colors.surface}"
    borderTopColor: "{colors.line}"
    height: 78px
  tab-active:
    textColor: "{colors.primary}"
  amount-income:
    textColor: "{colors.income}"
    fontVariantNumeric: "tabular-nums"
    prefix: "+"
  amount-expense:
    textColor: "{colors.expense}"
    fontVariantNumeric: "tabular-nums"
    prefix: "-"
  notice:
    backgroundColor: "{colors.tint-green}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    typography: "{typography.caption}"
  warning:
    backgroundColor: "{colors.warning-bg}"
    textColor: "{colors.warning-ink}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    typography: "{typography.caption}"
  switch:
    trackOff: "{colors.line}"
    trackOn: "{colors.primary}"
    thumb: "{colors.surface}"
    width: 44px
    height: 26px
  icon-tile:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.md}"
    size: 40px
---

# 简账 Pocket Ledger · 设计系统

本文件由 `简账-UI设计稿.html`（V1.3，16 屏）提炼，与 `简帐产品需求PRD.md` V1.3 保持一致。AI 编码代理读这一份即可产出视觉一致的界面。**规则：颜色与字体一律走上面 YAML 令牌引用，正文与代码禁止散写十六进制。**

---

## 1. Visual Theme & Atmosphere（视觉基调）

**轻松友好的现代 iOS 极简**。核心是"让记账变轻"——信息密度适中、留白充分、圆润无攻击性。

设计关键词：

- **简洁**：一屏一个主任务，不做功能堆砌。
- **清晰**：金额是绝对主角，字号与字重拉开层级。
- **轻松**：圆润元素 + emoji + 轻快文案，但不卡通、不幼稚。
- **克制**：表情化元素只做辅助，关闭后界面依然完整专业。

设计哲学：**数据准确性是底线，情绪价值是加分项**。任何"有趣"都不能牺牲数字的可读性与可追溯性。

## 2. Color Palette & Roles（色彩与角色）

| 语义令牌 | 浅色 | 深色 | 功能角色 |
|---|---|---|---|
| `{colors.primary}` | `#16A34A` | `#22C55E` | 主交互色：主按钮、选中态、焦点环、Tab 激活 |
| `{colors.income}` | `#16A34A` | `#22C55E` | 收入金额、收入相关语义 |
| `{colors.expense}` | `#DC2626` | `#F87171` | 支出金额、支出相关语义 |
| `{colors.wechat}` | `#15803D` | `#4ADE80` | 公众号渠道专属色，全页面统一 |
| `{colors.zhihu}` | `#2563EB` | `#60A5FA` | 知乎渠道专属色，全页面统一 |
| `{colors.other}` | `#6B7280` | `#9CA3AF` | 其他收入渠道、次要数据系列 |
| `{colors.ink}` | `#1C1C1E` | `#F5F5F7` | 标题与正文墨色 |
| `{colors.ink-2}` | `#6B7280` | `#9CA3AF` | 次要文字、辅助说明 |
| `{colors.canvas}` | `#F5F5F7` | `#111113` | 主画布背景 |
| `{colors.surface}` | `#FFFFFF` | `#1C1C1E` | 卡片、导航、弹层表面 |
| `{colors.line}` | `#E5E7EB` | `#38383A` | 分隔线、未选中开关轨道 |
| `{colors.tint-green}` | `#DCFCE7` | `#14361F` | 正向提示底、选中分类底 |
| `{colors.tint-red}` | `#FEE2E2` | `#3B1616` | 负向提示底 |
| `{colors.tint-blue}` | `#DBEAFE` | `#152640` | 信息类入口底 |
| `{colors.warning-bg}` / `{colors.warning-ink}` | `#FEF3C7` / `#92400E` | `#3A2E10` / `#FCD34D` | 备份提醒、危险操作提示 |

**色彩纪律**：

- 单一强调色优先——只有绿色是交互主色；红/蓝/灰是**语义色**，不是装饰色。
- 收入绿、支出红是硬规则，任何页面不得互换。
- 公众号绿、知乎蓝在所有统计页面含义一致，禁止一个页面换色。
- 金额必须带符号：收入 `+`、支出 `-`，颜色与符号双重编码（兼顾色觉障碍）。
- 图表数据系列必须引用令牌，**禁止写死十六进制**——否则深色模式下图表不会跟随切换。

## 3. Typography Rules（字体规则）

系统字体栈：`-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif`。专有字体无需外链；非 Apple 平台用 `Inter` 近似替代。

| 层级令牌 | 字号 / 字重 | 用途 |
|---|---|---|
| `{typography.amount-hero}` | 44px / 800 | 记账面板金额输入 |
| `{typography.balance}` | 34px / 800 | 首页本月结余大数 |
| `{typography.title}` | 26px / 800 | 首页月份标题 |
| `{typography.title-sub}` | 22px / 700 | 二级页面标题 |
| `{typography.section}` | 19px / 700 | 设计稿分组标题、区块标题 |
| `{typography.body}` | 14px / 600 | 账单名称、列表主文字、按钮 |
| `{typography.caption}` | 12px / 500 | 日期、次要信息、提示文案 |
| `{typography.micro}` | 11px / 400 | 脚注、编辑限制说明 |

**纪律**：金额数字统一 `font-variant-numeric: tabular-nums`，保证列表纵向对齐；层级只用上表 8 档，不写中间字号。

## 4. Component Stylings（组件与状态）

组件定义见 YAML `components` 区。关键约定：

- **按钮**：`button-primary` 默认态绿底白字，按下态统一 `transform: scale(0.97)`；不文档化 hover（触屏产品无 hover）。
- **卡片**：`card` 用于内容区块，`card-tight` 用于紧凑列表；圆角只用 `{rounded.card}`。
- **结余卡**：`summary` 绿渐变 + 白字，深色模式渐变改为深绿（`{colors.primary}` → `{colors.primary-dark}` 令牌自动跟随）。
- **列表行**：`list-row` 底部 1px 分隔线用 `{colors.line}`，最后一行无分隔线。
- **筛选标签**：`chip` 未选中灰底灰字，`chip-active` 绿底白字。
- **底部导航**：`tab-bar` 高 78px（含 Home Indicator 区），激活项 `tab-active` 用主色 + 加粗。
- **金额**：`amount-income` / `amount-expense` 颜色 + 符号双编码，均用等宽数字。
- **提示条**：`notice`（正向，绿底绿字）与 `warning`（警示，黄底棕字）成对存在；警示条禁止使用 emoji。
- **开关**：`switch` 44×26px，关闭 `{colors.line}`、开启 `{colors.primary}`。

## 5. Layout Principles（布局原则）

- **画布**：iPhone 390×844 为首要基准；安全区顶部状态栏 50px、底部导航 78px。
- **横向内边距**：屏幕内容区左右各 20px。
- **间距刻度**：8px 基准——`xs 4 / sm 8 / md 12 / lg 16 / xl 20 / section 24 / block 44`。结构布局只用 8/12/16/20/24，微调才用 4。
- **圆角分级**：`none 0 / sm 12 / md 14 / lg 18 / card 22 / pill 9999`。组件只从这六档选，禁止写 15px、17px 之类中间值。
- **留白哲学**：卡片之间 `spacing.md`，区块之间 `spacing.block`；宁可多留白，不做满屏信息。

## 6. Depth & Elevation（层级与阴影）

只用两档阴影，禁止更深的多层投影：

| 层级 | 阴影 | 用途 |
|---|---|---|
| 基础表面 | `0 2px 10px rgba(0,0,0,.035)` | 普通卡片 |
| 浮起元素 | `0 6px 16px rgba(22,163,74,.28)` | 主按钮、结余卡 |
| 极轻分隔 | `0 1px 3px rgba(0,0,0,.06)` | 标签、小悬浮元素 |

深色模式阴影减弱，靠 `{colors.surface}` 与 `{colors.canvas}` 的明度差建立层级。

## 7. Do's and Don'ts（设计护栏）

**Do**

- ✅ emoji 必须配文字标签（如"🍜 餐饮"），不可单独传达信息。
- ✅ 同一分类/渠道的 emoji 全局一致：🍜 餐饮、🚕 交通、🛒 购物、✒️ 知乎、📣 公众号。
- ✅ 单屏**装饰性** emoji ≤ 5 个（功能性分类图标不计入）。
- ✅ 数据不足时显示轻快提示："再记几笔，就能看到分析啦 📊"。
- ✅ 所有分析结论必须来自真实账单，附"查看账单 ›"跳转。
- ✅ 图表色值引用令牌，深浅模式自动跟随。

**Don't**

- ❌ 错误提示、删除确认、应用锁界面**禁止 emoji**——避免弱化警示。
- ❌ 禁止在图表里写死 `conic-gradient(#16A34A…)` 或 `stroke="#2563EB"`。
- ❌ 禁止收入用红、支出用绿，或红绿互换语义。
- ❌ 禁止无数据支撑的结论、禁止对没有历史记录的分类做虚假比较。
- ❌ 禁止圆角/字号写中间值，禁止正文散写十六进制。

**开关约定**：设置项 `showEmoji`（默认开）关闭后，所有 emoji 与轻快文案回退中性版，数据结构与统计不受影响。

## 8. Responsive Behavior（响应式行为）

| 场景 | 策略 |
|---|---|
| iPhone 390×844（首要） | 单列；底部导航固定；内容区可滚动，不被裁切 |
| 小屏 ≤375px | 卡片内边距降为 `{spacing.md}`；分类网格由 4 列降为 3 列 |
| 大屏 ≥768px（iPad / 桌面） | 内容居中限宽 600px；手机外框不再绘制；底部导航改为侧边栏 |
| 深色模式 | 令牌 `*-dark` 自动切换；必须校验图表、开关、提示条 |
| 触控目标 | 可点击元素最小 44×44px；主按钮高度 ≥ 50px |

**关键约束**：内容超出一屏时必须可滚动（原型稿的 `overflow: hidden` 仅供静态展示，实际实现需改为可滚动）。

## 9. Agent Prompt Guide（代理使用指引）

**取色速查**：主色 `#16A34A`（深 `#22C55E`）、收入绿 `#16A34A`、支出红 `#DC2626`、公众号绿 `#15803D`、知乎蓝 `#2563EB`、画布 `#F5F5F7`（深 `#111113`）、卡片 `#FFFFFF`（深 `#1C1C1E`）、墨色 `#1C1C1E`（深 `#F5F5F7`）。

**可直接使用的提示词**：

> 按项目根目录 `DESIGN.md` 生成简账的记录页：使用 `{colors.primary}` 主色按钮、`{rounded.card}` 圆角卡片、`{typography.amount-hero}` 金额输入；分类用 4 列网格，每项 emoji + 文字标签；收入绿支出红带 +/- 符号与等宽数字；文案轻松友好但错误提示不用 emoji；支持深色模式令牌切换。

**验收自查**：① 是否所有颜色都走令牌？② 收入绿/支出红是否正确？③ emoji 是否配文字且单屏 ≤5 个？④ 金额是否等宽数字带符号？⑤ 图表是否跟随深色模式？⑥ 内容超屏是否可滚动？

---

*本 DESIGN.md 由 UI 设计稿 V1.3 提炼，已修正稿中 3 处数据不一致（结余 ¥8,445、账单筛选列表、收入渠道金额与副业口径），数据模型以本文件与 PRD V1.3 为准。*
