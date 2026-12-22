// Moving about the app: one Guide section with every book in it, old addresses that still lead
// there, sections that replace each other without an empty page between, placeholders with the
// shape of what is coming, and scrollbars that take no width.
//
//   npm run build && npm run test:smooth:browser
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'

const server = process.env.BASE_URL ? null : await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const url = (process.env.BASE_URL ?? server.resolvedUrls.local[0]) + '?brand=northwind'
// Playwright hides scrollbars unless it is told not to.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'], ignoreDefaultArgs: ['--hide-scrollbars'] })
const errors = []
const visit = async (options, steps) => {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (error) => errors.push(error.message))
  await steps(page, context)
  await context.close()
}
const desktop = { viewport: { width: 1440, height: 900 } }
const tab = (page, name) => page.locator('.tabs').getByRole('button', { name, exact: true })
const book = (page, name) => page.getByRole('group', { name: 'Which guide' }).getByRole('button', { name })

const guide = async (page) => {
  await page.goto(`${url}&view=guide`)
  await page.locator('.guides__thumb img').first().waitFor()
  assert.equal(await tab(page, 'Guidebook').count(), 0, 'one section, not two')
  await book(page, 'Guidebook').click()
  await page.locator('.guidebook__stage img').waitFor()
  assert.match(page.url(), /view=guide&book=guidebook/)
  await page.getByRole('button', { name: 'Next page' }).click()
  await page.waitForFunction(() => location.search.includes('page=p002'))
  await page.reload()
  await page.locator('.guidebook__stage img[alt*="page 2"]').waitFor()
  await book(page, 'Brand guide').click()
  await page.locator('.guides__thumb').first().click()
  await page.locator('.guides__page:not([data-loading])').waitFor()
  // The address the guidebook had when it was a section of its own.
  await page.goto(`${url}&view=guidebook`)
  await page.locator('.guidebook__stage img').waitFor()
  assert.match(page.url(), /view=guide(&|$)/)
  assert.match(page.url(), /book=guidebook/)
  // A shared view has the guide the brand designed, and a guidebook only once the brand has one.
  await page.goto(`${url}&share=1&view=guide`)
  await page.locator('.guides__thumb img').first().waitFor()
  assert.equal(await page.getByRole('group', { name: 'Which guide' }).getByRole('button', { name: 'Guidebook' }).count(), 0)
  console.log('PASS one Guide section, its books, old addresses and shared view')
}

const switching = async (page) => {
  await page.goto(url)
  await page.locator('main img').first().waitFor()
  // Every frame from here on: was there ever an empty page, and how far did things move?
  await page.evaluate(() => {
    window.seen = { least: Infinity }
    const look = () => {
      const main = document.querySelector('main')
      seen.least = Math.min(seen.least, main.innerText.trim().length + main.querySelectorAll('img, svg').length * 20)
      requestAnimationFrame(look)
    }
    look()
  })
  for (const [name, wanted] of [['Guide', '.guides__thumb'], ['Colour', '#colour-palette'], ['Typography', '.view'], ['Templates', '.studio'], ['Overview', '.view']]) {
    await tab(page, name).click()
    await page.locator(`main ${wanted}`).first().waitFor()
    assert.equal(await page.locator('.tabs [aria-current=page]').innerText(), name)
    assert.equal(await page.evaluate(() => scrollY), 0)
    await page.waitForTimeout(150)
  }
  const { least } = await page.evaluate(() => seen)
  assert.ok(least > 60, `a section left the page all but empty (${least})`)
  console.log('PASS sections follow each other without an empty page')
}

