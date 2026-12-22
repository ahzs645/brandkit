// The palette in process inks: papers, a printer's own profile, recipes kept with the brand, and a
// file that is no profile, at desktop and phone width.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] })
const out = '.documentation/print-colours/'
mkdirSync(out, { recursive: true })

const run = async (phone) => {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 960 } })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = [], asked = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => /\.(icc|wasm)/.test(request.url()) && asked.push(request.url().split('/').pop()))
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=colour')
  const open = page.getByRole('button', { name: 'In print…' }), dialog = page.getByRole('dialog', { name: 'Colours in print' })
  await open.waitFor()
  await page.waitForTimeout(300)
  assert.deepEqual(asked, [], 'nothing is fetched before it is asked for')
  await open.click()
  const recipe = dialog.getByRole('button', { name: /^Copy Primary CMYK: / })
  await recipe.waitFor()
  assert.match(await recipe.innerText(), /^C\d+ M\d+ Y\d+ K\d+$/)
  const coated = await recipe.innerText()
  await page.screenshot({ path: `${out}${phone ? 'phone' : 'desktop'}.png` })
  assert.ok(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth), 'the dialog keeps its width')

  // Another paper, other inks.
  const paper = async (name) => { await dialog.getByRole('combobox', { name: 'Printed on' }).click(); await page.getByRole('option', { name }).click() }
  await paper(/^Newsprint/)
  await page.waitForFunction((was) => document.querySelector('[aria-label^="Copy Primary CMYK"].copyable').textContent !== was && document.querySelector('.print-colours__list'), coated)
  assert.notEqual(await recipe.innerText(), coated)

  // The printer's own profile, and a file that is none.
  const profile = async (file) => { const wait = page.waitForEvent('filechooser'); await paper('Your printer’s profile…'); await (await wait).setFiles(file) }
  await profile({ name: 'Our press.icc', mimeType: 'application/octet-stream', buffer: readFileSync('src/print/profiles/GRACoL_TR006_coated.icc') })
  await page.waitForFunction((was) => document.querySelector('[aria-label^="Copy Primary CMYK"].copyable')?.textContent === was, coated)
  await profile({ name: 'notes.icc', mimeType: 'application/octet-stream', buffer: Buffer.from('not a profile') })
  await dialog.getByRole('alert').getByText('not a colour profile').waitFor()
  await paper(/^Coated paper, North America/)
  await recipe.waitFor()

  const wait = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'CSV' }).click()
  assert.match(readFileSync(await (await wait).path(), 'utf8'), new RegExp(`"Primary","#1F4E46","${coated}"`))

  // Kept with the brand, they are its recipes from then on.
  await dialog.getByRole('button', { name: 'Keep these recipes with the brand' }).click()
  await dialog.getByText('Saved with the brand.').waitFor()
  await dialog.getByText('The brand’s recipe.').first().waitFor()
  await dialog.getByRole('button', { name: 'Close' }).click()
  if (phone) await page.getByRole('button', { name: 'More values of Primary' }).click()
  await page.getByRole('button', { name: `Copy Primary CMYK: ${coated}`, exact: true }).waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page keeps its width')
  assert.deepEqual(errors, [])
  await context.close()
  console.log(`PASS ${phone ? 'phone' : 'desktop'}: papers, own profile, recipes kept`)
}

try { await Promise.all([run(false), run(true)]) } finally {
  await browser.close()
  await server.close()
}
