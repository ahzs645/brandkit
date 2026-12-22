// A page like a tool's window: a thin bar of cells along the top with an accent rule under it, and
// below it panels divided by hairlines. Words sit in one of five page plans (see PLANS); labels are
// small monospaced capitals on a rule. Chapters open on a dark page with one very large title.

import { colour, contrast, paintOptions } from '../../brand.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells, inset, logoPaintOn, mix } from '../kit.js'
import { gradeOf } from '../sections/contrast.js'
import { colourSpecs, cornerOf } from '../sections/shared.js'

const W = 1920
const H = 1080
const M = 64
const BAR = 64
const RAIL = 480
const BAND = 352
const SPLIT = 720

/** The second page ground: half way from the paper to the light colour. */
const sheetOf = (brand) => mix(colour(brand, 'paper'), colour(brand, 'light'), 0.5)

/** The lead colour where it reads on this ground, else the nearest shade of it that does. */
const leadOn = (k, least = 4.5) => {
  const lead = k.c('primary')
  if (k.contrast(lead, k.ground) >= least) return lead
  return k.shades(lead).map((shade) => shade.hex).filter((hex) => k.contrast(hex, k.ground) >= least)
    .sort((a, b) => k.contrast(a, lead) - k.contrast(b, lead))[0] ?? k.ink
}
const edgeOn = (k) => k.mix(k.ink, k.ground, 0.7)

const caps = (k, value, x, y, options) => k.text(value, x, y, { size: k.s.label, font: 'label', caps: true, tracking: 0.06, colour: k.muted, ...options })

/** A label on a rule, with a short note after it when there is room. Returns the y below the rule. */
const heading = (k, label, x, y, w, { note } = {}) => {
  const base = y + k.s.label * 0.8
  const drawn = caps(k, label, x, base, { maxWidth: w })
  const from = x + drawn.width + k.s.label
  const room = x + w - from
  if (note && k.measure(note, { size: k.s.small * 0.68 }) <= room) k.text(note, from, base, { size: k.s.small * 0.8, colour: k.muted, maxWidth: room, min: k.s.small * 0.68 })
  k.rule(x, base + k.s.label * 0.7, x + w, base + k.s.label * 0.7, { stroke: edgeOn(k), width: 2 })
  return base + k.s.label * 0.7
}

const tickMark = (k, x, y, size) => k.path(`M${x} ${y + size * 0.55}L${x + size * 0.36} ${y + size * 0.9}L${x + size} ${y + size * 0.1}`, { stroke: '#1A7F4B', width: size * 0.2 })
const stopMark = (k, x, y, size) => {
  k.circle(x + size / 2, y + size / 2, size * 0.42, { stroke: '#D92D20', width: size * 0.15 })
  k.path(`M${x + size * 0.22} ${y + size * 0.78}L${x + size * 0.78} ${y + size * 0.22}`, { stroke: '#D92D20', width: size * 0.15 })
}
const arrow = (k, x1, y1, x2, y2, stroke) => {
  const [dx, dy] = [Math.sign(x2 - x1), Math.sign(y2 - y1)]
  const head = k.s.label * 0.42
  k.path(`M${x1} ${y1}L${x2} ${y2}M${x2 - dx * head - dy * head} ${y2 - dy * head - dx * head}L${x2} ${y2}L${x2 - dx * head + dy * head} ${y2 - dy * head + dx * head}`, { stroke, width: 2 })
}

// ---- Figures --------------------------------------------------------------------------------------

/** Rows divided by hairlines: a title, its number, and its words. */
const table = { label: 'Ruled table', capacity: 6, draw: (k, box, book, { items }) => {
  const each = box.height / items.length
  const pad = Math.min(box.width * 0.055, each * 0.3)
  items.forEach((item, index) => {
    const y = box.y + index * each
    if (index) k.rule(box.x, y, box.x + box.width, y, { stroke: edgeOn(k), width: 2 })
    k.para(item.title, box.x + pad, y + pad, box.width * 0.24 - pad, { size: k.s.lead, font: 'heading', line: 1.2, maxHeight: each - pad * 1.4 })
    if (items.length > 1) caps(k, String(index + 1).padStart(2, '0'), box.x + box.width * 0.27, y + pad + k.s.lead * 0.78, { colour: leadOn(k) })
    k.para(item.text, box.x + box.width * 0.365, y + pad, box.width * 0.635 - pad, { size: items.length > 2 ? k.s.lead : k.s.heading, line: 1.25, maxHeight: each - pad * 1.4 })
  })
} }

/** Labelled groups of rules, one under another. */
const labelled = { label: 'Labelled rules', capacity: 3, draw: (k, box, book, { items }) => {
  if (!items.length) { k.para(book.guidance.voice.summary, box.x, box.y, box.width, { size: k.s.heading, font: 'heading', line: 1.16, maxHeight: box.height }); return }
  const each = box.height / items.length
  items.forEach((item, index) => {
    const y = box.y + index * each
    const top = heading(k, item.title, box.x, y, box.width, { note: item.text }) + k.s.body
    const lines = [...item.do, ...item.dont.map((line) => `**Not:** ${line}`)]
    k.para(lines.length ? lines : [item.text], box.x, top, box.width, { size: k.s.lead * 0.92, line: 1.25, gap: 0.6, maxHeight: y + each - top - k.s.body })
  })
} }

/** The logo plain on a tint, then with its margin: filled corners, double outline, and a scale. */
const corners = { label: 'Filled corners', draw: (k, box, book) => {
  const { ratio, measure } = book.guidance.clearSpace
  const gap = box.height * 0.06
  const scaleRoom = k.s.label * 8
  const each = (box.height - gap - k.s.small * 3) / 2
  const scale = Math.min((box.width - scaleRoom) / (book.logo.width + 2 * ratio * book.logo.height), each / (book.logo.height * (1 + 2 * ratio)))
  const [w, h] = [book.logo.width * scale, book.logo.height * scale]
  const m = h * ratio
  const x = box.x
  k.panel({ x, y: box.y, width: w + 2 * m, height: h + 2 * m }, 'light', { radius: 0 }).logo({ x: x + m, y: box.y + m, width: w, height: h })
  const y = box.y + h + 2 * m + gap
  const stroke = k.accent
  k.logo({ x: x + m, y: y + m, width: w, height: h })
  k.rect(x, y, w + 2 * m, h + 2 * m, { stroke, width: 3 })
  k.rect(x + m, y + m, w, h, { stroke, width: 2 })
  for (const cx of [x, x + m + w]) for (const cy of [y, y + m + h]) k.rect(cx, cy, m, m, { fill: stroke })
  const ruler = x + w + 2 * m + k.s.label * 1.6
  for (const [from, to, label] of [[y + m, y + m + h, '1.0x'], [y + m + h, y + 2 * m + h, `${Math.round(ratio * 100) / 100}x`]]) {
    k.rule(ruler, from + 3, ruler, to - 3, { stroke: edgeOn(k), width: 2 })
    k.rule(ruler, (from + to) / 2, ruler + k.s.label, (from + to) / 2, { stroke: edgeOn(k), width: 2 })
    caps(k, label, ruler + k.s.label * 1.6, (from + to) / 2 + k.s.label * 0.35)
  }
  k.text(`x = the logo’s height. Margin: ${measure}.`, x, y + h + 2 * m + k.s.small * 2.2, { size: k.s.small, colour: k.muted, maxWidth: box.width })
} }

