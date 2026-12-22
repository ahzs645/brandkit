// Pages divided by one upright band of the lead colour. White pages with light, coloured headings
// take turns with half-flooded ones, and pictures run off the edge behind a strip of colour.
import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
import { logoGrounds } from '../sections/logo-colour.js'
import { shareOf } from '../sections/shared.js'

const M = 36
const W = 1152
const H = 648
const SPLIT = 540
const FOOT = 580
const STRIKE = '#D92D20'

/** The palette's other hues, for rings, numbers and markers. */
const huesOn = (k) => {
  const lead = k.c('primary').toUpperCase()
  const found = k.book.palette.filter((entry) => entry.chroma > 0.3 && entry.hex !== lead && k.contrast(entry.hex, k.ground) >= 1.9)
  const strong = found.filter((entry) => k.contrast(entry.hex, k.ground) >= 4.5)
  return [...strong, ...found.filter((entry) => !strong.includes(entry)).reverse()].map((entry) => entry.hex)
}
const markerOn = (k) => huesOn(k).slice(0, 2).at(-1) ?? k.accent
const readable = (k, hex) => (k.contrast(hex, k.ground) >= 4.5 ? hex : k.ink)

const marker = (k, value, cx, cy, r = 11) => {
  const fill = markerOn(k)
  k.circle(cx, cy, r, { fill })
  k.on(fill).text(String(value), cx, cy + r * 0.38, { size: r * 1.05, anchor: 'middle', decor: true })
}

/** Where the lead colour runs over a picture it is deeper and lets some of it through. */
const veilOf = (k) => ({ fill: k.shades(k.c('primary')).find((shade) => shade.stop === 600)?.hex ?? 'primary', opacity: 0.86 })
/** A picture with the lead colour running in front of its edge, solid and then see-through. */
const pictureBehindStrip = (k, box, { solid, veil, index = 0, across = false }) => {
  const picture = across ? { ...box, y: box.y + solid, height: box.height - solid } : { ...box, x: box.x + solid, width: box.width - solid }
  k.photo(picture, { index, radius: 0 })
  if (across) k.rect(box.x, picture.y, box.width, veil, veilOf(k))
  else k.rect(picture.x, box.y, veil, box.height, veilOf(k))
  if (solid) k.rect(box.x, box.y, across ? box.width : solid, across ? solid : box.height, { fill: 'primary' })
}

const footer = (k, page) => {
  const { name, title, edition } = page.book
  k.text(title.includes(name) ? title : `${name} ${title}`, M, H - 53, { size: k.s.label, colour: k.muted, maxWidth: 400 })
  k.text(edition, M, H - 39.5, { size: k.s.label, colour: k.muted, maxWidth: 400 })
  const chapter = k.text(`${page.chapter?.label ?? 'Contents'}  |`, M, H - 26, { size: k.s.label, colour: k.muted, maxWidth: 300 })
  k.text(`Page ${page.number}`, chapter.x + chapter.width + 5, H - 26, { size: k.s.label, colour: readable(k, k.accentOn(3)) })
}

const heading = (k, page, { width = W - 2 * M, colour = k.accentOn(3) } = {}) => {
  const suffix = page.part > 1 ? ' (cont’d)' : ''
  return k.para(page.section.title + suffix, M, 28, width, { size: k.s.title, font: 'title', line: 1.06, colour, maxHeight: 92, min: 20 })
}
const wording = (k, page, y, width, { height = FOOT - y, size } = {}) => {
  const { text, notes } = page.section
  const words = text.length ? k.para(text, M, y, width, { size, maxHeight: height * (notes.length ? 0.6 : 1) }) : { bottom: y - 14 }
  if (!notes.length) return words
  const strong = k.accentOn(4.5)
  return k.para(notes, M, words.bottom + 14, width, { size: k.s.small, colour: strong, maxHeight: Math.max(30, y + height - words.bottom - 14) })
}

/** Letters set round a circle; those in the lower half are turned to read the right way up. */
const roundText = (k, value, cx, cy, r, middle, { size, colour, font = 'body', room }) => {
  let at = size
  while (room && k.measure(value, { size: at, font }) > room && at > size * 0.5) at *= 0.95
  const below = Math.cos(middle) < -0.2
  const radius = below ? r + at * 0.35 : r - at * 0.35
  const turn = below ? -1 : 1
  const total = k.measure(value, { size: at, font })
  let done = 0
  for (const letter of value) {
    const w = k.measure(letter, { size: at, font })
    const angle = middle + turn * (done + w / 2 - total / 2) / radius
    k.group({ x: cx + Math.sin(angle) * radius, y: cy - Math.cos(angle) * radius, rotate: angle * 180 / Math.PI + (below ? 180 : 0) }, (inner) => inner.text(letter, 0, 0, { size: at, font, colour, anchor: 'middle' }))
    done += w
  }
}

