// A drawing board: a field of large squares behind everything, and very thin titles on it. Section
// pages are white, with a narrow column of words on the left, notes on the right, and the drawing
// between them on pale panels. Ticks and bars mark what to do and what not to do.

import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells, inset } from '../kit.js'
import { colourSpecs } from '../sections/shared.js'

const W = 1152
const H = 648
const M = 54
const SQUARE = 36
const FIELD = { x: SQUARE, y: SQUARE, width: W - 2 * SQUARE, height: H - 2 * SQUARE }
const COLUMN = 158
const NOTES = 940
const EDGE = W - M

const squares = (k, stroke) => {
  for (let x = 2 * SQUARE; x < W - SQUARE; x += SQUARE) k.rule(x, FIELD.y, x, FIELD.y + FIELD.height, { stroke, width: 2 })
  for (let y = 2 * SQUARE; y < H - SQUARE; y += SQUARE) k.rule(FIELD.x, y, FIELD.x + FIELD.width, y, { stroke, width: 2 })
}
const board = (k) => {
  const p = k.panel(FIELD, 'primary', { radius: 0 })
  squares(p, p.mix(p.ink, p.ground, 0.93))
  return p
}
const card = (k, box) => k.panel(box, 'light', { radius: 0, stroke: 'none' })

// Ticks and bars, pale on their ground: small beside a line, or large across a sample.
const tick = (k, x, y, size, opacity) => k.path(`M${x} ${y + size * 0.55}L${x + size * 0.36} ${y + size * 0.88}L${x + size * 1.1} ${y + size * 0.08}`, { stroke: opacity ? '#1A7F4B' : k.mix('#1A7F4B', k.ground, 0.55), width: size * 0.11, opacity })
const bar = (k, x, y, size, opacity) => {
  const r = size * 0.44
  const [cx, cy, d] = [x + size / 2, y + size / 2, r * Math.SQRT1_2]
  k.path(`M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}ZM${cx - d} ${cy - d}L${cx + d} ${cy + d}`, { stroke: opacity ? '#D92D20' : k.mix('#D92D20', k.ground, 0.45), width: size * 0.12, opacity })
}

// ---- Figures --------------------------------------------------------------------------------------

/** Logos in rows on pale panels, two rows to a panel, each named beneath. */
const panels = { label: 'Pale panels', capacity: 16, draw: (k, box, book, { items }) => {
  const columns = Math.min(4, items.length)
  const rows = Math.ceil(items.length / columns)
  const gap = k.s.body
  const count = Math.ceil(rows / 2)
  const each = Math.min((box.height - gap * (count - 1)) / rows, box.width / columns * 1.1)
  for (let index = 0; index < count; index++) {
    const inside = Math.min(2, rows - index * 2)
    const area = { x: box.x, y: box.y + index * (2 * each + gap), width: box.width, height: inside * each }
    const p = card(k, area)
    cells(inset(area, k.s.lead), inside * columns, { columns, gap: k.s.lead, rowGap: k.s.body }).forEach((cell, at) => {
      const logo = items[index * 2 * columns + at]
      if (!logo) return
      const room = { ...cell, width: cell.width * 0.94, height: Math.min(cell.height - k.s.small * 3, cell.width * 0.46) }
      const size = p.logoSize(room, { logo })
      p.logo(room, { logo, align: 'start' })
      p.para(logo.label, cell.x, room.y + (room.height + size.height) / 2 + k.s.small * 0.7, cell.width, { size: k.s.small, line: 1.2, colour: p.muted, maxHeight: k.s.small * 2.5 })
    })
  }
} }

/** The main logo large and a second version small, each pointed out by a leader line. */
const callouts = { label: 'Leader lines', draw: (k, box, book) => {
  const second = book.logos[1]
  const lead = (x, y, x2, label, text) => {
    k.rule(x, y, x2, y, { stroke: k.muted })
    const head = k.para(label, x2 + 8, y - k.s.small * 0.6, box.x + box.width - x2 - 8, { size: k.s.small, font: 'strong', line: 1.35, maxHeight: k.s.small * 3 })
    if (text) k.para(text, x2 + 8, head.bottom + 2, box.x + box.width - x2 - 8, { size: k.s.small, colour: k.muted, line: 1.4, maxHeight: k.s.small * 7 })
  }
  const use = (logo) => book.brand.signatures?.find((entry) => entry.id === logo.options.signature)?.use
  const main = k.logo({ x: box.x, y: box.y, width: box.width * 0.62, height: box.height * (second ? 0.62 : 0.8) }, { align: 'start', valign: 'top' })
  const turn = box.x + box.width * 0.72
  lead(box.x + main.width + 6, box.y + main.height * 0.3, turn, book.logo.label, use(book.logo))
  if (!second) return
  const y = box.y + main.height + k.s.lead * 2.4
  const other = k.logo({ x: box.x, y, width: box.width * 0.4, height: Math.min(box.height * 0.2, box.y + box.height - y) }, { logo: second, align: 'start', valign: 'top' })
  lead(box.x + other.width + 6, y + other.height * 0.3, turn, second.label, use(second))
} }

