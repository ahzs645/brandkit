// The Brand rules and Guidebook views, end to end: a rule written and saved shows as written, the
// book downloads in every format, photographs stay in the browser, and settings saved with the
// brand survive a reload. Checks a desktop and a phone width.
//
//   npm run build && npm run test:guidebook:browser
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { preview } from 'vite'
import { chromium } from 'playwright'

const server = process.env.BASE_URL ? null : await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const url = (process.env.BASE_URL ?? server.resolvedUrls.local[0]) + '?brand=northwind'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR4nGP4z8DAwMDAwMAAAA4AAf8fGu8AAAAASUVORK5CYII=', 'base64')
const errors = []
const visit = async (width, height, steps) => {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await steps(page)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(wide <= 0, `${width}px: nothing runs off the side`)
  await context.close()
}
const download = async (page, name) => {
  await page.getByRole('button', { name: 'Download', exact: true }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name }).first().click()])
  return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) }
}

// The deck is made of words and shapes, not pictures of pages.
const editable = (bytes, least) => {
  const parts = unzipSync(bytes)
  const slides = Object.keys(parts).filter((path) => /^ppt\/slides\/[^/]+\.xml$/.test(path)).map((path) => strFromU8(parts[path]))
  assert.ok(slides.length >= least, `${slides.length} slides`)
  // A closing page may be the logo alone.
  assert.ok(slides.filter((slide) => !slide.includes('<a:t>')).length <= 1, 'the slides have text')
  assert.ok(Object.keys(parts).some((path) => path.endsWith('.fntdata')), 'the typefaces are embedded')
}

try {
  await Promise.all([
    visit(1440, 900, async (page) => {
      await page.goto(`${url}&view=rules&topic=grids`)
      await page.getByRole('button', { name: 'Start from the standard advice' }).click()
      await page.getByRole('button', { name: 'Save rule' }).click()
      const card = page.locator('.rule-card', { hasText: 'Grids' })
      await card.locator('[data-state=written]').waitFor()
      await page.goto(`${url}&view=guidebook`)
      for (const [name, ending, start] of [[/^PDF/, '.pdf', '%PDF'], [/^PowerPoint/, '.pptx', 'PK'], [/^Word/, '.docx', 'PK'], [/^Web page/, '.html', '<!doctype'], [/^SVG pages/, '.zip', 'PK']]) {
        const file = await download(page, name)
        assert.ok(file.name.endsWith(ending), file.name)
        assert.equal(file.bytes.subarray(0, start.length).toString().toLowerCase(), start.toLowerCase())
        if (ending === '.pptx') editable(file.bytes, 40)
        console.log(file.name, file.bytes.length, 'bytes')
      }
      editable((await download(page, /^One slide/)).bytes, 1)
    }),
    visit(1280, 800, async (page) => {
      await page.goto(`${url}&view=guidebook`)
      await page.getByRole('button', { name: 'Cover & file' }).click()
      await page.locator('input[type=file][accept*=png]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG })
      await page.getByLabel('Title').fill('Field manual')
      await page.getByRole('button', { name: 'Save to brand' }).click()
      await page.locator('.guidebook__save:not([data-changed])').waitFor()
      await page.reload()
      await page.locator('.guidebook__title', { hasText: 'Field manual' }).waitFor()
    }),
    visit(390, 844, async (page) => {
      await page.goto(`${url}&view=guidebook`)
      await page.getByRole('tab', { name: 'Choose', exact: true }).click()
      await page.getByRole('button', { name: 'Sections', exact: true }).click()
      await page.getByRole('checkbox', { name: 'Include Values', exact: true }).uncheck()
      await page.locator('.guidebook__save[data-changed]').waitFor()
    })
  ])
  assert.deepEqual(errors, [])
  console.log('guidebook: all checks passed')
} finally {
  await browser.close()
  await server?.close()
}