/** Page shapes of different sizes standing on one line, with their grid drawn and the logo on it. */
const gridSheets = { label: 'Sheets with their grid', draw: (k, box, book) => {
  const grids = [...book.guidance.grids.items.slice(0, 3)].sort((a, b) => b.width / b.height - a.width / a.height)
  const share = [0.4, 0.62, 1].slice(-grids.length)
  const gap = box.width * 0.045
  const wide = grids.reduce((sum, grid, index) => sum + share[index] * grid.width / grid.height, 0)
  const full = Math.min(box.height - k.s.label * 2, (box.width - gap * (grids.length - 1)) / wide)
  let x = box.x + box.width - wide * full - gap * (grids.length - 1)
  grids.forEach((grid, index) => {
    const h = full * share[index]
    const w = h * grid.width / grid.height
    const y = box.y + box.height - h
    caps(k, grid.label, x, y - k.s.label * 0.8, { maxWidth: w })
    const frame = k.panel({ x, y, width: w, height: h }, 'light', { radius: 0, stroke: edgeOn(k) })
    const margin = Math.min(w, h) * 0.06
    const live = { x: x + margin, y: y + margin, width: w - 2 * margin, height: h - 2 * margin }
    const p = frame.panel(live, 'reverse', { radius: 0 })
    for (const [count, across] of [[grid.columns, true], [grid.rows, false]]) for (let line = 1; line < count; line++) {
      const at = across ? live.x + live.width * line / count : live.y + live.height * line / count
      const tone = { stroke: line % 2 ? p.line : p.accent, width: line % 2 ? 1 : 2 }
      if (across) p.rule(at, live.y, at, live.y + live.height, tone)
      else p.rule(live.x, at, live.x + live.width, at, tone)
    }
    const place = grid.logo ?? book.guidance.placement.positions[0]
    const size = p.logoSize({ width: live.width * 0.5, height: live.height * 0.16 })
    p.logo(cornerOf(live, place, size.width, size.height))
    x += w + gap
  })
} }

/** Up to three paints for the logo on a ground: the usual one, then the strongest of the rest. */
const themePaints = (brand, ground) => {
  const reads = (paint) => { const spec = brand.colourways?.[paint.colourway]; return Math.min(...(spec ? (spec.all ? [spec.all] : Object.values(spec.roles)) : [paint.colour]).map((value) => contrast(colour(brand, value), ground))) }
  const usual = logoPaintOn(brand, ground)
  const rest = paintOptions(brand).filter((paint) => paint.raster && paint.id !== usual.id && reads(paint) >= 3)
  return [usual, ...rest.sort((a, b) => reads(b) - reads(a)).slice(0, 2)]
}

/** The logo in each paint that reads, on the page's three grounds, with a key beside each. */
const themes = { label: 'Three page themes', draw: (k, box, book) => {
  const { brand } = book
  const grounds = [...new Set(['paper', 'light', 'ink'].map((role) => k.c(role)))]
  const key = box.width * 0.3
  k.rule(box.x + key, box.y, box.x + key, box.y + box.height, { stroke: edgeOn(k), width: 2 })
  cells(box, grounds.length, { columns: 1, gap: 0 }).forEach((cell, index) => {
    const p = k.panel({ ...cell, x: cell.x + key, width: cell.width - key }, grounds[index], { radius: 0, stroke: edgeOn(k) })
    const paints = themePaints(brand, grounds[index])
    const x = cell.x + key * 0.08
    const top = cell.y + cell.height * 0.16
    k.text(book.palette.find((entry) => entry.hex === grounds[index].toUpperCase())?.name ?? ['Page', 'Light', 'Dark'][index], x, top + k.s.lead * 0.74, { size: k.s.lead, maxWidth: key * 0.86 })
    paints.forEach((paint, row) => {
      const y = top + k.s.lead * 1.7 + row * k.s.label * 2
      k.rect(x, y, k.s.label * 1.2, k.s.label * 1.2, { fill: paint.colourway ? brand.colourways[paint.colourway].all ?? 'ink' : paint.colour, stroke: edgeOn(k) })
      caps(k, paint.label, x + k.s.label * 2, y + k.s.label * 0.95, { maxWidth: key * 0.84 - k.s.label * 2 })
    })
    const slot = (cell.width - key) * 0.9 / paints.length
    paints.forEach((paint, column) => p.symbol({ x: cell.x + key + (cell.width - key) * 0.05 + column * slot + slot * 0.13, y: cell.y + cell.height * 0.18, width: slot * 0.74, height: cell.height * 0.64 }, { paint: paint.id }))
  })
} }

/** Each fault under its own labelled rule. */
const faults = { label: 'Labelled faults', capacity: 9, draw: (k, box, book, { items }) => {
  const columns = items.length > 6 ? 3 : 2
  const head = k.s.label * 2.4
  const rows = Math.ceil(items.length / columns)
  const gap = k.s.label * 2.2
  const h = Math.min((box.height - gap * (rows - 1)) / rows - head, (box.width - gap * (columns - 1)) / columns * MISUSE_TILE.height / MISUSE_TILE.width)
  const w = h * MISUSE_TILE.width / MISUSE_TILE.height
  const step = Math.min(w + gap * 3, (box.width + gap) / columns)
  items.forEach((item, index) => {
    const x = box.x + (index % columns) * step
    const y = box.y + Math.floor(index / columns) * (h + head + gap)
    const top = heading(k, item.label.replace(/^Don.t (use |add |lose )?/, ''), x, y, w, { note: MISUSE_SENTENCES[item.id] }) + k.s.label * 0.7
    const tile = misuseArt(k.ctx, item.id, { prefix: k.uid('fault') })
    if (tile) k.group({ x, y: top, scale: h / MISUSE_TILE.height }, (inner) => inner.raw(tile.art))
    k.rect(x, top, w, h, { stroke: edgeOn(k), width: 2 })
  })
} }

/** Lockups on the bare page, each under a labelled rule, all drawn to a similar scale. */
const lockups = { label: 'Labelled lockups', capacity: 9, draw: (k, box, book, { items }) => {
  const grid = cells(box, items.length, { columns: Math.min(3, Math.ceil(items.length / 2)) || 1, gap: k.s.label * 4, rowGap: k.s.label * 2.6 })
  const head = k.s.label * 4
  const room = { width: grid[0].width * 0.92, height: grid[0].height - head }
  const fits = items.map((logo) => Math.min(room.width / logo.width, room.height / logo.height))
  const shared = Math.min(...fits)
  items.forEach((logo, index) => {
    const cell = grid[index]
    const use = book.brand.signatures?.find((entry) => entry.id === logo.options.signature)?.use
    const top = heading(k, logo.label, cell.x, cell.y, cell.width) + k.s.label
    const note = use ? k.para(use, cell.x, top, cell.width, { size: k.s.small, colour: k.muted, line: 1.35, maxHeight: head * 0.6 }).bottom + k.s.label * 0.6 : top
    const scale = Math.min(shared * 1.5, (cell.y + cell.height - note - k.s.label) / logo.height, fits[index])
    k.logo({ x: cell.x, y: note + k.s.label, width: logo.width * scale, height: logo.height * scale }, { logo, align: 'start', valign: 'top' })
  })
} }

