import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells, inset } from '../kit.js'
import { colourSpecs, cornerOf, drawRules, drawSheet } from '../sections/shared.js'
import { logoGround, logoReads, logoTiles, logoTint } from '../logo-grounds.js'

// A dark rail with the chapters down the left edge, a narrow column of words, and the rest of the page
// filled with rounded cards set one gap apart.
const W = 1920
const H = 1080
const PAGE = { x: 0, y: 0, width: W, height: H }
const RAIL = 169
const WORDS = { x: 229, y: 54, width: 284 }
const CARDS = { x: 563, y: 30, width: 1327, height: 1020 }
const WIDE = { x: 199, y: 30, width: 1691, height: 1020 }
const GAP = 30

const gapOf = (box) => Math.min(GAP, box.width * 0.0226)
const pale = (k) => k.mix(k.c('paper'), k.c('ink'), 0.055)
/** Between the ink and the paper, still dark enough to carry the paper's colour as text. */
const mid = (k) => k.mix(k.c('ink'), k.c('paper'), 0.34)
const deck = (box, count, options) => cells(box, count, { gap: gapOf(box), ...options })
/** Splits a box into stacked cards by weight. */
const stack = (box, weights) => {
  const gap = gapOf(box)
  const unit = (box.height - gap * (weights.length - 1)) / weights.reduce((sum, weight) => sum + weight, 0)
  let y = box.y
  return weights.map((weight) => { const cell = { x: box.x, y, width: box.width, height: unit * weight }; y += cell.height + gap; return cell })
}
const row = (box, weights) => {
  const gap = gapOf(box)
  const unit = (box.width - gap * (weights.length - 1)) / weights.reduce((sum, weight) => sum + weight, 0)
  let x = box.x
  return weights.map((weight) => { const cell = { x, y: box.y, width: unit * weight, height: box.height }; x += cell.width + gap; return cell })
}
/** A circled number in the corner of a card. */
const ring = (k, cell, number) => {
  const r = k.s.label * 0.78
  const [cx, cy] = [cell.x + r * 2.6, cell.y + r * 2.6]
  k.circle(cx, cy, r, { stroke: k.ink })
  k.text(String(number), cx, cy + r * 0.5, { size: r * 1.35, anchor: 'middle', min: 5 })
}
/** The colour as it is where `text` reads on it, else thinned with the paper until it does. */
const behind = (k, hex, text) => [0, 0.2, 0.4, 0.6, 0.75].map((amount) => k.mix(k.c(hex), k.c('paper'), amount)).find((tone) => k.contrast(tone, k.c(text)) >= 4.5) ?? k.c('paper')
const lineOf = (book) => book.about.tagline ?? book.guidance.voice.messages[0] ?? 'This is a headline'
/** The end of a line, as many words as it takes to be worth picking out. */
const endOf = (line) => {
  const words = line.split(/\s+/)
  const from = Math.max(words.length > 1 ? 1 : 0, words.length - (words.at(-1).length < 5 ? 2 : 1))
  return [words.slice(0, from).join(' '), words.slice(from).join(' ')]
}
/** A headline in the middle of a card with its last word in the accent colour. */
const headline = (k, cell, line, size) => {
  const [start, end] = endOf(line)
  const w = cell.width * 0.8
  const set = { size, font: 'title', line: 1.02, anchor: 'middle', maxHeight: cell.height * 0.36 }
  const dry = [start, end].map((part) => (part ? k.para(part, cell.x + cell.width * 0.1, cell.y, w, { ...set, dry: true }) : { height: 0 }))
  const step = size * 0.06
  let y = cell.y + (cell.height - dry[0].height - dry[1].height - step) / 2
  if (start) y = k.para(start, cell.x + cell.width * 0.1, y, w, set).bottom + step
  k.para(end, cell.x + cell.width * 0.1, y, w, { ...set, colour: k.accent })
}

/** Dark cards, each a small bright label over a large line, with anything longer beneath. */
const drawStatements = (k, box, entries) => {
  const gap = gapOf(box)
  const each = (box.height - gap * (entries.length - 1)) / entries.length
  entries.forEach(({ label, title, text, examples = [] }, index) => {
    const cell = { x: box.x, y: box.y + index * (each + gap), width: box.width, height: each }
    const p = k.panel(cell, 'ink')
    const pad = Math.min(box.width * 0.04, each * 0.17)
    const side = examples.length ? box.width * 0.33 : 0
    const w = box.width - 2 * pad - (side ? side + pad : 0)
    const x = cell.x + pad
    p.text(label, x, cell.y + pad + k.s.lead * 0.3, { size: Math.min(k.s.lead, each * 0.1), colour: p.accentOn(4.5), maxWidth: w })
    const room = each - 2 * pad - k.s.lead * 0.9
    const body = text ? { size: Math.max(k.s.body, Math.min(k.s.lead, each * 0.07)), line: 1.35, maxHeight: room * (title ? 0.5 : 1) } : null
    const small = body ? p.para(text, x, 0, w, { ...body, dry: true }) : { height: 0 }
    const head = p.para(title, x, cell.y + pad + k.s.lead * 0.9, w, { size: Math.min(box.width * 0.072, each * 0.3), font: 'title', line: 1.02, maxHeight: room - small.height - (body ? k.s.body : 0) })
    if (body) p.para(text, x, Math.max(head.bottom + k.s.body, cell.y + each - pad - small.height), w, body)
    if (side) {
      const at = { x: cell.x + box.width - pad - side, y: cell.y + pad }
      const high = (each - 2 * pad) / examples.length
      examples.forEach(({ sign, line }, order) => {
        const y = at.y + order * high
        p.rule(at.x, y, at.x + side, y)
        const r = Math.min(k.s.body * 0.6, high * 0.2)
        p[sign](at.x + r, y + r * 2, r)
        p.para(line, at.x + r * 3.4, y + r * 1.2, side - r * 3.4, { size: k.s.body, line: 1.3, maxHeight: high - r * 1.8 })
      })
    }
  })
}

