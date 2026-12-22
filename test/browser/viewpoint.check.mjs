// The view cube, the viewpoint presets and the settings, in the software renderer by default.
// CHROMIUM_ARGS='["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]' runs it in WebGL.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox","--disable-webgl"]')
})
const out = '.documentation/viewpoint/'
mkdirSync(out, { recursive: true })
const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`)
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(45000)
  const url = server.resolvedUrls.local[0] + '?brand=northwind&view='
  await page.goto(url + 'vehicles')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: 'Export PNG' }).waitFor()
  const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  const download = async (name) => {
    const wait = page.waitForEvent('download')
    await button(name).click()
    return readFileSync(await (await wait).path())
  }
  const saved = async () => JSON.parse(await download('Save mockup'))
  const cube = page.locator('.view-cube')
  const press = async (id) => {
    const box = await cube.locator(`[data-cell="${id}"] polygon`).first().boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await settle()
  }
  await ready()
  console.log('3D renderer', await page.locator('.vehicle-stage').getAttribute('data-renderer'))
  assert.equal(await cube.getByRole('radio').count(), 17)

  // Start from a camera with its own target, to see that nothing but the direction changes.
  await page.locator('#vehicle-tab-configure').click()
  await page.locator('.vehicle-camera summary').click()
  const height = page.getByRole('spinbutton', { name: 'Height (m)', exact: true })
  await height.fill('1.2')
  await height.press('Enter')
  const before = await saved()
  await press('left-eye')
  assert.equal(await cube.getByRole('radio', { name: 'Left, eye level', exact: true }).getAttribute('aria-checked'), 'true')
  assert.equal(await button('Left').getAttribute('aria-pressed'), 'true')
  await press('left-high')
  const high = await saved()
  near(high.camera.azimuth, 0)
  near(high.camera.elevation, 40)
  for (const key of ['x', 'y', 'z', 'fov']) near(high.camera[key], before.camera[key], 1e-6)
  assert.deepEqual(high.layers, before.layers)

  const box = await cube.boundingBox()
  await page.mouse.move(box.x + 50, box.y + 60)
  await page.mouse.down()
  await page.mouse.move(box.x + 20, box.y + 40, { steps: 5 })
  await settle()
  assert.equal(await cube.locator('[aria-checked=true]').count(), 0, 'the cube turns during the drag')
  await page.mouse.up()
  const dragged = await saved()
  near(dragged.camera.azimuth, 33)
  near(dragged.camera.elevation, 18)

  await cube.locator('[tabindex="0"]').focus()
  const focused = () => page.evaluate(() => [document.activeElement.getAttribute('aria-label'), document.activeElement.getAttribute('aria-checked')])
  for (const [key, name] of [['ArrowRight', 'Rear, eye level'], ['ArrowUp', 'Rear, high'], ['ArrowUp', 'Above'], ['ArrowDown', 'Left, high'], ['ArrowLeft', 'Front left, high']]) {
    await page.keyboard.press(key)
    await settle()
    assert.deepEqual(await focused(), [name, 'true'])
  }

  await button('From the front left').click()
  await button('Raised').click()
  await button('50 mm').click()
  const normal = (await saved()).camera
  near(normal.fov, 26.99)
  await button('135 mm').click()
  const long = (await saved()).camera
  assert.ok(long.distance > normal.distance * 2, 'a long lens stands further back')
  await button('50 mm').click()
  near((await saved()).camera.distance, normal.distance)
  console.log('PASS View cube, presets and lenses keep the target and artwork')

  for (const name of ['Photo studio', 'Showroom', 'Road', 'Depot yard', 'Evening']) {
    await button(name).click()
    await settle()
    assert.equal(await button(name).getAttribute('aria-pressed'), 'true')
    await page.locator('.vehicle-stage').screenshot({ path: out + name.toLowerCase().replaceAll(' ', '-') + '.jpg' })
  }
  assert.equal((await saved()).backdrop, 'evening')
  const cornerOf = async () => page.evaluate(async (data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    return [...context.getImageData(0, 0, 1, 1).data]
  }, (await download('Export PNG')).toString('base64'))
  assert.equal((await cornerOf())[3], 255)
  await button('Transparent').click()
  await ready()
  assert.equal((await cornerOf())[3], 0, 'a transparent export stays transparent after a setting')
  await button('Road').click()
  await button('2D views').click()
  assert.equal(await cube.count(), 0)
  await button('3D').click()
  await page.reload()
  await ready()
  assert.equal(await page.locator('.vehicle-stage').getAttribute('data-backdrop'), 'road')
  console.log('PASS Settings are drawn, exported and kept')

  await page.setViewportSize({ width: 390, height: 844 })
  await settle()
  const overlaps = await page.evaluate(() => {
    const cube = document.querySelector('.view-cube').getBoundingClientRect()
    return [...document.querySelectorAll('.vehicle-stage button')].filter((item) => {
      const box = item.getBoundingClientRect()
      return box.left < cube.right && box.right > cube.left && box.top < cube.bottom && box.bottom > cube.top
    }).map((item) => item.textContent)
  })
  assert.deepEqual(overlaps, [])
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: out + 'mobile.jpg' })
  await page.goto(url + 'clothing')
  await page.locator('.apparel__preview').waitFor()
  await page.locator('#apparel-tab-product, [role=tab]').first().waitFor()
  assert.equal(await page.getByRole('group', { name: 'Setting', exact: true }).count(), 0, 'Clothing keeps the plain backgrounds')
  assert.deepEqual(errors, [])
  console.log('PASS Phone layout and Clothing')
} finally {
  await browser.close()
  await server.close()
}
