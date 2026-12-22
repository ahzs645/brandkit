import { luminance } from '../../brand.js'
import { gradeOf } from '../sections/contrast.js'
import { drawPartnership } from '../sections/partners.js'
import { colourSpecs, shareOf } from '../sections/shared.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { n } from '../../format.js'
import { cells, inset } from '../kit.js'
import { logoGround, logoReads, logoTiles, logoTint } from '../logo-grounds.js'

// An office notice: a small heading, a narrow column of words, and small captioned drawings on a lot of
// white. Pages that are all words run in two columns instead.
const W = 1280
const H = 720
const PAGE = { x: 0, y: 0, width: W, height: H }
const TOP = 152
const WORDS = { x: 62, y: TOP, width: 288, height: 500 }
const DRAWING = { x: 390, y: TOP, width: 750, height: 506 }
const COLUMN = { x: 62, y: TOP, width: 386, height: 500 }
const NEXT = { x: 640, y: TOP, width: 420, height: 500 }
const BOTH = { x: 62, y: TOP, width: 998, height: 500 }

const PITCH = 1.21
const pale = (k) => k.mix(k.c('paper'), k.c('ink'), 0.055)
const grey = (k) => k.mix(k.ground, k.ink, 0.24)
const edge = (k) => k.mix(k.ground, k.ink, 0.34)
const shade = (k, ground) => (luminance(k.c(ground)) < 0.3 ? 'dark' : 'light')
const capital = (value) => value.replace(/^\w/, (letter) => letter.toUpperCase())
const labelled = (k, value, x, y, w) => k.text(value, x, y + k.s.body * 0.8, { font: 'strong', maxWidth: w })

/**
 * Words in one column, or two where there is room. A block is { title, text, items, numbered, link }:
 * a bold line, a paragraph, bullets.
 */
const drawWords = (k, box, blocks, { size = k.s.body } = {}) => {
  const count = box.width > 640 ? 2 : 1
  const between = count > 1 ? box.width * 0.17 : 0
  const w = (box.width - between) / count
  const draw = (block, x, y, at, dry) => {
    const set = { size: at, line: PITCH, dry }
    const colour = block.link ? k.accentOn(4.5) : k.ink
    let top = y
    if (block.title) top += k.para(block.title, x, top, w, { ...set, font: 'strong', colour: block.usage ? k.accentOn(4.5) : k.ink }).height + at * 0.45
    if (block.text) {
      const { height } = k.para(block.text, x, top, w, { ...set, colour })
      if (block.link && !dry) k.rule(x, top + at * 1.02, x + Math.min(w, k.measure(block.text, { size: at })), top + at * 1.02, { stroke: colour })
      top += height + at * 0.45
    }
    block.items?.forEach((item, index) => {
      const mark = block.numbered ? `${block.numbered + index})` : '•'
      if (!dry) k.text(mark, x, top + at * 0.8, { size: at })
      top += k.para(item, x + at * 1.7, top, w - at * 1.7, set).height + at * 0.4
    })
    return top - y
  }
  let at = size
  let columns
  for (;;) {
    const heights = blocks.map((block) => draw(block, 0, 0, at, true) + at * 0.75)
    const total = heights.reduce((sum, height) => sum + height, 0)
    const half = count > 1 ? Math.max(total / 2, ...heights) : Infinity
    columns = [[], []]
    let used = 0
    blocks.forEach((block, index) => {
      columns[used + heights[index] / 2 > half ? 1 : 0].push([block, heights[index]])
      used += heights[index]
    })
    const tallest = Math.max(...columns.map((column) => column.reduce((sum, [, height]) => sum + height, 0)))
    if (tallest <= box.height + at || at <= k.s.small * 0.8) break
    at *= 0.96
  }
  columns.forEach((column, index) => {
    let y = box.y
    for (const [block, height] of column) { draw(block, box.x + index * (w + between), y, at, false); y += height }
  })
}

const rulesOf = ({ do: yes, dont }) => [['Do:', yes], ['Don’t:', dont]].filter(([, items]) => items.length).map(([title, items]) => ({ title, items, usage: true }))
const wordsFigure = (label, blocksOf, options = {}) => ({ label, ...(options.capacity ? { capacity: options.capacity } : {}), draw: (k, box, book, extra) => drawWords(k, box, blocksOf(book, extra), options.set?.(k)) })
const titled = ({ title, text }) => ({ title, text })

