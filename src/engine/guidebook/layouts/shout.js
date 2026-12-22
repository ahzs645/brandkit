import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
import { colourSpecs, cornerOf } from '../sections/shared.js'
import { logoGround, logoTiles } from '../logo-grounds.js'

// Eight columns on a wide page. Small words stay in the first two; the other six are for something
// very large, and colour runs to every edge.
const W = 1920
const H = 1080
const M = 54
const column = (index) => M + 227.6 * index
const PAGE = { x: 0, y: 0, width: W, height: H }
const TEXT = 433
const TOP = 178
const FIGURE = { x: column(2), y: TOP, width: W - M - column(2), height: 772 }
const BLEED = { x: 500, y: 0, width: W - 500, height: H }

/** The brand's bright colours, the primary first: what pages are flooded with. */
const huesOf = (book) => {
  const primary = book.brand.roles?.primary
  const bright = book.palette.filter((entry) => entry.chroma > 0.12 && entry.light > 0.045)
  const list = [...bright.filter((entry) => entry.key === primary), ...bright.filter((entry) => entry.key !== primary)].map((entry) => entry.hex)
  return list.length > 1 ? list : [...(list.length ? list : ['primary']), 'light']
}
const hue = (book, index) => { const list = huesOf(book); return list.at(index < 0 ? index : index % list.length) }
/** Large type takes the paper colour wherever that reads at a large size. */
const loud = (k) => (k.contrast(k.c('paper'), k.ground) >= 3 ? 'paper' : k.ink)
const slab = (k, box, amount = 0.1) => k.panel(box, k.mix(k.ground, k.ink, amount), { radius: 0 })

const SECTION_GROUND = {
  values: 1, 'app-icon': 1, products: 'ink', placement: 0
}
const CHAPTER_GROUND = { type: 0, layout: 0, applications: 0, graphics: -1, imagery: 1, motion: 1 }
const groundOf = (page) => {
  if (page.section.id === 'personality') return hue(page.book, page.part % 2 ? -1 : 1)
  if (page.section.id === 'partners' || (page.section.id === 'versions' && page.part > 1)) return logoGround(page.book, 'ink')
  const wanted = SECTION_GROUND[page.section.id] ?? CHAPTER_GROUND[page.chapter.id]
  return typeof wanted === 'number' ? hue(page.book, wanted) : wanted
}

/** Running heads and the foot. Where a picture runs off the page they keep to the left of `edge`. */
const furniture = (k, page, { edge } = {}) => {
  const { book } = page
  const size = k.s.label
  const room = edge ? edge - M - 100 : TEXT
  const full = book.title.includes(book.name) ? book.title : `${book.name} ${book.title}`
  const number = String(page.number).padStart(3, '0')
  k.text([full, book.name].find((name) => k.measure(name, { size }) <= room) ?? book.title, M, 66, { size, maxWidth: room })
  if (edge) {
    if (page.section) k.text(`${page.chapter.label}, ${page.section.label}`, M, 84, { size, maxWidth: room })
    k.text(number, edge - 28, 66, { size, anchor: 'end' })
  } else {
    if (page.chapter) k.text(page.chapter.label, column(2), 66, { size, maxWidth: 210 })
    if (page.section) k.text(page.section.label, column(3), 66, { size, maxWidth: 440 })
    if (page.parts > 1) k.text(`${page.part} of ${page.parts}`, column(3), 84, { size })
    k.text(number, W - M, 66, { size, anchor: 'end' })
  }
  k.text([book.edition, book.date].filter(Boolean).join(', '), M, 1026, { size: size * 0.9, maxWidth: TEXT - 40 })
}

/** Heading and words in the first two columns; a short note goes to the foot, as small print. */
const words = (k, page, { width = TEXT, bottom = 950, foot = true } = {}) => {
  const { title, text } = page.section
  const notes = page.section.figureId === 'shout-margin' ? [] : page.section.notes
  const small = foot && notes.join(' ').length <= 220
  const head = k.para(title, M, 176, width, { size: 31, font: 'heading', line: 1.06, colour: loud(k), maxHeight: 140 })
  const body = [...text, ...(small ? [] : notes)]
  if (body.length) k.para(body, M, head.bottom + 22, width, { line: 1.16, gap: 1.1, maxHeight: bottom - head.bottom - 22 })
  if (small && notes.length) k.para(notes, FIGURE.x, 1002, FIGURE.width, { size: k.s.label, line: 1.2, gap: 0.2, maxHeight: 44 })
}

const flood = (k, ground) => (ground ? k.panel(PAGE, ground, { radius: 0 }) : k)

/** A palette in uneven columns: wide for the lead colours, then narrow, the last one shared. */
const paletteColumns = (box, count) => {
  const shares = count > 4 ? [2, 2, 2, 1, 1] : count === 3 ? [2, 1, 1] : Array(count).fill(1)
  const unit = box.width / shares.reduce((sum, share) => sum + share, 0)
  let x = box.x
  const columns = shares.map((share) => { const cell = { x, y: box.y, width: unit * share, height: box.height }; x += cell.width; return cell })
  if (count < 6) return columns
  const last = columns.pop()
  return [...columns, { ...last, height: last.height / 2 }, { ...last, y: last.y + last.height / 2, height: last.height / 2 }]
}

