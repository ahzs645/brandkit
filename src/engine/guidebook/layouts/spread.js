// Every page is an open spread: two tall pages and the fold between them. Large plain words underlined
// with a thick bar, capitals on highlighted tags, small text in narrow columns, and whole chapters
// flooded with the main colour.

import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells, logoPaintOn } from '../kit.js'
import { logoGrounds } from '../sections/logo-colour.js'
import { cornerOf } from '../sections/shared.js'

const W = 1600
const H = 1000
const FOLD = W / 2
const M = 93
const INNER = W - 2 * M
/** Where the text of the right page starts, and how wide a page's live area is. */
const SECOND = FOLD + M
const PAGE = W - M - SECOND
const COLUMN = 430
const HEAD = 102
const TEXT = 172
const FLOOR = 905
/** The right page's place and width as shares of a figure that runs over the whole spread. */
const RIGHT = (SECOND - M) / INNER
const HALF = PAGE / INNER

// --- Parts ---------------------------------------------------------------------------------------

/** The colour of bars, tags and construction lines: the main colour on the page, the page's on the main colour. */
const barOn = (k) => ['primary', 'paper', 'light'].map((role) => k.c(role)).find((hex) => k.contrast(hex, k.ground) >= 1.25) ?? k.muted

/** Words set in rows no wider than `width`, smaller if one word needs it: { rows: [{ text, width }], size }. */
const wrap = (k, value, { size, width, font = 'title', tracking = 0 }) => {
  const words = k.fill(value).split(/\s+/).filter(Boolean)
  const wide = (text, at) => k.measure(text, { size: at, font, tracking })
  const used = Math.min(size, ...words.map((word) => size * width / wide(word, size)))
  const rows = []
  for (const word of words) {
    const last = rows.at(-1)
    if (last && wide(`${last} ${word}`, used) <= width + 0.5) rows[rows.length - 1] = `${last} ${word}`
    else rows.push(word)
  }
  return { size: used, rows: rows.map((text) => ({ text, width: wide(text, used) })) }
}

/** Text on a bar, a row at a time. `y` is the first baseline. Returns the bottom edge. */
const underlined = (k, value, x, y, { size, width, font = 'title', caps = false, over = 0, drop = 0.2, thick = 0.13 } = {}) => {
  const set = wrap(k, caps ? k.fill(value).toUpperCase() : value, { size, width, font })
  const bar = barOn(k)
  const step = set.size * 1.42
  set.rows.forEach((row, index) => {
    const base = y + index * step
    k.rect(x - over, base + set.size * drop, row.width + 2 * over, set.size * thick, { fill: bar })
    k.text(row.text, x, base, { size: set.size, font })
  })
  return y + (set.rows.length - 1) * step + set.size * (drop + thick)
}

/** Small capitals on a highlighted strip. `y` is the top. Returns the bottom edge. */
const tag = (k, value, x, y, width, size = k.s.small) => {
  const pad = size * 0.4
  const set = wrap(k, k.fill(value).toUpperCase(), { size, width: width - 2 * pad, tracking: 0.07 })
  const strip = k.on(barOn(k))
  set.rows.forEach((row, index) => {
    const top = y + index * set.size * 1.75
    k.rect(x, top, row.width + 2 * pad, set.size * 1.42, { fill: strip.ground })
    strip.text(row.text, x + pad, top + set.size * 1.07, { size: set.size, font: 'title', tracking: 0.07 })
  })
  return y + set.rows.length * set.size * 1.75
}

/**
 * A few large sentences. Words in **bold** are underlined, or the brand's name when none are. Shrinks to
 * fit and returns the bottom edge.
 */
const statement = (k, value, x, y, width, { size = 64, maxHeight }) => {
  const full = k.fill(value)
  const source = full.includes('**') ? full : full.replace(k.book.name, (name) => `**${name}**`)
  const units = []
  for (const part of source.split(/(\*\*[^*]+\*\*)/)) {
    const marked = part.startsWith('**')
    part.replace(/\*\*/g, '').split(/(\s+)/).filter(Boolean).forEach((text, index) => {
      if (!text.trim()) units.push([])
      else if (index === 0 && units.length) units.at(-1).push({ text, marked })
      else if (units.at(-1)?.length === 0) units.at(-1).push({ text, marked })
      else units.push([{ text, marked }])
    })
  }
  const words = units.filter((unit) => unit.length)
  const layout = (at) => {
    const wide = (text) => k.measure(text, { size: at })
    const space = wide(' ')
    const rows = [[]]
    let used = 0
    for (const unit of words) {
      const w = unit.reduce((sum, piece) => sum + wide(piece.text), 0)
      if (rows.at(-1).length && used + space + w > width) { rows.push([]); used = 0 }
      const lead = rows.at(-1).length ? used + space : 0
      let left = lead
      for (const piece of unit) { rows.at(-1).push({ ...piece, x: left, width: wide(piece.text) }); left += wide(piece.text) }
      used = left
    }
    return { rows, fits: rows.length * at * 1.08 <= maxHeight && rows.every((row) => row.at(-1).x + row.at(-1).width <= width + 1) }
  }
  let at = size
  while (!layout(at).fits && at > k.s.body) at *= 0.96
  const bar = barOn(k)
  const { rows } = layout(at)
  rows.forEach((row, index) => {
    const base = y + at * (0.8 + index * 1.08)
    for (const piece of row) if (piece.marked) k.rect(x + piece.x, base + at * 0.06, piece.width, at * 0.1, { fill: bar })
    for (const piece of row) k.text(piece.text, x + piece.x, base, { size: at })
  })
  return y + rows.length * at * 1.08
}

/** Lines that each start with a low bar, all at the largest size (up to `size`) that fits. */
const lowBars = (k, items, x, y, width, { size, maxHeight, font = 'body' }) => {
  const set = (at) => items.map((item) => k.para(item, x + at * 0.68, 0, width - at * 0.68, { size: at, font, line: 1.18, min: at, dry: true }).height + at * 0.52)
  const longest = Math.max(...items.flatMap((item) => k.fill(item).split(/\s+/)).map((word) => k.measure(word, { size: 100, font }) / 100))
  let at = Math.min(size, width * 0.98 / (longest + 0.68))
  while (set(at).reduce((sum, height) => sum + height, 0) > maxHeight + at * 0.5 && at > k.s.small * 0.8) at *= 0.95
  const bar = barOn(k)
  let top = y
  set(at).forEach((height, index) => {
    k.rect(x, top + at * 0.84, at * 0.52, Math.max(2.5, at * 0.075), { fill: bar })
    k.para(items[index], x + at * 0.68, top, width - at * 0.68, { size: at, font, line: 1.18, min: at })
    top += height
  })
  return top
}

