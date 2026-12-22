// Artwork drawn on the vector page: words in the brand's type, plain shapes and patterns, pictures
// traced into outlines (app/trace.js), and shapes made by joining or cutting others. Each is
// a small description that a project keeps (`{ type, ... }`), and `drawnArtwork` turns it into
// clean filled paths: no strokes, clips or live fonts, so a cutter or another drawing program
// reads the same outlines the vehicle and the garment show. Plain functions, no page needed.

import svgpath from 'svgpath'
import { COMBINE, combinePaths, outlineBox } from './path-combine.js'

export const DRAWN_SHAPES = Object.freeze({
  rectangle: 'Rectangle', ellipse: 'Ellipse', line: 'Line', stripe: 'Slanted stripe',
  chevron: 'Chevron', triangle: 'Triangle', arrow: 'Arrow', star: 'Star'
})
export const DRAWN_PATTERNS = Object.freeze({ stripes: 'Stripes', dots: 'Dots', halftone: 'Halftone fade', grid: 'Grid', chevrons: 'Chevrons' })
/** What the drawing tools put on a panel. */
export const DRAWN_LABELS = Object.freeze({ text: 'Text', shape: 'Shape', pattern: 'Pattern' })
export const TEXT_LIMIT = 120
const MIN_RATIO = 0.1, MAX_RATIO = 20
export const holdRatio = (ratio) => Math.max(MIN_RATIO, Math.min(MAX_RATIO, ratio))
/** Whether its width and height change separately. */
export const stretches = (drawing) => drawing?.type === 'shape' || (drawing?.type === 'pattern' && !drawing.pattern.startsWith('brand:'))

const START = {
  text: { text: 'Text', face: 'bold', fill: '#16181c', tracking: 0, curve: 0, align: 'left' },
  shape: { shape: 'rectangle', ratio: 1.6, fill: '#16181c', outline: false, weight: 0.12, corner: 0, slant: 0.5 },
  pattern: { pattern: 'stripes', ratio: 2, fill: '#16181c', ground: null, density: 8, weight: 0.5, angle: 45 }
}
const LIMITS = { tracking: [-0.1, 1], curve: [-300, 300], weight: [0.02, 1], corner: [0, 0.5], slant: [0, 1], density: [2, 40], angle: [-180, 180], ratio: [MIN_RATIO, MAX_RATIO] }
/** Shapes that start with proportions of their own. */
const SHAPE_START = { line: { ratio: 20, weight: 0.4 }, ellipse: { ratio: 1 }, star: { ratio: 1 }, triangle: { ratio: 1.15 }, stripe: { ratio: 3 }, chevron: { ratio: 0.8 }, arrow: { ratio: 2 } }

export const newDrawing = (type, options = {}) => ({ type, ...START[type], ...(type === 'shape' && SHAPE_START[options.shape]), ...options })

/** What it is called in the list of layers until someone names it. */
export const drawnName = (drawing) => (drawing.type === 'combined' ? COMBINE[drawing.op].name : drawing.type === 'traced' ? drawing.name || 'Traced picture' : drawing.type === 'text' ? drawing.text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'Text'
  : drawing.type === 'shape' ? DRAWN_SHAPES[drawing.shape]
    : DRAWN_PATTERNS[drawing.pattern] ?? 'Brand pattern')

