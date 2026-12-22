// A brand shown more than explained: pages are blocks of flat colour that meet at the edges, rows of
// posters on a dark stage, and headlines over one slanted band. Words stay small, in a strip along
// the top: what the page is, what to know, the page number.
import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells, inset } from '../kit.js'
import { levelsOf } from '../sections/hierarchy.js'
import { logoGrounds } from '../sections/logo-colour.js'

const W = 1000
const H = 600
const M = 40
const WORDS = 200
const PAGE = { x: 0, y: 0, width: W, height: H }

const unique = (list) => [...new Set(list)]
const hexes = (k, keys) => unique(keys.map(k.c).filter((hex) => /^#[0-9a-f]{6}$/i.test(hex)).map((hex) => hex.toUpperCase()))
const hues = (k) => k.book.palette.filter((entry) => entry.chroma > 0.3).map((entry) => entry.hex)
/** Flat colours for a row of blocks, the lead first, with a dark and a light among them. */
const coats = (k) => { const [second, third, ...rest] = hexes(k, hues(k)).filter((hex) => hex !== k.c('primary').toUpperCase()).reverse(); return hexes(k, ['primary', 'ink', second, 'reverse', third, 'paper', ...rest].filter(Boolean)) }
const pick = (list, index) => list[index % list.length]
/** The darkest page colour: what posters stand on. */
const stageOf = (k) => hexes(k, ['ink', 'paper', 'reverse']).reduce((dark, hex) => (k.contrast(hex, '#FFFFFF') > k.contrast(dark, '#FFFFFF') ? hex : dark))
/** The ground that stands beside the lead: the dark one, or a hue when the lead is that dark itself. */
const besideOf = (k) => {
  const dark = stageOf(k)
  const lead = k.c('primary').toUpperCase()
  return dark === lead ? hexes(k, [...hues(k), 'reverse']).find((hex) => k.contrast(hex, lead) >= 1.5) ?? dark : dark
}
/** A colour for a band that the page's ink crosses: a hue, or the first of its shades light or dark enough. */
const bandOf = (k, index = 0) => {
  const fits = (hex) => k.contrast(k.ink, hex) >= 3 && k.contrast(hex, k.ground) >= 1.2
  const own = hexes(k, ['primary', ...hues(k)]).filter(fits)
  return own.length ? pick(own, index) : k.shades(k.c('primary')).find((shade) => fits(shade.hex))?.hex ?? k.line
}
/** Large type on a coat: white where it holds, else the coat's own ink. */
const largeOn = (k, ground) => (k.contrast('#FFFFFF', ground) >= 3 ? '#FFFFFF' : k.on(ground).ink)
const strongOn = (k, ground) => hexes(k, ['primary', ...hues(k)]).find((hex) => k.contrast(hex, ground) >= 3) ?? k.on(ground).ink

const two = (value) => String(value).padStart(2, '0')
/** A small logo, left out on a palette colour that none of its versions reads on. */
const sign = (k, x, y, height = 24, options = {}) => {
  const ground = k.ground.toUpperCase()
  const known = k.book.palette.some((entry) => entry.hex.toUpperCase() === ground)
  if (!known || logoGrounds(k.book, Infinity).some((entry) => entry.hex.toUpperCase() === ground)) k.logo({ x, y, width: height * 5, height }, { align: 'start', valign: 'top', ...options })
}

/** The strip along the top: name of the page, words, notes, number. Returns its bottom edge. */
const header = (k, page) => {
  const { section, part, parts } = page
  const colour = k.ink
  const name = k.para(section.title, M, 30, WORDS - M - 20, { size: 14.5, font: 'strong', line: 1.15, colour, maxHeight: 54 })
  k.text(String(page.number), W - M, 42, { size: k.s.body, anchor: 'end' })
  if (part > 1) { k.text(`${part} of ${parts}`, WORDS, 42, { size: k.s.body }); return Math.max(56, name.bottom) }
  const width = section.notes.length ? 420 : 560
  const words = section.text.length ? k.para(section.text, WORDS, 31, width, { size: k.s.body, line: 1.36, gap: 0.35, maxHeight: 84 }) : { bottom: 0 }
  const notes = section.notes.length ? k.para(section.notes, WORDS + width + 40, 31, W - M - 60 - WORDS - width - 40, { size: k.s.small, line: 1.32, gap: 0.3, colour: k.muted, maxHeight: 92, min: 7.5 }) : { bottom: 0 }
  return Math.max(56, name.bottom, words.bottom, notes.bottom)
}

/** The band of the headline pages: in at the top right, straight down, and cut away at the corner. */
const slantedBand = (box) => {
  const at = (x, y) => `${n(box.x + x * box.width)} ${n(box.y + y * box.height)}`
  return `M${at(0.767, 0)}L${at(0.45, 0.528)}V${n(box.y + box.height)}H${n(box.x + 0.741 * box.width)}L${at(1, 0.568)}V${n(box.y)}Z`
}
/** Squares with both diagonals, clipped to a box. */
const crossedSquares = (k, box, step, options = {}) => {
  let d = ''
  for (let x = box.x; x <= box.x + box.width + 0.5; x += step) d += `M${n(x)} ${n(box.y)}V${n(box.y + box.height)}`
  for (let y = box.y; y <= box.y + box.height + 0.5; y += step) d += `M${n(box.x)} ${n(y)}H${n(box.x + box.width)}`
  for (let x = -box.height; x < box.width; x += step * 2) d += `M${n(box.x + x)} ${n(box.y + box.height)}l${n(box.height)} ${n(-box.height)}M${n(box.x + x)} ${n(box.y)}l${n(box.height)} ${n(box.height)}`
  k.group({ clip: box }, (inner) => inner.path(d, { stroke: k.ink, width: 0.6, ...options }))
}
/** Rows of half squares. */
const triangles = (k, box, step, fill) => {
  let d = ''
  for (let y = box.y; y < box.y + box.height - 1; y += step) for (let x = box.x; x < box.x + box.width - 1; x += step) d += `M${n(x)} ${n(y + step)}H${n(x + step)}V${n(y)}Z`
  k.path(d, { fill })
}

/** Colour blocks side by side, each with a large number, a line and what it means. */
const drawColumns = (rows) => (k, box, book, { items, page }) => {
  const grounds = coats(k)
  const all = page.section.items
  const w = box.width / items.length
  items.forEach((item, index) => {
    const at = all.indexOf(item)
    const cell = { x: box.x + index * w, y: box.y, width: w, height: box.height }
    const p = k.panel(cell, pick(grounds, at), { radius: 0 })
    const pad = Math.min(M, w * 0.1)
    const inner = { x: cell.x + pad, width: w - 2 * pad }
    const size = Math.min(104, w * 0.42, box.height * 0.24)
    const base = box.y + pad * 0.8 + size * 0.78
    p.text(two(at + 1), inner.x - size * 0.04, base, { size, font: 'title', colour: largeOn(k, p.ground) })
    const head = p.para(item.title, inner.x, base + size * 0.3, inner.width, { size: k.s.heading, font: 'title', line: 1.08, maxHeight: box.height * 0.22, min: 15 })
    const top = head.bottom + 12
    const foot = box.y + box.height - pad * 0.8 - 22
    const words = [item.text, ...(rows ? [...item.do.map((line) => `**Do** ${line}`), ...item.dont.map((line) => `**Don’t** ${line}`)] : [])].filter(Boolean)
    if (words.length) p.para(words, inner.x, top, inner.width, { size: items.length < 3 ? k.s.lead : k.s.body, line: 1.36, gap: 0.45, min: 8, maxHeight: foot - top - 12 })
    sign(p, inner.x, foot, 22)
  })
}

/** Two halves of the page: what to do on the lead, what to leave beside it. */
const drawHalves = (rulesOf, labels = ['Do', 'Don’t']) => (k, box, book) => {
  const rules = rulesOf(book)
  const sides = [[labels[0], rules.do, 'primary'], [labels[1], rules.dont, besideOf(k)]].filter(([, items]) => items.length)
  sides.forEach(([label, items, ground], index) => {
    const w = box.width / sides.length
    const p = k.panel({ x: box.x + index * w, y: box.y, width: w, height: box.height }, ground, { radius: 0 })
    const pad = Math.min(M, w * 0.08)
    const size = Math.min(76, box.height * 0.17)
    p.text(label, box.x + index * w + pad, box.y + pad * 0.7 + size * 0.8, { size, font: 'title', maxWidth: w - 2 * pad, colour: largeOn(k, p.ground) })
    const top = box.y + pad * 0.7 + size * 1.35
    p.list(items, box.x + index * w + pad, top, w - 2 * pad, { bullet: '–', bulletColour: p.ink, size: k.s.lead, line: 1.3, gap: 0.7, min: 8, maxHeight: box.y + box.height - top - pad * 0.6 })
  })
}

/** The logo large on the page colour, and small on three blocks below it. */
const drawGrounds = (k, box, book) => {
  const cut = box.height * 0.64
  k.logo({ x: box.x + box.width * 0.3, y: box.y + cut * 0.2, width: box.width * 0.4, height: cut * 0.6 })
  const grounds = unique(logoGrounds(book, Infinity).map((entry) => entry.hex.toUpperCase())).filter((hex) => hex !== k.ground.toUpperCase()).slice(0, 3)
  const order = grounds.length > 2 ? [grounds[1], grounds[0], grounds[2]] : grounds
  const w = box.width / order.length
  order.forEach((ground, index) => {
    const cell = { x: box.x + index * w, y: box.y + cut, width: w, height: box.height - cut }
    k.panel(cell, ground, { radius: 0 }).logo({ x: cell.x + w * 0.31, y: cell.y + cell.height * 0.3, width: w * 0.38, height: cell.height * 0.4 })
  })
}

/** Two columns, one under the lead's bar and one under another. */
const drawUnderBars = (k, box, count, draw) => {
  const per = Math.ceil(count / 2)
  const w = box.width / 2
  ;[besideOf(k), 'primary'].forEach((fill, side) => k.rect(box.x + side * w, box.y, w, 10, { fill }))
  const each = Math.min((box.height - 34) / per, 118)
  for (let index = 0; index < count; index++) { const side = Math.floor(index / per); draw({ x: box.x + side * w + w * 0.08, y: box.y + 34 + (index % per) * each, width: w * 0.84, height: each }, index, side) }
}
const drawVersions = (k, box, book, { items }) => {
  drawUnderBars(k, box, items.length, (cell, index) => {
    const logo = k.logo({ x: cell.x, y: cell.y + cell.height * 0.14, width: cell.width * 0.5, height: cell.height * 0.62 }, { logo: items[index], align: 'start' })
    const label = items[index].label.replace(/^\w/, (letter) => letter.toUpperCase())
    k.para(label, cell.x + cell.width * 0.58, logo.y + logo.height / 2 - 8, cell.width * 0.42, { size: k.s.small, line: 1.3, maxHeight: 34 })
  })
}
/** The symbol in a circle, in a rounded square and among other apps, dark and in the lead colour. */
const drawAppIcons = (k, box) => {
  const dark = besideOf(k)
  drawUnderBars(k, box, 6, (cell, index, side) => {
    const ground = side ? 'primary' : dark
    const row = index % 3
    const r = cell.height * 0.38
    const [cx, cy] = [cell.x + cell.width * 0.42, cell.y + cell.height * 0.44]
    const badge = (x, y, radius, round) => k.panel({ x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius }, ground, { radius: round ? radius : radius * 0.44 }).symbol({ x: x - radius * 0.62, y: y - radius * 0.62, width: radius * 1.24, height: radius * 1.24 })
    if (row < 2) { badge(cx, cy, r, row === 0); k.text(row ? 'App icon' : 'Avatar', cx + r + 22, cy + 4, { size: k.s.small }); return }
    const dock = { x: cx - r, y: cy - 20, width: 208, height: 40 }
    k.rect(dock.x, dock.y, dock.width, dock.height, { fill: '#111111', radius: 6 })
    for (let slot = 0; slot < 5; slot++) {
      const x = dock.x + 24 + slot * 40
      if (slot === 3) badge(x, cy, 15)
      else k.rect(x - 15, cy - 15, 30, 30, { fill: k.mix('#FFFFFF', '#111111', 0.5 + slot * 0.08), radius: 7 })
    }
  })
}

const drawMosaic = (k, box, book) => {
  const grounds = logoGrounds(book, 8)
  cells(box, grounds.length, { gap: 0, aspect: 1.5 }).forEach((cell, index) => {
    const p = k.panel(cell, grounds[index].hex, { radius: 0 })
    p.logo({ x: cell.x + cell.width * 0.24, y: cell.y + cell.height * 0.3, width: cell.width * 0.52, height: cell.height * 0.38 })
    p.text(grounds[index].name, cell.x + 22, cell.y + 26, { size: k.s.label, maxWidth: cell.width - 44 })
  })
}

/** Every fault whole, over a block of colour that says what is wrong. */
const drawWrong = (k, box, book, { items }) => {
  const columns = items.length > 4 ? Math.ceil(items.length / 2) : Math.max(2, items.length)
  cells(box, items.length, { gap: 0, columns }).forEach((cell, index) => {
    const scale = Math.min(cell.width / MISUSE_TILE.width, (cell.height - 34) / MISUSE_TILE.height)
    const size = { width: MISUSE_TILE.width * scale, height: MISUSE_TILE.height * scale }
    const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('wrong') })
    if (tile) k.group({ x: cell.x, y: cell.y, scale }, (inner) => inner.raw(tile.art))
    const block = { x: cell.x, y: cell.y + size.height, width: size.width, height: cell.height - size.height }
    const row = Math.floor(index / columns)
    const p = k.panel(block, (index + row) % 2 ? besideOf(k) : 'primary', { radius: 0 })
    const text = Math.min(k.s.lead, block.height * 0.3)
    p.para(MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`, block.x + 18, block.y + text * 0.9, block.width - 32, { size: text, font: 'strong', line: 1.2, min: 7.5, maxHeight: block.height - text * 1.3 })
  })
}

/** Each colour as a numbered block; the first group is larger, the shades fill the last corner. */
const drawNumbers = (k, box, book, { items, page, part }) => {
  const all = page.section.items
  const lead = items.filter((entry) => entry.group === items[0].group).length
  const top = Math.min(Math.max(lead, 2), 4, items.length)
  const rest = items.length - top
  const ramps = book.palette.filter((entry) => entry.chroma > 0.12).slice(0, 6)
  const tile = part === 1 && ramps.length ? 1 : 0
  const high = rest + tile ? box.height * 0.555 : box.height
  const low = box.width / (rest + 2 * tile || 1)
  items.forEach((entry, index) => {
    const upper = index < top
    const cell = upper ? { x: box.x + index * box.width / top, y: box.y, width: box.width / top, height: high } : { x: box.x + (index - top) * low, y: box.y + high, width: low, height: box.height - high }
    const p = k.panel(cell, entry.hex, { radius: 0 })
    const x = cell.x + Math.min(22, cell.width * 0.12)
    const width = cell.x + cell.width - x - 8
    const values = [entry.name, `RGB ${entry.rgb.split(' ').join('/')}`, `HEX ${entry.hex}`, `${entry.cmyk}${entry.converted ? ' *' : ''}`, entry.pantone && `Pantone ${entry.pantone.replace(/^Pantone\s+/i, '')}`].filter(Boolean)
    values.forEach((value, line) => p.text(value, x, cell.y + 26 + line * 11.5, { size: k.s.label * 0.94, maxWidth: width, min: 6 }))
    const size = Math.min(112, cell.width * 0.6, cell.height * 0.4)
    p.text(two(all.indexOf(entry) + 1), x - size * 0.03, cell.y + 26 + values.length * 11.5 + size * 0.84, { size, font: 'title', colour: largeOn(k, p.ground), min: 24 })
    if (cell.height > 250) sign(p, x, cell.y + cell.height - 46, 24)
  })
  if (!tile) return
  const corner = { x: box.x + rest * low, y: box.y + high, width: 2 * low, height: box.height - high }
  ramps.forEach((entry, row) => {
    const set = k.shades(entry.hex)
    const [w, h] = [corner.width / set.length, corner.height / ramps.length]
    set.forEach((shade, column) => k.rect(corner.x + corner.width - (column + 1) * w, corner.y + row * h, w + 0.5, h + 0.5, { fill: shade.hex }))
  })
}

const drawPairs = (k, box, book, { items }) => {
  cells(box, items.length, { gap: 0, aspect: 1.2 }).forEach((cell, index) => {
    const { ground, name, texts } = items[index]
    const p = k.panel(cell, ground, { radius: 0 })
    const [first, ...others] = texts.slice(0, 5)
    const pad = Math.min(28, cell.width * 0.1)
    p.text(`On ${name}`, cell.x + pad, cell.y + 28, { size: k.s.label, maxWidth: cell.width - 2 * pad })
    p.para(first.textName, cell.x + pad, cell.y + 42, cell.width - 2 * pad, { size: Math.min(48, cell.width * 0.17), font: 'title', line: 1, colour: first.ratio >= 3 ? first.text : p.ink, min: 24, maxHeight: cell.height * 0.45 })
    const size = Math.min(k.s.lead, cell.height * 0.09)
    ;[first, ...others].forEach((pair, row, list) => p.text(`${pair.textName} ${pair.ratio.toFixed(1)}`, cell.x + pad, cell.y + cell.height - 16 - (list.length - 1 - row) * size * 1.35, { size, font: 'strong', colour: pair.ratio >= 4.5 ? pair.text : p.ink, maxWidth: cell.width - 2 * pad }))
  })
}

/** Weights down the left; sizes run down the slope of a colour that fills the other corner. */
const drawSlope = (k, box, book, { items }) => {
  const edge = (y) => box.x + box.width * (0.88 - 0.6 * (y - box.y) / box.height)
  const [bottom, right] = [box.y + box.height, box.x + box.width]
  const ground = hexes(k, ['primary', ...hues(k)]).at(-1)
  k.path(`M${n(edge(box.y))} ${n(box.y)}H${n(right)}V${n(bottom)}H${n(edge(bottom))}Z`, { fill: ground })
  const p = k.on(ground)
  const pad = Math.min(M, box.width * 0.04)
  const weights = items.flatMap((face) => [...face.weights].reverse().map((weight) => ({ ...weight, family: face.family }))).slice(0, 9)
  const each = Math.min(48, box.height * 0.74 / weights.length)
  weights.forEach((weight, index) => {
    const y = box.y + pad + (index + 0.8) * each
    k.text(`${weight.family} ${weight.name}`, box.x + pad, y, { size: each * 0.82, font: weight.role, maxWidth: edge(y + 6) - box.x - pad - 14 })
  })
  const levels = levelsOf(book).filter((level) => level.size).sort((a, b) => b.size - a.size).slice(0, 4)
  let y = bottom - pad
  for (const [index, level] of [...levels].reverse().entries()) {
    const size = Math.min(44, box.height * 0.09) * (0.44 + 0.56 * index / Math.max(1, levels.length - 1))
    const x = edge(y - size) + 26
    p.text(`${level.label} ${level.size}pt`, x, y, { size, font: level.font, maxWidth: right - x - pad * 0.6, colour: size >= 24 ? largeOn(k, p.ground) : p.ink })
    y -= size * 1.3
  }
  if (box.height > 400) sign(k, box.x + pad, bottom - pad * 0.7 - 26, 26)
}

/** Every level set on one poster, over the slanted band, with its details in the margin. */
const drawHeadline = (k, box, book, { items }) => {
  k.path(slantedBand(box), { fill: bandOf(k) })
  const pad = Math.min(M, box.width * 0.04)
  const left = box.width * 0.2
  const biggest = Math.max(...items.map((item) => item.size ?? 12))
  const width = box.width - left - pad
  const styleOf = (item) => ({ font: item.font, caps: item.caps, tracking: item.tracking ?? 0, line: 1.06 })
  const heights = (scale) => items.map((item) => { const size = Math.max(k.s.body, Math.min(96, box.height * 0.18) * Math.pow((item.size ?? 12) / biggest, 0.75) * scale); const height = k.para(item.sample ?? item.label, 0, 0, width, { ...styleOf(item), size, dry: true }).height; return { size, height: Math.max(height, k.s.small * 3) + 18 } })
  let scale = 1
  while (scale > 0.3 && heights(scale).reduce((sum, row) => sum + row.height, 0) > box.height - pad) scale *= 0.94
  let y = box.y + pad * 0.6
  heights(scale).forEach(({ size, height }, index) => {
    const item = items[index]
    const details = item.size && `${item.size} pt${item.line && item.line < 4 ? ` / ${item.line}` : ''}`
    k.para([`**${item.label}**`, k.faceName(item.font), details].filter(Boolean), box.x + pad, y + 2, left - pad - 16, { size: k.s.small, line: 1.25, gap: 0.05, min: 7.5, maxHeight: height - 6 })
    k.para(item.sample ?? item.label, box.x + left, y, width, { ...styleOf(item), size })
    y += height
  })
}

/** Two framed posters on a wall: the characters of a face on each. */
const drawFramed = (k, box, book, { items }) => {
  const ROWS = [['&', '123456'], ['789', '@?!'], ['(ABC)', '#%'], ['', 'DEFGHIJKLM'], ['NOPQRSTU', ''], ['VWXYZ', '/:;'], ['', 'abcdefghijklm'], ['nopqrstuvwxyz', '']]
  const h = box.height * 0.88
  const w = Math.min(h * 0.8, box.width * 0.44)
  const gap = Math.min(70, box.width - items.length * w)
  const start = box.x + (box.width - items.length * w - (items.length - 1) * gap) / 2
  items.forEach((item, index) => {
    const frame = { x: start + index * (w + gap), y: box.y + (box.height - h) / 2, width: w, height: h }
    k.rect(frame.x - 7, frame.y + 8, w + 4, h + 4, { fill: '#000000', opacity: 0.16 })
    k.rect(frame.x, frame.y, w, h, { fill: '#111111' })
    const sheet = inset(frame, 7)
    const p = k.panel(sheet, index % 2 ? 'primary' : besideOf(k), { radius: 0 })
    const pad = sheet.width * 0.06
    sign(p, sheet.x + pad, sheet.y + pad, 24)
    p.text(`${item.family} ${item.name}`, sheet.x + sheet.width - pad, sheet.y + pad + 14, { size: k.s.label, anchor: 'end', maxWidth: sheet.width * 0.5 })
    const top = sheet.y + pad + 40
    const each = (sheet.y + sheet.height - pad - top) / ROWS.length
    const size = Math.min(each * 0.86, sheet.width * 0.105)
    ROWS.forEach(([start, end], row) => {
      const base = top + (row + 0.8) * each
      const accent = k.contrast(k.c('primary'), p.ground) >= 3 ? 'primary' : p.ink
      if (start) p.text(start, sheet.x + pad, base, { size, font: item.role, colour: row === 0 ? accent : p.ink, maxWidth: sheet.width - 2 * pad })
      if (end) p.text(end, sheet.x + sheet.width - pad, base, { size, font: item.role, anchor: 'end', maxWidth: sheet.width - 2 * pad })
    })
  })
}

/** Posters whose columns and rows show through, every field crossed. */
const drawGrids = (k, box, book, { items }) => {
  const caption = 40
  const height = box.height - caption
  const scaleOf = (grid, h) => h / grid.height
  const gap = 34
  const natural = items.reduce((sum, grid) => sum + grid.width * scaleOf(grid, height), 0)
  const h = height * Math.min(1, (box.width - gap * (items.length - 1)) / natural)
  let x = box.x
  items.forEach((grid, index) => {
    const scale = scaleOf(grid, h)
    const sheet = { x, y: box.y, width: grid.width * scale, height: h }
    const p = k.panel(sheet, 'reverse', { radius: 0 })
    k.path(slantedBand(sheet), { fill: bandOf(p, index) })
    const [margin, gutter] = [grid.margin * scale, grid.gutter * scale]
    const live = inset(sheet, margin)
    const w = (live.width - gutter * (grid.columns - 1)) / grid.columns
    // One row means the grid has columns only: they are crossed in squares.
    const rows = grid.rows > 1 ? grid.rows : Math.max(1, Math.round(live.height / Math.max(w, 24)))
    const deep = (live.height - gutter * (rows - 1)) / rows
    let d = ''
    for (let row = 0; row < rows; row++) for (let column = 0; column < grid.columns; column++) { const [cx, cy] = [live.x + column * (w + gutter), live.y + row * (deep + gutter)]; d += `M${n(cx)} ${n(cy)}h${n(w)}v${n(deep)}h${n(-w)}zl${n(w)} ${n(deep)}m0 ${n(-deep)}l${n(-w)} ${n(deep)}` }
    p.path(d, { stroke: p.ink, width: 0.5 })
    const size = p.logoSize({ width: live.width * 0.36, height: live.height * 0.12 })
    const place = grid.logo ?? 'top-right'
    // A grid that runs to the edges keeps the logo one field in.
    const edge = margin ? live : inset(live, w)
    p.logo({ x: place.endsWith('left') ? edge.x : edge.x + edge.width - size.width, y: place.startsWith('bottom') ? edge.y + edge.height - size.height : edge.y, ...size })
    const room = Math.max(sheet.width, Math.min(170, box.x + box.width - x))
    k.text(grid.label, x, box.y + h + 18, { size: k.s.body, font: 'strong', maxWidth: Math.min(room, sheet.width) })
    k.text(`${grid.columns} × ${rows}, margin ${Math.round(grid.margin * 10) / 10}`, x, box.y + h + 34, { size: k.s.small, colour: k.muted, maxWidth: sheet.width })
    x += sheet.width + gap
  })
}

const postersIn = (box, count, { gap = 44, aspect = 0.717 } = {}) => {
  const h = Math.min(box.height, (box.width - gap * (count - 1)) / count / aspect)
  const w = h * aspect
  const start = box.x + (box.width - count * w - (count - 1) * gap) / 2
  return Array.from({ length: count }, (_, index) => ({ x: start + index * (w + gap), y: box.y + (box.height - h) / 2, width: w, height: h }))
}
/** Grounds for four posters: the lead, a light one, another colour, and the light one again. */
const posterGrounds = (k) => {
  const [lead, ...others] = coats(k).filter((hex) => hex !== k.ground.toUpperCase())
  const light = hexes(k, ['paper', 'light', 'reverse']).find((hex) => hex !== k.ground.toUpperCase() && hex !== lead) ?? lead
  const last = hexes(k, hues(k)).filter((hex) => hex !== lead).at(-1)
  return [lead, light, last ?? others.find((hex) => hex !== light) ?? lead, light]
}
const balanced = (line) => {
  const list = line.split(/\s+/)
  let best = [line]
  for (let cut = 1; cut < list.length; cut++) { const pair = [list.slice(0, cut).join(' '), list.slice(cut).join(' ')]; if (Math.max(...pair.map((part) => part.length)) < Math.max(...best.map((part) => part.length))) best = pair }
  return best
}
/** One line in capitals, running across a row of posters that change its colour. */
const drawAcross = (k, box, line) => {
  const posters = postersIn(box, 4, { gap: 24 })
  const grounds = posterGrounds(k)
  const x = posters[0].x + 12
  const right = posters[3].x + posters[3].width - 10
  const lines = balanced(line.toUpperCase())
  const size = Math.min(posters[0].height * 0.42, 100 * (right - x) / Math.max(...lines.map((part) => k.measure(part, { size: 100, font: 'title' }))))
  posters.forEach((poster, index) => {
    const ground = grounds[index]
    const p = k.panel(poster, ground, { radius: 0 })
    const colour = index % 2 ? strongOn(k, ground) : largeOn(k, ground)
    p.group({ clip: poster }, (inner) => lines.forEach((part, row) => inner.text(part, x, poster.y + poster.height - 8 - (lines.length - 1 - row) * size * 0.96, { size, font: 'title', colour, decor: true })))
    if (index % 2 === 0) sign(p, poster.x + poster.width * 0.24, poster.y + 18, poster.height * 0.1, { align: 'center' })
  })
}
/** The same line on four posters: upright, flush, turned and small, each time with the symbol cropped. */
const drawFour = (k, box, line) => {
  const grounds = posterGrounds(k)
  postersIn(box, 4).forEach((poster, index) => {
    const { x, y, width: w, height: h } = poster
    const ground = grounds[index]
    const p = k.panel(poster, ground, { radius: 0 })
    const tone = strongOn(k, ground)
    const large = k.contrast('#FFFFFF', ground) >= 4.5 ? '#FFFFFF' : p.ink
    p.group({ clip: poster }, (inner) => {
      if (index === 0) {
        inner.symbol({ x: x - w * 0.3, y: y + h * 0.36, width: w * 0.9, height: w * 0.9 }, { colour: p.ink })
        inner.group({ x: x + w * 0.66, y: y + h * 0.97, rotate: -90 }, (turned) => turned.para(line.toUpperCase(), 0, 0, h * 0.84, { size: w * 0.17, font: 'title', line: 1, colour: large, maxHeight: w * 0.34, min: 8 }))
      }
      if (index === 1) inner.symbol({ x: x - w * 0.1, y: y + h * 0.4, width: w * 1.2, height: w * 1.2 }, { colour: tone })
      if (index === 2) {
        inner.symbol({ x: x + w * 0.05, y: y + h * 0.3, width: w * 0.9, height: w * 0.9 }, { colour: k.mix(ground, p.ink, 0.35) })
        inner.group({ x: x + w * 0.02, y: y + h * 0.8, rotate: -48 }, (turned) => turned.para(line.toUpperCase(), 0, 0, w * 1.24, { size: w * 0.17, font: 'title', line: 1, colour: large, maxHeight: w * 0.52, min: 8 }))
      }
      if (index === 3) inner.symbol({ x: x + w * 0.12, y: y + h * 0.24, width: w * 0.76, height: w * 0.76 }, { colour: p.ink })
    })
    if (index === 1) p.para(line, x + w * 0.07, y + h * 0.07, w * 0.5, { size: w * 0.088, font: 'title', line: 1.05, maxHeight: h * 0.24, min: 8 })
    if (index === 3) p.para(line, x + w * 0.08, y + h * 0.84, w * 0.84, { size: w * 0.07, font: 'title', anchor: 'middle', line: 1.1, maxHeight: h * 0.13, min: 7 })
    sign(p, index === 1 ? x + w * 0.93 - h * 0.3 : x + w * 0.07, y + h * 0.07, h * 0.06, index === 1 ? { align: 'end' } : {})
  })
}
const drawCampaign = (k, box, book, { items, part }) => {
  const line = String(items[0])
  if (part % 2) drawFour(k, box, line)
  else drawAcross(k, box, line)
}

/** The brand's patterns and crops of its symbol, as a row or two of posters. */
const drawWall = (k, box, book) => {
  const grounds = coats(k)
  const patterns = book.patterns.slice(0, 5)
  const count = patterns.length > 1 ? 8 : 4
  const rows = count / 4
  const gap = 26
  const posters = Array.from({ length: rows }, (_, row) => postersIn({ ...box, y: box.y + row * (box.height + gap) / rows, height: (box.height - gap * (rows - 1)) / rows }, 4)).flat()
  posters.forEach((poster, index) => {
    const { x, y, width: w, height: h } = poster
    const pattern = patterns[index]
    if (pattern) {
      const p = k.panel(poster, 'paper', { radius: 0 })
      k.pattern({ x, y: y + h * 0.2, width: w, height: h * 0.8 }, { index, radius: 0 })
      sign(p, x + w * 0.08, y + h * 0.065, h * 0.075)
      return
    }
    const p = k.panel(poster, pick(grounds, index), { radius: 0 })
    const crop = index % 2 ? { x: x - w * 0.35, y: y + h * 0.28, width: w * 1.5, height: w * 1.5 } : { x: x + w * 0.1, y: y + h * 0.3, width: w * 0.8, height: w * 0.8 }
    p.group({ clip: poster }, (inner) => inner.symbol(crop))
    sign(p, x + w * 0.08, y + h * 0.065, h * 0.075)
  })
}

/** Numbered keyframes with what happens under each. */
const drawKeyframes = (k, box, book, { items }) => {
  const count = Math.max(items.length, 6)
  const line = book.about.tagline ?? book.name
  const grounds = coats(k).filter((hex) => hex !== k.ground.toUpperCase())
  const columns = count > 6 ? Math.ceil(count / 2) : 6
  const rows = Math.ceil(count / columns)
  const each = Math.min(box.height / rows, 230)
  const top = box.y + (box.height - rows * each) / 2
  cells({ ...box, y: top, height: rows * each }, count, { columns, gap: 24, rowGap: 0 }).forEach((cell, index) => {
    const side = Math.min(cell.width, cell.height * 0.6)
    k.text(`${index + 1}.`, cell.x, cell.y + 15, { size: k.s.lead })
    const at = { x: cell.x, y: cell.y + 26, width: side, height: side }
    const p = k.panel(at, pick(grounds, index), { radius: 0 })
    p.group({ clip: at }, (inner) => {
      if (index % 3 === 0) { const grown = side * (0.42 + index * 0.12); inner.symbol({ x: at.x + (side - grown) / 2, y: at.y + (side - grown) / 2, width: grown, height: grown }) }
      if (index % 3 === 1) inner.para(line, at.x + side * 0.1, at.y + side * 0.14, side * 0.8, { size: side * 0.17, font: 'title', line: 1.02, min: 8, maxHeight: side * 0.76 })
      if (index % 3 === 2) { crossedSquares(inner, at, side / 6, { stroke: k.mix(p.ground, p.ink, 0.5) }); inner.logo(inset(at, side * 0.16, side * 0.3)) }
    })
    const item = items[index]
    if (item) k.para([`**${item.title}**`, item.text].filter(Boolean), cell.x, at.y + side + 12, cell.width, { size: k.s.small, line: 1.32, gap: 0.15, min: 7.5, maxHeight: cell.y + cell.height - at.y - side - 14 })
  })
}

/** Rows filled to the same width, whatever the shape of each piece. */
const drawShow = (k, box, book, { items }) => {
  const gap = 30
  const caption = 26
  const rows = items.length > 4 ? [items.slice(0, Math.ceil(items.length / 2)), items.slice(Math.ceil(items.length / 2))] : [items]
  const room = (box.height - gap * 0.4 * (rows.length - 1)) / rows.length - caption
  const heights = rows.map((row) => Math.min(room, 330, (box.width - gap * (row.length - 1)) / row.reduce((sum, item) => sum + item.width / item.height, 0)))
  let y = box.y + (box.height - heights.reduce((sum, height) => sum + height + caption, 0) - gap * 0.4 * (rows.length - 1)) / 2
  rows.forEach((row, index) => {
    const h = heights[index]
    let x = box.x + (box.width - row.reduce((sum, item) => sum + h * item.width / item.height, 0) - gap * (row.length - 1)) / 2
    for (const item of row) {
      const w = h * item.width / item.height
      k.nested(`templates/${item.id}`, { x, y, width: w, height: h }, { frame: false })
      k.para(item.label ?? item.id, x, y + h + 7, Math.max(w, 60), { size: k.s.small, line: 1.1, min: 6, maxHeight: caption - 5 })
      x += w + gap
    }
    y += h + caption + gap * 0.4
  })
}

/** Tall cards for a phone: a line at the top, a picture under it. */
const drawCards = (k, box, book, { items }) => {
  const grounds = coats(k).filter((hex) => hex !== k.ground.toUpperCase())
  postersIn(box, items.length, { gap: 28, aspect: items.length > 3 ? 0.62 : 0.72 }).forEach((card, index) => {
    const { x, y, width: w, height: h } = card
    const p = k.panel(card, pick(grounds, index), { radius: 0 })
    const item = items[index]
    const pad = w * 0.08
    const cut = item.title ? 0.4 : 0.14
    if (item.title) {
      const head = p.para(item.title, x + pad, y + pad, w - 2 * pad, { size: Math.min(24, w * 0.12), font: 'title', line: 1.05, min: 10, maxHeight: h * 0.13 })
      p.para(item.text, x + pad, head.bottom + 8, w - 2 * pad, { size: k.s.body, line: 1.3, min: 7.5, maxHeight: y + h * cut - head.bottom - 14 })
    }
    k.photo({ x: x + pad, y: y + h * cut, width: w - 2 * pad, height: h * (0.86 - cut) }, { index, radius: 0 })
    sign(p, x + pad, y + h * 0.9, h * 0.055)
  })
}

/** Three shirts: a small logo on the chest, the symbol large and cropped at the hem. */
const drawShirts = (k, box) => {
  const SHIRT = 'M72 6C82 20 118 20 128 6L160 18C176 26 186 60 194 88L164 98L156 78V226Q100 234 44 226V78L36 98L6 88C14 60 24 26 40 18Z'
  const grounds = hexes(k, ['reverse', 'paper', 'primary', stageOf(k), 'light']).slice(0, 3)
  const scale = Math.min(box.height / 260, (box.width - 60) / 3 / 200)
  const w = 200 * scale
  const gap = Math.min(60, (box.width - 3 * w) / 2)
  grounds.forEach((ground, index) => {
    k.group({ x: box.x + (box.width - 3 * w - 2 * gap) / 2 + index * (w + gap), y: box.y + (box.height - 236 * scale) / 2, scale }, (outer) => {
      outer.path(SHIRT, { fill: ground, stroke: k.contrast(ground, k.ground) < 1.3 ? k.muted : null, width: 0.8 })
      const p = outer.on(ground)
      p.path('M72 6C82 24 118 24 128 6', { stroke: k.mix(ground, p.ink, 0.3), width: 1.6 })
      p.path('M44 78L46 44M156 78L154 44', { stroke: k.mix(ground, p.ink, 0.2) })
      p.group({ clipPath: 'M45 60H155V226Q100 234 45 226Z' }, (inner) => inner.symbol({ x: 38, y: 112, width: 108, height: 108 }))
      p.logo({ x: 108, y: 52, width: 40, height: 16 }, { align: 'end' })
    })
  })
}

// Where each section stands. "edge" fills the page under the strip; "stage" is a dark page; the rest
// are on the page colour with a margin and the logo at the foot.
const EDGE = new Set(['strategy', 'values', 'personality', 'voice', 'words', 'naming', 'type-use', 'image-rules', 'logo', 'versions', 'app-icon', 'logo-colour', 'misuse', 'palette', 'pairs', 'typefaces', 'hierarchy'])
const STAGE = new Set(['messages', 'device', 'motion', 'applications', 'photography'])

export default {
  id: 'poster-blocks',
  label: 'Poster blocks',
  description: 'Flat blocks of colour that meet at the edges, posters in rows on a dark stage, and headlines over a slanted band.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 58, title: 46, heading: 24, lead: 16, body: 12.5, small: 11, label: 9.5 },
    ground: 'paper',
    radius: 0
  },
  figures: {
    strategy: 'poster-blocks-statements', values: 'poster-blocks-values', personality: 'poster-blocks-traits', voice: 'poster-blocks-voice', messages: 'poster-blocks-campaign', words: 'poster-blocks-words', naming: 'poster-blocks-naming',
    logo: 'poster-blocks-grounds', versions: 'poster-blocks-versions', 'logo-colour': 'poster-blocks-mosaic', 'app-icon': 'poster-blocks-app-icons', misuse: 'poster-blocks-wrong',
    palette: 'poster-blocks-numbers', pairs: 'poster-blocks-pairs', typefaces: 'poster-blocks-slope', hierarchy: 'poster-blocks-headline', characters: 'poster-blocks-framed', 'type-use': 'poster-blocks-type-rules',
    grid: 'poster-blocks-crossed', device: 'poster-blocks-wall', photography: 'poster-blocks-cards', 'image-rules': 'poster-blocks-image-rules', motion: 'poster-blocks-keyframes', applications: 'poster-blocks-show', 'in-use': 'poster-blocks-shirts'
  },
  own: {
    strategy: { 'poster-blocks-statements': { label: 'Numbered blocks', capacity: 4, draw: drawColumns() } },
    values: { 'poster-blocks-values': { label: 'Numbered blocks', capacity: 5, draw: drawColumns() } },
    personality: { 'poster-blocks-traits': { label: 'Numbered blocks', capacity: 5, draw: drawColumns() } },
    voice: { 'poster-blocks-voice': { label: 'Numbered blocks with examples', capacity: 4, draw: (k, box, book, options) => (options.items.length ? drawColumns(true)(k, box, book, options) : drawGrounds(k, box, book)) } },
    messages: { 'poster-blocks-campaign': { label: 'A campaign of four posters', capacity: 1, draw: drawCampaign } },
    words: { 'poster-blocks-words': { label: 'Two halves', draw: drawHalves((book) => ({ do: book.guidance.voice.use, dont: book.guidance.voice.avoid }), ['Say', 'Don’t say']) } },
    naming: { 'poster-blocks-naming': { label: 'Two halves', draw: drawHalves((book) => book.guidance.naming) } },
    'type-use': { 'poster-blocks-type-rules': { label: 'Two halves', draw: drawHalves((book) => book.guidance.type) } },
    'image-rules': { 'poster-blocks-image-rules': { label: 'Two halves', draw: drawHalves((book) => book.imagery) } },
    logo: { 'poster-blocks-grounds': { label: 'Large, then on three blocks', draw: drawGrounds } },
    versions: { 'poster-blocks-versions': { label: 'Two columns under bars', capacity: 8, draw: drawVersions } },
    'logo-colour': { 'poster-blocks-mosaic': { label: 'Blocks edge to edge', draw: drawMosaic } },
    'app-icon': { 'poster-blocks-app-icons': { label: 'Dark and lead, in a dock', draw: drawAppIcons } },
    misuse: { 'poster-blocks-wrong': { label: 'Tiles edge to edge', capacity: 8, draw: drawWrong } },
    palette: { 'poster-blocks-numbers': { label: 'Numbered blocks and shades', capacity: 9, draw: drawNumbers } },
    pairs: { 'poster-blocks-pairs': { label: 'Blocks edge to edge', capacity: 8, draw: drawPairs } },
    typefaces: { 'poster-blocks-slope': { label: 'Weights and sizes on a slope', capacity: 3, draw: drawSlope } },
    hierarchy: { 'poster-blocks-headline': { label: 'Levels over a slanted band', capacity: 7, draw: drawHeadline } },
    characters: { 'poster-blocks-framed': { label: 'Framed character posters', capacity: 2, draw: drawFramed } },
    grid: { 'poster-blocks-crossed': { label: 'Posters with crossed fields', capacity: 3, draw: drawGrids } },
    device: { 'poster-blocks-wall': { label: 'A wall of posters', draw: drawWall } },
    photography: { 'poster-blocks-cards': { label: 'Tall cards', capacity: 4, draw: drawCards } },
    motion: { 'poster-blocks-keyframes': { label: 'Storyboard', capacity: 12, draw: drawKeyframes } },
    applications: { 'poster-blocks-show': { label: 'Pieces in rows', capacity: 6, draw: drawShow } },
    'in-use': { 'poster-blocks-shirts': { label: 'Three shirts', draw: drawShirts } }
  },
  cover: (k, page) => {
    const { title, edition, date } = page.book
    sign(k, 50, 57, 46)
    triangles(k, { x: 0, y: 400, width: W, height: 200 }, 100, 'primary')
    const head = k.para(title, 100, 236, W - 200, { size: k.s.cover, font: 'title', line: 1.05, anchor: 'middle', maxHeight: 124, min: 28 })
    k.text([edition, date].filter(Boolean).join('  /  '), W / 2, head.bottom + 22, { size: k.s.body, anchor: 'middle', maxWidth: 600 })
  },
  contents: (k, page) => {
    const chapters = page.contents
    const grounds = coats(k)
    const upper = chapters.length > 4 ? Math.floor(chapters.length / 2) : chapters.length
    const high = chapters.length > 4 ? 330 : H
    chapters.forEach((chapter, index) => {
      const top = index < upper
      const across = top ? upper : chapters.length - upper
      const cell = { x: (top ? index : index - upper) * W / across, y: top ? 0 : high, width: W / across, height: top ? high : H - high }
      const p = k.panel(cell, pick(grounds, index), { radius: 0 })
      const x = cell.x + 18
      const width = cell.width - 30
      k.on(p.ground).text(two(chapter.number), x - 2, cell.y + 74, { size: 72, font: 'title', colour: largeOn(k, p.ground) })
      p.text(chapter.label, x, cell.y + 104, { size: k.s.lead, font: 'strong', maxWidth: width - 24 })
      p.text(String(chapter.page), cell.x + cell.width - 12, cell.y + 104, { size: k.s.small, font: 'strong', anchor: 'end' })
      const step = Math.min(15, (cell.height - 122) / chapter.sections.length)
      chapter.sections.forEach((section, row) => {
        const y = cell.y + 122 + row * step
        const size = Math.min(k.s.small, step * 0.82)
        p.text(section.label, x, y, { size, maxWidth: width - 24, min: 6 })
        p.text(String(section.page), cell.x + cell.width - 12, y, { size, anchor: 'end' })
      })
    })
  },
  chapter: (k, page) => {
    const { chapter, book } = page
    k.path(slantedBand(PAGE), { fill: bandOf(k, chapter.number - 1) })
    if (chapter.number % 2 === 0) crossedSquares(k, { x: 300, y: 0, width: W - 300, height: H }, 50, { opacity: 0.45 })
    k.para([book.title, book.edition], 50, 50, 190, { size: 13.5, font: 'strong', line: 1.2, gap: 0.05, maxHeight: 66 })
    k.on(bandOf(k, chapter.number - 1)).logo({ x: 790, y: 44, width: 160, height: 62 }, { align: 'end', valign: 'top' })
    k.para(chapter.label, 244, 150, 716, { size: 122, font: 'title', line: 1.12, min: 48, maxHeight: 272 })
    k.para(`${chapter.sections.map((section) => section.label).join(', ')}.`, 50, 452, 232, { size: k.s.body, line: 1.3, maxHeight: 112 })
    const number = k.text(two(chapter.number), 940, 524, { size: 122, font: 'title', anchor: 'end' })
    k.rule(312, 476, number.x - 36, 476, { stroke: k.ink, width: 1.2 })
  },
  section: (k, page) => {
    const { id } = page.section
    const p = STAGE.has(id) ? k.panel(PAGE, stageOf(k), { radius: 0 }) : k
    const top = header(p, page) + 20
    if (EDGE.has(id)) {
      page.figure({ x: 0, y: top, width: W, height: H - top }, { k: p })
      return
    }
    if (STAGE.has(id)) {
      page.figure({ x: 50, y: top + 14, width: W - 100, height: H - top - 54 }, { k: p })
      return
    }
    page.figure({ x: WORDS, y: top + 8, width: W - WORDS - M, height: 556 - top - 8 })
    sign(k, M, 536, 28)
  },
  closing: (k, page) => {
    const p = k.panel(PAGE, stageOf(k), { radius: 0 })
    drawAcross(p, { x: 50, y: 130, width: W - 100, height: 340 }, page.book.about.tagline ?? page.book.name)
    const { url, email } = page.book.about.contact
    p.text(url?.replace(/^https?:\/\/|\/$/g, '') ?? email ?? page.book.name, W / 2, 556, { size: k.s.body, anchor: 'middle', maxWidth: 600 })
  }
}
