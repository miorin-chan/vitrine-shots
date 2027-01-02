# vitrine-shots 设计

本文记录 `@miorin/vitrine-shots` 的定位、边界、核心不变量与可观察的成功标准。

## 动机

制作面向文档与展示页的真实 Web 界面截图时，需要解决四类与具体宿主无关的问题：以零第三方依赖驱动本机 headless Chrome、
在不改动组件自身样式的前提下隔离背景并精确裁切目标 DOM、校验明暗双图确实来自同一界面状态（而不只是生成了两张 PNG），
以及在全部场景通过前避免污染目标目录。

此前这些原语内嵌在 `@miorin/dsh-plugin-shots` 中，与 DSH 的一次性 `DSH_HOME`、本地模拟模型及 DOM 夹具混在一起。
抽离为独立共享库 `@miorin/vitrine-shots` 后，任何 Web 项目都可以复用同一套展柜卡片合成与同源配对校验能力，
`@miorin/dsh-plugin-shots` 则收敛为在其之上的 DSH 夹具适配与单仓运行器。

## 定位与边界

| 提供 | 不提供 |
| --- | --- |
| 零依赖 headless Chrome CDP 会话与页面驱动（`open`、`click`、`rightClick`、`hover`、`typeInto`、`key`、`waitFor`、移动端触控与 UA 模拟） | 任何宿主环境启动、特定应用目录结构或 CLI / `bin` 入口 |
| DOM 元素或多元素包围盒裁切、Web Animations 静止等待、`isolate` 祖先链背景隔离与可配置背景色 | 篡改目标组件样式或伪造 DOM |
| `StageComposer` 透明外缘圆角细描边展示卡片合成（支持自定义圆角与主题边框色） | 应用专属文案、多语言目录编排或文档自动改写 |
| `assertPair` 同源双图校验（`witness` 证据相等、尺寸一致、像素哈希不同）与 `.pending-*` 暂存原子发布原语 | 特定仓库的发现策略或覆盖率门禁 |

## 核心不变量

- **输出倍率与模拟设备倍率解耦**：`clipFor` 与 `page.shot` 根据当前页面的 `devicePixelRatio` 换算截图 `scale`，
  确保无论视口是否模拟 `mobile` 高倍屏，输出 PNG 的物理尺寸都与目标裁切倍率精确一致。
- **不侵入目标样式的背景隔离**：`isolate: true` 仅通过临时标记兄弟节点透明度与中性画布背景色隔离目标，
  并在 `finally` 中完整恢复现场，绝不改写目标元素本身的计算样式。
- **明暗同源校验**：`capture` 要求 `witness` 可 JSON 序列化，
  `assertPair` 强制验证浅/深主题的 `witness` 与尺寸完全一致且像素哈希不同，防止抓到错位状态或两张相同图片。
- **先暂存、后发布**：`createPendingRun` 在候选根目录内建立 `.pending-*` 阶段目录，
  全部校验完成后再由 `commitStagedRun` 写回各目标 `outDir` 并原子重命名 `run.json` 候选目录。
- **零运行时依赖与宿主无关**：不声明任何运行时 npm `dependencies`，不包含 DSH 或 `@deepseek-ai/*` 引用。

## 成功标准

| 场景 | 可观察结果 |
| --- | --- |
| 高清与移动端视口截图 | 在非 `mobile` 与 `mobile` 视口下，`innerWidth` / `innerHeight` / `devicePixelRatio` / UA 模拟生效，裁切 PNG 的物理宽高严格等于预期倍率。 |
| 展示卡片合成与主题定制 | `stageHtml` 与 `StageComposer` 输出透明圆角细描边卡片，默认色与 `@miorin/dsh-plugin-shots` 既有风格一致，并支持通过参数覆写圆角、画布色与边框色。 |
| 同源配对拦截 | `assertPair` 放行相同 `witness` / 相同尺寸 / 不同像素的明暗对，并在 `witness` 不一致、尺寸不一致或哈希相同时抛出断言错误。 |
| 暂存与原子写回 | `createPendingRun`、`scanPngDirectory` 与 `commitStagedRun` 在 `.pending-*` 中完成扫描与校验，按需拷贝至目标 `outDir` 并将暂存目录原子重命名为带 `run.json` 的运行目录。 |
| 零耦合纯净库 | `pnpm run check`、`pnpm pack --dry-run` 与工作区 `sync-packages.mts --check` 全绿，且打包产物不含 `bin` 或 DSH 专属模块。 |