/** Yes leads right to an answer, no leads down, and the last no runs along to the main logo. */
const flow = { label: 'Yes and no flow', capacity: 5, draw: (k, box, book, { items, part, parts }) => {
  const last = part === parts
  const each = box.height / (items.length + (last ? 1 : 0))
  const [ask, answer] = [box.width * 0.4, box.x + box.width * 0.62]
  const yes = box.x + box.width * 0.45
  const lead = leadOn(k)
  items.forEach((item, index) => {
    const y = box.y + index * each
    const base = y + k.s.lead * 0.78
    const question = k.para(item.question, box.x, y, ask, { size: k.s.lead, line: 1.25, maxHeight: each * 0.5 })
    const label = caps(k, 'Yes', yes, base, { colour: lead })
    arrow(k, label.x + label.width + k.s.label * 0.8, base - k.s.label * 0.36, answer - box.width * 0.04, base - k.s.label * 0.36, lead)
    const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo)
    const words = { x: answer, y, width: box.x + box.width - answer }
    if (logo) words.y += k.logo({ ...words, height: Math.min(each * 0.34, k.s.lead * 2.2) }, { logo, align: 'start', valign: 'top' }).height + k.s.label
    k.para(item.yes, words.x, words.y, words.width, { size: k.s.lead * (logo ? 0.75 : 1), colour: logo ? k.muted : k.ink, line: 1.25, maxHeight: y + each * 0.8 - words.y })
    const down = Math.max(question.bottom + k.s.label * 1.6, y + each * 0.56)
    const final = last && index === items.length - 1
    caps(k, 'No', box.x, down, final ? { colour: lead } : undefined)
    if (!final) arrow(k, box.x + k.s.label * 0.5, down + k.s.label * 0.6, box.x + k.s.label * 0.5, y + each - k.s.label * 0.6, edgeOn(k))
    else {
      const end = y + each * 1.55
      k.path(`M${box.x + k.s.label * 0.5} ${down + k.s.label * 0.6}V${end}`, { stroke: lead, width: 2 })
      arrow(k, box.x + k.s.label * 0.5, end, answer - box.width * 0.04, end, lead)
      const mark = k.logo({ x: answer, y: y + each * 1.18, width: box.x + box.width - answer, height: each * (item.no ? 0.5 : 0.7) }, { align: 'start' })
      if (item.no) k.para(item.no, answer, mark.y + mark.height + k.s.label, box.x + box.width - answer, { size: k.s.lead * 0.75, colour: k.muted, maxHeight: box.y + box.height - mark.y - mark.height - k.s.label })
    }
  })
} }

const answers = { label: 'Questions and answers', capacity: 7, draw: (k, box, book, { items }) => {
  const each = Math.min(box.height / items.length, k.s.lead * 7)
  items.forEach((item, index) => {
    const y = box.y + index * each
    const question = k.para(item.question, box.x, y, box.width, { size: k.s.lead, line: 1.2, maxHeight: each * 0.4 })
    k.para(item.answer, box.x, question.bottom + k.s.lead * 0.5, box.width, { size: k.s.lead * 0.92, colour: k.muted, line: 1.3, maxHeight: y + each - question.bottom - k.s.lead * 1.4 })
    if (index < items.length - 1) k.rule(box.x, y + each - k.s.lead * 0.7, box.x + box.width, y + each - k.s.lead * 0.7, { stroke: edgeOn(k), width: 2 })
  })
} }

/** Ticked and barred rules in two columns, the sign standing well clear of the words. */
const usage = (rulesOf) => ({ label: 'Ticks and bars', draw: (k, box, book) => {
  const rules = rulesOf(book)
  const columns = [[rules.do, tickMark], [rules.dont, stopMark]].filter(([items]) => items.length)
  const w = (box.width - k.s.lead * 2) / 2
  const sign = k.s.lead * 1.2
  const indent = Math.min(w * 0.22, k.s.lead * 4.6)
  const rows = Math.max(...columns.map(([items]) => items.length))
  const each = Math.min(box.height / rows, k.s.lead * 6.6)
  columns.forEach(([items, mark], column) => items.forEach((item, row) => {
    const x = box.x + column * (w + k.s.lead * 2)
    const y = box.y + row * each
    mark(k, x, y, sign)
    k.para(item, x + indent, y, w - indent, { size: k.s.lead, line: 1.25, maxHeight: each - k.s.lead * 0.7 })
  }))
} })

/**
 * Swatches that fill the box edge to edge: the first two colours large, then one column to a family
 * ("Red 1", "Red 2"…) or to a group, with group names along the top when there is more than one.
 */
const swatches = { label: 'Edge-to-edge table', capacity: 36, draw: (k, box, book, { items, part }) => {
  const columns = []
  const split = (entries, group) => { const count = Math.ceil(entries.length / 6); const per = Math.ceil(entries.length / count); for (let at = 0; at < entries.length; at += per) columns.push({ entries: entries.slice(at, at + per), group, weight: 1 }) }
  const wide = part === 1 && items.length > 2
  if (wide) columns.push({ entries: items.slice(0, 2), group: items[0].group, weight: 2.2 })
  const families = new Map()
  for (const entry of items.slice(wide ? 2 : 0)) { const family = `${entry.group}/${/\d$/.test(entry.name) ? entry.name.replace(/[\s-]*\d+$/, '') : ''}`; families.set(family, [...(families.get(family) ?? []), entry]) }
  if (families.size > 7) split(items.slice(wide ? 2 : 0), items[0].group)
  else for (const entries of families.values()) split(entries, entries[0].group)
  const named = new Set(columns.map((column) => column.group)).size > 1
  const head = named ? k.s.label * 3.6 : 0
  const unit = box.width / columns.reduce((sum, column) => sum + column.weight, 0)
  let x = box.x
  let group = null
  columns.forEach((column, index) => {
    const w = unit * column.weight
    if (named && column.group !== group) {
      group = column.group
      const span = columns.slice(index).reduce(({ width, open }, entry) => (open && entry.group === group ? { width: width + unit * entry.weight, open } : { width, open: false }), { width: 0, open: true }).width
      caps(k, group, x + k.s.label, box.y + head * 0.62, { colour: k.ink, maxWidth: span - k.s.label * 2, min: 7 })
    }
    const h = (box.height - head) / column.entries.length
    column.entries.forEach((entry, row) => {
      const cell = { x, y: box.y + head + row * h, width: w, height: h }
      const p = k.panel(cell, entry.hex, { radius: 0, stroke: edgeOn(k) })
      const rows = colourSpecs(entry).map(([key, value]) => [key === 'Pantone' ? 'Spot' : key, key === 'Hex' ? value.slice(1) : key === 'RGB' ? value.replaceAll(' ', '/') : key === 'CMYK' ? value.replace(/[CMY](\d+) /g, '$1/').replace('K', '') : value])
      const chars = 5 + Math.max(...rows.map(([, value]) => value.length))
      const one = k.measure('0', { font: 'label', size: 1, tracking: 0.02 })
      const pad = Math.min(k.s.label * (column.weight > 1 ? 2 : 1), w * 0.08)
      const size = Math.min(k.s.label, (w - 2 * pad) / (chars * one), (h - pad) / (rows.length * 1.12 + 2.6))
      caps(p, entry.name, x + pad, cell.y + pad + size * 0.74, { size, colour: p.ink, maxWidth: w - 2 * pad, min: size * 0.6 })
      rows.forEach(([key, value], line) => {
        const base = cell.y + pad + size * (3.1 + line * 1.12)
        caps(p, key, x + pad, base, { size, tracking: 0.02 })
        caps(p, value, x + pad + size * one * 5, base, { size, tracking: 0.02, colour: p.ink, maxWidth: w - 2 * pad - size * one * 5 + 1, min: size * 0.6 })
      })
    })
    x += w
  })
} }

