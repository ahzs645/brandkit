// Exercise browserRecipeDocx with a real font and canvas, without any network access.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'
import { readAssetFromDisk } from '../../src/fonts/node.js'
import { unzipSync, strFromU8 } from 'fflate'

const folder = resolve(process.env.CHART_BRAND || 'brands/northwind')
const brand = JSON.parse(await readFile(resolve(folder,'brand.json'),'utf8'))
const files = {}
for (const spec of Object.values(brand.fonts)) {
  if (spec.file) files[spec.file] = Buffer.from(await readAssetFromDisk(folder,spec.file)).toString('base64')
}
const entry = resolve('test/browser/graph-kit.fixture.js')
const output = await build({
  configFile:false, logLevel:'error',
  build: { write:false, minify:false, lib:{entry,formats:['iife'],name:'reportProbe'} }
})
const code = (Array.isArray(output) ? output[0] : output).output.find(part => part.isEntry).code
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})
try {
  const page = await browser.newPage()
  await page.route(/^https?:/, route => route.abort())
  await page.addScriptTag({content:code})
  const encoded = await page.evaluate(async data => window.reportProbe.draw(data), {brand,files})
  const parts = unzipSync(Buffer.from(encoded,'base64'))
  const media = Object.keys(parts).filter(k => k.startsWith('word/media/'))
  const svg = strFromU8(parts[media.find(k=>k.endsWith('.svg'))])
  assert.match(svg,/aria-label="Planning"/)
  assert.match(svg,/aria-label="40%"/)
  assert.doesNotMatch(svg,/<text\b/)
  const png = Buffer.from(parts[media.find(k=>k.endsWith('.png'))]).toString('base64')
  const coverage = await page.evaluate(async src => {
    const im = new Image()
    im.src = 'data:image/png;base64,'+src
    await im.decode()
    const surface = document.createElement('canvas')
    surface.width = im.width
    surface.height = im.height
    const ctx = surface.getContext('2d')
    ctx.drawImage(im,0,0)
    // Only the two category names are in this strip below the axis.
    const rgba = ctx.getImageData(120,198,510,26).data
    return rgba.filter((v,i) => i % 4 === 0 && v < 180).length
  },png)
  assert.ok(coverage > 70, 'missing category labels in browser PNG')
  console.log('Browser DOCX retained SVG paths and PNG category labels')
} finally { await browser.close() }
