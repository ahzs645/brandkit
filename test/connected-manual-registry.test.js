import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { connectedDiagramChoices, renderConnectedDiagram, connectedOptionsFrom, readConnectedSettings, setConnectedControl } from '../src/engine/connected-manual-registry.js'

const folder = fileURLToPath(new URL('../brands/northwind/', import.meta.url))
const starter = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const fonts = await loadBrandFontsFromDisk(starter, folder)
const upem = fonts.faces.body.font.unitsPerEm
const H = fonts.path('H', 'body', upem, 0, 0), o = fonts.path('o', 'body', upem, 0, 0)
const fontCap = -fonts.bounds('H', 'body', upem).y1 * 0.05
const text = (id, x, y, size, value) => ({ type: 'text', id, x, y, size, text: value, font: 'body', colour: 'ink' })
const lines = (id, x, y, size, leading, rows, extra = {}) => ({ type: 'lines', id, x, y, size, leading, lines: rows.map(compose => ({ compose })), font: 'body', colour: 'ink', ...extra })
const logo = { type: 'logo', signature: 'standard', colourway: 'black', x: 72, y: 45, width: 108, anchorY: 'baseline' }
const hydro = {
  ...starter, id: 'bc-hydro-1983', families: undefined, colourways: { black: { all: '#111111' } },
  signatures: [{ id: 'standard', metrics: { font: 'body', baseline: 90, logotypeX: 120, capHeight: fontCap }, elements: [{ type: 'art', bounds: [0, 0, 300, 110], markup: `<g><circle cx="50" cy="50" r="48" stroke="{ink}" stroke-width="4" fill="none"/></g><g data-text="H" transform="matrix(.05 0 0 .05 120 90)"><path d="${H}" fill="{ink}"/></g><g data-text="o" transform="matrix(.05 0 0 .05 210 90)"><path d="${o}" fill="{ink}"/></g>` }] }],
  templates: [
    { id: 'letterhead-standard', unit: 'pt', width: 612, height: 792, elements: [{ ...logo, x: 324, y: 72 }, lines('address', 345, 85.5, 10, 11, ['{street}, {city}, B.C. {postal-code}', 'Telex {telex}'])] },
    { id: 'envelope-standard', unit: 'pt', width: 684, height: 297, elements: [{ ...logo, x: 36, y: 54 }, text('form-number', 18, 18, 6, '12345'), text('return-statement', 57, 18, 10, 'Return in ten days')] },
    { id: 'card-standard', unit: 'pt', width: 252, height: 144, elements: [logo, text('name', 94, 81, 12), lines('card-details', 94, 126, 8, 9, ['{title}, {division}', '{street}, {city}, B.C. {postal-code}'], { align: 'bottom' }), lines('card-telephone', 72, 126, 8, 9, ['{telephone}'], { align: 'bottom', anchor: 'end' })] }
  ]
}
const province = {
  ...starter, id: 'bc-province-1977', families: undefined,
  symbol: { name: 'provincial-test-symbol', viewBox: [0, 0, 100, 100], markup: '<circle cx="50" cy="50" r="50"/>' },
  fields: { name: { label: 'Name', placeholder: 'Ada North' } },
  templates: [
    { id: 'gu-card', label: 'General Use card', group: 'Stationery', unit: 'mm', width: 88.9, height: 50.8, sources: [{ book: 'reproduction', page: 'R08', printed: '7' }], elements: [{ type: 'symbol', id: 'symbol', x: 4, y: 6, height: 12, colour: 'ink' }, text('name', 20, 23.2, '7pt')] },
    { id: 'explore-stage', label: 'Canvas study', group: 'Explorations', width: 1000, height: 500, elements: [text('name', 50, 75, 24)] }
  ]
}
const hydroCtx = { brand: hydro, fonts, values: { name: 'Ada North', title: 'Planner', division: 'Design', street: '1 Main St', city: 'City', 'postal-code': '123', telephone: '12345', telex: '123' } }
const provinceCtx = { brand: province, fonts }
const saved = (ctx, diagram, options = {}) => {
  const result = renderConnectedDiagram(ctx, diagram, options)
  return { result, data: JSON.parse(JSON.stringify({ schema: 'brandkit.connected-manual@1', brandId: ctx.brand.id, diagram, options: connectedOptionsFrom(result.model) })) }
}

test('the registry routes each brand to its own diagram set', () => {
  assert.deepEqual(connectedDiagramChoices(hydro).map(item => item.id), ['anatomy', 'letterhead', 'envelope', 'card'])
  assert.deepEqual(connectedDiagramChoices(province).map(item => item.id), ['gu-card', 'explore-stage'])
  assert.deepEqual(connectedDiagramChoices(starter), [])
  assert.throws(() => renderConnectedDiagram(provinceCtx, 'card'), /not defined for the current brand/)
  assert.throws(() => renderConnectedDiagram(hydroCtx, 'gu-card'), /not defined for the current brand/)
})

