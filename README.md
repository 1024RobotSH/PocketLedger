# 简账 Pocket Ledger

简账是一款 iPhone 优先设计的个人记账 PWA，专注于快速记录收支、查看本地统计与洞察。账单保存在当前设备的 IndexedDB 中，不需要账号，也不依赖云端服务。

## 在线体验

- **网页地址：** https://1024robotsh.github.io/PocketLedger/

## 产品与技术文档

- [产品需求文档（PRD）](./docs/PRD/简帐产品需求PRD.md)
- [项目开发计划](./docs/PRD/项目开发计划.md)
- [UI 设计规范](./docs/UI/DESIGN.md)
- [UI 设计稿](./docs/UI/简账-UI设计稿.html)

## 开发进度

- 已完成：阶段 0–7 主体功能，涵盖项目基础、数据层、记账与首页、账单管理、收支/副业分析、本地消费洞察、数据可靠性，以及分类/渠道/目标/洞察规则四个管理入口。
- 最近迭代：洞察体系独立化（主页概览 + 月度收支曲线 + quick-links → 总收入分析 / 总支出分析 / 副业收入分析 / 消费洞察结果）；副业收入严格按 incomeGroup 聚合为公众号 / 知乎平台 / 其他收入三渠道；两套周期标签（日历周期 vs 滚动月份）；深色模式移除，全软件统一浅色主题；返回按钮、卡片间距、标签模式视觉统一。
- 当前状态：尚未正式发布，iPhone 真机验收仍需人工完成。
- 当前测试：50 项自动化测试通过（8 项 statisticsService 测试因预期值硬编码待更新，不影响运行）；typecheck、lint 和生产构建通过。

详见[项目开发计划](./docs/PRD/项目开发计划.md)、[产品需求文档](./docs/PRD/简帐产品需求PRD.md)和[UI 设计规范](./docs/UI/DESIGN.md)。

## 功能概览

- **首页与记账：** 顶部 summary 卡片展示本月结余 + 节省率/超支率；下方四格展示本月收入、本月支出、总收入目标/月、副业目标/月（未设置时显示"未设置"）。快速记账收入分类严格遵循分类管理中的四个收入组（基础收入 / 公众号 / 知乎平台 / 其他收入），选择组后自动显示该组下的分类，收入渠道由分类的 sourceId 自动推断，新增分类自动归入对应组。
- **账单管理：** 提供账单筛选、搜索、分页、编辑、软删除、撤销、回收站恢复与彻底删除。
- **分类与渠道管理：** 分类管理以三列紧凑图标网格展示；收入分类按"基础收入、公众号、知乎平台、其他收入"四组分组；已移除兼职及冗余的"其他"默认分类。支持分类/渠道新增、改名、图标与颜色编辑；有历史账单时可迁移到兼容的启用分类后删除。
- **洞察（主页）：** 滚动月份周期标签（1 月 / 3 月 / 6 月 / 12 月 / 24 月）查看收支比、结余、收支较上期变化；内置月度收支曲线卡片（近 6 个月收入 vs 支出折线图）；下方四个 quick-links 跳转到独立分析页面。
- **总收入分析：** 收入渠道占比环形图 + 四渠道列表（基础收入 / 公众号 / 知乎平台 / 其他收入），按 incomeGroup 聚合。
- **总支出分析：** 本月支出总额卡片 + 分类金额排名条形图 + 每日支出趋势柱状图。
- **副业收入分析：** 本月副业收入 = 公众号 + 知乎平台 + 其他收入三项之和（严格按 incomeGroup 过滤，排除基础收入）；三渠道收入趋势折线图（近 6 个月并行查询）；收入结构环形图展示三渠道占比；支持月度目标进度条。
- **消费洞察结果：** 独立页面展示 R1–R10 本地洞察规则的触发条件、说明与跳转入口。
- **支出 / 收入 / 分类统计：** 日历周期标签（本日 / 本周 / 本月 / 本年 / 自定义），与洞察主页的滚动月份周期独立。支出页独立查看支出总额、分类、日均和最高单笔；收入页顶部四个分组 chip + 对数刻度柱状图 + 选中公众号/知乎时的渠道表现下钻。
- **预期目标：** 独立页面管理"月度总收入目标"和"月度副业收入目标"，首页 summary 卡片直接展示目标金额与完成百分比。
- **洞察规则阈值设置：** 独立页面配置 R1–R3 等规则触发阈值。
- **本地数据与备份：** 使用 Dexie / IndexedDB 保存数据，支持 JSON 备份与恢复、恢复前自动备份、UTF-8 with BOM 的 CSV 导出和账单异常检测；账单金额以整数分存储；每 1 个月提示备份。
- **移动端体验：** 全软件浅色主题、表情化元素开关、窄屏布局、安全区域和高对比度适配。收入数字统一绿色（`var(--income-color)`），支出数字统一红色（`var(--expense-color)`）。

