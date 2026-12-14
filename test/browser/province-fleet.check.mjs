// Exercise the catalog pack and the portable pack in separate browser contexts.
// Set BC_FLEET_PACK to verify a locally downloaded Province catalog ZIP too.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { checkPickupPanels } from './pickup-panels.mjs'

const out = process.env.SCREENSHOT_DIR ?? '.documentation/province-check'
mkdirSync(out, { recursive: true })
const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox","--disable-webgl"]')
})
const base = server.resolvedUrls.local[0]
const errors = []
async function check(pack, tag) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, hasTouch: true })
  page.setDefaultTimeout(30000)
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.log('Page error', error.message.slice(0, 180))
  })
  const url = base + '?brand=bc-province-1977&view='
  const btn = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: 'Export PNG' }).waitFor()
  const shot = async (name) => {
    await page.waitForTimeout(350)
    await page.screenshot({ path: out + '/' + tag + '-' + name + '.jpg', quality: 85 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflows')
  }
  const download = async (name) => {
    const waiting = page.waitForEvent('download')
    await btn(name).click()
    return readFileSync(await (await waiting).path(), 'utf8')
  }
  const project = async () => JSON.parse(await download('Save mockup'))
  const draft = () => page.evaluate(() => localStorage.getItem('brandkit-vehicle-mockup:bc-province-1977'))
  const choose = async (name, value) => {
    await page.getByRole('combobox', { name, exact: true }).click()
    await page.getByRole('option', { name: value, exact: true }).click()
  }
  try {
    const fixture = base + 'bc-fleet-fixture.zip'
    await page.route(fixture, (route) => route.fulfill({ body: readFileSync(pack), contentType: 'application/zip' }))
    await page.goto(url + 'vehicles&url=' + encodeURIComponent(fixture))
    await ready()
    await shot('pickup')
    const initial = await project()
    assert.equal(initial.manualView, 'V08-pickup-perspective')
    assert.equal(initial.paint, '#ce222c')
    assert.equal(initial.layers.length, 7)
    assert.ok(initial.layers.every((l) => l.artwork.kind === 'upload'))
    assert.equal(await page.locator('[data-design^="bc-"]').count(), 12)
    assert.equal(await page.locator('[data-design="field-service"]').count(), 0)
    // Relative positions of the visible V08 crest and unit on one tailgate.
    const canvas = page.locator('.vehicle-stage__canvas')
    const pick = async (x, y, id) => {
      await canvas.scrollIntoViewIfNeeded()
      const rect = await canvas.boundingBox()
      const px = rect.x + rect.width * x, py = rect.y + rect.height * y
      await page.mouse.click(px, py)
      await page.locator('.vehicle-stage[data-selected-layer="' + id + '"][data-mode=edit]').waitFor({timeout: 4000})
      await page.locator('.vehicle-ink').waitFor()
    }
    await pick(.708, .515, 'mark-5')
    await shot('ink')
    const palette = page.getByRole('group', { name: 'Artwork colour', exact: true })
    await btn('Equipment yellow', palette).click()
    await page.waitForFunction(() => document.querySelector('.vehicle-ink img')?.src.includes('%23f4df00'))
    const edited = await project()
    assert.equal(edited.layers[4].artwork.ink, '#f4df00')
    assert.equal(edited.layers[5].artwork.ink, undefined)
    assert.equal(edited.layers[4].artwork.upload.dataUrl, initial.layers[4].artwork.upload.dataUrl)
    assert.deepEqual(edited.camera, initial.camera)
    await btn('Convert to SVG').click()
    const tinted = await download('Download SVG')
    assert.match(tinted, /fill="#f4df00"/)
    await btn('Close drawing').click()
    await btn('Restore original').click()
    await page.waitForFunction(() => !document.querySelector('.vehicle-ink img')?.src.includes('%23f4df00'))
    await pick(.844, .477, 'mark-6')
    await page.locator('#vehicle-tab-configure').click()
    await btn('G17 paint').click()
    assert.equal((await project()).paint, '#56595b')
    await btn('V08 paint').click()
    assert.equal((await project()).paint, '#ce222c')
    await page.locator('#vehicle-tab-product').click()
    await page.setViewportSize({ width: 375, height: 840 })
    await page.waitForTimeout(450)
    await canvas.scrollIntoViewIfNeeded()
    const phoneRect = await canvas.boundingBox()
    await page.touchscreen.tap(phoneRect.x + phoneRect.width * .25, phoneRect.y + phoneRect.height * .52)
    await page.locator('.vehicle-stage[data-selected-layer="mark-1"][data-mode=edit]').waitFor({ timeout: 5000 })
    await shot('touch')
    assert.ok(await palette.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
    await btn('Manual black', palette).click()
    await page.waitForFunction(() => document.querySelector('.vehicle-ink img')?.src.includes('%23252823'))
    await page.reload()
    await ready()
    assert.equal((await project()).layers[0].artwork.ink, '#252823')
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.locator('#vehicle-tab-artwork').click()
    await btn('Restore original').click()
    await page.waitForFunction(() => !document.querySelector('.vehicle-ink img')?.src.includes('%23252823'))
    await page.locator('#vehicle-tab-product').click()
    await btn('Compare models').click()
    const ref = page.locator('.pickup-compare img')
    await ref.evaluate((img) => img.decode())
    await shot('compare')
    await choose('Reference pickup', '1970 pickup')
    await choose('Comparison angle', 'Rear')
    assert.match(await ref.getAttribute('src'), /70-rear/)
    const rear = await project()
    assert.equal(rear.camera.view, 'rear')
    assert.deepEqual(rear.layers, initial.layers)
    await btn('Convert to SVG').click()
    const svg = await download('Download SVG')
    checkPickupPanels(svg, rear)
    await btn('Close drawing').click()
    await page.setViewportSize({ width: 375, height: 840 })
    await choose('Comparison angle', 'Door detail')
    assert.equal((await project()).camera.frame.width, 1.92)
    await ref.evaluate((img) => img.decode())
    await shot('mobile')
    await btn('Close comparison').click()
    await page.locator('[data-design="bc-g16-van"]').click()
    await page.waitForFunction(() => document.querySelector('.mockup__title')?.textContent.includes('panel van'))
    await ready()
    assert.equal((await project()).manualView, 'V10-van-perspective')
    assert.equal(await btn('Compare models').count(), 0)
    await page.reload()
    await ready()
    assert.equal((await project()).manualView, 'V10-van-perspective')
    const saved = await draft()
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.goto(url + 'overview')
    await btn('Open the G17 pickup').click()
    await ready()
    assert.equal((await project()).manualView, 'G17-pickup')
    await page.locator('#vehicle-tab-review').click()
    const files = await page.locator('.fleet-downloads a').evaluateAll((links) => links.map((a) => a.href))
    assert.equal(files.length, 8)
    for (const file of files) {
      const response = await page.request.head(file)
      assert.ok(response.ok() && Number(response.headers()['content-length']) > 30000, file)
    }
    await btn('← Back to Overview').click()
    await btn('Open the G17 pickup').waitFor()
    assert.equal(await draft(), saved)
    await page.goto(url + 'setup&section=vehicles')
    await btn('Open 1977 pickup · Chevrolet C10 in Vehicles').waitFor()
    await shot('setup')
    await btn('Open 1977 pickup · Chevrolet C10 in Vehicles').click()
    await ready()
    assert.equal((await project()).manualView, 'V08-pickup-perspective')
    assert.equal(await draft(), saved)
    await page.goto(url + 'templates&template=illustrated-v09-pickup-rear')
    await btn('Open V09 in Vehicles').click()
    await ready()
    assert.equal((await project()).manualView, 'V09-pickup-rear')
    await btn('← Back to Templates').click()
    await btn('Open V09 in Vehicles').waitFor()
    await page.goto(url + 'guide&book=guide&page=guide-08')
    await page.locator('.guides__page').evaluate((el) => el.decode())
    await shot('guide')
    await btn('Inspect 1977 panel van · V11 · Rear doors').click()
    await ready()
    assert.equal((await project()).manualView, 'V11-van-rear')
    await page.goto(url + 'guide&connected=illustrated-g17-pickup')
    await btn('Open G17 in Vehicles').click()
    await ready()
    assert.equal((await project()).manualView, 'G17-pickup')
    assert.equal(await draft(), saved)
    assert.deepEqual(errors, [])
    console.log('PASS', tag, 'BC fleet, cameras, SVG, layouts, draft, guide and template links')
  } catch (e) {
    console.error(page.url(), (await page.locator('body').innerText()).slice(0, 730))
    await page.screenshot({ path: out + '/' + tag + '-failed.jpg' })
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (process.env.BC_FLEET_PACK) await check(process.env.BC_FLEET_PACK, 'catalog')
  await check('public/examples/bc-province-1977/bc-province-1977-fleet.zip', 'portable')
} finally {
  await browser.close()
  await server.close()
}