/** One hundred rounded squares, shared out in the proportions given, and a key. */
const squares = { label: 'A hundred squares', draw: (k, box, book) => {
  const total = book.proportions.reduce((sum, entry) => sum + entry.share, 0)
  const key = k.s.label * 5
  const [columns, rows] = [20, 5]
  const step = Math.min(box.width / columns, (box.height - key) / rows)
  let filled = 0
  let running = 0
  for (const entry of book.proportions) {
    running += entry.share
    for (const until = Math.round(running / total * 100); filled < until; filled++) k.rect(box.x + Math.floor(filled / rows) * step, box.y + (filled % rows) * step, step * 0.95, step * 0.95, { fill: entry.hex, radius: step * 0.2, stroke: k.contrast(entry.hex, k.ground) < 1.2 ? edgeOn(k) : undefined })
  }
  cells({ x: box.x, y: box.y + rows * step + key * 0.4, width: columns * step, height: key * 0.6 }, book.proportions.length, { columns: book.proportions.length, gap: 12 }).forEach((cell, index) => {
    const entry = book.proportions[index]
    k.rect(cell.x, cell.y, k.s.label * 1.2, k.s.label * 1.2, { fill: entry.hex, stroke: edgeOn(k) })
    k.text(`${Math.round(entry.share / total * 100)}%`, cell.x + k.s.label * 1.8, cell.y + k.s.label, { size: k.s.body, font: 'heading' })
    caps(k, entry.name, cell.x, cell.y + k.s.label * 2.7, { maxWidth: cell.width, min: 6 })
  })
} }

/** The approved text colours on each ground, large and small, with their grade. */
const textPanels = { label: 'Text on each ground', capacity: 6, draw: (k, box, book, { items }) => {
  const foot = k.s.lead * 2
  cells(box, items.length, { columns: Math.min(3, items.length), gap: k.s.lead * 1.2, rowGap: k.s.lead }).forEach((cell, index) => {
    const { ground, name, texts } = items[index]
    const p = k.panel({ ...cell, height: cell.height - foot }, ground, { radius: 0, stroke: edgeOn(k) })
    const shown = texts.filter((pair) => pair.ratio >= 3).slice(0, 3)
    const pad = cell.width * 0.055
    const [x, w, tall] = [cell.x + pad, cell.width - 2 * pad, cell.height - foot - 2 * pad]
    const grade = k.s.label * 6.4
    const step = tall * 0.6 / shown.length
    const size = Math.min(k.s.title, step * 0.84, ...shown.map((pair) => (w - grade) / k.measure(pair.textName, { font: 'title', size: 1 })))
    const line = cell.y + pad + tall * 0.64
    k.rule(x, line, x + w, line, { stroke: p.line, width: 2 })
    shown.forEach((pair, row) => {
      const [big, small] = [cell.y + pad + step * (row + 0.78), line + tall * 0.36 * (row + 0.8) / shown.length]
      p.text(pair.textName, x, big, { size, font: 'title', colour: size >= 24 || pair.ratio >= 4.5 ? pair.text : p.ink })
      p.text(pair.textName, x, small, { size: Math.min(k.s.lead * 0.9, tall * 0.08), colour: pair.ratio >= 4.5 ? pair.text : p.ink, maxWidth: w - grade })
      caps(p, gradeOf(pair.ratio), x + w, big, { colour: p.ink, anchor: 'end', maxWidth: grade })
      caps(p, pair.ratio >= 4.5 ? gradeOf(pair.ratio) : 'Large only', x + w, small, { colour: p.ink, anchor: 'end', maxWidth: grade })
    })
    k.text(name, cell.x, cell.y + cell.height - k.s.lead * 0.6, { size: k.s.lead, colour: k.muted, maxWidth: cell.width })
  })
} }

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#%&$()?!'
/** Each family as one unbroken run of characters, as large as its space allows. */
const alphabet = { label: 'Unbroken alphabet', capacity: 3, draw: (k, box, book, { items }) => {
  const each = box.height / items.length
  items.forEach((face, index) => {
    const font = face.weights[0].role
    const y = heading(k, face.family, box.x, box.y + index * each, box.width, { note: face.weights.map((weight) => weight.name).join(', ') }) + k.s.label
    const tall = box.y + (index + 1) * each - y - k.s.lead
    const linesAt = (size) => { const lines = ['']; for (const letter of ALPHABET) { if (k.measure(lines.at(-1) + letter, { font, size }) > box.width) lines.push(''); lines[lines.length - 1] += letter } return lines }
    let size = k.s.title
    while (linesAt(size).length * size * 1.1 > tall && size > k.s.small) size *= 0.96
    linesAt(size).forEach((line, row) => k.text(line, box.x, y + size * (0.9 + row * 1.1), { size, font }))
  })
} }

/** Every level under its own labelled rule, at its true size where the page allows. */
const scale = { label: 'Scale on rules', capacity: 7, draw: (k, box, book, { items }) => {
  const spec = (item) => `${k.faceName(item.font)}  •  ${item.size}${item.line ? `/${Math.round(item.line < 4 ? item.line * item.size : item.line)}` : ''}${item.use ? `  •  ${item.use}` : ''}`
  const options = (item, factor) => ({ size: Math.max(k.s.small, item.size * factor), font: item.font, line: item.line && item.line < 4 ? Math.max(1, item.line) : 1.25, caps: item.caps, tracking: item.tracking })
  const head = k.s.label * 2.6
  const heights = (factor) => items.map((item) => head + k.para(item.sample ?? item.label, 0, 0, box.width, { ...options(item, factor), dry: true }).height)
  const sum = (factor) => heights(factor).reduce((a, b) => a + b, 0)
  let factor = Math.min(1.2 * k.W / W, k.s.title * 1.3 / Math.max(...items.map((item) => item.size)))
  while (sum(factor) + items.length * k.s.label > box.height && factor > 0.1) factor *= 0.95
  const gap = Math.min(k.s.lead * 1.8, (box.height - sum(factor)) / items.length)
  let y = box.y
  heights(factor).forEach((height, index) => {
    const item = items[index]
    heading(k, item.label, box.x, y, box.width, { note: spec(item) })
    k.para(item.sample ?? item.label, box.x, y + head, box.width, options(item, factor))
    y += height + gap
  })
} }

