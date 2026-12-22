// A public body's rule book: every page is headed by a ruled ledger that says where you are, with
// words in a narrow left column and evidence in a wide right one. Chapters open on a flooded page
// with their own list of contents and an oversized number behind the title.
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { paintOptions } from '../../brand.js'
import { cells, logoPaintOn } from '../kit.js'
import { colourSpecs, cornerOf } from '../sections/shared.js'
import { logoGrounds } from '../sections/logo-colour.js'

const W = 1280
const H = 905
const LEFT = 55
const LEDGER = 452
const RIGHT = 1225
const FIRST_RULE = 54
const ROW = 36.6
const WORDS = 282
const TOP = 226
const FOOT = 849
const BASE = 857
const page = { x: 0, y: 0, width: W, height: H }
const figureBox = { x: LEDGER, y: TOP, width: RIGHT - LEDGER, height: FOOT - TOP }

const rowRule = (index) => FIRST_RULE + index * ROW
const baseline = (index) => rowRule(index) + ROW * 0.64
const sentence = (id, label) => MISUSE_SENTENCES[id] ?? `${label}.`

const ledgerRules = (k, index, { from = LEFT } = {}) => {
  const line = { stroke: k.ink, width: index ? 1.3 : 2 }
  if (index === 0) return k.rule(from, rowRule(0), RIGHT, rowRule(0), line)
  k.rule(from, rowRule(index), 433, rowRule(index), line)
  k.rule(LEDGER, rowRule(index), RIGHT, rowRule(index), line)
}

const owner = (k, book) => {
  k.text(book.name, LEFT, baseline(0), { size: k.s.small, caps: true, colour: k.accentOn(4.5), maxWidth: 360 })
  k.text(book.title, LEDGER, baseline(0), { size: k.s.small, font: 'strong', maxWidth: 380 })
}

/** The two rows above every section: whose book, which chapter, which section, which page. */
const heading = (k, { book, chapter, section, number }, end = k) => {
  for (const index of [0, 1, 2]) ledgerRules(k, index)
  owner(k, book)
  const tone = k.accentOn(4.5)
  const y = baseline(1)
  const key = k.text(`${chapter.number} /`, LEFT, y, { size: k.s.small, font: 'strong' })
  k.text(chapter.label, LEFT + key.width + 6, y, { size: k.s.small, caps: true, colour: tone, maxWidth: 330 })
  const place = k.text(`Section ${section.number}:`, LEDGER, y, { size: k.s.small, font: 'strong' })
  const folio = end.text(`${book.edition} / Page ${number}`, RIGHT, y, { size: k.s.small, font: 'strong', colour: end.accentOn(4.5), anchor: 'end', maxWidth: 260 })
  k.text(section.label, LEDGER + place.width + 6, y, { size: k.s.small, font: 'strong', colour: tone, maxWidth: folio.x - LEDGER - place.width - 30 })
}

/** The ledger as a list: number, name and page on ruled rows. */
const register = (k, book, rows, { room }) => {
  ledgerRules(k, 0)
  ledgerRules(k, 1)
  owner(k, book)
  const step = Math.min(ROW, (room - rowRule(1)) / rows.length)
  rows.forEach(([number, label, at], index) => {
    const y = rowRule(1) + index * step
    const size = Math.min(k.s.body, step * 0.5)
    k.text(number, LEDGER, y + step * 0.64, { size })
    k.text(label, 650, y + step * 0.64, { size, maxWidth: 450 })
    k.text(`Page ${String(at).padStart(2, '0')}`, RIGHT, y + step * 0.64, { size, anchor: 'end' })
    k.rule(LEDGER, y + step, RIGHT, y + step, { stroke: k.ink, width: 1.3 })
  })
}

const deepOf = (k) => k.mix(k.c('primary'), k.c('ink'), 0.4)
/** The grounds chapters open on, in turn. */
const chapterGround = (k, number) => ['light', 'primary', 'light', deepOf(k), 'primary'][(number - 1) % 5]
/** The first two paints the brand allows its logo on a kit's ground. */
const twoPaints = (k) => {
  const hexOf = (paint) => { const spec = k.brand.colourways?.[paint.colourway]; return k.c(paint.colour ?? spec?.all ?? Object.values(spec?.roles ?? {})[0] ?? 'ink') }
  const best = logoPaintOn(k.brand, k.ground)
  const other = paintOptions(k.brand).find((paint) => paint.raster && hexOf(paint) !== hexOf(best) && k.contrast(hexOf(paint), k.ground) >= 4.5)
  return [best, other].filter(Boolean).map((paint) => paint.id)
}
/** A tone close to a ground, for large shapes that sit behind words. */
const ghostOf = (k, strength = 0.3) => k.mix(k.ground, k.ground === k.c('primary').toUpperCase() || k.contrast(k.ground, '#FFFFFF') < 3 ? k.c(k.contrast(k.c('primary'), k.ground) > 1.5 ? 'primary' : 'ink') : k.ink, strength)