/** A ghost of the logo beside the real one, height lines across both, and corner blocks for the margin. */
const ghost = { label: 'Ghost and corners', draw: (k, box, book) => {
  const { ratio, measure } = book.guidance.clearSpace
  const beside = book.logo.width / book.logo.height < 1.6
  const area = { ...box, height: box.height - k.s.body * 3 }
  // In logo heights: two logos, the margins of the second, and a gap of one margin and a half.
  const wide = book.logo.width / book.logo.height
  const [across, down] = beside ? [2 * wide + 4 * ratio, 1 + 2 * ratio] : [wide + 2 * ratio, 2 + 4 * ratio]
  const h = Math.min((area.width - k.s.label * 8) / across, area.height / down)
  const [w, m] = [h * wide, h * ratio]
  const first = { x: area.x + (beside ? 0 : m), y: area.y + m, width: w, height: h }
  const real = beside ? { ...first, x: area.x + w + 3 * m } : { ...first, y: first.y + h + 2 * m }
  k.logo(first, { opacity: 0.22 })
  k.rect(first.x, first.y, w, h, { stroke: k.line })
  k.logo(real)
  const outer = { x: real.x - m, y: real.y - m, width: w + 2 * m, height: h + 2 * m }
  k.rect(outer.x, outer.y, outer.width, outer.height, { stroke: k.muted })
  const tone = k.mix(k.ink, k.ground, 0.7)
  for (const [x, y] of [[outer.x, outer.y], [real.x + w, real.y + h]]) {
    k.rect(x, y, m, m, { fill: tone })
    const size = Math.min(k.s.body, m * 0.5)
    k.on(tone).text('x', x + m / 2, y + m / 2 + size * 0.28, { size, font: 'strong', anchor: 'middle' })
  }
  const right = outer.x + outer.width + k.s.label
  for (const y of [real.y, real.y + h]) k.rule(beside ? area.x : outer.x, y, right + k.s.label * 6, y, { stroke: k.muted, dash: '1 3' })
  k.text('logo height', right, real.y + h / 2 + k.s.label * 0.3, { size: k.s.label, colour: k.muted, maxWidth: k.s.label * 6.4 })
  k.text(`x = ${measure}`, area.x, outer.y + outer.height + k.s.body * 2, { size: k.s.body, colour: k.muted, maxWidth: box.width })
} }

/** Questions as a striped table: what to ask, what a yes means, and the logo it leads to. */
const criteria = { label: 'Striped table', capacity: 7, draw: (k, box, book, { items, part, parts }) => {
  const rows = part === parts ? [...items, { question: 'None of these', yes: items.at(-1).no ?? 'Use the main logo.', logo: book.logo?.key }] : items
  const pad = k.s.small
  const [ask, yes, logo] = [0.42, 0.33, 0.25].map((share) => share * box.width)
  const head = k.s.body * 2.4
  ;[['Question', 0], ['If yes', ask], ['Logo', ask + yes]].forEach(([label, x]) => k.text(label, box.x + x + pad, box.y + k.s.body, { size: k.s.body, font: 'strong' }))
  const each = Math.min(k.s.lead * 4.4, (box.height - head) / rows.length)
  rows.forEach((row, index) => {
    const line = { x: box.x, y: box.y + head + index * each, width: box.width, height: each }
    const p = index % 2 ? k : card(k, line)
    const fit = { maxHeight: each - pad, line: 1.35 }
    const middle = (value, w) => line.y + (each - k.para(value, 0, 0, w, { ...fit, dry: true }).height) / 2
    p.para(row.question, line.x + pad, middle(row.question, ask - 2 * pad), ask - 2 * pad, fit)
    if (row.yes) p.para(row.yes, line.x + ask + pad, middle(row.yes, yes - 2 * pad), yes - 2 * pad, { ...fit, colour: p.muted })
    const found = row.logo && book.logos.find((entry) => entry.key === row.logo || entry.options.signature === row.logo)
    if (found) p.logo({ x: line.x + ask + yes + pad, y: line.y + each * 0.14, width: logo - 2 * pad, height: each * 0.72 }, { logo: found, align: 'start' })
  })
} }