const dotted = (k, x1, y1, x2, y2) => k.rule(x1, y1, x2, y2, { stroke: barOn(k), width: 2.4, dash: '2.4 4.5' })
const arrow = (k, x, y, way) => k.path(`M${n(x)} ${n(y)}l${-9 * way} -6v12Z`, { fill: barOn(k) })

/** The two pages of a figure that runs over the fold. */
const pagesOf = (box) => [{ ...box, width: box.width * HALF }, { ...box, x: box.x + box.width * RIGHT, width: box.width * HALF }]

/** Equal columns that keep clear of the fold: the right page is filled, the left one from the fold outwards. */
const columnsOf = (box, count) => {
  const [left, right] = pagesOf(box)
  const before = Math.floor(count / 2)
  const width = right.width / (count - before)
  return Array.from({ length: count }, (_, index) => ({ x: index < before ? left.x + left.width - (before - index) * width : right.x + (index - before) * width, width }))
}

// --- Figures -------------------------------------------------------------------------------------

const purpose = { label: 'Large statement', draw: (k, box, book) => {
  const [first, ...rest] = book.about.purpose
  const room = rest.length ? box.height * 0.68 : box.height
  const bottom = statement(k, first, box.x, box.y, box.width, { size: Math.min(68, box.width * 0.105), maxHeight: room })
  if (rest.length) k.para(rest, box.x, bottom + 34, Math.min(box.width, 480), { line: 1.28, gap: 1, maxHeight: box.y + box.height - bottom - 34 })
} }

const values = { label: 'Underlined names', capacity: 8, draw: (k, box, book, { items }) => {
  const [left, right] = pagesOf(box)
  const names = items.map((item, index) => `**${index ? item.title.toLowerCase() : item.title}**`)
  statement(k, `${names.slice(0, -1).join(', ')}${names.length > 1 ? ' and ' : ''}${names.at(-1)}.`, left.x, left.y, left.width, { size: Math.min(68, left.width * 0.105), maxHeight: left.height * 0.9 })
  cells(right, items.length, { columns: Math.min(2, items.length), gap: right.width * 0.06, rowGap: 20 }).forEach((cell, index) => {
    const height = Math.min(cell.height, 250)
    const y = right.y + cell.row * (height + 20)
    const bottom = underlined(k, items[index].title, cell.x, y + 26, { size: 29, width: cell.width })
    k.para(items[index].text, cell.x, bottom + 14, cell.width, { line: 1.28, maxHeight: y + height - bottom - 14 })
  })
} }

const journey = { label: 'Along a line', capacity: 5, draw: (k, box, book, { items }) => {
  if (!items.length) { statement(k, book.guidance.voice.summary, box.x, box.y, box.width, { size: 56, maxHeight: box.height }); return }
  const columns = columnsOf(box, items.length)
  const axis = box.y + box.height - 16
  dotted(k, box.x, axis, box.x + box.width, axis)
  arrow(k, box.x - 2, axis, -1)
  arrow(k, box.x + box.width + 2, axis, 1)
  const bar = barOn(k)
  items.forEach((item, index) => {
    const x = columns[index].x
    const w = columns[index].width - 26
    const set = wrap(k, k.fill(item.title).toUpperCase(), { size: 20, width: w, tracking: 0.05 })
    k.rect(x, box.y, set.rows[0].width, 5, { fill: bar })
    set.rows.forEach((row, line) => k.text(row.text, x, box.y + 27 + line * 24, { size: set.size, font: 'title', tracking: 0.05 }))
    const said = [item.text, ...item.do.map((line) => `**Say** ${line}`), ...item.dont.map((line) => `**Not** ${line}`)].filter(Boolean)
    k.para(said, x, box.y + 20 + set.rows.length * 24, w, { line: 1.28, gap: 0.7, maxHeight: axis - box.y - 50 - set.rows.length * 24 })
    k.rule(x, axis - 13, x, axis + 13, { stroke: bar, width: 3.5 })
  })
} }

const curve = { label: 'Stops on a curve', capacity: 6, draw: (k, box, book, { items }) => {
  const columns = columnsOf(box, items.length)
  const step = columns[0].width
  const top = box.y + box.height * 0.42
  const high = box.height * 0.5
  const heights = [0.94, 0.2, 0.86, 0.5, 0.66, 0.06]
  const spots = items.map((_, index) => [columns[index].x + step / 2, top + high * heights[index === items.length - 1 ? 5 : index % 5]])
  const points = [[Math.max(box.x, columns[0].x - step * 0.4), top + high], ...spots]
  for (const [index, item] of items.entries()) {
    const [x, y] = spots[index]
    const left = columns[index].x + 5
    k.path(`M${n(left)} ${n(box.y + 74)}v-8q0 -8 8 -8H${n(left + step - 18)}q8 0 8 8v8M${n(x)} ${n(box.y + 58)}v-10`, { stroke: k.muted, width: 1.4 })
    const set = wrap(k, item.title, { size: 24, width: step - 26 })
    const size = Math.min(set.size, 46 / set.rows.length)
    set.rows.forEach((row, line) => k.text(row.text, x, box.y + 40 - (set.rows.length - 1 - line) * size * 1.12, { size, font: 'title', anchor: 'middle' }))
    const said = k.para(item.text, left + 8, box.y + 90, step - 34, { size: k.s.body * 0.92, line: 1.28, maxHeight: top - box.y - 104 })
    k.rule(x, said.bottom + 12, x, y, { stroke: k.line, width: 1.4 })
  }
  const path = points.slice(1).reduce((d, [x, y], index) => { const [px, py] = points[index]; const mid = (px + x) / 2; return `${d}C${n(mid)} ${n(py)} ${n(mid)} ${n(y)} ${n(x)} ${n(y)}` }, `M${points[0].map(n).join(' ')}`)
  k.path(path, { stroke: k.ink, width: 5.5, cap: 'round' })
  for (const [x, y] of spots) k.circle(x, y, 10, { fill: barOn(k), stroke: k.ink, width: 4 })
} }

