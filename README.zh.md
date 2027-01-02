# @miorin/vitrine-shots

[English](README.md)

零运行时依赖的 TypeScript 通用截图库，提供 headless Chrome CDP 页面驱动、DOM 裁切与背景隔离、
透明外缘圆角展柜卡片合成、明暗同源 `witness` 配对校验与 `.pending-*` 暂存原子发布原语。

## 前置要求

- Node.js `>=22.18.0`（或 `>=24.11.0`）
- Google Chrome / Chromium（可用 `CHROME_BIN` 覆盖）

## API 概览

- **CDP 与页面驱动**（`cdp.ts`、`page.ts`）：`open`、`resolveChrome`、`freePort`、`launchChrome`、
  `openTarget`、`Session`、`sleep`，以及选择器构造辅助 `byText`、`byLabel`、`bySel`、`rowOf`。
- **裁切、隔离与配对校验**（`capture.ts`）：`capture`（包围盒裁切、有限动画静止等待、
  不篡改目标样式的 `isolate` 隔离与可序列化 `witness`）、`clipFor`、`animationsSettled`、
  `pngSize`、`assertPair`、`displayWidth`、`viewport` 与 `DEFAULT_CANVAS`。
- **展柜卡片合成**（`stage.ts`）：`StageComposer`（复用单个 headless Chrome 页面，
  支持可选 `cardBorder` 主题边框覆盖）、`stageHtml`、`stageRadius`、`stageSize`、`resolvePresentation`、
  `STAGE_PADDING`、`STAGE_RADIUS` 与 `DEFAULT_CARD_BORDER`。
- **候选暂存与原子写回**（`staging.ts`）：`createPendingRun`、`scanPngDirectory` 与 `commitStagedRun`。

定位、不变量与成功标准见 [DESIGN.md](DESIGN.md)。

## 开发与检查

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check
```
