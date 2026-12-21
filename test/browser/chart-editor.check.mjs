import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'
import { readAssetFromDisk } from '../../src/fonts/node.js'

const folder = resolve(process.env.CHART_BRAND || 'brands/northwind')
const brand = JSON.parse(await readFile(resolve(folder,'brand.json'),'utf8'))
const files = {}
for (const spec of Object.values(brand.fonts)) {
  if (spec.file) files[spec.file] = Buffer.from(await readAssetFromDisk(folder,spec.file)).toString('base64')
}
const entry = resolve('test/browser/chart-editor.fixture.jsx')
const output = await build({
  configFile:false, logLevel:'error',resolve:{dedupe:['react','react-dom']},
  define:{'process.env.NODE_ENV':'"production"'},
  build: { write:false, minify:false, lib:{entry,formats:['iife'],name:'editorProbe'} }
})
const code = (Array.isArray(output) ? output[0] : output).output.find(part => part.isEntry).code
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})
try {
  const page = await browser.newPage({viewport:{width:390,height:840}})
  const errors = []
  page.on('pageerror', error => { errors.push(error.message); console.error(error.message) })
  page.setDefaultTimeout(8000)
  await page.route(/^https?:/, route => route.abort())
  await page.addScriptTag({content:code})
  await page.evaluate(async data => window.editorProbe.mount(data), {brand,files})
  const sheet = page.locator('textarea')
  await sheet.fill('Phase\tSpring\tFall\nLayout\t5\t2\nHarvest\t3\t4')
  const button = name => page.getByRole('button',{name,exact:true})
  await button('Apply data').click()
  await page.getByLabel('Accessible description').fill('Seasonal breakdown')
  await page.getByLabel('Stacked').check()
  await page.getByLabel('Horizontal').check()
  await page.getByText('Data table · 4 readings').click()
  assert.equal(await page.locator('tbody tr').count(),4)
  const [file]=await Promise.all([page.waitForEvent('download'),button('Chart JSON').click()])
  const bytes = await readFile(await file.path())
  const chart = JSON.parse(bytes)
  assert.equal(chart.source.options.stacked,true)
  await button('Reset chart').click()
  await page.locator('input[type=file]').setInputFiles({name:'chart.json',mimeType:'application/json',buffer:bytes})
  await page.locator('img').waitFor()
  const svg = decodeURIComponent((await page.locator('img').getAttribute('src')).split(',')[1])
  assert.match(svg,/aria-label="Layout"/)
  assert.match(svg,/<desc>Seasonal breakdown<\/desc>/)
  assert.doesNotMatch(svg,/<text\b/)
  const overflow=await page.locator('dialog').evaluate(el => el.scrollWidth - el.clientWidth)
  assert.ok(overflow <= 1)
  await button('Insert into document').click()
  await page.waitForFunction(()=>!!window.inserted)
  const figure = await page.evaluate(()=>window.inserted)
  assert.deepEqual(figure.chart,chart.source)
  assert.equal(figure.alt,'Seasonal breakdown')
  assert.match(figure.src,/^data:image\/png;base64,/)
  assert.deepEqual(errors,[])
  console.log('Mobile editing, chart JSON round trip, branded paths and PNG insertion passed')
} finally { await browser.close() }