const editing = { label: 'Large lines', draw: (k, box, book) => {
  const { use, avoid } = book.guidance.voice
  pagesOf(box).forEach((page, index) => {
    const [label, lines] = [['Do say', use], ['To avoid', avoid]][index]
    if (!lines.length) return
    const y = tag(k, label, page.x, page.y, page.width, 18) + 26
    lowBars(k, lines, page.x, y, page.width, { size: 58, maxHeight: page.y + page.height - y })
  })
} }

/** Two pages of rules, for whatever a section allows and refuses. */
const rulesOf = (read) => ({ label: 'Lines on low bars', draw: (k, box, book) => {
  const { do: good, dont: bad } = read(book)
  pagesOf(box).forEach((page, index) => {
    const [label, lines] = [['Do', good], ['Don’t', bad]][index]
    if (!lines.length) return
    const y = tag(k, label, page.x, page.y, page.width, 18) + 22
    lowBars(k, lines, page.x, y, page.width, { size: 27, maxHeight: page.y + page.height - y })
  })
} })

/** The logo's colour versions, each with its own ground; the grounds it reads on when the brand names none. */
const versions = (k, book) => {
  const named = Object.entries(k.brand.colourways ?? {}).filter(([, way]) => /^#[0-9a-f]{6}$/i.test(way.ground ? k.c(way.ground) : '')).map(([id, way]) => ({ hex: k.c(way.ground), paint: id, label: way.label ?? id }))
  return named.length > 1 ? named : logoGrounds(book).map((entry) => ({ hex: entry.hex, label: entry.name }))
}

const colourings = { label: 'One panel for each version', draw: (k, box, book) => {
  const all = versions(k, book).slice(0, 8)
  const [left, right] = pagesOf(box)
  const rows = Math.ceil(all.length / 2)
  const step = Math.min(box.height / rows, left.width * 0.62)
  all.forEach(({ hex, paint, label }, index) => {
    const page = index % 2 ? right : left
    const cell = { x: page.x, y: page.y + Math.floor(index / 2) * step, width: page.width, height: step - 46 }
    k.panel(cell, hex, { stroke: k.contrast(hex, k.ground) < 1.2 ? k.ink : undefined }).logo({ x: cell.x + cell.width * 0.2, y: cell.y + cell.height * 0.2, width: cell.width * 0.6, height: cell.height * 0.6 }, { paint })
    k.text(label, cell.x, cell.y + cell.height + 20, { size: k.s.small, maxWidth: cell.width })
  })
} }

const field = { label: 'Large logo and a strip of others', draw: (k, box, book) => {
  const strip = Math.min(100, box.height * 0.16)
  const label = (value, y) => k.text(value, box.x, y, { size: k.s.small, maxWidth: box.width })
  label('Main version', box.y + 12)
  k.logo({ x: box.x + box.width * 0.13, y: box.y + box.height * 0.12, width: box.width * 0.74, height: box.height * 0.54 })
  const others = versions(k, book).filter(({ hex }) => k.contrast(hex, k.ground) > 1.06).slice(0, 3)
  if (!others.length) return
  label('On other colours', box.y + box.height - strip - 16)
  cells({ x: box.x, y: box.y + box.height - strip, width: box.width, height: strip }, others.length, { columns: others.length, gap: 0 }).forEach((cell, index) => {
    k.panel(cell, others[index].hex).logo({ x: cell.x + cell.width * 0.2, y: cell.y + cell.height * 0.25, width: cell.width * 0.6, height: cell.height * 0.5 }, { paint: others[index].paint })
  })
} }

const measure = { label: 'Margin of symbols', draw: (k, box, book) => {
  const { logo } = book
  const { ratio } = book.guidance.clearSpace
  const [left, right] = pagesOf(box)
  const bar = barOn(k)
  const over = 14
  const scale = Math.min((left.width - 2 * over) / (logo.width + 2 * ratio * logo.height), left.height * 0.84 / (logo.height * (1 + 2 * ratio)))
  const [w, h] = [logo.width * scale, logo.height * scale]
  const x = h * ratio
  const high = h + 2 * x
  const at = { x: left.x + (left.width - w) / 2, y: left.y + (left.height - high) * 0.36 + x }
  const line = (x1, y1, x2, y2) => k.rule(x1, y1, x2, y2, { stroke: bar, width: 1.6 })
  for (const y of [at.y - x, at.y, at.y + h, at.y + h + x]) line(at.x - x - over, y, at.x + w + x + over, y)
  for (const px of [at.x - x, at.x, at.x + w, at.x + w + x]) line(px, at.y - x - over, px, at.y + h + x + over)
  const spots = [[at.x - x, at.y + (h - x) / 2], [at.x + w, at.y + (h - x) / 2], ...[at.x, at.x + w - x].flatMap((px) => [[px, at.y - x], [px, at.y + h]])]
  for (const [px, y] of spots) {
    if (book.symbol) k.symbol({ x: px + x * 0.06, y: y + x * 0.06, width: x * 0.88, height: x * 0.88 }, { colour: bar, opacity: 0.5 })
    else k.rect(px, y, x, x, { stroke: bar, width: 1.6 })
  }
  k.logo({ ...at, width: w, height: h })
  const panel = { x: right.x, y: at.y - x, width: right.width, height: high }
  k.panel(panel, bar).logo({ x: panel.x + (panel.width - w) / 2, y: at.y, width: w, height: h })
} }

const growing = { label: 'Small to very large', draw: (k, box, book, { items }) => {
  const { logo } = book
  const ratio = logo.height / logo.width
  const gap = box.height * 0.055
  const shares = [0.082, 0.165, 0.43, 1]
  const biggest = Math.min(box.width, box.height * 0.5 / ratio, (box.height - 3 * gap) / (ratio * shares.reduce((sum, share) => sum + share, 0)))
  let y = box.y
  const tops = shares.map((share) => { const top = y; y += biggest * share * ratio + gap; return top })
  shares.forEach((share, index) => k.logo({ x: box.x, y: tops[index], width: biggest * share, height: biggest * share * ratio }, { align: 'start' }))
  const x = box.x + biggest * shares[1] + 40
  const said = items.map((item) => { const way = item.by === 'height' ? 'high' : 'wide'; return `**${item.label ?? 'Smallest'}:** ${[item.px && `${item.px} px`, item.mm && `${item.mm} mm`].filter(Boolean).join(' or ')} ${way}` })
  k.para(said, x, box.y, box.x + box.width * HALF - x, { size: k.s.small * 1.1, line: 1.3, gap: 0.3, maxHeight: Math.max(40, tops[2] - box.y - 10) })
} }

/** The drawing context with one paint only, the one that suits `ground`, so the tiles come out on it. */
const paintedFor = (ctx, ground) => {
  const id = logoPaintOn(ctx.brand, ground)?.colourway
  return id ? { ...ctx, brand: { ...ctx.brand, colourways: { page: ctx.brand.colourways[id] }, defaultColourway: 'page' } } : ctx
}

const tiles = { label: 'Tiles with a corner cross', capacity: 12, draw: (k, box, book, { items }) => {
  // The part of the shared tile inside its frame and its badge.
  const view = { x: 6, y: 50, width: MISUSE_TILE.width - 12, height: 200 }
  const caption = k.s.small * 2.8
  const sides = pagesOf(box)
  const rows = Math.max(2, Math.ceil(items.length / 4))
  const gap = sides[0].width * 0.05
  const w = (sides[0].width - gap) / 2
  const step = Math.min(box.height / rows, w * view.height / view.width + caption + 34)
  const ctx = paintedFor(k.ctx, k.c('paper'))
  items.forEach((item, index) => {
    const column = index % 4
    const cell = { x: sides[column > 1 ? 1 : 0].x + (column % 2) * (w + gap), y: box.y + Math.floor(index / 4) * step, width: w, height: step - caption - 14 }
    const scale = Math.min(cell.width / view.width, cell.height / view.height)
    const tile = misuseArt(ctx, item.id, { prefix: k.uid('misuse') })
    const shown = { x: cell.x + (cell.width - view.width * scale) / 2, y: cell.y + (cell.height - view.height * scale) / 2, width: view.width * scale, height: view.height * scale }
    const p = k.panel(cell, tile?.ground ?? 'paper')
    if (tile) p.group({ clip: shown }, (clipped) => clipped.group({ x: shown.x - view.x * scale, y: shown.y - view.y * scale, scale }, (inner) => inner.raw(tile.art)))
    badge(k, cell.x, cell.y, Math.min(24, cell.height * 0.2))
    k.para(MISUSE_SENTENCES[item.id] ?? `${item.label}.`, cell.x, cell.y + cell.height + 9, w, { size: k.s.small * 1.15, line: 1.2, maxHeight: caption })
  })
} }

const icons = { label: 'Circle and rounded square', draw: (k, box, book) => {
  const spec = book.brand.web?.appIcon ?? {}
  const ground = k.c(spec.background ?? 'primary')
  const gap = box.width * 0.14
  const side = Math.min((box.width - gap) / 2, (box.height - 90) / 2, 230)
  for (const [row, radius] of [side / 2, side * 0.22].entries()) for (const column of [0, 1]) {
    const at = { x: box.x + column * (side + gap), y: box.y + 26 + row * (side + 60), width: side, height: side }
    const [cx, cy] = [at.x + side / 2, at.y + side / 2]
    const p = k.panel(at, ground, { radius, stroke: k.ink })
    if (column === 0) for (const angle of [0, 60, 120, 180, 240, 300]) {
      const [dx, dy] = [Math.cos(angle * Math.PI / 180) * side, Math.sin(angle * Math.PI / 180) * side]
      k.rule(cx + dx * 0.36, cy + dy * 0.36, cx + dx * 0.6, cy + dy * 0.6, { stroke: k.ink, width: 1.4 })
    }
    p.symbol({ x: at.x + side * 0.2, y: at.y + side * 0.2, width: side * 0.6, height: side * 0.6 }, { colour: spec.colour })
  }
} }

const badge = (k, x, y, size) => {
  const [a, b] = [size * 0.28, size * 0.72]
  k.rect(x, y, size, size, { fill: '#D92D20' })
  k.path(`M${n(x + a)} ${n(y + a)}L${n(x + b)} ${n(y + b)}M${n(x + b)} ${n(y + a)}L${n(x + a)} ${n(y + b)}`, { stroke: '#FFFFFF', width: size * 0.12 })
}

const bars = { label: 'Stacked bars', capacity: 9, draw: (k, box, book, { items }) => {
  const across = Math.ceil(items.length / 3)
  const gap = 16
  const area = across === 1 ? pagesOf(box)[1] : box
  const w = (area.width - gap * (across - 1)) / across
  const h = (box.height - 2 * gap) / 3
  items.forEach((entry, index) => {
    const cell = { x: area.x + Math.floor(index / 3) * (w + gap), y: box.y + index % 3 * (h + gap), width: w, height: h }
    const p = k.panel(cell, entry.hex)
    const tone = p.contrast(k.c('primary'), p.ground) >= 7 ? 'primary' : p.ink
    const said = [`**${entry.name.toUpperCase()}**`, entry.pantone && (/^pantone|^pms/i.test(entry.pantone) ? entry.pantone : `Pantone ${entry.pantone}`), `HEX ${entry.hex}`, `CMYK ${entry.cmyk}${entry.converted ? ' *' : ''}`, `RGB ${entry.rgb}`].filter(Boolean)
    p.para(said, cell.x + 20, cell.y + 20, cell.width - 40, { size: k.s.small * 1.08, colour: tone, line: 1.24, gap: 0, maxHeight: cell.height - 34 })
  })
} }

const bands = { label: 'Bands across the spread', draw: (k, box, book) => {
  const total = book.proportions.reduce((sum, entry) => sum + entry.share, 0)
  const rows = book.proportions.map((entry) => ({ ...entry, width: box.width * entry.share / total }))
  // The heading goes on the first band when that is wide enough, else above them all.
  const roomy = box.width > W / 2 && rows[0].width >= 620
  const top = box.y + (roomy || box.width <= W / 2 ? 0 : 300)
  let x = box.x
  const placed = rows.map((entry) => {
    const p = k.on(entry.hex)
    const cell = { x, y: top, width: entry.width, height: box.y + box.height - top }
    k.rect(cell.x, cell.y, cell.width + 0.5, cell.height, { fill: entry.hex })
    const pad = x === box.x ? Math.min(M, cell.width * 0.2) : Math.min(M, cell.width * 0.18, 60)
    const y = roomy ? 300 : top + 30
    if (cell.width - 1.4 * pad > 36) {
      const share = p.text(`${Math.round(entry.share / total * 100)}%`, x + pad, y + 18, { size: 21, font: 'title', maxWidth: cell.width - 1.4 * pad, min: 11 })
      p.para([entry.name, ...(entry.note && cell.width > 110 ? [entry.note] : [])], x + pad, share.bottom + 14, Math.min(cell.width - 1.4 * pad, 400), { line: 1.28, min: 9, maxHeight: 240 })
    }
    x += entry.width
    return { from: cell.x, p }
  })
  return { heading: roomy ? placed[0].p : k, at: (place) => placed.findLast((entry) => entry.from <= place).p }
} }

const letters = { label: 'Letters on tiles', capacity: 6, draw: (k, box, book, { items }) => {
  const [left, right] = pagesOf(box)
  const pairs = items.flatMap((item) => item.texts.slice(0, items.length > 3 ? 2 : 3))
  // Pairs of the same colours that do not read, the clearest failures first.
  const strong = book.palette.filter((entry) => entry.share || pairs.some((pair) => [pair.ground, pair.text].includes(entry.hex)))
  const weak = strong.flatMap((ground) => strong.filter((text) => text !== ground && k.contrast(text.hex, ground.hex) < 2.6).map((text) => ({ ground: ground.hex, text: text.hex, groundName: ground.name, textName: text.name }))).slice(0, 4)
  const side = Math.min(132, (left.width - 3 * 26) / 4, (box.height - 40) / Math.ceil(pairs.length / 4) - 70)
  const draw = (page, list, columns, title, bad) => {
    const y = tag(k, title, page.x, page.y, page.width) + 24
    list.forEach((pair, index) => {
      const cell = { x: page.x + index % columns * (side + 26), y: y + Math.floor(index / columns) * (side + 66), width: side, height: side }
      const p = k.panel(cell, pair.ground)
      p.text('Bb', cell.x + side / 2, cell.y + side * 0.67, { size: side * 0.52, font: 'title', colour: pair.text, anchor: 'middle', decor: true })
      if (bad) badge(k, cell.x + side - side * 0.2, cell.y, side * 0.2)
      k.para(`${pair.textName} on ${pair.groundName}`, cell.x, cell.y + side + 9, side + 14, { size: k.s.small, line: 1.2, maxHeight: 50 })
    })
  }
  draw(left, pairs, 4, 'Use', false)
  if (weak.length) { k.rule(box.x + box.width / 2, box.y, box.x + box.width / 2, box.y + box.height * 0.8, { stroke: k.ink, width: 1 }); draw(right, weak, 4, 'Avoid', true) }
} }

const wall = { label: 'The name in every weight', capacity: 1, draw: (k, box, book, { items: [face] }) => {
  const heavyFirst = [...face.weights].reverse()
  const upright = heavyFirst.filter((entry) => entry.style !== 'italic')
  const italic = heavyFirst.filter((entry) => entry.style === 'italic')
  const [left, right] = pagesOf(box)
  const lines = Math.max(upright.length, italic.length)
  const wide = left.width * 0.66
  const size = Math.min(100, box.height / lines * 0.92, ...face.weights.map((entry) => 100 * wide / k.measure(face.family, { size: 100, font: entry.role, tracking: -0.02 })))
  const set = (page, weights) => weights.forEach((entry, index) => {
    const base = page.y + size * (0.82 + index)
    k.text(face.family, page.x, base, { size, font: entry.role, tracking: -0.02 })
    k.text(entry.name, page.x + left.width * 0.71, base, { size: k.s.label * 1.1, font: 'title', tracking: 0.07, caps: true, maxWidth: left.width * 0.29 })
  })
  const main = upright.length ? upright : italic
  set(left, main)
  if (upright.length && italic.length) set(right, italic)
  else k.para(['ABCDEFGHIJKLMN OPQRSTUVWXYZ', 'abcdefghijklmnop qrstuvwxyz', '0123456789'], right.x, right.y, right.width, { size: Math.min(46, right.width * 0.075), font: main[0].role, line: 1.16, gap: 0.55, tracking: 0.05, maxHeight: box.height })
} }

const alphabets = { label: 'Alphabets', capacity: 4, draw: (k, box, book, { items }) => {
  const pages = pagesOf(box)
  const bar = barOn(k)
  const h = Math.min((box.height - 44) / Math.ceil(items.length / 2), 340)
  items.forEach((item, index) => {
    const page = pages[index % 2]
    const y = page.y + Math.floor(index / 2) * (h + 44)
    k.text(`${item.family} ${item.name}`, page.x, y + 16, { size: k.s.small * 1.1, maxWidth: page.width })
    k.rule(page.x, y + 30, page.x + page.width, y + 30, { stroke: bar, width: 1.6 })
    const lower = 'abcdefghijklmnop qrstuvwxyz'
    const size = Math.min(42, 42 * page.width * 0.98 / k.measure(lower, { size: 42, font: item.role, tracking: 0.08 }))
    k.para(['ABCDEFGHIJKLMN OPQRSTUVWXYZ', lower, '0123456789'], page.x, y + 48, page.width, { size, font: item.role, line: 1.16, gap: 0.55, tracking: 0.08, maxHeight: h - 52 })
  })
} }

const leaders = { label: 'Sample with leader lines', capacity: 6, draw: (k, box, book, { items }) => {
  const x = box.x + box.width * 0.67
  const w = box.width * 0.4343
  const least = k.s.small
  const biggest = Math.max(...items.map((item) => item.size))
  const set = (factor) => items.map((item) => {
    const line = item.line && item.line < 4 ? item.line : 1.25
    const rows = wrap(k, item.caps ? (item.sample ?? item.label).toUpperCase() : item.sample ?? item.label, { size: Math.max(least, item.size * factor), width: w, font: item.font, tracking: item.tracking ?? 0 })
    return { ...rows, item, line, height: Math.max(66, rows.rows.length * rows.size * line) + 26 }
  })
  let factor = Math.min(64 / biggest, 3)
  while (set(factor).reduce((sum, row) => sum + row.height, 0) > box.height && factor > 0.1) factor *= 0.94
  let y = box.y
  const bar = barOn(k)
  for (const { rows, size, item, line, height } of set(factor)) {
    rows.forEach((row, index) => k.text(row.text, box.x, y + size * (0.8 + index * line), { size, font: item.font, tracking: item.tracking ?? 0 }))
    const base = y + size * (0.8 + (rows.length - 1) * line) - size * 0.2
    const from = box.x + rows.at(-1).width + 26
    k.circle(from, base, 3.4, { fill: bar })
    k.rule(from, base, x - 18, base, { stroke: bar, width: 1.6 })
    k.text(item.label, x, base - 8, { size: k.s.small * 1.08, font: 'title', tracking: 0.03, maxWidth: box.x + box.width - x })
    const facts = [k.faceName(item.font), item.caps && 'all capitals', item.size && `${item.size} pt`, item.line && `${item.line} leading`].filter(Boolean).join(', ')
    k.para(item.use ? `${item.use} – ${facts}` : facts, x, base + 5, box.x + box.width - x, { size: k.s.small * 1.08, line: 1.24, maxHeight: Math.max(36, height - 26) })
    y += height
  }
} }

const loud = { label: 'Loud headline with notes', draw: (k, box, book) => {
  const { do: good, dont: bad } = book.guidance.type
  const w = box.width * 0.6
  const value = (book.guidance.voice.messages[0] ?? 'Say one thing and say it large').replace(/[.]$/, '').toUpperCase()
  let set
  for (let size = box.height * 0.3; size > 20; size *= 0.95) {
    set = wrap(k, value, { size, width: w, tracking: -0.02 })
    if (set.rows.length * set.size * 1.02 <= box.height) break
  }
  const top = box.y + (box.height - set.rows.length * set.size * 1.02) / 2
  set.rows.forEach((row, index) => k.text(row.text, box.x + box.width / 2, top + set.size * (0.84 + index * 1.02), { size: set.size, font: 'title', tracking: -0.02, anchor: 'middle' }))
  const bar = barOn(k)
  const side = box.width * 0.165
  for (const [label, notes, x] of [['Do', good, box.x], ['Don’t', bad, box.x + box.width - side]]) {
    if (!notes.length) continue
    let y = tag(k, label, x, box.y, side) + 14
    const each = (box.y + box.height - y) / notes.length
    for (const note of notes) {
      const { bottom } = k.para(note, x, y, side, { size: k.s.small * 1.1, line: 1.26, maxHeight: each - 26 })
      k.rule(x, bottom + 10, x + side, bottom + 10, { stroke: bar, width: 1.8 })
      y += Math.min(each, bottom - y + 48)
    }
  }
} }

const divisor = (a, b) => (b ? divisor(b, a % b) : a)

const margins = { label: 'Columns and corner margins', capacity: 3, draw: (k, box, book, { items }) => {
  const gap = 90
  const room = box.width - gap * (items.length - 1) - 40
  const shape = items.reduce((sum, grid) => sum + grid.width / grid.height, 0)
  const h = Math.min(box.height - 96, room / shape)
  const bar = barOn(k)
  const [left, right] = pagesOf(box)
  let x = box.x
  for (const [index, grid] of items.entries()) {
    const scale = h / grid.height
    const rest = items.slice(index).reduce((sum, item) => sum + item.width * h / item.height + gap, -gap)
    if (index && x < right.x && x + grid.width * scale > left.x + left.width && rest <= right.width - 20) x = right.x
    const sheet = { x, y: box.y + 26, width: grid.width * scale, height: h }
    const m = grid.margin * scale
    const live = { x: sheet.x + m, y: sheet.y + m, width: sheet.width - 2 * m, height: h - 2 * m }
    const g = grid.gutter * scale
    const cw = (live.width - g * (grid.columns - 1)) / grid.columns
    const line = (x1, y1, x2, y2) => k.rule(x1, y1, x2, y2, { stroke: bar, width: 1.5 })
    for (let column = 1; column < grid.columns; column++) for (const at of g ? [column * (cw + g) - g, column * (cw + g)] : [column * cw]) line(live.x + at, live.y, live.x + at, live.y + live.height)
    if (grid.rows > 1) for (let row = 1; row < grid.rows; row++) line(live.x, live.y + live.height * row / grid.rows, live.x + live.width, live.y + live.height * row / grid.rows)
    k.rect(live.x, live.y, live.width, live.height, { stroke: bar, width: 1.5 })
    for (const [cx, cy] of [[sheet.x, sheet.y], [sheet.x + sheet.width - m, sheet.y], [sheet.x, sheet.y + h - m], [sheet.x + sheet.width - m, sheet.y + h - m]]) k.rect(cx, cy, m, m, { fill: bar })
    k.rect(sheet.x, sheet.y, sheet.width, h, { stroke: k.ink, width: 1.6 })
    const span = grid.columns >= 8 ? 5 * cw + 4 * g : live.width * 0.5
    const size = k.logoSize({ width: span, height: live.height * 0.16 })
    k.logo(cornerOf(live, grid.logo ?? book.guidance.placement.positions[0], size.width, size.height))
    const common = divisor(Math.round(grid.width), Math.round(grid.height))
    const [rw, rh] = [Math.round(grid.width) / common, Math.round(grid.height) / common]
    const tidy = Math.max(rw, rh) <= 20
    if (tidy) {
      k.text(String(rw), sheet.x + sheet.width / 2, box.y + 14, { size: k.s.small, anchor: 'middle' })
      k.text(String(rh), sheet.x + sheet.width + 12, sheet.y + h / 2 + 5, { size: k.s.small })
    }
    const wide = Math.max(sheet.width + gap - 24, 120)
    const name = `**${grid.label.toUpperCase()}**`
    k.para([`${name}  ${grid.columns} columns`, grid.note ?? (tidy ? '' : `${grid.width} × ${grid.height} mm`)], sheet.x, sheet.y + h + 14, wide, { size: k.s.small * 1.1, line: 1.3, gap: 0.1, maxHeight: 54 })
    x += sheet.width + gap
  }
} }

const tagged = { label: 'Tags over pictures', capacity: 6, draw: (k, box, book, { items }) => {
  const pages = pagesOf(box)
  if (!items[0].title) {
    const [left, right] = pages
    k.photo({ ...left, height: left.height * 0.62 }, { index: 0 })
    cells({ ...left, y: left.y + left.height * 0.62 + 16, height: left.height * 0.38 - 16 }, 2, { columns: 2, gap: 16 }).forEach((cell, index) => k.photo(cell, { index: index + 1 }))
    k.photo({ ...right, width: right.width * 0.72 }, { index: 3 })
    return
  }
  const first = Math.ceil(items.length / 2)
  const across = Math.max(2, first)
  const gap = 20
  const w = (pages[0].width - gap * (across - 1)) / across
  const picture = Math.min(box.height * 0.5, w * 1.25)
  items.forEach((item, index) => {
    const page = pages[index < first ? 0 : 1]
    const x = page.x + (index < first ? index : index - first) * (w + gap)
    const y = tag(k, item.title, x, box.y, w, Math.min(k.s.small, w * 0.075)) + 12
    k.para(item.text, x, y, w - 8, { size: k.s.body * 0.92, line: 1.28, maxHeight: box.y + box.height - picture - 20 - y })
    k.photo({ x, y: box.y + box.height - picture, width: w, height: picture }, { index })
  })
} }

// --- The layout ----------------------------------------------------------------------------------

/** Chapters and sections printed on the main colour. */
const FLOODED = ['logo', 'layout', 'type-use', 'words']
/** Words on the left page, the drawing on the right one. */
const SIDE = ['logo', 'construction', 'symbol', 'decision', 'app-icon', 'legal']
/** Words at the head of the right page, so the drawing can start higher. */
const ACROSS = ['photography', 'applications', 'in-use', 'motion', 'device', 'icons', 'illustration', 'minimum-size']

const fold = (k) => k.rule(FOLD, 0, FOLD, H, { stroke: k.mix(k.ink, k.ground, 0.4), width: 1.1 })

/** Four small notes along the foot. `at(x)` is the kit for the ground at that place. */
const footer = (at, page, label) => {
  const { book } = page
  const note = (value, x, width) => at(x).para(value, x, 951, width, { size: at(x).s.label, font: 'title', caps: true, tracking: 0.06, line: 1.12, gap: 0, min: 8, maxHeight: 40 })
  note([book.name, book.title], M, 208)
  const k = at(320)
  const { width, size } = k.text(label, 320, 960.4, { size: k.s.label, font: 'title', caps: true, tracking: 0.06, maxWidth: 440 })
  k.rule(320, 960 + size * 0.75, 320 + width, 960 + size * 0.75, { stroke: k.ink, width: 1.2 })
  note(String(page.number), SECOND, 200)
  note([book.edition, book.date].filter(Boolean), 1121, 386)
}

/** The section's title: in capitals where a chapter opens. Returns the bottom edge. */
const heading = (k, page, x = M) => {
  const { section, chapter } = page
  const opens = page.part === 1 && page.contents.find((entry) => entry.id === chapter.id)?.sections[0].id === section.id
  const part = page.parts > 1 ? ` ${page.part}/${page.parts}` : ''
  return underlined(k, section.title + part, x, HEAD, { size: opens ? k.s.title : k.s.heading, width: PAGE, caps: opens, drop: opens ? 0.23 : 0.2 })
}

/** Down one column, or run on to the right page when it is long. Returns the bottom edge. */
const words = (k, text, y, maxHeight) => {
  const options = { line: 1.27, gap: 1.1 }
  const whole = k.para(text, M, y, COLUMN, { ...options, dry: true })
  if (text.length < 2 || whole.lines <= 7) return k.para(text, M, y, COLUMN, { ...options, maxHeight }).bottom
  const half = Math.ceil(text.length / 2)
  return Math.max(...[[text.slice(0, half), M], [text.slice(half), SECOND]].map(([part, x]) => k.para(part, x, y, COLUMN + 40, { ...options, maxHeight }).bottom))
}

export default {
  id: 'spread',
  label: 'Spread',
  description: 'Open spreads with underlined words, highlighted tags and chapters flooded with the main colour.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 45, title: 45, heading: 33, lead: 25, body: 19.6, small: 14.5, label: 11.2 },
    faces: { title: ['extrabold', 'bold', 'display', 'heading', 'body'], word: ['medium', 'body'] },
    mark: 'primary',
    radius: 0
  },
  figures: {
    introduction: 'spread-statement', values: 'spread-underlined', personality: 'spread-curve', voice: 'spread-journey', words: 'spread-editing', logo: 'spread-field', 'logo-colour': 'spread-colourways',
    'clear-space': 'spread-measure', 'minimum-size': 'spread-scale', 'app-icon': 'spread-icons', misuse: 'spread-tiles', palette: 'spread-bars', proportions: 'spread-bands', pairs: 'spread-letters',
    typefaces: 'spread-wall', weights: 'spread-alphabets', hierarchy: 'spread-leaders', 'type-use': 'spread-loud', grid: 'spread-margins', photography: 'spread-tags', 'image-rules': 'spread-rules'
  },
  own: {
    introduction: { 'spread-statement': purpose },
    values: { 'spread-underlined': values },
    personality: { 'spread-curve': curve },
    voice: { 'spread-journey': journey },
    words: { 'spread-editing': editing },
    logo: { 'spread-field': field },
    'logo-colour': { 'spread-colourways': colourings },
    'clear-space': { 'spread-measure': measure },
    'minimum-size': { 'spread-scale': growing },
    'app-icon': { 'spread-icons': icons },
    misuse: { 'spread-tiles': tiles },
    palette: { 'spread-bars': bars },
    proportions: { 'spread-bands': bands },
    pairs: { 'spread-letters': letters },
    typefaces: { 'spread-wall': wall },
    weights: { 'spread-alphabets': alphabets },
    hierarchy: { 'spread-leaders': leaders },
    'type-use': { 'spread-loud': loud },
    grid: { 'spread-margins': margins },
    photography: { 'spread-tags': tagged },
    'image-rules': { 'spread-rules': rulesOf((book) => book.imagery) }
  },
  cover: (k, page) => {
    const { book } = page
    const p = k.on('primary')
    k.rect(0, 0, W, H, { fill: p.ground })
    fold(p)
    const title = wrap(p, book.title, { size: k.s.cover, width: 560, font: 'word' })
    const lines = title.rows.length
    title.rows.forEach((row, index) => p.text(row.text, M, 174 - (lines - 1 - index) * title.size * 1.05, { size: title.size, font: 'word' }))
    const small = { size: k.s.small, font: 'title', caps: true, tracking: 0.06 }
    if (book.date) p.text(book.date, SECOND, 174, { ...small, maxWidth: 200 })
    p.text(book.edition, W - M, 174, { ...small, anchor: 'end', maxWidth: 380 })
    p.rect(M - 2, 203, INNER + 4, 5, { fill: barOn(p), radius: 2.5 })
    p.logo({ x: M, y: 660, width: 440, height: 130 }, { align: 'start', valign: 'bottom' })
  },
  contents: (k, page) => {
    const { book } = page
    const p = k.on('primary')
    const edge = W / 3
    k.rect(0, 0, edge, H, { fill: p.ground })
    fold(k)
    p.symbol({ x: M, y: 84, width: 210, height: 40 }, { align: 'start' })
    p.para([book.edition, book.date].filter(Boolean), 320, 97, edge - 340, { size: k.s.label, font: 'title', caps: true, tracking: 0.06, line: 1.15, gap: 0, maxHeight: 60 })
    k.text('Index', 1121, 105, { size: k.s.small, caps: true, tracking: 0.07 })
    page.contents.forEach((chapter, index) => {
      const y = 142 + index * 38
      k.text(String(chapter.page), SECOND, y, { size: k.s.small, tracking: 0.07 })
      k.text(chapter.label, 1121, y, { size: 23.5, font: 'title', caps: true, maxWidth: W - M - 1121 })
    })
    footer((x) => (x < edge ? p : k), page, 'Index')
  },
  chapter: (k, page) => {
    fold(k)
    const size = Math.min(192, Math.max(140, 192 * INNER / k.measure(page.chapter.label, { size: 192, font: 'word' })))
    const bottom = underlined(k, page.chapter.label, M, 211, { size, width: INNER, font: 'word', over: 14, drop: 0.115, thick: 0.083 })
    k.text(String(page.chapter.number).padStart(2, '0'), M - 6, bottom + 230, { size, font: 'word' })
    footer(() => k, page, page.chapter.label)
  },
  section: (k, page) => {
    const { section, chapter } = page
    if (section.figureId === 'spread-bands') {
      const drawn = page.figure({ x: 0, y: 0, width: W, height: H })
      fold(k)
      heading(drawn.heading, page)
      drawn.heading.para([...section.text, ...section.notes], M, 150, COLUMN, { line: 1.27, maxHeight: 128 })
      footer(drawn.at, page, chapter.label)
      return
    }
    const flooded = [chapter.id, section.id].some((id) => FLOODED.includes(id))
    const p = flooded ? k.on('primary') : k
    const banded = section.id === 'voice'
    const opens = page.part === 1 && page.contents.find((entry) => entry.id === chapter.id)?.sections[0].id === section.id
    if (flooded) k.rect(0, 0, W, H, { fill: p.ground })
    if (banded) k.rect(0, 0, W, 370, { fill: k.c('primary') })
    else if (opens) p.rect(0, 0, 40, H, { fill: barOn(p) })
    fold(p)
    footer(() => p, page, chapter.label)

    if (section.figureId === 'spread-statement') {
      heading(p, page, SECOND)
      const { bottom } = p.para(section.text, SECOND, TEXT, COLUMN + 40, { line: 1.27, gap: 1.1, maxHeight: 460 })
      if (section.notes.length) p.para(section.notes, SECOND, bottom + 26, COLUMN, { size: k.s.small, line: 1.3, maxHeight: 160 })
      page.figure({ x: M, y: 50, width: PAGE, height: FLOOR - 70 }, { k: p })
      return
    }
    const h = banded ? k.on('primary') : p
    const top = Math.max(TEXT, heading(h, page) + 50)
    if (banded) {
      const bottom = words(h, section.text, top, 340 - top)
      if (section.notes.length) h.para(section.notes, SECOND, top, COLUMN, { size: k.s.small, maxHeight: 340 - Math.min(bottom, top) })
      page.figure({ x: M, y: 440, width: INNER, height: 440 })
      return
    }
    if (SIDE.includes(section.id)) {
      const { bottom } = p.para(section.text, M, top, COLUMN, { line: 1.27, gap: 1.1, maxHeight: 460 })
      if (section.notes.length) p.para(section.notes, M, bottom + 30, COLUMN, { size: k.s.small * 1.1, line: 1.35, maxHeight: 180 })
      page.figure({ x: SECOND, y: 110, width: PAGE, height: FLOOR - 130 }, { k: p })
      return
    }
    const across = ACROSS.includes(section.id)
    const start = across ? 84 : top
    const said = across ? p.para(section.text, SECOND, start, COLUMN + 60, { line: 1.27, gap: 0.8, maxHeight: 150 }).bottom : words(p, section.text, top, 200)
    const right = !across && section.text.length > 1
    const small = section.notes.length ? p.para(section.notes, SECOND, across || right ? said + 14 : start, COLUMN + 60, { size: k.s.small * 1.1, line: 1.32, gap: 0.4, maxHeight: 150 }).bottom : said
    const y = section.id === 'minimum-size' ? top : Math.max(across ? 235 : 0, top, said + 45, small + 45)
    page.figure({ x: M, y, width: INNER, height: FLOOR - y }, { k: p })
  },
  closing: (k, page) => {
    const { book } = page
    const p = k.on('primary')
    k.rect(0, 0, W, H, { fill: p.ground })
    fold(p)
    footer(() => p, page, book.about.contact.url?.replace(/^https?:\/\/(www\.)?/, '') ?? 'End')
  }
}
