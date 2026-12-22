// The vector drawing as a mode of the Vehicles and Clothing stages: what is moved on it moves in
// 3D, undo and the camera hold, and it works by keyboard, by touch and at phone width.
// Vehicles run in WebGL here, for the swing between the drawing and 3D; Clothing without it.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const launch = (args) => chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', ...args] })
const out = '.documentation/vector/'
mkdirSync(out, { recursive: true })
const near = (a, b, tolerance, label = '') => assert.ok(Math.abs(a - b) <= tolerance, `${label} ${a} is not ${b}`)

const open = async (browser, view, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=' + view)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const stage = page.locator('.vector-stage')
  const self = {
    page, errors, button, stage,
    marks: page.locator('.vector-stage__box'),
    ready: () => page.locator('.mockup__actions button:enabled').filter({ hasText: /Export PNG|Download SVG/ }).waitFor(),
    download: async (name) => {
      const wait = page.waitForEvent('download')
      await button(name).click()
      return readFileSync(await (await wait).path(), 'utf8')
    },
    saved: async () => JSON.parse(await self.download('Save mockup')),
    enter: async () => {
      await button('Vector').click()
      await page.locator('.vector-stage[data-shown=true]').waitFor()
      await page.waitForTimeout(250)
    },
    leave: async () => { await button('3D').click(); await stage.waitFor({ state: 'detached' }) },
    show: async (key, name) => {
      await stage.getByRole('group', { name: 'Drawing view' }).getByRole('button', { name, exact: true }).click()
      await page.locator(`.vector-stage[data-view=${key}]`).waitFor()
      await page.waitForTimeout(450)
    },
    drag: async (from, to, { cancel, shift } = {}) => {
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      if (shift) await page.keyboard.down('Shift')
      await page.mouse.move(to.x, to.y, { steps: 4 })
      if (cancel) await page.keyboard.press('Escape')
      await page.mouse.up()
      if (shift) await page.keyboard.up('Shift')
      await page.waitForTimeout(150)
    }
  }
  await self.ready()
  return self
}
const middle = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