const loading = async (page) => {
  // A section that takes its time: the one being left stays, and the tab answers at once.
  await page.route(/\/Documents-[^/]*\.js/, async (route) => { await new Promise((resolve) => setTimeout(resolve, 900)); await route.continue() })
  await page.goto(`${url}&view=documents`)
  const height = await page.locator('.loading--section', { hasText: 'Opening Documents' }).evaluate((element) => element.offsetHeight)
  assert.ok(height > 500, 'the placeholder has the size of a section')
  await page.locator('.documents-preview').waitFor()
  // One whose file has gone (the site was updated meanwhile) says what to do about it.
  await page.route(/\/BrandRules-[^/]*\.js/, (route) => route.abort())
  await page.goto(`${url}&view=rules`)
  await page.getByRole('button', { name: 'Load the page again' }).waitFor()
  await tab(page, 'Colour').click()
  await page.locator('#colour-palette').waitFor()
  console.log('PASS placeholders, and a section that cannot be fetched')
}

const scrolling = async (page) => {
  await page.goto(`${url}&view=guidebook`)
  await page.locator('.layout-card img').first().waitFor()
  assert.equal(await page.evaluate(() => innerWidth - document.documentElement.clientWidth), 0, 'the page gives up no width')
  const thumb = page.locator('.overlay-thumb--y')
  const controls = page.locator('.guidebook__controls')
  assert.equal(await controls.evaluate((element) => element.offsetWidth - element.clientWidth), 0, 'nor does a panel')
  const panel = await controls.boundingBox()
  await page.mouse.move(panel.x + 90, panel.y + 300)
  await page.mouse.wheel(0, 200)
  await page.locator('.overlay-thumb--y[data-on]').waitFor()
  // The wheel's scroll glides: measure once it has come to rest, or the thumb is not where it was seen.
  await page.waitForFunction(() => {
    const at = document.querySelector('.guidebook__controls').scrollTop
    const still = at > 150 && at === window.restedAt
    window.restedAt = at
    return still
  }, null, { polling: 150 })
  // Coming near the panel's edge brings the bar back, had it gone.
  await page.mouse.move(panel.x + panel.width - 6, panel.y + 60)
  await page.locator('.overlay-thumb--y[data-on]').waitFor()
  const at = await thumb.boundingBox()
  assert.ok(at.x > panel.x && at.x + at.width <= panel.x + panel.width, 'the bar lies over its own panel')
  const before = await controls.evaluate((element) => element.scrollTop)
  await page.mouse.move(at.x + 8, at.y + 20)
  await page.mouse.down()
  await page.mouse.move(at.x + 8, at.y + 120, { steps: 4 })
  await page.mouse.up()
  assert.ok(await controls.evaluate((element) => element.scrollTop) > before + 200, 'dragging it scrolls')
  // It leaves when nothing moves.
  await page.mouse.move(700, 400)
  await page.locator('.overlay-thumb--y:not([data-on])').waitFor({ state: 'attached' })
  // The page's own, and the keyboard as ever.
  await page.goto(`${url}&view=colour`)
  await page.locator('#colour-palette').waitFor()
  await page.keyboard.press('End')
  await page.locator('.overlay-thumb--y[data-on]').waitFor()
  // It glides there, so wait for it to arrive.
  await page.waitForFunction(() => scrollY > 200)
  console.log('PASS scrollbars over the content')
}

try {
  await Promise.all([visit(desktop, guide), visit(desktop, switching)])
  await Promise.all([visit(desktop, loading), visit(desktop, scrolling)])
  // High contrast keeps the system's own bars; a phone has none to replace.
  await visit({ ...desktop, forcedColors: 'active' }, async (page) => {
    await page.goto(`${url}&view=colour`)
    await page.locator('#colour-palette').waitFor()
    assert.equal(await page.locator('.overlay-scroll').count(), 0)
  })
  await visit({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page) => {
    await page.goto(`${url}&view=guide&book=guidebook`)
    await page.locator('.guidebook__stage img').waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0)
    assert.equal(await page.locator('.overlay-scroll').count(), 0)
  })
  console.log('PASS high contrast and phone')
  assert.deepEqual(errors, [])
  console.log('smooth: all checks passed')
} finally {
  await browser.close()
  await server?.close()
}
