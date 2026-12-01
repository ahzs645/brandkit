// The Imagery tab's pixel functions (src/imagery/treatments.js) on plain { width, height, data }
// images, and its sample picture (src/imagery/sample.js) for the example brand and a bare one.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  LOGO_CORNERS, applyTreatment, averageColour, bayer, cellSize, cornerBox, coverCrop, dither, duotone,
  lightness, logoPlacement, outputSize, pixelate
} from '../src/imagery/treatments.js'
import { SAMPLE_SIZE, sampleSvg } from '../src/imagery/sample.js'
import { IMAGE_FORMATS, imageryOf } from '../src/engine/guidelines.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))

/** A test image: `pixel(x, y)` gives [r, g, b, a]. */
const image = (width, height, pixel) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4)
  return { width, height, data }
}
const at = (img, x, y) => [...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)]
const grey = (value, alpha = 255) => [value, value, value, alpha]
// A left-to-right ramp from black to white.
const ramp = (width = 64, height = 8) => image(width, height, (x) => grey(Math.round(x * 255 / (width - 1))))

test('coverCrop takes the largest centred box of the frame’s shape', () => {
  assert.deepEqual(coverCrop(2000, 1000, 100, 100), { x: 500, y: 0, width: 1000, height: 1000 })
  assert.deepEqual(coverCrop(1000, 2000, 1920, 1080), { x: 0, y: 718.75, width: 1000, height: 562.5 })
  const same = coverCrop(1920, 1080, 1920, 1080)
  assert.deepEqual(same, { x: 0, y: 0, width: 1920, height: 1080 })
})

test('outputSize keeps the format’s shape at its own size or a long side', () => {
  const [hero, , portrait, banner, story] = IMAGE_FORMATS
  assert.deepEqual(outputSize(hero), { width: 1920, height: 1080 })
  assert.deepEqual(outputSize(hero, 2400), { width: 2400, height: 1350 })
  assert.deepEqual(outputSize(portrait, 2400), { width: 1920, height: 2400 })
  assert.deepEqual(outputSize(banner, 2400), { width: 2400, height: 800 })
  assert.deepEqual(outputSize(story, 2400), { width: 1350, height: 2400 })
})

test('bayer matrices hold every threshold once', () => {
  assert.deepEqual(bayer(2), [[0, 2], [3, 1]])
  for (const n of [4, 8]) {
    const values = bayer(n).flat().sort((a, b) => a - b)
    assert.equal(bayer(n).length, n)
    assert.deepEqual(values, Array.from({ length: n * n }, (_, i) => i))
  }
  assert.deepEqual(bayer(4)[0], [0, 8, 2, 10])
})

test('pixelate averages each block and keeps the size', () => {
  const checker = image(4, 4, (x, y) => ((x + y) % 2 ? grey(255) : grey(0)))
  const out = pixelate(checker, { size: 2 })
  assert.equal(out.width, 4)
  assert.equal(out.height, 4)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) assert.deepEqual(at(out, x, y), [128, 128, 128, 255])
  assert.deepEqual(at(checker, 0, 0), [0, 0, 0, 255], 'the source is left alone')
  // A partial block at the edge averages only what it covers.
  const edge = pixelate(image(3, 1, (x) => grey(x === 2 ? 90 : 0)), { size: 2 })
  assert.deepEqual(at(edge, 2, 0), [90, 90, 90, 255])
})

test('dither uses only the two colours and follows the lightness', () => {
  const colours = ['#1F4E46', '#CFE4DC']
  for (const matrix of [4, 8]) {
    const out = dither(ramp(), { matrix, colours })
    const seen = new Set()
    for (let i = 0; i < out.data.length; i += 4) seen.add(out.data.slice(i, i + 3).join(','))
    assert.deepEqual([...seen].sort(), ['207,228,220', '31,78,70'])
    const lightShare = (x0, x1) => { let n = 0, all = 0; for (let y = 0; y < out.height; y++) for (let x = x0; x < x1; x++) { all++; if (at(out, x, y)[0] === 207) n++ } return n / all }
    assert.ok(lightShare(0, 16) < 0.3 && lightShare(48, 64) > 0.7, 'dark end mostly dark, light end mostly light')
  }
  // A cell size makes dots of that many pixels.
  const coarse = dither(ramp(), { size: 4, colours })
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) assert.deepEqual(at(coarse, x, y), at(coarse, 0, 0))
  // Black and white stay black and white.
  assert.deepEqual(at(dither(image(2, 2, () => grey(0)), { colours }), 1, 1), [31, 78, 70, 255])
  assert.deepEqual(at(dither(image(2, 2, () => grey(255)), { colours }), 1, 1), [207, 228, 220, 255])
})

