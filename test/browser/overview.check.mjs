// Overview, Colour and Logos: long pages stay short on a phone with everything still in reach, a brand
// shows no other brand's examples, and the logo rules sit beside the artwork.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { FULL_GUIDANCE } from '../fixtures/guidance.js'

const out = process.env.SCREENSHOT_DIR ?? '.documentation/overview-check'
mkdirSync(out, { recursive: true })
const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] })
const url = `${server.resolvedUrls.local[0]}?brand=northwind&view=`
const northwind = JSON.parse(readFileSync(new URL('../../brands/northwind/brand.json', import.meta.url)))
const errors = []
const open = async (viewport, brand) => {
  const page = await browser.newPage({ viewport, hasTouch: viewport.width < 700 })
  page.setDefaultTimeout(30000)
  page.on('pageerror', (error) => errors.push(error.message))
  if (brand) await page.addInitScript((saved) => localStorage.setItem('brandkit:brands', JSON.stringify({ northwind: saved })), brand)
  return page
}
const tall = (page) => page.evaluate(() => document.documentElement.scrollHeight / innerHeight)
const fits = async (page, name) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} overflows`)

try {
  const phone = await open({ width: 390, height: 844 })
  await phone.goto(`${url}overview`)
  await phone.getByRole('heading', { name: 'Social profiles' }).waitFor()
  assert.ok(await tall(phone) < 5, 'Overview is under five screens')
  assert.equal(await phone.getByText('Fleet markings').count(), 0, 'no other brand’s examples')
  assert.equal(await phone.locator('.social__item').count(), 3)
  await phone.getByRole('searchbox', { name: 'Search accounts' }).fill('github')
  assert.equal(await phone.locator('.social__item').count(), 1, 'a search covers the accounts that are not shown')
  await phone.getByRole('searchbox', { name: 'Search accounts' }).fill('')
  await phone.getByRole('button', { name: 'Show all 6 accounts' }).click()
  assert.equal(await phone.locator('.social__item').count(), 6)
  await phone.getByText('What we value').click()
  await phone.getByText('Steadiness').waitFor()
  await fits(phone, 'Overview')
  await phone.screenshot({ path: `${out}/overview-390.png`, fullPage: true })
  console.log('PASS Overview on a phone')

  await phone.goto(`${url}colour`)
  await phone.getByRole('heading', { name: 'Every pair' }).waitFor()
  assert.ok(await tall(phone) < 3.6, 'Colour is under four screens')
  assert.equal(await phone.getByRole('button', { name: /^Copy Primary RGB/ }).count(), 0)
  await phone.getByRole('button', { name: 'More values of Primary' }).click()
  await phone.getByRole('button', { name: /^Copy Primary RGB/ }).waitFor()
  assert.equal(await phone.locator('.shades__row').count(), 1)
  await phone.getByRole('group', { name: 'Colour to shade' }).getByRole('button', { name: 'Light' }).click()
  await phone.locator('.shades__name', { hasText: 'Light' }).waitFor()
  await phone.getByRole('group', { name: 'Ground' }).getByRole('button', { name: 'Primary' }).click()
  await phone.getByRole('heading', { name: 'On Primary' }).waitFor()
  await fits(phone, 'Colour')
  await phone.screenshot({ path: `${out}/colour-390.png`, fullPage: true })
  // Turned on its side, or opened wider, the same page has everything.
  await phone.setViewportSize({ width: 1200, height: 800 })
  await phone.getByRole('button', { name: /^Copy Ink RGB/ }).waitFor()
  assert.equal(await phone.locator('.shades__row').count(), 6)
  assert.ok(await phone.locator('.contrast').isVisible())
  console.log('PASS Colour on a phone and wide')
  await phone.close()

  const desk = await open({ width: 1280, height: 900 }, { ...northwind, guidance: FULL_GUIDANCE })
  await desk.goto(`${url}logos`)
  await desk.getByRole('heading', { name: 'Second marks' }).waitFor()
  assert.match(await desk.locator('[id="logo-nw/stacked"] .logo-rules, [id$="/stacked"] .logo-rules').first().innerText(), /40% at each side/)
  assert.equal(await desk.locator('.second-mark').count(), 3)
  await desk.locator('#logo-marks').screenshot({ path: `${out}/marks-1280.png` })
  await desk.goto(`${url}rules&topic=marks`)
  await desk.getByRole('heading', { name: 'Second marks' }).waitFor()
  await desk.getByRole('group', { name: 'Entries 1' }).getByLabel('Screen, px').fill('24')
  await desk.getByRole('button', { name: 'Save rule' }).click()
  await desk.getByRole('button', { name: /^.*Second marks/ }).first().waitFor()
  await desk.goto(`${url}overview`)
  await desk.getByRole('heading', { name: 'Social profiles' }).waitFor()
  assert.equal(await desk.locator('.social__item').count(), 6, 'a wide window has them all')
  assert.equal(await desk.getByRole('button', { name: /^Show all/ }).count(), 0)
  await desk.goto(`${url}setup&section=vehicles`)
  await desk.getByRole('button', { name: /^Open .* in Vehicles/ }).first().waitFor()
  assert.equal(await desk.getByText('1977 manual').count(), 0, 'Setup lists no other brand’s fleet')
  console.log('PASS Logo rules, second marks and nothing from another brand')

  // A brand made only of signatures need not list logo colours.
  const { families, wordmark, logoColours, rasterColours, lockup, ...rest } = northwind
  const signed = await open({ width: 390, height: 844 }, { ...rest, colourways: { colour: { label: 'Colour', ground: 'paper', roles: { default: 'primary' } } }, signatures: [{ id: 'main', label: 'Main logo', elements: [{ type: 'symbol', x: 0, y: 0, height: 100 }] }] })
  await signed.goto(`${url}overview`)
  await signed.getByRole('heading', { name: 'Symbol' }).waitFor()
  assert.equal(await signed.getByText('undefined').count(), 0)
  console.log('PASS Overview for a brand of signatures')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
