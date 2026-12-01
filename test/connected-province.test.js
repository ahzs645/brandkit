import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DOMParser } from '@xmldom/xmldom'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { createFontProvider } from '../src/fonts/provider.js'
import { connectedProvinceDiagrams, connectedProvinceDiagram } from '../src/engine/connected-province.js'
import { connectedOptionsFrom, readConnectedSettings } from '../src/engine/connected-manual-registry.js'

// Self-contained representative applications use the repository's real font files. The
// external Province pack is checked separately; normal tests do not need that download.
const folder = fileURLToPath(new URL('../brands/northwind/', import.meta.url))
const starter = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const loaded = await loadBrandFontsFromDisk(starter, folder)
const fonts = createFontProvider({ ...loaded.faces, regular: loaded.faces.body, medium: loaded.faces.bold, italic: { ...loaded.faces.body, slant: 0.15 } })
const capRatio = -fonts.bounds('H', 'body', 1).y1
const source = [{ book: 'reproduction', page: 'R08', printed: '7', title: 'General Use stationery' }]
const background = { type: 'background', fill: 'paper' }
const symbol = { type: 'symbol', id: 'symbol', x: 9, y: 9, height: 18, colour: 'ink' }
const text = (id, x, y, size, other = {}) => ({ type: 'text', id, x, y, size, font: 'body', colour: 'ink', ...other })
const paragraph = (id, other = {}) => ({ type: 'paragraph', id, x: 36, y: 11.57, width: 52, size: '10pt', leading: 4.25, maxLines: 3, font: 'body', colour: 'ink', ...other })
const rule = y => ({ type: 'line', id: 'rule', x1: 36, y1: y, x2: 186, y2: y, stroke: 'ink', strokeWidth: '0.5pt' })
const brand = {
  ...starter, id: 'bc-province-1977', name: 'Province test fixture', families: undefined,
  fonts: { ...starter.fonts, body: { ...starter.fonts.body, capHeight: capRatio }, regular: { ...starter.fonts.body, capHeight: capRatio }, medium: starter.fonts.bold, italic: starter.fonts.body },
  symbol: { name: 'test-symbol', viewBox: [0, 0, 100, 100], markup: '<path d="M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0Z"/><path d="M25 50c0 -25 50 -25 50 0s-50 25 -50 0Z" fill="white"/>' },
  colourways: { black: { all: '#111111' } },
  fields: {
    name: { label: 'Name', placeholder: 'Ada North' }, ministry: { label: 'Ministry', placeholder: 'Ministry of Forests', multiline: true },
    street: { label: 'Street', placeholder: '1 Main Street' }, city: { label: 'City', placeholder: 'Victoria' },
    telephone: { label: 'Telephone', placeholder: '12345' }, 'unit-number': { label: 'Unit number', placeholder: 'This global placeholder is not the zone default' },
    memo: { label: 'Memorandum', placeholder: 'Short memo' }
  },
  signatures: [{
    id: 'vehicle', metrics: { font: 'body', capHeight: 10, baseline: 125, logotypeX: 0 },
    elements: [
      { type: 'symbol', x: -50, y: 0, height: 100 },
      { type: 'text', text: 'Province of British Columbia', x: 0, y: 125, size: 10 / capRatio, font: 'body', anchor: 'middle' },
      { type: 'stack', x: 0, y: 160, anchor: 'middle', items: [{ field: 'ministry', size: 20 / capRatio, font: 'regular', leading: 29, wrap: 260 }] }
    ]
  }],
  illustrations: {
    truck: {
      title: 'Truck with editable branding', viewBox: [0, 0, 400, 200], object: '<rect x="5" y="5" width="390" height="190" fill="#ddd"/>',
      zones: [
        { id: 'door', box: [20, 20, 90, 150], kind: 'signature' },
        { id: 'fixed-mark', box: [130, 20, 90, 150], kind: 'signature' },
        { id: 'front-unit', box: [250, 20, 100, 35], kind: 'text' },
        { id: 'rear-unit', box: [250, 100, 100, 35], kind: 'text' }
      ]
    }
  },
  templates: [
    { id: 'gu-letterhead', label: 'Letterhead, General Use', group: 'Stationery', unit: 'mm', width: 215.9, height: 279.4, sources: source, elements: [background, symbol, paragraph('ministry'), rule(29)] },
    { id: 'gu-card', label: 'Calling card, General Use', group: 'Stationery', unit: 'mm', width: 88.9, height: 50.8, sources: source, elements: [
      background, { ...symbol, x: 4, y: 6, height: 12 },
      text('province', 20, 9, '9pt', { text: 'Province of BC', locked: true }), text('name', 20, 23.2, '7pt'),
      { type: 'lines', id: 'address', x: 50, y: 23.2, size: '7pt', leading: 3, font: 'body', colour: 'ink', lines: [{ id: 'street' }, { id: 'city' }] },
      text('phone', 20, 38.2, '7pt', { compose: 'Phone: {telephone}' }),
      { ...rule(19.5), x1: 20, x2: 85 }
    ] },
    { id: 'minister-card', label: 'Centred card', group: 'Stationery', unit: 'mm', width: 88.9, height: 50.8, sources: source, elements: [background, text('name', 44.45, 25, '7pt', { anchor: 'middle' })] },
    { id: 'memorandum', label: 'Memorandum', group: 'Office', unit: 'mm', width: 100, height: 100, sources: [{ book: 'general', page: 'G14', printed: '12' }], elements: [background, paragraph('memo', { x: 10, y: 15, width: 30, maxLines: 2 }), text('date-line', 10, 50, '8pt', { compose: 'Date: {date}' })] },
    { id: 'vehicle-door', label: 'Vehicle door', group: 'Vehicles', unit: 'mm', width: 1016, height: 762, sources: [{ book: 'vehicle', page: 'V05', printed: '3' }], elements: [background, { type: 'logo', signature: 'vehicle', colourway: 'black', x: 508, y: 254, anchorX: 'logotype', points: 36 / capRatio }] },
    { id: 'illustrated-truck', label: 'Truck illustration', group: 'Illustrations', width: 800, height: 400, sources: [{ book: 'vehicle', page: 'V13', printed: '11' }], elements: [background, {
      type: 'illustration', illustration: 'truck', x: 0, y: 0, width: 800, height: 400, fields: ['ministry', 'unused'],
      zones: { door: { signature: 'vehicle', defaults: { ministry: 'Department of Parks' } }, 'fixed-mark': { signature: 'vehicle', values: { ministry: '' } }, 'front-unit': { id: 'unit-number', text: 'FRONT', font: 'body' }, 'rear-unit': { id: 'unit-number', text: 'REAR', font: 'body' } }
    }] },
    { id: 'explore-study', label: 'Study', group: 'Explorations', width: 600, height: 400, sources: source, elements: [background, { type: 'logo', signature: 'vehicle', colourway: 'black', x: 100, y: 20, width: 300, height: 350, values: { ministry: '' } }] },
    { id: 'path-semantics', label: 'Path geometry', group: 'Geometry fixture', unit: 'mm', width: 150, height: 60, sources: source, elements: [
      { type: 'path', id: 'implicit', d: 'M10 10h20 10v20 -5h-30z', fill: 'ink' },
      { type: 'path', id: 'smooth', d: 'M10 30C10 10 30 10 30 30S50 50 50 30Z', fill: 'ink' },
      { type: 'path', id: 'arc', d: 'M70 30a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z', fill: 'ink' },
      { type: 'path', id: 'exponent', d: 'M1e2 10h20v20h-20z', fill: 'ink' }
    ] }
  ]
}
const ctx = { brand, fonts }
const get = (result, id) => result.model.elements.find(e => e.id === id)?.bounds
const measurement = (result, id) => result.model.measurements.find(m => m.id === id)
const close = (a, b, tolerance = 0.001) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≈ ${b}`)

test('Province catalog and diagrams use the selected applications and honest baseline provenance', () => {
  assert.deepEqual(connectedProvinceDiagrams(brand).map(item => item.id), brand.templates.map(item => item.id))
  assert.equal(connectedProvinceDiagrams(brand).find(item => item.id === 'illustrated-truck').unit, 'px')
  for (const template of brand.templates) {
    const result = connectedProvinceDiagram(ctx, template.id)
    assert.equal(result.model.valid, true, template.id)
    assert.equal(result.model.source.family, 'province')
    assert.equal(result.model.source.referenceKind, 'reconstructed-template')
    assert.deepEqual(result.model.source.sources, template.sources)
    assert.match(result.referenceLabel, /not the original scan/)
    assert.deepEqual(result.referenceViewBox, [0, 0, template.width, template.height])
    assert.deepEqual([result.sourcePlacement.x, result.sourcePlacement.y, result.sourcePlacement.scale], [0, 0, 1])
    const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
    const targets = new Set(Array.from(doc.getElementsByTagName('*')).map(node => node.getAttribute('data-element-id')).filter(Boolean))
    for (const annotation of result.model.annotations) for (const id of annotation.targetIds) assert.ok(targets.has(id), `${template.id}: ${annotation.id} connects to visible ${id}`)
    assert.doesNotMatch(result.svg, /<image\b|<text\b/)
  }
})

test('rule edits move the visible geometry and fail the cited manual transcription', () => {
  const before = connectedProvinceDiagram(ctx, 'gu-letterhead')
  const edited = connectedProvinceDiagram(ctx, 'gu-letterhead', { elementOverrides: { rule: { y1: 31, y2: 31 } } })
  const actual = measurement(edited, 'rule.baseline')
  assert.equal(actual.value, 31)
  assert.equal(actual.required.value, 29)
  assert.equal(actual.status, 'fail')
  assert.match(actual.label, /required 29 mm; manual transcription/)
  assert.equal(edited.model.valid, false)
  assert.notEqual(edited.artSvg, before.artSvg)
  assert.equal(edited.referenceSvg, before.referenceSvg)
  const evidence = edited.model.annotations.find(a => a.id === 'rule.baseline').provenance
  assert.equal(evidence.kind, 'manual-transcription')
  assert.equal(evidence.independentlyVerifiedAgainstOriginalScan, false)
  assert.equal(edited.model.annotations.find(a => a.id === 'symbol.height').provenance.kind, 'template-baseline')
  const tilted = connectedProvinceDiagram(ctx, 'gu-letterhead', { elementOverrides: { rule: { y2: 31 } } })
  assert.equal(measurement(tilted, 'rule.height').status, 'fail', 'editing one endpoint remains measurable instead of dropping the line anchor')
})

test('symbol dimensions and offsets are taken from the same scaled visible paths', () => {
  const original = connectedProvinceDiagram(ctx, 'gu-letterhead')
  const edited = connectedProvinceDiagram(ctx, 'gu-letterhead', { elementOverrides: { symbol: { height: 24, y: 12 } } })
  close(get(original, 'symbol').ink.bottom - get(original, 'symbol').ink.top, 18)
  close(get(edited, 'symbol').ink.bottom - get(edited, 'symbol').ink.top, 24)
  close(get(edited, 'symbol').ink.top, 12)
  assert.equal(measurement(edited, 'symbol.height').value, 24)
  assert.equal(measurement(edited, 'symbol.height').status, 'fail')
  assert.match(measurement(edited, 'symbol.height').label, /template baseline 18 mm/)
  assert.match(edited.annotationSvg, /template baseline 18 mm/)
  assert.equal(measurement(edited, 'symbol.top').status, 'fail')
})

test('physical type controls use points while geometry and leading retain their native units', () => {
  const original = connectedProvinceDiagram(ctx, 'gu-card')
  const control = key => original.model.controls.find(c => c.key === key)
  assert.equal(control('elementOverrides.name.sizePt').unit, 'pt')
  assert.equal(control('elementOverrides.name.sizePt').value, 7)
  assert.equal(control('elementOverrides.symbol.height').unit, 'mm')
  close(control('elementOverrides.address.leadingPt').value, 3 * 72 / 25.4)
  const edited = connectedProvinceDiagram(ctx, 'gu-card', { elementOverrides: { name: { sizePt: 10 }, address: { leadingPt: 12 } }, values: { name: 'A & B <Studio>' } })
  assert.equal(measurement(edited, 'name.type-size').value, 10)
  assert.equal(measurement(edited, 'name.type-size').required.value, 7)
  assert.equal(measurement(edited, 'name.type-size').status, 'fail')
  close(measurement(edited, 'address.leading').value, 12)
  close(get(edited, 'name').metrics.capHeight, -fonts.bounds('H', 'body', 10 * 25.4 / 72).y1)
  assert.match(edited.artSvg, /A &amp; B &lt;Studio&gt;/)
  assert.notEqual(edited.annotationSvg, original.annotationSvg)
})

test('copy changes preserve a real centred anchor without fixing placeholder text widths', () => {
  const original = connectedProvinceDiagram(ctx, 'minister-card')
  const edited = connectedProvinceDiagram(ctx, 'minister-card', { values: { name: 'Alexandra North' } })
  assert.equal(edited.model.valid, true)
  close(measurement(edited, 'name.anchor').value, 44.45)
  assert.equal(measurement(edited, 'name.anchor').status, 'pass')
  assert.ok(measurement(edited, 'name.width').value > measurement(original, 'name.width').value)
  assert.equal(edited.referenceSvg, original.referenceSvg)
  const shifted = connectedProvinceDiagram(ctx, 'minister-card', { elementOverrides: { name: { x: 47 } } })
  assert.equal(measurement(shifted, 'name.anchor').status, 'fail')
})

test('empty editable text removes dependent measurements without inventing zero-width ink', () => {
  const edited = connectedProvinceDiagram(ctx, 'gu-card', { values: { name: '', telephone: '' } })
  assert.equal(get(edited, 'name'), null)
  assert.equal(get(edited, 'phone'), null)
  assert.equal(measurement(edited, 'name.type-size'), undefined)
  assert.equal(measurement(edited, 'phone.baseline'), undefined)
  assert.doesNotMatch(edited.annotationSvg, /data-annotation-id="name.type-size"/)
})

test('paragraph checks expose omitted content and actual trim overflow', () => {
  const clipped = connectedProvinceDiagram(ctx, 'memorandum', { values: { memo: 'First\nSecond\nThird\nFourth' } })
  const check = clipped.model.layoutChecks.find(c => c.type === 'text-completeness')
  assert.equal(check.available, 2)
  assert.equal(check.required, 4)
  assert.equal(check.status, 'fail')
  assert.equal(clipped.model.valid, false)
  assert.match(check.message, /omit/)
  assert.doesNotMatch(clipped.artSvg, /aria-label="Third"/)
  const overflow = connectedProvinceDiagram(ctx, 'gu-card', { elementOverrides: { name: { x: 85 } } })
  const outside = overflow.model.layoutChecks.find(c => c.elementId === 'name')
  assert.equal(outside.unit, 'mm')
  assert.equal(outside.status, 'fail')
  assert.ok(outside.overflow.right > 0)
  assert.equal(overflow.model.valid, false)
})

test('signature internals have real path transforms and captured font metrics', () => {
  const original = connectedProvinceDiagram(ctx, 'vehicle-door')
  const symbolPart = get(original, 'brand-logo.symbol-1')
  close(symbolPart.bottom - symbolPart.top, 127)
  close(symbolPart.ink.bottom - symbolPart.ink.top, 127)
  assert.equal(measurement(original, 'brand-logo.symbol-1.height').required.unit, 'in')
  const lettering = get(original, 'brand-logo.text-1')
  close(lettering.metrics.capHeight, 12.7)
  assert.match(lettering.metrics.method, /Actual renderer font call/)
  const resized = connectedProvinceDiagram(ctx, 'vehicle-door', { elementOverrides: { 'brand-logo': { points: 45 / capRatio } } })
  close(get(resized, 'brand-logo.text-1').metrics.capHeight, 12.7 * 1.25)
  assert.equal(measurement(resized, 'brand-logo.symbol-1.height').status, 'fail')
  assert.equal(resized.referenceSvg, original.referenceSvg)
})

test('illustration zones remain connected in pixels and expose only fields they consume', () => {
  const original = connectedProvinceDiagram(ctx, 'illustrated-truck')
  assert.equal(original.unit, 'px')
  assert.ok(get(original, 'zone:door'))
  assert.match(original.artSvg, /data-zone="door"[^>]*data-element-id="zone:door"/)
  assert.match(original.model.warnings.join(' '), /do not establish physical fabrication dimensions/)
  assert.ok(!original.model.controls.some(control => control.field === 'unused'))
  assert.equal(original.model.controls.find(control => control.field === 'ministry').value, 'Department of Parks')
  assert.equal(original.model.controls.find(control => control.field === 'unit-number').value, '', 'distinct zone defaults stay distinct')
  const changed = connectedProvinceDiagram(ctx, 'illustrated-truck', { values: { ministry: 'Department of\nTransit and\nInfrastructure\nPlanning' } })
  assert.notEqual(changed.artSvg, original.artSvg)
  assert.notDeepEqual(get(changed, 'zone:door').ink, get(original, 'zone:door').ink)
  assert.deepEqual(get(changed, 'zone:fixed-mark').ink, get(original, 'zone:fixed-mark').ink)
  assert.equal(changed.referenceSvg, original.referenceSvg)
  assert.ok(!connectedProvinceDiagram(ctx, 'explore-study').model.controls.some(control => control.field === 'ministry'), 'a fixed signature field is not a dead input')
})

test('saving and loading defaults reproduces exact application artwork and leaves source data untouched', () => {
  const snapshot = JSON.stringify(brand)
  for (const template of brand.templates) {
    const original = connectedProvinceDiagram(ctx, template.id)
    const data = { schema: 'brandkit.connected-manual@1', brandId: brand.id, diagram: template.id, options: connectedOptionsFrom(original.model) }
    const restored = readConnectedSettings(ctx, data)
    assert.equal(connectedProvinceDiagram(ctx, restored.diagram, restored.options).artSvg, original.artSvg, template.id)
  }
  assert.equal(JSON.stringify(brand), snapshot)
})

test('full SVG paths retain implicit commands, smooth curves, arcs and scientific coordinates', () => {
  const diagram = connectedProvinceDiagram(ctx, 'path-semantics')
  for (const [id, expected] of [['implicit', [10, 10, 40, 30]], ['smooth', [10, 15, 50, 45]], ['arc', [70, 20, 90, 40]], ['exponent', [100, 10, 120, 30]]]) {
    const box = get(diagram, id).ink
    for (const [i, key] of ['left', 'top', 'right', 'bottom'].entries()) close(box[key], expected[i])
  }
})

test('invalid geometry and missing font outlines fail explicitly', () => {
  assert.throws(() => connectedProvinceDiagram(ctx, 'unknown'), /Unknown connected Province/)
  assert.throws(() => connectedProvinceDiagram(ctx, 'gu-card', { elementOverrides: { symbol: { height: -1 } } }), /Invalid Province value/)
  assert.throws(() => connectedProvinceDiagram(ctx, 'gu-card', { elementOverrides: { symbol: { markup: '<script/>' } } }), /Unsupported Province property/)
  assert.throws(() => connectedProvinceDiagram(ctx, 'gu-card', { elementOverrides: { missing: { x: 1 } } }), /Unknown Province element/)
  const missingRegular = createFontProvider({ body: loaded.faces.body })
  assert.throws(() => connectedProvinceDiagram({ ...ctx, fonts: missingRegular }, 'vehicle-door'), /every rendered text face/)
  assert.throws(() => connectedProvinceDiagram({ brand }, 'gu-card'), /loaded brand fonts/)
})