/** One dark card and one pale, each a signed heading over large lines. */
const drawSides = (k, box, sides, scale) => {
  const kept = sides.filter(([, items]) => items.length)
  deck(box, kept.length, { columns: kept.length }).forEach((cell, index) => {
    const [title, items, ground, sign] = kept[index]
    const p = k.panel(cell, ground)
    const pad = cell.width * 0.07
    const r = k.s.body * 0.7
    p[sign](cell.x + pad + r, cell.y + pad + r, r)
    p.text(title, cell.x + pad + r * 3.2, cell.y + pad + r * 1.55, { size: k.s.lead, colour: p.accentOn(4.5) })
    p.list(items, cell.x + pad, cell.y + pad + r * 4.6, cell.width - 2 * pad, { size: cell.width * scale, font: 'title', bullet: '', gap: scale < 0.06 ? 0.6 : 0.32, line: 1.1, maxHeight: cell.height - 2 * pad - r * 4.6 })
  })
}
const rulesFigure = (rulesOf) => ({ label: 'Do on dark, don’t on pale', draw: (k, box, book) => {
  const rules = rulesOf(book)
  if (rules.do.length + rules.dont.length) drawSides(k, box, [['Do', rules.do, 'ink', 'tick'], ['Don’t', rules.dont, pale(k), 'cross']], 0.05)
  else k.photo(box, { index: 2 })
} })
/** Numbered or ticked cards, one short rule on each. */
const drawPoints = (k, box, items, mark) => {
  deck(box, items.length, { columns: items.length > 6 ? 3 : 2 }).forEach((cell, index) => {
    const p = k.panel(cell, index % 3 ? pale(k) : 'ink')
    const pad = cell.width * 0.065
    mark(p, cell, pad, index)
    const set = { size: Math.min(cell.width * 0.052, cell.height * 0.12), font: 'title', line: 1.12, maxHeight: cell.height * 0.56 }
    const { height } = p.para(items[index], cell.x + pad, 0, cell.width - 2 * pad, { ...set, dry: true })
    p.para(items[index], cell.x + pad, cell.y + cell.height - pad - height, cell.width - 2 * pad, set)
  })
}