const RINGS = [
  { id: 'values', label: 'Values', words: (book) => book.about.values.map((item) => item.title) },
  { id: 'personality', label: 'Personality', words: (book) => book.guidance.strategy.personality.map((item) => item.title) },
  { id: 'voice', label: 'Voice', words: (book) => book.guidance.voice.principles.map((item) => item.title) }
]
/** The brand as rings round its name: drawn up to `upTo`, the rest only dotted in. */
const drawRings = (k, cx, cy, R, book, upTo) => {
  const hues = huesOn(k)
  const radii = [0.6, 0.8, 1].map((part) => part * R)
  const colours = RINGS.map((ring, index) => (hues.length ? hues[index % hues.length] : k.ink))
  RINGS.forEach((ring, index) => {
    const words = index <= upTo ? ring.words(book).slice(0, 6) : []
    if (!words.length) { k.circle(cx, cy, radii[index], { stroke: k.muted, dash: '2 3' }); return }
    k.circle(cx, cy, radii[index], { stroke: colours[index], width: 3 })
    const slots = [ring.label, ...words]
    const r = radii[index] - R * 0.1
    const colour = readable(k, colours[index])
    slots.forEach((word, slot) => roundText(k, word, cx, cy, r, slot / slots.length * 2 * Math.PI, { size: R * 0.072, colour, font: slot ? 'body' : 'strong', room: 2 * Math.PI * r / slots.length - R * 0.05 }))
  })
  const core = R * 0.39
  k.circle(cx, cy, core, { fill: 'primary' })
  const p = k.on('primary')
  p.para(book.name, cx - core * 0.78, cy - core * 0.34, core * 1.56, { size: R * 0.1, font: 'strong', line: 1.12, anchor: 'middle', maxHeight: core * 0.8 })
  return { radii, colours, core }
}

/** Statements on the left, held by a bracket that points to the ring they belong to. */
const drawBracketed = (upTo) => (k, box, book, { items }) => {
  const R = Math.min(box.height / 2, box.width * 0.2)
  const cx = box.x + box.width * 0.76
  const cy = box.y + box.height / 2
  const { radii, colours } = drawRings(k, cx, cy, R, book, upTo)
  const width = box.width * 0.4
  const each = Math.min(box.height / items.length, 96)
  const top = cy - each * items.length / 2
  const tone = readable(k, colours[upTo])
  items.forEach((item, index) => {
    const y = top + index * each
    k.text(Array.from(item.title)[0].toUpperCase(), box.x, y + 26, { size: 25, font: 'strong', colour: tone })
    const head = k.text(item.title, box.x + 42, y + 14, { size: k.s.body, font: 'strong', colour: tone, maxWidth: width - 42 })
    if (item.text) k.para(item.text, box.x + 42, head.bottom + 4, width - 42, { line: 1.32, maxHeight: each - 26 })
  })
  const x = box.x + width + 16
  const [first, last] = [top + 4, top + each * items.length - 14]
  k.path(`M${n(x)} ${n(first)}H${n(x + 18)}V${n(last)}H${n(x)}M${n(x + 18)} ${n(cy)}H${n(cx - radii[upTo])}`, { stroke: colours[upTo], width: 3 })
}

/** Each statement on a line of its own that runs into the rings. */
const drawPitch = (k, box, book, { items }) => {
  const R = Math.min(box.height / 2, box.width * 0.2)
  const cx = box.x + box.width * 0.76
  const cy = box.y + box.height / 2
  const lines = [k.c('primary'), ...huesOn(k)]
  const width = box.width * 0.42
  const each = Math.min(box.height / items.length, 130)
  const top = cy - each * items.length / 2
  items.forEach((item, index) => {
    const y = top + index * each
    const colour = lines[index % lines.length]
    const target = cy + (index - (items.length - 1) / 2) * R * 0.3
    const from = box.x + width + 14
    k.path(`M${n(from)} ${n(y + each * 0.42)}H${n(from + 40)}L${n(from + 74)} ${n(target)}H${n(cx)}`, { stroke: colour, width: 2.5 })
    const head = k.text(item.title, box.x, y + 14, { size: k.s.body, font: 'strong', colour: readable(k, colour), maxWidth: width })
    k.para(item.text, box.x, head.bottom + 5, width, { size: k.s.lead * 0.92, line: 1.32, maxHeight: each - 34 })
  })
  k.circle(cx, cy, R, { fill: k.ground })
  drawRings(k, cx, cy, R, book, 2)
}

const drawTable = (k, box, book, { items }) => {
  const groups = [...new Set(items.map((entry) => entry.group))]
  const first = book.groups[0].label
  const head = 24
  const gap = 20
  const row = Math.min(40, (box.height - groups.length * head - (groups.length - 1) * gap) / items.length)
  // Name, Pantone, four inks, three lights, hex: shares of the width.
  const at = [0.03, 0.27, 0.46, 0.515, 0.57, 0.625, 0.69, 0.75, 0.81, 0.87].map((part) => box.x + part * box.width)
  let y = box.y
  for (const group of groups) {
    ['Name', 'Pantone', 'C', 'M', 'Y', 'K', 'R', 'G', 'B', 'Hex'].forEach((label, index) => k.text(label, at[index], y + 12, { size: k.s.small * 0.92, font: 'strong' }))
    y += head
    for (const entry of items.filter((item) => item.group === group)) {
      const cell = { x: box.x, y, width: box.width, height: row }
      const solid = group === first
      if (!solid) { k.rule(box.x, y, box.x + box.width, y); k.rect(box.x, y + 1, box.width * 0.016, row - 1, { fill: entry.hex }) }
      const p = solid ? k.panel(cell, entry.hex, { radius: 0 }) : k
      const base = y + row / 2 + k.s.small * 0.34
      const size = Math.min(k.s.small, row * 0.6)
      p.text(entry.name, at[0], base, { size, maxWidth: at[1] - at[0] - 8 })
      p.text(entry.pantone?.replace(/^Pantone\s+/i, '') ?? '–', at[1], base, { size, maxWidth: at[2] - at[1] - 8 })
      const inks = new Map(Array.from(entry.cmyk.matchAll(/([CMYK])\s*(\d+)/gi), ([, ink, amount]) => [ink.toUpperCase(), amount]))
      Array.from('CMYK').forEach((ink, index) => p.text(inks.get(ink) ?? '0', at[2 + index], base, { size }))
      entry.rgb.split(' ').forEach((part, index) => p.text(part, at[6 + index], base, { size }))
      p.text(entry.hex, at[9], base, { size, maxWidth: box.x + box.width - at[9] - 4 })
      y += row
    }
    if (group !== first) k.rule(box.x, y, box.x + box.width, y)
    y += gap
  }
}

