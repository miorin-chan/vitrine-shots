import { readFile, rm, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { open, type Page } from './page.js'
import type { Presentation, ShotSize, Target, Theme } from './types.js'

/** Frame padding and card corner radius in CSS px around the captured image. */
export const STAGE_PADDING = 0
export const STAGE_RADIUS = 14

export const DEFAULT_CARD_BORDER: Record<Theme, string> = { light: '#e4e6ea', dark: '#2c2c2f' }

export interface StageComposerOptions {
  readonly cardBorder?: Partial<Record<Theme, string>>
}

export interface StageHtmlOptions {
  readonly theme: Theme
  readonly width: number
  readonly height: number
  readonly image: string
  readonly radius?: number
  readonly borderColor?: string
}

export interface StageComposeOptions {
  readonly theme: Theme
  readonly width: number
  readonly height: number
  readonly scale: number
  readonly radius?: number
  readonly borderColor?: string
}

export function stageRadius(size: ShotSize, preferred = STAGE_RADIUS): number {
  return Math.max(1, Math.min(preferred, Math.floor(Math.min(size.width, size.height) / 3)))
}

export function stageSize(clip: ShotSize, scale: number): ShotSize {
  return { width: (clip.width + STAGE_PADDING * 2) * scale, height: (clip.height + STAGE_PADDING * 2) * scale }
}

export function stageHtml(options: StageHtmlOptions): string {
  const { theme, width, height, image } = options
  const outerWidth = width + STAGE_PADDING * 2
  const outerHeight = height + STAGE_PADDING * 2
  const radius = stageRadius({ width, height }, options.radius ?? STAGE_RADIUS)
  const clipRadius = Math.max(0, radius - 0.5)
  const borderColor = options.borderColor ?? DEFAULT_CARD_BORDER[theme]
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="${theme}">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${outerWidth}px; height: ${outerHeight}px; overflow: hidden; background: transparent; }
  #vitrine-shot-stage { width: ${outerWidth}px; height: ${outerHeight}px; padding: ${STAGE_PADDING}px; background: transparent; }
  #vitrine-shot-card { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; border-radius: ${radius}px; background: transparent; }
  #vitrine-shot-card img { display: block; width: ${width}px; height: ${height}px; clip-path: inset(0.5px round ${clipRadius}px); }
  #vitrine-shot-card::after { content: ''; position: absolute; inset: 0; border-radius: ${radius}px; border: 1px solid ${borderColor}; pointer-events: none; }
</style>
</head>
<body>
<div id="vitrine-shot-stage"><div id="vitrine-shot-card"><img src="${image}" alt=""></div></div>
</body>
</html>
`
}

/** Precedence: explicit choice, then the scene target, then the container default, then `"stage"`. */
export function resolvePresentation(
  choice: Presentation | undefined,
  container: { readonly presentation?: Presentation },
  target: Pick<Target, 'presentation'>,
): Presentation {
  return choice ?? target.presentation ?? container.presentation ?? 'stage'
}

/** Renders staged vitrine screenshots in one reusable headless Chrome page. */
export class StageComposer {
  #page: Promise<Page> | undefined
  readonly #cardBorder: Partial<Record<Theme, string>>

  constructor(options: StageComposerOptions = {}) {
    this.#cardBorder = options.cardBorder ?? {}
  }

  async compose(source: string, target: string, options: StageComposeOptions): Promise<void> {
    const page = await (this.#page ??= open('about:blank', {
      viewport: { width: 1, height: 1, deviceScaleFactor: options.scale },
    }))
    const image = `data:image/png;base64,${(await readFile(source)).toString('base64')}`
    const html = stageHtml({
      theme: options.theme,
      width: options.width,
      height: options.height,
      image,
      radius: options.radius,
      borderColor: options.borderColor ?? this.#cardBorder[options.theme],
    })
    const file = `${target}.stage.html`
    await writeFile(file, html)
    try {
      await page.session.send('Page.navigate', { url: pathToFileURL(file).href })
      await page.waitFor(`Boolean(document.getElementById('vitrine-shot-stage'))
        && [...document.images].every(img => img.complete && img.naturalWidth > 0)`)
      await page.session.send('Emulation.setDeviceMetricsOverride', {
        width: options.width + STAGE_PADDING * 2,
        height: options.height + STAGE_PADDING * 2,
        deviceScaleFactor: options.scale,
        mobile: false,
      })
      await page.eval('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))')
      await page.shot(target, undefined, { omitBackground: true })
    } finally {
      await rm(file, { force: true })
    }
  }

  async close(): Promise<void> {
    const page = this.#page
    this.#page = undefined
    if (page !== undefined) await (await page).close()
  }
}