/** One page shape with its margins and divisions drawn over it and named beside it. */
const annotated = { label: 'Annotated page', capacity: 4, draw: (k, box, book, { items }) => {
  const [first, ...rest] = items
  const side = box.width * 0.23
  const middle = { x: box.x + side + k.s.lead, y: box.y, width: box.width - 2 * side - 2 * k.s.lead, height: box.height }
  const unit = Math.min(middle.width / first.width, middle.height / first.height)
  const sheet = { x: middle.x + (middle.width - first.width * unit) / 2, y: box.y, width: first.width * unit, height: first.height * unit }
  const lines = (p, grid, at, scaleBy) => {
    const margin = grid.margin * scaleBy
    const live = inset(at, margin)
    for (let i = 1; i < grid.columns; i++) p.rule(at.x + at.width * i / grid.columns, at.y, at.x + at.width * i / grid.columns, at.y + at.height, { stroke: '#D92D20', width: 1.5 })
    for (let i = 1; i < grid.rows; i++) p.rule(at.x, at.y + at.height * i / grid.rows, at.x + at.width, at.y + at.height * i / grid.rows, { stroke: '#D92D20', width: 1.5 })
    for (const x of [live.x, live.x + live.width]) p.rule(x, at.y, x, at.y + at.height, { stroke: p.accent, width: 3 })
    for (const y of [live.y, live.y + live.height]) p.rule(at.x, y, at.x + at.width, y, { stroke: p.accent, width: 3 })
    return live
  }
  const p = k.panel(sheet, 'reverse', { radius: 0, stroke: edgeOn(k) })
  p.rect(sheet.x, sheet.y + sheet.height / 2, sheet.width, sheet.height / 2, { fill: 'light' })
  const live = lines(p, first, sheet, unit)
  const size = p.logoSize({ width: live.width * 0.4, height: live.height * 0.16 })
  p.logo(cornerOf(live, first.logo ?? book.guidance.placement.positions[0], size.width, size.height), { opacity: 0.4 })
  const mm = (value) => `${Math.round(value * 10) / 10} mm`
  const right = { x: middle.x + middle.width + k.s.lead, width: side }
  const words = [['Margin', `${mm(first.margin)} on every side.`], ['Columns', `${first.columns} across${first.gutter ? `, ${mm(first.gutter)} apart` : ''}.`], ['Rows', `${first.rows} down.`]]
  words.forEach(([title, text], index) => {
    const y = sheet.y + sheet.height * (0.03 + index * 0.33)
    k.rule(sheet.x + sheet.width + 6, y + k.s.label * 0.4, right.x - 8, y + k.s.label * 0.4, { stroke: edgeOn(k), width: 2 })
    caps(k, title, right.x, y + k.s.label * 0.8, { maxWidth: right.width })
    k.para(text, right.x, y + k.s.label * 1.8, right.width, { size: k.s.body, colour: k.muted, maxHeight: sheet.height * 0.24 })
  })
  caps(k, first.label, box.x, box.y + k.s.label * 0.8, { maxWidth: side })
  k.para(first.note ?? `${mm(first.width)} × ${mm(first.height)}`, box.x, box.y + k.s.label * 1.8, side, { size: k.s.body, colour: k.muted, maxHeight: box.height * 0.2 })
  const small = cells({ x: box.x, y: box.y + box.height * 0.34, width: side * 0.8, height: box.height * 0.66 }, 3, { columns: 1, gap: k.s.label })
  rest.forEach((grid, index) => {
    const cell = small[index + 3 - rest.length]
    const fit = Math.min(cell.width / grid.width, (cell.height - k.s.label * 2.4) / grid.height)
    const at = { x: cell.x, y: cell.y, width: grid.width * fit, height: grid.height * fit }
    lines(k.panel(at, 'reverse', { radius: 0, stroke: edgeOn(k) }), grid, at, fit)
    caps(k, grid.label, cell.x, at.y + at.height + k.s.label * 1.6, { maxWidth: side })
  })
} }

/** Supporting patterns edge to edge, each under a named strip. */
const textures = { label: 'Edge-to-edge textures', draw: (k, box, book) => {
  const count = Math.max(1, Math.min(6, book.patterns.length))
  const strip = k.s.label * 3.4
  const rows = Math.ceil(count / 2)
  const h = box.height / rows
  for (let index = 0; index < count; index++) {
    // An odd one out leads, at full width.
    const lead = count % 2 === 1
    const place = lead ? index + (index > 0 ? 1 : 0) : index
    const w = lead && index === 0 ? box.width : box.width / 2
    const [x, y] = [box.x + (place % 2) * box.width / 2, box.y + Math.floor(place / 2) * h]
    const name = String(book.patterns[index]?.title ?? book.patterns[index]?.id ?? book.name).split(' / ').at(-1).replaceAll('-', ' ')
    caps(k, name, x + k.s.label, y + strip * 0.62, { colour: k.ink, maxWidth: w - k.s.label * 2 })
    k.pattern({ x, y: y + strip, width: w, height: h - strip }, { index })
    k.rect(x, y, w, h, { stroke: edgeOn(k), width: 2 })
  }
} }

/** The same icons on dark, page, tinted and white panels, side by side. */
const iconThemes = { label: 'Icons on four grounds', capacity: 12, draw: (k, box, book, { items }) => {
  const tint = k.shades(k.c('primary')).find((shade) => shade.stop === 100).hex
  const panel = { ...box, height: box.height - k.s.lead * 2.4 }
  cells(panel, 4, { columns: 4, gap: 0 }).forEach((cell, index) => {
    const p = k.panel(cell, ['ink', sheetOf(book.brand), tint, 'reverse'][index], { radius: 0, stroke: edgeOn(k) })
    cells(inset(cell, cell.width * 0.08), items.length, { columns: 3, gap: 0 }).forEach((slot, at) => {
      const side = Math.min(slot.width * 0.62, slot.height * 0.62)
      const size = items[at].size ?? book.brand.icons.size ?? 64
      p.raw(`<g color="${p.ink}">`)
      p.nested(`icons/${items[at].id}`, { x: slot.x + (slot.width - side) / 2, y: slot.y + (slot.height - side) / 2, width: side, height: side }, { width: size, height: size, frame: false })
      p.raw('</g>')
    })
    k.text(['Dark', 'Page', 'Tint', 'White'][index], cell.x, box.y + box.height - k.s.lead * 0.8, { size: k.s.body, colour: k.muted })
  })
} }