const vehicles = async () => {
  const browser = await launch(['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
  try {
    const app = await open(browser, 'vehicles')
    const { page, button, stage, marks } = app
    assert.equal(await page.locator('.vehicle-stage').getAttribute('data-renderer'), 'webgl')
    const before = await app.saved()
    await app.enter()
    // It opens on the side the camera sees, and the camera is as it was.
    assert.equal(await stage.getAttribute('data-view'), 'left')
    const same = (a, b) => { for (const key of ['distance', 'fov', 'azimuth', 'elevation', 'x', 'y', 'z']) near(a[key], b[key], 1e-6, key) }
    same((await app.saved()).camera, before.camera)
    assert.ok(await stage.locator('path[id="left-paint"]').count())
    const layer = before.layers.find((item) => item.area.startsWith('left'))
    const box = await marks.first().boundingBox()
    const metre = box.width / layer.placement.width

    // Dragged on paper, it moves as far on the vehicle, as one step to undo.
    const at = middle(box)
    await app.drag(at, { x: at.x + 60, y: at.y })
    const placementNow = async () => (await app.saved()).layers.find((item) => item.id === layer.id).placement
    let now = await placementNow()
    near(now.u - layer.placement.u, 60 / metre, 0.02, 'moved')
    near((await marks.first().boundingBox()).x - box.x, 60, 1.5, 'drawn')
    assert.equal(await page.locator('#vehicle-tab-artwork').getAttribute('aria-selected'), 'true')
    await button('Undo').click()
    assert.deepEqual(await placementNow(), layer.placement)
    assert.equal(await button('Undo').isEnabled(), false)
    // The drawing itself follows, not just the box around the mark.
    await page.waitForTimeout(500)
    const file = async () => (await app.download('Download SVG')).match(/id="left-mark-\d+" transform="translate\((\S+) /)[1]
    const drawnAt = Number(await file())
    await app.drag(at, { x: at.x + 60, y: at.y })
    await page.waitForTimeout(500)
    near((Number(await file()) - drawnAt) / 60, (await marks.first().evaluate((node) => 1 / node.getScreenCTM().a)), 0.05, 'file')
    await button('Undo').click()

    // Escape puts it back, and leaves nothing to undo.
    await app.drag(at, { x: at.x + 40, y: at.y }, { cancel: true })
    assert.deepEqual(await placementNow(), layer.placement)
    assert.equal(await button('Undo').isEnabled(), false)
    // A corner resizes it; the round handle turns it, in steps with Shift.
    const corner = middle(await page.locator('.vector-stage__handle[data-handle=scale]').nth(2).boundingBox())
    await app.drag(corner, { x: at.x + (corner.x - at.x) * 0.7, y: at.y + (corner.y - at.y) * 0.7 })
    near((await placementNow()).width, layer.placement.width * 0.7, 0.03, 'resized')
    const turn = middle(await page.locator('.vector-stage__handle[data-handle=rotate]').boundingBox())
    const centre = middle(await marks.first().boundingBox())
    await app.drag(turn, { x: centre.x + 30, y: centre.y - 60 }, { shift: true })
    now = await placementNow()
    assert.equal(now.rotation, -30)
    await button('Undo').click()
    await button('Undo').click()
    // By keyboard: a centimetre at a time.
    await marks.first().focus()
    await page.keyboard.press('ArrowLeft')
    near((await placementNow()).u, layer.placement.u - 0.01, 1e-6, 'nudged')
    await button('Undo').click()

    // Zoom and pan change the drawing's window and nothing else.
    const width = () => page.locator('.vector-stage__paper > svg').evaluate((svg) => svg.viewBox.baseVal.width)
    const fit = await width()
    await page.mouse.move(at.x, at.y)
    await page.mouse.wheel(0, -200)
    await page.waitForTimeout(100)
    assert.ok(await width() < fit * 0.9)
    await button('Zoom in').click()
    await button('Outlines').click()
    await stage.screenshot({ path: out + 'outlines.png' })
    assert.equal(await stage.locator('path[id="left-paint"]').evaluate((path) => getComputedStyle(path).fill), 'none')
    await button('Outlines').click()
    await button('Fit').click()
    await page.waitForTimeout(400)
    near(await width(), fit, 0.01, 'fit')
    assert.deepEqual(await placementNow(), layer.placement)

    // All the sides at once; artwork chosen in the list comes into view.
    await app.show('sheet', 'All views')
    assert.equal(await marks.count(), before.layers.length)
    await stage.screenshot({ path: out + 'sheet.png' })
    await app.show('front', 'Front')
    await page.locator(`[data-layer-id="${before.layers.find((item) => item.area.startsWith('right')).id}"]`).click()
    await page.locator('.vector-stage[data-view=right]').waitFor()
    // A locked layer can be chosen and not moved.
    await page.locator('.mockup__layer.is-selected').getByRole('button', { name: /^Lock / }).click()
    await page.waitForTimeout(400)
    const locked = await app.saved()
    assert.equal(await page.locator('.vector-stage__handle').count(), 0)
    const fixed = middle(await marks.first().boundingBox())
    await app.drag(fixed, { x: fixed.x - 50, y: fixed.y })
    assert.deepEqual((await app.saved()).layers, locked.layers)

    await app.leave()
    assert.equal(await page.locator('.vehicle-stage').getAttribute('data-projection'), 'perspective')
    const after = await app.saved()
    same(after.camera, locked.camera)
    // Changing one's mind on the way back.
    await app.enter()
    await button('3D').click()
    await page.waitForTimeout(120)
    await button('Vector').click()
    await page.waitForTimeout(2500)
    assert.equal(await stage.getAttribute('data-shown'), 'true')
    // Another vehicle is shown whole, however far in the last one was.
    await button('Zoom in').click()
    await button('Zoom in').click()
    await page.locator('#vehicle-tab-product').click()
    await page.locator('[data-design="site-crew"]').click()
    await app.ready()
    await page.waitForTimeout(2500)
    const shownWhole = await page.locator('.vector-stage__paper > svg').evaluate((svg) => [svg.viewBox.baseVal.width, svg.querySelector('.vector-stage__drawing').getBBox().width])
    assert.ok(shownWhole[0] > shownWhole[1] * 0.98, String(shownWhole))
    await app.leave()
    // From the parallel views too, and to them.
    await button('2D views').click()
    await app.enter()
    await button('2D views').click()
    await stage.waitFor({ state: 'detached' })
    assert.equal(await page.locator('.vehicle-stage').getAttribute('data-projection'), 'orthographic')
    // Leaving straight away, before anything is drawn, still arrives.
    await button('3D').click()
    await button('Vector').click()
    await app.leave()
    assert.deepEqual(app.errors, [])
    console.log('PASS vehicles: edit on the drawing, undo, zoom, views, camera')
  } finally { await browser.close() }
}

const touch = async () => {
  const browser = await launch(['--disable-webgl'])
  try {
    const app = await open(browser, 'vehicles', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const { page, stage, marks } = app
    await app.enter()
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(await overflow() <= 0)
    const paper = await page.locator('.vector-stage__paper').boundingBox()
    assert.ok(paper.y >= 0 && paper.y + paper.height <= 844, 'the drawing is on screen')
    const width = () => page.locator('.vector-stage__paper > svg').evaluate((svg) => svg.viewBox.baseVal.width)
    const fit = await width()
    const cdp = await page.context().newCDPSession(page)
    const fingers = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
    const [x, y] = [paper.x + paper.width / 2, paper.y + 30]
    await fingers('touchStart', [x - 30, y], [x + 30, y])
    await fingers('touchMove', [x - 60, y], [x + 60, y])
    await fingers('touchMove', [x - 90, y], [x + 90, y])
    await fingers('touchEnd')
    await page.waitForTimeout(150)
    near(await width() / fit, 1 / 3, 0.05, 'pinched')
    await app.button('Fit').click()
    await page.waitForTimeout(400)
    const first = await app.saved()
    const at = middle(await marks.first().boundingBox())
    await fingers('touchStart', [at.x, at.y])
    for (const step of [8, 16, 24]) await fingers('touchMove', [at.x + step, at.y])
    await fingers('touchEnd')
    await page.waitForTimeout(500)
    assert.notDeepEqual((await app.saved()).layers, first.layers)
    await page.screenshot({ path: out + 'phone.png' })
    // Five choices in one row, and the zoom clear of them.
    for (const [key, name] of [['sheet', 'All views'], ['front', 'Front'], ['top', 'Above']]) { await app.show(key, name); await stage.screenshot({ path: `${out}phone-${key}.png` }) }
    await app.leave()
    assert.ok(await overflow() <= 0)
    assert.deepEqual(app.errors, [])
    console.log('PASS phone: pinch, drag, fits the page')
  } finally { await browser.close() }
}

const clothing = async () => {
  const browser = await launch(['--disable-webgl'])
  try {
    const app = await open(browser, 'clothing')
    const { page, button, stage, marks } = app
    await app.enter()
    assert.equal(await stage.getAttribute('data-view'), 'front')
    const before = await app.saved()
    const layer = before.layers[0]
    const box = await marks.first().boundingBox()
    const at = middle(box)
    await app.drag(at, { x: at.x - 6, y: at.y + 6 })
    await app.ready()
    const moved = (await app.saved()).layers[0]
    const mm = box.width / layer.widthMm
    near(moved.xMm - layer.xMm, -6 / mm, 1, 'across')
    near(moved.yMm - layer.yMm, 6 / mm, 1, 'down')
    await button('Undo').click()
    await app.ready()
    assert.deepEqual((await app.saved()).layers, before.layers)
    await app.drag(at, { x: at.x - 6, y: at.y + 6 }, { cancel: true })
    await app.ready()
    assert.deepEqual((await app.saved()).layers, before.layers)
    assert.equal(await button('Undo').isEnabled(), false)
    await page.waitForTimeout(500)
    for (const [key, name] of [['sheet', 'All views'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['front', 'Front']]) {
      await app.show(key, name)
      const svg = await app.download('Download SVG')
      assert.match(svg, /-cloth"/)
      assert.doesNotMatch(svg, /<image |NaN|undefined|Infinity/)
      assert.equal(svg.match(/id="\w+-mark-\d+"/g)?.length ?? 0, ['sheet', 'front'].includes(key) ? before.layers.length : 0)
      await stage.screenshot({ path: `${out}clothing-${key}.png` })
    }
    // The other garments, and their artwork.
    for (const design of ['client-visits', 'event-team', 'site-crew']) {
      await page.locator('#apparel-tab-product').click()
      await page.locator(`[data-design="${design}"]`).click()
      await app.ready()
      await page.waitForTimeout(2500)
      const count = (await app.saved()).layers.length
      await app.show('sheet', 'All views')
      assert.equal((await app.download('Download SVG')).match(/id="\w+-mark-\d+"/g).length, count, design)
      await stage.screenshot({ path: `${out}clothing-${design}.png` })
    }
    await app.leave()
    assert.deepEqual(app.errors, [])
    console.log('PASS clothing: edit on the drawing, undo, four views, three garments')
  } finally { await browser.close() }
}

try {
  const only = process.argv[2]
  const results = await Promise.allSettled(Object.entries({ vehicles, touch, clothing }).filter(([name]) => !only || name === only).map(([, run]) => run()))
  const failed = results.filter((result) => result.status === 'rejected')
  for (const { reason } of failed) console.error(reason)
  if (failed.length) process.exitCode = 1
} finally { await server.close() }
