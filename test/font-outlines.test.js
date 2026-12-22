// The provider writes a line's outlines itself, for speed. It must say exactly what opentype.js
// says, to two decimals, or every published file would change.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as opentype from 'opentype.js'
import { createFontProvider } from '../src/fonts/provider.js'

const parse = opentype.parse ?? opentype.default.parse
const open = (name) => {
  const bytes = readFileSync(new URL(`../library/fonts/${name}`, import.meta.url))
  return parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
}
const two = (value) => {
  const fixed = value.toFixed(2).replace(/\.?0+$/, '')
  return fixed === '-0' ? '0' : fixed
}
const plain = (font, text, size, x, y, tracking, slant) => {
  const k = Math.tan(slant * Math.PI / 180)
  let cursor = x
  let d = ''
  for (const char of text) {
    const glyph = font.charToGlyph(char)
    for (const c of glyph.getPath(cursor, y, size).commands) {
      const at = (px, py) => `${two(slant ? px + (y - py) * k : px)} ${two(py)}`
      d += c.type === 'Z' ? 'Z' : c.type === 'Q' ? `Q${at(c.x1, c.y1)} ${at(c.x, c.y)}` : c.type === 'C' ? `C${at(c.x1, c.y1)} ${at(c.x2, c.y2)} ${at(c.x, c.y)}` : `${c.type}${at(c.x, c.y)}`
    }
    cursor += glyph.advanceWidth * size / font.unitsPerEm + size * tracking
  }
  return d
}

test('a line is outlined exactly as opentype.js outlines it', () => {
  for (const name of ['SpaceMono-Regular.ttf']) {
    const font = open(name)
    for (const slant of [0, 12]) {
      const provider = createFontProvider({ body: { font, slant } })
      for (const [size, x, y, tracking] of [[12, 0, 0, 0], [22, 66, 203.5, 0], [52.125, -64.3, 162, -0.04], [7, 1234.005, 0.005, 0.12], [1000, 0, 0, 0], [9.375, 33.333, 71.1, 0.01]]) {
        assert.equal(provider.path('Hamburgefonstiv 0123 “é”', 'body', size, x, y, tracking), plain(font, 'Hamburgefonstiv 0123 “é”', size, x, y, tracking, slant))
      }
    }
  }
})