const drawBands = (k, box, book) => {
  // A brand that says which logo goes on which ground is shown exactly those.
  const made = book.brand.logoPolicy ? Object.entries(book.brand.colourways ?? {}).map(([id, spec]) => ({ paint: id, label: spec.label ?? id, entry: book.palette.find((item) => item.key === spec.ground) })).filter((band) => band.entry) : []
  const bands = made.length > 1 ? made.slice(0, 6) : logoGrounds(book, 6).map((entry) => ({ label: `Logo on ${entry.name}`, entry }))
  const grounds = bands.map((band) => band.entry)
  // Next to them, colours the logo is never given.
  const strong = book.palette.filter((entry) => entry.chroma > 0.3 && !book.brand.logoPolicy?.allowedColours?.includes(entry.key))
  const wrong = strong.filter((entry) => !grounds.includes(entry) && k.contrast(entry.hex, k.ground) < 4.5)
  const strays = (wrong.length ? wrong : strong).slice(0, 4)
  const left = box.width * (strays.length ? 0.52 : 1)
  const each = Math.min(box.height / bands.length, 76)
  bands.forEach(({ entry, label, paint }, index) => {
    const band = { x: box.x, y: box.y + index * each, width: left, height: each }
    const p = k.panel(band, entry.hex, { radius: 0 })
    p.logo({ x: band.x + M, y: band.y + each * 0.2, width: box.width * 0.2, height: each * 0.6 }, { align: 'start', paint })
    p.text(label, band.x + box.width * 0.27, band.y + each / 2 + 4, { size: k.s.small, maxWidth: box.width * 0.23 })
  })
  const x = box.x + left + box.width * 0.1
  strays.forEach((entry, index) => {
    const cell = { x, y: box.y + index * each, width: box.width * 0.16, height: each }
    k.panel(cell, entry.hex, { radius: 0 })
    k.on(entry.hex).symbol({ x: cell.x + cell.width * 0.15, y: cell.y + each * 0.2, width: cell.width * 0.7, height: each * 0.6 }, { colour: k.mix(entry.hex, '#FFFFFF', 0.45) })
    k.rule(cell.x, cell.y + 2, cell.x + cell.width, cell.y + each - 2, { stroke: STRIKE, width: 1.5 })
    const loose = { ...cell, x: x + box.width * 0.2 }
    k.logo({ x: loose.x + loose.width * 0.08, y: loose.y + each * 0.2, width: loose.width * 0.84, height: each * 0.6 }, { colour: entry.hex })
    k.rule(loose.x, loose.y + 2, loose.x + loose.width, loose.y + each - 2, { stroke: STRIKE, width: 1.5 })
  })
  if (strays.length) k.text('Never in any other colour.', x, box.y + strays.length * each + 18, { size: k.s.small, maxWidth: box.width * 0.36 })
}