const caption = (k, value, cell, y, { height = 40, size = k.s.small } = {}) => k.para(value, cell.x, y, cell.width, { size, anchor: 'middle', line: 1.3, maxHeight: height })

const blend = (k, box, from, to, { angle = 90, opacity = 1 } = {}) => {
  const id = k.uid('blend')
  k.raw(`<defs><linearGradient id="${id}" gradientTransform="rotate(${angle} .5 .5)"><stop offset="0" stop-color="${k.c(from)}"/><stop offset="1" stop-color="${k.c(to)}"/></linearGradient></defs><rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="url(#${id})" opacity="${opacity}"/>`)
}

/** Boxes of a picture wall: two small over one large, a tall one beside two small. */
const wall = (box, count) => {
  const g = 18
  const [w, h] = [box.width, box.height]
  const half = (w - g) / 2
  const small = (half - g) / 2
  const upper = h * 0.335
  const lower = h * 0.62
  const at = (x, y, width, height) => ({ x: box.x + x, y: box.y + y, width, height })
  const right = [at(half + g, 0, half, lower), at(half + g, lower + g, small, h - lower - g), at(half + 2 * g + small, lower + g, small, h - lower - g)]
  if (count === 1) return [box]
  if (count === 2) return [at(0, 0, half, h), at(half + g, 0, half, h)]
  if (count === 3) return [at(0, 0, half, h), at(half + g, 0, half, upper), at(half + g, upper + g, half, h - upper - g)]
  if (count === 4) return [at(0, 0, half, h), ...right]
  return [at(0, 0, small, upper), at(small + g, 0, small, upper), right[0], at(0, upper + g, half, h - upper - g), right[1], right[2]].slice(0, count === 5 ? 6 : count)
}

const barred = (k, box, items) => {
  const columns = items.length > 4 ? 2 : 1
  const rows = Math.ceil(items.length / columns)
  const each = Math.min(box.height / rows, 78)
  const w = (box.width - 30 * (columns - 1)) / columns
  items.forEach((item, index) => {
    const [x, y] = [box.x + (index % columns) * (w + 30), box.y + Math.floor(index / columns) * each]
    const text = k.para(item, x + 18, y, w - 22, { size: k.s.lead, line: 1.25, maxHeight: each - 16 })
    k.rect(x, y - 1, 5, text.height + 3, { fill: k.accent })
  })
}

