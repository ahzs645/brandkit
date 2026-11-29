// Real-brand integration proof, separate from the synthetic engine unit tests.
// Usage: node scripts/check-connected-manual.mjs path/to/bc-hydro-1983 output/folder [outlined/base-pages]
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMParser } from '@xmldom/xmldom'
import { Resvg } from '@resvg/resvg-js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { connectedManualDiagram, composeConnectedManualPage } from '../src/engine/connected-manual.js'

const [brandArg, outArg, basePagesArg] = process.argv.slice(2)
if (!brandArg || !outArg) throw new Error('Usage: node scripts/check-connected-manual.mjs BRAND_DIRECTORY OUTPUT_DIRECTORY')
const brandDir = resolve(brandArg), outDir = resolve(outArg)
const brand = JSON.parse(await readFile(resolve(brandDir, 'brand.json'), 'utf8'))
assert.equal(brand.id, 'bc-hydro-1983', 'this integration proof audits the supplied BC Hydro brand pack')
const snapshot = JSON.stringify(brand)
const fonts = await loadBrandFontsFromDisk(brand, brandDir)
assert.deepEqual(fonts.failures, [])
const ctx = { brand, fonts }
await mkdir(outDir, { recursive: true })
const multiply = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
const circleFromSvg = svg => {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const circle = doc.getElementsByTagName('circle')[0]
  assert.ok(circle, 'the actual native symbol circle is present')
  let matrix = [1, 0, 0, 1, 0, 0]
  const ancestors = []; for (let node = circle; node?.nodeType === 1; node = node.parentNode) ancestors.unshift(node)
  for (const node of ancestors) for (const [, operation, arguments_] of (node.getAttribute('transform') || '').matchAll(/(\w+)\(([^)]+)\)/g)) {
    const values = arguments_.trim().split(/[ ,]+/).map(Number)
    const next = operation === 'matrix' ? values : operation === 'scale' ? [values[0], 0, 0, values[1] ?? values[0], 0, 0] : operation === 'translate' ? [1, 0, 0, 1, values[0], values[1] ?? 0] : null
    assert.ok(next, `known native-circle transform ${operation}`)
    matrix = multiply(matrix, next)
  }
  const r = Number(circle.getAttribute('r')) + Number(circle.getAttribute('stroke-width') || 0) / 2
  const width = 2 * r * Math.hypot(matrix[0], matrix[2]), height = 2 * r * Math.hypot(matrix[1], matrix[3])
  return { widthPt: width, heightPt: height, aspect: width / height, composedMatrix: matrix }
}
const save = async (stem, result) => {
  await writeFile(resolve(outDir, `${stem}.svg`), result.svg)
  await writeFile(resolve(outDir, `${stem}-content.svg`), result.contentSvg)
  await writeFile(resolve(outDir, `${stem}.json`), JSON.stringify(result.model, null, 2))
  await writeFile(resolve(outDir, `${stem}.png`), new Resvg(result.svg, { fitTo: { mode: 'zoom', value: stem.startsWith('H') ? 1.5 : 2 } }).render().asPng())
}
const report = { brand: brand.id, diagrams: {}, perturbations: {}, pages: {}, checks: [] }
for (const id of ['anatomy', 'letterhead', 'envelope', 'card']) {
  const result = connectedManualDiagram(ctx, id)
  assert.equal(result.model.valid, true, `${id}: all default model constraints pass`)
  const circle = circleFromSvg(result.svg)
  assert.ok(Math.abs(circle.aspect - 1) < 1e-10, `${id}: no nonuniform circle scaling anywhere in the composed transform chain`)
  await save(id, result)
  report.diagrams[id] = { measurements: result.model.measurements.length, constraints: result.model.constraints.length, valid: result.model.valid, circle, sourcePlacement: result.sourcePlacement }
}
const widthEdit = connectedManualDiagram(ctx, 'card', { logoWidthPt: 126 })
const changedWidth = widthEdit.model.measurements.find(m => m.id === 'signature-width')
assert.equal(changedWidth.value, 1.75); assert.equal(changedWidth.status, 'fail'); assert.match(changedWidth.label, /required/)
report.perturbations.width = changedWidth
const typeEdit = connectedManualDiagram(ctx, 'card', { nameSizePt: 14 })
const changedType = typeEdit.model.measurements.find(m => m.id === 'name-type-size')
assert.equal(changedType.value, 14); assert.equal(changedType.status, 'fail')
report.perturbations.type = changedType
const phoneEdit = connectedManualDiagram(ctx, 'card', { elementOverrides: { 'card-telephone': { y: 132 } } })
const changedPhone = phoneEdit.model.measurements.find(m => m.id === 'telephone-baseline')
assert.equal(changedPhone.value, 6); assert.equal(changedPhone.status, 'fail')
report.perturbations.phone = changedPhone
for (const pageId of ['H02', 'H16']) {
  const file = basePagesArg ? resolve(basePagesArg, `${pageId}.svg`) : fileURLToPath(new URL(`../manuals/bc/pages/hydro/${pageId}.svg`, import.meta.url))
  const result = composeConnectedManualPage(ctx, pageId, await readFile(file, 'utf8'))
  assert.equal(result.model.valid, true)
  await save(`${pageId}-connected`, result)
  report.pages[pageId] = { replacedObjects: result.model.removedObjects.length, diagrams: result.model.connectedDiagrams, valid: result.model.valid }
}
assert.equal(JSON.stringify(brand), snapshot, 'source brand data was not mutated')
report.checks = ['Four default diagrams pass all model constraints', 'Every complete native logo circle stays round through its complete SVG transform chain', 'Width and type edits update actual geometry and required-value failures', 'Former six-point telephone baseline drift is detected', 'Two full pages replace audited objects without raster or white-out patches', 'Source brand data remains unchanged']
await writeFile(resolve(outDir, 'integration-report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ output: outDir, diagrams: report.diagrams, pages: report.pages, checks: report.checks }, null, 2))
