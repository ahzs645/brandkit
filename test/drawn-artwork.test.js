// Artwork drawn on the vector page: what each kind draws, that it stays in its box, and what a
// saved drawing is checked for.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import svgpath from 'svgpath'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { DRAWN_PATTERNS, DRAWN_SHAPES, checkDrawing, cutToBox, drawnArtwork, drawnName, insetPolygon, newDrawing, showsOn, stretches } from '../src/mockups/drawn-artwork.js'
import { SCHEMA, defaultWrap, validateProject } from '../src/mockups/vehicle-layout.js'
import { createApparelProject, drawnApparelLayer, validateApparelProject } from '../src/mockups/apparel-layout.js'
import { wrapPatterns } from '../src/mockups/vehicle-artwork.js'

const DIR = fileURLToPath(new URL('../brands/northwind/', import.meta.url))
const brand = JSON.parse(readFileSync(DIR + 'brand.json', 'utf8'))
const fonts = await loadBrandFontsFromDisk(brand, DIR)
const boxOf = (svg) => /viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number)
const pathsOf = (svg) => [...svg.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d)
/** Share of the box that is painted. */
const painted = (svg) => {
  const { pixels } = new Resvg(svg, { fitTo: { mode: 'width', value: 300 } }).render()
  let on = 0
  for (let i = 3; i < pixels.length; i += 4) on += pixels[i] / 255
  return on / (pixels.length / 4)
}
const staysInside = (svg, label) => {
  const [x, y, w, h] = boxOf(svg)
  for (const d of pathsOf(svg)) svgpath(d).abs().unarc().iterate(([, ...v]) => {
    for (let i = 0; i + 1 < v.length; i += 2) assert.ok(v[i] >= x - 1 && v[i] <= x + w + 1 && v[i + 1] >= y - 1 && v[i + 1] <= y + h + 1, `${label}: ${v[i]} ${v[i + 1]} leaves the box`)
  })
}

test('every shape fills its box at any proportion, whole or as an outline', () => {
  for (const shape of Object.keys(DRAWN_SHAPES)) for (const ratio of [0.1, 0.5, 1, 3, 20]) {
    const whole = drawnArtwork({ ...newDrawing('shape', { shape }), ratio })
    assert.ok(Math.abs(whole.width / whole.height - ratio) < 1e-9)
    staysInside(whole.svg, `${shape} ${ratio}`)
    assert.doesNotMatch(whole.svg, /NaN|undefined|stroke|clip/)
    const line = drawnArtwork({ ...newDrawing('shape', { shape }), ratio, outline: true, weight: 0.12 })
    staysInside(line.svg, `${shape} ${ratio} outline`)
    if (shape !== 'line') assert.ok(painted(line.svg) < painted(whole.svg), `${shape} ${ratio}: the outline is open`)
  }
  assert.ok(painted(drawnArtwork(newDrawing('shape')).svg) > 0.99)
})

test('an outline is the shape further in, and cutting keeps what is in the box', () => {
  assert.deepEqual(insetPolygon([[0, 0], [10, 0], [10, 10], [0, 10]], 2), [[2, 2], [8, 2], [8, 8], [2, 8]])
  assert.equal(insetPolygon([[0, 0], [10, 0], [10, 10], [0, 10]], 6), null)
  assert.deepEqual(cutToBox([[-5, -5], [5, -5], [5, 5], [-5, 5]], 10, 10).map(String).sort(), ['0,0', '0,5', '5,0', '5,5'])
  assert.deepEqual(cutToBox([[20, 20], [30, 20], [30, 30]], 10, 10), [])
})

test('patterns stay in their box, follow their settings and stay a sensible size', () => {
  for (const pattern of Object.keys(DRAWN_PATTERNS)) for (const ratio of [0.1, 1, 7]) for (const [density, weight, angle] of [[2, 0.1, 0], [12, 0.5, 45], [40, 0.9, -120]]) {
    const { svg } = drawnArtwork({ ...newDrawing('pattern', { pattern }), ratio, density, weight, angle })
    staysInside(svg, `${pattern} ${ratio} ${density}`)
    assert.doesNotMatch(svg, /NaN|undefined/)
    assert.ok(svg.length < 700000, `${pattern} ${ratio} ${density}: ${svg.length}`)
    assert.ok(painted(svg) > 0.001, `${pattern} ${ratio} ${density} ${weight} shows`)
  }
  const stripes = (weight) => painted(drawnArtwork({ ...newDrawing('pattern'), weight }).svg)
  assert.ok(stripes(0.8) > stripes(0.4) + 0.2)
  assert.ok(painted(drawnArtwork({ ...newDrawing('pattern'), ground: '#ffffff' }).svg) > 0.99)
})

