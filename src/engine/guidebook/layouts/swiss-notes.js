// The quiet one: white landscape pages with a bold and thin heading, two narrow columns of light text
// and a lot of air. Drawings are annotated like a proof: hairlines, crop marks and thin red crosses.

import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'

const W = 1123
const H = 794
const M = 94
const INNER = W - 2 * M
const HALF = 460
const SECOND = W - M - HALF
const TITLE = 118
const TEXT = 146
const FLOOR = 720
/** The red of a proof mark, the same as the shared crosses. */
const MARK = '#D92D20'

const themeOf = (book) => {
  // The pair is one family at its heaviest and its lightest, so it works for any brand's type.
  const upright = (book.faces[0]?.weights ?? []).filter((entry) => entry.style !== 'italic')
  return {
    sizes: { cover: 56, title: 32, heading: 24, lead: 18.7, body: 15.5, small: 12, label: 10.7 },
    faces: { title: upright.length ? [upright.at(-1).role] : [], thin: upright.length ? [upright[0].role] : [] },
    radius: 0
  }
}

// --- Page parts ----------------------------------------------------------------------------------

/** One line in two or three voices: a thin number, the bold subject, the thin rest. Two lines if it is long. */
const heading = (k, { number, bold, thin }, x = M, room = INNER) => {
  const size = k.s.title
  const space = size * 0.26
  const parts = [number && [number, 'thin'], [bold, 'title'], thin && [thin, 'thin']].filter(Boolean)
  const widths = parts.map(([value, font]) => k.measure(value, { size, font, tracking: -0.015 }))
  if (widths.reduce((sum, w) => sum + w + space, -space) <= room) {
    let at = x
    parts.forEach(([value, font], index) => { k.text(value, at, TITLE, { size, font, tracking: -0.015 }); at += widths[index] + space })
    return TITLE
  }
  k.text([number, bold].filter(Boolean).join(' '), x, TITLE, { size, font: 'title', tracking: -0.015, maxWidth: room })
  k.text(thin ?? '', x, TITLE + size * 1.02, { size, font: 'thin', tracking: -0.015, maxWidth: room })
  return thin ? TITLE + size * 1.02 : TITLE
}

/** The chapter's name in bold and the page's subject in thin, unless the subject already names it. */
const headingOf = (page) => {
  const { section, chapter } = page
  const first = page.part === 1 && page.contents.find((entry) => entry.id === chapter.id)?.page === page.number
  const word = chapter.label.toLowerCase()
  const whole = section.title.toLowerCase().includes(word) || /^our /i.test(section.title)
  const part = page.parts > 1 ? ` ${page.part}/${page.parts}` : ''
  return { number: first ? String(chapter.number).padStart(2, '0') : null, bold: whole ? section.title : chapter.label, thin: whole ? part.trim() : section.title + part }
}