/** Uneven pictures packed close, each with its caption set small beneath. */
const mosaic = { label: 'Packed pictures', capacity: 6, draw: (k, box, book, { items, part }) => {
  const gap = k.s.label * 0.5
  const rows = items.length > 2 ? [items.slice(0, Math.ceil(items.length / 2)), items.slice(Math.ceil(items.length / 2))] : [items]
  const h = (box.height - gap * (rows.length - 1)) / rows.length
  let index = (part - 1) * items.length
  rows.forEach((row, line) => {
    const weights = row.map((_, at) => ((at + line) % 2 ? 1 : 1.5))
    const unit = (box.width - gap * (row.length - 1)) / weights.reduce((a, b) => a + b, 0)
    const caption = row.some((item) => item.title) ? k.s.small * 6.4 : 0
    let x = box.x
    row.forEach((item, at) => {
      const cell = { x, y: box.y + line * (h + gap), width: weights[at] * unit, height: h - caption }
      k.photo(cell, { index: index++, radius: 0 })
      if (item.title) {
        const title = caps(k, item.title, x, cell.y + cell.height + k.s.label * 1.9, { colour: k.ink, maxWidth: cell.width - 8 })
        k.para(item.text, x, title.bottom + k.s.small * 0.5, Math.min(cell.width - 24, k.s.small * 34), { size: k.s.small, colour: k.muted, line: 1.35, maxHeight: caption - k.s.small * 2.8 })
      }
      x += cell.width + gap
    })
  })
} }

/** The symbols together, then the full names, bracketed and named beneath. */
const partnership = { label: 'Bracketed lockups', draw: (k, box, book) => {
  const partner = book.guidance.partners.names[0] ?? 'Partner logo'
  const { separator } = book.guidance.partners
  const between = (x, y, h) => {
    if (separator === 'rule') k.rule(x, y, x, y + h, { stroke: k.muted, width: 2 })
    else if (separator !== 'space') k.group({ x, y: y + h / 2, rotate: separator === 'times' ? 45 : 0 }, (inner) => { const r = h * 0.12; inner.path(`M${-r} 0H${r}M0 ${-r}V${r}`, { stroke: k.muted, width: Math.max(2, h * 0.03) }) })
  }
  const row = (y, height, own, theirs, label) => {
    const scaleBy = Math.min(height, own.width / own.ratio)
    const top = y + (height - scaleBy) / 2
    const gap = Math.min(scaleBy * 0.45, box.width * 0.07)
    const mine = own.draw({ x: box.x, y: top, width: own.width, height: scaleBy })
    between(box.x + mine.width + gap, top, scaleBy)
    const other = { x: box.x + mine.width + 2 * gap, y: top, width: Math.min(theirs(scaleBy), box.width - mine.width - 2 * gap), height: scaleBy }
    k.rect(other.x, other.y, other.width, other.height, { stroke: k.muted, dash: '8 6', width: 2 })
    k.text(label, other.x + other.width / 2, top + scaleBy / 2 + k.s.lead * 0.34, { size: k.s.lead, font: 'heading', colour: k.muted, anchor: 'middle', maxWidth: other.width * 0.86 })
    return { mine, other, bottom: top + scaleBy }
  }
  const mark = book.symbol ? { ratio: book.symbol.viewBox[2] / book.symbol.viewBox[3], draw: (at) => k.symbol(at, { align: 'start' }) } : null
  let y = box.y
  if (mark) {
    const top = heading(k, 'Symbols', box.x, y, box.width * 0.55, { note: 'The usual form' }) + k.s.lead * 1.4
    row(top, box.height * 0.2, { ...mark, width: box.width * 0.24 }, (h) => h, 'Partner')
    y = box.y + box.height * 0.46
  }
  const top = heading(k, 'Full names', box.x, y, box.width, { note: 'Where the name has to be read' }) + k.s.lead * 1.4
  const { mine, other, bottom } = row(top, box.height * 0.2, { width: box.width * 0.46, ratio: book.logo.width / book.logo.height, draw: (at) => k.logo(at, { align: 'start' }) }, () => box.width * 0.42, partner)
  for (const [x, w, label] of [[box.x, mine.width, 'Full logo'], [other.x, other.width, 'Partner, equal optical size']]) {
    const base = bottom + k.s.lead
    k.path(`M${x} ${base - 8}V${base}H${x + w}V${base - 8}`, { stroke: edgeOn(k), width: 2 })
    caps(k, label, x + w / 2, base + k.s.label * 1.8, { anchor: 'middle', maxWidth: w })
  }
} }

const byTopic = (id) => usage((book) => book.guidance[id])

// ---- Page parts -----------------------------------------------------------------------------------

/** The bar: symbol, book title and chapter in cells, page number at the far end, accent rule beneath. */
const bar = (k, page, { label = page.chapter?.label, part } = {}) => {
  const { book } = page
  const cell = book.symbol ? BAR : Math.min(190, k.logoSize({ width: 166, height: 34 }).width + 24)
  k.symbol({ x: 12, y: 12, width: cell - 24, height: BAR - 24 })
  let x = cell
  const divide = () => k.rule(x, 0, x, BAR, { stroke: edgeOn(k), width: 2 })
  divide()
  for (const [value, most] of [[book.title, 560], [label, 420], [part, 120]]) {
    if (!value) continue
    x += 24 + Math.max(80, caps(k, value, x + 24, BAR / 2 + k.s.label * 0.36, { colour: k.ink, maxWidth: most }).width) + 24
    divide()
  }
  const number = caps(k, String(page.number), W - 24, BAR / 2 + k.s.label * 0.36, { colour: leadOn(k), anchor: 'end' })
  caps(k, 'Pg', number.x - 16, BAR / 2 + k.s.label * 0.36, { anchor: 'end' })
  const lead = k.contrast(k.c('primary'), k.ground) >= 1.3 ? k.c('primary') : k.accent
  k.rule(0, BAR, W, BAR, { stroke: lead, width: 3 })
}
const partOf = (page) => (page.parts > 1 ? `${page.part} of ${page.parts}` : null)

/** Small print under a rule at the foot of a column. Returns its top. */
const footnote = (k, notes, x, w, most) => {
  if (!notes.length) return H - M
  const height = k.para(notes, x, 0, w, { size: k.s.small, line: 1.55, maxHeight: most, dry: true }).height
  const top = H - M - Math.min(height, most)
  k.rule(x, top - 28, x + w, top - 28, { stroke: edgeOn(k), width: 2 })
  k.para(notes, x, top, w, { size: k.s.small, line: 1.55, colour: k.muted, maxHeight: most })
  return top - 28
}
/** A quiet title over its paragraph. */
const quietWords = (k, section, x, y, w, bottom) => {
  const head = k.para(section.title, x, y, w, { size: k.s.lead + 1, font: 'title', line: 1.2, maxHeight: 100 })
  return k.para(section.text, x, head.bottom + 18, w, { line: 1.45, maxHeight: bottom - head.bottom - 18 }).bottom
}
/** A statement: the heading and the paragraph at one large size, the paragraph muted. */
const statementWords = (k, section, x, y, w, bottom) => {
  const head = k.para(section.title, x, y, w, { size: k.s.heading, font: 'heading', line: 1.16, maxHeight: 190 })
  return k.para(section.text, x, head.bottom + 14, w, { size: k.s.heading, font: 'heading', bold: 'heading', line: 1.16, colour: k.muted, maxHeight: bottom - head.bottom - 14 }).bottom
}

