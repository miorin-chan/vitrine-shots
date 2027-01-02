# Agent Guidelines

Package-specific rules for `@miorin/vitrine-shots`, supplementing the enclosing workspace `AGENTS.md`,
`AGENTS.local.md`, and `packages/AGENTS.md`.

## Scope

- `@miorin/vitrine-shots` is a pure library (no `bin`
  or CLI entrypoints) providing zero-runtime-dependency headless Chrome CDP driving, DOM cropping and isolation,
  rounded vitrine card staging, light/dark witness pair checks, and atomic candidate run staging.
- Keep zero runtime `dependencies` and zero `@deepseek-ai/*` or DSH-specific references across `package.json`,
  `src/`, `test/`, and `dist/`.

## Documentation

- [DESIGN.md](DESIGN.md) owns architecture boundaries, invariants, and observable success criteria in Chinese.
- [README.md](README.md) and [README.zh.md](README.zh.md) document installation and API usage in English and Chinese.
- [CHANGELOG.md](CHANGELOG.md) records changes by version.

## Development & checks

- Install dependencies: `pnpm install --frozen-lockfile --ignore-scripts`
- Full check: `pnpm run check` (`build`, `typecheck`, `test:unit`, and `build.mts --check`).
