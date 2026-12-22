// Shapes joined and cut on the vector page: the result is compared, pixel by pixel, with what the
// parts themselves cover, and the parts come back where they were.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { COMBINE, combinePaths, outlineBox } from '../src/mockups/path-combine.js'
import { checkDrawing, combineDrawings, combines, drawnArtwork, drawnName, newDrawing, oneColour, recombined, separateDrawing, stretches } from '../src/mockups/drawn-artwork.js'
import { wrapPatterns } from '../src/mockups/vehicle-artwork.js'

const DIR = fileURLToPath(new URL('../brands/northwind/', import.meta.url))
const brand = JSON.parse(readFileSync(DIR + 'brand.json', 'utf8'))
const fonts = await loadBrandFontsFromDisk(brand, DIR)
const patterns = wrapPatterns(brand)
const context = { brand, fonts, patterns }

/** Which of 200 × 200 points of a 4 × 4 metre panel an item covers. */
const SIZE = 200
const covers = ({ drawing, placement }) => {
  const { svg, width, height } = drawnArtwork(drawing, context)
  const scale = placement.width / width
  const inner = svg.replace(/^<svg [^>]*viewBox="([^"]+)"[^>]*>/, (_, box) => { const [x, y] = box.split(' ').map(Number); return `<g transform="translate(${placement.u + 2} ${2 - placement.v}) rotate(${-placement.rotation}) scale(${scale}) translate(${-width / 2 - x} ${-height / 2 - y})">` }).replace('</svg>', '</g>')
  const { pixels } = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4" width="${SIZE}" height="${SIZE}">${inner}</svg>`).render()
  return Array.from({ length: SIZE * SIZE }, (_, i) => pixels[i * 4 + 3] / 255)
}
const RULE = { join: (a, b) => a || b, cut: (a, b) => a && !b, overlap: (a, b) => a && b, knock: (a, b) => a !== b }
const differs = (made, wanted) => made.reduce((sum, value, i) => sum + (wanted[i] == null ? 0 : Math.abs(value - wanted[i]) > 0.5 ? 1 : 0), 0) / made.length
const at = (u, v, width, rotation = 0) => ({ u, v, width, rotation })

const words = newDrawing('text', { text: 'Bog & co', fill: '#112233' })
const pairs = [
  ['rectangle and star', { drawing: newDrawing('shape', { fill: '#aa0000' }), placement: at(0.1, -0.1, 2, 20) }, { drawing: newDrawing('shape', { shape: 'star' }), placement: at(0.6, 0.3, 1.2, -35) }],
  ['ellipse and words', { drawing: newDrawing('shape', { shape: 'ellipse', ratio: 1.5 }), placement: at(-0.2, 0.2, 2.4) }, { drawing: words, placement: at(-0.1, 0.3, 1.6, 12) }],
  ['words and stripes', { drawing: words, placement: at(0, 0, 3, -8) }, { drawing: newDrawing('pattern', { density: 5 }), placement: at(0.3, 0, 2, 0) }],
  ['outline and halftone', { drawing: newDrawing('shape', { shape: 'triangle', outline: true, weight: 0.4 }), placement: at(0, 0, 2.2, 90) }, { drawing: newDrawing('pattern', { pattern: 'halftone', density: 6, ratio: 1 }), placement: at(0, 0, 2.2, 30) }]
]
test('joined, cut, overlapping and knocked out shapes cover what they should', () => {
  for (const [label, a, b] of pairs) {
    const [first, second] = [covers(a), covers(b)]
    for (const op of Object.keys(COMBINE)) {
      const made = combineDrawings(op, [a, b], context)
      // Points on an edge of either part are left out.
      const wanted = first.map((value, i) => (value > 0.05 && value < 0.95) || (second[i] > 0.05 && second[i] < 0.95) ? null : RULE[op](value > 0.5, second[i] > 0.5) ? 1 : 0)
      assert.ok(differs(covers(made), wanted) < 0.001, `${label}, ${op}`)
      assert.equal(made.drawing.fill, a.drawing.fill)
      assert.equal(drawnName(made.drawing), COMBINE[op].name)
      const { width, height, svg } = drawnArtwork(made.drawing, context)
      assert.ok(Math.abs(made.aspect - width / height) < 1e-9 && Math.abs(Math.max(width, height) - 1000) < 1e-6)
      assert.doesNotMatch(svg, /NaN|undefined|stroke|clip|<text/)
    }
  }
})

test('the parts come back as they were, after the whole is moved, turned and resized', () => {
  const [, a, b] = pairs[0]
  const made = combineDrawings('cut', [a, b], context)
  const same = separateDrawing(made.drawing, made.placement, context)
  ;[a, b].forEach((item, i) => {
    assert.deepEqual(same[i].drawing, item.drawing)
    for (const key of ['u', 'v', 'width', 'rotation']) assert.ok(Math.abs(same[i].placement[key] - item.placement[key]) < 1e-3, `${key} of part ${i + 1}`)
  })
  // Moved, turned and halved, the parts separated and cut again make the same shape.
  const placement = at(0.2, -0.3, made.placement.width / 2, 50)
  const again = combineDrawings('cut', separateDrawing(made.drawing, placement, context), context)
  assert.ok(differs(covers(again), covers({ drawing: made.drawing, placement })) < 0.004)
})