test('default and edited Hydro settings preserve rendered geometry through JSON import', () => {
  for (const id of ['anatomy', 'letterhead', 'envelope', 'card']) for (const options of [{}, { logoWidthPt: 126, values: { name: 'Morgan Hydro', telephone: '98765' } }]) {
    const { result, data } = saved(hydroCtx, id, options)
    const parsed = readConnectedSettings(hydroCtx, data)
    const restored = renderConnectedDiagram(hydroCtx, parsed.diagram, parsed.options)
    assert.equal(restored.artSvg, result.artSvg, `${id}: visible geometry`)
    assert.deepEqual(restored.model.measurements, result.model.measurements, `${id}: connected values`)
    assert.equal(restored.unit, 'pt')
    assert.deepEqual(restored.model.physicalTrim, result.model.physicalTrim)
  }
})

test('edited Province settings preserve native millimetres, point-sized type and text', () => {
  const { result, data } = saved(provinceCtx, 'gu-card', { elementOverrides: { symbol: { x: 6, height: 14 }, name: { sizePt: 9 } }, values: { name: 'Morgan Province' } })
  const parsed = readConnectedSettings(provinceCtx, data)
  const restored = renderConnectedDiagram(provinceCtx, parsed.diagram, parsed.options)
  assert.equal(restored.artSvg, result.artSvg)
  assert.equal(restored.referenceSvg, result.referenceSvg)
  assert.deepEqual(restored.model.measurements, result.model.measurements)
  assert.deepEqual(restored.model.physicalTrim, { width: 88.9, height: 50.8, unit: 'mm' })
  assert.equal(restored.unit, 'mm')
  assert.equal(restored.model.measurements.find(m => m.id === 'name.type-size').value, 9)
  assert.equal(restored.model.measurements.find(m => m.id === 'symbol.height').value, 14)
  assert.equal(restored.model.controls.find(control => control.field === 'name').value, 'Morgan Province')
})

test('default Province settings preserve pixels without assigning fabrication dimensions', () => {
  for (const id of ['gu-card', 'explore-stage']) {
    const { result, data } = saved(provinceCtx, id)
    const parsed = readConnectedSettings(provinceCtx, data)
    const restored = renderConnectedDiagram(provinceCtx, parsed.diagram, parsed.options)
    assert.equal(restored.artSvg, result.artSvg)
    assert.equal(restored.unit, id === 'gu-card' ? 'mm' : 'px')
  }
  const result = renderConnectedDiagram(provinceCtx, 'explore-stage')
  assert.equal(result.model.physicalTrim.unit, 'px')
  assert.match(result.model.warnings.join(' '), /do not establish physical fabrication dimensions/)
  assert.equal(result.model.controls.find(control => control.key === 'elementOverrides.name.sizePt').value, 18)
})

test('import rejects mismatched brands, unknown controls and unsafe property names', () => {
  const { data } = saved(provinceCtx, 'gu-card')
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, brandId: hydro.id }), /different brand/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, diagram: 'card' }), /Choose settings/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, options: { elementOverrides: { invented: { x: 4 } } } }), /no elementOverrides.invented.x control/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, options: { elementOverrides: { symbol: { fill: 'red' } } } }), /no elementOverrides.symbol.fill control/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, options: { values: { unused: 'text' } } }), /no unused field/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, options: JSON.parse('{"elementOverrides":{"__proto__":{"x":5}}}') }), /Invalid element settings/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, options: { elementOverrides: { name: { sizePt: -1 } } } }), /positive|Invalid Province value/)
  assert.throws(() => readConnectedSettings(provinceCtx, { ...data, options: { elementOverrides: { symbol: { height: Infinity } } } }), /Invalid/)
  assert.throws(() => setConnectedControl({}, 'elementOverrides.__proto__.x', 1), /Invalid element control/)
})

test('control changes compose without mutating the previous settings object', () => {
  const initial = { elementOverrides: { name: { x: 20 } }, values: { name: 'Old name' } }
  const changed = setConnectedControl(initial, 'elementOverrides.name.sizePt', 10)
  const renamed = setConnectedControl(changed, 'values.name', 'New name')
  assert.deepEqual(initial, { elementOverrides: { name: { x: 20 } }, values: { name: 'Old name' } })
  assert.deepEqual(renamed, { elementOverrides: { name: { x: 20, sizePt: 10 } }, values: { name: 'New name' } })
  assert.deepEqual(setConnectedControl({ typeSizePt: 24 }, 'logoWidthPt', 126), { logoWidthPt: 126 })
  assert.deepEqual(setConnectedControl({ logoWidthPt: 126 }, 'typeSizePt', 24), { typeSizePt: 24 })
})
