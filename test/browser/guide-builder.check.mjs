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
  await page.locator('.pdf-pages__list canvas').first().waitFor({ timeout: 60000 })
  await shot('adaptive')
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Fleet standards')
  await page.locator('.pdf-pages__status').waitFor({ state: 'hidden', timeout: 45000 })
  const pages = Number(await page.locator('.pdf-pages__list').getAttribute('data-pages'))
  assert.equal(pages, 11, 'The nine BC topics, cover and closing notes fit without orphaned references')
  const download = async (name, ext) => {
    const pending = page.waitForEvent('download', { timeout: 45000 })
    await btn(name).click()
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
  const previewTab = page.getByRole('tab', { name: 'Preview & export' })
  await previewTab.click()
  await page.locator('.pdf-pages__list canvas').first().waitFor()
  await shot('preview-phone')
  for (const [label, mode] of [['Original guide layout', 'authored'], ['Manual pages', 'manual']]) {
    await page.locator('.gb-mode-picker button').filter({ hasText: label }).click()
    await shot(mode + '-phone')
    await previewTab.click()
    await page.locator('.gb-paper:visible img').evaluate(img => img.decode())
    await shot(mode + '-preview-phone')
    await page.setViewportSize({ width: 1360, height: 880 })
    await shot(mode)
    await page.setViewportSize({ width: 375, height: 820 })
  }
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
  await page.locator('.pdf-pages__list canvas').first().waitFor({ timeout: 60000 })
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
