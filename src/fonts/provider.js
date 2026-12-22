// Fonts, as the engine sees them: something that can measure a line and turn it into outlines.
//
// The engine never loads a font itself. It is handed a provider with three methods:
//
//   has(key)                                       is the face for this role available?
//   width(text, key, size, tracking = 0)           advance width of the line, in user units
//   path(text, key, size, x, y, tracking = 0, anchor = 'start')   outline path data ('' if none)
//   covers(text, key)                              optional: does the face draw every character?
//
// `key` is a role from the brand's `fonts` ("body", "display", "label"…); `tracking` is in ems.
// This module builds a provider from opentype.js faces. A host app can supply its own instead:
// PofBC does, from the Helvetica metrics and outlines it already has.
//
// Lines are set from advance widths alone, without kerning, the way the original kit's Python
// builder set them, so wrapped paragraphs break at the same words.

import * as opentype from 'opentype.js'
import { readBrandAsset } from '../assets.js'

// The package's Node entry is CommonJS (one default export); bundlers take its ES module.
const parse = opentype.parse ?? opentype.default.parse

const DECIMALS = 2

const SCALE = 10 ** DECIMALS
// What follows a whole number for each hundredth: '' for .00, '.5' for .50, '.07' for .07.
const DECIMAL = Array.from({ length: SCALE }, (_, index) => String(index / SCALE).slice(1))

/**
 * A coordinate as it is written: two decimals, without trailing zeros. A page is tens of thousands
 * of these, so the usual case is arithmetic; a value on the edge between two roundings goes through
 * toFixed, which decides on its exact decimal value.
 */
const f = (value) => {
  const scaled = value * SCALE
  const low = Math.floor(scaled)
  const rest = scaled - low
  if ((rest > 0.499999 && rest < 0.500001) || !(scaled < 1e9 && scaled > -1e9)) {
    const fixed = value.toFixed(DECIMALS).replace(/\.?0+$/, '')
    return fixed === '-0' ? '0' : fixed
  }
  const near = rest < 0.5 ? low : low + 1
  const size = near < 0 ? -near : near
  const whole = Math.floor(size / SCALE)
  return (near < 0 ? '-' : '') + whole + DECIMAL[size - whole * SCALE]
}

/** One glyph's outline at a place and size, as path data; `lean` shears it about the baseline. */
const glyphPath = (glyph, x, y, size, lean) => {
  const { commands, unitsPerEm, stroke, strokeWidth } = glyph.path
  const scale = 1 / (unitsPerEm || 1000) * size
  const up = (value) => y + -value * scale
  const across = lean
    ? (px, py) => { const over = x + px * scale; return over + (y - (y + -py * scale)) * lean }
    : (px) => x + px * scale
  let d = ''
  for (const c of commands) {
    switch (c.type) {
      case 'M': d += `M${f(across(c.x, c.y))} ${f(up(c.y))}`; break
      case 'L': d += `L${f(across(c.x, c.y))} ${f(up(c.y))}`; break
      case 'Q': d += `Q${f(across(c.x1, c.y1))} ${f(up(c.y1))} ${f(across(c.x, c.y))} ${f(up(c.y))}`; break
      case 'C': d += `C${f(across(c.x1, c.y1))} ${f(up(c.y1))} ${f(across(c.x2, c.y2))} ${f(up(c.y2))} ${f(across(c.x, c.y))} ${f(up(c.y))}`; break
      // As opentype.js writes it: a filled outline needs no closing line, a stroked one does.
      case 'Z': if (stroke && strokeWidth) d += 'Z'; break
      default:
    }
  }
  return d
}

/**
 * A provider over parsed opentype.js fonts.
 * @param {Record<string, {font: import('opentype.js').Font, slant?: number}>} faces
 */
export const createFontProvider = (faces) => {
  // Looking a character up in a font is a search; wrapping a paragraph asks for the same few again
  // and again.
  const known = new Map()
  const glyphsOf = (font, text) => {
    let glyphs = known.get(font)
    if (!glyphs) known.set(font, glyphs = new Map())
    return Array.from(String(text), (char) => {
      let glyph = glyphs.get(char)
      if (!glyph) glyphs.set(char, glyph = font.charToGlyph(char))
      return glyph
    })
  }

  const width = (text, key, size, tracking = 0) => {
    const face = faces[key]
    if (!face) return 0
    const { font } = face
    const glyphs = glyphsOf(font, text)
    const advance = glyphs.reduce((sum, glyph) => sum + (glyph.advanceWidth ?? 0) * size / font.unitsPerEm, 0)
    return advance + Math.max(0, glyphs.length - 1) * size * tracking
  }

  const path = (text, key, size, x, y, tracking = 0, anchor = 'start') => {
    const face = faces[key]
    if (!face) return ''
    const { font } = face
    const lean = face.slant ? Math.tan(face.slant * Math.PI / 180) : 0
    let cursor = x
    if (anchor === 'end') cursor -= width(text, key, size, tracking)
    else if (anchor === 'middle') cursor -= width(text, key, size, tracking) / 2
    let d = ''
    for (const glyph of glyphsOf(font, text)) {
      d += glyphPath(glyph, cursor, y, size, lean)
      cursor += (glyph.advanceWidth ?? 0) * size / font.unitsPerEm + size * tracking
    }
    return d
  }

  /** The outline's extent with its baseline at y = 0 (y grows downward): { x1, y1, x2, y2 }. */
  const bounds = (text, key, size, tracking = 0) => {
    const face = faces[key]
    if (!face) return null
    const { font } = face
    let cursor = 0
    const box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity }
    for (const glyph of glyphsOf(font, text)) {
      const glyphBox = glyph.getPath(cursor, 0, size).getBoundingBox()
      if (Number.isFinite(glyphBox.x1) && !glyphBox.isEmpty?.()) {
        box.x1 = Math.min(box.x1, glyphBox.x1)
        box.y1 = Math.min(box.y1, glyphBox.y1)
        box.x2 = Math.max(box.x2, glyphBox.x2)
        box.y2 = Math.max(box.y2, glyphBox.y2)
      }
      cursor += (glyph.advanceWidth ?? 0) * size / font.unitsPerEm + size * tracking
    }
    return Number.isFinite(box.x1) ? box : null
  }

  /** Whether the face has a glyph for every character (a missing one would draw nothing). */
  const covers = (text, key) => {
    const face = faces[key]
    if (!face) return false
    return Array.from(String(text)).every((char) => /\s/.test(char) || face.font.charToGlyphIndex(char) > 0)
  }

  return { has: (key) => Boolean(faces[key]), width, path, bounds, covers, faces }
}

/**
 * Loads every face a brand names that has a font `file`, through `read(path) → ArrayBuffer`.
 * Faces that fail to load are reported and left out; text in them stays live.
 */
export const loadBrandFonts = async (brand, read) => {
  const faces = {}
  const failures = []
  const cache = new Map()
  await Promise.all(Object.entries(brand.fonts ?? {}).map(async ([key, spec]) => {
    if (!spec.file) return
    try {
      if (!cache.has(spec.file)) cache.set(spec.file, readBrandAsset(brand, spec.file, read).then((buffer) => ({ font: parse(buffer), bytes: new Uint8Array(buffer) })))
      // The file's bytes stay with the face, for documents that embed it (a Word template).
      const loaded = await cache.get(spec.file)
      faces[key] = { font: loaded.font, bytes: loaded.bytes, slant: spec.slant ?? 0 }
    } catch (error) {
      failures.push({ key, file: spec.file, error })
    }
  }))
  return Object.assign(createFontProvider(faces), { failures })
}