/** The face an open one stands in for, when the brand names it. */
const standsFor = ({ brand }, face) => { const official = brand.fonts[face.weights[0].role]?.officialFamily; return official && official !== face.family ? `for ${official}` : null }

/** Boxes in rows with a caption under each. `draw(cell, item)` fills a box and returns its caption. */
const drawCaptioned = (k, box, items, { columns = items.length > 4 ? 3 : 2, lines = 3, shape = 0.624 } = {}, draw) => {
  const below = k.s.small * (lines * 1.28 + 0.9)
  const across = Math.min(columns, Math.max(2, items.length))
  const gap = box.width * (across > 2 ? 0.045 : 0.065)
  const rowGap = k.s.small * 1.4
  const rows = Math.ceil(items.length / across)
  const height = Math.min(box.height, rows * ((box.width - gap * (across - 1)) / across * shape + below + rowGap) - rowGap)
  cells({ ...box, height }, items.length, { columns: across, gap, rowGap }).forEach((cell, index) => {
    const picture = { ...cell, height: cell.height - below }
    const caption = draw(picture, items[index], index)
    k.para(caption, cell.x, picture.y + picture.height + k.s.small * 0.75, cell.width, { size: k.s.small, line: 1.28, gap: 0, maxHeight: below - k.s.small * 0.5 })
  })
}
const boxed = (k, cell, ground) => k.panel(cell, ground, { radius: 0, stroke: k.contrast(k.c(ground), k.ground) < 1.3 ? edge(k) : 'none' })
const middleOf = (cell, across = 0.62, down = 0.5) => inset(cell, cell.width * (1 - across) / 2, cell.height * (1 - down) / 2)

/** A line with an end stop at each of `stops`, and what each stretch is under it. */
const measureBar = (k, stops, y, names) => {
  const stroke = k.muted
  k.rule(stops[0], y, stops.at(-1), y, { stroke })
  for (const x of stops) k.rule(x, y - 8, x, y + 8, { stroke })
  names.forEach((name, index) => k.text(name, (stops[index] + stops[index + 1]) / 2, y + 8 + k.s.small * 1.2, { size: k.s.small, anchor: 'middle' }))
}
const dashes = (k) => ({ stroke: grey(k), dash: '4 3' })