test('another way of combining leaves the parts where they are', () => {
  const [, a, b] = pairs[0]
  const cut = combineDrawings('cut', [a, b], context), joined = combineDrawings('join', [a, b], context)
  const changed = recombined(cut.drawing, { ...cut.drawing, op: 'join' }, cut.placement, context)
  for (const key of ['u', 'v', 'width', 'rotation']) assert.ok(Math.abs(changed.placement[key] - joined.placement[key]) < 1e-3, key)
})

test('combined shapes combine again, several at a time, and nothing left is no shape', () => {
  const [, a, b] = pairs[0]
  const made = combineDrawings('join', [a, b], context)
  const hole = { drawing: newDrawing('shape', { shape: 'ellipse' }), placement: at(0.2, 0, 0.5) }
  const nested = combineDrawings('cut', [made, hole], context)
  assert.equal(nested.drawing.parts[0].drawing.type, 'combined')
  assert.equal(separateDrawing(nested.drawing, nested.placement, context).length, 2)
  assert.deepEqual(checkDrawing(JSON.parse(JSON.stringify(nested.drawing))), nested.drawing)
  assert.ok(combineDrawings('join', [a, b, hole], context))
  assert.equal(combineDrawings('overlap', [{ ...a, placement: at(-1.5, 0, 0.3) }, { ...b, placement: at(1.5, 0, 0.3) }], context), null)
  assert.equal(combineDrawings('cut', [hole, { drawing: newDrawing('shape'), placement: at(0, 0, 3) }], context), null)
  assert.equal(stretches(nested.drawing), false)
})

test('a picture keeps its colours when it is cut, and is one colour when it is joined', () => {
  const picture = { type: 'traced', name: 'Badge', width: 200, height: 100, shapes: [{ fill: '#ff0000', d: 'M0 0L100 0L100 100L0 100Z' }, { fill: '#0000ff', d: 'M100 0L200 0L200 100L100 100Z' }] }
  const item = { drawing: checkDrawing(picture), placement: at(0, 0, 2) }, hole = { drawing: newDrawing('shape', { shape: 'ellipse' }), placement: at(0, 0, 0.6) }
  assert.equal(drawnName(item.drawing), 'Badge')
  assert.equal(oneColour(item.drawing), null)
  const cut = drawnArtwork(combineDrawings('cut', [item, hole], context).drawing, context).svg
  assert.deepEqual([...cut.matchAll(/fill="(#\w+)"/g)].map(([, fill]) => fill), ['#ff0000', '#0000ff'])
  assert.equal(drawnArtwork(combineDrawings('join', [item, hole], context).drawing, context).svg.match(/<path/g).length, 1)
})

test('what cannot be combined is said, and a saved file is checked', () => {
  const own = newDrawing('pattern', { pattern: `brand:${patterns[0].id}` })
  assert.equal(combines(own, context), false)
  assert.equal(combineDrawings('join', [{ drawing: own, placement: at(0, 0, 1) }, pairs[0][1]], context), null)
  // Words whose typeface has not loaded cannot be cut; the first part stands in until it has.
  assert.equal(combines(words, { brand }), false)
  const made = combineDrawings('cut', [pairs[1][1], pairs[1][2]], context).drawing
  assert.match(drawnArtwork(made, { brand: { ...brand } }).svg, /<path/)
  assert.throws(() => combineDrawings('join', Array.from({ length: 13 }, () => pairs[0][1]), context), /at most 12/)
  for (const change of [{ op: 'toString' }, { fill: 'red' }, { parts: made.parts.slice(1) }, { parts: [made.parts[0], { ...made.parts[1], x: NaN }] }, { parts: [made.parts[0], { ...made.parts[1], drawing: { type: 'nothing' } }] }]) assert.throws(() => checkDrawing({ ...made, ...change }), /Invalid/, JSON.stringify(change).slice(0, 60))
  let deep = made
  for (let i = 0; i < 5; i++) deep = { ...made, parts: [{ ...made.parts[0], drawing: deep }, made.parts[1]] }
  assert.throws(() => checkDrawing(deep), /Invalid/)
  const picture = { type: 'traced', width: 10, height: 10, shapes: [{ fill: '#000000', d: 'M0 0L9 9Z' }] }
  for (const change of [{ width: 0 }, { shapes: [] }, { shapes: [{ fill: '#000', d: 'M0 0' }] }, { shapes: [{ fill: '#000000', d: 'M0 0"/><script>' }] }, { shapes: [{ fill: '#000000', d: 'M' + '0 '.repeat(200001) }] }]) assert.throws(() => checkDrawing({ ...picture, ...change }), /Invalid/)
})

test('outlines are measured with their curves', () => {
  const { x1, x2 } = outlineBox('M0 0Q50 100 100 0Z')
  assert.deepEqual([x1, x2], [0, 100])
  assert.ok(Math.abs(outlineBox('M0 0Q50 100 100 0Z').y2 - 50) < 1e-6)
  assert.equal(outlineBox(''), null)
  assert.equal(combinePaths('overlap', [{ d: 'M0 0H1V1H0Z' }, { d: 'M5 5H6V6H5Z' }]), '')
})