/** Bars for the sizes on a type scale page, tallest first, with their names set on end. */
const sizeBars = (k, items, box) => {
  const step = Math.min(50, box.width / items.length)
  const most = Math.max(...items.map((item) => item.size))
  const names = 128
  items.forEach((item, index) => {
    const x = box.x + index * step
    const h = Math.max(4, (box.height - names) * item.size / most)
    k.rect(x, box.y + box.height - names - h, step * 0.52, h, { fill: k.accent })
    k.group({ x: x + step * 0.1, y: box.y + box.height - names + 14, rotate: 90 }, (inner) => {
      const name = caps(inner, item.label, 0, 0, { size: 13, colour: k.ink, maxWidth: 76, min: 7 })
      inner.text(String(item.size), name.width + 10, 0, { size: 13, colour: k.muted })
    })
  })
}

/** A pale field of isometric blocks in the lead colour, some with the symbol lying on top. */
const blocks = (k) => {
  const shades = k.shades(k.c('primary'))
  const at = (stop) => shades.find((shade) => shade.stop === stop).hex
  const sky = k.uid('sky')
  k.raw(`<defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0.2" stop-color="${k.ground}"/><stop offset="1" stop-color="${k.mix(k.ground, at(100), 0.7)}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${sky})"/>`)
  const [a, b, tall] = [272, 157, 314]
  const tones = { pale: [50, 100, 200], light: [200, 300, 400], mid: [300, 400, 500], deep: [700, 600, 800] }
  // Column and row on the half-tile lattice, from the back of the field to the front.
  const field = [[5, 0, 'pale'], [7, 2, 'light', true], [6, 3, 'pale'], [2, 3, 'deep', true], [4, 3, 'pale'], [1, 4, 'light'], [3, 4, 'light', true], [5, 4, 'mid'], [7, 4, 'deep'], [0, 5, 'mid'], [2, 5, 'pale'], [4, 5, 'deep'], [6, 5, 'light', true], [1, 6, 'deep'], [3, 6, 'mid'], [5, 6, 'pale'], [7, 6, 'mid']]
  for (const [column, row, tone, marked] of field) {
    const [x, y] = [column * a - 40, 380 + row * b]
    const [top, left, right] = tones[tone].map(at)
    k.path(`M${x - a} ${y}L${x} ${y + b}V${y + b + tall}L${x - a} ${y + tall}Z`, { fill: left })
    k.path(`M${x + a} ${y}L${x} ${y + b}V${y + b + tall}L${x + a} ${y + tall}Z`, { fill: right })
    k.path(`M${x} ${y - b}L${x + a} ${y}L${x} ${y + b}L${x - a} ${y}Z`, { fill: top })
    if (!marked) continue
    // Lies a 100-unit square down on the block's top face.
    const long = Math.hypot(a, b)
    const deep = 2 * a * b / long
    k.on(top).group({ x, y: y - b, rotate: Math.atan2(b, a) * 180 / Math.PI, skewX: Math.atan((b * b - a * a) / long / deep) * 180 / Math.PI, scale: deep / 100, stretch: long / deep }, (inner) => inner.symbol({ x: 27, y: 27, width: 46, height: 46 }))
  }
}

// Which plan a section's page takes; the rest use the rail.
const PLANS = {
  statement: ['introduction', 'voice', 'logo', 'symbol', 'construction', 'partners', 'typefaces', 'grid'],
  table: ['strategy', 'values', 'personality'],
  open: ['messages', 'app-icon', 'proportions', 'pairs', 'icons', 'motion', 'applications', 'in-use'],
  band: ['versions', 'products', 'weights'],
  list: ['words', 'naming', 'decision', 'type-use', 'illustration', 'image-rules', 'accessibility', 'checklist', 'faq', 'legal'],
  dark: ['contact']
}
const planOf = (id) => Object.keys(PLANS).find((plan) => PLANS[plan].includes(id)) ?? 'rail'
// Figures drawn to the edges of the area they are given.
const EDGE_TO_EDGE = ['console-grid-swatches', 'console-grid-themes', 'console-grid-textures', 'console-grid-table']

const plans = {
  statement: (k, page) => {
    bar(k, page, { part: partOf(page) })
    const foot = footnote(k, page.section.notes, M, 520, 170)
    statementWords(k, page.section, M, 126, 620, foot - 40)
    page.figure({ x: 832, y: 128, width: W - M - 832, height: H - M - 128 })
  },
  table: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'ink')
    bar(p, page, { part: partOf(page) })
    const foot = footnote(p, page.section.notes, M, 520, 170)
    statementWords(p, page.section, 60, 118, 590, foot - 40)
    p.rule(SPLIT, BAR + 2, SPLIT, H, { stroke: edgeOn(p), width: 2 })
    const area = { x: SPLIT, y: BAR + 2, width: W - SPLIT, height: H - BAR - 2 }
    page.figure(EDGE_TO_EDGE.includes(page.section.figureId) ? area : inset(area, M), { k: p })
  },
  dark: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'ink')
    bar(p, page, { part: partOf(page) })
    statementWords(p, page.section, 60, 118, 700, 560)
    page.figure({ x: 60, y: 610, width: 1100, height: H - M - 610 }, { k: p })
  },
  rail: (k, page) => {
    const { section } = page
    const p = k.panel({ x: 0, y: 0, width: W, height: BAR }, 'paper', { stroke: 'none' })
    const side = k.panel({ x: 0, y: BAR, width: RAIL, height: H - BAR }, 'paper', { stroke: 'none' })
    bar(p, page, { part: partOf(page) })
    side.rule(RAIL, BAR + 2, RAIL, H, { stroke: edgeOn(side), width: 2 })
    const width = RAIL - 2 * M
    const foot = footnote(side, section.notes, M, width, 230)
    const chart = section.id === 'hierarchy' && page.items?.length ? { x: M, y: foot - 372, width, height: 332 } : null
    quietWords(side, section, M, 122, width, (chart?.y ?? foot) - 40)
    if (chart) sizeBars(side, page.items, chart)
    const area = { x: RAIL, y: BAR + 2, width: W - RAIL, height: H - BAR - 2 }
    page.figure(EDGE_TO_EDGE.includes(section.figureId) ? area : { x: RAIL + M, y: 126, width: W - RAIL - 2 * M, height: H - M - 126 })
  },
  open: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'paper', { stroke: 'none' })
    bar(p, page, { part: partOf(page) })
    quietWords(p, page.section, M, 122, 720, 300)
    if (page.section.notes.length) {
      const x = W - M - 520
      p.rule(x, 128, W - M, 128, { stroke: edgeOn(p), width: 2 })
      p.para(page.section.notes, x, 150, 520, { size: p.s.small, colour: p.muted, maxHeight: 140 })
    }
    page.figure({ x: M, y: 340, width: W - 2 * M, height: H - M - 340 }, { k: p })
  },
  band: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: BAND }, 'paper', { stroke: 'none' })
    bar(p, page, { part: partOf(page) })
    quietWords(p, page.section, M, 122, 720, BAND - 32)
    p.rule(0, BAND, W, BAND, { stroke: edgeOn(p), width: 2 })
    page.figure({ x: M, y: BAND + 60, width: W - 2 * M, height: H - M - BAND - 60 })
  },
  list: (k, page) => {
    bar(k, page, { part: partOf(page) })
    const foot = footnote(k, page.section.notes, M, 420, 230)
    quietWords(k, page.section, M, 122, 440, foot - 40)
    page.figure({ x: 640, y: 126, width: W - M - 640, height: H - M - 126 })
  }
}

