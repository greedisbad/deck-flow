# Workflow Demo v2 — React Flow 版本

## What This Is

基于 React Flow + HTML Table 的流程图编辑器。用户在无限画布上创建**板块**（CSS Grid/Table 容器）和**卡片**（统一尺寸的 DOM 元素），通过拖拽在表格格子之间移动卡片。与 X6 版本功能相同，但用 React Flow 替代所有 SVG/foreignObject hack。

## Core Value

**画布由 React Flow 管理，节点内容是原生 DOM Table**——不再需要手动注入 innerHTML、轮询 DOM 就绪、抢夺事件、转换坐标。框架层零胶水代码。

## 技术栈

| 技术 | 用途 |
|------|------|
| React 18 + TypeScript | UI 框架 |
| Vite | 构建工具 |
| pnpm | 包管理 |
| @xyflow/react (React Flow v12) | 画布引擎（缩放、平移、框选） |
| HTML Table + colgroup | 板块内部格子布局 |
| 原生 DOM 事件 | 卡片拖拽（单元格间 + 游离） |
| vite-plugin-singlefile | 单 HTML 输出 |

## 与 X6 版本的关键差异

| | X6 版本 | React Flow 版本 |
|---|---|---|
| HTML 渲染 | SVG foreignObject + setTimeout 轮询 | React JSX，直接渲染 |
| 事件处理 | capturing 阶段抢事件 | 原生 React 事件，零冲突 |
| 坐标转换 | clientToLocal 手动计算 | 不需要 |
| 代码量 | ~900 行 TS（80% 胶水） | ~500 行 TS（90% 业务逻辑） |
| 构建大小 | 505 KB | ~200 KB |