const own = {
  introduction: { 'plain-notice-purpose': wordsFigure('Plain paragraphs', (book) => book.about.purpose.map((text) => ({ text }))) },
  strategy: { 'plain-notice-strategy': wordsFigure('Headed paragraphs', (book, { items }) => items.map(titled)) },
  values: { 'plain-notice-values': wordsFigure('Headed paragraphs', (book, { items }) => items.map(titled), { capacity: 8 }) },
  personality: { 'plain-notice-traits': wordsFigure('Headed paragraphs', (book, { items }) => items.map(titled), { capacity: 8 }) },
  voice: {
    'plain-notice-principles': wordsFigure('Principles with bulleted examples', (book, { items }) => (items.length
      ? items.flatMap((item) => [titled(item), ...rulesOf(item)])
      : [{ text: book.guidance.voice.summary }]), { capacity: 3 })
  },
  messages: { 'plain-notice-lines': wordsFigure('Lines, a size up', (book, { items }) => items.map((text) => ({ text })), { capacity: 8, set: (k) => ({ size: k.s.lead }) }) },
  words: {
    'plain-notice-words': wordsFigure('Two bulleted lists', (book) => [['We say:', book.guidance.voice.use], ['We don’t say:', book.guidance.voice.avoid]].filter(([, items]) => items.length).map(([title, items]) => ({ title, items, usage: true })))
  },
  naming: { 'plain-notice-naming': wordsFigure('Two bulleted lists', (book) => rulesOf(book.guidance.naming)) },
  illustration: { 'plain-notice-drawing': wordsFigure('Two bulleted lists', (book) => rulesOf(book.guidance.illustration)) },
  'image-rules': { 'plain-notice-pictures': wordsFigure('Two bulleted lists', (book) => rulesOf(book.imagery)) },
  'type-use': { 'plain-notice-setting': wordsFigure('Two bulleted lists', (book) => rulesOf(book.guidance.type)) },
  accessibility: { 'plain-notice-access': wordsFigure('A numbered list', (book, { items }) => items.map((item) => ({ items: [item], numbered: book.guidance.accessibility.rules.indexOf(item) + 1 }))) },
  checklist: { 'plain-notice-checks': wordsFigure('A numbered list', (book, { items }) => items.map((item) => ({ items: [item], numbered: book.guidance.checklist.items.indexOf(item) + 1 }))) },
  faq: { 'plain-notice-questions': wordsFigure('Questions in bold', (book, { items }) => items.map(({ question, answer }) => ({ title: question, text: answer })), { capacity: 8 }) },
  legal: { 'plain-notice-terms': wordsFigure('Plain paragraphs', ({ guidance: { legal } }) => [{ text: legal.text }, ...legal.lines.map((text) => ({ text }))].filter((block) => block.text)) },
  contact: {
    'plain-notice-links': wordsFigure('Underlined links', (book) => [
      ...[book.about.contact.email, book.about.contact.url?.replace(/^https?:\/\//, '')].filter(Boolean).map((text) => ({ text, link: true })),
      ...(book.social.length ? [{ items: book.social.slice(0, 8).map((entry) => `**${entry.label}** ${entry.handle ?? entry.url.replace(/^https?:\/\/(www\.)?/, '')}`) }] : [])
    ])
  },

  logo: {
    'plain-notice-elements': { label: 'Name, symbol and logo, with their uses', draw: (k, box, book) => {
      const uses = (book.brand.signatures ?? []).map((entry) => entry.use).filter(Boolean)
      const entries = [
        ['Name', book.guidance.naming.do.length ? book.guidance.naming.do.slice(0, 3) : ['Headlines and running text'], (area) => k.para(book.name, area.x, area.y + area.height * 0.32, area.width, { size: 32, font: 'title', line: 1.05, colour: k.muted, maxHeight: area.height * 0.68, min: 12 })],
        book.symbol && ['Symbol', ['App icons and profile pictures', 'Small spaces near the full name'], (area) => k.symbol(area, { align: 'start' })],
        ['Logo', uses.length ? uses.slice(0, 3) : ['Everywhere else'], (area) => k.logo(area, { align: 'start' })]
      ].filter(Boolean)
      const gap = box.width * 0.07
      cells({ ...box, height: Math.min(box.height, 400) }, entries.length, { columns: entries.length, gap }).forEach((cell, index) => {
        const [name, items, draw] = entries[index]
        labelled(k, name, cell.x, cell.y, cell.width)
        draw({ x: cell.x, y: cell.y + 66, width: Math.min(cell.width, 230), height: 98 })
        drawWords(k, { x: cell.x, y: cell.y + 224, width: cell.width, height: cell.height - 224 }, [{ title: 'Usage:', items, usage: true }])
      })
    } }
  },
  versions: {
    'plain-notice-versions': { label: 'Each on light and on dark', capacity: 2, draw: (k, box, book, { items }) => {
      const dark = logoReads(book, 'ink')
      const tiles = items.flatMap((logo) => (dark ? ['paper', 'ink'] : ['paper']).map((ground) => ({ logo, ground })))
      drawCaptioned(k, box, tiles, {}, (cell, { logo, ground }) => {
        // Every version covers about the same area, so a wide one and a stacked one look alike in size.
        const spread = Math.sqrt(logo.width / logo.height)
        boxed(k, cell, ground).logo(middleOf(cell, Math.min(0.66, 0.24 * spread), Math.min(0.5, 0.24 / spread * cell.width / cell.height)), { logo })
        return `**${capital(logo.label)}** – On ${shade(k, ground)} backgrounds`
      })
    } }
  },
  decision: {
    'plain-notice-steps': wordsFigure('Questions with a yes and a no', (book, { items }) => items.map(({ question, yes, no }, index) => ({ title: `${index + 1}. ${question}`, items: [yes && `**Yes:** ${yes}`, no && `**No:** ${no}`].filter(Boolean) })), { capacity: 8 })
  },
  symbol: {
    'plain-notice-backgrounds': { label: 'One large, two small', draw: (k, box, book) => {
      const below = k.s.small * 2.7
      const side = Math.min(box.height - below, box.width * 0.62)
      const gap = box.width * 0.03
      const small = (side - below) / 2
      const right = Math.min(small * 1.12, box.width - side - gap)
      const place = (cell, ground, scale, name = `${capital(shade(k, ground))} backgrounds`) => {
        boxed(k, cell, ground).symbol(middleOf(cell, scale, scale))
        k.text(name, cell.x, cell.y + cell.height + k.s.small * 1.5, { size: k.s.small, font: 'strong', maxWidth: cell.width })
      }
      const beside = box.x + side + gap
      place({ x: box.x, y: box.y, width: side, height: side }, 'paper', 0.66, 'Page colour')
      place({ x: beside, y: box.y, width: right, height: small }, logoTint(book, pale(k)), 0.58)
      place({ x: beside, y: box.y + small + below, width: right, height: small }, logoGround(book, 'ink', 'primary'), 0.58)
    } }
  },
  'logo-colour': {
    'plain-notice-grounds': { label: 'Captioned boxes', draw: (k, box, book) => {
      const tiles = logoTiles(book)
      const firsts = tiles.filter((tile, index) => tiles.findIndex((other) => other.ground === tile.ground) === index)
      drawCaptioned(k, box, [...firsts, ...tiles.filter((tile) => !firsts.includes(tile))].slice(0, 6), { lines: 2 }, (cell, { ground, paint }) => {
        boxed(k, cell, ground).logo(middleOf(cell), { paint })
        return `**${book.palette.find((entry) => entry.hex === ground).name}** ${ground}`
      })
    } }
  },
  'clear-space': {
    'plain-notice-corners': { label: 'Corner blocks and dashed lines', draw: (k, box, book) => {
      const { measure } = book.guidance.clearSpace
      const fit = (logo, width, height) => {
        const ratio = shareOf(book, logo)
        const scale = Math.min(width / (logo.width + 2 * ratio * logo.height), height / (logo.height * (1 + 2 * ratio)))
        return { width: logo.width * scale, height: logo.height * scale, room: logo.height * scale * ratio }
      }
      const around = (logo, size, x, y) => {
        const { width, height, room } = size
        const [left, top, right, bottom] = [x + room, y + room, x + room + width, y + room + height]
        const gap = Math.min(2, room * 0.08)
        const block = (room - gap) / 2
        for (const cx of [x, right]) for (const cy of [y, bottom]) for (const dx of [0, block + gap]) for (const dy of [0, block + gap]) k.rect(cx + dx, cy + dy, block, block, { fill: grey(k) })
        for (const line of [x, left, right, right + room]) k.rule(line, y, line, bottom + room, dashes(k))
        for (const line of [y, top, bottom, bottom + room]) k.rule(x, line, right + room, line, dashes(k))
        k.logo({ x: left, y: top, width, height }, { logo })
      }
      const second = book.logos.find((logo) => logo.width / logo.height < book.logo.width / book.logo.height * 0.8 && shareOf(book, logo) != null)
      labelled(k, 'Minimum clear space', box.x, box.y, box.width)
      const y = box.y + k.s.body * 2.2
      const high = box.height * 0.36
      const main = fit(book.logo, box.width * (second ? 0.56 : 0.72), high)
      around(book.logo, main, box.x, y)
      if (second) {
        const x = box.x + main.width + 2 * main.room + box.width * 0.09
        around(second, fit(second, box.x + box.width - x, high), x, y)
      }
      k.text(`Each corner block is ${measure}.`, box.x, y + high + k.s.small * 2, { size: k.s.small, maxWidth: box.width })

      const foot = y + high + k.s.small * 5
      labelled(k, 'Beside other things', box.x, foot, box.width)
      const row = foot + k.s.body * 2.2
      const bar = k.s.small * 3.6
      const { width, height, room } = fit(book.logo, box.width * 0.42, box.y + box.height - row - bar)
      const x = box.x + box.width * 0.16
      const clip = { x: box.x, y: row, width: 2 * (x - box.x + room) + width, height: height + 2 * room }
      k.logo({ x: x + room, y: row + room, width, height })
      k.group({ clip, opacity: 0.22 }, (inner) => { for (const beside of [x - width, x + width + 2 * room]) inner.logo({ x: beside, y: row + room, width, height }, k.contrast(k.ink, k.ground) >= 4.5 ? { colour: k.ink } : {}) })
      const stops = [x, x + room, x + room + width, x + 2 * room + width]
      for (const stop of stops) k.rule(stop, row, stop, row + clip.height, dashes(k))
      for (const line of [row, row + room, row + room + height, row + clip.height]) k.rule(clip.x, line, clip.x + clip.width, line, dashes(k))
      measureBar(k, stops, row + clip.height + k.s.small * 1.2, ['', '', ''])
    } }
  },
  'minimum-size': {
    'plain-notice-smallest': { label: 'Real size, with a bracket', capacity: 4, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: Math.min(3, Math.max(2, items.length)), gap: box.width * 0.08 }).forEach((cell, index) => {
        const item = items[index]
        const logo = book.logos.find((entry) => [entry.key, entry.options.signature, entry.options.layout].includes(item.logo)) ?? book.logo
        const tall = item.by === 'height'
        const real = item.mm ? item.mm / 0.264583 : item.px
        const w = Math.min(cell.width, 240)
        labelled(k, item.label ?? 'Logo', cell.x, cell.y, cell.width)
        const place = { x: cell.x + (tall ? 14 : 0), y: cell.y + 44, width: tall ? w - 14 : Math.min(real, w), height: tall ? Math.min(real, 90) : 90 }
        const at = item.logo === 'symbol' ? k.symbol(place, { align: 'start', valign: 'top' }) : k.logo(place, { logo, align: 'start', valign: 'top' })
        const [right, bottom] = [at.x + at.width, at.y + at.height]
        k.path(tall ? `M${n(at.x - 4)} ${n(at.y)}H${n(at.x - 14)}V${n(bottom)}H${n(at.x - 4)}` : `M${n(at.x)} ${n(bottom + 4)}V${n(bottom + 14)}H${n(right)}V${n(bottom + 4)}`, { stroke: k.muted })
        const size = tall ? 'tall' : 'wide'
        k.para([`**By ${tall ? 'height' : 'width'}.**`, item.px && `On screen, at least ${item.px} pixels ${size}.`, item.mm && `In print, at least ${item.mm} mm ${size}.`].filter(Boolean).join(' '), cell.x, bottom + 34, w, { line: PITCH })
      })
    } }
  },
  partners: {
    'plain-notice-partners': { label: 'Boxed pairs', draw: (k, box, book) => {
      const names = book.guidance.partners.names.length ? book.guidance.partners.names.slice(0, 2) : ['Partner logo']
      const tiles = names.flatMap((name) => (logoReads(book, 'ink') ? ['paper', 'ink'] : ['paper']).map((ground) => ({ name, ground })))
      drawCaptioned(k, box, tiles, { lines: 2 }, (cell, { name, ground }) => {
        drawPartnership(boxed(k, cell, ground), middleOf(cell, 0.88, 0.24), book, name)
        return `**With ${name}** – On ${shade(k, ground)} backgrounds`
      })
    } }
  },
  'app-icon': {
    'plain-notice-bounds': { label: 'Centred in a dashed square', draw: (k, box, book) => {
      const side = Math.min(box.width * 0.36, box.height * 0.5)
      const y = box.y + k.s.body * 2.2
      labelled(k, 'Bounding space', box.x, box.y, side)
      const middle = [box.x + side / 2, y + side / 2]
      k.rect(box.x, y, side, side, dashes(k))
      k.circle(...middle, side / 2, dashes(k))
      k.path(`M${n(box.x)} ${n(y)}l${n(side)} ${n(side)}M${n(box.x + side)} ${n(y)}l${n(-side)} ${n(side)}`, dashes(k))
      const at = k.symbol({ x: box.x + side * 0.25, y: y + side * 0.25, width: side * 0.5, height: side * 0.5 })
      const stops = [box.x, at.x, at.x + at.width, box.x + side]
      for (const x of stops) k.rule(x, y, x, y + side + 18, dashes(k))
      measureBar(k, stops, y + side + 30, ['', '', ''])

      const ground = logoGround(book, book.brand.web?.appIcon?.background ?? 'primary', 'ink')
      const tile = (cell, radius) => k.panel(cell, ground, { radius }).symbol(middleOf(cell, 0.54, 0.54))
      const beside = box.x + side + box.width * 0.12
      labelled(k, 'App icon', beside, box.y, side)
      tile({ x: beside, y, width: side, height: side }, side * 0.22)
      const foot = y + side + 90
      labelled(k, 'Smaller', box.x, foot, side)
      let x = box.x
      for (const small of [64, 48, 32, 20]) {
        const top = foot + k.s.body * 2.2
        tile({ x, y: top + 64 - small, width: small, height: small }, small * 0.22)
        k.text(`${small} px`, x, top + 64 + k.s.small * 1.6, { size: k.s.small })
        x += Math.max(small, 34) + 40
      }
    } }
  },
  misuse: {
    'plain-notice-struck': { label: 'Small drawings, struck out', capacity: 12, draw: (k, box, book, { items }) => {
      const strike = '#D92D20'
      drawCaptioned(k, box, items, { columns: items.length > 6 ? 4 : 3, lines: 2, shape: MISUSE_TILE.height / MISUSE_TILE.width }, (cell, item) => {
        const tile = misuseArt(k.ctx, item.id, { prefix: k.uid('notice') })
        const scale = Math.min(cell.width / MISUSE_TILE.width, cell.height / MISUSE_TILE.height)
        const [w, h] = [MISUSE_TILE.width * scale, MISUSE_TILE.height * scale]
        if (tile) k.group({ x: cell.x, y: cell.y, scale }, (inner) => inner.raw(tile.art))
        k.rect(cell.x, cell.y, w, h, dashes(k))
        k.rule(cell.x - 5, cell.y - 5, cell.x + w + 5, cell.y + h + 5, { stroke: strike, width: 1.4 })
        return MISUSE_SENTENCES[item.id] ?? `${item.label}.`
      })
    } }
  },
  palette: {
    'plain-notice-swatches': { label: 'Boxes with values beneath', capacity: 6, draw: (k, box, book, { items }) => {
      drawCaptioned(k, box, items, { lines: 5.4 }, (cell, entry) => {
        boxed(k, cell, entry.hex)
        return [`**${entry.name}**`, ...colourSpecs(entry).map(([key, value]) => `${key} ${value}`)]
      })
    } }
  },
  pairs: {
    'plain-notice-pairs': { label: 'Captioned boxes', capacity: 6, draw: (k, box, book, { items }) => {
      const line = [book.about.tagline, ...book.guidance.voice.messages].find((entry) => entry && entry.length < 32) ?? book.name
      drawCaptioned(k, box, items, { lines: 3 }, (cell, { ground, name, texts }) => {
        const p = boxed(k, cell, ground)
        const shown = texts.slice(0, 2)
        const size = Math.min(cell.width * 0.075, cell.height * 0.16)
        shown.forEach((pair, index) => p.text(line, cell.x + cell.width / 2, cell.y + cell.height * (index + 1) / (shown.length + 1) + size * 0.35, { size, font: 'strong', anchor: 'middle', colour: pair.text, maxWidth: cell.width * 0.86, min: 7, decor: pair.ratio < 4.5 }))
        return `**${name}** – ${shown.map((pair) => `${pair.textName}, ${gradeOf(pair.ratio)}`).join('; ')}`
      })
    } }
  },
  typefaces: {
    'plain-notice-specimen': { label: 'A line, an alphabet and a use', capacity: 2, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 320)
      items.forEach((face, index) => {
        const y = box.y + index * each
        const heavy = face.weights.at(-1).role
        const light = face.weights[0].role
        labelled(k, [face.family, standsFor(book, face)].filter(Boolean).join(', '), box.x, y, box.width)
        k.text('AaBbCc 123', box.x, y + each * 0.4, { size: Math.min(each * 0.3, box.width * 0.13), font: heavy, maxWidth: box.width })
        const [left, right] = [box.width * 0.55, box.width * 0.62]
        k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789 &@?!%'], box.x, y + each * 0.52, left, { size: k.s.body * 1.1, font: light, line: 1.3, gap: 0 })
        const weights = [...new Set(face.weights.map((weight) => weight.name))].slice(0, 3)
        drawWords(k, { x: box.x + right, y: y + each * 0.52, width: box.width - right, height: each * 0.44 }, [{ title: 'Usage:', items: face.note ? [face.note] : weights, usage: true }])
      })
    } }
  },
  applications: {
    'plain-notice-samples': { label: 'Captioned boxes', capacity: 4, draw: (k, box, book, { items }) => {
      drawCaptioned(k, box, items, { columns: 2, lines: 1.4 }, (cell, item) => {
        boxed(k, cell, pale(k)).nested(`templates/${item.id}`, middleOf(cell, 0.88, 0.86))
        return `**${item.label ?? item.id}**`
      })
    } }
  }
}

