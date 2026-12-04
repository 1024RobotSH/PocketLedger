# 简账 Pocket Ledger

简账是一款 iPhone 优先设计的个人记账 PWA，专注于快速记录收支、本地统计、消费洞察，以及公众号 / 知乎平台渠道表现分析。账单保存在当前设备的 IndexedDB 中，不需要账号，也不依赖云端服务。

## 在线体验

- **网页地址：** https://1024robotsh.github.io/PocketLedger/

## 产品与技术文档

- [产品需求文档（PRD）](./docs/PRD/简帐产品需求PRD.md)
- [项目开发计划](./docs/PRD/项目开发计划.md)
- [UI 设计规范](./docs/UI/DESIGN.md)
- [UI 设计稿](./docs/UI/简账-UI设计稿.html)

## 开发进度

- 已完成：阶段 0–7 主体功能，涵盖项目基础、数据层、记账与首页、账单管理、收支/副业分析、渠道表现分析、本地消费洞察、数据可靠性，以及分类/渠道/目标/洞察规则等管理入口。
- 最近迭代：新增独立「渠道表现」页（公众号 / 知乎平台双渠道对比、收入结构、集中度、稳定性、下月预测与洞察文案）；收入页移除渠道表现下钻；首页概览卡改为浅色渐变并使用收入绿 / 支出红；全站统计卡统一淡渐变背景、数字加粗与语义色；滚动月份趋势固定为 12 个自然月；修正收入页总收入口径（纳入退款等其他收入），副业收入统一收敛为公众号与知乎平台两个渠道；月总收入目标完成进度排除退款（退款仍计入收入统计）；首页副业目标卡新增完成百分比；窄屏下环形图图例标签与收支比较指标的百分比保持单行显示。
- 当前状态：尚未正式发布，iPhone 真机验收仍需人工完成。
- 当前测试：58 项自动化测试全部通过；typecheck、lint 和生产构建通过。

详见[项目开发计划](./docs/PRD/项目开发计划.md)、[产品需求文档](./docs/PRD/简帐产品需求PRD.md)和[UI 设计规范](./docs/UI/DESIGN.md)。

## 功能概览

- **首页与记账：** 顶部 summary 卡片使用浅绿渐变背景，展示本月结余、节省率/超支率，以及本月收入（绿色）、本月支出（红色）、总收入目标/月、副业目标/月；目标完成百分比按进度着色加粗。快速记账收入分类严格遵循分类管理中的四个收入组（基础收入 / 公众号 / 知乎平台 / 其他收入），选择组后自动显示该组下的分类，收入渠道由分类的 sourceId 自动推断，新增分类自动归入对应组。
- **账单管理：** 提供账单筛选、搜索、分页、编辑、软删除、撤销、回收站恢复与彻底删除。
- **分类与渠道管理：** 分类管理以三列紧凑图标网格展示；收入分类按"基础收入、公众号、知乎平台、其他收入"四组分组；已移除兼职及冗余的"其他"默认分类。支持分类/渠道新增、改名、图标与颜色编辑；有历史账单时可迁移到兼容的启用分类后删除。
- **洞察（主页）：** 滚动月份周期标签（本月 / 3个月 / 6个月 / 12个月 / 24个月）查看收支比、结余、收支较上期变化；本期小结中的金额、环比/同比和目标完成率加粗并按语义着色；内置月度收支曲线卡片；下方 quick-links 跳转到独立分析页面。
- **总收入分析：** 收入渠道占比环形图 + 四渠道列表（基础收入 / 公众号 / 知乎平台 / 其他收入），按 incomeGroup 聚合。
- **总支出分析：** 本月支出总额卡片 + 分类金额排名条形图 + 每日支出趋势柱状图。
- **副业收入分析：** 本月副业收入 = 公众号 + 知乎平台两项之和（严格按渠道过滤，不含基础收入与其他收入）；双渠道收入趋势折线图；收入结构环形图展示双渠道占比；支持月度目标进度条。
- **渠道表现：** 从【我的】→【功能设置】进入独立页面，聚焦公众号与知乎平台。周期仅保留本月 / 3个月 / 6个月 / 12个月（默认本月）；顶部展示渠道总收入、占全部收入比和较上期，平台对比图按所选周期显示 1/3/6/12 个月的分组柱状图；渠道详情包含占渠道收入、较上期、本年度、历史累计、月均、最高月份、最大类别占比、前三类别占比、近 12 月波动、有收入月份、连续增长和下月预测；自动生成渠道洞察文案。公众号统一绿色，知乎平台统一蓝色。
- **消费洞察结果：** 独立页面展示 R1–R10 本地洞察规则的触发条件、说明与跳转入口。
- **支出 / 收入 / 分类统计：** 日历周期标签（本日 / 本周 / 本月 / 本年 / 自定义），与洞察主页、渠道表现的滚动月份周期独立。支出页独立查看支出总额、分类、日均和最高单笔；收入页顶部的总收入、本年度累计、历史累计与较上期均按全部收入统计（含退款等其他收入），并提供四个收入分组 chip + 对数刻度柱状图 + 分类明细，不再内嵌渠道表现下钻。分类选择框在手机端统一为 52px 高、16px 加粗文字并带自定义下拉箭头，已移除冗余提示文字。
- **关于简帐：** 展示正式 APP 图标、安装状态、应用版本与刷新入口；图标为 76×76px 圆角样式，与主屏幕图标保持一致。
- **年度报告：** 独立页面回顾年度收支、分类 Top 5 与收入渠道结构，支持按年份查看。
- **预期目标：** 独立页面管理"月度总收入目标"和"月度副业收入目标"，首页 summary 卡片直接展示目标金额与完成百分比；退款计入收入但不计入月度总收入目标的完成进度。
- **洞察规则阈值设置：** 独立页面配置 R1–R3 等规则触发阈值。
- **本地数据与备份：** 使用 Dexie / IndexedDB 保存数据，支持 JSON 备份与恢复、恢复前自动备份、UTF-8 with BOM 的 CSV 导出和账单异常检测；账单金额以整数分存储；每 1 个月提示备份。
- **移动端体验：** 全软件浅色主题、表情化元素开关、窄屏布局、安全区域和高对比度适配。收入数字统一绿色（`var(--income)`），支出数字统一红色（`var(--expense)`），公众号绿色（`var(--wechat)`），知乎平台蓝色（`var(--zhihu)`）。