test('duotone maps black and white to the two colours and keeps alpha', () => {
  const out = duotone(image(3, 1, (x) => [grey(0, 255), grey(255, 255), grey(128, 40)][x]), { colours: ['#102030', '#F0E0D0'] })
  assert.deepEqual(at(out, 0, 0), [0x10, 0x20, 0x30, 255])
  assert.deepEqual(at(out, 1, 0), [0xF0, 0xE0, 0xD0, 255])
  assert.equal(at(out, 2, 0)[3], 40)
  assert.ok(at(out, 2, 0)[0] > 0x10 && at(out, 2, 0)[0] < 0xF0, 'mid grey lands between them')
  // Short hex is read too.
  assert.deepEqual(at(duotone(image(1, 1, () => grey(0)), { colours: ['#abc', '#fff'] }), 0, 0), [0xAA, 0xBB, 0xCC, 255])
})

test('applyTreatment dispatches with settings relative to the image size', () => {
  const src = ramp(64, 8)
  const original = applyTreatment(src, 'original')
  assert.deepEqual([...original.data], [...src.data])
  assert.notEqual(original.data, src.data, 'a copy, not the same bytes')
  assert.equal(cellSize(src, 16), 4)
  assert.equal(cellSize(src, 1000), 1)
  const pixelated = applyTreatment(src, 'pixelate', { blocks: 16 })
  assert.deepEqual(at(pixelated, 0, 0), at(pixelated, 3, 3))
  assert.notDeepEqual(at(pixelated, 3, 0), at(pixelated, 4, 0))
  const duo = applyTreatment(src, 'duotone', { colours: ['#000000', '#FF0000'] })
  assert.deepEqual(at(duo, 63, 0), [255, 0, 0, 255])
  assert.equal(applyTreatment(src, 'dither', { colours: ['#000000', '#FFFFFF'], dots: 64 }).width, 64)
})

test('lightness and averageColour', () => {
  assert.equal(lightness(0, 0, 0), 0)
  assert.equal(lightness(255, 255, 255), 1)
  assert.ok(lightness(0, 255, 0) > lightness(255, 0, 0))
  const halves = image(4, 2, (x) => (x < 2 ? [255, 0, 0, 255] : [0, 0, 255, 255]))
  assert.equal(averageColour(halves, { x: 0, y: 0, width: 2, height: 2 }), '#FF0000')
  assert.equal(averageColour(halves), '#800080')
  assert.equal(averageColour(halves, { x: 10, y: 10, width: 2, height: 2 }), '#000000', 'a box outside the image')
})

test('the logo sits in a left corner with even padding', () => {
  assert.deepEqual(LOGO_CORNERS, ['top-left', 'bottom-left'])
  const hero = { width: 1920, height: 1080 }
  const top = logoPlacement(hero, 4, { corner: 'top-left' })
  assert.equal(top.padding, Math.round(1080 * 0.06))
  assert.equal(top.x, top.padding)
  assert.equal(top.y, top.padding)
  assert.equal(top.height, 108)
  assert.equal(top.width, 432)
  const bottom = logoPlacement(hero, 4, { corner: 'bottom-left' })
  assert.equal(bottom.x, bottom.padding)
  assert.equal(Math.round(hero.height - bottom.y - bottom.height), bottom.padding, 'as far from the bottom as from the left')
  // A very wide logo is held to 45% of the image's width, its shape kept.
  const wide = logoPlacement({ width: 1080, height: 1920 }, 12, { scale: 0.14 })
  assert.ok(Math.abs(wide.width - 1080 * 0.45) < 1e-9)
  assert.ok(Math.abs(wide.width / wide.height - 12) < 1e-9)
  const box = cornerBox(hero, { corner: 'bottom-left' })
  assert.equal(Math.round(box.y + box.height), 1080)
  assert.equal(box.x, 0)
})

test('the sample picture is an SVG in the brand’s colours, with or without patterns', () => {
  const svg = sampleSvg(northwind, null)
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/)
  assert.ok(svg.includes(`viewBox="0 0 ${SAMPLE_SIZE.width} ${SAMPLE_SIZE.height}"`))
  assert.ok(svg.toLowerCase().includes(northwind.colours.primary.toLowerCase()), 'uses the primary colour')
  assert.ok(svg.includes('<image href="data:image/svg+xml'), 'lays the first pattern over the sky')
  const { patterns, ...plain } = northwind
  const without = sampleSvg(plain, null, { width: 300, height: 200 })
  assert.ok(!without.includes('<image'))
  assert.ok(without.includes('viewBox="0 0 300 200"'))
})

test('the example brand’s imagery settings drive the tab', () => {
  const imagery = imageryOf(northwind)
  assert.deepEqual(imagery.formats.map((format) => format.id), ['hero', 'square', 'portrait', 'banner', 'story'])
  assert.deepEqual(imagery.duotoneHex.map((hex) => hex.toUpperCase()), [northwind.colours.primary, northwind.colours.light].map((hex) => hex.toUpperCase()))
  assert.ok(imagery.policy && imagery.do.length && imagery.dont.length)
})