/** A round numbered badge, as the diagrams and their keys use. */
const badge = (k, cx, cy, r, label) => {
  const ground = k.contrast(k.c('ink'), k.ground) >= 1.6 ? 'ink' : k.ink
  k.circle(cx, cy, r, { fill: ground })
  k.on(ground).text(String(label), cx, cy + r * 0.36, { size: r, font: 'title', anchor: 'middle', decor: true })
}

/** Page shapes packed into one block: two stacked on the left and the tallest on the right, or a row. */
const packSheets = (box, grids, gap) => {
  const ratio = (grid) => grid.width / grid.height
  if (grids.length === 3) {
    const [tall, ...rest] = [...grids].sort((a, b) => ratio(a) - ratio(b))
    const stack = 1 / ratio(rest[0]) + 1 / ratio(rest[1])
    const h = Math.min(box.height, (box.width - gap + gap / stack) / (1 / stack + ratio(tall)))
    const w = (h - gap) / stack
    const wide = rest.sort((a, b) => ratio(b) - ratio(a))
    const first = w / ratio(wide[0])
    return [
      { grid: wide[0], x: box.x, y: box.y, width: w, height: first },
      { grid: wide[1], x: box.x, y: box.y + first + gap, width: w, height: w / ratio(wide[1]) },
      { grid: tall, x: box.x + w + gap, y: box.y, width: h * ratio(tall), height: h }
    ]
  }
  const total = grids.reduce((sum, grid) => sum + ratio(grid), 0)
  const h = Math.min(box.height, (box.width - gap * (grids.length - 1)) / total)
  let x = box.x
  return grids.map((grid) => { const cell = { grid, x, y: box.y, width: h * ratio(grid), height: h }; x += cell.width + gap; return cell })
}

/** One sheet with its margins and columns ruled right across it. Returns its kit and live area. */
const ruledSheet = (k, cell) => {
  const { grid } = cell
  const p = k.panel(cell, 'paper', { radius: 0 })
  const scale = cell.width / grid.width
  const m = grid.margin * scale
  const live = { x: cell.x + m, y: cell.y + m, width: cell.width - 2 * m, height: cell.height - 2 * m }
  const stroke = p.ink
  for (const x of [live.x, live.x + live.width]) p.rule(x, cell.y, x, cell.y + cell.height, { stroke })
  for (const y of [live.y, live.y + live.height]) p.rule(cell.x, y, cell.x + cell.width, y, { stroke })
  for (let i = 1; i < grid.columns; i++) { const x = live.x + live.width * i / grid.columns; p.rule(x, cell.y, x, cell.y + cell.height, { stroke, width: 0.5 }) }
  return { p, live, m, scale }
}

/** An edge cut by hand: a line across the box that wanders a little, the same way each time. */
const cutEdge = (box, y, seed) => Array.from({ length: 13 }, (_, i) => `${n(box.x + box.width * i / 12)} ${n(y + Math.sin(i * 1.9 + seed * 2.3) * box.height * 0.006 + Math.sin(i * 0.7 + seed) * box.height * 0.009)}`)