export default {
  id: 'console-grid',
  label: 'Console grid',
  description: 'A tool-like window: a bar of cells on top, panels divided by hairlines, small monospaced labels, dark chapter pages.',
  width: W,
  height: H,
  theme: (book) => ({
    sizes: { cover: 172, title: 92, heading: 38, lead: 24, body: 18, small: 16, label: 15.5 },
    faces: { label: ['mono', 'label'], chapter: ['light', 'display'] },
    ground: sheetOf(book.brand),
    radius: 0
  }),
  figures: {
    strategy: 'console-grid-table', values: 'console-grid-table', personality: 'console-grid-table', voice: 'console-grid-labelled',
    naming: 'console-grid-usage', versions: 'console-grid-lockups', decision: 'console-grid-flow', 'logo-colour': 'console-grid-themes', 'clear-space': 'console-grid-corners', placement: 'console-grid-sheets', partners: 'console-grid-partnership', misuse: 'console-grid-faults',
    palette: 'console-grid-swatches', proportions: 'console-grid-squares', pairs: 'console-grid-text',
    typefaces: 'console-grid-alphabet', hierarchy: 'console-grid-scale', 'type-use': 'console-grid-usage', grid: 'console-grid-annotated',
    device: 'console-grid-textures', icons: 'console-grid-icons', illustration: 'console-grid-usage', photography: 'console-grid-mosaic', 'image-rules': 'console-grid-usage', faq: 'console-grid-answers'
  },
  own: {
    strategy: { 'console-grid-table': table }, values: { 'console-grid-table': table }, personality: { 'console-grid-table': table }, voice: { 'console-grid-labelled': labelled },
    naming: { 'console-grid-usage': byTopic('naming') }, versions: { 'console-grid-lockups': lockups }, decision: { 'console-grid-flow': flow }, 'logo-colour': { 'console-grid-themes': themes },
    'clear-space': { 'console-grid-corners': corners }, placement: { 'console-grid-sheets': gridSheets }, partners: { 'console-grid-partnership': partnership }, misuse: { 'console-grid-faults': faults },
    palette: { 'console-grid-swatches': swatches }, proportions: { 'console-grid-squares': squares }, pairs: { 'console-grid-text': textPanels },
    typefaces: { 'console-grid-alphabet': alphabet }, hierarchy: { 'console-grid-scale': scale }, 'type-use': { 'console-grid-usage': byTopic('type') }, grid: { 'console-grid-annotated': annotated },
    device: { 'console-grid-textures': textures }, icons: { 'console-grid-icons': iconThemes }, illustration: { 'console-grid-usage': byTopic('illustration') },
    photography: { 'console-grid-mosaic': mosaic }, 'image-rules': { 'console-grid-usage': usage((book) => book.imagery) }, faq: { 'console-grid-answers': answers }
  },
  cover: (k, page) => {
    blocks(k)
    k.para(page.book.title, 58, 58, 1180, { size: k.s.cover, font: 'title', line: 0.98, maxHeight: 350 })
    k.logo({ x: W - 60 - 460, y: 68, width: 460, height: 74 }, { align: 'end' })
    k.text([page.book.edition, page.book.date].filter(Boolean).join('  /  '), W - 60, 190, { size: k.s.label, font: 'label', caps: true, tracking: 0.06, anchor: 'end', maxWidth: 460 })
  },
  contents: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'ink')
    bar(p, page, { label: 'Contents' })
    const { contents } = page
    const columns = contents.length <= 4 ? 2 : contents.length <= 9 ? 3 : 4
    const area = { x: 0, y: BAR, width: W, height: H - BAR }
    const lead = p.contrast(p.c('primary'), p.ground) >= 1.3 ? p.c('primary') : p.accent
    cells(area, contents.length, { columns, gap: 0 }).forEach((cell, index) => {
      const chapter = contents[index]
      if (cell.column) p.rule(cell.x, cell.y, cell.x, cell.y + cell.height, { stroke: lead, width: 3 })
      if (cell.row) p.rule(cell.x, cell.y, W, cell.y, { stroke: lead, width: 3 })
      const [x, w] = [cell.x + 32, cell.width - 64]
      const indent = Math.min(160, w * 0.24)
      p.text(String(chapter.number), x, cell.y + 80, { size: 56, font: 'chapter', colour: leadOn(p, 3) })
      p.para(chapter.label, x + indent, cell.y + 40, w - indent, { size: p.s.heading, font: 'heading', line: 1.1, maxHeight: 90 })
      const names = chapter.sections.map((section) => section.label).join(', ')
      const end = contents[index + 1] ? contents[index + 1].page - 1 : chapter.sections.at(-1).page
      const height = p.para(names, x, 0, w, { size: p.s.label, font: 'label', bold: 'label', caps: true, tracking: 0.04, line: 1.45, maxHeight: cell.height * 0.42, dry: true }).height
      const top = cell.y + cell.height - 36 - Math.min(height, cell.height * 0.42)
      p.rule(x, top - 52, x + w, top - 52, { stroke: edgeOn(p), width: 2 })
      caps(p, chapter.page === end ? String(end) : `${chapter.page}–${end}`, x, top - 18, { colour: p.ink })
      p.para(names, x, top, w, { size: p.s.label, font: 'label', bold: 'label', caps: true, tracking: 0.04, line: 1.45, colour: p.muted, maxHeight: cell.height * 0.42 })
    })
  },
  chapter: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'ink')
    bar(p, page, { label: null })
    p.text(page.chapter.label, M, H - 58, { size: p.s.cover, font: 'chapter', maxWidth: W - 2 * M })
  },
  section: (k, page) => plans[planOf(page.section.id)](k, page),
  closing: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'ink')
    bar(p, page, { label: null })
    p.logo({ x: M, y: H - M - 200, width: 900, height: 200 }, { align: 'start', valign: 'bottom' })
  }
}