/** One pale column to a point: its name, then its words, then the logo it is about, if any. */
const columnsOf = (parts) => ({ label: 'Pale columns', capacity: 4, draw: (k, box, book, { items }) => {
  const entries = items.map(parts)
  const gap = k.s.lead
  const w = Math.min(box.width * 0.34, (box.width - gap * (entries.length - 1)) / entries.length)
  const pad = Math.min(k.s.lead, w * 0.1)
  const height = box.height * (entries.some((entry) => entry.logo || entry.more?.length > 1) ? 1 : 0.6)
  entries.forEach((entry, index) => {
    const cell = { x: box.x + index * (w + gap), y: box.y, width: w, height }
    const p = card(k, cell)
    const head = p.para(entry.title, cell.x + pad, cell.y + pad, w - 2 * pad, { size: k.s.lead, font: 'heading', line: 1.25, maxHeight: box.height * 0.2 })
    const logo = entry.logo && book.logos.find((option) => option.key === entry.logo || option.options.signature === entry.logo)
    const end = cell.y + height * (logo ? 0.52 : 1) - pad
    let y = head.bottom + k.s.body
    if (entry.text) y = p.para(entry.text, cell.x + pad, y, w - 2 * pad, { maxHeight: (end - y) * (entry.more?.length ? 0.4 : 1) }).bottom + k.s.body
    if (entry.more?.length) p.para(entry.more, cell.x + pad, y, w - 2 * pad, { colour: p.muted, gap: 0.8, maxHeight: end - y })
    if (logo) p.logo({ x: cell.x + pad, y: cell.y + box.height * 0.56, width: w - 2 * pad, height: box.height * 0.36 }, { logo })
  })
} })

/** Faults, each on a pale card under a barred sign. */
const barred = { label: 'Barred cards', capacity: 8, draw: (k, box, book, { items }) => {
  const columns = Math.min(4, items.length)
  const gap = k.s.body
  const rows = Math.ceil(items.length / columns)
  const w = Math.min(box.width * 0.34, (box.width - gap * (columns - 1)) / columns)
  const pad = w * 0.07
  const tall = (w - 2 * pad) * MISUSE_TILE.height / MISUSE_TILE.width
  const h = Math.min(tall + k.s.small * 9, (box.height - gap * (rows - 1)) / rows)
  items.forEach((item, index) => {
    const cell = { x: box.x + (index % columns) * (w + gap), y: box.y + Math.floor(index / columns) * (h + gap), width: w, height: h }
    const p = card(k, cell)
    const sign = k.s.small * 2.4
    bar(p, cell.x + pad, cell.y + pad, sign)
    const x = cell.x + pad + sign * 1.25
    const head = p.para(item.label, x, cell.y + pad, cell.x + w - pad - x, { size: k.s.small, font: 'strong', line: 1.25, maxHeight: k.s.small * 2.6 })
    const room = h - 2 * pad - k.s.small * 6
    p.para(MISUSE_SENTENCES[item.id], x, head.bottom + 3, cell.x + w - pad - x, { size: k.s.small * 0.92, line: 1.3, colour: p.muted, maxHeight: h - 2 * pad - Math.min(tall, room) - (head.bottom - cell.y - pad) - 6 })
    const tile = misuseArt(k.ctx, item.id, { prefix: k.uid('fault') })
    const scale = Math.min(tall, room) / MISUSE_TILE.height
    if (tile) p.group({ x: cell.x + (w - MISUSE_TILE.width * scale) / 2, y: cell.y + h - pad - MISUSE_TILE.height * scale, scale }, (inner) => inner.raw(tile.art))
  })
} }