const drawStruck = (k, box, book, { items }) => {
  const caption = 32
  cells(box, items.length, { gap: 22, rowGap: 14, aspect: 1.3 }).forEach((cell, index) => {
    const scale = Math.min(cell.width / MISUSE_TILE.width, (cell.height - caption) / MISUSE_TILE.height)
    const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('struck') })
    const [w, h] = [MISUSE_TILE.width * scale, MISUSE_TILE.height * scale]
    if (tile) k.group({ x: cell.x, y: cell.y, scale }, (inner) => inner.raw(tile.art))
    k.rect(cell.x, cell.y, w, h, { stroke: k.muted, width: 0.8 })
    k.rule(cell.x, cell.y + h, cell.x + w, cell.y, { stroke: STRIKE, width: 1.6 })
    k.para(MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`, cell.x, cell.y + h + 7, w, { size: k.s.small * 0.92, line: 1.25, maxHeight: caption - 4 })
  })
}

const drawKeepClear = (k, box, book) => {
  const { measure } = book.guidance.clearSpace
  const logos = book.logos.slice(0, 2).filter((logo) => shareOf(book, logo) != null)
  const share = logos.length > 1 ? [0.36, 0.5] : [0.7]
  let y = box.y
  logos.forEach((logo, index) => {
    const ratio = shareOf(book, logo)
    const room = { width: box.width * (logos.length > 1 && index === 0 ? 0.5 : 0.96), height: (box.height - 60) * share[index] }
    const scale = Math.min(room.width / (logo.width + 2 * ratio * logo.height), room.height / (logo.height * (1 + 2 * ratio)))
    const [w, h] = [logo.width * scale, logo.height * scale]
    const m = h * ratio
    k.rect(box.x, y, w + 2 * m, h + 2 * m, { stroke: k.muted, dash: '3 2' })
    k.rect(box.x + m, y + m, w, h, { stroke: k.muted, width: 0.7, dash: '3 2' })
    k.logo({ x: box.x + m, y: y + m, width: w, height: h }, { logo })
    const size = Math.min(m * 0.95, k.s.lead)
    if (size > 6) for (const [x, base] of [[box.x + m + w / 2, y + m / 2], [box.x + m + w / 2, y + 1.5 * m + h], [box.x + m / 2, y + m + h / 2], [box.x + 1.5 * m + w, y + m + h / 2]]) k.text('x', x, base + size * 0.26, { size, anchor: 'middle', colour: k.muted, decor: true })
    y += h + 2 * m + 30
  })
  k.text(`x = ${measure}`, box.x, Math.min(y + 4, box.y + box.height - 4), { size: k.s.small, maxWidth: box.width })
}

const drawSpecimens = (k, box, book, { items }) => {
  const weights = items.flatMap((face) => face.weights.map((weight) => ({ ...weight, family: face.family }))).slice(0, 5)
  const each = Math.min(box.height / weights.length, 150)
  weights.forEach((weight, index) => {
    const y = box.y + index * each
    const size = Math.min(each * 0.24, 30)
    k.text(`${weight.family} ${weight.name}`, box.x, y + size, { size, font: weight.role, maxWidth: box.width })
    k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '1234567890'], box.x, y + size * 1.35, box.width, { size: size * 0.66, font: weight.role, line: 1.24, gap: 0, maxHeight: each - size * 1.4 })
  })
}

const drawTypeKey = (k, box, book, { items }) => {
  const left = box.width * 0.42
  const rows = Math.ceil(items.length / 2)
  cells({ ...box, width: left, height: Math.min(box.height, rows * 116) }, items.length, { columns: 2, gap: 22, rowGap: 10 }).forEach((cell, index) => {
    const item = items[index]
    marker(k, index + 1, cell.x + 11, cell.y + 11)
    const x = cell.x + 30
    const head = k.para(item.label, x, cell.y + 3, cell.width - 30, { font: 'strong', line: 1.2, maxHeight: 34 })
    const details = [k.faceName(item.font), item.size && `${item.size} pt${item.line && item.line < 4 ? ` on ${Math.round(item.size * item.line * 10) / 10}` : ''}`, item.use].filter(Boolean)
    k.para(details, x, head.bottom + 5, cell.width - 30, { size: k.s.small, colour: k.muted, gap: 0.1, line: 1.3, maxHeight: cell.y + cell.height - head.bottom - 5 })
  })
  const spread = { x: box.x + left + 44, y: box.y, width: box.width - left - 44, height: box.height }
  const half = spread.width * 0.42
  pictureBehindStrip(k, { ...spread, width: half }, { solid: 0, veil: 0, index: 1 })
  k.rect(spread.x + half, spread.y, 18, spread.height, { fill: 'primary' })
  k.rect(spread.x, spread.y, spread.width, spread.height, { stroke: k.muted, width: 0.8 })
  const x = spread.x + half + 62
  const width = spread.x + spread.width - x - 18
  const most = Math.max(...items.map((item) => item.size ?? 12))
  const each = (spread.height - 36) / items.length
  items.forEach((item, index) => {
    const y = spread.y + 24 + index * each
    const size = Math.max(k.s.small * 0.9, Math.min(48, each * 0.6) * Math.sqrt((item.size ?? 12) / most))
    k.para(item.sample ?? item.label, x, y, width, { size, font: item.font, caps: item.caps, tracking: item.tracking ?? 0, line: 1.18, min: 8, maxHeight: each - 12 })
    marker(k, index + 1, x - 24, y + 9, 9)
  })
}

const drawAnatomy = (k, box, book, { items }) => {
  const size = (icon) => icon.size ?? book.brand.icons.size ?? 64
  const icon = (at, item) => { k.raw(`<g color="${k.ink}">`); k.nested(`icons/${item.id}`, at, { width: size(item), height: size(item), frame: false }); k.raw('</g>') }
  const side = Math.min(box.height * 0.56, box.width * 0.52)
  const edge = side * 0.057
  const frame = huesOn(k)[0] ?? k.accent
  k.rect(box.x + edge / 2, box.y + edge / 2, side - edge, side - edge, { stroke: frame, width: edge })
  const inside = { x: box.x + edge * 2, y: box.y + edge * 2, width: side - edge * 4, height: side - edge * 4 }
  icon(inside, items[0])
  const notes = ['Clear margin on every side', 'One line weight throughout', 'The same ends and corners']
  notes.forEach((note, index) => {
    const y = box.y + side * (0.03 + index * 0.35 + (index ? 0.08 : 0))
    const from = index ? box.x + side * 0.62 : box.x + side - edge / 2
    const x = box.x + side + 48
    k.rule(from, y + 8, x, y + 8, { stroke: markerOn(k) })
    marker(k, index + 1, x, y + 8)
    k.para(note, x + 24, y, box.x + box.width - x - 24, { size: k.s.small, line: 1.3, maxHeight: 50 })
  })
  const rest = items.slice(1)
  if (!rest.length) return
  const area = { x: box.x, y: box.y + side + 28, width: box.width, height: box.height - side - 28 }
  cells(area, rest.length, { gap: 14, aspect: 1 }).forEach((cell, index) => {
    const at = Math.min(cell.width, cell.height) * 0.78
    icon({ x: cell.x + (cell.width - at) / 2, y: cell.y + (cell.height - at) / 2, width: at, height: at }, rest[index])
  })
}

const drawSheets = (k, box, book, { items }) => {
  const gap = 14
  const caption = 40
  const tallest = Math.max(...items.map((grid) => grid.height))
  const total = items.reduce((sum, grid) => sum + grid.width / tallest, 0)
  const height = Math.min(box.height - caption, (box.width - gap * (items.length - 1)) / total)
  let x = box.x
  items.forEach((grid, index) => {
    const scale = height / tallest
    const sheet = { x, y: box.y + height - grid.height * scale, width: grid.width * scale, height: grid.height * scale }
    const wide = sheet.width > sheet.height
    const cut = wide ? sheet.width * 0.5 : sheet.height * 0.58
    k.rect(sheet.x, sheet.y, sheet.width, sheet.height, { fill: 'reverse' })
    k.photo(wide ? { ...sheet, width: cut } : { ...sheet, height: cut }, { index, radius: 0 })
    if (wide) k.rect(sheet.x + cut, sheet.y, sheet.width * 0.06, sheet.height, { fill: 'primary' })
    else k.rect(sheet.x, sheet.y + cut, sheet.width, sheet.height * 0.16, { fill: 'primary' })
    const [margin, gutter] = [grid.margin * scale, grid.gutter * scale]
    const live = { width: sheet.width - 2 * margin, height: sheet.height - 2 * margin }
    const column = (live.width - gutter * (grid.columns - 1)) / grid.columns
    for (let i = 0; i < grid.columns; i++) k.rect(sheet.x + margin + i * (column + gutter), sheet.y + margin, column, live.height, { stroke: markerOn(k), width: 0.8 })
    k.rect(sheet.x, sheet.y, sheet.width, sheet.height, { stroke: k.muted, width: 0.8 })
    const room = Math.max(sheet.width, Math.min(150, box.x + box.width - x))
    k.text(grid.label, x, box.y + height + 18, { size: k.s.small, font: 'strong', maxWidth: Math.min(room, sheet.width) })
    k.text(`${grid.columns} columns, ${Math.round(grid.margin * 10) / 10} mm margin`, x, box.y + height + 33, { size: k.s.small * 0.92, colour: k.muted, maxWidth: sheet.width })
    x += sheet.width + gap
  })
}

const drawLayers = (k, box, book) => {
  const headline = book.about.tagline ?? book.name
  const legend = 74
  const h = box.height - legend
  const w = Math.min((box.width - 28) / 3, h * 0.74)
  ;[0.56, 0.4, 0].forEach((cut, index) => {
    const sheet = { x: box.x + index * (w + 14), y: box.y, width: w, height: h }
    k.photo({ ...sheet, height: h * 0.72 }, { index: index + 2, radius: 0 })
    const p = k.panel({ ...sheet, y: sheet.y + h * cut, height: h * (index === 0 ? 0.16 : 1 - cut) }, 'primary', { radius: 0 })
    if (index === 0) k.rect(sheet.x, sheet.y + h * 0.72, w, h * 0.28, { fill: 'reverse' })
    if (index === 1) { k.photo({ ...sheet, height: h * 0.52 }, { index: 3, radius: 0 }); k.rect(sheet.x, sheet.y + h * 0.4, w, h * 0.12, veilOf(k)) }
    if (index) p.para(headline, sheet.x + 14, sheet.y + h * 0.63, w - 28, { size: w * 0.12, font: 'title', line: 1.05, min: 8, maxHeight: h * 0.24 })
    const foot = index ? p : k.on('reverse')
    foot.logo({ x: sheet.x + w * 0.46, y: sheet.y + h * 0.88, width: w * 0.46, height: h * 0.07 }, { align: 'end' })
    k.rect(sheet.x, sheet.y, w, h, { stroke: k.muted, width: 0.8 })
    if (index < 2) marker(k, 1, sheet.x + 14, sheet.y + 16)
    if (index === 1) marker(k, 3, sheet.x + 14, sheet.y + h * 0.46)
    marker(k, 2, sheet.x + 14, sheet.y + h * (index === 2 ? 0.06 : index ? 0.56 : 0.64) + (index === 1 ? -4 : 0), 11)
  })
  const keys = ['A picture, edge to edge', 'A solid band of the lead colour', 'The band again, see-through, where it meets the picture']
  cells({ ...box, y: box.y + h + 18, height: legend - 18 }, 3, { columns: 3, gap: 14 }).forEach((cell, index) => {
    marker(k, index + 1, cell.x + 11, cell.y + 11)
    k.para(keys[index], cell.x + 30, cell.y + 3, cell.width - 32, { size: k.s.small, line: 1.3, maxHeight: cell.height - 4 })
  })
}

const drawSamples = (k, box, book, { items }) => {
  cells(box, items.length, { gap: 20, rowGap: 22, aspect: 0.8 }).forEach((cell, index) => {
    const w = Math.min(cell.width, (cell.height) * 0.8)
    const sheet = { x: cell.x, y: cell.y, width: w, height: cell.height }
    const { ground, texts } = items[index]
    const top = sheet.height * 0.6
    const p = k.panel({ ...sheet, height: top }, ground, { radius: 0 })
    p.para(book.about.tagline ?? book.name, sheet.x + 14, sheet.y + top * 0.28, w - 28, { size: Math.max(16, w * 0.13), font: 'title', line: 1.05, colour: texts[0].ratio >= 4.5 ? texts[0].text : p.ink, min: 9, maxHeight: top * 0.62 })
    k.text(items[index].name, sheet.x + 14, sheet.y + top + 22, { size: k.s.body, font: 'strong', maxWidth: w - 28 })
    k.para(texts.slice(0, 3).map((pair) => `${pair.textName}, ${pair.ratio.toFixed(1)} : 1`), sheet.x + 14, sheet.y + top + 30, w - 28, { size: k.s.small, colour: k.muted, gap: 0.1, line: 1.3, maxHeight: sheet.height - top - 34 })
    k.rect(sheet.x, sheet.y, w, sheet.height, { stroke: k.muted, width: 0.8 })
  })
}

/** Half a page of colour with one principle on it, and its tips on the open half. */
const drawTips = (k, box, book, { items }) => {
  const left = { ...box, width: box.width * SPLIT / W }
  const p = k.panel(left, 'primary', { radius: 0 })
  const pad = box.width * 0.031
  const y = box.y + box.height * 0.22
  const item = items[0] ?? { title: null, text: book.guidance.voice.summary, do: [], dont: [] }
  const head = item.title ? p.para(item.title, left.x + pad, y, left.width - 2 * pad, { size: k.s.heading, font: 'title', line: 1.1, maxHeight: box.height * 0.16 }) : { bottom: y - 14 }
  if (item.text) p.para(item.text, left.x + pad, head.bottom + 14, left.width - 2.4 * pad, { size: k.s.lead, line: 1.4, maxHeight: box.y + box.height * 0.86 - head.bottom - 14 })
  const x = left.x + left.width + box.width * 0.094
  const width = box.x + box.width - x - pad
  let top = y
  for (const [label, tips] of [['Tips', item.do], ['Avoid', item.dont]]) {
    if (!tips.length) continue
    k.text(label, x, top + k.s.heading * 0.8, { size: k.s.heading, font: 'title', colour: k.accentOn(3) })
    top = k.list(tips, x + 14, top + k.s.heading * 1.35, width - 14, { bullet: '•', size: k.s.lead * 0.92, maxHeight: box.height * 0.3 }).bottom + 22
  }
}

const drawInstead = (k, box, book) => {
  const { use, avoid } = book.guidance.voice
  const w = (box.width - 32) / 2
  ;[['Instead of this…', avoid], ['Try this…', use]].forEach(([label, words], index) => {
    if (!words.length) return
    const x = box.x + index * (w + 32)
    k.text(label, x, box.y + 14, { size: k.s.body, font: 'strong', colour: readable(k, markerOn(k)), maxWidth: w })
    k.list(words, x, box.y + 32, w, { bullet: '', size: k.s.lead, rules: true, maxHeight: box.height - 34 })
  })
}

/** One line to a page: a picture along the top and the words large on the colour below it. */
const drawStatement = (k, box, book, { items, part }) => {
  const picture = part % 2 ? 0.17 : 0.5
  const p = k.panel(box, 'primary', { radius: 0 })
  k.photo({ ...box, height: box.height * picture }, { index: part, radius: 0 })
  k.rect(box.x, box.y + box.height * (picture - 0.055), box.width, box.height * 0.056, veilOf(k))
  const pad = box.width * 0.031
  const y = box.y + box.height * (picture + 0.08)
  p.para(items.map(String), box.x + pad, y, box.width - 3 * pad, { size: box.width * 0.054, font: 'title', line: 1.16, maxHeight: box.y + box.height * 0.88 - y })
}

const drawTrio = (k, box, book, { items }) => {
  const caption = items.some((item) => item.text) ? 0.42 : 0.12
  cells(box, items.length, { columns: Math.max(items.length, 2), gap: 14 }).forEach((cell, index) => {
    const h = cell.height * (1 - caption)
    k.photo({ ...cell, height: h }, { index, radius: 0 })
    if (!items[index].title) return
    const head = k.para(items[index].title, cell.x, cell.y + h + 14, cell.width, { font: 'title', line: 1.1, size: k.s.heading, min: k.s.heading, colour: k.accentOn(k.s.heading >= 24 ? 3 : 4.5) })
    k.para(items[index].text, cell.x, head.bottom + 10, cell.width - 10, { maxHeight: cell.y + cell.height - head.bottom - 10 })
  })
}

// Where each section's drawing goes. Anything not named has its words on the left and the drawing on the right.
const PLACES = {
  introduction: 'picture', contact: 'picture',
  voice: 'full', messages: 'full',
  words: 'split', legal: 'split', faq: 'split', checklist: 'split', decision: 'split',
  naming: 'flood', 'type-use': 'flood', 'image-rules': 'flood',
  strategy: 'below', values: 'below', personality: 'below', hierarchy: 'below', grid: 'below', photography: 'below', applications: 'below', 'logo-colour': 'below',
  palette: 'wide', contrast: 'wide', shades: 'wide'
}

export default {
  id: 'split-panel',
  label: 'Split panel',
  description: 'White pages with light coloured headings, half-flooded pages for words, and pictures behind a strip of the lead colour.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 78, title: 40, heading: 24, lead: 15.5, body: 13, small: 12, label: 10.5 },
    faces: { title: ['light', 'displayRegular', 'display'], heading: ['light', 'displayRegular', 'heading'] },
    ground: 'reverse',
    radius: 0
  },
  figures: {
    strategy: 'split-panel-pitch', values: 'split-panel-values', personality: 'split-panel-personality', voice: 'split-panel-tips', messages: 'split-panel-statement', words: 'split-panel-instead',
    'logo-colour': 'split-panel-bands', 'clear-space': 'split-panel-keep-clear', misuse: 'split-panel-struck', palette: 'split-panel-table', pairs: 'split-panel-samples',
    typefaces: 'split-panel-specimens', hierarchy: 'split-panel-key', grid: 'split-panel-sheets', device: 'split-panel-layers', icons: 'split-panel-anatomy', photography: 'split-panel-trio'
  },
  own: {
    strategy: { 'split-panel-pitch': { label: 'Lines into rings', capacity: 4, draw: drawPitch } },
    values: { 'split-panel-values': { label: 'Bracket and rings', capacity: 5, draw: drawBracketed(0) } },
    personality: { 'split-panel-personality': { label: 'Bracket and rings', capacity: 5, draw: drawBracketed(1) } },
    voice: { 'split-panel-tips': { label: 'Principle and tips', capacity: 1, draw: drawTips } },
    messages: { 'split-panel-statement': { label: 'One line to a page', capacity: 1, draw: drawStatement } },
    words: { 'split-panel-instead': { label: 'Instead of, try', draw: drawInstead } },
    'logo-colour': { 'split-panel-bands': { label: 'Bands and struck colours', draw: drawBands } },
    'clear-space': { 'split-panel-keep-clear': { label: 'Two versions in dashed boxes', draw: drawKeepClear } },
    misuse: { 'split-panel-struck': { label: 'Struck-out tiles', capacity: 9, draw: drawStruck } },
    palette: { 'split-panel-table': { label: 'Table of values', capacity: 12, draw: drawTable } },
    pairs: { 'split-panel-samples': { label: 'Sample covers', capacity: 6, draw: drawSamples } },
    typefaces: { 'split-panel-specimens': { label: 'Alphabets by weight', capacity: 2, draw: drawSpecimens } },
    hierarchy: { 'split-panel-key': { label: 'Numbered key and page', capacity: 6, draw: drawTypeKey } },
    grid: { 'split-panel-sheets': { label: 'Pages with column lines', capacity: 4, draw: drawSheets } },
    device: { 'split-panel-layers': { label: 'Picture and band layers', draw: drawLayers } },
    icons: { 'split-panel-anatomy': { label: 'One icon explained', capacity: 13, draw: drawAnatomy } },
    photography: { 'split-panel-trio': { label: 'Three pictures', capacity: 3, draw: drawTrio } }
  },
  cover: (k, page) => {
    pictureBehindStrip(k, { x: 0, y: 0, width: W, height: H }, { solid: 288, veil: 36, across: true })
    const p = k.on('primary')
    p.logo({ x: W - M - 250, y: M, width: 250, height: 62 }, { align: 'end', valign: 'top' })
    p.para(page.book.title, M, 176, W - 3 * M, { size: k.s.cover, font: 'title', line: 1.04, maxHeight: 88, min: 30 })
    const strip = p.para([page.book.edition, page.book.date].filter(Boolean).join('  |  '), M, 298, 600, { size: k.s.body, maxHeight: 18, dry: true })
    p.text([page.book.edition, page.book.date].filter(Boolean).join('  |  '), M, 298 + strip.size, { size: k.s.body, maxWidth: 600 })
  },
  contents: (k, page) => {
    k.photo({ x: SPLIT - 34, y: 0, width: W - SPLIT + 34, height: H }, { index: 1, radius: 0 })
    k.rect(SPLIT - 34, 0, 34, H, veilOf(k))
    const p = k.panel({ x: 0, y: 0, width: SPLIT - 34, height: H }, 'primary', { radius: 0 })
    p.text('Contents', M, 66, { size: k.s.title * 1.1, font: 'title' })
    const top = 104
    const column = { width: (SPLIT - 34 - 2 * M - 22) / 2, height: H - 30 - top }
    const heightOf = (chapter) => 36 + (chapter.sections.length) * 15 + 16
    // Chapters are kept whole, filling the first column to about half of the total.
    const total = page.contents.reduce((sum, chapter) => sum + heightOf(chapter), 0)
    let split = 0
    let used = 0
    while (split < page.contents.length - 1 && used + heightOf(page.contents[split]) / 2 < total / 2) used += heightOf(page.contents[split++])
    ;[page.contents.slice(0, split), page.contents.slice(split)].forEach((chapters, index) => {
      const x = M + index * (column.width + 22)
      const factor = Math.min(1, column.height / chapters.reduce((sum, chapter) => sum + heightOf(chapter), 0))
      let y = top
      for (const chapter of chapters) {
        const right = x + column.width
        p.text(String(chapter.number).padStart(2, '0'), x, y + 12 * factor, { size: 15 * factor, font: 'title' })
        p.rule(x, y + 16 * factor, right, y + 16 * factor, { stroke: p.ink, width: 0.8 })
        const size = Math.max(9, 11.5 * factor)
        p.text(chapter.label, x, y + 30 * factor, { size, font: 'strong', maxWidth: column.width - 30 })
        p.text(String(chapter.page), right, y + 30 * factor, { size, font: 'strong', anchor: 'end' })
        y += 36 * factor
        for (const section of chapter.sections) {
          y += 15 * factor
          p.text(section.label, x, y - 5 * factor, { size, maxWidth: column.width - 30 })
          p.text(String(section.page), right, y - 5 * factor, { size, anchor: 'end' })
        }
        y += 16 * factor
      }
    })
  },
  chapter: (k, page) => {
    const number = String(page.chapter.number).padStart(2, '0')
    if (page.chapter.number % 2 === 0) {
      const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'primary', { radius: 0 })
      p.para(page.chapter.label, M, 28, W - 2 * M, { size: k.s.title * 1.1, font: 'title', line: 1.06, maxHeight: 100 })
      p.para(page.chapter.sections.map((section) => section.label), M, 232, 440, { size: k.s.lead * 1.1, line: 1.35, gap: 0.12, maxHeight: 330 })
      p.text(`Page ${page.number}`, M, H - 26, { size: k.s.label })
      return
    }
    pictureBehindStrip(k, { x: 612, y: 0, width: W - 612, height: H }, { solid: 53, veil: 52, index: page.chapter.number })
    const colour = k.accentOn(3)
    k.text(number, M, 196, { size: 118, font: 'title', colour })
    const head = k.para(page.chapter.label, M, 262, 540, { size: 60, font: 'title', line: 1.06, colour, maxHeight: 140 })
    k.para(`${page.chapter.sections.map((section) => section.label).join(', ')}.`, M, head.bottom + 24, 470, { size: k.s.lead, maxHeight: 90 })
    footer(k, page)
  },
  section: (k, page) => {
    const place = PLACES[page.section.id] ?? 'right'
    const wide = W - 2 * M
    if (place === 'full') {
      page.figure({ x: 0, y: 0, width: W, height: H })
      const p = k.on('primary')
      if (page.section.id === 'voice') {
        heading(p, page, { width: SPLIT - 2 * M, colour: p.ink })
        footer(p, page)
      } else p.text(`Page ${page.number}`, M, H - 26, { size: k.s.label })
      return
    }
    if (place === 'flood') {
      const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'primary', { radius: 0 })
      const head = heading(p, page, { colour: p.ink })
      const top = page.section.text.length ? wording(p, page, head.bottom + 20, 620, { height: 96, size: k.s.lead }).bottom + 34 : head.bottom + 46
      page.figure({ x: M, y: top, width: wide, height: FOOT - top }, { k: p })
      footer(p, page)
      return
    }
    if (place === 'split') {
      const p = k.panel({ x: 0, y: 0, width: SPLIT, height: H }, 'primary', { radius: 0 })
      const head = heading(p, page, { width: SPLIT - 2 * M, colour: p.ink })
      wording(p, page, Math.max(head.bottom + 24, 146), SPLIT - 2.6 * M, { size: k.s.lead })
      page.figure({ x: SPLIT + 60, y: 72, width: W - SPLIT - 60 - M, height: 508 })
      footer(p, page)
      return
    }
    const head = heading(k, page, place === 'picture' ? { width: 540 } : {})
    const top = head.bottom + 20
    if (place === 'picture') {
      pictureBehindStrip(k, { x: 612, y: 0, width: W - 612, height: H }, { solid: 53, veil: 52, index: 2 })
      const words = wording(k, page, top, 500, { height: 90 })
      page.figure({ x: M, y: words.bottom + 26, width: 520, height: FOOT - words.bottom - 40 })
    } else if (place === 'below') {
      const words = page.section.text.length || page.section.notes.length ? wording(k, page, top, 520, { height: 74 }) : { bottom: head.bottom }
      const y = words.bottom + 26
      const bleed = page.section.id === 'logo-colour'
      page.figure({ x: bleed ? 0 : M, y, width: bleed ? W - M : wide, height: FOOT - y })
    } else {
      const x = place === 'wide' ? 392 : SPLIT
      wording(k, page, top, place === 'wide' ? 322 : 430, { height: FOOT - top })
      page.figure({ x, y: Math.max(96, top), width: W - M - x, height: FOOT - Math.max(96, top) })
    }
    footer(k, page)
  },
  closing: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'primary', { radius: 0 })
    p.logo({ x: W * 0.28, y: H * 0.4, width: W * 0.44, height: H * 0.2 })
    p.para(page.book.guidance.legal.lines[0] ?? page.book.name, M, 596, 640, { size: k.s.label, maxHeight: 30 })
  }
}
