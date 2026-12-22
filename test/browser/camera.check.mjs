import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox","--disable-dev-shm-usage","--disable-webgl"]')
})
const out = '.documentation/camera-check/'
mkdirSync(out, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Keep the test canvas readable between frames, including when running with WebGL.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, opts) {
      return getContext.call(this, type, type === 'webgl2' ? { ...opts, preserveDrawingBuffer: true } : opts)
    }
  })
  page.setDefaultTimeout(60000)
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=vehicles')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: 'Export PNG' }).waitFor()
  const canvas = page.locator('.vehicle-stage canvas')
  const settle = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    )
  const configure = async () => {
    await ready()
    await page.locator('#vehicle-tab-configure').click()
    await page.getByRole('group', { name: 'Background', exact: true }).getByRole('button', { name: 'Transparent' }).click()
    await page.locator('#vehicle-tab-product').click()
    await full()
    await button('Perspective').click()
    await ready()
    await canvas.scrollIntoViewIfNeeded()
    await settle()
  }
  const orbit = async (dx, dy) => {
    const { x, y, width: w, height: h } = await canvas.boundingBox()
    await page.mouse.move(x + w * 0.4, y + h * 0.55)
    await page.mouse.down()
    await page.mouse.move(x + w * 0.4 + h * dx, y + h * (0.55 + dy), { steps: 5 })
    await page.mouse.up()
    await settle()
  }
  // On a phone the stage is a small preview while its settings are open; pressing it goes back up.
  const full = async () => {
    const peek = button('Back to the full preview')
    if (await peek.count()) { await peek.click(); await peek.waitFor({ state: 'detached' }) }
  }
  const save = async (id, { raster = false, escape = false } = {}) => {
    await settle()
    await full()
    const before = await canvas.evaluate((c) => c.toDataURL())
    await button('Convert to SVG').click()
    const d = page.locator('.vehicle-drawing')
    await d.locator('img,[role=alert]').first().waitFor()
    assert.equal(await d.locator('[role=alert]').count(), 0, await d.innerText())
    const img = d.locator('img')
    const result = await img.evaluate(async (e, before) => {
      const c = document.createElement('canvas')
      const input = new Image()
      input.src = before
      await Promise.all([e.decode(), input.decode()])
      c.width = input.naturalWidth
      c.height = input.naturalHeight
      const context = c.getContext('2d', { willReadFrequently: true })
      const draw = (image) => {
        context.clearRect(0, 0, c.width, c.height)
        context.drawImage(image, 0, 0, c.width, c.height)
        return context.getImageData(0, 0, c.width, c.height).data
      }
      const a = draw(input),
        b = draw(e)
      let union = 0,
        overlap = 0,
        area = 0,
        logoUnion = 0,
        logoOverlap = 0
      // A deliberately asymmetric magenta upload detects flipped or shifted UVs.
      const magenta = (pixels, i) => pixels[i - 3] > 70 && pixels[i - 1] > 70 && pixels[i - 2] < pixels[i - 3] * 0.6
      for (let i = 3; i < a.length; i += 4) {
        if (magenta(a, i) || magenta(b, i)) logoUnion++
        if (magenta(a, i) && magenta(b, i)) logoOverlap++
        if (a[i] >= 128) area++
        if (a[i] >= 128 || b[i] >= 128) union++
        if (a[i] >= 128 && b[i] >= 128) overlap++
      }
      return {
        area,
        logo: logoOverlap / logoUnion,
        iou: overlap / union,
        svg: decodeURIComponent(e.src.split(',')[1]),
        overflow: document.documentElement.scrollWidth > innerWidth
      }
    }, before)
    console.log(id, 'silhouette overlap', (result.iou * 100).toFixed(2) + '%', result.area, 'px')
    assert.ok(result.iou > 0.965)
    assert.ok(!result.overflow)
    const wait = page.waitForEvent('download')
    await button('Download SVG').click()
    const download = await wait
    assert.match(download.suggestedFilename(), /-camera\.svg$/)
    await download.saveAs(out + id + '.svg')
    const svg = readFileSync(out + id + '.svg', 'utf8')
    assert.ok(result.svg === svg)
    assert.match(svg, /<path id="vehicle-/)
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script|foreignObject/)
    assert.equal(svg.includes('<image '), raster)
    if (raster) {
      assert.match(svg, /href="data:image\/png;base64,/)
      assert.match(await d.innerText(), /embedded artwork/)
    }
    await page.screenshot({ path: out + id + '.jpg' })
    if (escape) await page.keyboard.press('Escape')
    else await button('Back to 3D').click()
    await d.waitFor({ state: 'hidden' })
    await settle()
    assert.ok(await canvas.evaluate((c, before) => c.toDataURL() === before, before), 'closing must leave the camera unchanged')
    return result
  }
  await ready()
  console.log('3D renderer', await page.locator('.vehicle-stage').getAttribute('data-renderer'))
  await page.locator('summary').filter({ hasText: 'Marked examples' }).click()
  await button('Tractor & trailer').click()
  await configure()
  const front = await save('semi')
  assert.match(front.svg, /id="art-layer-mark-1"/)
  assert.doesNotMatch(front.svg, /id="art-layer-mark-5"/)
  await orbit(0.39, 0.11)
  const side = await save('semi-orbit', { escape: true })
  assert.match(side.svg, /id="art-layer-mark-5"/)
  assert.doesNotMatch(side.svg, /id="art-layer-mark-1"/)
  await canvas.hover()
  await page.mouse.wheel(0, -260)
  await page.waitForTimeout(200)
  const zoomed = await save('semi-zoom')
  assert.ok(zoomed.area > side.area * 1.1)
  await button('2D views').click()
  assert.equal(await button('Convert to SVG').count(), 1, 'Manual elevations also support the camera exporter')
  await button('3D').click()
  await page.locator('[data-design="field-service"]').click()
  await configure()
  await orbit(0.37, 0.045)
  const pickup = await save('pickup')
  assert.match(pickup.svg, /id="art-wrap-right"/)
  assert.doesNotMatch(pickup.svg, /id="art-wrap-left"/)
  await page.locator('[data-design="site-crew"]').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await configure()
  await page.screenshot({ path: out + 'mobile.jpg' })
  const van = await save('van')
  assert.match(van.svg, /id="art-layer-legacy-left-body"/)
  await page.locator('#vehicle-tab-artwork').click()
  await page.locator('.mockup__layer.is-selected').getByRole('button', { name: /^Hide / }).click()
  const hidden = await save('van-hidden')
  assert.doesNotMatch(hidden.svg, /id="art-layer-legacy-left-body"/)
  await page.locator('.mockup__layer.is-selected').getByRole('button', { name: /^Show / }).click()
  const upload = page.locator('#vehicle-panel-artwork input[type=file]')
  await upload.setInputFiles({
    name: 'flag.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><path style="fill:#ff00ff" d="M6 4h88L9 45Z"/></svg>'
    )
  })
  await page.getByText('flag.svg', { exact: true }).waitFor()
  await page.locator('#vehicle-tab-product').click()
  await full()
  await button('Perspective').click()
  const flag = await save('van-logo')
  assert.match(flag.svg, /<path fill="(?:#ff00ff|rgb\(255, 0, 255\))" d="/)
  console.log('Logo overlap', (flag.logo * 100).toFixed(1) + '%')
  assert.ok(flag.logo > 0.81)
  await page.locator('#vehicle-tab-artwork').click()
  await upload.setInputFiles({
    name: 'sample.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><circle cx="50" cy="25" r="20" stroke="#085" stroke-width="8" fill="#fa0"/></svg>'
    )
  })
  await page.getByText('sample.svg', { exact: true }).waitFor()
  await save('van-upload', { raster: true })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
