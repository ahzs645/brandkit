import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { connectedManualDiagram, composeConnectedManualPage } from '../src/engine/connected-manual.js'

const folder = fileURLToPath(new URL('../brands/northwind/', import.meta.url))
const starter = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const fonts = await loadBrandFontsFromDisk(starter, folder)
const upem = fonts.faces.body.font.unitsPerEm
const H = fonts.path('H', 'body', upem, 0, 0)
const o = fonts.path('o', 'body', upem, 0, 0)
const fontCap = -fonts.bounds('H', 'body', upem).y1 * 0.05
const signature = {
  id: 'standard', metrics: { font: 'body', baseline: 90, logotypeX: 120, capHeight: fontCap },
  elements: [{ type: 'art', bounds: [0, 0, 300, 110], markup: `<g><circle cx="50" cy="50" r="48" stroke="{ink}" stroke-width="4" fill="none"/></g><g data-text="H" transform="matrix(.05 0 0 .05 120 90)"><path d="${H}" fill="{ink}"/></g><g data-text="o" transform="matrix(.05 0 0 .05 210 90)"><path d="${o}" fill="{ink}"/></g>` }]
}
const logo = { type: 'logo', signature: 'standard', colourway: 'black', x: 72, y: 45, width: 108, anchorY: 'baseline' }
const text = (id, x, y, size, value) => ({ type: 'text', id, x, y, size, text: value, font: 'body', colour: 'ink' })
const lines = (id, x, y, size, leading, rows, extra = {}) => ({ type: 'lines', id, x, y, size, leading, lines: rows.map(compose => ({ compose })), font: 'body', colour: 'ink', ...extra })
const brand = {
  ...starter, id: 'connected-test', families: undefined, signatures: [signature], colourways: { black: { all: '#111111' } },
  templates: [
    { id: 'letterhead-standard', unit: 'pt', width: 612, height: 792, elements: [{ ...logo, x: 324, y: 72 }, lines('address', 345, 85.5, 10, 11, ['{street}, {city}, B.C. {postal-code}', 'Telex {telex}'])] },
    { id: 'envelope-standard', unit: 'pt', width: 684, height: 297, elements: [{ ...logo, x: 36, y: 54 }, text('form-number', 18, 18, 6, '12345'), text('return-statement', 57, 18, 10, 'Return in ten days')] },
    { id: 'card-standard', unit: 'pt', width: 252, height: 144, elements: [logo, text('name', 94, 81, 12), lines('card-details', 94, 126, 8, 9, ['{title}, {division}', '{street}, {city}, B.C. {postal-code}'], { align: 'bottom' }), lines('card-telephone', 72, 126, 8, 9, ['{telephone}'], { align: 'bottom', anchor: 'end' })] }
  ]
}
const ctx = { brand, fonts, values: { name: 'Ada North', title: 'Planner', division: 'Design', street: '1 Main St', city: 'City', 'postal-code': '123', telephone: '12345', telex: '123' } }
const get = (result, id) => result.model.elements.find(e => e.id === id).bounds
const measurement = (result, id) => result.model.measurements.find(m => m.id === id)
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} ≈ ${b}`)

test('all four diagrams expose visible semantic targets and original-source provenance', () => {
  for (const id of ['anatomy', 'letterhead', 'envelope', 'card']) {
    const result = connectedManualDiagram(ctx, id)
    assert.equal(result.model.valid, true)
    assert.equal(result.model.source.pdfSha256.length, 64)
    assert.equal(result.model.source.page, id === 'anatomy' ? 'H02' : 'H16')
    assert.equal(result.sourcePlacement.scale, 1)
    assert.equal(result.sourcePlacement.crop.length, 4)
    const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
    const targets = new Set(Array.from(doc.getElementsByTagName('g')).map(g => g.getAttribute('data-element-id')).filter(Boolean))
    for (const annotation of result.model.annotations) for (const target of annotation.targetIds) assert.ok(targets.has(target), `${id}/${annotation.id} targets visible ${target}`)
    assert.doesNotMatch(result.svg, /<image\b/, 'the source scan is evidence, never the connected artwork')
  }
})

test('a width edit moves linked address anchors and exposes actual versus required width', () => {
  const original = connectedManualDiagram(ctx, 'letterhead')
  const edited = connectedManualDiagram(ctx, 'letterhead', { logoWidthPt: 144 })
  close(measurement(edited, 'signature-width').value, 2)
  assert.equal(measurement(edited, 'signature-width').status, 'fail')
  assert.match(measurement(edited, 'signature-width').label, /required/)
  close(get(edited, 'address').left, get(edited, 'brand-logo').logotype)
  assert.ok(get(edited, 'address').left > get(original, 'address').left)
  assert.notEqual(edited.artSvg, original.artSvg)
  assert.notEqual(edited.annotationSvg, original.annotationSvg)
})

test('moving the signature follows its baseline and exposes paper-offset failures', () => {
  const edited = connectedManualDiagram(ctx, 'letterhead', { logoXPt: 330, logoBaselinePt: 78 })
  close(get(edited, 'address').firstBaseline, 91.5)
  close(measurement(edited, 'address-gap').value, 3 / 16)
  assert.equal(measurement(edited, 'address-gap').status, 'pass')
  assert.equal(measurement(edited, 'right-offset').status, 'fail')
  assert.equal(measurement(edited, 'top-baseline').status, 'fail')
})

test('the card preserves the real telephone alignment and detects the former six-point drift', () => {
  const original = connectedManualDiagram(ctx, 'card')
  close(get(original, 'card-telephone').lastBaseline, get(original, 'card-details').lastBaseline)
  close(get(original, 'card-telephone').right, get(original, 'brand-logo').left)
  const broken = connectedManualDiagram(ctx, 'card', { elementOverrides: { 'card-telephone': { y: 132 } } })
  const alignment = measurement(broken, 'telephone-baseline')
  assert.equal(alignment.value, 6)
  assert.equal(alignment.status, 'fail')
  assert.equal(broken.model.valid, false)
})

test('type-size and copy edits change measured outlines and annotation leaders', () => {
  const original = connectedManualDiagram(ctx, 'card')
  const edited = connectedManualDiagram(ctx, 'card', { nameSizePt: 15, values: { name: 'A & B <Design>' } })
  assert.equal(measurement(edited, 'name-type-size').value, 15)
  assert.equal(measurement(edited, 'name-type-size').status, 'fail')
  assert.equal(get(edited, 'name').text, 'A & B <Design>')
  assert.match(edited.artSvg, /A &amp; B &lt;Design&gt;/)
  assert.notEqual(get(edited, 'name').ink.right, get(original, 'name').ink.right)
  assert.notEqual(edited.annotationSvg, original.annotationSvg)
})

test('empty text removes its drawing and dependent measurements without inventing an anchor', () => {
  const edited = connectedManualDiagram(ctx, 'card', { values: { name: '' } })
  assert.equal(get(edited, 'name'), null)
  assert.equal(measurement(edited, 'name-type-size'), undefined)
  assert.equal(measurement(edited, 'name-top-baseline'), undefined)
  assert.doesNotMatch(edited.annotationSvg, /data-annotation-id="name-type-size"/)
})

test('anatomy distinguishes ink height from nominal type size and scales both from the actual H path', () => {
  const original = connectedManualDiagram(ctx, 'anatomy')
  const metrics = get(original, 'brand-logotype').metrics
  assert.ok(metrics.fontSize > metrics.capHeight)
  close(measurement(original, 'type-size').value, metrics.fontSize)
  close(measurement(original, 'cap-height').value, metrics.capHeight)
  const edited = connectedManualDiagram(ctx, 'anatomy', { typeSizePt: metrics.fontSize * 1.25 })
  close(measurement(edited, 'type-size').value, metrics.fontSize * 1.25)
  close(measurement(edited, 'signature-span').value, measurement(original, 'signature-span').value * 1.25)
  const symbol = get(edited, 'brand-symbol')
  close(symbol.right - symbol.left, symbol.bottom - symbol.top)
})

test('unavailable inputs fail explicitly instead of silently substituting another signature', () => {
  assert.throws(() => connectedManualDiagram(ctx, 'missing'), /Unknown connected/)
  assert.throws(() => connectedManualDiagram(ctx, 'card', { signature: 'missing' }), /Unknown signature/)
  assert.throws(() => connectedManualDiagram(ctx, 'card', { logoWidthPt: 0 }), /positive/)
  assert.throws(() => connectedManualDiagram({ brand }, 'card'), /loaded brand fonts/)
  assert.throws(() => connectedManualDiagram(ctx, 'card', { elementOverrides: { typo: { y: 2 } } }), /Unknown editable element/)
})

test('full pages remove audited diagram objects and preserve surrounding reconstructed prose and folios', () => {
  const originalH02 = readFileSync(new URL('../manuals/bc/pages/hydro/H02.svg', import.meta.url), 'utf8')
  const originalH16 = readFileSync(new URL('../manuals/bc/pages/hydro/H16.svg', import.meta.url), 'utf8')
  const page2 = composeConnectedManualPage(ctx, 'H02', originalH02)
  const page16 = composeConnectedManualPage(ctx, 'H16', originalH16)
  assert.equal(page2.model.removedObjects.length, 37)
  assert.equal(page16.model.removedObjects.length, 60)
  const parse = svg => new DOMParser().parseFromString(svg, 'image/svg+xml')
  const prose = doc => Array.from(doc.getElementsByTagName('text')).filter(node => node.getAttribute('data-role') === 'source-registered-prose').map(node => node.toString())
  assert.deepEqual(prose(parse(page2.svg)), prose(parse(originalH02)), 'surrounding reconstruction prose is retained byte-equivalently after XML serialization')
  assert.match(page16.svg, />page 15<\/text>/)
  assert.doesNotMatch(page16.svg, /data-role="source-registered-shared-native-artwork"/)
  assert.doesNotMatch(page2.svg, /id="manual-02-92"/)
  assert.equal(page16.diagrams.length, 3)
  assert.equal(page2.diagrams.length, 1)
  assert.match(page16.svg, /connected-manual-provenance/)
  assert.match(page16.svg, /data-element-id="brand-logo"/)
  assert.match(page16.svg, /data-annotation-id="signature-width"/)
  assert.doesNotMatch(page16.svg, /data-element-id="connected-/)
  const ids = Array.from(parse(page16.svg).getElementsByTagName('*')).map(node => node.getAttribute('id')).filter(Boolean)
  assert.equal(new Set(ids).size, ids.length, 'XML IDs are unique while model target IDs remain canonical')
  assert.throws(() => composeConnectedManualPage(ctx, 'H03', originalH02), /only for H02 and H16/)
  assert.throws(() => composeConnectedManualPage(ctx, 'H02', '<svg viewBox="0 0 612 792"/>'), /not the audited version/)
})

test('long failure labels stay inside the expanded canvas and controls keep stable ranges', () => {
  const original = connectedManualDiagram(ctx, 'card')
  const edited = connectedManualDiagram(ctx, 'card', { logoXPt: 90, nameSizePt: 24, values: { name: 'A much longer editable name' } })
  const [x, y, width, height] = edited.viewBox
  assert.ok(x <= edited.contentBounds.left && y <= edited.contentBounds.top)
  assert.ok(x + width > edited.contentBounds.right && y + height > edited.contentBounds.bottom)
  for (const key of ['logoXPt', 'logoBaselinePt']) {
    const a = original.model.controls.find(c => c.key === key), b = edited.model.controls.find(c => c.key === key)
    assert.equal(a.min, b.min); assert.equal(a.max, b.max)
  }
  const name = get(edited, 'name'), logotype = get(edited, 'brand-logotype')
  close(name.ink.left - logotype.ink.left, 3.25)
  assert.equal(edited.model.valid, false)
  assert.ok(edited.model.layoutChecks.some(check => check.elementId === 'name' && check.status === 'fail'))
  assert.ok(edited.model.warnings.some(warning => /name extends beyond the application trim/.test(warning)))
})

test('outlined base-page labels are removed by their semantic text and the outlined folio survives', () => {
  for (const id of ['H02', 'H16']) {
    const document = new DOMParser().parseFromString(readFileSync(new URL(`../manuals/bc/pages/hydro/${id}.svg`, import.meta.url), 'utf8'), 'image/svg+xml')
    for (const node of Array.from(document.getElementsByTagName('text')).filter(node => node.getAttribute('data-role') === 'live-lettering')) {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      for (const attr of Array.from(node.attributes)) group.setAttribute(attr.name, attr.value)
      group.setAttribute('data-manual-text', node.textContent)
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', 'M0 0L1 0L1 1Z'); group.appendChild(path)
      node.parentNode.replaceChild(group, node)
    }
    const result = composeConnectedManualPage(ctx, id, new XMLSerializer().serializeToString(document))
    assert.equal(result.model.removedObjects.length, id === 'H02' ? 37 : 60)
    if (id === 'H16') assert.match(result.svg, /data-manual-text="page 15"/)
    else assert.doesNotMatch(result.svg, /data-manual-text="typesize"/)
  }
})
