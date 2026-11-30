# 简账 Pocket Ledger

简账是一款 iPhone 优先设计的个人记账 PWA，专注于快速记录收支、查看本地统计与洞察。账单保存在当前设备的 IndexedDB 中，不需要账号，也不依赖云端服务。

## 开发进度

- 已完成：阶段 0–5，涵盖项目基础、数据层、记账与首页、账单管理、收支/副业分析和本地消费洞察。
- 下一阶段：阶段 6，完善 CSV 导出、备份提醒和数据可靠性能力；之后进行阶段 7 的体验与发布验收。
- 当前测试：37 项自动化测试通过；typecheck、lint 和生产构建通过。

详见[项目开发计划](./docs/PRD/项目开发计划.md)、[产品需求文档](./docs/PRD/简帐产品需求PRD.md)和[UI 设计规范](./docs/UI/DESIGN.md)。

## 功能概览

- **首页与记账：** 展示本月收入、支出、结余和最近账单；支持快速记录收入/支出、日期、备注、分类及收入渠道。
- **账单管理：** 提供账单筛选、搜索、分页、编辑、软删除、撤销、回收站恢复与彻底删除。
- **收支统计：** 查看不同周期的收入/支出总览、分类与渠道构成、趋势及账单明细。
- **副业分析与目标：** 查看收入渠道表现、历史趋势，并设置和追踪月度收入目标。
- **消费洞察：** 基于本地账单执行 R1–R10 规则；支持配置 R1–R3 阈值、查看分类趋势，并从洞察跳转到对应统计或账单。
- **本地数据与备份：** 使用 Dexie/IndexedDB 保存数据，支持 JSON 备份与恢复；账单金额以整数分存储。
- **移动端体验：** 支持浅色/深色模式、表情化元素开关及窄屏布局。

应用不提供云端 AI、银行自动同步或平台收入自动抓取；备份文件由用户自行管理。

## 技术栈

- React、TypeScript、Vite
- React Router HashRouter
- Dexie / IndexedDB
- Vitest、fake-indexeddb
- PWA Service Worker

## 本地开发

需要安装 Node.js 和 npm。

```sh
npm install
npm run dev
```

## 检查与构建

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

生产构建会生成 PWA 静态资源。GitHub Actions 配置为在 `main` 分支构建并部署到 GitHub Pages。