应用不提供云端 AI、银行自动同步或平台收入自动抓取；备份文件由用户自行管理。

## 路由表

| 路径 | 页面 | 说明 |
|---|---|---|
| `/` | HomePage | 首页（slogan + 浅色渐变 summary 卡片 + 快速记账 + 最近账单） |
| `/profile` | ProfilePage | 【我的】页面（功能设置 / 系统设置 / 洞察阈值设置） |
| `/settings` | SettingsPage | 基本设置（表情化元素）+ 目标卡片（可跳转目标页） |
| `/income-targets` | IncomeTargetPage | 月度总收入目标 / 副业目标独立页面 |
| `/backup` | BackupPage | JSON 备份与恢复 |
| `/insights` | InsightsPage | 洞察主页（概览 + 本期小结 + 月度收支曲线 + quick-links） |
| `/income-analysis` | IncomeAnalysisPage | 总收入分析（环形图 + 四渠道列表） |
| `/expense-analysis` | ExpenseAnalysisPage | 总支出分析（分类排名 + 每日柱状图） |
| `/side-income-analysis` | SideIncomeAnalysisPage | 副业收入分析（公众号 / 知乎平台双渠道聚合） |
| `/channel-performance` | ChannelPerformancePage | 渠道表现（公众号 / 知乎平台对比、结构、稳定性、预测与洞察） |
| `/yearly-report` | YearlyReportPage | 年度报告（年度收支、分类 Top 5、收入渠道） |
| `/insight-results` | InsightResultPage | R1–R10 消费洞察结果 |
| `/insights-rules` | InsightsRulesPage | 洞察规则阈值设置 |
| `/expenses` | ExpensePage | 支出分类统计（日历周期） |
| `/income` | SideIncomePage | 收入统计（日历周期，总收入含全部收入分类，副业仅公众号 / 知乎平台）；`/insights/side-income` 为兼容别名 |
| `/category-statistics` | CategoryStatisticsPage | 分类统计详情 |
| `/bills` | BillsPage | 账单列表 |
| `/trash` | RecycleBinPage | 回收站 |
| `/categories` | CategoryManagementPage | 分类管理 |
| `/income-sources` | IncomeSourceManagementPage | 收入渠道管理 |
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
- 渠道表现：<http://localhost:5173/#/channel-performance>
- 年度报告：<http://localhost:5173/#/yearly-report>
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