/** Text down one column, or run on into the second when it is long. Returns its bottom edge. */
const columns = (k, value, y, { size = k.s.body, maxHeight = 150, single = false } = {}) => {
  const options = { size, line: 1.29, gap: 0.75 }
  const whole = k.para(value, M, y, HALF, { ...options, dry: true })
  if (single || whole.lines <= 6) return k.para(value, M, y, HALF, { ...options, maxHeight }).bottom
  const sentences = value.flatMap((entry, index) => { const pieces = entry.match(/[^.!?]+[.!?]+["”’)*]*\s*|[^.!?]+$/g) ?? [entry]; return pieces.map((piece, at) => ({ piece, index, at })) })
  const join = (part) => { const out = []; for (const { piece, index } of part) (out[index] = `${out[index] ?? ''}${piece}`); return out.filter(Boolean) }
  let cut = 1
  while (cut < sentences.length - 1 && k.para(join(sentences.slice(0, cut)), M, y, HALF, { ...options, dry: true }).height < whole.height * 0.48) cut += 1
  const left = k.para(join(sentences.slice(0, cut)), M, y, HALF, { ...options, maxHeight })
  const right = cut < sentences.length ? k.para(join(sentences.slice(cut)), SECOND, y, HALF, { ...options, maxHeight }) : left
  return Math.max(left.bottom, right.bottom)
}

const footer = (k, page) => {
  k.text(`${page.book.name} ${page.book.title}`, M, 749, { size: k.s.label, colour: k.muted, maxWidth: INNER * 0.7 })
  k.text(String(page.number), W - M, 749, { size: k.s.label, colour: k.muted, anchor: 'end' })
}

/** Ruled lines of a number, a name and pages, as on the contents page. Returns the bottom edge. */
const ruledList = (k, rows, x, y, w, step) => {
  rows.forEach((row, index) => {
    const base = y + index * step + step * 0.7
    const size = Math.min(k.s.lead, step * 0.6)
    k.text(row.number, x, base, { size, font: 'thin' })
    k.text(row.label, x + size * 1.9, base, { size, font: row.bold ? 'title' : 'thin', maxWidth: w - size * 5 })
    k.text(row.pages, x + w, base, { size, font: 'thin', colour: k.muted, anchor: 'end' })
    k.rule(x, y + (index + 1) * step, x + w, y + (index + 1) * step, { stroke: k.muted, width: 0.7 })
  })
  return y + rows.length * step
}

/**
 * A curved corner in the page colour with the logo in it: a quarter of an ellipse, as large as the
 * logo needs. `wide` and `high` are the most of the sheet it may take.
 */
const corner = (k, sheet, place, { wide = 0.6, high = 0.42 } = {}) => {
  const { logo } = k.book
  const [vertical, side = 'center'] = place.split('-')
  const margin = Math.max(logo.width * 0.07, logo.height * 0.16)
  const scale = Math.min(sheet.width * wide / 1.5 / (logo.width + margin), sheet.height * high / 1.5 / (logo.height + margin))
  const [w, h, m] = [logo.width * scale, logo.height * scale, margin * scale]
  const white = k.on('paper')
  if (side === 'center') {
    const band = h + 3 * m
    const y = vertical === 'top' ? sheet.y : vertical === 'bottom' ? sheet.y + sheet.height - band : sheet.y + (sheet.height - band) / 2
    k.rect(sheet.x, y, sheet.width, band, { fill: white.ground })
    white.logo({ x: sheet.x + (sheet.width - w) / 2, y: y + 1.5 * m, width: w, height: h })
    return
  }
  const [cx, cy] = [side === 'left' ? sheet.x : sheet.x + sheet.width, vertical === 'top' ? sheet.y : sheet.y + sheet.height]
  const [sx, sy] = [side === 'left' ? 1 : -1, vertical === 'top' ? 1 : -1]
  const [rx, ry] = [(w + m) * 1.5, (h + m) * 1.5]
  k.path(`M${n(cx)} ${n(cy)}H${n(cx + sx * rx)}A${n(rx)} ${n(ry)} 0 0 ${sx === sy ? 1 : 0} ${n(cx)} ${n(cy + sy * ry)}Z`, { fill: white.ground })
  white.logo({ x: side === 'left' ? cx + m : cx - m - w, y: vertical === 'top' ? cy + m : cy - m - h, width: w, height: h })
}

const crossOut = (k, box, over = 10) => k.path(`M${n(box.x - over)} ${n(box.y - over)}L${n(box.x + box.width + over)} ${n(box.y + box.height + over)}M${n(box.x + box.width + over)} ${n(box.y - over)}L${n(box.x - over)} ${n(box.y + box.height + over)}`, { stroke: MARK, width: 0.8 })

const grey = (k, amount = 0.86) => k.mix(k.ink, k.ground, amount)

/** Entries of bold title and text, in columns, at one size that fits them all. */
const notes = (k, entries, box, { across = 2, gap = 40, size = k.s.body } = {}) => {
  const w = (box.width - gap * (across - 1)) / across
  const per = Math.ceil(entries.length / across)
  const stacks = Array.from({ length: across }, (_, index) => entries.slice(index * per, (index + 1) * per)).filter((stack) => stack.length)
  const draw = (at, dry) => Math.max(...stacks.map((stack, column) => {
    let y = box.y
    for (const lines of stack) y = k.para(lines, box.x + column * (w + gap), y, w, { size: at, line: 1.3, gap: 0.05, min: at, dry }).height + y + at * 1.15
    return y - at * 1.15 - box.y
  }))
  let at = size
  while (at > k.s.small * 0.85 && draw(at, true) > box.height) at *= 0.96
  draw(at, false)
}

// --- Figures -------------------------------------------------------------------------------------

const reading = { label: 'Reading text', draw: (k, box, book) => k.para(book.about.purpose, box.x, box.y, Math.min(box.width, HALF), { size: k.s.lead, colour: k.muted, line: 1.43, gap: 1, maxHeight: box.height }) }

const hairlines = { label: 'Large logo with hairlines', draw: (k, box) => {
  const line = (x1, y1, x2, y2) => k.rule(x1, y1, x2, y2, { stroke: MARK, width: 0.8 })
  const at = k.logo({ x: box.x + box.width * 0.2, y: box.y + box.height * 0.13, width: box.width * 0.56, height: box.height * 0.42 }, { align: 'start' })
  const over = Math.min(58, box.height * 0.11)
  for (const part of [0, 0.5, 1]) {
    line(at.x + at.width * part, at.y - over, at.x + at.width * part, at.y + at.height + over)
    line(at.x - over, at.y + at.height * part, at.x + at.width + over, at.y + at.height * part)
  }
  const small = k.logo({ x: at.x, y: box.y + box.height * 0.77, width: at.width * 0.5, height: box.height * 0.19 }, { align: 'start' })
  for (const part of [0, 0.5, 1]) line(small.x - over, small.y + small.height * part, small.x + small.width + over, small.y + small.height * part)
  const x = small.x + small.width + over + 20
  k.para('The proportions are the same at every size.', x, small.y, Math.min(190, box.x + box.width - x), { size: k.s.body, line: 1.29, maxHeight: box.y + box.height - small.y })
} }

const ruled = { label: 'Ruled columns', capacity: 9, draw: (k, box, book, { items }) => {
  const across = Math.min(3, items.length)
  for (const [index, cell] of cells(box, items.length, { columns: across, gap: 30, rowGap: 34 }).entries()) {
    if (cell.column === 0) k.rule(box.x, cell.y, box.x + box.width, cell.y, { stroke: k.ink })
    k.text(items[index].label.replace(/^\w/, (letter) => letter.toUpperCase()), cell.x, cell.y + 24, { size: k.s.body, maxWidth: cell.width })
    k.logo({ x: cell.x, y: cell.y + 48, width: cell.width * 0.74, height: Math.min(cell.height - 48, 150) }, { logo: items[index], align: 'start', valign: 'top' })
  }
} }

const registration = { label: 'Crop marks', draw: (k, box, book) => {
  const { logo } = book
  const { ratio, measure } = book.guidance.clearSpace
  const scale = Math.min(box.width * 0.6 / (logo.width + 2 * ratio * logo.height), box.height * 0.6 / (logo.height * (1 + 2 * ratio)))
  const [w, h] = [logo.width * scale, logo.height * scale]
  const x = h * ratio
  const at = { x: box.x + box.width * 0.42 - w / 2, y: box.y + box.height * 0.42 - h / 2 }
  const edge = { x: at.x - x, y: at.y - x, width: w + 2 * x, height: h + 2 * x }
  const reach = Math.min(42, edge.x - box.x, edge.y - box.y)
  for (const y of [edge.y, at.y, at.y + h, edge.y + edge.height]) k.rule(edge.x - reach, y, edge.x + edge.width + reach, y, { stroke: k.muted, width: 0.6 })
  for (const px of [edge.x, at.x, at.x + w, edge.x + edge.width]) k.rule(px, edge.y - reach, px, edge.y + edge.height + reach, { stroke: k.muted, width: 0.6 })
  k.rect(edge.x, edge.y, edge.width, edge.height, { stroke: MARK, width: 1.2, dash: '12 9' })
  k.logo({ ...at, width: w, height: h })
  const size = Math.min(k.s.body, x * 0.8)
  if (size > 8) {
    for (const y of [edge.y + x / 2, edge.y + edge.height - x / 2]) k.text('X', edge.x + edge.width + reach * 0.5, y + size * 0.36, { size, colour: k.muted, anchor: 'middle' })
    for (const px of [edge.x + x / 2, edge.x + edge.width - x / 2]) k.text('X', px, edge.y + edge.height + reach * 0.72, { size, colour: k.muted, anchor: 'middle' })
  }
  k.para(['**The empty margin**', `X = ${measure}`], edge.x, edge.y + edge.height + reach + 22, Math.min(320, box.x + box.width - edge.x), { size: k.s.small, line: 1.3, gap: 0.05, maxHeight: box.y + box.height - edge.y - edge.height - reach - 22 })
} }

const placements = { label: 'Family of formats', draw: (k, box, book) => {
  const [first, second = first] = book.guidance.placement.positions
  const gap = 12
  const sheet = (x, y, w, h, label, place) => {
    const p = k.panel({ x, y, width: w, height: h }, 'paper', { stroke: k.ink, radius: 0 })
    const inner = { x: x + 4, y: y + 4, width: w - 8, height: h - 8 }
    p.rect(inner.x, inner.y, inner.width, inner.height, { fill: grey(p) })
    corner(p, inner, place, { wide: w > h ? 0.5 : 0.74, high: 0.4 })
    k.text(label, x, y + h + 15, { size: k.s.label, maxWidth: w })
  }
  // Heights are shares of the row; the fourth column holds two sheets.
  const top = Math.min(box.height * 0.53, (box.width - 4 * gap) / 4.02)
  let x = box.x
  for (const [label, wide] of [['Page', 0.707], ['Double page', 1.38], ['Brochure', 0.7]]) { sheet(x, box.y, wide * top, top, label, first); x += wide * top + gap }
  sheet(x, box.y, top * 0.66, top * 0.47, 'Landscape page', first)
  sheet(x, box.y + top * 0.47 + 26, top * 0.66, top * 0.53 - 26, 'Small notice', first)
  sheet(x + top * 0.66 + gap, box.y, top * 0.57, top, 'Poster', second)
  const row = { y: box.y + top + 44, height: Math.min(box.height - top - 44 - 20, top * 0.75) }
  x = box.x
  for (const [label, wide, place] of [['Slide', 1.4, first], ['Web page', 1.55, second], ['Pack front', 1.75, second]]) { sheet(x, row.y, wide * row.height, row.height, label, place); x += wide * row.height + gap * 2 }
} }

const pale = { label: 'Pale square', draw: (k, box) => {
  const side = Math.min(box.width, box.height)
  const p = k.panel({ x: box.x, y: box.y, width: side, height: side }, k.mix(k.c('light'), k.ground, 0.3))
  p.symbol({ x: box.x + side * 0.12, y: box.y + side * 0.12, width: side * 0.76, height: side * 0.76 })
} }

const crossed = { label: 'Crossed out', capacity: 12, draw: (k, box, book, { items }) => {
  const caption = k.s.label * 2.9
  // The part of the shared tile inside its frame and its badge.
  const view = { x: 6, y: 50, width: MISUSE_TILE.width - 12, height: 200 }
  cells(box, items.length, { columns: Math.min(4, Math.max(3, Math.ceil(items.length / 3))), gap: 40, rowGap: 30 }).forEach((cell, index) => {
    const scale = Math.min(cell.width / view.width, (cell.height - caption) / view.height)
    const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('misuse') })
    const shown = { x: cell.x, y: cell.y, width: view.width * scale, height: view.height * scale }
    if (tile) k.group({ clip: shown }, (clipped) => clipped.group({ x: cell.x - view.x * scale, y: cell.y - view.y * scale, scale }, (inner) => inner.raw(tile.art)))
    crossOut(k, shown, 7)
    k.para(MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`, cell.x, cell.y + shown.height + 14, Math.max(130, shown.width), { size: k.s.small, line: 1.25, maxHeight: caption })
  })
} }

const swatches = { label: 'Small squares and values', capacity: 30, draw: (k, box, book, { items }) => {
  const groups = [...new Set(items.map((entry) => entry.group))].map((label) => ({ label, colours: items.filter((entry) => entry.group === label) }))
  const values = (entry) => [entry.name, entry.pantone, `${entry.cmyk}${entry.converted ? ' *' : ''}`, `RGB ${entry.rgb}`, entry.hex].filter(Boolean)
  const square = (entry, cell) => {
    const side = Math.min(42, cell.width * 0.5, cell.height * 0.44)
    k.panel({ x: cell.x, y: cell.y, width: side, height: side }, entry.hex)
    k.para(values(entry), cell.x, cell.y + side + 7, cell.width - 6, { size: k.s.label * 0.92, line: 1.16, gap: 0, min: 6.4, maxHeight: cell.height - side - 8 })
  }
  const head = (label, x, w) => { k.text(label, x, box.y + 14, { size: k.s.body, maxWidth: w }); k.rule(x, box.y + 24, x + w, box.y + 24, { stroke: k.ink }) }
  const top = box.y + 42
  const room = box.height - 42
  const block = (colours, x, w, most) => cells({ x, y: top, width: w, height: room }, colours.length, { columns: Math.min(most, colours.length), gap: 6, rowGap: 6 }).forEach((cell, index) => square(colours[index], { ...cell, height: Math.min(cell.height, 128) }))
  if (groups.length === 1) { head(groups[0].label, box.x, box.width); block(groups[0].colours, box.x, box.width, items.length > 8 ? 8 : 4); return }
  // The first group leads on the left; the rest share the wide side, a row each.
  const [lead, ...rest] = groups
  const w = box.width * 0.34
  head(lead.label, box.x, w - 24)
  block(lead.colours, box.x, w - 24, lead.colours.length > 6 ? 4 : lead.colours.length > 2 ? 3 : 2)
  if (rest.length === 1) { head(rest[0].label, box.x + w, box.width - w); block(rest[0].colours, box.x + w, box.width - w, rest[0].colours.length > 12 ? 6 : 5); return }
  head('Supporting colours', box.x + w, box.width - w)
  const across = Math.max(5, ...rest.map((group) => Math.ceil(group.colours.length / (rest.length > 3 ? 1 : 2))))
  const rows = rest.flatMap((group) => Array.from({ length: Math.ceil(group.colours.length / across) }, (_, row) => ({ label: row ? null : group.label, colours: group.colours.slice(row * across, (row + 1) * across) })))
  const side = 70
  const each = Math.min(room / rows.length, 122)
  const cw = (box.width - w - side) / across
  rows.forEach((row, index) => {
    const y = top + index * each
    if (row.label) k.para(row.label, box.x + w, y, side - 10, { size: k.s.body, line: 1.2, maxHeight: each - 8 })
    row.colours.forEach((entry, column) => square(entry, { x: box.x + w + side + column * cw, y, width: cw, height: each - 5 }))
  })
} }

const tints = { label: 'Squares, full to light', capacity: 12, draw: (k, box, book, { items }) => {
  const steps = [1, 0.8, 0.6, 0.4, 0.2, 0.1]
  const side = Math.min(42, (box.height - 40) / items.length - 8)
  const label = Math.min(220, box.width * 0.28)
  const gap = Math.min((box.width - label - side * steps.length) / (steps.length - 1), side * 0.7)
  const at = (index) => box.x + label + index * (side + gap)
  k.text('Full strength', box.x, box.y + 14, { size: k.s.body, maxWidth: label })
  k.text('Lighter tints', at(1), box.y + 14, { size: k.s.body, maxWidth: (side + gap) * 4 })
  k.rule(box.x, box.y + 24, at(0) + side, box.y + 24, { stroke: k.ink })
  k.rule(at(1), box.y + 24, at(5) + side, box.y + 24, { stroke: k.ink })
  items.forEach((entry, row) => {
    const y = box.y + 40 + row * (side + 8)
    k.text(entry.name, box.x, y + side / 2 + 5, { size: k.s.body, maxWidth: label - 16 })
    steps.forEach((share, index) => {
      const p = k.panel({ x: at(index), y, width: side, height: side }, k.mix('#FFFFFF', entry.hex, share))
      if (side > 26) p.text(`${share * 100}`, at(index) + 5, y + side - 6, { size: Math.min(k.s.label, side * 0.26) })
    })
  })
} }

const pie = { label: 'Circle of shares', draw: (k, box, book) => {
  const total = book.proportions.reduce((sum, entry) => sum + entry.share, 0)
  const r = Math.min(box.height * 0.44, box.width * 0.225)
  const [cx, cy] = [box.x + r + 1, box.y + box.height / 2]
  const point = (turn, at = r) => [cx + Math.sin(turn * 2 * Math.PI) * at, cy - Math.cos(turn * 2 * Math.PI) * at]
  let from = 0
  for (const entry of book.proportions) {
    const share = entry.share / total
    const [[x1, y1], [x2, y2]] = [point(from), point(from + share)]
    if (share > 0.999) k.circle(cx, cy, r, { fill: entry.hex, stroke: k.muted, width: 0.8 })
    else k.path(`M${n(cx)} ${n(cy)}L${n(x1)} ${n(y1)}A${n(r)} ${n(r)} 0 ${share > 0.5 ? 1 : 0} 1 ${n(x2)} ${n(y2)}Z`, { fill: entry.hex, stroke: k.muted, width: 0.8 })
    if (share >= 0.19) {
      const [x, y] = point(from + share / 2, r * 0.58)
      const w = r * 0.72
      k.on(entry.hex).para([entry.name, `About ${Math.round(share * 100)}%`], x - w / 2, y - 18, w, { size: k.s.body, line: 1.25, gap: 0, maxHeight: 60 })
    }
    from += share
  }
  const x = box.x + 2 * r + Math.max(24, box.width * 0.06)
  const w = box.x + box.width - x
  const rows = book.proportions
  const step = Math.min(24, box.height * 0.44 / rows.length)
  rows.forEach((entry, index) => {
    const y = box.y + index * step
    k.panel({ x, y: y + step * 0.18, width: step * 0.6, height: step * 0.6 }, entry.hex)
    k.text(entry.name, x + 26, y + step * 0.68, { size: Math.min(k.s.body, step * 0.68), maxWidth: w - 90 })
    k.text(`${Math.round(entry.share / total * 100)}%`, x + w, y + step * 0.68, { size: Math.min(k.s.body, step * 0.68), anchor: 'end' })
  })
  // How strong the main colour may be, by the size of what it covers.
  const y = box.y + box.height * 0.66
  const steps = 48
  k.text('Strong colour in small areas, light tints in large ones', x, y - 40, { size: k.s.body, maxWidth: w })
  k.text('0%', x, y - 12, { size: k.s.small })
  k.text('100%', x + w, y - 12, { size: k.s.small, anchor: 'end' })
  for (let index = 0; index < steps; index++) k.rect(x + w / steps * index, y, w / steps + 0.5, 32, { fill: k.mix(k.ground, k.accentOn(1.3), index / (steps - 1)) })
  const bracket = (a, b, drop, label) => {
    k.path(`M${n(x + w * a)} ${n(y + 6)}V${n(y + drop)}H${n(x + w * b)}V${n(y + 6)}`, { stroke: k.ink, width: 0.9 })
    const middle = Math.min(x + w * (a + b) / 2, x + w - k.measure(label, { size: k.s.small }) / 2)
    k.text(label, middle, y + drop + 17, { size: k.s.small, anchor: 'middle', maxWidth: w * 0.4 })
  }
  bracket(0.03, 0.27, 54, 'Large areas')
  bracket(0.36, 0.72, 74, 'Headlines')
  bracket(0.87, 0.98, 54, 'Small details')
} }

/** Letters along a circle, upright in the top half and the bottom half alike. `turn` is degrees clockwise from the top. */
const arcText = (k, value, cx, cy, r, turn, size, span) => {
  const letters = Array.from(value)
  const widths = (at) => letters.map((letter) => k.measure(letter, { size: at, font: 'body' }) + at * 0.02)
  const wide = widths(size).reduce((sum, w) => sum + w, 0)
  const used = Math.min(size, size * (span * Math.PI / 180 * r) / wide)
  if (used < 8.5) return false
  const under = Math.cos(turn * Math.PI / 180) < 0
  const at = under ? r + used * 0.36 : r - used * 0.36
  const degrees = widths(used).map((w) => w / at * 180 / Math.PI)
  let angle = turn - (under ? -1 : 1) * degrees.reduce((sum, d) => sum + d, 0) / 2
  letters.forEach((letter, index) => {
    angle += (under ? -1 : 1) * degrees[index] / 2
    if (letter.trim()) k.group({ x: cx + Math.sin(angle * Math.PI / 180) * at, y: cy - Math.cos(angle * Math.PI / 180) * at, rotate: under ? angle - 180 : angle }, (inner) => inner.text(letter, 0, 0, { size: used, anchor: 'middle' }))
    angle += (under ? -1 : 1) * degrees[index] / 2
  })
  return true
}

const wheel = { label: 'Wheel', capacity: 8, draw: (k, box, book, { items }) => {
  const r = Math.min(box.height / 2, box.width * 0.225)
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
  const [outer, middle] = [k.on(k.mix(k.accentOn(1.3), k.ground, 0.88)), k.on(k.mix(k.accentOn(1.3), k.ground, 0.62))]
  const centre = k.on('primary')
  const sides = [items.filter((_, index) => index % 2 === 0), items.filter((_, index) => index % 2 === 1)]
  k.circle(cx, cy, r, { fill: outer.ground })
  sides.forEach((side, right) => side.forEach((item, row) => {
    const span = 180 / side.length
    const turn = (right ? 1 : -1) * (row + 0.5) * span
    const edge = (right ? 1 : -1) * row * span * Math.PI / 180
    k.rule(cx, cy, cx + Math.sin(edge) * (r + 1), cy - Math.cos(edge) * (r + 1), { stroke: k.ground, width: 8 })
    const number = `${2 * row + right + 1}`
    if (!arcText(outer, item.title, cx, cy, r * 0.85, turn, 21, span * 0.86)) arcText(outer, number, cx, cy, r * 0.85, turn, 21, span)
  }))
  k.rule(cx, cy, cx, cy + r + 1, { stroke: k.ground, width: 8 })
  k.circle(cx, cy, r * 0.7, { fill: middle.ground })
  k.circle(cx, cy, r * 0.335, { fill: centre.ground })
  const words = (book.guidance.strategy.idea ?? '').replace(/[.]$/, '').split(/\s+/)
  if (words.length === 3) {
    arcText(middle, words[0], cx, cy, r * 0.52, 0, 29, 110)
    arcText(middle, words[2], cx, cy, r * 0.52, 180, 29, 110)
    centre.text(words[1], cx, cy + 9, { size: 26, anchor: 'middle', maxWidth: r * 0.56 })
  } else {
    arcText(middle, book.name, cx, cy, r * 0.52, 0, 25, 150)
    centre.symbol({ x: cx - r * 0.19, y: cy - r * 0.19, width: r * 0.38, height: r * 0.38 })
  }
  const w = box.width / 2 - r - 26
  sides.forEach((side, right) => side.forEach((item, row) => {
    const x = right ? box.x + box.width - w : box.x
    const each = box.height / side.length
    const head = k.para(`${2 * row + right + 1}. ${item.title}`, x, box.y + row * each, w, { size: k.s.body, font: 'title', line: 1.15, maxHeight: each * 0.4 })
    k.para(item.text, x, head.bottom + 8, w, { size: k.s.small, line: 1.32, maxHeight: box.y + (row + 1) * each - head.bottom - 18 })
  }))
} }

const tips = { label: 'Numbered notes', capacity: 8, draw: (k, box, book, { items, part }) => {
  if (!items.length) { k.para(book.guidance.voice.summary, box.x, box.y, box.width, { size: k.s.heading, font: 'thin', line: 1.3, maxHeight: box.height }); return }
  const start = (part - 1) * items.length
  notes(k, items.map((item, index) => [`**${start + index + 1}. ${item.title}**`, item.text, ...item.do.map((line) => `– Do: ${line}`), ...item.dont.map((line) => `– Don’t: ${line}`)].filter(Boolean)), box)
} }

const specimen = { label: 'Ruled specimen', capacity: 1, draw: (k, box, book, { items: [face] }) => {
  const upright = face.weights.filter((entry) => entry.style !== 'italic')
  const shown = upright.length > 1 ? [upright.at(-1), upright[0]] : [face.weights.at(-1)]
  const w = box.width * 0.69
  const text = w - 34
  const line = (y) => k.rule(box.x, y, box.x + w, y, { stroke: k.ink })
  const side = (label, y, h) => k.group({ x: box.x + w - 4, y: y + h / 2, rotate: -90 }, (inner) => inner.text(label, 0, 0, { size: k.s.label, font: 'title', anchor: 'middle' }))
  const names = shown.map((entry) => `${face.family} ${entry.name}`)
  const size = Math.min(60, ...names.map((name, index) => 60 * text / k.measure(name, { size: 60, font: shown[index].role, tracking: -0.02 })))
  const rows = [size * (shown.length * 1.04 + 0.42), 0, box.height * 0.26]
  rows[1] = Math.min(box.height - rows[0] - rows[2], 170)
  let y = box.y
  line(y)
  names.forEach((name, index) => k.text(name, box.x, y + size * (0.98 + index * 1.04), { size, font: shown[index].role, tracking: -0.02, maxWidth: text }))
  side('Headline', y, rows[0])
  y += rows[0]
  line(y)
  k.para('Body text stays small, light and open. Lines are short enough to read without effort, and one clear space separates one thought from the next. Numbers such as 0123456789 sit in the line, and marks such as &, % and ? keep the same colour as the words around them.', box.x, y + 18, text, { font: shown.at(-1).role, line: 1.36, maxHeight: rows[1] - 32 })
  side('Body text', y, rows[1])
  y += rows[1]
  line(y)
  k.para('Captions are short and sit close to what they describe. A stronger weight keeps them clear at small sizes, on packs and in tables.', box.x, y + 14, Math.min(190, text), { size: k.s.small * 0.95, font: shown[0].role, line: 1.2, maxHeight: rows[2] - 26 })
  side('Caption', y, rows[2])
  line(y + rows[2])
  const said = face.weights.map((entry) => [`**${face.family} ${entry.name}**`, book.brand.fonts[entry.role]?.usage ?? `Weight ${entry.weight}`])
  notes(k, said, { x: box.x + w + box.width * 0.05, y: box.y, width: box.width * 0.26, height: box.height }, { across: 1 })
} }

const kerning = { label: 'Headline with proof marks', draw: (k, box, book) => {
  const { do: good, dont: bad } = book.guidance.type
  const w = box.width * 0.46
  const high = box.height * 0.56
  const size = Math.min(high * 0.4, w * 0.24)
  const first = box.y + size * 0.95 + 14
  const words = [['Set it', 'title'], ['tight', 'thin']]
  words.forEach(([word, font], index) => k.text(word, box.x, first + index * size * 0.88, { size, font, tracking: -0.03, maxWidth: w }))
  for (const y of [first, first + size * 0.88 - size * 0.55]) k.rule(box.x - 4, y, box.x + w, y, { stroke: MARK, width: 0.9 })
  k.text('Close lines', box.x + w, first + size * 0.88 * 0.5 + 24, { size: k.s.small, anchor: 'end' })
  const gap = k.measure('Se', { size, font: 'title', tracking: -0.03 })
  for (const x of [gap - 2, gap + 2]) k.rule(box.x + x, box.y + 2, box.x + x, first, { stroke: MARK, width: 0.9 })
  k.text('Close letters', box.x + gap + 10, box.y + 10, { size: k.s.small })
  const right = box.x + box.width * 0.54
  k.rule(right - box.width * 0.035, box.y, right - box.width * 0.035, box.y + box.height, { stroke: k.muted, width: 0.8 })
  const each = high / 3
  const at = Math.min(24, each * 0.3)
  ;[['Lines too far apart', 1.55, 0, false], ['Letters too far apart', 1.02, 0.09, false], ['Capitals only', 1.02, 0, true]].forEach(([label, leading, tracking, caps], index) => {
    const y = box.y + index * each + (each - at * (0.8 + leading)) / 2
    const lines = ['This is a', 'headline']
    lines.forEach((value, row) => k.text(value, right, y + at * (0.78 + row * leading), { size: at, font: 'title', tracking, caps }))
    const wide = Math.max(...lines.map((value) => k.measure(caps ? value.toUpperCase() : value, { size: at, font: 'title', tracking })))
    crossOut(k, { x: right, y, width: wide, height: at * (0.8 + leading) }, 8)
    k.para(label, right + wide + 34, y + at * 0.3, Math.max(70, box.x + box.width - right - wide - 34), { size: k.s.small, line: 1.25, maxHeight: each * 0.7 })
  })
  const y = box.y + high + 24
  const room = box.y + box.height - y
  k.list(good, box.x, y, w, { size: k.s.body, line: 1.29, maxHeight: room })
  k.list(bad, right, y, box.x + box.width - right, { size: k.s.body, line: 1.29, maxHeight: room, bullet: '×' })
} }

const blocks = { label: 'Numbered blocks', capacity: 3, draw: (k, box, book, { items }) => {
  const gap = 28
  const w = (box.width - gap * (items.length - 1)) / items.length
  let x = box.x
  items.forEach((grid, index) => {
    const scale = Math.min(w / grid.width, (box.height - 66) / grid.height)
    const sheet = { x, y: box.y + 26, width: grid.width * scale, height: grid.height * scale }
    const p = k.panel(sheet, 'paper', { stroke: k.ink, radius: 0 })
    const m = grid.margin * scale
    const g = grid.gutter * scale
    const cw = (sheet.width - 2 * m - g * (grid.columns - 1)) / grid.columns
    const ch = (sheet.height - 2 * m - g * (grid.rows - 1)) / grid.rows
    const [left, top] = [sheet.x + m, sheet.y + m]
    const down = (at, stroke) => p.rule(at, sheet.y, at, sheet.y + sheet.height, { stroke, width: 0.7 })
    const across = (at, stroke) => p.rule(sheet.x, at, sheet.x + sheet.width, at, { stroke, width: 0.7 })
    for (let row = 0; row < grid.rows; row++) p.rect(left, top + row * (ch + g), cw, ch, { fill: grey(p, 0.74) })
    for (let column = 0; column < grid.columns; column++) { const at = left + column * (cw + g); down(at + cw / 2 - g / 2, p.accent); if (g) down(at + cw / 2 + g / 2, p.accent) }
    for (let row = 0; row < grid.rows; row++) { const at = top + row * (ch + g); across(at + ch / 2 - g / 2, p.accent); if (g) across(at + ch / 2 + g / 2, p.accent) }
    for (let column = 0; column < grid.columns; column++) { const at = left + column * (cw + g); down(at, p.ink); down(at + cw, p.ink) }
    for (let row = 0; row < grid.rows; row++) { const at = top + row * (ch + g); across(at, p.ink); across(at + ch, p.ink) }
    const size = Math.min(ch * 0.74, cw * 0.9, 58)
    if (size > 9) for (let row = 0; row < grid.rows; row++) p.on(grey(p, 0.74)).text(String(row + 1), left + cw / 2, top + row * (ch + g) + ch / 2 + size * 0.36, { size, font: 'thin', anchor: 'middle' })
    const wide = Math.max(sheet.width, Math.min(w, 170))
    k.para(`**${index + 1}.** ${grid.label}`, x, box.y, wide, { size: k.s.body, line: 1.1, maxHeight: 22 })
    k.para(grid.note ?? `${grid.columns} columns${grid.rows > 1 ? `, ${grid.rows} rows` : ''}, ${Math.round(grid.margin * 10) / 10} mm margin`, x, sheet.y + sheet.height + 9, wide, { size: k.s.small, line: 1.25, colour: k.muted, maxHeight: 32 })
    x += wide + gap
  })
} }

const table = { label: 'Picture table', capacity: 6, draw: (k, box, book, { items }) => {
  if (!items[0].title) { cells(box, 8, { columns: 4, gap: 10 }).forEach((cell, index) => k.photo(cell, { index })); return }
  cells(box, items.length, { columns: items.length === 4 ? 2 : Math.min(3, items.length), gap: 0 }).forEach((cell, index) => {
    k.rect(cell.x, cell.y, cell.width, cell.height, { stroke: k.ink })
    const pad = 14
    const inner = { x: cell.x + pad, y: cell.y + pad, width: cell.width - 2 * pad, height: cell.height * 0.44 }
    const w = (inner.width - 6) / 2
    const at = index * 2 + Math.floor(index / 2)
    k.photo({ ...inner, width: w }, { index: at }); k.photo({ ...inner, x: inner.x + w + 6, width: w }, { index: at + 1 })
    const head = k.para(items[index].title, inner.x, inner.y + inner.height + 12, inner.width, { font: 'title', line: 1.15, maxHeight: 40 })
    k.para(items[index].text, inner.x, head.bottom + 6, inner.width, { size: k.s.small, line: 1.32, maxHeight: cell.y + cell.height - head.bottom - 16 })
  })
} }

// --- The layout ----------------------------------------------------------------------------------

/** Pages whose words sit beside the heading, so the drawing can start higher. */
const BESIDE = ['photography', 'applications', 'in-use', 'motion', 'device', 'icons']
/** Pages with the words in the left column and the drawing filling the right. */
const SIDE = ['symbol', 'decision', 'app-icon']

export default {
  id: 'swiss-notes',
  label: 'Swiss notes',
  description: 'White landscape pages with bold and thin headings, light text and thin red proof marks.',
  width: W,
  height: H,
  theme: themeOf,
  figures: {
    introduction: 'swiss-notes-reading', values: 'swiss-notes-wheel', voice: 'swiss-notes-tips', symbol: 'swiss-notes-pale', logo: 'swiss-notes-hairlines', versions: 'swiss-notes-ruled',
    'clear-space': 'swiss-notes-crop-marks', placement: 'swiss-notes-formats', misuse: 'swiss-notes-crossed', palette: 'swiss-notes-swatches', shades: 'swiss-notes-tints',
    proportions: 'swiss-notes-pie', typefaces: 'swiss-notes-specimen', 'type-use': 'swiss-notes-kerning', grid: 'swiss-notes-blocks', photography: 'swiss-notes-table'
  },
  own: {
    introduction: { 'swiss-notes-reading': reading },
    values: { 'swiss-notes-wheel': wheel },
    voice: { 'swiss-notes-tips': tips },
    logo: { 'swiss-notes-hairlines': hairlines },
    symbol: { 'swiss-notes-pale': pale },
    versions: { 'swiss-notes-ruled': ruled },
    'clear-space': { 'swiss-notes-crop-marks': registration },
    placement: { 'swiss-notes-formats': placements },
    misuse: { 'swiss-notes-crossed': crossed },
    palette: { 'swiss-notes-swatches': swatches },
    shades: { 'swiss-notes-tints': tints },
    proportions: { 'swiss-notes-pie': pie },
    typefaces: { 'swiss-notes-specimen': specimen },
    'type-use': { 'swiss-notes-kerning': kerning },
    grid: { 'swiss-notes-blocks': blocks },
    photography: { 'swiss-notes-table': table }
  },
  cover: (k, page) => {
    const { book } = page
    const frame = { x: 15, y: 15, width: W - 30, height: H - 30 }
    const light = k.c('light')
    const at = (amount) => k.mix(light, k.ink, amount)
    const calm = k.on(k.mix(light, k.ground, 0.6))
    if (k.ctx.images?.length) { k.photo(frame, { index: 0 }); k.rect(frame.x, frame.y, frame.width, frame.height, { fill: calm.ground, opacity: 0.55 }) } else {
      // A smooth, folded surface in shades of the light colour, with a calm place for the title.
      k.group({ clip: frame }, (inner) => {
        inner.rect(frame.x, frame.y, frame.width, frame.height, { fill: at(0.1) })
        inner.path(`M0 190C260 40 560 20 760 60S1080 130 ${W} 190V0H0Z`, { fill: calm.ground })
        inner.path(`M0 520C200 560 270 520 300 380S420 90 720 96S1060 170 ${W} 220V${H}H0Z`, { fill: at(0.17) })
        inner.path(`M0 520C200 560 270 520 300 380S420 90 720 96S1060 170 ${W} 220`, { stroke: at(0.36), width: 2.5 })
        inner.path(`M400 420C330 190 560 130 780 150S1080 220 ${W} 260V640C960 690 720 680 580 640S430 540 400 420Z`, { fill: at(0.3) })
        inner.path(`M408 420C360 220 560 170 780 186S1080 250 ${W} 292V600C960 640 720 630 590 594S440 520 408 420Z`, { fill: calm.ground })
        inner.path(`M0 690C240 740 400 700 470 620S520 700 500 ${H}H0Z`, { fill: at(0.24) })
      })
    }
    const side = 364
    const y = H * 0.27
    const veil = k.on(k.mix(light, k.ground, 0.72))
    if (book.symbol) {
      k.rect(frame.x, y, side, side, { fill: veil.ground, opacity: 0.8 })
      veil.symbol({ x: frame.x + 26, y: y + 26, width: side - 52, height: side - 52 }, { colour: k.mix(veil.ground, k.ink, 0.36), opacity: 0.75 })
    }
    const x = 420
    const w = W - x - 70
    const name = calm.para(book.name, x, 326, w, { size: k.s.cover, font: 'title', line: 0.96, tracking: -0.02, maxHeight: 116 })
    const title = calm.para(book.title, x, name.bottom + 1, w, { size: k.s.cover, font: 'title', line: 0.96, tracking: -0.02, maxHeight: 108 })
    calm.text([book.edition, book.date].filter(Boolean).join(', '), x, title.bottom + title.size * 0.76, { size: title.size, font: 'thin', tracking: -0.02, maxWidth: w })
    corner(k, frame, 'bottom-right', { wide: 0.36, high: 0.26 })
  },
  contents: (k, page) => {
    heading(k, { bold: 'Contents' })
    const pages = page.contents.map((chapter, index) => { const last = (page.contents[index + 1]?.page ?? page.total + 1) - 1; return last > chapter.page ? `${chapter.page}–${last}` : String(chapter.page) })
    ruledList(k, page.contents.map((chapter, index) => ({ number: String(chapter.number).padStart(2, '0'), label: chapter.label, bold: true, pages: pages[index] })), M, TEXT, 347, 32)
    footer(k, page)
  },
  chapter: (k, page) => {
    heading(k, { number: String(page.chapter.number).padStart(2, '0'), bold: page.chapter.label })
    const { sections } = page.contents.find((entry) => entry.id === page.chapter.id)
    const bottom = ruledList(k, sections.map((section) => ({ number: String(section.page), label: section.title, pages: '' })), M, TEXT, HALF, 32)
    if (['colour', 'imagery', 'graphics', 'applications'].includes(page.chapter.id)) k.photo({ x: M, y: bottom + 34, width: HALF, height: Math.min(310, FLOOR - bottom - 34) }, { index: page.chapter.number })
    footer(k, page)
  },
  section: (k, page) => {
    const { section } = page
    footer(k, page)
    if (BESIDE.includes(section.id)) {
      const base = heading(k, headingOf(page), M, HALF - 10)
      const words = k.para(section.text, SECOND, TITLE - 24, HALF, { line: 1.29, maxHeight: 100 })
      const small = section.notes.length ? k.para(section.notes, SECOND, Math.max(words.bottom + 8, TITLE - 24), HALF, { size: k.s.small, colour: k.muted, line: 1.3, gap: 0.2, maxHeight: 90 }) : words
      const y = Math.max(196, base + 30, words.bottom + 26, small.bottom + 26)
      page.figure({ x: M, y, width: INNER, height: FLOOR - y })
      return
    }
    const top = heading(k, headingOf(page)) + TEXT - TITLE
    if (section.id === 'introduction') {
      const read = page.figure({ x: M, y: top, width: HALF, height: 440 })
      k.para(section.text, M, (read?.bottom ?? top + 440) + 24, HALF, { size: k.s.small * 1.1, font: 'italic', line: 1.4, maxHeight: FLOOR - (read?.bottom ?? top + 440) - 24 })
      return
    }
    if (SIDE.includes(section.id)) {
      const words = columns(k, section.text, top, { single: true, maxHeight: 260 })
      if (section.notes.length) k.para(section.notes, M, words + 22, HALF - 40, { size: k.s.small, colour: k.muted, line: 1.35, maxHeight: 220 })
      page.figure({ x: SECOND, y: top + 6, width: HALF, height: FLOOR - top - 6 })
      return
    }
    const words = columns(k, section.text, top, { single: section.notes.length > 0 })
    const small = section.notes.length ? k.para(section.notes, SECOND, top, HALF, { size: k.s.small, colour: k.muted, line: 1.35, gap: 0.3, maxHeight: 120 }).bottom : top
    const y = Math.max(section.text.length ? 226 : top + 14, words + 34, small + 34)
    page.figure({ x: M, y, width: INNER, height: FLOOR - y })
  }
}
