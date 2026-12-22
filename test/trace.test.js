// A picture of a logo traced into outlines: drawn from known shapes, traced, drawn again and compared.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Resvg } from '@resvg/resvg-js'
import { checkDrawing, drawnArtwork } from '../src/mockups/drawn-artwork.js'
import { TRACE_DETAIL, pictureColours, tracePicture } from '../src/mockups/trace.js'

const picture = (art, { width = 600, height = 400, ground = '' } = {}) => {
  const image = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="${width}" height="${height}">${ground && `<rect width="600" height="400" fill="${ground}"/>`}${art}</svg>`).render()
  const data = new Uint8ClampedArray(image.pixels)
  // Straight alpha, as a canvas gives it.
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] && data[i + 3] < 255) for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * 255 / data[i + 3]
  return { data, width: image.width, height: image.height }
}
const LOGO = '<circle cx="200" cy="200" r="120" fill="#c8102e"/><circle cx="200" cy="200" r="60" fill="#ffffff"/><path d="M360 80H520V320H360ZM400 120V280H480V120Z" fill="#003da5" fill-rule="evenodd"/>'
/** How much of the picture the traced drawing gets wrong, drawn where it was found. */
const wrong = (from, drawing, [x, y]) => {
  const inner = drawing.shapes.map(({ fill, d }) => `<path fill="${fill}" fill-rule="evenodd" d="${d}"/>`).join('')
  const again = picture(`<g transform="translate(${x} ${y})">${inner}</g>`, { ground: '#ffffff' })
  let off = 0
  for (let i = 0; i < again.data.length; i += 4) if (Math.abs(again.data[i] - from.data[i]) + Math.abs(again.data[i + 1] - from.data[i + 1]) + Math.abs(again.data[i + 2] - from.data[i + 2]) > 200) off++
  return off / (again.data.length / 4)
}

test('the flat colours are found, and the soft edges between them are not colours', () => {
  const found = pictureColours(picture(LOGO, { ground: '#ffffff' }))
  assert.deepEqual(found.map(({ hex }) => hex), ['#ffffff', '#c8102e', '#003da5'])
})

test('a logo on white is traced without the white, holes and all', () => {
  const from = picture(LOGO, { ground: '#ffffff' })
  for (const detail of Object.keys(TRACE_DETAIL)) {
    const { drawing, colours, ground } = tracePicture(from, { detail, name: 'Mark' })
    assert.equal(ground, '#ffffff')
    assert.equal(colours, 2)
    assert.deepEqual(drawing.shapes.map(({ fill }) => fill).sort(), ['#003da5', '#c8102e'])
    assert.ok(Math.abs(drawing.width - 440) < 3 && Math.abs(drawing.height - 240) < 3, `${drawing.width} × ${drawing.height}`)
    assert.ok(wrong(from, drawing, [80, 80]) < 0.004, detail)
    assert.ok(drawing.shapes.reduce((sum, { d }) => sum + d.length, 0) < 8000)
    assert.deepEqual(checkDrawing(JSON.parse(JSON.stringify(drawing))), drawing)
    assert.doesNotMatch(drawnArtwork(drawing).svg, /NaN|undefined|stroke/)
  }
})

test('a picture with no background, one that keeps it, and fewer or matched colours', () => {
  const bare = tracePicture(picture(LOGO))
  assert.equal(bare.ground, null)
  // The white middle is part of the logo here: nothing says it is the background.
  assert.deepEqual(bare.drawing.shapes.map(({ fill }) => fill).sort(), ['#003da5', '#c8102e', '#ffffff'])
  const kept = tracePicture(picture(LOGO, { ground: '#ffffff' }), { clear: false })
  assert.equal(kept.drawing.shapes.length, 3)
  assert.ok(Math.abs(kept.drawing.width - 600) < 2)
  const one = tracePicture(picture(LOGO, { ground: '#ffffff' }), { colours: 1 })
  assert.equal(one.drawing.shapes.length, 1)
  assert.ok(Math.abs(one.drawing.width - 440) < 3, 'the other colour joins the one that is left')
  const matched = tracePicture(picture(LOGO, { ground: '#ffffff' }), { match: ['#C00020', '#0040AA'] })
  assert.deepEqual(matched.drawing.shapes.map(({ fill }) => fill).sort(), ['#0040aa', '#c00020'])
})

test('three colours that meet leave no slivers of another between them', () => {
  // Between black and white lies the grey of the third shape.
  const from = picture('<rect x="100" y="100" width="200" height="200" fill="#000000"/><rect x="400" y="100" width="100" height="200" fill="#808080"/>', { ground: '#ffffff' })
  const { drawing } = tracePicture(from)
  const grey = drawing.shapes.find(({ fill }) => fill === '#808080')
  assert.equal(grey.d.match(/M/g).length, 1)
})

test('nothing to trace, and a photograph, are said plainly', () => {
  assert.throws(() => tracePicture(picture('')), /No flat colours/)
  let seed = 7
  const data = new Uint8ClampedArray(400 * 400 * 4).map((_, i) => (i % 4 === 3 ? 255 : (seed = seed * 48271 % 2147483647) % 256))
  assert.throws(() => tracePicture({ data, width: 400, height: 400 }), /photograph/)
})
