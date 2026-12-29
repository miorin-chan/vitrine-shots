/** Atomic candidate run directory staging, PNG directory scanning, and commit helpers. */

import { createHash } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { pngSize } from './capture.js'
import type { ShotSize } from './types.js'

export interface PendingRun {
  readonly pendingRun: string
  readonly destination: string
}

export interface ScannedPng {
  readonly file: string
  readonly size: ShotSize
  readonly sha256: string
}

export interface CommitStagedTarget<TRecord extends { readonly file: string; readonly size: ShotSize }> {
  readonly id: string
  readonly outDir: string
  readonly records: readonly TRecord[]
}

export interface CommitStagedRunOptions<
  TRecord extends { readonly file: string; readonly size: ShotSize },
  TTarget extends CommitStagedTarget<TRecord>,
> {
  readonly pendingRun: string
  readonly destination: string
  readonly targets: readonly TTarget[]
  readonly write?: boolean
  readonly keepCandidates?: boolean
  readonly metadata?: Record<string, unknown>
  readonly onWriteFile?: (dest: string, record: TRecord) => void
}

export interface CommitStagedRunResult {
  readonly destination?: string
  readonly written: readonly string[]
}

/** Create a `.pending-*` staging directory inside `candidatesRoot` and compute its final run path. */
export async function createPendingRun(candidatesRoot: string): Promise<PendingRun> {
  await mkdir(candidatesRoot, { recursive: true })
  const pendingRun = await mkdtemp(join(candidatesRoot, '.pending-'))
  const destination = join(candidatesRoot, `run-${basename(pendingRun).slice('.pending-'.length)}`)
  return { pendingRun, destination }
}

/** Scan sorted PNG files in `outputDir`, validating PNG headers and computing dimensions and SHA-256 digests. */
export async function scanPngDirectory(outputDir: string): Promise<ScannedPng[]> {
  const entries = (await readdir(outputDir, { withFileTypes: true }))
    .filter(entry => entry.isFile() && entry.name.endsWith('.png'))
    .map(entry => entry.name)
    .sort()
  const results: ScannedPng[] = []
  for (const file of entries) {
    const buffer = await readFile(join(outputDir, file))
    results.push({
      file,
      size: pngSize(buffer),
      sha256: createHash('sha256').update(buffer).digest('hex'),
    })
  }
  return results
}

/**
 * Publish verified staged PNGs into each target's `outDir` (when `write` is true)
 * and/or atomically promote the pending run directory with a `run.json` manifest.
 */
export async function commitStagedRun<
  TRecord extends { readonly file: string; readonly size: ShotSize },
  TTarget extends CommitStagedTarget<TRecord>,
>(options: CommitStagedRunOptions<TRecord, TTarget>): Promise<CommitStagedRunResult> {
  const written: string[] = []
  if (options.write) {
    for (const target of options.targets) {
      const outputDir = join(options.pendingRun, target.id)
      await mkdir(target.outDir, { recursive: true })
      for (const record of target.records) {
        const dest = join(target.outDir, record.file)
        await copyFile(join(outputDir, record.file), dest)
        written.push(dest)
        options.onWriteFile?.(dest, record)
      }
    }
  }

  let finalDestination: string | undefined
  if (options.keepCandidates) {
    await writeFile(
      join(options.pendingRun, 'run.json'),
      `${JSON.stringify({ ...(options.metadata ?? {}), targets: options.targets }, null, 2)}\n`,
    )
    await rename(options.pendingRun, options.destination)
    finalDestination = options.destination
  }

  return { destination: finalDestination, written }
}
