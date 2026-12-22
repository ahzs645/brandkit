// Smoke-test every available section through the directory on the built site.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { BC_BOOKS } from '../../manuals/bc/index.js'

const server = process.env.BASE_URL ? null : await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const url = (process.env.BASE_URL ?? server.resolvedUrls.local[0]) + '?brand=northwind'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-webgl', '--disable-dev-shm-usage'] })
const output = '.documentation/sections'
mkdirSync(output, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors = []
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`) })
  await page.goto(url)
  const open = () => page.getByRole('button', { name: 'All sections', exact: true }).click()
  await open()
  const dialog = page.getByRole('dialog', { name: 'All sections' })
  const sections = await dialog.locator('strong').allTextContents()
  assert.equal(sections.length, 22)
  await page.screenshot({ path: output + '/directory.jpg' })
  await dialog.getByRole('searchbox').fill('wrap')
  assert.deepEqual(await dialog.locator('strong').allTextContents(), ['Vehicles'])
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  for (const title of sections) {
    await open()
    await dialog.getByText(title, { exact: true }).click()
    await page.waitForFunction(() => {
      const text = document.querySelector('main')?.innerText.trim()
      return text && text !== 'Loading…'
    })
    const id = new URL(page.url()).searchParams.get('view') ?? 'overview'
    if (id === 'vehicles') await page.locator('.vehicle-stage[data-preview=model]').waitFor()
    if (id === 'clothing') await page.locator('.apparel-stage[data-ready=true]').waitFor()
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
      await page.evaluate(async () => { await document.fonts.ready; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))) })
      const active = page.locator('.tabs [aria-current="page"]')
      if (await active.count()) assert.ok(await active.evaluate((button) => {
        const tab = button.getBoundingClientRect()
        const row = button.parentElement.getBoundingClientRect()
        return tab.left >= row.left - 1 && tab.right <= row.right + 1
      }), id + ' active tab out of view at ' + width)
      const actual = await page.evaluate(() => document.documentElement.scrollWidth)
      if (actual > width) errors.push(`${id} extends to ${actual} at ${width}`)
      await page.screenshot({ path: output + '/' + id + width + '.jpg' })
    }
    await page.setViewportSize({ width: 1440, height: 960 })
    console.log(title, id)
    const items = { patterns: '.pattern-card button', templates: '.studio__item' }[id]
    if (items) {
      const buttons = page.locator(items)
      assert.ok(await buttons.count())
      for (const button of await buttons.all()) {
        await button.click()
        assert.equal(await page.locator('main .notice--error').count(), 0)
      }
      console.log(await buttons.count(), 'examples')
    }
    if (id === 'documents') {
      const gallery = page.locator('.documents-gallery__item')
      const download = page.getByRole('button', { name: 'Download PDF', exact: true })
      assert.equal(await gallery.count(), 4)
      for (const item of await gallery.all()) {
        await item.click()
        assert.equal(await item.getAttribute('aria-pressed'), 'true')
        await page.waitForFunction((button) => !button.disabled, await download.elementHandle(), { timeout: 120000 })
        assert.equal(await page.locator('main .notice--error').count(), 0)
        console.log(await item.locator('.documents-gallery__label').innerText(), 'ready')
      }
    }
    if (id === 'guide') {
      const pages = await page.locator('.guides__thumb').count()
      assert.equal(pages, 9) // Eight authored pages plus the generated misuse page.
      console.log(pages, 'guide pages')
      await page.locator('.guides__thumb').first().click()
      for (let i = 0; i < pages; i++) {
        await page.locator('.guides__page').evaluate((image) => image.decode())
        if (i + 1 < pages) await page.getByRole('button', { name: /^Next page/ }).click()
      }
    }
    if (id === 'clothing' || id === 'vehicles') {
      await page.locator('summary').filter({ hasText: /Uniform reference|Fleet references/ }).click()
      await page.getByRole('button', { name: id === 'clothing' ? /Uniform insignia/ : /Province pickups/ }).click()
      await page.locator('.guides__page').evaluate((image) => image.decode())
    }
  }
  for (const book of BC_BOOKS) {
    const paths = book.pages.flatMap((p) => ['svg', 'webp'].map((ext) => 'manuals/bc/' + book.id + '/' + p.id + '.' + ext))
    await page.evaluate(async (files) => {
      for (const src of files) {
        const image = new Image()
        image.src = src
        await image.decode().catch(() => { throw new Error('Cannot decode ' + src) })
      }
    }, paths)
    console.log(book.title, book.pages.length, 'pages and thumbnails')
  }
  await page.goto(url + '&share=1')
  await open()
  assert.deepEqual(await dialog.locator('strong').allTextContents(), sections.filter((name) => !['Guidebook', 'Products', 'Client pack', 'Vehicles', 'Clothing', 'Devices', 'Brands', 'Edit brand', 'Setup', 'New brand', 'Manual library'].includes(name)))
  // Overrides must win over existing drafts, survive a reload and stay
  // separate from the read-only approved version.
  await page.goto(url + '&view=brand')
  const settings = page.locator('.editor-sections')
  await settings.getByLabel('Vehicles').uncheck()
  await settings.getByLabel('Products').check()
  await page.getByRole('button', { name: 'Save in this browser' }).first().click()
  await page.goto(url + '&view=vehicles')
  await open()
  const custom = await dialog.locator('strong').allTextContents()
  assert.ok(!custom.includes('Vehicles') && custom.includes('Products'))
  assert.equal(new URL(page.url()).searchParams.get('view'), null)
  await dialog.getByText('Products', { exact: true }).click()
  await page.getByRole('heading', { name: /Give northwind a product family/i }).waitFor()
  await page.goto(url + '&view=brand')
  await page.getByRole('button', { name: 'Use automatic visibility' }).click()
  await open()
  assert.deepEqual(await dialog.locator('strong').allTextContents(), sections)
  console.log('Section overrides, draft visibility, product setup and reset')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
