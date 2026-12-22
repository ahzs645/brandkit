import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright'

const out = '.documentation/drawings'
mkdirSync(out, { recursive: true })
const server = await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-webgl', '--disable-dev-shm-usage'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => { console.error(e.message); errors.push(e.message) })
  const button = (name) => page.getByRole('button', { name, exact: true })
  // The vector drawing is a mode of the stage: open it, and choose what it shows.
  const vectors = page.locator('.vector-stage')
  const openVectors = async () => {
    await button('Vector').click()
    await page.locator('.vector-stage[data-shown=true]').waitFor()
  }
  const showVectors = async (key, label) => {
    await vectors.getByRole('group', { name: 'Drawing view' }).getByRole('button', { name: label, exact: true }).click()
    await page.locator(`.vector-stage[data-view=${key}]`).waitFor()
  }
  const closeVectors = async () => {
    await button('3D').click()
    await vectors.waitFor({ state: 'detached' })
  }
  const download = async (name, file) => {
    const pending = page.waitForEvent('download')
    await button(name).click()
    await (await pending).saveAs(file)
    return readFileSync(file)
  }
  const sizes = [1440, 390]
  const capture = async (name) => {
    for (const width of sizes) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
      await page.evaluate(async () => { await document.fonts.ready; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))) })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: `${out}/${name}-${width}.jpg` })
    }
    await page.setViewportSize({ width: 1440, height: 960 })
  }
  for (const kind of ['vehicles', 'clothing']) {
    await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=' + kind)
    const id = kind === 'vehicles' ? 'vehicle' : 'apparel'
    const ready = async () => {
      await page.locator(kind === 'vehicles' ? '.vehicle-stage[data-preview=model]' : '.apparel-stage[data-ready=true]').waitFor()
      await page.locator('.mockup__actions button:enabled').last().waitFor()
    }
    await ready()
    if (kind === 'vehicles') for (const name of ['site-crew', 'client-visits', 'field-service', 'event-team']) {
      await page.locator(`[data-design="${name}"]`).click()
      await page.locator(`[data-design="${name}"][aria-pressed=true]`).waitFor()
      await ready()
      if (name === 'site-crew' || name === 'client-visits') await capture(name)
      await openVectors()
      for (const [key, label] of Object.entries({ sheet: 'All views', left: 'Left', right: 'Right', rear: 'Rear', front: 'Front', top: 'Above' })) {
        await showVectors(key, label)
        const svg = (await download('Download SVG', `${out}/${name}-${key}.svg`)).toString()
        assert.match(svg, /<path id=".*?-paint"/)
        assert.doesNotMatch(svg, /<image |NaN|undefined|Infinity/)
        // The projection must include both ends of the real model, even if
        // the GLB's origin was at the front axle or nose before normalization.
        if (key === 'left' || key === 'right') {
          const paint = svg.match(/<path id="[^"]+-paint" fill="[^"]+" d="([^"]+)"/)[1]
          const xs = [...paint.matchAll(/(\d+),/g)].map((match) => Number(match[1]))
          assert.ok(Math.min(...xs) < 150 && Math.max(...xs) > 1670, name + ' ' + key + ' incomplete')
        }
        if (key === 'sheet') {
          assert.match(svg, /id="left-artwork"/)
          assert.match(svg, /id="right-artwork"/)
          if (name === 'site-crew') assert.match(svg, /id="top-mark-/)
          if (name === 'field-service') assert.match(svg, /id="right-wrap"/)
        }
        await vectors.screenshot({ path: `${out}/${name}-${key}.png` })
      }
      await closeVectors()
      if (name === 'site-crew') {
        await page.setViewportSize({ width: 390, height: 844 })
        await page.locator('#vehicle-tab-artwork').click()
        await page.locator('.mockup__layer.is-selected').getByRole('button', { name: /^Hide / }).click()
        await openVectors()
        await showVectors('sheet', 'All views')
        const sheet = (await download('Download SVG', `${out}/${name}-hidden.svg`)).toString()
        assert.equal(sheet.match(/id="\w+-mark-\d+"/g)?.length, 3)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await closeVectors()
        await page.locator('.mockup__layer.is-selected').getByRole('button', { name: /^Show / }).click()
        await page.locator('#vehicle-tab-product').click()
        await page.setViewportSize({ width: 1440, height: 960 })
        console.log('PASS mobile export from Artwork omits the hidden mark')
      }
      console.log('PASS', name, 'sheet + five elevations')
    }
    await page.locator(`#${id}-tab-configure`).click()
    const background = page.getByRole('group', { name: 'Background', exact: true })
    for (const colour of ['#f4e0d2', 'transparent']) {
      await background.getByRole('button', { name: colour === 'transparent' ? 'Transparent' : 'Custom' }).click()
      if (colour !== 'transparent') {
        await page.getByLabel('Background hex').fill(colour)
        await capture(kind + '-background')
      }
      await ready()
      const saved = await download('Save mockup', `${out}/${kind}-${colour}.json`)
      assert.equal(JSON.parse(saved).backdrop, colour)
      const png = await download('Export PNG', `${out}/${kind}-${colour}.png`)
      const corner = await page.evaluate(async (src) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + src
        await img.decode()
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(img, 0, 0)
        return [...ctx.getImageData(0, 0, 1, 1).data]
      }, png.toString('base64'))
      assert.deepEqual(corner, colour === 'transparent' ? [0, 0, 0, 0] : [244, 224, 210, 255])
      console.log('PASS', kind, colour, 'PNG + JSON')
    }
    await button('Undo').click()
    await page.locator('[data-backdrop="#f4e0d2"]').first().waitFor({ state: 'attached' })
  }
  assert.deepEqual(errors, [])
} finally { await browser.close(); await server.close() }
