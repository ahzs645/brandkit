// Draws a brand's guidebook and lays its pages out on contact sheets, to look at while working.
//   node scripts/guidebook-proof.mjs <brand folder> <layout id> <out folder> [--pages] [--only section,section] [--grid 4]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { guideBook } from '../src/engine/guidebook/index.js'
import { validateBrand } from '../src/engine/brand.js'

const args = process.argv.slice(2)
const value = (name) => { const at = args.indexOf(name); return at < 0 ? null : args.splice(at, 2)[1] }
const flag = (name) => { const at = args.indexOf(name); if (at < 0) return false; args.splice(at, 1); return true }
const only = value('--only')?.split(',')
const grid = Number(value('--grid') ?? 4)
const single = flag('--pages')
const [folder, layout, out] = args
if (!folder || !layout || !out) { console.error('Usage: node scripts/guidebook-proof.mjs <brand folder> <layout id> <out folder> [--pages] [--only a,b] [--grid 4]'); process.exit(1) }
const brand = JSON.parse(readFileSync(join(resolve(folder), 'brand.json'), 'utf8'))
const problems = validateBrand(brand)
if (problems.length) console.log(`brand.json: ${problems.join('\n  ')}`)
const fonts = await loadBrandFontsFromDisk(brand, resolve(folder))
const book = guideBook({ brand, fonts }, { layout })
mkdirSync(out, { recursive: true })
const pages = book.pages.filter((page) => !only || only.includes(page.section) || only.includes(page.kind))
const cell = 1800 / grid
const sheet = []
for (const page of pages) {
  const png = new Resvg(page.render(), { fitTo: { mode: 'width', value: single ? 1200 : Math.round(cell - 12) }, font: { loadSystemFonts: false } }).render().asPng()
  if (single) writeFileSync(join(out, `${brand.id}-${layout}-${page.id}-${page.section ?? page.kind}.png`), png)
  sheet.push({ page, png })
}
if (!single) {
  const h = cell * pages[0].height / pages[0].width
  const per = grid * Math.max(1, Math.floor(1500 / h))
  for (let start = 0; start < sheet.length; start += per) {
    const part = sheet.slice(start, start + per)
    const rows = Math.ceil(part.length / grid)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="${rows * h}"><rect width="100%" height="100%" fill="#777"/>${part.map(({ png }, index) => `<image href="data:image/png;base64,${png.toString('base64')}" x="${(index % grid) * cell + 6}" y="${Math.floor(index / grid) * h + 6}" width="${cell - 12}" height="${h - 12}"/>`).join('')}</svg>`
    writeFileSync(join(out, `${brand.id}-${layout}-${String(start / per + 1).padStart(2, '0')}.png`), new Resvg(svg).render().asPng())
  }
}
const issues = book.issues
console.log(`${brand.id} in ${layout}: ${book.pages.length} pages, ${issues.length} issues`)
for (const issue of issues) console.log(`  ${issue.page} ${issue.title}: ${issue.kind}: ${issue.message}`)
