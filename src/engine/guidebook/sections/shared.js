// Drawings more than one section uses.
import { clearSpaceOf } from '../../guidance.js'

/** Two columns of rules, ticked and crossed. */
export const drawRules = (k, box, rules, { labels = ['Do', 'Don’t'] } = {}) => {
  const columns = [[labels[0], rules.do, 'tick'], [labels[1], rules.dont, 'cross']].filter(([, items]) => items.length)
  const gap = 36
  const w = columns.length ? (box.width - gap * (columns.length - 1)) / columns.length : box.width
  columns.forEach(([title, items, sign], index) => {
    const x = box.x + index * (w + gap)
    k[sign](x + 12, box.y + 12, 12)
    k.text(title, x + 36, box.y + 19, { size: k.s.lead * 0.86, font: 'strong' })
    k.list(items, x, box.y + 50, w, { bullet: '', size: k.s.body * 1.1, rules: true, maxHeight: box.height - 50 })
  })
}

/** A page outline with a grid, for placement and layout diagrams. Returns its box and px per unit. */
export const drawSheet = (k, box, grid, { fill = 'reverse', lines = true, stroke } = {}) => {
  const scale = Math.min(box.width / grid.width, box.height / grid.height)
  const sheet = { x: box.x + (box.width - grid.width * scale) / 2, y: box.y + (box.height - grid.height * scale) / 2, width: grid.width * scale, height: grid.height * scale }
  const p = k.panel(sheet, fill, { stroke: k.line, radius: 0 })
  const live = { x: sheet.x + grid.margin * scale, y: sheet.y + grid.margin * scale, width: sheet.width - 2 * grid.margin * scale, height: sheet.height - 2 * grid.margin * scale }
  if (lines) {
    const g = grid.gutter * scale
    const cw = (live.width - g * (grid.columns - 1)) / grid.columns
    const rh = (live.height - g * (grid.rows - 1)) / grid.rows
    for (let i = 0; i < grid.columns; i++) p.rect(live.x + i * (cw + g), live.y, cw, live.height, { fill: stroke ?? k.accent, opacity: 0.12 })
    if (grid.rows > 1) for (let i = 0; i < grid.rows; i++) p.rect(live.x, live.y + i * (rh + g), live.width, rh, { stroke: stroke ?? k.accent, width: 0.6, opacity: 0.55 })
  }
  return { sheet, live, scale, kit: p }
}

/** Where in `live` a box of w × h goes for a placement such as "top-left". */
export const cornerOf = (live, place, w, h) => {
  const [vertical, horizontal = 'center'] = place === 'center' ? ['middle', 'center'] : place.split('-')
  return { x: horizontal === 'left' ? live.x : horizontal === 'right' ? live.x + live.width - w : live.x + (live.width - w) / 2, y: vertical === 'top' ? live.y : vertical === 'bottom' ? live.y + live.height - h : live.y + (live.height - h) / 2, width: w, height: h }
}

/** A colour's values as short label and value pairs. */
export const colourSpecs = (entry) => [['Hex', entry.hex], ['RGB', entry.rgb], ['CMYK', entry.cmyk + (entry.converted ? ' *' : '')], entry.pantone && ['Pantone', entry.pantone.replace(/^Pantone\s+/i, '')], entry.ral && ['RAL', entry.ral]].filter(Boolean)

/** A don't in a list that also holds advice: marked, unless its own words already say so. */
export const avoid = (line) => /^(do not|don[’']t|never|avoid|no)\b/i.test(line) ? line : `**Don’t:** ${line}`

/**
 * A logo and its clear space, fitted in `box` together and centred: `{ inner, outer }`. `room` is
 * { top, right, bottom, left } as shares of the logo's height.
 */
export const roomIn = (box, shape, room, { align = 'center', valign = 'middle' } = {}) => {
  const across = shape.width + (room.left + room.right) * shape.height
  const down = shape.height * (1 + room.top + room.bottom)
  const scale = Math.min(box.width / across, box.height / down)
  const [width, height] = [across * scale, down * scale]
  const outer = { x: align === 'start' ? box.x : box.x + (box.width - width) / 2, y: valign === 'top' ? box.y : box.y + (box.height - height) / 2, width, height }
  const h = shape.height * scale
  return { outer, inner: { x: outer.x + room.left * h, y: outer.y + room.top * h, width: shape.width * scale, height: h } }
}

/** The tinted margin round a logo's place, its two outlines, and x on each side (or the share, where sides differ). */
export const drawRoom = (k, { inner, outer }, room) => {
  const tint = k.mix(k.accent, k.ground, 0.86)
  k.rect(outer.x, outer.y, outer.width, outer.height, { fill: tint })
  k.rect(inner.x, inner.y, inner.width, inner.height, { fill: k.ground })
  k.rect(outer.x, outer.y, outer.width, outer.height, { stroke: k.accent, dash: '6 5' })
  k.rect(inner.x, inner.y, inner.width, inner.height, { stroke: k.accent, width: 0.8 })
  const size = k.s.label * 1.1
  const [cx, cy] = [inner.x + inner.width / 2, inner.y + inner.height / 2]
  const right = inner.x + inner.width
  const bottom = inner.y + inner.height
  for (const [side, x, y, across, down] of [
    ['top', cx, (outer.y + inner.y) / 2, inner.width, inner.y - outer.y], ['bottom', cx, (bottom + outer.y + outer.height) / 2, inner.width, outer.y + outer.height - bottom],
    ['left', (outer.x + inner.x) / 2, cy, inner.x - outer.x, inner.height], ['right', (right + outer.x + outer.width) / 2, cy, outer.x + outer.width - right, inner.height]
  ]) {
    const label = room.uniform ? 'x' : `${Math.round(room[side] * 100)}%`
    if (down > size * 1.45 && across > k.measure(label, { font: 'strong', size }) + 4) k.on(tint).text(label, x, y + size * 0.3, { size, font: 'strong', anchor: 'middle' })
  }
}

/**
 * The share of its height one logo keeps free on every side, for a page that draws two versions by one
 * measure. Null when the version is measured by something else: it has a page of its own.
 */
export const shareOf = (book, logo) => {
  const { ratio, measure } = book.guidance.clearSpace
  if (logo === book.logo) return ratio
  const own = clearSpaceOf(book.guidance, logo)
  return own.uniform && own.measure === measure ? own.top : null
}
