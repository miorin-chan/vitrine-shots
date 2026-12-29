export const presentations = ['plain', 'stage'] as const
export type Presentation = (typeof presentations)[number]

export const themes = ['light', 'dark'] as const
export type Theme = (typeof themes)[number]

export interface ShotViewport {
  width: number
  height: number
  deviceScaleFactor: number
  mobile?: boolean
}

export interface ShotSize {
  readonly width: number
  readonly height: number
}

export interface ShotClip {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly scale: number
}

export interface Target {
  /** Page expression returning the real rendered element. */
  finder: string
  /** Crop around these rendered elements instead of the full target. */
  frame?: readonly string[]
  padding?: number
  /** Hide the surrounding shell on a neutral canvas without restyling the target. */
  isolate?: boolean
  /** Override the container's presentation for this scene. */
  presentation?: Presentation
  /** JSON-serializable evidence read from the UI, equal across themes. */
  witness: unknown
}

export interface CapturedShot {
  readonly clip: ShotClip
  readonly size: ShotSize
  readonly witness: unknown
  readonly sha256: string
}

export interface VitrineShotRecord {
  readonly scene: string
  readonly theme: Theme
  readonly file: string
  readonly size: ShotSize
  readonly clip?: ShotClip
  readonly witness?: unknown
  readonly sha256: string
}