const own = {
  logo: {
    'civic-ledger-bands': { label: 'On the page and on two bands', draw: (k, box, book) => {
      const ground = k.ground.toUpperCase()
      const dark = logoGrounds(book, 8).filter((entry) => entry.hex !== ground).sort((a, b) => a.light - b.light)
      const bands = [...new Set([k.c('primary').toUpperCase(), dark[0]?.hex].filter((hex) => hex && hex !== ground))]
      const from = box.height * 0.575
      const each = (box.height - from) / bands.length
      const top = box.y + Math.min(210, box.height * 0.24)
      const place = { x: box.x + box.width * 0.49, width: box.width * 0.31 }
      const room = from + box.y - top - 40
      const paints = twoPaints(k)
      paints.forEach((paint, row) => k.logo({ ...place, y: top + row * room / paints.length, height: room / paints.length - 30 }, { align: 'start', paint }))
      bands.forEach((hex, index) => k.panel({ ...box, y: box.y + from + index * each, height: each }, hex, { radius: 0 }).logo({ ...place, y: box.y + from + index * each + each * 0.2, height: each * 0.6 }, { align: 'start' }))
    } }
  },
  versions: {
    'civic-ledger-pairs': { label: 'Named, two to a row', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length > 1 ? 2 : 1, gap: 30, rowGap: 20 }).forEach((cell, index) => {
        k.logo({ x: cell.x + cell.width * 0.16, y: cell.y, width: cell.width * 0.68, height: Math.min(cell.height - 60, 190) }, { logo: items[index] })
        caption(k, `**${items[index].label}**`, cell, cell.y + Math.min(cell.height - 60, 190) + 22)
      })
    } }
  },
  symbol: {
    'civic-ledger-halves': { label: 'On light and on dark', draw: (k, box, book) => {
      const cut = box.x + box.width * 0.647
      const deep = logoGrounds(book, 8).sort((a, b) => a.light - b.light)[0]?.hex ?? k.c('ink')
      const p = k.panel({ x: cut, y: box.y, width: box.x + box.width - cut, height: box.height }, deep, { radius: 0 })
      const side = Math.min(178, box.width * 0.18)
      ;[k, p].forEach((kit, column) => {
        const x = column ? (cut + box.x + box.width) / 2 - side / 2 : box.x + box.width * 0.5 - side / 2
        const paints = twoPaints(kit)
        paints.forEach((paint, row) => kit.symbol({ x, y: box.y + box.height * (paints.length > 1 ? 0.285 + row * 0.315 : 0.4), width: side, height: side }, { paint }))
      })
      return p
    } }
  },
  'logo-colour': {
    'civic-ledger-plates': { label: 'Named plates', draw: (k, box, book) => {
      const grounds = logoGrounds(book, 9)
      cells(box, grounds.length, { columns: grounds.length > 4 ? 3 : 2, gap: 42, rowGap: 24 }).forEach((cell, index) => {
        const plate = { ...cell, height: Math.min(cell.height - 34, cell.width * 0.72) }
        k.panel(plate, grounds[index].hex, { radius: 0 }).logo({ x: plate.x + plate.width * 0.18, y: plate.y + plate.height * 0.28, width: plate.width * 0.64, height: plate.height * 0.44 })
        k.text(grounds[index].name, plate.x, plate.y + plate.height + 20, { size: k.s.small, maxWidth: plate.width })
      })
    } }
  },
  'clear-space': {
    'civic-ledger-margin': { label: 'Dashed guides and arrows', draw: (k, box, book) => {
      const { ratio, measure } = book.guidance.clearSpace
      const { logo } = book
      const scale = Math.min(box.width * 0.7 / (logo.width + 2 * ratio * logo.height), box.height * 0.62 / (logo.height * (1 + 2 * ratio)))
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const x = box.x + (box.width - w) / 2
      const y = box.y + m
      const solid = { stroke: k.ink, width: 1.3 }
      const dashed = { stroke: k.ink, width: 1.2, dash: '6 3' }
      k.rect(x - m, y - m, w + 2 * m, h + 2 * m, solid)
      for (const at of [y, y + h]) k.rule(x - m, at, x + w + m, at, dashed)
      for (const at of [x, x + w]) k.rule(at, y - m, at, y + h + m, dashed)
      k.logo({ x, y, width: w, height: h })
      const arrow = (x1, y1, x2, y2) => {
        k.rule(x1, y1, x2, y2, solid)
        for (const [px, py, s] of [[x1, y1, 1], [x2, y2, -1]]) x1 === x2 ? k.path(`M${px - 4} ${py + 6 * s}L${px} ${py}L${px + 4} ${py + 6 * s}`, solid) : k.path(`M${px + 6 * s} ${py - 4}L${px} ${py}L${px + 6 * s} ${py + 4}`, solid)
      }
      arrow(x + w * 0.44, y - m, x + w * 0.44, y)
      arrow(x + w * 0.44, y + h, x + w * 0.44, y + h + m)
      arrow(x - m, y + h * 0.3, x, y + h * 0.3)
      arrow(x + w, y + h * 0.7, x + w + m, y + h * 0.7)
      caption(k, `Margin on every side: **${measure}**`, box, y + h + m + 26, { height: 60, size: k.s.body })
    } }
  },
  'minimum-size': {
    'civic-ledger-table': { label: 'Ruled table of sizes', capacity: 5, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 150)
      items.forEach((item, index) => {
        const y = box.y + index * each
        const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo || entry.options.layout === item.logo) ?? book.logo
        const symbol = item.logo === 'symbol' && book.symbol
        const shape = symbol ? { width: symbol.viewBox[2], height: symbol.viewBox[3] } : logo
        const least = item.mm ? item.mm * 96 / 25.4 : item.px
        const scale = Math.min(least / (item.by === 'height' ? shape.height : shape.width), 240 / shape.width, (each - 36) / shape.height)
        const at = { x: box.x, y: y + 22, width: shape.width * scale + 0.01, height: shape.height * scale + 0.01 }
        k.rule(box.x, y, box.x + box.width, y, { stroke: k.ink, width: 1.3 })
        if (symbol) k.symbol(at)
        else k.logo(at, { logo })
        const side = item.by === 'height' ? 'high' : 'wide'
        k.para(`**${item.label}**`, box.x + 270, y + 18, 190, { maxHeight: each - 26 })
        ;[['Print', item.mm && `${item.mm} mm ${side}`], ['Digital', item.px && `${item.px} px ${side}`]].filter(([, value]) => value).forEach(([key, value], column) => k.para([`**${key}**`, value], box.x + 480 + column * 150, y + 18, 140, { gap: 0.1, maxHeight: each - 26 }))
      })
      k.rule(box.x, box.y + items.length * each, box.x + box.width, box.y + items.length * each, { stroke: k.ink, width: 1.3 })
    } }
  },
  placement: {
    'civic-ledger-guides': { label: 'Formats with their guides', draw: (k, box, book) => {
      const grids = book.guidance.grids.items.slice(0, 3)
      const half = (box.width - 60) / 2
      const spots = grids.length < 2 ? [{ ...box, height: box.height - 30 }] : grids.length === 2 ? [0, 1].map((i) => ({ x: box.x + i * (half + 60), y: box.y, width: half, height: box.height - 30 })) : [{ x: box.x, y: box.y, width: half, height: box.height / 2 - 44 }, { x: box.x, y: box.y + box.height / 2 + 6, width: half, height: box.height / 2 - 44 }, { x: box.x + half + 60, y: box.y, width: half, height: box.height - 36 }]
      const order = grids.length === 3 ? [...grids].sort((a, b) => a.height / a.width - b.height / b.width) : grids
      order.forEach((grid, index) => {
        const spot = spots[index]
        const scale = Math.min(spot.width / grid.width, spot.height / grid.height)
        const sheet = { x: spot.x + (spot.width - grid.width * scale) / 2, y: spot.y, width: grid.width * scale, height: grid.height * scale }
        const p = index === 2 ? k.panel(sheet, 'primary', { radius: 0 }) : k
        k.rect(sheet.x, sheet.y, sheet.width, sheet.height, { stroke: k.line })
        const m = grid.margin * scale
        const live = { x: sheet.x + m, y: sheet.y + m, width: sheet.width - 2 * m, height: sheet.height - 2 * m }
        const guide = { stroke: p.mix(p.accent, p.ground, 0.5), width: 0.9 }
        for (let i = 1; i < grid.columns; i++) { const x = live.x + live.width * i / grid.columns; k.rule(x, sheet.y, x, sheet.y + sheet.height, guide) }
        for (let i = 1; i < 3; i++) k.rule(sheet.x, sheet.y + sheet.height * i / 3, sheet.x + sheet.width, sheet.y + sheet.height * i / 3, guide)
        k.rect(live.x, live.y, live.width, live.height, { stroke: p.ink, width: 1.1 })
        const mean = Math.sqrt(sheet.width * sheet.height)
        const size = k.logoSize({ width: Math.min(live.width * 0.6, mean * 0.4), height: mean * 0.15 })
        p.logo(cornerOf(live, grid.logo ?? book.guidance.placement.positions[0], size.width, size.height))
        caption(k, grid.label, { x: sheet.x - 20, width: sheet.width + 40 }, sheet.y + sheet.height + 12, { height: 20 })
      })
    } }
  },
  misuse: {
    'civic-ledger-faults': { label: 'Two to a row', capacity: 8, draw: (k, box, book, { items }) => {
      const rows = Math.ceil(items.length / 2)
      const each = Math.min(box.height / rows, 190)
      items.forEach((item, index) => {
        const cell = { x: box.x + (index % 2) * (box.width / 2 + 10), width: box.width / 2 - 10 }
        const y = box.y + Math.floor(index / 2) * each
        const scale = Math.min((each - 44) / MISUSE_TILE.height, 0.46)
        const tile = misuseArt(k.ctx, item.id, { prefix: k.uid('fault') })
        if (tile) k.group({ x: cell.x + (cell.width - MISUSE_TILE.width * scale) / 2, y, scale }, (inner) => inner.raw(tile.art))
        caption(k, sentence(item.id, item.label).replace(/^Don’t/, '**Do not**'), cell, y + MISUSE_TILE.height * scale + 8, { size: k.s.body })
      })
    } }
  },
  palette: {
    'civic-ledger-scale': { label: 'Swatches over ruled values', capacity: 8, draw: (k, box, book, { items }) => {
      const few = items.length < 5
      const count = Math.max(items.length, few ? 3 : 6)
      const gap = few ? Math.min(110, box.width * 0.1) : 18
      const w = (box.width - gap * (count - 1)) / count
      const high = few ? Math.min(232, box.height * 0.42) : Math.min(130, w)
      const stepped = !few && items.filter((entry) => / \d+$/.test(entry.name)).length > items.length / 2
      items.forEach((entry, index) => {
        const x = box.x + index * (w + gap)
        const swatch = { x, y: box.y, width: w, height: high }
        const p = k.panel(swatch, entry.hex, { radius: 0 })
        const step = / \d+$/.test(entry.name)
        if (stepped) p.text(String(index + 1), x + 8, box.y + 28, { size: k.s.heading, font: 'strong' })
        if (stepped && !step) p.para(entry.name, x + 8, box.y + high - 56, w - 14, { size: k.s.heading * 0.95, font: 'light', line: 1, maxHeight: 52 })
        if (!stepped) p.para(entry.name, x + 8, box.y + 10, w - 14, { size: few ? 34 : k.s.lead, font: few ? 'light' : 'strong', line: 1.05, maxHeight: high - 20, min: 8 })
        let y = box.y + high + (few ? 22 : 12)
        const values = [...colourSpecs(entry), few && entry.note && ['Use', entry.note]].filter(Boolean)
        const tone = k.accentOn(4.5)
        for (const [key, value] of values) {
          k.rule(x, y, x + w, y, { stroke: few ? k.ink : tone, width: 1.2 })
          k.text(key, x, y + 17, { size: k.s.small, font: 'strong', caps: !few, colour: few ? k.ink : tone })
          const lines = !few && key === 'CMYK' ? value.split(' ').reduce((rows, part) => (part === '*' ? [...rows.slice(0, -1), `${rows.at(-1)} *`] : [...rows, part.replace(/^([CMYK])/, '$1 = ')]), []) : value
          y = k.para(lines, x, y + 22, w, { size: few ? k.s.body : k.s.small, gap: 0, line: 1.3, min: 7.5, maxHeight: box.y + box.height - y - 24 }).bottom + 9
        }
        k.rule(x, y, x + w, y, { stroke: few ? k.ink : tone, width: 1.2 })
      })
    } }
  },
  pairs: {
    'civic-ledger-samples': { label: 'Two voices on one ground', capacity: 4, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length > 1 ? 2 : 1, gap: 30, rowGap: 24 }).forEach((cell, index) => {
        const { ground, name, texts } = items[index]
        const p = k.panel(cell, ground, { radius: 0 })
        const pad = 22
        const width = cell.width - 2 * pad
        const [first, second = first] = texts
        const top = p.para(first.textName, cell.x + pad, cell.y + pad, width, { size: k.s.heading * 1.2, font: 'strong', colour: first.text, line: 1.1, maxHeight: cell.height * 0.3 })
        if (second !== first) p.para(second.textName, cell.x + pad, top.bottom + 8, width, { size: k.s.heading * 1.2, colour: second.text, line: 1.1, maxHeight: cell.height * 0.24 })
        p.para([`**On ${name}**`, first.note, ...texts.slice(0, 4).map((entry) => `${entry.textName} ${entry.ratio.toFixed(1)} : 1`)].filter(Boolean), cell.x + pad, cell.y + cell.height * 0.6, width, { size: k.s.small, gap: 0.12, line: 1.35, maxHeight: cell.height * 0.4 - pad })
      })
    } }
  },
  shades: {
    'civic-ledger-steps': { label: 'Numbered steps with brackets', capacity: 3, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 230)
      items.forEach((entry, row) => {
        const y = box.y + row * each
        k.text(entry.name, box.x, y + 16, { size: k.s.lead, font: 'strong', maxWidth: 300 })
        const steps = k.shades(entry.hex)
        const gap = 10
        const w = (box.width - gap * (steps.length - 1)) / steps.length
        steps.forEach((step, index) => k.panel({ x: box.x + index * (w + gap), y: y + 32, width: w, height: Math.min(w * 1.1, each - 110) }, step.hex, { radius: 0 }).text(String(index + 1), box.x + index * (w + gap) + 6, y + 50, { size: k.s.body, font: 'strong' }))
        const under = y + 32 + Math.min(w * 1.1, each - 110) + 8
        for (const [label, from, to] of [['For grounds', 0, 2], ['For text', steps.length - 3, steps.length - 1]]) {
          const [x1, x2] = [box.x + from * (w + gap) + w / 2, box.x + to * (w + gap) + w / 2]
          k.path(`M${x1} ${under}V${under + 10}H${x2}V${under}M${(x1 + x2) / 2} ${under + 10}v8`, { stroke: k.ink, width: 1.2 })
          k.text(label, (x1 + x2) / 2, under + 34, { size: k.s.body, font: 'strong', anchor: 'middle' })
        }
      })
    } }
  },
  typefaces: {
    'civic-ledger-specimens': { label: 'Name, use and alphabet', capacity: 4, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 230)
      items.forEach((face, index) => {
        const y = box.y + index * each
        const x = box.x + box.width * 0.45
        const role = face.weights.at(-1).role
        k.text('Aa', box.x + box.width, y + Math.min(130, each * 0.72), { size: Math.min(140, each * 0.72), font: role, anchor: 'end', colour: k.mix(k.ground, k.accent, 0.16), decor: true })
        k.text(face.family, box.x, y + 24, { size: k.s.heading * 1.1, font: role, maxWidth: box.width * 0.4 })
        if (face.note) k.para(face.note, box.x, y + 44, box.width * 0.38, { maxHeight: each - 64 })
        k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '1234567890!@#$%&*()+'], x, y + 6, box.width * 0.55, { size: 21, font: face.weights[0].role, tracking: 0.05, gap: 0, line: 1.45, maxHeight: each - 24 })
      })
    } }
  },
  weights: {
    'civic-ledger-rows': { label: 'Ruled rows', capacity: 9, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 84)
      items.forEach((item, index) => {
        const y = box.y + index * each
        k.rule(box.x, y, box.x + box.width, y, { stroke: k.ink, width: 1.3 })
        k.text(`${item.family} ${item.name}`, box.x + 198, y + each * 0.64, { size: Math.min(36, each * 0.46), font: item.role, maxWidth: box.width - 200, min: 12 })
        k.text(`Weight ${item.weight}`, box.x, y + each * 0.62, { size: k.s.body })
      })
      k.rule(box.x, box.y + items.length * each, box.x + box.width, box.y + items.length * each, { stroke: k.ink, width: 1.3 })
    } }
  },
  characters: {
    'civic-ledger-sheet': { label: 'Large, with a letter behind', capacity: 1, draw: (k, box, book, { items: [item] }) => {
      k.text('Aa', box.x + box.width, box.y + box.height, { size: box.height * 0.56, font: item.role, anchor: 'end', colour: ghostOf(k, 0.34), decor: true })
      k.rule(box.x, box.y, box.x + box.width, box.y, { stroke: k.ink, width: 1.3 })
      k.text(`${item.family} ${item.name}`, box.x, box.y + 26, { size: k.s.lead, maxWidth: box.width })
      const lines = ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', 'abcdefghijklm', 'nopqrstuvwxyz', '1234567890', '!@#$%&*()+?']
      const step = Math.min(86, (box.height - 40) / lines.length)
      lines.forEach((line, index) => k.text(line, box.x, box.y + 40 + (index + 0.72) * step, { size: step * 0.68, font: item.role, tracking: 0.06, maxWidth: box.width }))
    } }
  },
  voice: {
    'civic-ledger-numerals': { label: 'Rules with large numbers', capacity: 4, draw: (k, box, book, { items }) => {
      if (!items.length) { k.para(book.guidance.voice.summary, box.x, box.y, box.width, { size: k.s.title, line: 1.25, maxHeight: box.height }); return }
      const each = Math.min(box.height / items.length, 156)
      items.forEach((item, index) => {
        const y = box.y + index * each
        k.text(String(index + 1), box.x + 54, y + 72, { size: 100, font: 'strong', anchor: 'end', colour: k.mix(k.ground, k.accent, 0.13), decor: true })
        const title = k.para(item.title, box.x + 76, y, box.width - 80, { size: k.s.lead * 1.15, font: 'strong', colour: k.accentOn(4.5), line: 1.2, maxHeight: 50 })
        k.para([item.text, ...item.do.map((line) => `**Do** ${line}`), ...item.dont.map((line) => `**Do not** ${line}`)].filter(Boolean), box.x + 76, title.bottom + 7, box.width - 100, { size: k.s.lead * 0.92, line: 1.3, gap: 0.2, maxHeight: each - title.height - 24 })
      })
    } }
  },
  accessibility: {
    'civic-ledger-barred': { label: 'Barred lines in two columns', capacity: 18, draw: (k, box, book, { items }) => barred(k, box, items) }
  },
  device: {
    'civic-ledger-tones': { label: 'Blends, a crop and a screen', draw: (k, box, book) => {
      const g = 18
      const screen = { x: box.x + box.width * 0.64, y: box.y, width: box.width * 0.36, height: box.height }
      const wide = screen.x - box.x - g
      const small = wide * 0.58
      const high = box.height * 0.29
      const [lead, ink, light] = [k.c('primary'), k.c('ink'), k.c('light')]
      const cover = (at, index, from, to, angle) => (book.patterns[index] ? k.pattern(at, { index, radius: 0 }) : blend(k, at, from, to, { angle }))
      cover({ x: box.x, y: box.y, width: small, height: high }, 0, lead, k.mix(lead, ink, 0.6), 90)
      cover({ x: box.x, y: box.y + high + g, width: small, height: high }, 1, k.ground, ink, 90)
      cover({ x: box.x, y: box.y + 2 * (high + g), width: wide, height: box.height - 2 * (high + g) }, 2, lead, light, 0)
      const crop = { x: box.x + small + g, y: box.y, width: wide - small - g, height: 2 * high + g }
      k.group({ clip: crop }, (inner) => { inner.panel(crop, 'light', { radius: 0 }).symbol({ x: crop.x + 14, y: crop.y - crop.height * 0.12, width: crop.height * 1.2, height: crop.height * 1.2 }, { align: 'start', valign: 'top' }) })
      blend(k, screen, deepOf(k), ink)
      k.on(deepOf(k)).symbol({ x: screen.x + screen.width * 0.27, y: screen.y + screen.height * 0.3, width: screen.width * 0.46, height: screen.height * 0.24 })
    } }
  },
  icons: {
    'civic-ledger-index': { label: 'Named list in columns', capacity: 40, draw: (k, box, book, { items }) => {
      const columns = items.length > 10 ? 3 : 2
      const rows = Math.ceil(items.length / columns)
      const w = box.width / columns
      const each = Math.min(box.height / rows, 64)
      const side = Math.min(34, each * 0.72)
      for (let column = 1; column < columns; column++) k.rule(box.x + column * w - 14, box.y, box.x + column * w - 14, box.y + rows * each, { stroke: k.ink, width: 0.8 })
      items.forEach((icon, index) => {
        const [x, y] = [box.x + Math.floor(index / rows) * w, box.y + (index % rows) * each]
        const size = icon.size ?? book.brand.icons.size ?? 64
        k.raw(`<g color="${k.ink}">`)
        k.nested(`icons/${icon.id}`, { x, y, width: side, height: side }, { width: size, height: size, frame: false })
        k.raw('</g>')
        k.para(String(icon.title ?? icon.label ?? icon.id).replaceAll('-', ' '), x + side + 12, y + side / 2 - k.s.body * (k.measure(String(icon.title ?? icon.id), { size: k.s.body }) > w - side - 40 ? 1.1 : 0.55), w - side - 38, { size: k.s.body, line: 1.15, maxHeight: each - 4 })
      })
    } }
  },
  photography: {
    'civic-ledger-wall': { label: 'Picture wall', capacity: 6, draw: (k, box, book, { items }) => {
      const named = items.filter((item) => item.title)
      const words = named.length ? 116 : 0
      wall({ ...box, height: box.height - words }, Math.max(items.length, named.length ? 0 : 6)).forEach((cell, index) => k.photo(cell, { index, radius: 0 }))
      cells({ ...box, y: box.y + box.height - words + 16, height: words - 16 }, named.length, { columns: named.length, gap: 18 }).forEach((cell, index) => k.para([`**${named[index].title}**`, named[index].text].filter(Boolean), cell.x, cell.y, cell.width, { size: k.s.small, gap: 0.15, line: 1.3, maxHeight: cell.height }))
    } }
  },
  applications: {
    'civic-ledger-spreads': { label: 'Pieces laid on tinted panels', capacity: 4, draw: (k, box, book, { items }) => {
      const grounds = ['light', k.mix(k.c('ink'), '#FFFFFF', 0.72), k.mix(k.c('primary'), '#FFFFFF', 0.78), 'light']
      cells(box, items.length, { columns: items.length > 1 ? 2 : 1, gap: 18, rowGap: 14 }).forEach((cell, index) => {
        const plate = { ...cell, height: cell.height - 30 }
        k.panel(plate, grounds[index], { radius: 0 })
        const pad = Math.min(plate.width, plate.height) * 0.1
        k.nested(`templates/${items[index].id}`, { x: plate.x + pad, y: plate.y + pad, width: plate.width - 2 * pad, height: plate.height - 2 * pad }, { frame: false })
        k.text(items[index].label ?? items[index].id, plate.x, plate.y + plate.height + 18, { size: k.s.small, maxWidth: plate.width })
      })
    } }
  }
}