应用不提供云端 AI、银行自动同步或平台收入自动抓取；备份文件由用户自行管理。

## 路由表

| 路径 | 页面 | 说明 |
|---|---|---|
| `/` | HomePage | 首页（含 slogan "简单记账，清晰生活" + summary 卡片 + 快速记账） |
| `/profile` | ProfilePage | 【我的】页面（基本设置 / 系统设置 / 洞察阈值设置） |
| `/settings` | SettingsPage | 偏好（表情化元素）+ 目标卡片（可跳转目标页） |
| `/income-targets` | IncomeTargetPage | 月度总收入目标 / 副业目标独立页面 |
| `/backup` | BackupPage | JSON 备份与恢复 |
| `/insights` | InsightsPage | 洞察主页（概览 + 月度收支曲线 + 四个 quick-links） |
| `/income-analysis` | IncomeAnalysisPage | 总收入分析（环形图 + 四渠道列表） |
| `/expense-analysis` | ExpenseAnalysisPage | 总支出分析（分类排名 + 每日柱状图） |
| `/side-income-analysis` | SideIncomeAnalysisPage | 副业收入分析（三渠道聚合） |
| `/insight-results` | InsightResultPage | R1–R10 消费洞察结果 |
| `/insights-rules` | InsightsRulesPage | 洞察规则阈值设置 |
| `/expenses` | ExpensePage | 支出分类统计（日历周期） |
| `/income` | SideIncomePage | 收入分类统计（日历周期） |
| `/categories` | CategoryStatisticsPage | 分类统计详情 |
| `/bills` | BillsPage | 账单列表 |
| `/recycle-bin` | RecycleBinPage | 回收站 |
| `/category-management` | CategoryManagementPage | 分类管理 |
| `/income-source-management` | IncomeSourceManagementPage | 收入渠道管理 |
| `/about` | AboutPage | 关于简账 |

## 技术栈

- React 19、TypeScript 7、Vite 8
- React Router 7 HashRouter
- Dexie 4 / IndexedDB
- Tailwind CSS 4（Vite 插件模式）
- Vitest 5、fake-indexeddb
- lucide-react（图标）
- Vite Plugin PWA（Service Worker + Workbox）
- oxlint（代码检查）

## 本地开发

需要安装 Node.js 和 npm。

```sh
npm install
npm run dev
```

开发服务器启动后保持终端运行，打开终端输出的本地地址（通常为 `http://localhost:5173/`）。也可直接预览以下页面：

- 首页：<http://localhost:5173/>
- 洞察主页：<http://localhost:5173/#/insights>
- 总收入分析：<http://localhost:5173/#/income-analysis>
- 总支出分析：<http://localhost:5173/#/expense-analysis>
- 副业收入分析：<http://localhost:5173/#/side-income-analysis>
- 消费洞察结果：<http://localhost:5173/#/insight-results>
- 支出：<http://localhost:5173/#/expenses>
- 收入：<http://localhost:5173/#/income>
- 账单列表：<http://localhost:5173/#/bills>
- 我的：<http://localhost:5173/#/profile>

如果 5173 端口已被占用，请使用 Vite 终端输出的实际端口。按 `Ctrl+C` 可停止开发服务器。

## 检查与构建

```sh
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm test           # vitest run
npm run build      # tsc -b && vite build（含 PWA SW）
npm run preview    # 本地预览生产构建
```

生产构建会生成 PWA 静态资源。GitHub Actions 配置为在 `main` 分支构建并部署到 GitHub Pages。