const own = {
  introduction: {
    'shout-statement': { label: 'Very large words', draw: (k, box, book) => { k.para(book.about.purpose, box.x, box.y, box.width * 0.86, { size: box.width * 0.044, font: 'heading', line: 1.02, gap: 1, colour: loud(k), maxHeight: box.height }) } }
  },
  strategy: {
    'shout-idea': { label: 'One idea at a time', capacity: 1, draw: (k, box, book, { items: [item] }) => {
      const head = k.para(item.title, box.x, box.y, box.width, { size: box.width * 0.106, font: 'title', line: 1, colour: loud(k), maxHeight: box.height * 0.4 })
      k.para(item.text, box.x, head.bottom + box.height * 0.06, box.width * 0.84, { size: box.width * 0.031, font: 'heading', bold: 'heading', line: 1.04, colour: loud(k), maxHeight: box.y + box.height - head.bottom - box.height * 0.06 })
    } }
  },
  values: {
    'shout-numbered': { label: 'Numbered, very large', capacity: 4, draw: (k, box, book, { items }) => {
      const each = box.height / Math.max(items.length, 3)
      const size = Math.min(each * 0.62, box.width * 0.1)
      const indent = size * 0.78
      items.forEach((item, index) => {
        const y = box.y + index * each
        const base = y + size * 0.72
        k.text(`${book.about.values.indexOf(item) + 1}.`, box.x, base, { size: size * 0.56, font: 'title', colour: loud(k) })
        const line = k.text(item.title, box.x + indent, base, { size, font: 'title', colour: loud(k), maxWidth: box.width - indent })
        if (item.text) k.para(item.text, box.x + indent, line.bottom + 4, (box.width - indent) * 0.72, { line: 1.18, maxHeight: y + each - line.bottom - 12 })
      })
    } }
  },
  personality: {
    'shout-trait': { label: 'One trait and a picture', capacity: 1, draw: (k, box, book, { items: [item] }) => {
      const index = book.guidance.strategy.personality.indexOf(item)
      const x = box.x + box.width * 0.028
      const w = box.width * 0.36
      const edge = box.width * 0.42
      const title = `${index + 1}. ${item.title}`
      // The number stays on the line of the first word.
      const start = k.measure(title.split(/\s+/).slice(0, 2).join(' '), { size: 1, font: 'title' })
      const head = k.para(title, x, box.y + box.height * 0.15, w, { size: Math.min(box.width * 0.05, w / start * 0.99), font: 'title', line: 1, colour: loud(k), maxHeight: box.height * 0.3 })
      if (item.text) k.para(item.text, x, head.bottom + box.height * 0.04, w, { size: box.width * 0.0305, font: 'heading', line: 1.03, colour: loud(k), maxHeight: box.y + box.height * 0.8 - head.bottom })
      k.photo({ x: box.x + edge, y: box.y, width: box.width - edge, height: box.height }, { index, radius: 0 })
    } }
  },
  voice: {
    'shout-example': { label: 'One principle, with examples', capacity: 1, draw: (k, box, book, { items: [item] }) => {
      if (!item) { k.para(book.guidance.voice.summary, box.x, box.y, box.width, { size: box.width * 0.044, font: 'heading', line: 1.04, colour: loud(k), maxHeight: box.height }); return }
      const examples = [...item.do.map((line) => ['Do', line]), ...item.dont.map((line) => ['Don’t', line])]
      const side = examples.length ? box.width * 0.3 : 0
      const w = box.width - side - (side ? box.width * 0.05 : 0)
      const index = book.guidance.voice.principles.indexOf(item)
      const head = k.para(`${index + 1}. ${item.title}`, box.x, box.y, w, { size: box.width * 0.07, font: 'title', line: 1, colour: loud(k), maxHeight: box.height * 0.34 })
      k.para(item.text, box.x, head.bottom + box.height * 0.045, w, { size: box.width * 0.04, font: 'heading', line: 1.03, colour: loud(k), maxHeight: box.y + box.height - head.bottom - box.height * 0.045 })
      const x = box.x + box.width - side
      const each = Math.min(box.height / Math.max(1, examples.length), box.height * 0.2)
      examples.forEach(([sign, line], row) => {
        const y = box.y + row * each
        k.text(sign, x, y + k.s.label * 0.8, { size: k.s.label })
        k.para(line, x, y + k.s.label * 1.5, side, { size: k.s.body * 1.25, font: 'heading', line: 1.08, colour: loud(k), maxHeight: each - k.s.label * 2.2 })
      })
    } }
  },
  messages: {
    'shout-lines': { label: 'As large as they go', capacity: 3, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => k.para(item, box.x, box.y + index * each, box.width, { size: Math.min(box.width * 0.15, each * 0.62), font: 'title', line: 0.98, colour: loud(k), maxHeight: each * 0.88 }))
    } }
  },
  words: {
    'shout-dashes': { label: 'Dashed columns', draw: (k, box, book) => {
      const { use, avoid } = book.guidance.voice
      const gap = box.width * 0.04
      const w = (box.width - 3 * gap) / 4
      const size = k.s.body * 1.15
      const columnOf = (title, items, x, span) => {
        if (!items.length) return
        k.text(title, x, box.y + size * 0.8, { size: size * 1.2, font: 'heading', colour: loud(k), maxWidth: span * w })
        const per = Math.ceil(items.length / span)
        for (let part = 0; part < span; part++) {
          const slice = items.slice(part * per, (part + 1) * per)
          if (slice.length) k.list(slice, x + part * (w + gap), box.y + size * 2.4, w, { size, bullet: '—', bulletColour: k.ink, gap: 0.12, line: 1.14, maxHeight: box.height - size * 2.4 })
        }
      }
      columnOf('We say', use, box.x, avoid.length ? 2 : 4)
      columnOf('We don’t say', avoid, box.x + (use.length ? 2 * (w + gap) : 0), use.length ? 2 : 4)
    } }
  },
  logo: {
    'shout-large': { label: 'Large, and very small', draw: (k, box, book) => {
      const at = k.logo({ x: box.x + box.width * 0.06, y: box.y + box.height * 0.1, width: box.width * 0.6, height: box.height * 0.68 }, { valign: 'middle' })
      const small = { x: box.x + box.width * 0.78, width: box.width * 0.2, height: box.height * 0.09 }
      const tiny = k.logo({ ...small, y: at.y + at.height - small.height }, { align: 'start', valign: 'bottom' })
      k.text('The same logo, small', tiny.x, tiny.y + tiny.height + k.s.label * 1.8, { size: k.s.label, maxWidth: small.width })
    } }
  },
  symbol: {
    'shout-split': { label: 'On paper and on colour', draw: (k, box) => {
      const half = box.width * 0.5
      const side = Math.min(half * 0.5, box.height * 0.5)
      const draw = (p, x) => p.symbol({ x: x + (half - side) / 2, y: box.y + (box.height - side) / 2, width: side, height: side })
      draw(k, box.x)
      draw(k.panel({ x: box.x + half, y: box.y, width: half, height: box.height }, 'primary', { radius: 0 }), box.x + half)
    } }
  },
  versions: {
    'shout-stack': { label: 'One above another', capacity: 3, draw: (k, box, book, { items }) => {
      const each = box.height / Math.max(items.length, 2)
      items.forEach((logo, index) => {
        const y = box.y + index * each
        k.text(logo.label.replace(/^\w/, (letter) => letter.toUpperCase()), box.x + box.width * 0.16, y + k.s.label * 0.8, { size: k.s.label, maxWidth: box.width * 0.8 })
        k.logo({ x: box.x + box.width * 0.16, y: y + k.s.label * 2.6, width: box.width * 0.7, height: each - k.s.label * 4.6 }, { logo, align: 'start', valign: 'top' })
      })
    } }
  },
  'logo-colour': {
    'shout-tiles': { label: 'Tiles in every colour', draw: (k, box, book) => {
      const tiles = logoTiles(book).slice(0, 18)
      const columns = tiles.length > 8 ? 6 : tiles.length > 3 ? 4 : 3
      const gap = 10
      const side = Math.min((box.width - gap * (columns - 1)) / columns, (box.height - gap * (Math.ceil(tiles.length / columns) - 1)) / Math.ceil(tiles.length / columns))
      tiles.forEach((tile, index) => {
        const cell = { x: box.x + (index % columns) * (side + gap), y: box.y + Math.floor(index / columns) * (side + gap), width: side, height: side }
        k.panel(cell, tile.ground, { radius: side * 0.03 }).logo({ x: cell.x + side * 0.2, y: cell.y + side * 0.2, width: side * 0.6, height: side * 0.6 }, { paint: tile.paint })
      })
    } }
  },
  'clear-space': {
    'shout-margin': { label: 'Shaded margin', draw: (k, box, book) => {
      const { logo } = book
      const { ratio, measure } = book.guidance.clearSpace
      const scale = Math.min(box.width * 0.86 / (logo.width + 2 * ratio * logo.height), box.height * 0.84 / (logo.height * (1 + 2 * ratio)))
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const at = { x: box.x + (box.width * 0.9 - w) / 2, y: box.y + m }
      const p = slab(k, { x: at.x - m, y: box.y, width: w + 2 * m, height: h + 2 * m }, 0.08)
      for (const x of [at.x - m, at.x + w]) for (const y of [box.y, at.y + h]) slab(p, { x, y, width: m, height: m }, 0.12)
      if (m > k.s.label) for (const [x, y] of [[at.x + w / 2, box.y + m / 2], [at.x + w / 2, at.y + h + m / 2], [at.x - m / 2, at.y + h / 2], [at.x + w + m / 2, at.y + h / 2]]) p.text('x', x, y + m * 0.2, { size: Math.min(m * 0.8, k.s.title), font: 'title', anchor: 'middle', colour: p.mix(p.ground, p.ink, 0.3), decor: true })
      k.logo({ x: at.x, y: at.y, width: w, height: h })
      k.text(`x = ${measure}`, at.x - m, box.y + h + 2 * m + k.s.small * 1.8, { size: k.s.small, maxWidth: box.width * 0.9 })
    } }
  },
  'minimum-size': {
    'shout-actual': { label: 'At its real size', capacity: 4, draw: (k, box, book, { items }) => {
      const w = box.width / Math.max(3, items.length)
      items.forEach((item, index) => {
        const x = box.x + index * w
        const logo = book.logos.find((entry) => [entry.key, entry.options.signature, entry.options.layout].includes(item.logo)) ?? book.logo
        const real = Math.min(w * 0.8, item.mm ? item.mm / 0.264583 : item.px)
        const size = item.by === 'height' ? { width: w * 0.8, height: real } : { width: real, height: box.height * 0.4 }
        k.text(item.label ?? 'Logo', x, box.y + k.s.label * 0.8, { size: k.s.small, maxWidth: w - 20 })
        const place = { x, y: box.y + k.s.label * 3, ...size }
        const at = item.logo === 'symbol' ? k.symbol(place, { align: 'start', valign: 'top' }) : k.logo(place, { logo, align: 'start', valign: 'top' })
        const how = item.by === 'height' ? 'high' : 'wide'
        k.para([item.mm && `Print: ${item.mm} mm ${how}`, item.px && `Screen: ${item.px} px ${how}`].filter(Boolean), x, at.y + at.height + k.s.label * 1.6, w - 20, { size: k.s.small, line: 1.2, gap: 0.1 })
      })
    } }
  },
  placement: {
    'shout-sheets': { label: 'Ruled sheets with the logo', draw: (k, box, book) => {
      const { positions } = book.guidance.placement
      for (const cell of packSheets(box, book.guidance.grids.items.slice(0, 3), box.width * 0.007)) {
        const { p, live } = ruledSheet(k, cell)
        const size = p.logoSize({ width: live.width * 0.26, height: live.height * 0.2 })
        const place = cornerOf(live, cell.grid.logo ?? positions[0], size.width, size.height)
        const above = place.y > live.y + live.height * 0.4
        const banner = live.width > live.height * 3
        const type = banner ? Math.min(live.height * 0.5, live.width * 0.08) : Math.min(live.width * 0.14, live.height * 0.16)
        const high = type * (banner ? 1.05 : 2.05)
        p.logo(place)
        p.para(banner ? 'This is a headline' : 'This is\na headline', live.x, above || banner ? live.y - type * 0.04 : live.y + live.height - high, live.width * (banner ? 0.7 : 0.96), { size: type, font: 'title', line: 1, gap: 0, colour: type >= 26 ? p.accent : p.ink, maxHeight: high + 2 })
      }
    } }
  },
  misuse: {
    'shout-crossed': { label: 'Crossed out', capacity: 9, draw: (k, box, book, { items }) => {
      // The band of a misuse tile between its corner mark and its foot.
      const band = { y: 47, height: 206 }
      const caption = k.s.small * 2.4
      cells(box, items.length, { columns: 3, gap: 8, rowGap: 6 }).forEach((cell, index) => {
        const h = Math.min(cell.height - caption, cell.width * band.height / MISUSE_TILE.width)
        const w = Math.min(cell.width, h * MISUSE_TILE.width / band.height)
        const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('shout') })
        if (tile) k.group({ clip: { x: cell.x, y: cell.y, width: w, height: h } }, (inner) => inner.group({ x: cell.x, y: cell.y - band.y * w / MISUSE_TILE.width, scale: w / MISUSE_TILE.width }, (art) => art.raw(tile.art)))
        k.rect(cell.x, cell.y, w, h, { fill: k.ink, opacity: 0.07 })
        k.path(`M${n(cell.x)} ${n(cell.y)}L${n(cell.x + w)} ${n(cell.y + h)}M${n(cell.x + w)} ${n(cell.y)}L${n(cell.x)} ${n(cell.y + h)}`, { stroke: k.ink, width: 1.2 })
        k.para(MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`, cell.x, cell.y + h + 6, w, { size: k.s.small, line: 1.15, maxHeight: caption - 6 })
      })
    } }
  },
  palette: {
    'shout-columns': { label: 'Uneven columns', capacity: 6, draw: (k, box, book, { items }) => {
      paletteColumns(box, items.length).forEach((cell, index) => {
        const entry = items[index]
        const p = k.panel(cell, entry.hex, { radius: 0 })
        const pad = Math.min(M, cell.width * 0.12)
        const lines = [entry.name, ...colourSpecs(entry).map(([key, value]) => `${key} ${value}`)]
        const longest = Math.max(...entry.name.split(' ').map((word) => k.measure(word, { size: 1 })))
        const size = Math.min(k.s.small, cell.height * 0.05, (cell.width - pad * 1.4) / longest * 0.98)
        const set = { size, line: 1.2, gap: 0, maxHeight: cell.height * 0.75 }
        const high = p.para(lines, cell.x + pad, cell.y, cell.width - pad * 1.4, { ...set, dry: true }).height
        p.para(lines, cell.x + pad, cell.y + cell.height - (cell.height > box.height * 0.6 ? box.height * 0.1 : pad) - high, cell.width - pad * 1.4, set)
      })
    } }
  },
  proportions: {
    'shout-stripes': { label: 'Hand-cut stripes', draw: (k, box, book) => {
      const total = book.proportions.reduce((sum, entry) => sum + entry.share, 0)
      k.group({ clip: box }, (inner) => {
        let y = box.y
        book.proportions.forEach((entry, index) => {
          const top = index ? cutEdge(box, y, index) : [`${n(box.x)} ${n(box.y)}`, `${n(box.x + box.width)} ${n(box.y)}`]
          inner.path(`M${top.join('L')}V${n(box.y + box.height)}H${n(box.x)}Z`, { fill: entry.hex })
          const h = box.height * entry.share / total
          if (h > k.s.small * 2.6) inner.on(entry.hex).text(`${entry.name}, ${Math.round(entry.share / total * 100)}%`, box.x + box.width * 0.03, y + h / 2 + k.s.small * 0.4, { size: k.s.small, maxWidth: box.width * 0.7 })
          y += h
        })
      })
    } }
  },
  typefaces: {
    'shout-alphabets': { label: 'Names and alphabets', capacity: 3, draw: (k, box, book, { items }) => {
      const rows = items.length > 1 ? items.map((face) => ({ face, weight: face.weights.at(-1) })) : [...new Set([items[0].weights.at(-1), items[0].weights[0]])].map((weight) => ({ face: items[0], weight }))
      const each = box.height / rows.length
      const size = Math.min(each * 0.2, box.width * 0.044)
      rows.forEach(({ face, weight }, index) => {
        const y = box.y + index * each
        k.text(weight.name, box.x, y + k.s.label * 0.8, { size: k.s.label, maxWidth: box.width * 0.16 })
        k.para(face.family, box.x, y + k.s.label * 1.8, box.width * 0.17, { size: size * 0.8, font: weight.role, line: 1, colour: loud(k), maxHeight: each * 0.6 })
        k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789!@#$%&*()?+'], box.x + box.width * 0.19, y - size * 0.1, box.width * 0.81, { size, font: weight.role, line: 1.12, gap: 0, colour: loud(k), maxHeight: each * 0.9 })
      })
    } }
  },
  weights: {
    'shout-rows': { label: 'Rows that run off the page', capacity: 6, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      k.group({ clip: box }, (inner) => items.forEach((item, index) => {
        const name = `${item.family} ${item.name}   `
        const size = Math.min(each * 0.86, box.width * 0.2)
        const times = Math.ceil(box.width / k.measure(name, { size, font: item.role }))
        inner.text(name.repeat(times), box.x + size * 0.06, box.y + index * each + each / 2 + size * 0.34, { size, font: item.role, colour: loud(k), decor: true })
      }))
    } }
  },
  characters: {
    'shout-cropped': { label: 'Cropped giants', capacity: 2, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => {
        const y = box.y + index * each
        const size = Math.min(each * 0.98, box.width * 0.62)
        k.group({ clip: { ...box, y, height: each } }, (inner) => inner.text(index ? '&Rg48?!' : 'QuagKfy', box.x + size * 0.02, y + each / 2 + size * 0.25, { size, font: item.role, colour: loud(k), decor: true }))
      })
    } }
  },
  hierarchy: {
    'shout-badges': { label: 'Numbered samples', capacity: 5, draw: (k, box, book, { items }) => {
      const r = k.s.lead * 0.62
      const x = box.x + r * 0.5
      const w = box.width - r * 0.5
      const biggest = Math.max(...items.map((item) => item.size))
      const key = r * 2.6
      const sizeAt = (item, factor) => Math.max(k.s.small, item.size * factor)
      const options = (item, factor) => ({ size: sizeAt(item, factor), font: item.font, line: item.line && item.line < 4 ? item.line : 1.1, caps: item.caps, tracking: item.tracking })
      const high = (item, factor) => k.para(item.sample ?? item.label, 0, 0, w, { ...options(item, factor), dry: true }).height + r * 1.9
      let factor = box.width * 0.088 / biggest
      while (items.reduce((sum, item) => sum + high(item, factor), 0) > box.height - key && factor > 0.05) factor *= 0.95
      let y = box.y + r * 0.6
      items.forEach((item, index) => {
        const set = k.para(item.sample ?? item.label, x, y, w, { ...options(item, factor), ...(sizeAt(item, factor) >= 24 ? { colour: loud(k) } : {}) })
        badge(k, x - r * 1.1, y - r * 0.1, r, index + 1)
        y += set.height + r * 1.9
      })
      items.forEach((item, index) => {
        const cell = { x: box.x + index * box.width / items.length, y: box.y + box.height - r }
        badge(k, cell.x + r, cell.y, r, index + 1)
        k.para([item.label, `${item.size} pt`], cell.x + r * 2.5, cell.y - k.s.label * 1.1, box.width / items.length - r * 3, { size: k.s.label, line: 1.15, gap: 0, maxHeight: k.s.label * 2.6 })
      })
    } }
  },
  grid: {
    'shout-construction': { label: 'Margins, ruled and measured', capacity: 3, draw: (k, box, book, { items }) => {
      const r = k.s.lead * 0.62
      const legend = r * 3.4
      packSheets({ ...box, height: box.height - legend }, items, box.width * 0.007).forEach((cell, index) => {
        const { p, live, m } = ruledSheet(k, cell)
        const mark = `${Math.round(cell.grid.margin * 10) / 10}`
        if (m > k.s.label * 1.4) p.text(mark, cell.x + cell.width - m / 2, cell.y + cell.height - m / 2 + k.s.label * 0.3, { size: Math.min(k.s.label, m * 0.5), anchor: 'middle', min: 6 })
        const middle = live.y + live.height * 0.5
        const label = `${cell.grid.width} × ${cell.grid.height}`
        const gap = p.measure(label, { size: k.s.label }) / 2 + 12
        const cx = live.x + live.width / 2
        p.rect(cx - gap, middle - k.s.label, gap * 2, k.s.label * 2, { fill: 'paper' })
        for (const side of [-1, 1]) p.rule(cx + side * gap, middle, cx + side * (live.width / 2 - 14), middle, { stroke: p.accent, width: 1.5 })
        p.text(label, cx, middle + k.s.label * 0.34, { size: k.s.label, anchor: 'middle', maxWidth: live.width })
        badge(k, cell.x, cell.y, r, index + 1)
        const at = { x: box.x + index * box.width / items.length, y: box.y + box.height - r * 1.1 }
        badge(k, at.x + r, at.y, r, index + 1)
        const grid = cell.grid
        k.para([`**${grid.label}**`, grid.note ?? `${grid.columns} columns, ${mark} mm margin`], at.x + r * 2.6, at.y - k.s.small * 1.1, box.width / items.length - r * 3.2, { size: k.s.small, line: 1.16, gap: 0, maxHeight: k.s.small * 3.4 })
      })
    } }
  },
  device: {
    'shout-mosaic': { label: 'A wall of tiles', draw: (k, box, book) => {
      const colours = book.palette.map((entry) => entry.hex)
      cells(box, 12, { columns: 4, gap: 0 }).forEach((cell, index) => {
        if (book.patterns.length && index % 5 === 2) { k.pattern(cell, { index: Math.floor(index / 5) }); return }
        const p = k.panel(cell, colours[(index * 2 + Math.floor(index / 4)) % colours.length], { radius: 0 })
        const side = Math.min(cell.width, cell.height) * (index % 3 ? 0.62 : 1.3)
        p.group({ clip: cell }, (inner) => inner.symbol({ x: cell.x + (cell.width - side) / 2, y: cell.y + (cell.height - side) / 2, width: side, height: side }))
      })
    } }
  },
  applications: {
    'shout-wall': { label: 'Side by side', capacity: 3, draw: (k, box, book, { items }) => {
      const gap = box.width * 0.007
      const caption = k.s.small * 3
      const ratio = (item) => item.width / item.height
      const highFor = (row) => (box.width - gap * (row.length - 1)) / row.reduce((sum, item) => sum + ratio(item), 0)
      // One very wide piece would make the rest tiny, so it takes a row of its own.
      const widest = items.reduce((most, item) => (ratio(item) > ratio(most) ? item : most))
      const rows = items.length > 1 && highFor(items) < box.height * 0.45 ? [[widest], items.filter((item) => item !== widest)] : [items]
      const natural = rows.map(highFor)
      const fit = Math.min(1, (box.height - caption * rows.length) / natural.reduce((sum, h) => sum + h, 0))
      let y = box.y
      rows.forEach((row, index) => {
        const h = natural[index] * fit
        let x = box.x
        for (const item of row) {
          const at = k.nested(`templates/${item.id}`, { x, y, width: h * ratio(item), height: h }, { frame: false })
          k.text(item.label ?? item.id, at.x, y + h + k.s.small * 1.5, { size: k.s.small, maxWidth: at.width })
          x += at.width + gap
        }
        y += h + caption
      })
    } }
  },
  'in-use': {
    'shout-parts': { label: 'Every part on one wall', draw: (k, box, book) => {
      const small = (p, cell, label) => p.text(label, cell.x + cell.width * 0.05, cell.y + cell.height * 0.93, { size: k.s.label, maxWidth: cell.width * 0.9 })
      const inner = (cell, x, y) => ({ x: cell.x + cell.width * x, y: cell.y + cell.height * y, width: cell.width * (1 - 2 * x), height: cell.height * (1 - 2 * y) })
      const tiles = [
        (cell) => { const p = k.panel(cell, 'paper', { radius: 0 }); p.logo(inner(cell, 0.18, 0.2)); small(p, cell, 'Logo') },
        (cell) => { const p = k.panel(cell, logoGround(book, 'ink'), { radius: 0 }); p.logo(inner(cell, 0.14, 0.3), { logo: book.logos.find((logo) => logo.width > logo.height * 3) ?? book.logo }); small(p, cell, 'Reversed') },
        (cell) => paletteColumns(cell, Math.min(6, book.palette.length)).forEach((part, index) => k.rect(part.x, part.y, part.width, part.height, { fill: book.palette[index].hex })),
        (cell) => { const p = k.panel(cell, hue(book, 0), { radius: 0 }); const at = inner(cell, 0.06, 0.2); p.para(['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ'], at.x, at.y, at.width, { size: at.height * 0.27, font: 'title', line: 1.02, gap: 0, colour: loud(p), anchor: 'middle', maxHeight: at.height }); small(p, cell, 'Typography') },
        (cell) => { const p = k.panel(cell, hue(book, 2), { radius: 0 }); p.symbol(inner(cell, 0.28, 0.2)); small(p, cell, book.symbol ? 'Symbol' : 'Logo') },
        (cell) => { const p = k.panel(cell, 'paper', { radius: 0 }); const at = inner(cell, 0.1, 0.2); p.para(book.about.tagline ?? book.guidance.voice.messages[0] ?? book.name, at.x, at.y, at.width, { size: at.height * 0.24, font: 'title', line: 1, colour: p.accent, anchor: 'middle', maxHeight: at.height }); small(p, cell, 'Words') },
        (cell) => k.pattern(cell, {}),
        (cell) => { if (book.templates.length) { const p = k.panel(cell, hue(book, 1), { radius: 0 }); p.nested(`templates/${book.templates[0].id}`, inner(cell, 0.08, 0.12), { frame: false }) } else k.pattern(cell, { index: 1 }) },
        (cell) => k.photo(cell, { index: 0, radius: 0 })
      ]
      cells(box, tiles.length, { columns: 3, gap: 0 }).forEach((cell, index) => tiles[index](cell))
    } }
  },
  faq: {
    'shout-questions': { label: 'Q and A in columns', capacity: 9, draw: (k, box, book, { items }) => {
      const indent = k.s.body * 1.6
      cells(box, items.length, { columns: Math.min(3, items.length), gap: 26, rowGap: 24 }).forEach((cell, index) => {
        k.text('Q', cell.x, cell.y + k.s.body * 0.95, { size: k.s.body * 1.1, font: 'heading' })
        const q = k.para(items[index].question, cell.x + indent, cell.y, cell.width - indent, { size: k.s.body * 1.2, font: 'heading', line: 1.08, maxHeight: cell.height * 0.34 })
        k.text('A', cell.x, q.bottom + 10 + k.s.body * 0.8, { size: k.s.body })
        k.para(items[index].answer, cell.x + indent, q.bottom + 10, cell.width - indent, { line: 1.2, maxHeight: cell.y + cell.height - q.bottom - 14 })
      })
    } }
  }
}

/** Figures that run off the page: the box each takes, and where the running heads must stop. */
const BLEEDS = {
  'shout-columns': { box: PAGE },
  'shout-trait': { box: PAGE, edge: W * 0.42 },
  'shout-split': { box: BLEED },
  'shout-stripes': { box: BLEED },
  'shout-rows': { box: BLEED },
  'shout-cropped': { box: BLEED },
  'shout-mosaic': { box: BLEED },
  'shout-parts': { box: BLEED }
}

export default {
  id: 'shout',
  label: 'Shout',
  description: 'Colour to every edge, enormous headings, small words in two columns on the left.',
  width: W,
  height: H,
  theme: { sizes: { cover: 190, title: 96, heading: 42, lead: 32, body: 21, small: 17.5, label: 15 } },
  figures: Object.fromEntries(Object.entries(own).map(([section, figures]) => [section, Object.keys(figures)[0]])),
  own,
  cover: (k, page) => {
    const { book } = page
    const p = k.panel(PAGE, 'ink', { radius: 0 })
    const tones = huesOf(book).filter((hex) => p.contrast(p.c(hex), p.ground) >= 3)
    const [title, name] = [tones[0] ?? p.ink, tones[1] ?? p.ink]
    const set = { size: k.s.cover, font: 'title', caps: true, line: 0.84, decor: true }
    p.text(book.name, M, 66, { size: k.s.label, maxWidth: TEXT })
    const top = p.para(book.name, M, 172, W - 2 * M, { ...set, colour: name, maxHeight: 400 })
    p.para(book.title, M, 172 + top.lines * top.size * 0.84, W - 2 * M, { ...set, size: top.size, colour: title, maxHeight: 788 - top.lines * top.size * 0.84 })
    p.text([book.edition, book.date].filter(Boolean).join(', '), M, 1026, { size: k.s.label, maxWidth: 900 })
  },
  contents: (k, page) => {
    const p = k.panel(PAGE, 'ink', { radius: 0 })
    furniture(p, page)
    p.text('Contents', column(2), 66, { size: p.s.label })
    const accent = [hue(page.book, 1), ...huesOf(page.book)].find((hex) => p.contrast(p.c(hex), p.ground) >= 4.5) ?? p.ink
    const step = 25
    const [top, bottom] = [195, 960]
    const at = { column: 0, y: top }
    for (const chapter of page.contents) {
      const high = 44 + chapter.sections.length * step
      if (at.y > top && at.y + high > bottom) { at.column += 2; at.y = top }
      const x = column(at.column)
      const row = (entry, size, colour) => {
        p.text(String(entry.page).padStart(3, '0'), x, at.y, { size, colour })
        p.text(entry.label, x + 72, at.y, { size, colour, maxWidth: 350 })
      }
      row(chapter, 28, accent)
      at.y += 38
      for (const section of chapter.sections) { row(section, 20.5); at.y += step }
      at.y += 30
    }
  },
  chapter: (k, page) => {
    const { chapter, book } = page
    const deep = ['brand', 'voice', 'governance'].includes(chapter.id)
    const p = k.panel(PAGE, deep ? 'ink' : hue(book, chapter.id === 'graphics' ? -1 : 1), { radius: 0 })
    const bright = [hue(book, 1), ...huesOf(book)].find((hex) => p.contrast(p.c(hex), p.ground) >= 3)
    p.para(chapter.label, M, 172, W - 2 * M, { size: k.s.cover, font: 'title', caps: true, line: 0.84, colour: deep && bright ? bright : loud(p), maxHeight: 560 })
    furniture(p, page)
  },
  section: (k, page) => {
    const bleed = BLEEDS[page.section.figureId]
    const edge = bleed && (bleed.edge ?? (bleed.box === PAGE ? W / 4 : bleed.box.x))
    const first = page.section.figureId === 'shout-columns' && page.items[0]
    let p = flood(k, first ? null : groundOf(page))
    page.figure(bleed?.box ?? FIGURE, { k: p })
    if (first) p = k.on(first.hex)
    furniture(p, page, { edge })
    if (page.section.figureId === 'shout-trait') {
      if (page.section.text.length) p.para(page.section.text, M, 900, W * 0.35, { size: p.s.small, line: 1.16, maxHeight: 84 })
    } else words(p, page, { width: first ? W / 4 - M - 28 : TEXT, bottom: first ? 800 : 950, foot: !bleed })
  },
  closing: (k, page) => {
    const p = k.panel(PAGE, logoGround(page.book, 'ink'), { radius: 0 })
    furniture(p, page)
    p.logo({ x: M, y: 172, width: column(2) - M, height: 260 }, { align: 'start', valign: 'top' })
  }
}