const words = (k, section, { top = TOP, foot = FOOT, width = WORDS } = {}) => {
  const title = k.para(section.title, LEFT, top - 6, width, { size: k.s.title, font: 'strong', colour: k.accentOn(3), line: 1.03, maxHeight: 190, min: 24 })
  const room = foot - title.bottom - 26
  const share = section.notes.length ? room * 0.62 : room
  const text = k.para(section.text, LEFT, title.bottom + 26, width, { line: 1.26, gap: 1.05, maxHeight: share })
  if (section.notes.length) k.para(section.notes, LEFT, text.bottom + (section.text.length ? 22 : 0), width, { line: 1.26, gap: 0.55, maxHeight: foot - text.bottom - 22 })
}

export default {
  id: 'civic-ledger',
  label: 'Civic ledger',
  description: 'A ruled ledger across the top of every page, words in a narrow column, evidence in a wide one, and flooded chapter pages with an oversized number.',
  width: W,
  height: H,
  theme: { sizes: { cover: 300, title: 35, heading: 24, lead: 18, body: 14.5, small: 13, label: 11 }, radius: 0, faces: { strong: ['semibold', 'bold', 'medium'], heading: ['semibold', 'bold', 'heading'], title: ['semibold', 'bold', 'heading'] } },
  figures: { logo: 'civic-ledger-bands', versions: 'civic-ledger-pairs', symbol: 'civic-ledger-halves', 'logo-colour': 'civic-ledger-plates', 'clear-space': 'civic-ledger-margin', 'minimum-size': 'civic-ledger-table', placement: 'civic-ledger-guides', misuse: 'civic-ledger-faults', palette: 'civic-ledger-scale', pairs: 'civic-ledger-samples', shades: 'civic-ledger-steps', typefaces: 'civic-ledger-specimens', weights: 'civic-ledger-rows', characters: 'civic-ledger-sheet', voice: 'civic-ledger-numerals', accessibility: 'civic-ledger-barred', device: 'civic-ledger-tones', icons: 'civic-ledger-index', photography: 'civic-ledger-wall', applications: 'civic-ledger-spreads' },
  own,

  cover: (k, { book }) => {
    const p = k.panel(page, 'primary', { radius: 0 })
    if (book.pictures) k.group({ opacity: 0.3 }, (inner) => inner.photo(page))
    else blend(k, page, 'primary', deepOf(k))
    k.group({ clip: page }, (inner) => inner.symbol({ x: 800, y: -56, width: 620, height: 620 }, { colour: deepOf(k), opacity: 0.75 }))
    p.logo({ x: LEFT, y: 54, width: 500, height: 146 }, { align: 'start', valign: 'top' })
    const parts = book.title.split(' ')
    const widest = Math.max(...parts.map((part) => p.measure(part, { size: 100, font: 'light' })))
    const size = Math.min(k.s.cover, (W - 24) / widest * 100, 520 / parts.length)
    const drop = /[gjpqy]/.test(parts.at(-1)) ? size * 0.2 : 0
    parts.forEach((part, index) => p.text(part, 6, H - 34 - drop - (parts.length - 1 - index) * size * 0.8, { size, font: 'light', colour: p.contrast(p.c('light'), p.ground) >= 3 ? 'light' : p.ink }))
  },

  contents: (k, { book, contents }) => {
    const p = k.panel(page, 'primary', { radius: 0 })
    register(p, book, contents.map((chapter) => [`${chapter.number}.0`, chapter.label, chapter.page]), { room: 730 })
    p.text('Contents', LEFT, BASE, { size: 104, colour: p.contrast(p.c('light'), p.ground) >= 3 ? 'light' : p.ink, maxWidth: 1000 })
  },

  chapter: (k, { book, chapter, contents }) => {
    const p = k.panel(page, chapterGround(k, chapter.number), { radius: 0 })
    const { sections } = contents[chapter.number - 1]
    register(p, book, sections.map((section) => [section.number, section.label, section.page]), { room: 610 })
    const number = String(chapter.number)
    p.text(number, LEFT - 6, BASE, { size: 300, colour: ghostOf(p), decor: true })
    const x = LEFT + p.measure(number, { size: 300 }) * 0.78
    p.text(chapter.label, x, BASE, { size: 92, colour: p.accentOn(3), maxWidth: RIGHT - x })
  },

  section: (k, spread) => {
    const { section, figure } = spread
    const id = section.figureId
    if (id === 'civic-ledger-bands') {
      figure(page)
      heading(k, spread)
      words(k, section, { foot: H * 0.55, width: 330 })
      return
    }
    if (id === 'civic-ledger-halves') {
      const dark = figure(page)
      heading(k, spread, dark)
      words(k, section)
      return
    }
    if (id === 'civic-ledger-sheet') {
      const p = k.panel(page, 'primary', { radius: 0 })
      heading(p, spread)
      words(p, section)
      figure({ ...figureBox, y: TOP - 14 }, { k: p })
      return
    }
    heading(k, spread)
    if (id === 'civic-ledger-scale' && spread.items.length > 4) {
      const [first] = spread.items
      const lead = spread.part === 1
      const whole = spread.items.every((entry) => entry.group === first.group)
      const lit = [...spread.items].sort((a, b) => b.chroma - a.chroma).find((entry) => entry.chroma > 0.12 && k.contrast(entry.hex, k.ground) >= 3)?.hex
      const tone = whole && !spread.items.some((entry) => entry.hex === k.accent.toUpperCase()) && lit
      const title = k.para(whole ? first.group : section.title, LEFT, 178, 520, { size: k.s.title, font: 'strong', colour: tone || k.accentOn(3), line: 1.05, maxHeight: 44 })
      if (lead) k.para(section.text, LEDGER + 198, 168, RIGHT - LEDGER - 198, { line: 1.26, maxHeight: 74 })
      figure({ x: LEFT, y: Math.max(title.bottom + 20, 254), width: RIGHT - LEFT, height: 540 })
      if (section.notes.length) k.para(section.notes, LEFT, FOOT - 6, RIGHT - LEFT, { size: k.s.small, colour: k.muted, maxHeight: 24 })
      return
    }
    words(k, section)
    figure(figureBox)
  },

  closing: (k, { book }) => {
    const p = k.panel(page, 'primary', { radius: 0 })
    ledgerRules(p, 0)
    ledgerRules(p, 1)
    owner(p, book)
    const { email, url } = book.about.contact
    const ask = email ?? url
    p.logo({ x: LEDGER, y: 640, width: 400, height: 118 }, { align: 'start', valign: 'bottom' })
    p.para([`${book.name}, ${book.title}, ${book.edition}`, ask && `Questions about the brand: **${ask}**`].filter(Boolean), LEDGER, 790, 460, { line: 1.3, gap: 0.8, maxHeight: 80 })
  }
}
