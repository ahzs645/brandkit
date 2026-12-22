// Run after the production build. Use BC_FLEET_PACK for the Province catalog ZIP.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import assert from 'node:assert/strict'

const out = process.env.SCREENSHOT_DIR ?? '.documentation/guides'
mkdirSync(out, { recursive: true })
const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox"]')
})
const page = await browser.newPage({ viewport: { width: 1360, height: 880 } })
const errors = []
page.on('pageerror', e => errors.push(e.message))
const btn = name => page.getByRole('button', { name, exact: true })
const shot = async name => {
  await page.waitForTimeout(250)
  await page.screenshot({ path: out + '/guide-' + name + '.jpg', quality: 90 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  assert.equal(await page.locator('select:visible').count(), 0)
  assert.equal(await page.getByRole('alert').count(), 0)
}
const base = server.resolvedUrls.local[0]
const brand = 'bc-province-1977'
const fixture = base + 'guide-test.zip'
const pack = process.env.BC_FLEET_PACK ?? 'public/examples/bc-province-1977/bc-province-1977-fleet.zip'
const url = base + '?brand=' + brand + '&view=guide&'
try {
  await page.route(fixture, route => route.fulfill({ body: readFileSync(pack), contentType: 'application/zip' }))
  await page.route('https://projects.ahmadjalil.com/builds/configs/**', route => route.abort())
  await page.goto(url + 'builder=adaptive&url=' + encodeURIComponent(fixture))
  await page.locator('.gb-paper canvas').first().waitFor({ timeout: 60000 })
  await shot('adaptive')
  const withinStage = await page.locator('.gb-paper').evaluate(el => el.scrollHeight <= el.clientHeight + 1)
  assert.ok(withinStage, 'A whole page fits the initial viewport')
  await btn('Next page').click()
  await page.getByRole('region', { name: 'Page preview' }).getByRole('img', { name: 'Page 2 of 11' }).waitFor()
  await btn('Go to page 4').click()
  await page.getByRole('region', { name: 'Page preview' }).getByRole('img', { name: 'Page 4 of 11' }).waitFor()
  await page.getByRole('combobox', { name: 'Zoom' }).click()
  await page.getByRole('option', { name: 'Fit width' }).click()
  assert.ok(await page.locator('.gb-paper').evaluate(el => el.scrollHeight > el.clientHeight))
  await shot('zoom')
  await page.getByRole('combobox', { name: 'Zoom' }).click()
  await page.getByRole('option', { name: 'Fit page' }).click()
  await btn('Go to page 1').click()
  await btn('Export').click()
  await shot('exports')
  await page.keyboard.press('Escape')
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Fleet standards')
  await page.locator('.pdf-pages__status').waitFor({ state: 'hidden', timeout: 45000 })
  const pages = Number(await page.locator('.pdf-pages__list').getAttribute('data-pages'))
  assert.equal(pages, 11, 'The nine BC topics, cover and closing notes fit without orphaned references')
  const download = async (name, ext) => {
    const pending = page.waitForEvent('download', { timeout: 45000 })
    await btn('Export').click()
    await page.getByRole('menuitem', { name: new RegExp('^' + name) }).click()
    const file = await pending
    assert.ok(file.suggestedFilename().endsWith(ext))
    const bytes = readFileSync(await file.path())
    writeFileSync(out + '/guide.' + ext, bytes)
    console.log(name, bytes.length)
    return bytes
  }
  const pdf = await download('PDF', 'pdf')
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
  assert.deepEqual(await download('PDF', 'pdf'), pdf)
  const word = unzipSync(await download('Word', 'docx'))
  assert.match(strFromU8(word['word/document.xml']), /Fleet standards/)
  const slides = unzipSync(await download('PowerPoint', 'pptx'))
  assert.ok(slides['ppt/slides/slide1.xml'])
  assert.match((await download('Print HTML', 'html')).toString(), /Fleet standards/)
  console.log('PASS', pages, 'PDF preview pages, cached PDF, Word, PowerPoint and HTML')
  await page.setViewportSize({ width: 375, height: 820 })
  await shot('edit-phone')
  const previewTab = page.getByRole('tab', { name: 'Preview', exact: true })
  await previewTab.click()
  await page.locator('.gb-paper canvas').first().waitFor()
  await shot('preview-phone')
  await btn('Next page').click()
  await page.getByRole('tab', { name: 'Edit', exact: true }).click()
  await page.waitForTimeout(150)
  await previewTab.click()
  await page.getByRole('region', { name: 'Page preview' }).getByRole('img', { name: 'Page 2 of 11' }).waitFor()
  const dockTop = await page.locator('.edit-preview__bar:visible').evaluate(el => el.getBoundingClientRect().top)
  assert.ok(await page.locator('.gb-paper:visible').evaluate(el => el.getBoundingClientRect().bottom) <= dockTop, 'Dock stays clear of the preview')

  for (const [label, mode] of [['Original layout', 'authored'], ['Manual pages', 'manual']]) {
    await btn(label).click()
    await shot(mode + '-phone')
    await previewTab.click()
    await page.locator('.gb-paper:visible img').evaluate(img => img.decode())
    await shot(mode + '-preview-phone')
    await page.setViewportSize({ width: 1360, height: 880 })
    await shot(mode)
    await page.setViewportSize({ width: 375, height: 820 })
  }
  await btn('Back to guides').click()
  await page.locator('.guides__thumb').first().waitFor()
  await shot('home-phone')
  await page.setViewportSize({ width: 1360, height: 880 })
  const thumbs = page.locator('.guides__thumb')
  assert.equal(await thumbs.count(), 9)
  // Each is drawn when its turn comes.
  await page.waitForFunction(() => document.querySelectorAll('.guides__thumb img').length === 9)
  await thumbs.evaluateAll(buttons => Promise.all(buttons.map(b => b.querySelector('img').decode())))
  await shot('home')
  await thumbs.nth(7).click()
  await btn('Edit this page in Guide builder').click()
  await page.locator('.gb-paper img').evaluate(img => img.decode())
  assert.match(await page.getByRole('combobox', { name: 'Preview page' }).innerText(), /Vehicles/i)
  await shot('vehicles')
  await btn('Previous page').click()
  await page.getByRole('textbox', { name: 'Page title', exact: true }).fill('Updated wording')
  assert.match(await page.getByRole('combobox', { name: 'Preview page' }).innerText(), /Updated wording/)
  await btn('Settings').click()
  const settings = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /^Save settings/ }).click()
  const saved = JSON.parse(readFileSync(await (await settings).path(), 'utf8'))
  assert.equal(saved.options.values['guide-07.title'], 'Updated wording')
  await btn('Back to guides').click()
  await page.locator('.guides__page').waitFor()
  assert.ok(page.url().includes('page=guide-08'))
  await page.setViewportSize({ width: 320, height: 720 })
  await shot('reader-phone')
  const gap = await page.evaluate(() => document.querySelector('.guides__viewer').getBoundingClientRect().top - document.querySelector('.guides__page-head').getBoundingClientRect().bottom)
  assert.ok(gap >= 0, 'The reader toolbar stays clear of the artwork')
  console.log('PASS guide shelf, direct page editing, settings file and return to reader')
  await page.setViewportSize({ width: 375, height: 820 })
  await page.goto(url + 'connected=gu-card')
  await page.locator('.cm-paper svg').first().waitFor()
  await shot('connected-phone')
  await page.getByRole('tab', { name: 'Edit', exact: true }).click()
  await page.getByRole('combobox', { name: 'Element to edit' }).waitFor()
  await shot('connected-edit-phone')
  await page.getByRole('tab', { name: 'Preview', exact: true }).click()
  await page.setViewportSize({ width: 1360, height: 880 })
  await shot('connected')
  await page.emulateMedia({ colorScheme: 'dark' })
  await shot('connected-dark')
  await page.goto(url + 'builder=adaptive')
  await page.locator('.gb-paper canvas').first().waitFor({ timeout: 60000 })
  await shot('adaptive-dark')
  assert.deepEqual(errors, [])
  console.log('PASS guide modes, connected diagrams, mobile dock and dark mode')
} catch (error) {
  console.log(errors, (await page.locator('body').innerText()).slice(-650))
  await page.screenshot({ path: out + '/guide-failure.jpg' })
  throw error
} finally {
  await browser.close()
  await server.close()
}