test('words are outlines in the brand’s type, and grow longer rather than smaller', () => {
  const make = (changes) => drawnArtwork({ ...newDrawing('text'), ...changes }, { brand, fonts })
  const short = make({ text: 'Field' }), long = make({ text: 'Field crew' })
  assert.doesNotMatch(short.svg, /<text/)
  assert.ok(long.width > short.width * 1.5)
  assert.ok(Math.abs(long.height - short.height) < 0.5)
  assert.ok(make({ text: 'Field', tracking: 0.3 }).width > short.width)
  assert.ok(make({ text: 'Field\ncrew' }).height > short.height * 1.8)
  for (const curve of [-300, -90, 60, 300]) { const bent = make({ text: 'Field crew', curve }); staysInside(bent.svg, `curve ${curve}`); assert.ok(bent.height > long.height) }
  const row = make({ text: 'a very long line of words that goes on and on past any panel' })
  assert.ok(row.width / row.height <= 20.001)
  // Letters the brand's faces do not have stay live, and an empty box still has something to hold.
  assert.match(make({ text: '日本' }).svg, /<text/)
  assert.ok(make({ text: '  ' }).width > 10)
  assert.match(drawnArtwork({ ...newDrawing('text'), text: '<b>&"' }, { brand: {}, fonts: null }).svg, /&lt;b&gt;&amp;&quot;/)
})

test('a brand’s own pattern is used as it is drawn', () => {
  const patterns = wrapPatterns(brand, fonts), drawing = newDrawing('pattern', { pattern: `brand:${patterns[0].id}` })
  assert.equal(drawnArtwork(drawing, { brand, fonts, patterns }).svg, patterns[0].make())
  assert.equal(stretches(drawing), false)
  assert.equal(stretches(newDrawing('shape')), true)
  assert.equal(checkDrawing(drawing, { patterns: [] }).pattern, 'stripes')
  assert.equal(checkDrawing(drawing, { patterns: patterns.map((entry) => entry.id) }).pattern, drawing.pattern)
})

test('a saved drawing keeps only what it may hold', () => {
  for (const type of ['text', 'shape', 'pattern']) assert.deepEqual(checkDrawing({ ...newDrawing(type), extra: 1 }), newDrawing(type))
  for (const wrong of [null, { type: 'image' }, { ...newDrawing('shape'), fill: 'red' }, { ...newDrawing('shape'), ratio: 40 }, { ...newDrawing('shape'), shape: 'constructor' },
    { ...newDrawing('text'), text: 'x'.repeat(121) }, { ...newDrawing('text'), tracking: NaN }, { ...newDrawing('pattern'), pattern: 'none' }, { ...newDrawing('pattern'), ground: 3 }]) assert.throws(() => checkDrawing(wrong), /drawn artwork/)
  assert.equal(drawnName({ ...newDrawing('text'), text: 'Field\n crew ' }), 'Field crew')
  assert.equal(showsOn(['#1f4e46', '#ffffff'], '#ffffff'), '#1f4e46')
  assert.equal(showsOn(['#1f4e46', '#ffffff'], '#14171a'), '#ffffff')
  // On a wrap it has to show on every colour there, not only on the paint.
  assert.equal(showsOn(['#1f4e46', '#cfe4dc', '#d2451e'], ['#fffdf3', '#1f4e46']), '#d2451e')
})

test('drawn artwork is saved and opened again with a vehicle and with a garment', () => {
  const drawing = newDrawing('shape', { shape: 'star', fill: '#AA3311' })
  const project = { schema: SCHEMA, model: 'pickup', paint: '#ffffff', wrap: defaultWrap(), backdrop: 'studio', layers: [{ id: 'one', name: 'Star', model: 'pickup', area: 'left', visible: true, locked: false, placement: { u: 0, v: 0, width: 0.3, rotation: 0 }, artwork: { kind: 'drawn', drawing, logo: '', tagline: '', website: '', upload: null, file: '' } }] }
  const opened = validateProject(JSON.parse(JSON.stringify(project)))
  assert.deepEqual(opened.layers[0].artwork.drawing, checkDrawing(drawing))
  assert.throws(() => validateProject({ ...project, layers: [{ ...project.layers[0], artwork: { ...project.layers[0].artwork, drawing: { type: 'script' } } }] }))
  const garment = createApparelProject({ logo: 'x', aspect: 3 })
  const layer = drawnApparelLayer({ drawing, aspect: 1, area: garment.layers[0].area, product: garment.product })
  const again = validateApparelProject(JSON.parse(JSON.stringify({ ...garment, layers: [layer], selectedLayerId: layer.id })), { logos: ['x'], patterns: [] })
  assert.deepEqual(again.layers[0].drawing, checkDrawing(drawing))
  assert.equal(again.layers[0].logo, layer.logo)
})
