import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  assertPair,
  clipFor,
  commitStagedRun,
  createPendingRun,
  displayWidth,
  open,
  pngSize,
  resolveChrome,
  resolvePresentation,
  scanPngDirectory,
  Session,
  STAGE_PADDING,
  STAGE_RADIUS,
  stageHtml,
  stageRadius,
  stageSize,
} from '../dist/index.js'

const PNG_A = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c63f8cfc000000301010018dd8db00000000049454e44ae426082',
  'hex',
)
const PNG_B = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c636060f80f00010401005a87d22a0000000049454e44ae426082',
  'hex',
)

test('stage presentation resolves globally, supports custom border colors, and keeps light/dark pixels aligned', () => {
  assert.equal(resolvePresentation(undefined, {}, {}), 'stage')
  assert.equal(resolvePresentation('plain', { presentation: 'stage' }, {}), 'plain')
  assert.equal(resolvePresentation(undefined, { presentation: 'plain' }, { presentation: 'stage' }), 'stage')
  assert.equal(resolvePresentation(undefined, {}, { presentation: 'plain' }), 'plain')
  assert.equal(STAGE_PADDING, 0)
  assert.equal(stageRadius({ width: 100, height: 44 }), STAGE_RADIUS)
  assert.equal(stageRadius({ width: 100, height: 60 }, 16), 16)
  assert.equal(stageRadius({ width: 98, height: 37 }), 12)
  assert.deepEqual(stageSize({ width: 100, height: 40 }, 2), {
    width: (100 + STAGE_PADDING * 2) * 2,
    height: (40 + STAGE_PADDING * 2) * 2,
  })
  const darkHtml = stageHtml({ theme: 'dark', width: 100, height: 44, image: 'data:image/png;base64,AA' })
  assert.match(darkHtml, /#2c2c2f/u)
  assert.match(darkHtml, /border-radius: 14px/u)
  assert.match(darkHtml, /background: transparent/u)
  assert.doesNotMatch(darkHtml, /radial-gradient/u)
  assert.match(darkHtml, /data:image\/png;base64,AA/u)
  const customHtml = stageHtml({
    theme: 'dark', width: 200, height: 200, image: 'data:image/png;base64,AA', radius: 18, borderColor: '#334455',
  })
  assert.match(customHtml, /border-radius: 18px/u)
  assert.match(customHtml, /inset\(0\.5px round 17\.5px\)/u)
  assert.match(customHtml, /1px solid #334455/u)
  const lightHtml = stageHtml({ theme: 'light', width: 98, height: 37, image: 'data:image/png;base64,AA' })
  assert.match(lightHtml, /#e4e6ea/u)
  assert.match(lightHtml, /border-radius: 12px/u)
  assert.equal(displayWidth(1000), 400)
  assert.equal(displayWidth(2400), 800)
})

test('clipping, PNG dimensions, and light/dark witness pair invariants hold', () => {
  assert.deepEqual(clipFor({ x: 3.2, y: 20.1, width: 22.6, height: 18 }, 5), {
    x: 0, y: 15, width: 31, height: 29, scale: 2,
  })
  assert.throws(() => clipFor({ x: 1430, y: 10, width: 11, height: 20 }, 0), /fully inside/u)
  assert.throws(() => clipFor({ x: 10, y: 10, width: 0, height: 20 }, 0), /visible/u)

  // The output scale does not follow the emulated device scale.
  const mobile = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }
  assert.deepEqual(clipFor({ x: 0, y: 0, width: 390, height: 844 }, 0, mobile), {
    x: 0, y: 0, width: 390, height: 844, scale: 2,
  })

  assert.deepEqual(pngSize(PNG_A), { width: 1, height: 1 })
  assert.throws(() => pngSize(Buffer.from('not a PNG')), /did not write a PNG/u)

  const light = { witness: ['ready', 'archived'], size: { width: 100, height: 100 }, sha256: 'light' }
  const dark = { ...light, sha256: 'dark' }
  assert.doesNotThrow(() => assertPair(light, dark))
  assert.throws(() => assertPair(light, light), /identical/u)
  assert.throws(() => assertPair(light, { ...dark, witness: ['archived', 'ready'] }), /different feature states/u)
  assert.throws(() => assertPair(light, { ...dark, size: { width: 100, height: 80 } }), /differ in size/u)
})

test('createPendingRun, scanPngDirectory, and commitStagedRun stage candidates and write atomically', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vitrine-shots-staging-'))
  try {
    const candidates = join(root, 'candidates')
    const outDir = join(root, 'published')

    const { pendingRun, destination } = await createPendingRun(candidates)
    assert.ok(pendingRun.includes('/.pending-'))
    assert.ok(destination.includes('/run-'))
    const targetDir = join(pendingRun, 'widget')
    await mkdir(targetDir, { recursive: true })
    await writeFile(join(targetDir, 'main-light.png'), PNG_A)
    await writeFile(join(targetDir, 'main-dark.png'), PNG_B)
    await writeFile(join(targetDir, 'ignored.txt'), 'not a png')

    const scanned = await scanPngDirectory(targetDir)
    assert.deepEqual(scanned.map(item => item.file), ['main-dark.png', 'main-light.png'])
    assert.deepEqual(scanned[0].size, { width: 1, height: 1 })

    const writtenEvents: string[] = []
    const committed = await commitStagedRun({
      pendingRun,
      destination,
      targets: [{ id: 'widget', outDir, records: scanned }],
      write: true,
      keepCandidates: true,
      metadata: { tool: 'vitrine-test' },
      onWriteFile: dest => writtenEvents.push(dest),
    })

    assert.equal(committed.destination, destination)
    assert.equal(committed.written.length, 2)
    assert.deepEqual(writtenEvents, committed.written)
    assert.equal(existsSync(pendingRun), false)
    assert.equal(existsSync(join(destination, 'run.json')), true)
    const manifest = JSON.parse(await readFile(join(destination, 'run.json'), 'utf8')) as { tool: string; targets: { id: string }[] }
    assert.equal(manifest.tool, 'vitrine-test')
    assert.deepEqual(manifest.targets.map(item => item.id), ['widget'])
    assert.deepEqual(await readFile(join(outDir, 'main-light.png')), PNG_A)
    assert.deepEqual(await readFile(join(outDir, 'main-dark.png')), PNG_B)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

/** Why this machine cannot drive Chrome, or `false`: sandboxes refuse the loopback port it debugs through. */
async function chromeUnavailable(): Promise<string | false> {
  try { resolveChrome() } catch { return 'Chrome is not installed' }
  const server = createServer()
  return new Promise(resolve => {
    server.once('error', error => resolve(error.message))
    server.listen(0, '127.0.0.1', () => server.close(() => resolve(false)))
  })
}

test('viewports take effect without `mobile`, and clips keep their pixel size at every device scale', { skip: await chromeUnavailable() }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vitrine-shots-viewport-'))
  const url = 'data:text/html,<meta name="viewport" content="width=device-width">'
  try {
    for (const mobile of [undefined, false, true]) {
      const page = await open(url, { viewport: { width: 640, height: 480, mobile } })
      try {
        await page.waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('meta'))`)
        assert.deepEqual(await page.eval('[innerWidth, innerHeight, devicePixelRatio, navigator.maxTouchPoints > 0]'), [640, 480, 2, mobile === true])
        assert.equal(await page.eval('/Android.+Mobile/.test(navigator.userAgent)'), mobile === true, 'mobile viewports advertise a phone user agent')
        const clip = { x: 0, y: 0, width: 100, height: 40 }
        const size = async (scale?: number) => pngSize(await readFile(await page.shot(join(dir, 'clip.png'), { ...clip, scale })))
        assert.deepEqual(await size(), { width: 200, height: 80 })
        assert.deepEqual(await size(1), { width: 100, height: 40 })
        // Scenes resize the page halfway through.
        await page.session.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 480, deviceScaleFactor: 1, mobile: false })
        assert.deepEqual(await size(), { width: 200, height: 80 })
      } finally {
        await page.close()
      }
    }
    await assert.rejects(open(url, { viewport: { width: -1, height: 480 } }), /Chrome rejected the viewport/u)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('Session rejects in-flight and new CDP commands once the socket closes', async () => {
  class MockSocket extends EventTarget {
    readyState: number = WebSocket.OPEN
    send(_payload: string) {}
    close() {
      this.readyState = WebSocket.CLOSED
      this.dispatchEvent(new Event('close'))
    }
  }
  const socket = new MockSocket()
  const session = new Session(socket as unknown as WebSocket)
  const pending = session.send('Runtime.evaluate', { expression: '1' })
  socket.close()
  await assert.rejects(() => pending, /connection to Chrome closed/u)
  await assert.rejects(() => session.send('Runtime.evaluate', { expression: '2' }), /connection to Chrome closed/u)
})
