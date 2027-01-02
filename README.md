# @miorin/vitrine-shots

[简体中文](README.zh.md)

Zero-dependency TypeScript library for headless Chrome CDP page driving, DOM cropping and background isolation,
rounded vitrine card staging, light/dark witness pair verification, and atomic candidate run staging.

## Requirements

- Node.js `>=22.18.0` (or `>=24.11.0`)
- Google Chrome / Chromium (override with `CHROME_BIN`)

## API Overview

- **CDP & page driver** (`cdp.ts`, `page.ts`): `open`, `resolveChrome`, `freePort`, `launchChrome`, `openTarget`,
  `Session`, `sleep`, plus DOM query builders `byText`, `byLabel`, `bySel`, and `rowOf`.
- **Capture & pair verification** (`capture.ts`): `capture` (bounding-box crop, finite animation wait,
  non-invasive `isolate` backdrop, JSON-serializable `witness`), `clipFor`, `animationsSettled`, `pngSize`,
  `assertPair`, `displayWidth`, `viewport`, and `DEFAULT_CANVAS`.
- **Vitrine card staging** (`stage.ts`): `StageComposer` (reusable headless Chrome compositor
  with optional `cardBorder` theme overrides), `stageHtml`, `stageRadius`, `stageSize`, `resolvePresentation`,
  `STAGE_PADDING`, `STAGE_RADIUS`, and `DEFAULT_CARD_BORDER`.
- **Candidate staging & commit** (`staging.ts`): `createPendingRun`, `scanPngDirectory`, and `commitStagedRun`.

See [DESIGN.md](DESIGN.md) (Chinese) for architecture boundaries, invariants, and success criteria.

## Development

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check
```