const own = {
  introduction: {
    'sidebar-cards-statement': { label: 'A dark card over pale ones', draw: (k, box, book) => {
      const [first, ...rest] = book.about.purpose
      const [top, foot] = rest.length ? stack(box, [1.7, 1]) : [box]
      const p = k.panel(top, 'ink')
      const pad = top.width * 0.035
      p.para(first, top.x + pad, top.y + pad, top.width - 2 * pad, { size: box.width * 0.058, font: 'title', line: 1.06, maxHeight: top.height - 2 * pad })
      if (foot) deck(foot, rest.length, { columns: rest.length }).forEach((cell, index) => { const q = k.panel(cell, index % 2 ? 'primary' : pale(k)); q.para(rest[index], cell.x + pad * 0.7, cell.y + pad * 0.7, cell.width - pad * 1.4, { size: box.width * 0.023, font: 'heading', line: 1.16, maxHeight: cell.height - pad * 1.4 }) })
    } }
  },
  strategy: {
    'sidebar-cards-strategy': { label: 'Dark cards', capacity: 3, draw: (k, box, book, { items }) => drawStatements(k, box, items.map((item) => ({ label: item.title, title: item.text }))) }
  },
  values: {
    'sidebar-cards-values': { label: 'Dark cards, numbered', capacity: 4, draw: (k, box, book, { items }) => drawStatements(k, box, items.map((item) => ({ label: `Value ${book.about.values.indexOf(item) + 1}`, title: item.title, text: item.text }))) }
  },
  personality: {
    'sidebar-cards-traits': { label: 'Cards in turning colours', capacity: 4, draw: (k, box, book, { items }) => {
      const grounds = ['primary', 'ink', mid(k), pale(k)]
      deck(box, items.length, { columns: items.length > 1 ? 2 : 1 }).forEach((cell, index) => {
        const p = k.panel(cell, grounds[index % grounds.length])
        const pad = box.width * 0.026
        p.para(items[index].title, cell.x + pad, cell.y + pad, cell.width - 2 * pad, { size: box.width * 0.045, font: 'title', line: 1.02, maxHeight: cell.height * 0.45 })
        if (items[index].text) {
          const set = { size: Math.max(k.s.body, box.width * 0.0165), line: 1.35, maxHeight: cell.height * 0.4 }
          const { height } = p.para(items[index].text, cell.x + pad, 0, cell.width - 2 * pad, { ...set, dry: true })
          p.para(items[index].text, cell.x + pad, cell.y + cell.height - pad - height, cell.width - 2 * pad, set)
        }
      })
    } }
  },
  voice: {
    'sidebar-cards-principles': { label: 'Dark cards with examples', capacity: 3, draw: (k, box, book, { items }) => {
      if (!items.length) { drawStatements(k, box, [{ label: 'Tone of voice', title: book.guidance.voice.summary }]); return }
      drawStatements(k, box, items.map((item) => ({
        label: `Principle ${book.guidance.voice.principles.indexOf(item) + 1}`, title: item.title, text: item.text,
        examples: [...item.do.map((line) => ({ sign: 'tick', line })), ...item.dont.map((line) => ({ sign: 'cross', line }))]
      })))
    } }
  },
  messages: {
    'sidebar-cards-lines': { label: 'A card for each line', capacity: 4, draw: (k, box, book, { items }) => {
      const grounds = ['primary', 'ink', pale(k), mid(k)]
      stack(box, items.map(() => 1)).forEach((cell, index) => {
        const p = k.panel(cell, grounds[index % grounds.length])
        headline(p, cell, items[index], Math.min(cell.height * 0.32, box.width * 0.1))
      })
    } }
  },
  words: {
    'sidebar-cards-words': { label: 'One dark card, one pale', draw: (k, box, book) => {
      const { use, avoid } = book.guidance.voice
      drawSides(k, box, [['We say', use, 'ink', 'tick'], ['We don’t say', avoid, pale(k), 'cross']], 0.066)
    } }
  },
  naming: { 'sidebar-cards-naming': rulesFigure((book) => book.guidance.naming) },
  illustration: { 'sidebar-cards-drawing': rulesFigure((book) => book.guidance.illustration) },
  'image-rules': { 'sidebar-cards-pictures': rulesFigure((book) => book.imagery) },
  accessibility: {
    'sidebar-cards-points': { label: 'A numbered card for each rule', capacity: 6, draw: (k, box, book, { items }) => drawPoints(k, box, items, (p, cell, pad, index) => p.text(String(book.guidance.accessibility.rules.indexOf(items[index]) + 1), cell.x + pad, cell.y + pad + k.s.lead * 0.7, { size: k.s.lead, colour: p.accentOn(4.5) })) }
  },
  checklist: {
    'sidebar-cards-boxes': { label: 'A card to tick for each check', capacity: 9, draw: (k, box, book, { items }) => drawPoints(k, box, items, (p, cell, pad) => p.rect(cell.x + pad, cell.y + pad, k.s.lead, k.s.lead, { stroke: p.accentOn(3), width: 2, radius: k.s.lead * 0.2 })) }
  },
  logo: {
    'sidebar-cards-foot': { label: 'As wide as it goes, at the foot', draw: (k, box) => { k.logo(box, { align: 'start', valign: 'bottom' }) } }
  },
  symbol: {
    'sidebar-cards-crops': { label: 'Whole and cropped', draw: (k, box, book) => {
      const [left, right] = row(box, [1.25, 1])
      const drawIn = (cell, ground, scale) => {
        const p = k.panel(cell, ground)
        const side = Math.min(cell.width, cell.height) * scale
        k.group({ clip: cell, radius: k.theme.radius }, (inner) => inner.on(p.ground).symbol({ x: cell.x + (cell.width - side) / 2, y: cell.y + (cell.height - side) / 2, width: side, height: side }))
      }
      drawIn(left, logoGround(book, 'primary', 'ink'), 1.35)
      stack(right, [1, 1]).forEach((cell, index) => drawIn(cell, index ? logoGround(book, 'ink') : logoGround(book, logoTint(book, pale(k))), 0.52))
    } }
  },
  versions: {
    'sidebar-cards-versions': { label: 'A card for each version', capacity: 4, draw: (k, box, book, { items }) => {
      const light = logoTint(book, pale(k))
      const grounds = [light, 'ink', 'ink', light]
      deck(box, items.length, { columns: items.length > 2 ? 2 : 1 }).forEach((cell, index) => {
        const p = k.panel(cell, items.length === 1 ? light : logoGround(book, grounds[index]))
        p.logo({ x: cell.x + cell.width * 0.18, y: cell.y + cell.height * 0.22, width: cell.width * 0.64, height: cell.height * 0.5 }, { logo: items[index] })
        p.text(items[index].label.replace(/^\w/, (letter) => letter.toUpperCase()), cell.x + cell.width * 0.045, cell.y + cell.height - cell.width * 0.04, { size: k.s.small, colour: p.muted, maxWidth: cell.width * 0.9 })
      })
    } }
  },
  'logo-colour': {
    'sidebar-cards-grounds': { label: 'Numbered cards, one a picture', draw: (k, box, book) => {
      const all = logoTiles(book)
      const rank = (tile) => ['primary', 'ink'].findIndex((role) => k.c(role).toUpperCase() === tile.ground)
      const firsts = all.filter((tile, index) => all.findIndex((other) => other.ground === tile.ground) === index)
      const lead = firsts.filter((tile) => rank(tile) >= 0).sort((a, b) => rank(a) - rank(b))
      const rest = [...firsts.filter((tile) => rank(tile) < 0), ...all.filter((tile) => !firsts.includes(tile))]
      const tiles = [...lead, ...rest].slice(0, all.length > 5 ? 8 : 3)
      const place = (cell) => ({ x: cell.x + cell.width * 0.19, y: cell.y + cell.height * 0.24, width: cell.width * 0.62, height: cell.height * 0.52 })
      deck(box, tiles.length + 1, { columns: tiles.length > 3 ? 3 : 2 }).forEach((cell, index) => {
        const tile = tiles[index]
        const p = tile ? k.panel(cell, tile.ground) : k.on(logoGround(book, 'ink'))
        if (!tile) {
          k.photo(cell, { index: 0 })
          k.rect(cell.x, cell.y, cell.width, cell.height, { fill: p.ground, radius: k.theme.radius, opacity: 0.55 })
        }
        p.logo(place(cell), tile ? { paint: tile.paint } : {})
        ring(p, cell, index + 1)
      })
    } }
  },
  'clear-space': {
    'sidebar-cards-space': { label: 'Measured, then in place', draw: (k, box, book) => {
      const [top, foot] = stack(box, [1, 1])
      const { ratio, measure } = book.guidance.clearSpace
      const spaced = (area, options = {}) => {
        const size = k.logoSize({ width: area.width, height: area.height / (1 + 2 * ratio) })
        const scale = Math.min(1, area.width / (size.width + 2 * ratio * size.height))
        const [w, h] = [size.width * scale, size.height * scale]
        const m = h * ratio
        const x = options.corner ? area.x + m : area.x + (area.width - w) / 2
        const y = options.corner ? area.y + m : area.y + (area.height - h) / 2
        return { x, y, width: w, height: h, m }
      }
      const p = k.panel(top, logoGround(book, logoTint(book, pale(k)), 'ink'))
      const at = spaced(inset(top, top.width * 0.16, top.height * 0.13))
      const guide = { stroke: p.mix(p.ground, p.ink, 0.28) }
      const outer = { x: at.x - at.m, y: at.y - at.m, width: at.width + 2 * at.m, height: at.height + 2 * at.m }
      p.rect(outer.x, outer.y, outer.width, outer.height, guide)
      for (const x of [at.x, at.x + at.width]) p.rule(x, outer.y, x, outer.y + outer.height, guide)
      for (const y of [at.y, at.y + at.height]) p.rule(outer.x, y, outer.x + outer.width, y, guide)
      p.logo(at)
      const off = k.s.label * 1.4
      if (at.m > k.s.label * 1.6) {
        for (const x of [outer.x, at.x]) p.rule(x, outer.y - off - 5, x, outer.y - off + 5, guide)
        for (const y of [outer.y, at.y]) p.rule(outer.x - off - 5, y, outer.x - off + 5, y, guide)
        p.text('x', outer.x - off, outer.y + at.m / 2 + k.s.label * 0.3, { size: k.s.label, anchor: 'middle' })
        p.text('x', outer.x + at.m / 2, outer.y - off + k.s.label * 0.3, { size: k.s.label, anchor: 'middle' })
      }
      p.text(`x = ${measure}`, top.x + top.width * 0.025, top.y + top.height - top.width * 0.025, { size: k.s.small, colour: p.muted, maxWidth: top.width * 0.6 })

      const [left, right] = row(foot, [1, 1])
      const drop = foot.width * 0.027
      const sheet = (cell) => ({ x: cell.x + drop, y: cell.y + drop, width: cell.width - drop, height: cell.height - drop })
      k.panel(left, mid(k))
      const page = sheet(left)
      const q = k.panel(page, logoGround(book, 'ink'))
      const spot = spaced({ x: page.x, y: page.y, width: page.width * 0.62, height: page.height * 0.5 }, { corner: true })
      const dots = { stroke: q.mix(q.ground, q.ink, 0.55), dash: '2 3' }
      for (const x of [spot.x, spot.x + spot.width, spot.x + spot.width + spot.m]) q.rule(x, page.y, x, page.y + page.height, dots)
      for (const y of [spot.y, spot.y + spot.height, spot.y + spot.height + spot.m]) q.rule(page.x, y, page.x + page.width, y, dots)
      q.logo(spot)

      k.panel(right, 'primary')
      const window = sheet(right)
      const bar = window.height * 0.24
      const shell = k.panel(window, mid(k))
      for (const step of [0, 1, 2]) shell.circle(window.x + bar * (0.55 + step * 0.42), window.y + bar / 2, bar * 0.13, { fill: shell.ink, opacity: 0.75 - step * 0.2 })
      shell.rect(window.x + window.width * 0.5, window.y + bar * 0.32, window.width * 0.4, bar * 0.36, { stroke: shell.ink, radius: bar * 0.18 })
      const view = { x: window.x, y: window.y + bar, width: window.width, height: window.height - bar }
      const v = k.panel(view, logoGround(book, logoTint(book, pale(k))), { radius: 0 })
      v.logo(spaced({ ...view, width: view.width * 0.7, height: view.height * 0.8 }, { corner: true }))
    } }
  },
  'minimum-size': {
    'sidebar-cards-smallest': { label: 'Real size, large figures', capacity: 4, draw: (k, box, book, { items }) => {
      deck(box, items.length, { columns: items.length }).forEach((column, index) => {
        const item = items[index]
        const [top, foot] = stack(column, [1, 1.1])
        const p = k.panel(top, logoGround(book, logoTint(book, pale(k))))
        const logo = book.logos.find((entry) => [entry.key, entry.options.signature, entry.options.layout].includes(item.logo)) ?? book.logo
        const real = Math.min(top.width * 0.7, item.mm ? item.mm / 0.264583 : item.px)
        const tall = item.by === 'height'
        const size = tall ? { width: top.width * 0.7, height: real } : { width: real, height: top.height * 0.5 }
        const place = { x: top.x + (top.width - size.width) / 2, y: top.y + (top.height - size.height) / 2, ...size }
        const at = item.logo === 'symbol' ? p.symbol(place) : p.logo(place, { logo })
        const guide = { stroke: p.muted }
        for (const edge of [0, 1]) tall
          ? p.rule(at.x - 24, at.y + edge * at.height, at.x - 8, at.y + edge * at.height, guide)
          : p.rule(at.x + edge * at.width, at.y - 24, at.x + edge * at.width, at.y - 8, guide)
        const q = k.panel(foot, 'ink')
        const pad = Math.min(box.width * 0.026, column.width * 0.08)
        const w = column.width - 2 * pad
        q.text(item.label ?? 'Logo', foot.x + pad, foot.y + pad + k.s.body * 0.8, { size: k.s.lead * 0.86, colour: q.accentOn(4.5), maxWidth: w })
        const figures = [item.mm && [`${item.mm} mm`, 'in print'], item.px && [`${item.px} px`, 'on screen']].filter(Boolean)
        const each = (foot.height - 2 * pad - k.s.lead * 2) / figures.length
        figures.forEach(([value, where], order) => {
          const y = foot.y + pad + k.s.lead * 2 + order * each
          const big = q.text(value, foot.x + pad, y + each * 0.56, { size: Math.min(each * 0.52, box.width * 0.07), font: 'title', maxWidth: w })
          q.text(`${tall ? 'high' : 'wide'} ${where}`, foot.x + pad, big.y + k.s.body * 1.7, { size: k.s.body, maxWidth: w })
        })
      })
    } }
  },
  placement: {
    'sidebar-cards-lead': { label: 'Leading, then supporting', draw: (k, box, book) => {
      const line = lineOf(book)
      const [left, right] = row(box, [1, 1])
      const p = k.panel(left, logoGround(book, 'primary', 'ink'))
      const pad = left.width * 0.075
      const head = p.para(line, left.x + pad, left.y + pad * 1.4, left.width * 0.74, { size: left.width * 0.105, font: 'title', line: 0.98, maxHeight: left.height * 0.32 })
      p.logo({ x: left.x + pad, y: head.bottom + pad, width: left.width - 2 * pad, height: left.y + left.height - pad - head.bottom - pad }, { valign: 'bottom' })
      const q = k.panel(right, logoGround(book, 'ink'))
      const live = inset(right, pad)
      const size = q.logoSize({ width: live.width * 0.24, height: live.height * 0.14 })
      const place = cornerOf(live, book.guidance.placement.positions[0], size.width, size.height)
      headline(q, { ...right, y: right.y + right.height * 0.17, height: right.height * 0.66 }, line, right.width * 0.155)
      q.logo(place)
    } }
  },
  partners: {
    'sidebar-cards-lockups': { label: 'Lockups with their guides', draw: (k, box, book) => {
      const { separator } = book.guidance.partners
      const names = (book.guidance.partners.names.length ? book.guidance.partners.names : ['Partner logo']).slice(0, 3)
      const p = k.panel(box, logoGround(book, logoTint(book, pale(k)), 'ink'))
      const guide = { stroke: p.mix(p.ground, p.ink, 0.24) }
      const band = box.height / names.length
      const logo = p.logoSize({ width: box.width * 0.27, height: Math.min(band * 0.46, box.height * 0.2) })
      const gap = logo.width > logo.height * 2 ? logo.width * 0.28 : logo.height * 0.7
      const size = Math.min(logo.height * 0.8, box.width * 0.05)
      names.forEach((name, index) => {
        const middle = box.y + band * (index + 0.5)
        const x = box.x + box.width * 0.1
        const [top, over] = [middle - logo.height / 2, logo.height * 0.4]
        const other = Math.min(p.measure(name, { size, font: 'title' }), box.x + box.width * 0.93 - x - logo.width - gap)
        p.rect(x, top - over, logo.width, logo.height + 2 * over, guide)
        p.rect(x + logo.width, top - over, gap, logo.height + 2 * over, guide)
        p.rect(x, top, logo.width + gap + other, logo.height, guide)
        p.logo({ x, y: top, width: logo.width, height: logo.height })
        const centre = x + logo.width + gap / 2
        const r = Math.min(gap, logo.height) * 0.2
        const arm = { stroke: p.ink, width: r * 0.32 }
        if (separator === 'rule') p.rule(centre, top, centre, top + logo.height, { stroke: p.ink, width: 1.5 })
        if (separator === 'plus') { p.rule(centre - r, middle, centre + r, middle, arm); p.rule(centre, middle - r, centre, middle + r, arm) }
        if (separator === 'times') { p.rule(centre - r, middle - r, centre + r, middle + r, arm); p.rule(centre - r, middle + r, centre + r, middle - r, arm) }
        p.text(name, x + logo.width + gap, middle + size * 0.35, { size, font: 'title', maxWidth: other + 1 })
      })
    } }
  },
  misuse: {
    'sidebar-cards-struck': { label: 'Cards struck through', capacity: 8, draw: (k, box, book, { items }) => {
      const strike = '#D92D20'
      deck(box, items.length, { columns: Math.min(4, items.length) }).map((cell) => ({ ...cell, height: Math.min(cell.height, cell.width * 0.625) })).forEach((cell, index) => {
        const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('cards') })
        const scale = Math.max(cell.width / MISUSE_TILE.width, cell.height / MISUSE_TILE.height)
        k.panel(cell, 'paper')
        if (tile) k.group({ clip: cell, radius: k.theme.radius }, (inner) => inner.group({ x: cell.x + (cell.width - MISUSE_TILE.width * scale) / 2, y: cell.y + (cell.height - MISUSE_TILE.height * scale) / 2, scale }, (art) => art.raw(tile.art)))
        k.rect(cell.x, cell.y, cell.width, cell.height, { fill: 'ink', opacity: 0.055, radius: k.theme.radius })
        k.path(`M${n(cell.x + 8)} ${n(cell.y + cell.height - 8)}L${n(cell.x + cell.width - 8)} ${n(cell.y + 8)}`, { stroke: strike, width: 3 })
        const sentence = MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`
        const set = { size: k.s.small, line: 1.2, gap: 0 }
        const w = Math.min(cell.width - 36, k.measure(sentence, { size: k.s.small }) + 1)
        const { height } = k.para(sentence, 0, 0, w, { ...set, dry: true })
        k.panel({ x: cell.x + 8, y: cell.y + 8, width: w + 20, height: height + k.s.small * 0.9 }, 'paper', { radius: k.s.small, stroke: 'none' }).para(sentence, cell.x + 18, cell.y + 8 + k.s.small * 0.5, w, set)
      })
    } }
  },
  palette: {
    'sidebar-cards-swatches': { label: 'Tall cards', capacity: 6, draw: (k, box, book, { items }) => {
      deck(box, items.length, { columns: items.length }).forEach((cell, index) => {
        const entry = items[index]
        const p = k.panel(cell, entry.hex)
        const pad = Math.min(cell.width * 0.1, 30)
        const w = cell.width - pad * 1.5
        const name = p.para(entry.name, cell.x + pad, cell.y + pad, w, { size: k.s.lead * 0.86, font: 'heading', line: 1.1, maxHeight: cell.height * 0.14 })
        p.para(colourSpecs(entry).map(([key, value]) => `${key} ${value}`), cell.x + pad, name.bottom + k.s.small * 0.8, w, { size: k.s.small, line: 1.3, gap: 0.35, maxHeight: cell.height * 0.5 })
      })
    } }
  },
  proportions: {
    'sidebar-cards-shares': { label: 'Cards as wide as their share', draw: (k, box, book) => {
      const total = book.proportions.reduce((sum, entry) => sum + entry.share, 0)
      row(box, book.proportions.map((entry) => entry.share / total)).forEach((cell, index) => {
        const entry = book.proportions[index]
        const p = k.panel(cell, entry.hex)
        const pad = Math.min(24, cell.width * 0.12)
        const share = `${Math.round(entry.share / total * 100)}%`
        const size = Math.min(box.width * 0.055, (cell.width - 2 * pad) / p.measure(share, { size: 1, font: 'title' }))
        if (size < 8) return
        p.text(share, cell.x + pad, cell.y + pad + size * 0.75, { size, font: 'title', min: 6 })
        if (cell.width > box.width * 0.1) p.para(entry.name, cell.x + pad, cell.y + pad + size * 1.1, cell.width - 2 * pad, { size: k.s.body, line: 1.2, maxHeight: cell.height * 0.2 })
      })
    } }
  },
  pairs: {
    'sidebar-cards-pairs': { label: 'One line in every pair', capacity: 6, draw: (k, box, book, { items }) => {
      const line = lineOf(book)
      stack(box, items.map(() => 1)).forEach((band, index) => {
        const texts = items[index].texts.slice(0, 2)
        deck(band, texts.length, { columns: texts.length }).forEach((cell, order) => {
          const pair = texts[order]
          const p = k.panel(cell, items[index].ground)
          const pad = box.width * 0.028
          const size = Math.min(cell.height * 0.36, box.width * 0.042)
          p.text(line, cell.x + pad, cell.y + cell.height * 0.5 + size * 0.2, { size, font: 'title', colour: pair.text, maxWidth: cell.width - 2 * pad, decor: pair.ratio < 3 })
          if (cell.height > k.s.small * 5) p.text(`${pair.textName} on ${pair.groundName}`, cell.x + pad, cell.y + cell.height - k.s.small, { size: k.s.small, maxWidth: cell.width - 2 * pad })
        })
      })
    } }
  },
  typefaces: {
    'sidebar-cards-specimen': { label: 'A specimen in three cards', capacity: 1, draw: (k, box, book, { items: [face] }) => {
      const heavy = face.weights.at(-1)
      const official = book.brand.fonts[heavy.role]?.officialFamily
      const pad = box.width * 0.037
      const [top, middle, foot] = stack(box, [1.57, 1, 1.57])
      const label = (p, value, x, y, w) => p.text(value, x, y, { size: k.s.lead * 0.86, colour: p.accentOn(4.5), maxWidth: w })
      const p = k.panel(top, 'ink')
      label(p, [face.family, official && official !== face.family ? `for ${official}` : null].filter(Boolean).join(', '), top.x + pad, top.y + pad * 1.3, box.width - 2 * pad)
      p.text('AaBbCc', top.x + pad * 0.85, top.y + top.height * 0.9, { size: Math.min(top.height * 0.9, box.width * 0.25), font: heavy.role, maxWidth: box.width - 2 * pad, decor: true })
      const q = k.panel(middle, 'ink')
      q.para(book.about.tagline ?? book.guidance.voice.messages[0] ?? 'The quick brown fox jumps over the lazy dog', middle.x + pad, middle.y + pad * 0.8, box.width - 2 * pad, { size: Math.min(middle.height * 0.36, box.width * 0.055), font: heavy.role, line: 1.06, colour: q.accent, maxHeight: middle.height - pad * 1.4 })
      const r = k.panel(foot, 'ink')
      const weights = face.weights.length > 3 ? [face.weights[0], face.weights[Math.floor(face.weights.length / 2)], heavy] : face.weights
      const columns = Math.max(2, weights.length)
      const w = (box.width - 2 * pad - pad * (columns - 1)) / columns
      weights.forEach((weight, index) => {
        const x = foot.x + pad + index * (w + pad)
        label(r, weight.name, x, foot.y + pad * 1.1, w)
        r.para(['abcdefghijklmn', 'opqrstuvwxyz', 'ABCDEFGHIJKLMN', 'OPQRSTUVWXYZ', '1234567890!@#$%&*'], x, foot.y + pad * 1.6, w, { size: Math.min(foot.height * 0.125, w * 0.1), font: weight.role, line: 1.16, gap: 0, maxHeight: foot.height - pad * 2.2 })
      })
    } }
  },
  weights: {
    'sidebar-cards-weights': { label: 'A card for each weight', capacity: 6, draw: (k, box, book, { items }) => {
      const grounds = ['ink', pale(k)]
      stack(box, items.map(() => 1)).forEach((cell, index) => {
        const item = items[index]
        const p = k.panel(cell, grounds[index % 2])
        const pad = box.width * 0.028
        const size = Math.min(cell.height * 0.52, box.width * 0.075)
        p.text(`${item.family} ${item.name}`, cell.x + pad, cell.y + cell.height / 2 + size * 0.34, { size, font: item.role, maxWidth: box.width * 0.72 })
        p.text(String(item.weight ?? ''), cell.x + box.width - pad, cell.y + cell.height / 2 + k.s.lead * 0.34, { size: k.s.lead, anchor: 'end', colour: p.accentOn(4.5) })
      })
    } }
  },
  hierarchy: {
    'sidebar-cards-annotated': { label: 'Annotated on a pale card', capacity: 6, draw: (k, box, book, { items }) => {
      const p = k.panel(box, pale(k))
      const x = box.x + box.width * 0.125
      const w = box.width * 0.76
      const pad = box.height * 0.08
      const button = Math.min(box.height * 0.058, 60)
      const room = box.height - 2 * pad - button - k.s.small * 3
      const biggest = Math.max(...items.map((item) => item.size))
      const style = (item, factor) => ({ size: Math.max(k.s.small, item.size * factor), font: item.font, line: item.line && item.line < 4 ? item.line : 1.2, caps: item.caps, tracking: item.tracking })
      const note = k.s.small * 1.9
      const high = (item, factor) => note + p.para(item.sample ?? item.label, 0, 0, w, { ...style(item, factor), dry: true }).height
      let factor = box.width * 0.088 / biggest
      const total = () => items.reduce((sum, item) => sum + high(item, factor), 0)
      while (total() > room * 0.86 && factor > 0.05) factor *= 0.95
      const gap = Math.min(box.height * 0.07, (room - total()) / items.length)
      let y = box.y + pad
      for (const item of items) {
        p.text(`${item.label}: ${k.faceName(item.font)}, ${item.size} pt`, x, y + k.s.small * 0.8, { size: k.s.small, colour: p.muted, maxWidth: w })
        p.para(item.sample ?? item.label, x, y + note, w, style(item, factor))
        y += high(item, factor) + gap
      }
      p.text(`Button: ${k.faceName('strong')}`, x, y + k.s.small * 0.8, { size: k.s.small, colour: p.muted, maxWidth: w })
      const cell = { x, y: y + note, width: button * 2.9, height: button }
      const q = k.panel(cell, 'ink', { radius: button / 2 })
      q.text('Continue', cell.x + cell.width / 2, cell.y + button * 0.6, { size: Math.min(k.s.body, button * 0.34), font: 'strong', anchor: 'middle', colour: q.accentOn(4.5), min: 6 })
    } }
  },
  'type-use': {
    'sidebar-cards-highlight': { label: 'Picked-out words, then the rules', draw: (k, box, book) => {
      const { type, voice } = book.guidance
      const [top, foot] = stack(box, [1.25, 1])
      const lines = [lineOf(book), voice.messages.find((line) => line !== lineOf(book)) ?? lineOf(book)]
      row(top, [1, 1]).forEach((cell, index) => {
        const p = k.panel(cell, index ? 'ink' : mid(k))
        headline(p, cell, lines[index], cell.width * 0.125)
        ring(p, cell, index + 1)
      })
      const p = k.panel(foot, pale(k))
      const pad = foot.width * 0.03
      drawRules(p, inset(foot, pad), type)
    } }
  },
  grid: {
    'sidebar-cards-sheets': { label: 'A sheet on each card', capacity: 3, draw: (k, box, book, { items }) => {
      const ratio = (grid) => grid.width / grid.height
      const [tall, ...rest] = [...items].sort((a, b) => ratio(a) - ratio(b))
      const [left, right] = rest.length ? row(box, ratio(tall) < 1 ? [1, 1.25] : [1, 1]) : [box]
      const places = [left, ...(rest.length ? stack(right, rest.map(() => 1)) : [])]
      const grounds = ['primary', 'ink', mid(k)]
      ;[tall, ...rest].forEach((grid, index) => {
        const cell = places[index]
        const p = k.panel(cell, grounds[index])
        const pad = box.width * 0.032
        const foot = k.s.small * 3.4
        drawSheet(p, { x: cell.x + pad, y: cell.y + pad, width: cell.width - 2 * pad, height: cell.height - 2 * pad - foot }, grid, { fill: 'paper', stroke: k.accent })
        const margin = Math.round(grid.margin * 10) / 10
        p.para([`**${grid.label}**`, grid.note ?? `${grid.width} × ${grid.height}, ${grid.columns} columns, margin ${margin}`], cell.x + pad, cell.y + cell.height - pad - k.s.small * 2, cell.width - 2 * pad, { size: k.s.small, line: 1.3, gap: 0, maxHeight: k.s.small * 2.8 })
      })
    } }
  },
  device: {
    'sidebar-cards-bento': { label: 'Patterns and crops in cards', draw: (k, box, book) => {
      const [top, foot] = stack(box, [1.15, 1])
      const [a, b] = row(top, [1.7, 1])
      const [c, d, e] = row(foot, [1, 1, 1])
      k.pattern(a, { radius: k.theme.radius })
      const crop = (cell, ground, scale) => {
        const p = k.panel(cell, ground)
        const side = Math.min(cell.width, cell.height) * scale
        k.group({ clip: cell, radius: k.theme.radius }, (inner) => inner.on(p.ground).symbol({ x: cell.x + (cell.width - side) / 2, y: cell.y + (cell.height - side) / 2, width: side, height: side }))
      }
      crop(b, logoGround(book, 'ink'), 1.7)
      crop(c, logoGround(book, 'primary', 'ink'), 0.5)
      if (book.patterns.length > 1) k.pattern(d, { index: 1, radius: k.theme.radius })
      else crop(d, logoGround(book, logoTint(book, pale(k))), 1.5)
      if (book.patterns.length > 2) k.pattern(e, { index: 2, radius: k.theme.radius })
      else crop(e, logoGround(book, 'ink'), 0.5)
    } }
  },
  applications: {
    'sidebar-cards-templates': { label: 'Each on its own card', capacity: 4, draw: (k, box, book, { items }) => {
      const grounds = [pale(k), k.mix(k.c('ink'), k.c('paper'), 0.78)]
      const place = (cell, item, index) => {
        const p = k.panel(cell, grounds[index % grounds.length])
        const pad = box.width * 0.026
        p.nested(`templates/${item.id}`, { x: cell.x + pad, y: cell.y + pad, width: cell.width - 2 * pad, height: cell.height - 2 * pad - k.s.small * 1.6 })
        p.text(item.label ?? item.id, cell.x + pad, cell.y + cell.height - pad * 0.7, { size: k.s.small, maxWidth: cell.width - 2 * pad })
      }
      const [first, ...rest] = [...items].sort((a, b) => a.width / a.height - b.width / b.height)
      if (items.length === 3 && first.width < first.height) {
        const [left, right] = row(box, [1, 1.2])
        place(left, first, 0)
        stack(right, [1, 1]).forEach((cell, index) => place(cell, rest[index], index + 1))
      } else deck(box, items.length, { columns: items.length > 1 ? 2 : 1 }).forEach((cell, index) => place(cell, items[index], index))
    } }
  },
  'in-use': {
    'sidebar-cards-wall': { label: 'Mock-ups in a wall of cards', draw: (k, box, book) => {
      const [top, foot] = stack(box, [1.08, 1])
      const [poster, phone] = row(top, [2.6, 1])
      const [bag, screen, tile] = row(foot, [1, 1.9, 1.15])
      const line = lineOf(book)

      k.photo(poster, { index: 1 })
      const sign = { x: poster.x + poster.width * 0.2, y: poster.y + poster.height * 0.14, width: poster.width * 0.6, height: poster.height * 0.58 }
      const s = k.panel(sign, logoGround(book, 'primary', 'ink'), { radius: 0 })
      k.rect(sign.x, sign.y, sign.width, sign.height, { stroke: 'ink', width: 6 })
      k.rect(sign.x + sign.width * 0.2, sign.y + sign.height, 10, poster.y + poster.height - sign.y - sign.height, { fill: 'ink' })
      k.rect(sign.x + sign.width * 0.8 - 10, sign.y + sign.height, 10, poster.y + poster.height - sign.y - sign.height, { fill: 'ink' })
      s.para(line, sign.x + sign.width * 0.04, sign.y + sign.height * 0.07, sign.width * 0.6, { size: sign.height * 0.13, font: 'title', line: 1, maxHeight: sign.height * 0.34 })
      s.logo({ x: sign.x + sign.width * 0.04, y: sign.y + sign.height * 0.5, width: sign.width * 0.92, height: sign.height * 0.42 }, { valign: 'bottom', align: 'start' })

      k.panel(phone, 'ink')
      const h = phone.height * 0.82
      const body = { x: phone.x + phone.width / 2 - h * 0.24, y: phone.y + (phone.height - h) / 2, width: h * 0.48, height: h }
      k.rect(body.x - 6, body.y - 6, body.width + 12, body.height + 12, { fill: k.mix(k.c('ink'), k.c('paper'), 0.25), radius: body.width * 0.14 })
      const f = k.panel(body, logoGround(book, 'primary', 'paper'), { radius: body.width * 0.12 })
      f.logo({ x: body.x + body.width * 0.24, y: body.y + body.height * 0.35, width: body.width * 0.52, height: body.height * 0.3 })

      const b = k.panel(bag, k.mix(k.c('ink'), k.c('paper'), 0.78))
      const cloth = { x: bag.x + bag.width * 0.2, y: bag.y + bag.height * 0.36, width: bag.width * 0.6, height: bag.height * 0.56 }
      b.path(`M${n(cloth.x + cloth.width * 0.26)} ${n(cloth.y + 4)}C${n(cloth.x + cloth.width * 0.3)} ${n(bag.y + bag.height * 0.04)} ${n(cloth.x + cloth.width * 0.7)} ${n(bag.y + bag.height * 0.04)} ${n(cloth.x + cloth.width * 0.74)} ${n(cloth.y + 4)}`, { stroke: 'primary', width: bag.width * 0.035 })
      const t = k.panel(cloth, logoGround(book, 'ink'), { radius: 4 })
      t.symbol({ x: cloth.x + cloth.width * 0.3, y: cloth.y + cloth.height * 0.3, width: cloth.width * 0.4, height: cloth.height * 0.4 })

      const u = k.panel(screen, logoGround(book, logoTint(book, pale(k))))
      const pad = screen.width * 0.03
      u.logo({ x: screen.x + pad, y: screen.y + pad, width: screen.width * 0.14, height: screen.height * 0.1 }, { align: 'start', valign: 'top' })
      ;['Home', 'Orders', 'Settings'].forEach((entry, index) => u.text(entry, screen.x + pad, screen.y + screen.height * (0.3 + index * 0.09), { size: k.s.small }))
      const hero = { x: screen.x + screen.width * 0.23, y: screen.y + pad, width: screen.width * 0.77 - pad, height: screen.height * 0.56 }
      const q = k.panel(hero, 'ink')
      const [start, end] = endOf(line)
      const first = start ? q.para(start, hero.x + pad, hero.y + pad, hero.width - 2 * pad, { size: hero.height * 0.19, font: 'title', line: 1, maxHeight: hero.height * 0.44 }).bottom : hero.y + pad
      q.para(end, hero.x + pad, first + 2, hero.width - 2 * pad, { size: hero.height * 0.19, font: 'title', line: 1, colour: q.accent, maxHeight: hero.y + hero.height - first - pad })
      u.text('Your orders', hero.x, hero.y + hero.height + screen.height * 0.14, { size: k.s.lead, font: 'heading' })
      u.text('Nothing here yet', hero.x, hero.y + hero.height + screen.height * 0.14 + k.s.small * 1.8, { size: k.s.small, colour: u.muted })
      u.rule(hero.x, screen.y + screen.height - pad, hero.x + hero.width * 0.42, screen.y + screen.height - pad, { stroke: u.ink })

      k.pattern(tile, { radius: k.theme.radius })
    } }
  }
}

/** The rail: logo, chapters with the open one picked out, and the page number. */
const rail = (k, page) => {
  const p = k.panel({ x: 0, y: 0, width: RAIL, height: H }, 'ink', { radius: 0 })
  const x = 35
  if (logoReads(page.book, 'ink')) p.logo({ x, y: 54, width: 84, height: 46 }, { align: 'start', valign: 'top' })
  else p.para(page.book.name, x, 54, 112, { size: 17, font: 'heading', line: 1.1, maxHeight: 46 })
  page.contents.forEach((chapter, index) => p.text(chapter.label, x, 146 + index * 25, { size: 14.5, colour: page.chapter?.id === chapter.id ? p.accentOn(4.5) : p.ink, maxWidth: RAIL - x - 12 }))
  p.text(String(page.number), 26, 1056, { size: 12.5, colour: p.muted })
}

const GIANT = { x: WORDS.x, y: 380, width: 1631, height: 650 }

export default {
  id: 'sidebar-cards',
  label: 'Sidebar cards',
  description: 'The chapters down a dark rail, short notes beside it, and rounded cards across the rest.',
  width: W,
  height: H,
  theme: { sizes: { cover: 170, title: 84, heading: 32, lead: 24, body: 17.5, small: 14.5, label: 13.5 }, radius: 10 },
  figures: Object.fromEntries(Object.entries(own).map(([section, figures]) => [section, Object.keys(figures)[0]])),
  own,
  cover: (k, page) => {
    const p = k.panel(PAGE, logoGround(page.book, 'primary', 'ink'), { radius: 0 })
    const at = p.logo({ x: 159, y: 380, width: 430, height: 320 }, { align: 'start' })
    p.para([page.book.title, page.book.edition, page.book.date].filter(Boolean), at.x + at.width + 34, at.y, 420, { size: 18, font: 'body', line: 1.25, gap: 0 })
  },
  contents: (k, page) => {
    rail(k, page)
    k.para('Contents', WORDS.x, WORDS.y, WORDS.width, { size: k.s.heading, font: 'heading', line: 1.1 })
    const p = k.panel(CARDS, 'ink')
    const pad = 50
    const [head, step, after] = [46, 27, 34]
    const w = (CARDS.width - 2 * pad) / 3
    let [column, y] = [0, CARDS.y + pad]
    for (const chapter of page.contents) {
      const high = head + chapter.sections.length * step
      if (y > CARDS.y + pad && y + high > CARDS.y + CARDS.height - pad + 10) { column += 1; y = CARDS.y + pad }
      const x = CARDS.x + pad + column * w
      p.text(chapter.label, x, y + 24, { size: 30, font: 'title', colour: p.accentOn(4.5), maxWidth: w - 40 })
      chapter.sections.forEach((section, index) => {
        const base = y + head + 16 + index * step
        p.text(String(section.page), x, base, { size: k.s.body, colour: p.muted })
        p.text(section.label, x + 46, base, { size: k.s.body, maxWidth: w - 90 })
      })
      y += high + after
    }
  },
  chapter: (k, page) => {
    const p = k.panel(PAGE, pale(k), { radius: 0 })
    // Each opener shows another crop of the same shape.
    const [x, y, side, turn] = [[1130, 520, 1750, 28], [1240, 330, 2100, -52], [980, 640, 1500, 64], [1350, 540, 2300, -24], [1090, 260, 1900, 112], [1280, 760, 1600, -78], [1010, 480, 2500, 12]][page.chapter.number % 7]
    k.group({ clip: PAGE }, (inner) => inner.group({ x, y, rotate: turn }, (art) => art.symbol({ x: -side / 2, y: -side / 2, width: side, height: side }, { colour: behind(k, 'primary', 'ink') })))
    p.logo({ x: 39, y: 54, width: 84, height: 46 }, { align: 'start', valign: 'top', colour: 'ink' })
    p.text(page.chapter.label, 159, 596, { size: k.s.cover, font: 'title', colour: 'ink', maxWidth: 1600, decor: true })
    p.text(String(page.number), 26, 1056, { size: 12.5, decor: true, colour: 'ink' })
  },
  section: (k, page) => {
    rail(k, page)
    const { title, text, notes, figureId } = page.section
    if (figureId === 'sidebar-cards-struck') {
      const rows = Math.ceil(page.items.length / 4)
      const high = Math.min(3, rows) * 232 + (rows - 1) * GAP
      const [top, foot] = [{ ...WIDE, height: WIDE.height - high - GAP }, { ...WIDE, y: WIDE.y + WIDE.height - high, height: high }]
      const p = k.panel(top, 'ink')
      const head = p.para(title, top.x + 42, top.y + 42, top.width * 0.8, { size: k.s.title, font: 'title', line: 1.04, maxHeight: top.height * 0.4 })
      const words = [...text, ...notes]
      if (words.length) p.para(words, top.x + 42, head.bottom + 36, top.width * 0.66, { size: 38, font: 'title', line: 1.16, gap: 0.5, maxHeight: top.y + top.height - head.bottom - 70 })
      page.figure(foot)
      return
    }
    const wide = figureId === 'sidebar-cards-foot' && page.book.logo.width > page.book.logo.height * 2.6
    const logoTop = wide ? GIANT.y + GIANT.height - k.logoSize(GIANT).height : H
    const head = k.para(title, WORDS.x, WORDS.y, WORDS.width, { size: k.s.heading, font: 'heading', line: 1.1, maxHeight: 110 })
    const from = Math.max(head.bottom + 24, 128)
    const words = text.length ? k.para(text, WORDS.x, from, WORDS.width, { line: 1.36, gap: 0.6, maxHeight: Math.min(logoTop, H - 40) - from - (notes.length ? 130 : 30) }).bottom + 34 : from
    if (notes.length) k.para(notes, WORDS.x, words, WORDS.width, { size: k.s.small, line: 1.36, gap: 0.7, colour: k.muted, maxHeight: Math.min(logoTop, H - 40) - words - 10 })
    if (figureId.startsWith('sidebar-cards')) page.figure(wide ? GIANT : figureId === 'sidebar-cards-foot' ? inset(CARDS, 60, 40) : CARDS)
    else {
      const dark = ['contact', 'legal'].includes(page.section.id)
      page.figure(inset(CARDS, 52), { k: k.panel(CARDS, dark ? 'ink' : page.chapter.id === 'logo' ? logoTint(page.book, pale(k)) : pale(k)) })
    }
  },
  closing: (k, page) => {
    const p = k.panel(PAGE, logoGround(page.book, 'ink', 'primary'), { radius: 0 })
    p.logo({ x: 159, y: 380, width: 430, height: 320 }, { align: 'start' })
  }
}