/** Two columns of striped lines, one ticked and one barred, each under a large sign. */
const ticked = (rulesOf) => ({ label: 'Ticked and barred lines', draw: (k, box, book) => {
  const rules = rulesOf(book)
  const sides = [['Do', rules.do ?? [], tick], ['Don’t', rules.dont ?? [], bar]].filter(([, lines]) => lines.length)
  const gap = k.s.lead * 2.4
  const w = (box.width - gap) / 2
  const most = Math.max(...sides.map(([, lines]) => lines.length))
  const head = k.s.lead * 3
  const each = Math.min(k.s.body * 6, (box.height - head) / most)
  sides.forEach(([label, lines, sign], column) => {
    const x = box.x + column * (w + gap)
    sign(k, x, box.y, k.s.lead * 1.7)
    k.text(label, x + k.s.lead * 2.6, box.y + k.s.lead * 1.3, { size: k.s.lead * 1.4, font: 'strong', caps: true })
    lines.forEach((line, row) => {
      const area = { x, y: box.y + head + row * each, width: w, height: each * 0.76 }
      const p = card(k, area)
      const size = Math.min(k.s.lead * 1.5, area.height * 0.6)
      sign(p, x + k.s.body, area.y + (area.height - size) / 2, size)
      const from = x + k.s.body * 2.2 + k.s.lead * 1.5
      const words = { line: 1.35, maxHeight: area.height - 6 }
      const height = p.para(line, from, 0, x + w - from - k.s.body, { ...words, dry: true }).height
      p.para(line, from, area.y + (area.height - height) / 2, x + w - from - k.s.body, words)
    })
  })
} })

/** Sample phrases on white tiles, with a large see-through tick or bar across each. */
const marked = { label: 'Marked samples', draw: (k, box, book) => {
  const { use, avoid } = book.guidance.voice
  const sides = [[use, tick], [avoid, bar]].map(([lines, sign]) => [lines.slice(0, 10), sign]).filter(([lines]) => lines.length)
  const gap = k.s.lead
  const w = (box.width - gap) / 2
  sides.forEach(([lines, sign], column) => {
    const columns = lines.length > 5 ? 2 : 1
    const rows = Math.ceil(lines.length / columns)
    const each = Math.min(k.s.lead * 6, (box.height - 2 * gap) / rows)
    const area = { x: box.x + column * (w + gap), y: box.y, width: w, height: rows * each + 2 * gap - k.s.small }
    const p = card(k, area)
    cells({ x: area.x + gap, y: area.y + gap, width: w - 2 * gap, height: rows * each - k.s.small }, lines.length, { columns, gap: k.s.small }).forEach((cell, index) => {
      const tile = p.panel(cell, 'paper', { radius: 0 })
      const mark = Math.min(cell.height * 0.84, cell.width * 0.5)
      sign(tile, cell.x + (cell.width - mark) / 2, cell.y + (cell.height - mark) / 2, mark, 0.3)
      const words = { size: k.s.lead, font: 'heading', anchor: 'middle', line: 1.2, maxHeight: cell.height - 10 }
      const height = tile.para(lines[index], cell.x + 12, 0, cell.width - 24, { ...words, dry: true }).height
      tile.para(lines[index], cell.x + 12, cell.y + (cell.height - height) / 2, cell.width - 24, words)
    })
  })
} }

/** Large light statements set down unevenly over the board, every other one in the accent. */
const scattered = { label: 'Scattered statements', capacity: 4, draw: (k, box, book, { items }) => {
  const each = Math.min(box.height / items.length, box.height * 0.36)
  const w = box.width * 0.56
  items.forEach((item, index) => k.para(item, box.x + box.width * [0, 0.42, 0.05, 0.34][index % 4], box.y + index * each, w, { size: k.s.heading, font: 'heading', line: 1.28, colour: index % 2 ? k.muted : k.accentOn(4.5), maxHeight: each * 0.86 }))
} }

/** Colours as squares that fall on the board's own grid, three squares wide. */
const chips = { label: 'Squares on the grid', capacity: 12, draw: (k, box, book, { items }) => {
  const [x0, y0] = [Math.ceil(box.x / SQUARE) * SQUARE, Math.ceil(box.y / SQUARE) * SQUARE]
  const across = Math.max(2, Math.floor((box.x + box.width - x0 + SQUARE) / (4 * SQUARE)))
  const rows = Math.ceil(items.length / across)
  const step = Math.min(6 * SQUARE, (box.y + box.height - y0) / rows)
  const side = Math.min(3 * SQUARE, step - k.s.label * 7)
  items.forEach((entry, index) => {
    const [x, y] = [x0 + (index % across) * 4 * SQUARE, y0 + Math.floor(index / across) * step]
    k.panel({ x, y, width: 3 * SQUARE, height: side }, entry.hex, { radius: SQUARE * 0.2 })
    k.text(entry.name, x, y + side + k.s.small * 1.5, { size: k.s.small, font: 'strong', maxWidth: 3 * SQUARE, min: 7 })
    colourSpecs(entry).forEach(([key, value], line) => k.text(`${key === 'Hex' ? '' : `${key === 'Pantone' ? 'PMS' : key} `}${value}`, x, y + side + k.s.small * 1.5 + (line + 1) * k.s.label * 1.35, { size: k.s.label, colour: k.muted, maxWidth: 3 * SQUARE, min: 6.5 }))
  })
} }

