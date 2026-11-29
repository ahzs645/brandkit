import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { GUIDE_FAILURE_COLOUR, convertGuideUnits, formatGuideMeasurement, layoutGuides, resolveGuideMeasurement } from '../src/engine/template-guides.js'
import { measureTemplate } from '../src/engine/templates.js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'

const logo = (overrides = {}) => ({ left: 72, top: 60, right: 180, bottom: 82, baseline: 80, cap: 63, ...overrides })
const source = (box = logo(), overrides = {}) => ({ width: 612, height: 792, unit: 'pt', elements: new Map([['logo', box]]), ...overrides })
const margin = {
  type: 'dimension', id: 'left-margin', axis: 'x', from: 'trim.left', to: { element: 'logo', edge: 'left' },
  label: '1"', measurement: { unit: 'in', fraction: 16 }, constraint: { value: 1, unit: 'in', tolerance: 0.001 }
}
const valueOf = (annotation, sources) => resolveGuideMeasurement(annotation, sources)
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`)

test('literal guide annotations retain the original renderer output', () => {
  const definitions = { labelSize: 8, elements: [
    { type: 'dimension', id: 'literal', axis: 'x', from: 'trim.left', to: { element: 'logo', edge: 'left' }, label: 'one inch', ends: 'tick' },
    { type: 'callout', id: 'note', target: { element: 'logo' }, label: 'Official signature', side: 'right', at: 'baseline' }
  ] }
  const rendered = layoutGuides(definitions, source())
  // Captured from the repository's original template-guides.js before this opt-in extension.
  assert.equal(createHash('sha256').update(JSON.stringify(rendered)).digest('hex'), 'dc8360e186ad573a3177fd9447826bfe86bf04a3270aeccc721686b7c874b6ad')
  assert.equal(valueOf(definitions.elements[0], source()), null)
  assert.equal(rendered.measurements, undefined)
})

test('physical conversion is explicit and fractions never conceal a near value', () => {
  assert.equal(convertGuideUnits(108, 'pt', 'in'), 1.5)
  close(convertGuideUnits(1.5, 'in', 'mm'), 38.1)
  assert.equal(convertGuideUnits(96, 'px', 'pt'), 72)
  assert.equal(formatGuideMeasurement(1.5, { unit: 'in', fraction: 16 }), '1 1/2"')
  assert.equal(formatGuideMeasurement(0.1875, { unit: 'in', fraction: 16 }), '3/16"')
  assert.equal(formatGuideMeasurement(1.49, { unit: 'in', fraction: 16 }), '1.49"')
  assert.equal(formatGuideMeasurement(1.49999, { unit: 'in', fraction: 16 }), '~1.5"')
  assert.equal(formatGuideMeasurement(12, { unit: 'pt', prefix: 'Type size ' }), 'Type size 12 pt')
  assert.equal(formatGuideMeasurement(-1.25, { unit: 'in', fraction: 16 }), '-1 1/4"')
})

test('moving the actual element updates its line endpoint and printed value, and reveals a broken requirement', () => {
  const before = layoutGuides({ labelSize: 8, elements: [margin] }, source())
  assert.equal(before.valid, true)
  assert.equal(before.measurements[0].label, '1"')
  assert.equal(before.measurements[0].status, 'pass')
  const after = layoutGuides({ labelSize: 8, elements: [margin] }, source(logo({ left: 90, right: 198 })))
  const changed = after.annotations.find((annotation) => annotation.id === margin.id)
  assert.equal(after.valid, false)
  assert.equal(changed.measurement.value, 1.25)
  assert.equal(changed.label, '1 1/4" (required 1")')
  assert.equal(changed.measurement.connections.to.at, 90)
  assert.deepEqual(changed.measurement.connections.to.ref, { element: 'logo', edge: 'left' })
  assert.equal(changed.measurement.connected, true)
  assert.ok(changed.parts.some((part) => part.type === 'line' && part.x1 === 90 && part.x2 === 90), 'the extension line follows the moved object')
  assert.ok(changed.parts.some((part) => part.type === 'text' && part.colour === GUIDE_FAILURE_COLOUR), 'the failed rule is visible')
})

test('resizing a signature changes its measured width without rounding the constraint comparison', () => {
  const width = { ...margin, id: 'signature-width', from: { element: 'logo', edge: 'left' }, to: { element: 'logo', edge: 'right' }, constraint: { value: 1.5, unit: 'in', tolerance: 0.000001 } }
  const exact = valueOf(width, source())
  assert.equal(exact.value, 1.5)
  assert.equal(exact.status, 'pass')
  const almost = valueOf(width, source(logo({ right: 180.001 })))
  assert.equal(almost.sourceValue, 108.001)
  assert.equal(almost.value, 108.001 / 72)
  assert.equal(almost.status, 'fail', 'rounded 1.5 must not falsely pass')
  assert.equal(almost.approximate, true)
  assert.match(almost.label, /^~1\.5" \(required 1 1\/2"\)$/)
  assert.notEqual(almost.delta, 0)
})

test('explicit model scale preserves physical measurements when a diagram is reduced on the page', () => {
  const normal = valueOf(margin, source())
  const reduced = valueOf(margin, source(logo({ left: 36, top: 30, right: 90, bottom: 41, baseline: 40, cap: 31.5 }), { width: 306, height: 396, modelScale: 0.5 }))
  assert.equal(reduced.sourceValue, 36)
  assert.equal(reduced.modelValue, 72)
  assert.equal(reduced.value, normal.value)
  assert.equal(reduced.status, normal.status)
  assert.equal(reduced.connections.to.at, 36)
  assert.equal(reduced.modelScale, 0.5)
  const metric = valueOf({ ...margin, measurement: { unit: 'mm' } }, source())
  close(metric.value, 25.4)
  assert.equal(metric.label, '25.4 mm')
})

test('content and font changes use real measured text instead of a stale printed width', async () => {
  const directory = fileURLToPath(new URL('../brands/northwind/', import.meta.url))
  const brand = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
  const fonts = await loadBrandFontsFromDisk(brand, directory)
  assert.deepEqual(fonts.failures, [])
  const textTemplate = (font = 'body') => ({ id: 'linked-text-check', width: 612, height: 792, unit: 'pt', elements: [{ id: 'name', type: 'text', x: 72, y: 144, size: 12, font, field: 'name', text: 'Mary E. Duncan' }] })
  const width = { type: 'dimension', id: 'text-width', axis: 'x', from: { element: 'name', edge: 'left' }, to: { element: 'name', edge: 'right' }, measurement: { unit: 'pt', precision: 3 } }
  const measured = (value, font) => {
    const template = textTemplate(font)
    return valueOf(width, { width: template.width, height: template.height, unit: template.unit, ...measureTemplate({ brand, fonts, values: { name: value } }, template) })
  }
  const original = measured('Mary E. Duncan', 'body')
  const renamed = measured('Alexandra Montgomerie', 'body')
  const differentFont = measured('Mary E. Duncan', 'display')
  assert.ok(renamed.value > original.value)
  assert.notEqual(differentFont.value, original.value)
  assert.notEqual(renamed.label, original.label)
  assert.equal(renamed.connections.from.at, original.connections.from.at)
  close(renamed.connections.to.at - original.connections.to.at, renamed.value - original.value)
})

test('ink, cap, x-height, baseline and type-size anchors remain different real measurements', () => {
  const box = logo({ top: 54, bottom: 80, cap: 60, baseline: 72, xHeightLine: 65, em: { top: 56, bottom: 76 }, ink: { left: 72.5, top: 58, right: 179.7, bottom: 77 }, metrics: { fontSize: 20, capHeight: 12, xHeight: 7, leading: 24 } })
  const heights = (from, to, values = box) => valueOf({ type: 'dimension', axis: 'y', from: { element: 'logo', edge: from }, to: { element: 'logo', edge: to }, measurement: { unit: 'pt' } }, source(values))
  assert.equal(heights('cap', 'baseline').value, 12)
  assert.equal(heights('xHeight', 'baseline').value, 7)
  assert.equal(heights('inkTop', 'inkBottom').value, 19)
  assert.equal(heights('typeTop', 'typeBottom').value, 20)
  const fontSize = { type: 'callout', target: { element: 'logo' }, label: 'Type size', measurement: { metric: 'fontSize', unit: 'pt', display: 'both' } }
  assert.equal(valueOf(fontSize, source(box)).label, 'Type size: 20 pt')
  const resized = { ...box, cap: 54, xHeightLine: 61.5, metrics: { ...box.metrics, fontSize: 30, capHeight: 18, xHeight: 10.5 } }
  assert.equal(heights('cap', 'baseline', resized).value, 18)
  assert.equal(valueOf(fontSize, source(resized)).value, 30)
  assert.throws(() => valueOf(fontSize, source()), /does not supply/)
  assert.throws(() => heights('inkTop', 'inkBottom', logo()), /not measured/)
})

test('a claimed common baseline is checked against every actual target', () => {
  const alignment = { type: 'align', id: 'shared-baseline', label: 'Shared baseline', axis: 'y', refs: [{ element: 'phone', edge: 'baseline' }, { element: 'address', edge: 'lastBaseline' }], measurement: { unit: 'pt', display: 'both' }, constraint: { value: 0, unit: 'pt', tolerance: 0.01 } }
  const sources = { width: 252, height: 144, unit: 'pt', elements: new Map([['phone', logo({ baseline: 126 })], ['address', logo({ lastBaseline: 126 })]]) }
  assert.equal(valueOf(alignment, sources).status, 'pass')
  sources.elements.set('phone', logo({ baseline: 132 }))
  const failed = layoutGuides({ labelSize: 8, elements: [alignment] }, sources)
  assert.equal(failed.measurements[0].value, 6)
  assert.equal(failed.measurements[0].status, 'fail')
  assert.equal(failed.measurements[0].connections.refs.length, 2)
  assert.equal(failed.measurements[0].label, 'Shared baseline: 6 pt (required 0 pt)')
  assert.equal(failed.valid, false)
})

test('empty targets disappear, coordinate literals are identified, and unknown metrics never fabricate values', () => {
  assert.equal(valueOf(margin, source(null)), null)
  assert.equal(layoutGuides({ elements: [margin] }, source(null)).annotations.length, 1)
  const literal = valueOf({ ...margin, to: { at: 72 } }, source())
  assert.equal(literal.connected, false)
  assert.equal(literal.connections.to.kind, 'coordinate')
  assert.throws(() => valueOf({ ...margin, to: { element: 'missing', edge: 'left' } }, source()), /unknown element/)
  assert.throws(() => valueOf({ ...margin, to: { element: 'logo', edge: 'imaginary' } }, source()), /Unknown layout guide edge/)
  assert.throws(() => valueOf({ type: 'callout', target: { element: 'logo' }, measurement: { metric: 'guessedFontSize' } }, source()), /Unknown connected measurement metric/)
})

test('minimum/maximum requirements and cross-unit tolerances compare unrounded physical values', () => {
  assert.equal(valueOf({ ...margin, constraint: { value: 25.4, unit: 'mm', relation: 'min', tolerance: 0 } }, source()).status, 'pass')
  assert.equal(valueOf({ ...margin, constraint: { value: 25, unit: 'mm', relation: 'max', tolerance: 0 } }, source()).status, 'fail')
  const tolerant = valueOf({ ...margin, constraint: { value: 25, unit: 'mm', tolerance: 0.5 } }, source())
  assert.equal(tolerant.status, 'pass')
  close(tolerant.tolerance, 0.5 / 25.4)
  assert.throws(() => valueOf(margin, { ...source(), unit: undefined }), /unit must be/)
  assert.throws(() => valueOf(margin, source(logo(), { modelScale: 0 })), /positive and finite/)
  assert.throws(() => valueOf({ ...margin, constraint: { value: 1, tolerance: -1 } }, source()), /non-negative/)
  assert.throws(() => formatGuideMeasurement(1.25, { unit: 'in', fraction: 0 }), /denominator/)
  assert.throws(() => formatGuideMeasurement(Infinity), /finite/)
})