const COLOUR = /^#[0-9a-f]{6}$/i
const number = (value, low, high) => typeof value === 'number' && value >= low && value <= high
/** What a traced picture may hold: outlines of moves, lines and curves, so many of them and so long. */
export const TRACE_LIMITS = Object.freeze({ colours: 8, outline: 200000 })
const checkTraced = (input, bad) => {
  const { width, height, shapes, name = '' } = input
  if (!number(width, 1, 4000) || !number(height, 1, 4000) || !number(width / height, MIN_RATIO, MAX_RATIO)) bad('size')
  if (typeof name !== 'string' || name.length > 60) bad('name')
  if (!Array.isArray(shapes) || !shapes.length || shapes.length > TRACE_LIMITS.colours) bad('outlines')
  let long = 0
  const kept = shapes.map((shape) => {
    if (typeof shape?.fill !== 'string' || !COLOUR.test(shape.fill)) bad('colour')
    if (typeof shape.d !== 'string' || !/^M[MLQCZ\d .-]+$/.test(shape.d) || (long += shape.d.length) > TRACE_LIMITS.outline) bad('outlines')
    return { fill: shape.fill, d: shape.d }
  })
  return { type: 'traced', name, width, height, shapes: kept }
}
const MAX_PARTS = 12, MAX_DEPTH = 4
const partsIn = (drawing) => (drawing.type === 'combined' ? drawing.parts.reduce((sum, part) => sum + partsIn(part.drawing), 0) : 1)
const checkCombined = (input, bad, options, depth) => {
  if (!Object.hasOwn(COMBINE, input.op)) bad('combination')
  if (input.fill !== null && (typeof input.fill !== 'string' || !COLOUR.test(input.fill))) bad('colour')
  if (depth >= MAX_DEPTH || !Array.isArray(input.parts) || input.parts.length < 2 || input.parts.length > MAX_PARTS) bad('combination')
  const parts = input.parts.map((part) => {
    if (!number(part?.x, -1000, 1000) || !number(part.y, -1000, 1000) || !number(part.width, 0.0001, 10000) || !number(part.turn, -360, 360)) bad('position')
    return { drawing: checkDrawing(part.drawing, options, depth + 1), x: part.x, y: part.y, width: part.width, turn: part.turn }
  })
  const out = { type: 'combined', op: input.op, fill: input.fill, parts }
  if (partsIn(out) > MAX_PARTS) bad('combination')
  return out
}

/** A drawing read from a file: every value checked, nothing else kept. */
export const checkDrawing = (input, { patterns } = {}, depth = 0) => {
  const bad = (what) => { throw new Error(`Invalid ${what} in the drawn artwork.`) }
  if (input?.type === 'traced') return checkTraced(input, bad)
  if (input?.type === 'combined') return checkCombined(input, bad, { patterns }, depth)
  if (!input || typeof input !== 'object' || !Object.hasOwn(START, input.type)) bad('type')
  const out = { type: input.type }
  for (const [key, first] of Object.entries(START[input.type])) {
    const value = Object.hasOwn(input, key) ? input[key] : first
    if (LIMITS[key]) {
      if (typeof value !== 'number' || !(value >= LIMITS[key][0] && value <= LIMITS[key][1])) bad(key)
    } else if (key === 'fill' || (key === 'ground' && value !== null)) {
      if (typeof value !== 'string' || !COLOUR.test(value)) bad('colour')
    } else if (key === 'text') {
      if (typeof value !== 'string' || value.length > TEXT_LIMIT) bad('text')
    } else if (key === 'face') {
      if (typeof value !== 'string' || value.length > 60) bad('typeface')
    } else if (key === 'align') {
      if (!['left', 'centre', 'right'].includes(value)) bad('alignment')
    } else if (key === 'shape') {
      if (!Object.hasOwn(DRAWN_SHAPES, value)) bad('shape')
    } else if (key === 'outline') {
      if (typeof value !== 'boolean') bad('outline')
    } else if (key === 'pattern') {
      if (typeof value !== 'string' || value.length > 200 || (!Object.hasOwn(DRAWN_PATTERNS, value) && !value.startsWith('brand:'))) bad('pattern')
    }
    out[key] = value
  }
  // A pattern the open brand does not have is drawn with one that every brand does.
  if (out.type === 'pattern' && out.pattern.startsWith('brand:') && patterns && !patterns.includes(out.pattern.slice(6))) out.pattern = START.pattern.pattern
  return out
}

// --- Paths ------------------------------------------------------------------------------------