const WORD_PAGES = ['introduction', 'strategy', 'values', 'personality', 'voice', 'messages', 'words', 'naming', 'decision', 'illustration', 'image-rules', 'type-use', 'accessibility', 'checklist', 'faq', 'legal', 'contact']
const ALL_WORDS = new Set(WORD_PAGES.flatMap((section) => Object.keys(own[section])))

const fullName = ({ name }, title) => (title.toLowerCase().includes(name.toLowerCase()) ? title : `${name} ${title}`)
const footName = (book) => fullName(book, book.title.replace(/^\w(?=[a-z])/, (letter) => letter.toLowerCase()))
const frame = (k, page, title) => {
  k.text(title, WORDS.x, 81, { size: k.s.heading, font: 'heading', maxWidth: 1000 })
  k.text(String(page.number), 46, 697, { size: 10, min: 10 })
  k.text(footName(page.book), 76, 697, { size: k.s.small, colour: k.muted, maxWidth: 800 })
}

export default {
  id: 'plain-notice',
  label: 'Plain notice',
  description: 'Small type on white, a narrow column of words and captioned boxes, between dark covers.',
  width: W,
  height: H,
  theme: { sizes: { cover: 56, title: 32, heading: 18.6, lead: 18, body: 14.7, small: 12.7, label: 12 }, radius: 0 },
  figures: Object.fromEntries(Object.entries(own).map(([section, figures]) => [section, Object.keys(figures)[0]])),
  own,
  cover: (k, { book }) => {
    const p = k.panel(PAGE, logoGround(book, 'ink', 'primary'))
    p.logo({ x: 64, y: 64, width: 198, height: 60 }, { align: 'start', valign: 'top' })
    p.para(fullName(book, book.title.replace(/ [a-z]/g, (part) => part.toUpperCase())), 68, 274, 700, { size: k.s.cover, font: 'heading', line: 1.14, maxHeight: 270 })
    p.para([book.edition, book.date].filter(Boolean), 68, 658, 500, { font: 'strong', gap: 0, line: 1.3, maxHeight: 40 })
  },
  contents: (k, page) => {
    frame(k, page, 'Contents')
    const w = 300
    // Three columns fit the page, so a longer book sets its contents closer.
    const columnsAt = (size) => page.contents.reduce(([column, y], { sections }) => {
      const over = y > TOP && y + (sections.length + 1) * size > 660
      return [column + (over ? 1 : 0), (over ? TOP : y) + (sections.length + 1.8) * size]
    }, [1, TOP])[0]
    const step = [1, 0.95, 0.9, 0.85, 0.8, 0.75].map((share) => k.s.body * 1.28 * share).find((size, index, all) => columnsAt(size) <= 3 || index === all.length - 1)
    const size = Math.min(k.s.body, step / 1.18)
    let [x, y] = [WORDS.x, TOP]
    for (const chapter of page.contents) {
      if (y > TOP && y + (chapter.sections.length + 1) * step > 660) { x += w + 80; y = TOP }
      k.text(chapter.label, x, y + step * 0.7, { size, font: 'strong', maxWidth: w })
      y += step
      for (const section of chapter.sections) {
        k.text(section.title, x, y + step * 0.7, { size, maxWidth: w - 40 })
        k.text(String(section.page), x + w, y + step * 0.7, { size, anchor: 'end' })
        y += step
      }
      y += step * 0.8
    }
  },
  section: (k, page) => {
    const { section } = page
    frame(k, page, section.title)
    const spoken = [...section.text, ...section.notes]
    const wordy = ALL_WORDS.has(section.figureId)
    const column = wordy ? COLUMN : WORDS
    if (spoken.length) k.para(spoken, column.x, column.y, column.width, { line: PITCH, gap: 0.9, maxHeight: column.height })
    page.figure(wordy ? (spoken.length ? NEXT : BOTH) : DRAWING)
  },
  closing: (k, { book }) => {
    k.panel(PAGE, logoGround(book, 'ink', 'primary')).logo({ x: W / 2 - 99, y: H / 2 - 50, width: 198, height: 100 })
  }
}