/** A family's lightest letters very large on the board, and each weight named in itself beside them. */
const specimen = { label: 'Large light letters', capacity: 3, draw: (k, box, book, { items }) => {
  const each = box.height / items.length
  items.forEach((face, index) => {
    const y = box.y + index * each
    const lightest = face.weights.reduce((best, weight) => (weight.weight < best.weight ? weight : best))
    const size = Math.min(each * 0.95, box.width * 0.42)
    k.text('Aa', box.x, y + size * 0.76, { size, font: lightest.role, maxWidth: box.width * 0.5 })
    const x = box.x + box.width * 0.56
    const head = k.text(face.family, x, y + k.s.lead, { size: k.s.lead, font: 'heading', maxWidth: box.x + box.width - x })
    const step = Math.min(k.s.heading * 1.6, (each - k.s.lead * 3) / face.weights.length)
    face.weights.forEach((weight, row) => k.text(weight.name.replace(`${face.family} `, ''), x, head.bottom + (row + 1) * step, { size: Math.min(k.s.heading, step * 0.7), font: weight.role, maxWidth: box.x + box.width - x }))
  })
} }

/** Pictures in two close rows of uneven widths, with their names in a list below. */
const gallery = { label: 'Close rows', capacity: 5, draw: (k, box, book, { items, part }) => {
  const rows = items.length > 2 ? [items.slice(0, 2), items.slice(2)] : [items]
  const named = items.some((item) => item.title)
  const gap = k.s.body * 0.5
  const list = named ? k.s.small * 7 : 0
  const h = (box.height - list - gap * rows.length) / rows.length
  let index = (part - 1) * items.length
  rows.forEach((row, line) => {
    const shares = row.map((_, at) => [1.2, 1.5, 1][(at + line) % 3])
    const unit = (box.width - gap * (row.length - 1)) / shares.reduce((a, b) => a + b, 0)
    let x = box.x
    row.forEach((_, at) => { k.photo({ x, y: box.y + line * (h + gap), width: shares[at] * unit, height: h }, { index: index++, radius: 0 }); x += shares[at] * unit + gap })
  })
  if (named) cells({ x: box.x, y: box.y + box.height - list + k.s.small, width: box.width, height: list - k.s.small }, items.length, { columns: items.length, gap: k.s.body }).forEach((cell, at) => {
    const head = k.para(items[at].title, cell.x, cell.y, cell.width, { size: k.s.small, font: 'strong', line: 1.2, maxHeight: k.s.small * 2.5 })
    if (items[at].text) k.para(items[at].text, cell.x, head.bottom + 3, cell.width, { size: k.s.small * 0.92, line: 1.3, colour: k.muted, maxHeight: cell.y + cell.height - head.bottom - 3 })
  })
} }