const n = (value) => String(Math.round(value * 100) / 100 || 0)
const polygon = (points) => (points.length > 2 ? `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z` : '')
const ellipse = (x, y, rx, ry) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(rx * 2)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-rx * 2)} 0Z`
const escape = (value) => String(value).replace(/[<>&"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[char]))
const area = (points) => points.reduce((sum, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return sum + x * b - a * y }, 0) / 2

/** The same outline a distance further in, or null where nothing would be left of an edge. */
export const insetPolygon = (points, distance) => {
  const around = Math.sign(area(points))
  const edges = points.map((a, i) => {
    const b = points[(i + 1) % points.length], length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    return { along, from: [a[0] - along[1] * distance * around, a[1] + along[0] * distance * around] }
  })
  const inner = edges.map((edge, i) => {
    const before = edges.at(i - 1), cross = before.along[0] * edge.along[1] - before.along[1] * edge.along[0]
    if (Math.abs(cross) < 1e-9) return edge.from
    const t = ((edge.from[0] - before.from[0]) * edge.along[1] - (edge.from[1] - before.from[1]) * edge.along[0]) / cross
    return [before.from[0] + before.along[0] * t, before.from[1] + before.along[1] * t]
  })
  // An edge that has turned round has been used up.
  return inner.every((a, i) => { const b = inner[(i + 1) % inner.length]; return (b[0] - a[0]) * edges[i].along[0] + (b[1] - a[1]) * edges[i].along[1] > 0 }) ? inner : null
}

/** A polygon cut to the box from 0,0 to width,height. */
export const cutToBox = (points, width, height) => {
  for (const [axis, limit, keep] of [[0, 0, 1], [0, width, -1], [1, 0, 1], [1, height, -1]]) {
    const inside = (point) => (point[axis] - limit) * keep >= 0
    points = points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]
      if (inside(a) === inside(b)) return inside(b) ? [b] : []
      const t = (limit - a[axis]) / (b[axis] - a[axis]), edge = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      return inside(b) ? [edge, b] : [edge]
    })
    if (!points.length) return []
  }
  return points
}

const boxOf = (ratio) => (ratio >= 1 ? [1000, 1000 / ratio] : [1000 * ratio, 1000])

const roundedBox = (x, y, w, h, r) => (r < 0.01 ? polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
  : `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`)

const shapePath = ({ shape, ratio, outline, weight, corner, slant }) => {
  const [w, h] = boxOf(ratio), short = Math.min(w, h)
  const thick = outline && shape !== 'line' ? weight * short / 2 : 0
  if (shape === 'line') return { w, h, d: polygon([[0, h * (1 - weight) / 2], [w, h * (1 - weight) / 2], [w, h * (1 + weight) / 2], [0, h * (1 + weight) / 2]]) }
  if (shape === 'ellipse') return { w, h, d: ellipse(w / 2, h / 2, w / 2, h / 2) + (thick && thick < short / 2 - 1 ? ellipse(w / 2, h / 2, w / 2 - thick, h / 2 - thick) : '') }
  if (shape === 'rectangle') {
    const r = corner * short
    return { w, h, d: roundedBox(0, 0, w, h, r) + (thick && thick < short / 2 - 1 ? roundedBox(thick, thick, w - thick * 2, h - thick * 2, Math.max(0, r - thick)) : '') }
  }
  // How far the slope runs along the shape, leaving something of its thickness.
  const lean = Math.min(slant * h, w * 0.9)
  const points = {
    stripe: () => [[lean, 0], [w, 0], [w - lean, h], [0, h]],
    chevron: () => [[0, 0], [w - lean, 0], [w, h / 2], [w - lean, h], [0, h], [lean, h / 2]],
    triangle: () => [[w / 2, 0], [w, h], [0, h]],
    arrow: () => { const head = Math.min(w * 0.6, h * 0.75); return [[0, h * 0.28], [w - head, h * 0.28], [w - head, 0], [w, h / 2], [w - head, h], [w - head, h * 0.72], [0, h * 0.72]] },
    star: () => {
      const tips = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.382 : 1, turn = (i * 36 - 90) * Math.PI / 180; return [r * Math.cos(turn), r * Math.sin(turn)] })
      const [x1, x2] = [Math.min(...tips.map(([x]) => x)), Math.max(...tips.map(([x]) => x))], y2 = Math.max(...tips.map(([, y]) => y))
      return tips.map(([x, y]) => [(x - x1) / (x2 - x1) * w, (y + 1) / (y2 + 1) * h])
    }
  }[shape]()
  // As thick as asked for, or as the shape allows: an outline never fills in by itself.
  let inner = null
  for (let t = thick; t > 1 && !inner; t *= 0.8) inner = insetPolygon(points, t)
  return { w, h, d: polygon(points) + (inner ? polygon(inner) : '') }
}

const MAX_PIECES = 5000
const patternPath = ({ pattern, ratio, density, weight, angle }) => {
  const [w, h] = boxOf(ratio), short = Math.min(w, h)
  const turn = angle * Math.PI / 180, along = [Math.cos(turn), Math.sin(turn)]
  // The box measured along the angle, from its middle.
  const reach = (Math.abs(along[0]) * w + Math.abs(along[1]) * h) / 2
  let d = ''
  if (pattern === 'stripes') {
    const step = short / density, across = [-along[1], along[0]], far = w + h
    const depth = (Math.abs(across[0]) * w + Math.abs(across[1]) * h) / 2
    const count = Math.max(1, Math.round((depth * 2 / step + weight - 1) || 1))
    const pitch = depth * 2 / (count - 1 + weight)
    for (let i = 0; i < count; i++) {
      const near = -depth + i * pitch, end = near + pitch * weight
      const at = (s, t) => [w / 2 + along[0] * s + across[0] * t, h / 2 + along[1] * s + across[1] * t]
      d += polygon(cutToBox([at(-far, near), at(far, near), at(far, end), at(-far, end)], w, h))
    }
  } else if (pattern === 'dots' || pattern === 'halftone') {
    const rows = Math.max(1, Math.round(h / Math.max(short / density, Math.sqrt(w * h / MAX_PIECES)))), step = h / rows
    const columns = Math.max(1, Math.round(w / step)), wide = w / columns, widest = Math.min(step, wide) / 2
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      // Every other row of a halftone sits between the dots above it.
      const shift = pattern === 'halftone' && row % 2 ? 1 : 0.5
      if (column + shift > columns - 0.5 + 0.001) continue
      const x = (column + shift) * wide, y = (row + 0.5) * step
      const far = pattern === 'halftone' ? ((x - w / 2) * along[0] + (y - h / 2) * along[1] + reach) / (2 * reach) : 0
      const r = pattern === 'halftone' ? widest * Math.min(1, (0.35 + weight * 1.3) * (1 - far)) : widest * weight
      if (r > widest * 0.06) d += ellipse(x, y, r, r)
    }
  } else if (pattern === 'grid') {
    const cell = short / density, columns = Math.min(200, Math.max(1, Math.round(w / cell))), rows = Math.min(200, Math.max(1, Math.round(h / cell)))
    const bar = Math.min(w / columns, h / rows) * weight * 0.5
    // A sheet with its squares cut out, so that it stays one piece.
    d = polygon([[0, 0], [w, 0], [w, h], [0, h]])
    const wide = (w - bar * (columns + 1)) / columns, tall = (h - bar * (rows + 1)) / rows
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const x = bar + column * (wide + bar), y = bar + row * (tall + bar)
      d += polygon([[x, y], [x, y + tall], [x + wide, y + tall], [x + wide, y]])
    }
  } else {
    const step = short * 2 / density, lean = h / 2, band = step * weight, first = -Math.ceil(lean / step)
    for (let i = first; i * step < w; i++) {
      const x = i * step
      d += polygon(cutToBox([[x, 0], [x + band, 0], [x + band + lean, h / 2], [x, h / 2]].map(([a, b], k) => (k === 3 ? [x + lean, b] : [a, b])), w, h))
      d += polygon(cutToBox([[x + lean, h / 2], [x + band + lean, h / 2], [x + band, h], [x, h]], w, h))
    }
  }
  return { w, h, d }
}

/** The box of a path that svgpath has made absolute, from its points. */
const pathBox = (path) => {
  const xs = [], ys = []
  path.iterate(([, ...values]) => { for (let i = 0; i + 1 < values.length; i += 2) { xs.push(values[i]); ys.push(values[i + 1]) } })
  return xs.length ? { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) } : null
}

const SIZE = 100
const textArt = (drawing, { brand, fonts }) => {
  const { tracking, curve, align, fill } = drawing
  const words = drawing.text.trim() ? drawing.text : 'Text'
  const rows = words.split('\n').slice(0, 6)
  const key = [drawing.face, 'bold', 'body', 'regular', ...Object.keys(brand.fonts ?? {})].find((id) => fonts?.has?.(id) && rows.every((row) => fonts.covers(row, id)))
  if (!key) {
    // No loaded face has these letters: live text in the brand's own stack.
    const face = brand.fonts?.[drawing.face] ?? brand.fonts?.body
    const width = Math.max(...rows.map((row) => Array.from(row).length)) * SIZE * 0.62, height = SIZE * (rows.length - 1) * 1.15 + SIZE
    const [x, anchor] = { left: [0, 'start'], centre: [width / 2, 'middle'], right: [width, 'end'] }[align]
    return { width, height, art: rows.map((row, i) => `<text x="${n(x)}" y="${n(SIZE * (0.78 + i * 1.15))}" text-anchor="${anchor}" fill="${fill}" font-family="${escape(face?.stack ?? 'Arial, sans-serif')}" font-weight="${Number(face?.weight) || 400}" font-size="${SIZE}">${escape(row)}</text>`).join('') }
  }
  // As tall as a capital at least, so that a line of small letters does not jump as it is typed.
  const cap = fonts.bounds('H', key, SIZE) ?? { y1: -72, y2: 0 }
  let d = '', box = null
  const include = (found) => { if (found) box = box ? { x1: Math.min(box.x1, found.x1), y1: Math.min(box.y1, found.y1), x2: Math.max(box.x2, found.x2), y2: Math.max(box.y2, found.y2) } : { ...found } }
  if (rows.length === 1 && Math.abs(curve) >= 1) {
    const total = fonts.width(words, key, SIZE, tracking), radius = total / (curve * Math.PI / 180)
    let at = -total / 2
    for (const char of Array.from(words)) {
      const wide = fonts.width(char, key, SIZE), outline = fonts.path(char, key, SIZE, -wide / 2, 0)
      if (outline) {
        const turn = (at + wide / 2) / radius
        const path = svgpath(outline).rotate(turn * 180 / Math.PI).translate(radius * Math.sin(turn), radius - radius * Math.cos(turn)).round(2)
        d += path.toString()
        include(pathBox(path))
      }
      at += wide + tracking * SIZE
    }
  } else {
    const wides = rows.map((row) => fonts.width(row, key, SIZE, tracking)), widest = Math.max(...wides)
    rows.forEach((row, i) => {
      const x = { left: 0, centre: (widest - wides[i]) / 2, right: widest - wides[i] }[align], y = i * SIZE * 1.15
      d += fonts.path(row, key, SIZE, x, y, tracking)
      const found = fonts.bounds(row, key, SIZE, tracking)
      include(found && { x1: found.x1 + x, x2: found.x2 + x, y1: Math.min(found.y1, cap.y1) + y, y2: Math.max(found.y2, 0) + y })
    })
  }
  if (!box) box = { x1: 0, y1: cap.y1, x2: SIZE, y2: 0 }
  // Kept within the proportions artwork may have, with the words in the middle.
  let width = box.x2 - box.x1, height = box.y2 - box.y1
  const [ownWidth, ownHeight] = [width, height]
  height = Math.max(height, width / MAX_RATIO)
  width = Math.max(width, height * MIN_RATIO)
  const x = box.x1 - (width - ownWidth) / 2, y = box.y1 - (height - ownHeight) / 2
  return { x, y, width, height, shapes: [{ fill, d, rule: 'nonzero' }] }
}

// Combining is work, and the same drawing is asked for many times while it is on the page.
const remembered = new WeakMap()
const REMEMBERED = 40

/**
 * Its outlines in its own units: `{ x, y, width, height, shapes: [{ fill, d, rule }] }`. Null for what
 * has none of its own here: a brand's pattern, or words in a typeface that has not loaded.
 */
const outlinesOf = (drawing, context) => {
  if (drawing.type === 'text') { const made = textArt(drawing, context); return made.shapes ? made : null }
  if (drawing.type === 'traced') return { x: 0, y: 0, width: drawing.width, height: drawing.height, shapes: drawing.shapes }
  if (drawing.type === 'combined') return combinedArt(drawing, context)
  if (drawing.type === 'pattern' && drawing.pattern.startsWith('brand:') && context.patterns?.some((entry) => entry.id === drawing.pattern.slice(6))) return null
  const { w, h, d } = drawing.type === 'shape' ? shapePath(drawing) : patternPath({ ...drawing, pattern: Object.hasOwn(DRAWN_PATTERNS, drawing.pattern) ? drawing.pattern : START.pattern.pattern })
  return { x: 0, y: 0, width: w, height: h, shapes: [{ fill: drawing.fill, d }] }
}
/** Whether it can be joined to or cut from another. */
export const combines = (drawing, context) => Boolean(drawing && outlinesOf(drawing, context))
/** The one colour a drawing is in, or null when it has several. */
export const oneColour = (drawing) => (drawing.type === 'traced' ? (drawing.shapes.length === 1 ? drawing.shapes[0].fill : null) : drawing.fill)

// Parts sit on a plane whose unit is the width of the first of them, drawn at 1000 to the unit.
const UNIT = 1000
const combinedArt = (drawing, context) => {
  const owner = context.brand ?? remembered
  const store = remembered.get(owner) ?? new Map()
  remembered.set(owner, store)
  const key = JSON.stringify(drawing)
  if (store.has(key)) return store.get(key)
  const parts = drawing.parts.map((part) => {
    const art = outlinesOf(part.drawing, context)
    if (!art) return null
    const place = (d) => svgpath(d).translate(-art.x - art.width / 2, -art.y - art.height / 2).scale(part.width * UNIT / art.width).rotate(part.turn).translate(part.x * UNIT, part.y * UNIT).toString()
    const shapes = art.shapes.map(({ fill, d, rule }) => ({ fill, rule, d: place(d) }))
    return { shapes, whole: shapes.length === 1 ? shapes[0] : { d: combinePaths('join', shapes) } }
  })
  // Without its typeface yet: the first part alone stands in, and nothing is remembered.
  if (parts.some((part) => !part)) return null
  const [first, ...rest] = parts
  const own = drawing.fill === null && ['cut', 'overlap'].includes(drawing.op)
  const others = rest.map((part) => part.whole)
  const made = (own ? first.shapes : [first.whole]).map((shape) => ({
    fill: drawing.fill ?? shape.fill ?? first.shapes[0].fill,
    d: drawing.op === 'overlap' && others.length > 1 ? others.reduce((left, other) => ({ d: combinePaths('overlap', [left, other]) }), shape).d : combinePaths(drawing.op, [shape, ...others])
  })).filter(({ d }) => d)
  const box = made.length ? outlineBox(made.map(({ d }) => d).join('')) : null
  let out = null
  if (box && box.x2 - box.x1 > 0.5 && box.y2 - box.y1 > 0.5) {
    const middle = [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2]
    let width = box.x2 - box.x1, height = box.y2 - box.y1
    height = Math.max(height, width / MAX_RATIO)
    width = Math.max(width, height * MIN_RATIO)
    // Drawn 1000 on its longer side, as every other shape is.
    const scale = 1000 / Math.max(width, height)
    out = {
      x: 0, y: 0, width: width * scale, height: height * scale, frame: { x: middle[0] / UNIT, y: middle[1] / UNIT, width: width / UNIT },
      shapes: made.map(({ fill, d }) => ({ fill, d: svgpath(d).translate(width / 2 - middle[0], height / 2 - middle[1]).scale(scale).round(2).toString() }))
    }
  }
  if (store.size >= REMEMBERED) store.delete(store.keys().next().value)
  store.set(key, out)
  return out
}

/** A step from one placement: `across` and `down` in its own widths, turned with it. */
const step = ({ u, v, width, rotation }, across, down) => {
  const turn = rotation * Math.PI / 180, [x, y] = [across * width, -down * width]
  return { u: u + Math.cos(turn) * x - Math.sin(turn) * y, v: v + Math.sin(turn) * x + Math.cos(turn) * y }
}
const degrees = (value) => ((value % 360) + 540) % 360 - 180

/** Where the parts' plane lies for a combined drawing placed here, and the other way round. */
const planeOf = (placement, frame) => {
  const width = placement.width / frame.width
  return { ...step({ ...placement, width }, -frame.x, -frame.y), width, rotation: placement.rotation }
}
const onPlane = (plane, frame) => ({ ...step(plane, frame.x, frame.y), width: plane.width * frame.width, rotation: plane.rotation })

/**
 * Drawings on one panel, `[{ drawing, placement }]` with the one to keep first, made into one:
 * `{ drawing, placement, aspect }`. The parts are kept, so they can be separated again. Null when
 * nothing would be left, or when a part has no outlines to work with.
 */
export const combineDrawings = (op, items, context) => {
  const [{ drawing: first, placement: base }] = items
  const plane = { u: base.u, v: base.v, width: base.width, rotation: 0 }
  const drawing = {
    type: 'combined', op, fill: oneColour(first),
    parts: items.map(({ drawing: part, placement: { u, v, width, rotation } }) => ({ drawing: part, x: (u - base.u) / base.width, y: (base.v - v) / base.width, width: width / base.width, turn: degrees(-rotation) }))
  }
  if (partsIn(drawing) > MAX_PARTS) throw new Error(`Combine at most ${MAX_PARTS} shapes.`)
  if (items.some((item) => !outlinesOf(item.drawing, context))) return null
  const art = combinedArt(drawing, context)
  return art && { drawing, placement: onPlane(plane, art.frame), aspect: art.width / art.height }
}

/** The parts of a combined drawing as they were, where they are now: `[{ drawing, placement, aspect }]`. */
export const separateDrawing = (drawing, placement, context) => {
  const plane = planeOf(placement, combinedArt(drawing, context).frame)
  return drawing.parts.map((part) => {
    const { width, height } = drawnArtwork(part.drawing, context)
    return { drawing: part.drawing, placement: { ...step(plane, part.x, part.y), width: part.width * plane.width, rotation: degrees(plane.rotation - part.turn) }, aspect: width / height }
  })
}

/** Where a combined drawing sits after it changes, so that its parts stay where they were. */
export const recombined = (was, is, placement, context) => {
  const [before, after] = [was, is].map((drawing) => combinedArt(drawing, context))
  return before && after ? { placement: onPlane(planeOf(placement, before.frame), after.frame), aspect: after.width / after.height } : null
}

/**
 * The drawing as artwork: `{ svg, width, height }`. Text is always set at the same size, so its
 * `width` says how much longer a line became; everything else fills a box 1000 on its longer side.
 */
export const drawnArtwork = (drawing, { brand, fonts, patterns = [] } = {}) => {
  const context = { brand, fonts, patterns }
  const own = drawing.type === 'pattern' && drawing.pattern.startsWith('brand:') && patterns.find((entry) => entry.id === drawing.pattern.slice(6))
  if (own) {
    const svg = own.make(), [, , width, height] = /viewBox="([^"]+)"/.exec(svg)[1].trim().split(/[\s,]+/).map(Number)
    return { svg, width, height }
  }
  const made = drawing.type === 'text' ? textArt(drawing, context) : outlinesOf(drawing, context)
  // A part's typeface is still on its way.
  if (!made) return drawnArtwork(drawing.parts[0].drawing, context)
  const { x = 0, y = 0, width, height } = made
  const ground = drawing.ground ? `<path fill="${drawing.ground}" d="M0 0H${n(width)}V${n(height)}H0Z"/>` : ''
  const art = made.art ?? ground + made.shapes.map(({ fill, d, rule }) => `<path fill="${fill}"${rule === 'nonzero' ? '' : ' fill-rule="evenodd"'} d="${d}"/>`).join('')
  return { width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}"><title>${escape(drawnName(drawing))}</title>${art}</svg>` }
}

/** The first of the colours that shows clearly on a ground, or on every one of several: a wrap has more than one. */
export const showsOn = (colours, ground) => {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const grounds = [ground].flat().map(rgb)
  const far = (hex) => Math.min(...grounds.map((on) => Math.hypot(...rgb(hex).map((channel, i) => channel - on[i]))))
  return colours.find((hex) => far(hex) > 150) ?? [...colours, '#16181c', '#ffffff'].sort((a, b) => far(b) - far(a))[0]
}