/** Where to go, as a list: what it is, then the address indented under it. */
const links = { label: 'Useful links', draw: (k, box, book) => {
  const { email, url } = book.about.contact
  let y = box.y
  for (const [label, value] of [['Write to', email], ['Online', url?.replace(/^https?:\/\//, '')]].filter(([, entry]) => entry)) {
    k.text(label, box.x, y + k.s.lead, { size: k.s.lead, font: 'heading' })
    k.text(value, box.x + SQUARE, y + k.s.lead * 2.6, { size: k.s.lead, font: 'heading', colour: k.accentOn(4.5), maxWidth: box.width - SQUARE })
    y += k.s.lead * 4.6
  }
} }

const statement = columnsOf((item) => ({ title: item.title, text: item.text }))

// ---- Pages ----------------------------------------------------------------------------------------

const head = (k, page) => {
  const small = { size: k.s.label, colour: k.muted }
  if (page.chapter) k.text(`${page.chapter.number}.0_${page.chapter.label}`, M, 33, { ...small, maxWidth: 400 })
  k.text(`${page.section.number}_${page.section.label}`, NOTES, 33, { ...small, maxWidth: EDGE - NOTES })
  k.text(page.parts > 1 ? `${page.part} of ${page.parts}` : page.book.title, NOTES, 45, { ...small, maxWidth: EDGE - NOTES })
  k.text(page.section.title, M, 68, { size: k.s.title, font: 'heading', colour: k.mix(k.ink, k.ground, 0.15), maxWidth: NOTES - M - 40 })
}
const foot = (k, page) => k.text(`page ${page.number}`, W - SQUARE - 6, H - 20, { size: k.s.label, anchor: 'end' })
const words = (k, page, x, y, w, most = H - 60 - y) => k.para(page.section.text, x, y, w, { font: 'words', line: 1.5, maxHeight: most })
const notesAt = (k, page, x, y, w, most = H - 60 - y) => k.para(page.section.notes, x, y, w, { font: 'words', size: k.s.small, line: 1.5, colour: k.muted, maxHeight: most })
/** The drawing takes the notes column too when there are no notes. */
const reach = (page, x) => (page.section.notes.length ? NOTES - 36 : EDGE) - x

const CARDS = ['strategy', 'values', 'personality', 'voice', 'files', 'motion', 'misuse', 'words', 'legal']
const WIDE = ['naming', 'type-use', 'illustration', 'image-rules', 'accessibility', 'checklist']

export default {
  id: 'blueprint',
  label: 'Blueprint',
  description: 'A drawing board: large grid squares, very thin titles, narrow words on the left, notes on the right, pale panels between.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 58, title: 18, heading: 22, lead: 15, body: 11.5, small: 10, label: 8.6 },
    faces: { title: ['thin', 'display'], heading: ['light', 'heading'], words: ['light', 'body'] },
    ground: 'paper',
    radius: 0
  },
  figures: {
    strategy: 'blueprint-columns', values: 'blueprint-columns', personality: 'blueprint-columns', voice: 'blueprint-columns', messages: 'blueprint-scattered', words: 'blueprint-marked', naming: 'blueprint-ticked',
    logo: 'blueprint-callouts', versions: 'blueprint-panels', decision: 'blueprint-criteria', 'clear-space': 'blueprint-ghost', misuse: 'blueprint-barred', files: 'blueprint-columns',
    palette: 'blueprint-chips', typefaces: 'blueprint-specimen', 'type-use': 'blueprint-ticked', illustration: 'blueprint-ticked', photography: 'blueprint-gallery', 'image-rules': 'blueprint-ticked', contact: 'blueprint-links'
  },
  own: {
    strategy: { 'blueprint-columns': statement }, values: { 'blueprint-columns': statement }, personality: { 'blueprint-columns': statement },
    voice: { 'blueprint-columns': columnsOf((item) => ({ title: item.title, text: item.text, more: [...item.do, ...item.dont.map((line) => `**Not:** ${line}`)] })) },
    messages: { 'blueprint-scattered': scattered }, words: { 'blueprint-marked': marked }, naming: { 'blueprint-ticked': ticked((book) => book.guidance.naming) },
    logo: { 'blueprint-callouts': callouts }, versions: { 'blueprint-panels': panels }, decision: { 'blueprint-criteria': criteria }, 'clear-space': { 'blueprint-ghost': ghost }, misuse: { 'blueprint-barred': barred },
    files: { 'blueprint-columns': columnsOf((item) => ({ title: item.label, text: item.use, more: [item.formats.join(', ')], logo: item.logo })) },
    palette: { 'blueprint-chips': chips }, typefaces: { 'blueprint-specimen': specimen }, 'type-use': { 'blueprint-ticked': ticked((book) => book.guidance.type) }, illustration: { 'blueprint-ticked': ticked((book) => book.guidance.illustration) },
    photography: { 'blueprint-gallery': gallery }, 'image-rules': { 'blueprint-ticked': ticked((book) => book.imagery) }, contact: { 'blueprint-links': links }
  },
  cover: (k, page) => {
    const p = board(k)
    const title = { size: p.s.cover, font: 'title', line: 1.04, maxHeight: 190 }
    const { height } = p.para(page.book.title, 81, 0, 560, { ...title, dry: true })
    const drawn = p.para(page.book.title, 81, 318 - height / 2, 560, title)
    p.text([page.book.edition, page.book.date].filter(Boolean).join('  ·  '), 83, drawn.bottom + 34, { size: 24, font: 'heading', maxWidth: 560 })
    p.logo({ x: 798, y: 232, width: 280, height: 168 }, { align: 'end' })
  },
  contents: (k, page) => {
    const p = k.panel(FIELD, 'light', { radius: 0 })
    squares(p, 'paper')
    p.text('Contents', M, 349, { size: p.s.cover, font: 'title', maxWidth: 246 })
    const rows = page.contents.flatMap((chapter) => [chapter, ...chapter.sections])
    const columns = rows.length <= 40 ? 1 : Math.min(3, Math.ceil(rows.length / 32))
    const from = columns === 1 ? 845 : 330
    const w = (EDGE - from - 30 * (columns - 1)) / columns
    if (columns === 1) p.para([page.book.about.audience, ...page.book.about.purpose], 318, 116, 440, { size: 17, font: 'heading', line: 1.24, gap: 0.75, maxHeight: 450 })
    // Chapters stay whole: one goes to the next column when it no longer fits.
    const step = columns === 1 ? Math.min(15, 474 / (rows.length + page.contents.length / 2)) : [14.4, 13.8, 13.2, 12.6, 12, 11.4].find((size) => page.contents.reduce(([column, y], { sections }) => {
      const tall = (sections.length + 1.5) * size
      const over = y > 118 && y + tall > 592
      return [column + (over ? 1 : 0), (over ? 118 : y) + tall]
    }, [1, 118])[0] <= columns) ?? 11
    const size = Math.min(10.5, step * 0.82)
    let [column, y] = [0, 118]
    for (const chapter of page.contents) {
      const tall = (chapter.sections.length + 1.5) * step
      if (y > 118 && y + tall > 592 && column < columns - 1) { column++; y = 118 }
      const x = from + column * (w + 30)
      p.text(chapter.label, x, y + 9, { size, font: 'strong', maxWidth: w })
      chapter.sections.forEach((entry, index) => {
        const base = y + 9 + (index + 1) * step
        p.text(`${entry.number} _ ${entry.label}`, x, base, { size, font: 'words', maxWidth: w - 26 })
        p.text(String(entry.page), x + w, base, { size, font: 'words', anchor: 'end' })
      })
      y += tall
    }
    foot(k, page)
  },
  chapter: (k, page) => {
    const p = board(k)
    const { sections } = page.contents.find((entry) => entry.id === page.chapter.id)
    p.text(page.chapter.label, 84, 206, { size: p.s.cover, font: 'title', maxWidth: 940 })
    const step = Math.min(21, 318 / sections.length)
    const size = Math.min(17.5, step * 0.84)
    sections.forEach((entry, index) => {
      const y = 274 + index * step
      const label = p.text(`–  ${entry.label}`, 153, y, { size, font: 'heading', maxWidth: 420 })
      const number = p.text(String(entry.page), 651, y, { size, font: 'heading', anchor: 'end' })
      p.rule(label.x + label.width + 5, y - 1, number.x - 5, y - 1, { stroke: p.muted, width: 1.2, dash: '1.2 3' })
    })
    foot(k, page)
  },
  section: (k, page) => {
    const { id, notes } = page.section
    const wide = WIDE.includes(id)
    if (!CARDS.includes(id) && id !== 'clear-space') squares(k, k.mix(k.ink, k.ground, 0.97))
    head(k, page)
    if (wide) {
      const text = words(k, page, M, 112, 460, 74)
      const beside = notes.length ? notesAt(k, page, M + 540, 112, 460, 74).bottom : text.bottom
      const y = Math.max(150, text.bottom, beside) + 24
      page.figure({ x: M, y, width: EDGE - M, height: H - 58 - y })
    } else {
      words(k, page, M, 114, COLUMN)
      const x = CARDS.includes(id) ? 237 : 257
      if (notes.length) notesAt(k, page, NOTES, 114, EDGE - NOTES)
      page.figure({ x, y: 114, width: reach(page, x), height: 462 })
    }
    foot(k, page)
  },
  closing: (k, page) => {
    const p = board(k)
    p.text(page.book.title, 84, 332, { size: p.s.cover, font: 'title', maxWidth: 640 })
    p.logo({ x: 798, y: 232, width: 280, height: 168 }, { align: 'end' })
  }
}
