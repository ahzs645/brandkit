// One narrow column names the page at its foot; a wide one holds a single drawing, with the words set
// small beneath it in up to four short columns. Openers and statements flood with the lead colour.
import { contrast } from '../../brand.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells, logoPaintOn } from '../kit.js'
import { SCENES, drawScene } from '../sections/in-use.js'
import { logoGrounds } from '../sections/logo-colour.js'
import { drawPartnership } from '../sections/partners.js'
import { cornerOf } from '../sections/shared.js'

const W = 1280
const H = 707
const M = 34
const RIGHT = W - M
const LEFT = 278
const WIDE = RIGHT - LEFT
const TOP = 84
const HEAD = 34
const BOTTOM = 572
const FOOT = 604
const GAP = 7
const STATEMENT = 43

const page0 = { x: 0, y: 0, width: W, height: H }
const flood = (k) => k.panel(page0, 'primary', { radius: 0 })
/** The book is printed in one colour: the lead colour where it reads as text, else the ink. */
const toneOf = (k) => (contrast(k.c('primary'), k.ground) >= 4.5 ? k.c('primary') : k.ink)
const paleOf = (k) => k.mix(k.c('primary'), k.ground, 0.945)
const palePanel = (k, box) => k.panel(box, paleOf(k), { radius: 0, stroke: 'none' })

const runningHead = (k, page) => {
  const o = { size: 10.6, font: 'running', caps: true, colour: toneOf(k), tracking: 0.02 }
  k.para(page.book.name, M, 32, LEFT - M - 20, { ...o, line: 1.15, maxHeight: 40 })
  k.text(page.book.title, LEFT, 43, { ...o, maxWidth: 600 })
  k.text(`Page ${page.number}`, RIGHT, 43, { ...o, anchor: 'end' })
}

/** A hairline with a small capital label under it, above a drawing or one part of it. */
const heading = (k, x, y, w, label) => {
  k.rule(x, y, x + w, y, { stroke: toneOf(k), width: 0.7 })
  k.text(label, x, y + 16, { size: k.s.label, font: 'strong', caps: true, colour: toneOf(k), maxWidth: w, min: 7 })
}
/** Splits a box into columns, each under its own heading. */
const headedColumns = (k, box, labels, { gap = GAP } = {}) => cells(box, labels.length, { columns: labels.length, gap }).map((cell, index) => {
  heading(k, cell.x, cell.y, cell.width, labels[index])
  return { x: cell.x, y: cell.y + HEAD, width: cell.width, height: cell.height - HEAD }
})

/** Text poured through the four columns under a drawing; notes are bold and start a column. */
const pourWords = (k, section) => {
  const pitch = (WIDE + GAP) / 4
  const width = pitch - 18
  const pour = (size, height = 82) => [[section.text, 'body'], [section.notes, 'strong']].flatMap(([paragraphs, font]) => {
    const columns = []
    let column = ''
    for (const token of paragraphs.join(' \n ').match(/\n|(?:\*\*[^*]+\*\*|==[^=]+==|[^\s*=]+|[*=])+/g) ?? []) {
      const next = token === '\n' ? `${column}\n` : `${column}${column && !column.endsWith('\n') ? ' ' : ''}${token}`
      if (k.para(next, 0, 0, width, { size, font, line: 1.3, gap: 0.3, min: size, dry: true }).height > height) { columns.push(column); column = token.trim() } else column = next
    }
    return [...columns, column].filter((entry) => entry.trim()).map((entry) => ({ text: entry, font }))
  })
  let size = k.s.small
  let height = 82
  let columns = pour(size)
  // A slightly smaller setting is better than a last column of a few words, or a fifth one.
  const tighter = pour(size * 0.95)
  if (tighter.length < columns.length) [size, columns] = [size * 0.95, tighter]
  while (columns.length > 4 && size > 10) { size *= 0.97; columns = pour(size) }
  // Then columns of even depth.
  for (let even = pour(size, height - size * 1.3); even.length === columns.length && height > 40; even = pour(size, height - size * 1.3)) { height -= size * 1.3; columns = even }
  columns.forEach(({ text, font }, index) => k.para(text, LEFT + index * pitch, FOOT, width, { size, font, line: 1.3, gap: 0.3, min: 9, maxHeight: 82, colour: toneOf(k) }))
}
const caption = (k, page) => {
  const { section, chapter } = page
  // A voice with no principles is already set large on the page.
  const spoken = section.id === 'voice' && !page.items?.length
  k.para([chapter.label, section.title], M, FOOT - 3, LEFT - M - 18, { size: 16.6, font: 'heading', line: 1.24, gap: 0.05, maxHeight: 88, min: 11, colour: toneOf(k) })
  if (!spoken) pourWords(k, section)
}

/** The largest setting of a few words, in capitals, whose lines fill a box from its foot. */
const fillWords = (k, words, box) => {
  const text = words.toUpperCase()
  const unit = (value) => k.measure(value, { font: 'giant', size: 100 }) / 100
  let best = null
  for (let count = 1; count <= text.split(' ').length; count++) {
    const lines = []
    const target = unit(text) / count
    for (const word of text.split(' ')) {
      const joined = lines.length ? `${lines.at(-1)} ${word}` : word
      if (lines.length && (lines.length >= count || unit(joined) <= target * 1.25)) lines[lines.length - 1] = joined
      else lines.push(word)
    }
    const size = Math.min(box.width / (Math.max(...lines.map(unit)) - 0.13), box.height / (0.72 + (lines.length - 1) * 0.92))
    if (!best || size > best.size) best = { lines, size }
  }
  best.lines.forEach((line, index) => k.text(line, box.x - best.size * 0.07, box.y + box.height - (best.lines.length - 1 - index) * best.size * 0.92, { size: best.size, font: 'giant', maxWidth: box.width + best.size * 0.14 }))
}

const specLines = (entry) => [entry.hex, entry.rgb.split(' ').map((value, index) => `${'RGB'[index]}${value}`).join(' '), entry.cmyk + (entry.converted ? ' *' : ''), entry.pantone?.replace(/^Pantone/i, 'PMS'), entry.ral && `RAL ${entry.ral}`].filter(Boolean)

/** A page shape with pale margins and a white, ruled live area. */
const drawPage = (k, box, grid) => {
  const scale = Math.min(box.width / grid.width, box.height / grid.height)
  const sheet = { x: box.x, y: box.y, width: grid.width * scale, height: grid.height * scale }
  k.rect(sheet.x, sheet.y, sheet.width, sheet.height, { fill: paleOf(k) })
  const margin = grid.margin * scale
  const live = { x: sheet.x + margin, y: sheet.y + margin, width: sheet.width - 2 * margin, height: sheet.height - 2 * margin }
  const p = k.panel(live, k.ground, { radius: 0, stroke: 'none' })
  const gutter = grid.gutter * scale
  for (const cell of cells(live, grid.columns * grid.rows, { columns: grid.columns, gap: gutter })) p.rect(cell.x, cell.y, cell.width, cell.height, { stroke: k.mix(k.c('primary'), k.ground, 0.8), width: 0.7 })
  return { sheet, live, kit: p }
}
const pageLogo = (kit, live, place, { opacity, share = 0.3 } = {}) => {
  const size = kit.logoSize({ width: live.width * share, height: live.height * share * 0.4 })
  kit.logo(cornerOf(live, place, size.width, size.height), { opacity })
}

/** Rules as large words on pale tiles, one row of headed tiles for each kind. */
const drawRuleTiles = (rulesOf) => (k, box, book) => {
  const rules = rulesOf(book)
  const kinds = [['Do', rules.do], ['Don’t', rules.dont]].filter(([, items]) => items.length)
  const rows = kinds.map(([, items]) => Math.ceil(items.length / 4))
  const each = (box.height - (kinds.length - 1) * 16 - kinds.length * HEAD) / Math.max(1, rows.reduce((sum, count) => sum + count, 0))
  let y = box.y
  kinds.forEach(([label, items], index) => {
    heading(k, box.x, y, box.width, label)
    drawTiles(k, { ...box, y: y + HEAD, height: rows[index] * each }, items)
    y += HEAD + rows[index] * each + 16
  })
}
const drawTiles = (k, box, items, { ticks = false } = {}) => cells(box, items.length, { columns: Math.min(4, Math.max(2, items.length)), gap: GAP }).forEach((cell, index) => {
  const p = palePanel(k, cell)
  const top = ticks ? 38 : 0
  if (ticks) p.rect(cell.x + 17, cell.y + 17, 20, 20, { stroke: toneOf(p), width: 1.2 })
  p.para(items[index], cell.x + 17, cell.y + 15 + top, cell.width - 32, { size: 21, font: 'light', bold: 'strong', line: 1.2, min: 11, maxHeight: cell.height - 24 - top, colour: toneOf(p) })
})

const drawStatements = (k, box, items) => {
  const each = box.height / items.length
  items.forEach((item, index) => k.para(item, box.x, box.y + index * each, box.width * 0.92, { size: STATEMENT, font: 'light', line: 1.2, gap: 0.35, min: 16, maxHeight: each - 18, colour: toneOf(k) }))
}
/** A title and its words, two to a row. */
const drawEntries = (k, box, book, { items }) => cells({ ...box, y: box.y + 28, height: box.height - 28 }, items.length, { columns: items.length > 1 ? 2 : 1, gap: 40, rowGap: 26 }).forEach((cell, index) => {
  const item = items[index]
  const top = k.para(item.title, cell.x, cell.y, cell.width, { size: 26, font: 'title', line: 1.15, maxHeight: cell.height * 0.4, min: 15, colour: toneOf(k) }).bottom + 6
  k.para([item.text, ...(item.do ?? []).map((line) => `**Do** ${line}`), ...(item.dont ?? []).map((line) => `**Don’t** ${line}`)], cell.x, top, cell.width, { size: 20, font: 'light', line: 1.3, gap: 0.3, min: 12, maxHeight: cell.y + cell.height - top, colour: toneOf(k) })
})

const minimumLines = (book) => {
  const item = book.guidance.minimumSizes.items[0]
  const mm = item ? item.mm : book.brand.logoPolicy?.minimumWidthMm ?? book.brand.lockup?.minimumHorizontalWidthMm
  const px = item ? item.px : book.brand.lockup?.minimumHorizontalWidthPx
  return mm || px ? ['Minimum size', [mm && `${mm} mm`, px && `${px} px`].filter(Boolean).join(' / ')] : []
}

const figures = {
  introduction: {
    'caption-column-statement': { label: 'Large light text', draw: (k, box, book) => drawStatements(k, box, [book.about.purpose]) }
  },
  strategy: {
    'caption-column-statements': { label: 'One large statement', capacity: 1, draw: (k, box, book, { items }) => {
      const top = k.para(items[0].title, box.x, box.y, box.width, { size: STATEMENT, font: 'title', line: 1.15, maxHeight: 100 }).bottom
      drawStatements(k, { ...box, y: top + 4, height: box.y + box.height - top - 4 }, [items[0].text])
    } }
  },
  messages: { 'caption-column-lines': { label: 'Large light lines', capacity: 3, draw: (k, box, book, { items }) => drawStatements(k, box, items) } },
  values: { 'caption-column-entries': { label: 'Light text, two columns', capacity: 6, draw: drawEntries } },
  personality: { 'caption-column-entries': { label: 'Light text, two columns', capacity: 6, draw: drawEntries } },
  voice: {
    'caption-column-entries': { label: 'Light text, two columns', capacity: 4, draw: (k, box, book, given) => (given.items.length ? drawEntries(k, box, book, given) : drawStatements(k, box, [book.guidance.voice.summary])) }
  },
  naming: { 'caption-column-rules': { label: 'Pale tiles', draw: drawRuleTiles((book) => book.guidance.naming) } },
  logo: {
    'caption-column-giant': { label: 'Logo filling the column', draw: (k, box) => k.logo({ x: box.x, y: box.y + 24, width: box.width * 0.88, height: box.height - 48 }, { align: 'start', valign: 'middle' }) }
  },
  construction: {
    'caption-column-levels': { label: 'Symbol and logo on shared lines', draw: (k, box, book) => {
      const p = palePanel(k, box)
      const height = Math.min(box.height * 0.34, box.width * 0.42 * book.logo.height / book.logo.width)
      const y = box.y + (box.height - height) / 2
      p.symbol({ x: box.x + box.width * 0.06, y, width: box.width * 0.36, height })
      p.logo({ x: box.x + box.width * 0.52, y, width: box.width * 0.42, height })
      for (const level of [y, y + height]) p.rule(box.x, level, box.x + box.width, level, { stroke: toneOf(p), width: 0.7 })
    } }
  },
  versions: {
    'caption-column-index': { label: 'Open rows of four', capacity: 12, draw: (k, box, book, { items }) => {
      const rows = cells(box, items.length, { columns: Math.min(4, items.length), gap: 34, rowGap: 26 })
      const heightOf = (logo) => Math.min(rows[0].height - 30, 150, rows[0].width * logo.height / logo.width)
      const level = Math.min(...items.map(heightOf)) * 1.5
      rows.forEach((cell, index) => {
        const room = Math.min(level, 150, cell.height - 30)
        const y = cell.y + (Math.min(cell.height, 240) - room - 30) / 2
        k.logo({ x: cell.x, y, width: cell.width, height: room }, { logo: items[index], align: 'start', valign: 'bottom' })
        k.text(items[index].label, cell.x, y + room + 24, { size: k.s.small, colour: k.muted, maxWidth: cell.width, min: 8 })
      })
    } }
  },
  'logo-colour': {
    'caption-column-bands': { label: 'Bands: lead, support, picture', draw: (k, box, book) => {
      const grounds = logoGrounds(book, 5)
      // A brand with one logo colour may have no version for a light picture, or for a dark one.
      const veils = ['#111111', '#FFFFFF'].filter((veil) => {
        const paint = logoPaintOn(book.brand, veil)?.colour
        return !paint || contrast(book.brand.colours[paint] ?? paint, veil) >= 3
      })
      const rows = [['First choice', grounds.slice(0, 2)], ['Also allowed', grounds.slice(2)], ['On a picture', veils]].filter(([, entries]) => entries.length)
      cells(box, rows.length, { columns: 1, gap: 18 }).forEach((row, index) => {
        const [label, entries] = rows[index]
        heading(k, row.x, row.y, row.width, label)
        cells({ ...row, y: row.y + HEAD, height: row.height - HEAD }, entries.length, { columns: entries.length, gap: 0 }).forEach((cell, column) => {
          const picture = typeof entries[column] === 'string'
          if (picture) { k.photo(cell, { index: entries[column] === '#111111' ? 1 : 2, radius: 0 }); k.rect(cell.x, cell.y, cell.width, cell.height, { fill: entries[column], opacity: 0.62 }) }
          const p = picture ? k.on(entries[column]) : k.panel(cell, entries[column].hex, { radius: 0 })
          p.logo({ x: cell.x + cell.width * 0.2, y: cell.y + cell.height * 0.2, width: cell.width * 0.6, height: cell.height * 0.6 })
        })
      })
    } }
  },
  'clear-space': {
    'caption-column-frame': { label: 'Ruled frame on the lead colour', heading: 'Clear space rule', draw: (k, box, book) => {
      const p = k.panel(box, 'primary', { radius: 0 })
      const { ratio } = book.guidance.clearSpace
      const { logo } = book
      const scale = Math.min(box.width * 0.5 / (logo.width + 2 * ratio * logo.height), box.height * 0.56 / (logo.height * (1 + 2 * ratio)))
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const [x, y] = [box.x + (box.width - w) / 2, box.y + (box.height - h) / 2]
      // The strip of the logo that measures the space, repeated above and below it.
      if (ratio < 1) for (const at of [y - h, y + m]) p.group({ clip: { x, y: at + h - m, width: w, height: m } }, (inner) => inner.logo({ x, y: at, width: w, height: h }, { opacity: 0.16 }))
      p.logo({ x, y, width: w, height: h })
      const line = { stroke: p.ink, width: 0.7 }
      p.rect(x - m, y - m, w + 2 * m, h + 2 * m, line)
      for (const across of [y, y + h]) p.rule(x - m, across, x + w + m, across, line)
      for (const down of [x, x + w]) p.rule(down, y - m, down, y + h + m, line)
      const smallest = minimumLines(book)
      const corner = { x: box.x + box.width - 172, y: y + h + m - 62, width: 130, height: 28 }
      if (smallest.length) { p.logo(corner, { align: 'start', valign: 'bottom' }); p.para(smallest, corner.x, corner.y + 42, 160, { size: k.s.label, caps: true, line: 1.2, gap: 0, maxHeight: 32 }) }
    } }
  },
  'minimum-size': {
    'caption-column-smallest': { label: 'Small logo, large figures', capacity: 3, draw: (k, box, book, { items }) => {
      headedColumns(k, box, items.map((item) => item.label ?? 'Logo')).forEach((cell, index) => {
        const { logo: wanted, mm, px, by } = items[index]
        const p = palePanel(k, cell)
        const small = { x: cell.x + 17, y: cell.y + cell.height * 0.3, width: cell.width * 0.4, height: 44 }
        const logo = book.logos.find((entry) => entry.key === wanted || entry.options.layout === wanted) ?? book.logo
        const at = wanted === 'symbol' ? p.symbol(small, { align: 'start', valign: 'bottom' }) : p.logo(small, { logo, align: 'start', valign: 'bottom' })
        const ends = by === 'height' ? [[at.x + at.width + 14, at.y], [at.x + at.width + 14, at.y + at.height]] : [[at.x, at.y + at.height + 14], [at.x + at.width, at.y + at.height + 14]]
        p.dimension(...ends[0], ...ends[1], null, { stroke: toneOf(p) })
        const figures = p.para([mm && `${mm} mm`, px && `${px} px`].filter(Boolean), small.x, cell.y + cell.height * 0.5, cell.width - 34, { size: STATEMENT, font: 'light', line: 1.15, gap: 0, maxHeight: 110, colour: toneOf(p) })
        p.text(by === 'height' ? 'high' : 'wide', small.x, cell.y + cell.height * 0.5 + figures.height + 22, { size: k.s.small, colour: toneOf(p) })
      })
    } }
  },
  placement: {
    'caption-column-corners': { label: 'Ruled pages, headed', draw: (k, box, book) => {
      const grids = book.guidance.grids.items.slice(0, 3)
      const places = book.guidance.placement.positions
      headedColumns(k, box, grids.map((grid) => grid.label)).forEach((cell, index) => {
        const { live, kit } = drawPage(k, { ...cell, width: cell.width * 0.9 }, grids[index])
        const first = grids[index].logo ?? places[0]
        for (const place of new Set([first, ...places])) pageLogo(kit, live, place, place === first ? {} : { opacity: 0.18 })
      })
    } }
  },
  partners: {
    'caption-column-roles': { label: 'Side by side, leading, taking part', draw: (k, box, book) => {
      const names = book.guidance.partners.names.length ? book.guidance.partners.names.slice(0, 3) : ['Partner']
      const [pair, lead, join] = headedColumns(k, box, ['Side by side', 'We lead', 'Another leads'])
      drawPartnership(palePanel(k, pair), { x: pair.x + 20, y: pair.y + pair.height * 0.4, width: pair.width - 40, height: pair.height * 0.2 }, book, names[0])
      const sheet = { ...book.guidance.grids.items[0], width: 210, height: 297 }
      const ours = drawPage(k, lead, { ...sheet, margin: 12, gutter: 0 })
      pageLogo(ours.kit, ours.live, 'top-left', { share: 0.42 })
      cells({ x: ours.live.x, y: ours.live.y + ours.live.height - 14, width: ours.live.width, height: 14 }, names.length, { columns: names.length, gap: 8 }).forEach((cell, index) => ours.kit.text(names[index], cell.x, cell.y + 10, { size: 11, font: 'strong', maxWidth: cell.width, min: 6, colour: toneOf(ours.kit) }))
      const theirs = drawPage(k, join, { ...sheet, margin: 12, gutter: 0 })
      theirs.kit.para('Lead organisation', theirs.live.x, theirs.live.y + 2, theirs.live.width * 0.7, { size: 15, font: 'giant', caps: true, line: 1.05, maxHeight: 36, colour: toneOf(theirs.kit) })
      pageLogo(theirs.kit, theirs.live, 'bottom-left', { share: 0.42 })
    } }
  },
  misuse: {
    'caption-column-crossed': { label: 'Struck-through tiles', heading: 'Avoid these mistakes', capacity: 8, draw: (k, box, book, { items }) => {
      cells(box, Math.max(8, items.length), { columns: 4, gap: GAP, rowGap: 6 }).slice(0, items.length).forEach((cell, index) => {
        const { id } = items[index]
        const shown = { ...cell, height: cell.height - 34 }
        const tile = misuseArt(k.ctx, id, { prefix: k.uid('misuse') })
        const plain = tile.ground.toUpperCase() === k.ground.toUpperCase()
        k.rect(shown.x, shown.y, shown.width, shown.height, { fill: plain ? paleOf(k) : tile.ground })
        // Without the supplied tile's own frame and corner mark, which are drawn last, and its plain ground.
        const bare = tile.art.replace(/<rect x="0\.5"[\s\S]*$/, '').replace(plain ? /<rect width="480" height="300" fill="[^"]*"\/>/ : /^$/, '')
        const scale = (id === 'busy' ? Math.max : Math.min)(shown.width / MISUSE_TILE.width, shown.height / MISUSE_TILE.height)
        k.group({ clip: shown }, (clipped) => clipped.group({ x: shown.x + (shown.width - MISUSE_TILE.width * scale) / 2, y: shown.y + (shown.height - MISUSE_TILE.height * scale) / 2, scale }, (inner) => inner.raw(bare)))
        for (const [from, to] of [[shown.y, shown.y + shown.height], [shown.y + shown.height, shown.y]]) k.rule(shown.x, from, shown.x + shown.width, to, { stroke: k.ink, width: 0.8 })
        k.para(MISUSE_SENTENCES[id] ?? items[index].label, cell.x, shown.y + shown.height + 7, cell.width - 8, { size: k.s.small, line: 1.2, maxHeight: 30, min: 10, colour: toneOf(k) })
      })
    } }
  },
  palette: {
    'caption-column-weighted': { label: 'Blocks by importance', capacity: 8, draw: (k, box, book, { items }) => {
      const groups = [...new Set(items.map((entry) => entry.group))]
      const lead = Math.min(items.length, 3, groups.length > 1 ? items.filter((entry) => entry.group === groups[0]).length : 2)
      const rows = [items.slice(0, lead), items.slice(lead)].filter((row) => row.length)
      rows.forEach((row, index) => {
        const upper = rows.length > 1 ? (box.height - GAP) * 0.66 : box.height
        const [y, height] = index ? [box.y + upper + GAP, box.height - upper - GAP] : [box.y, upper]
        // A last group of its own is the accent: a narrow block for a colour used sparingly.
        const shares = row.map((entry) => (index && groups.length > 2 && row.length < 6 && entry.group === groups.at(-1) ? 0.55 : 1))
        const unit = (box.width - GAP * (row.length - 1)) / shares.reduce((sum, share) => sum + share, 0)
        let x = box.x
        row.forEach((entry, column) => {
          const width = unit * shares[column]
          const p = k.panel({ x, y, width, height }, entry.hex, { radius: 0 })
          const pad = Math.min(17, width * 0.1)
          const lines = specLines(entry)
          const top = y + height - lines.length * 14 - 20
          p.para(entry.name, x + pad, top - 40, width - pad - 6, { size: 17, font: 'heading', line: 1.05, maxHeight: 38, min: 9 })
          lines.forEach((line, at) => p.text(line, x + pad, top + 14 + at * 14, { size: k.s.small * 0.94, maxWidth: width - pad - 4, min: 7 }))
          x += width + GAP
        })
      })
    } }
  },
  pairs: {
    'caption-column-swatches': { label: 'Ground with its partners', capacity: 5, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length, gap: GAP }).forEach((cell, index) => {
        const { ground, name, texts } = items[index]
        const p = k.panel(cell, ground, { radius: 0 })
        const pad = Math.min(17, cell.width * 0.1)
        const shown = texts.slice(0, 5)
        p.para(name, cell.x + pad, cell.y + 16, cell.width - 2 * pad, { size: 17, font: 'heading', line: 1.05, maxHeight: 36, min: 10 })
        shown.forEach((pair, row) => {
          const y = cell.y + 70 + row * 15
          p.text(pair.textName, cell.x + pad, y, { size: k.s.small * 0.94, maxWidth: cell.width * 0.5, min: 7 })
          p.text(`Ratio ${pair.ratio.toFixed(1)}`, cell.x + cell.width - pad, y, { size: k.s.small * 0.94, anchor: 'end', maxWidth: cell.width * 0.36, min: 7 })
          p.rect(cell.x + pad, cell.y + cell.height - 17 - 34 - (shown.length - 1 - row) * 50, cell.width - 2 * pad, 34, { fill: pair.text, stroke: pair.ratio < 1.1 ? p.line : undefined })
        })
      })
    } }
  },
  shades: {
    'caption-column-stacks': { label: 'Tints above, shades below', capacity: 4, draw: (k, box, book, { items }) => {
      headedColumns(k, box, items.map((entry) => entry.name)).forEach((cell, index) => {
        k.rect(cell.x, cell.y, cell.width, cell.height, { fill: items[index].hex })
        const steps = k.shades(items[index].hex)
        const strip = cell.height * 0.15
        for (const [stops, y] of [[[400, 200, 100], cell.y], [[600, 700, 900], cell.y + cell.height - strip]]) cells({ ...cell, y, height: strip }, 3, { columns: 3, gap: 0 }).forEach((swatch, column) => {
          const step = steps.find((entry) => entry.stop === stops[column])
          k.panel(swatch, step.hex, { radius: 0, stroke: 'none' }).text(String(step.stop), swatch.x + 8, swatch.y + swatch.height - 9, { size: k.s.label })
        })
      })
    } }
  },
  contrast: {
    'caption-column-avoid': { label: 'Pairs to avoid, struck through', heading: 'Avoid these pairs', draw: (k, box, book) => {
      const pairs = book.palette.flatMap((ground) => book.palette.filter((inner) => inner !== ground).map((inner) => ({ ground, inner, ratio: contrast(ground.hex, inner.hex) }))).sort((a, b) => a.ratio - b.ratio).slice(0, 15)
      cells(box, pairs.length, { columns: Math.min(5, pairs.length), gap: GAP }).forEach((cell, index) => {
        const p = k.panel(cell, pairs[index].ground.hex, { radius: 0 })
        p.rect(cell.x + cell.width * 0.17, cell.y + cell.height * 0.22, cell.width * 0.66, cell.height * 0.56, { fill: pairs[index].inner.hex })
        for (const [from, to] of [[cell.y, cell.y + cell.height], [cell.y + cell.height, cell.y]]) p.rule(cell.x, from, cell.x + cell.width, to, { stroke: p.ink, width: 0.9 })
      })
    } }
  },
  typefaces: {
    'caption-column-faces': { label: 'Large Aa over its weights', capacity: 3, draw: (k, box, book, { items }) => {
      headedColumns(k, box, items.map((face) => face.family)).forEach((cell, index) => {
        const p = palePanel(k, cell)
        const { weights } = items[index]
        const shown = weights.reduce((best, weight) => (Math.abs(weight.weight - 500) < Math.abs(best.weight - 500) ? weight : best))
        const size = Math.min(230, cell.width * 0.56)
        const base = cell.y + 32 + size * 0.72
        for (const level of [0, 0.5, 0.72]) p.rule(cell.x, base - level * size, cell.x + cell.width, base - level * size, { stroke: k.ground, width: 2 })
        p.text('Aa', cell.x + cell.width / 2, base, { size, font: shown.role, anchor: 'middle', colour: toneOf(p) })
        const rows = [...new Set(weights.map((entry) => entry.weight))].map((weight) => ({ weight, upright: weights.find((entry) => entry.weight === weight && entry.style !== 'italic'), italic: weights.find((entry) => entry.weight === weight && entry.style === 'italic') }))
        const italics = rows.some((row) => row.italic)
        const top = base + 30
        const step = Math.min(24, (cell.y + cell.height - top - 24) / rows.length)
        const at = [0.08, 0.34, 0.67].map((share) => cell.x + cell.width * share)
        for (const [column, label] of ['Weight', 'Upright', italics && 'Italic'].entries()) if (label) p.text(label, at[column], top, { size: k.s.label, colour: toneOf(p) })
        rows.forEach((row, line) => {
          const y = top + 6 + (line + 1) * step
          p.text(String(row.weight), at[0], y, { size: k.s.small, colour: toneOf(p) })
          for (const [column, entry] of [row.upright, row.italic].entries()) if (entry) p.text(entry.name, at[column + 1], y, { size: Math.min(17, step * 0.76), font: entry.role, colour: toneOf(p), maxWidth: cell.width * (italics ? 0.3 : 0.6) })
        })
      })
    } }
  },
  characters: {
    'caption-column-glyphs': { label: 'Sets on pale tiles', capacity: 2, draw: (k, box, book, { items }) => {
      const sets = [['Capitals', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], ['Lower case', 'abcdefghijklmnopqrstuvwxyz'], ['Figures', '0123456789'], ['Punctuation', '.,:;!?&@%()“”‘’–—']]
      cells(box, items.length, { columns: 1, gap: 22 }).forEach((block, index) => {
        const { role, family, name } = items[index]
        heading(k, block.x, block.y, block.width, `${family} ${name}`)
        const rows = [sets.slice(0, 1), sets.slice(1, 2), sets.slice(2)]
        const height = Math.min(86, (block.height - HEAD - 2 * GAP) / 3)
        rows.forEach((row, line) => {
          let x = block.x
          for (const [label, glyphs] of row) {
            const room = (block.width - GAP * (row.length - 1)) / row.length - 18
            const size = Math.min(34, height * 0.46)
            const width = Math.min(room, k.measure(glyphs, { size, font: role, tracking: 0.12 })) + 18
            const cell = { x, y: block.y + HEAD + line * (height + GAP), width, height }
            const p = palePanel(k, cell)
            p.text(label, x + 8, cell.y + 14, { size: 9.5, caps: true, tracking: 0.06, colour: toneOf(p) })
            p.text(glyphs, x + 8, cell.y + height * 0.78, { size, font: role, tracking: 0.12, maxWidth: width - 12, colour: toneOf(p) })
            x += width + GAP
          }
        })
      })
    } }
  },
  hierarchy: {
    'caption-column-annotated': { label: 'Specimen with pinned notes', capacity: 6, draw: (k, page, book, { items }) => {
      const box = { ...page, y: page.y + HEAD, height: page.height - HEAD }
      const notes = 156
      const left = box.x + 192
      const width = box.x + box.width - left - 150
      const biggest = Math.max(...items.map((item) => item.size))
      const set = (item, factor) => ({ size: Math.max(13, item.size * factor), font: item.font, line: item.line && item.line < 4 ? item.line : 1.25, caps: item.caps, tracking: item.tracking, colour: toneOf(k) })
      const heights = (factor) => items.map((item) => Math.max(62, k.para(item.sample ?? item.label, 0, 0, width, { ...set(item, factor), dry: true }).height + 20))
      let factor = Math.min(1.33, 62 / biggest)
      while (heights(factor).reduce((sum, height) => sum + height, 0) > box.height && factor > 0.2) factor *= 0.94
      const loose = (box.height - heights(factor).reduce((sum, height) => sum + height, 0) - 16) / items.length
      const p = palePanel(k, { ...box, width: notes })
      k.text('Type hierarchy', box.x + 8, page.y + 13, { size: k.s.label, font: 'strong', caps: true, colour: toneOf(k) })
      k.rule(box.x, box.y - HEAD, box.x, box.y + box.height, { stroke: toneOf(k), width: 0.9 })
      k.rule(left - 6, box.y, left - 6, box.y + box.height, { stroke: toneOf(k), width: 1, dash: '1 2' })
      let y = box.y + 8
      heights(factor).forEach((height, index) => {
        const item = items[index]
        p.para([`**${item.label}:**`, k.faceName(item.font), `${item.size}${item.line ? ` / ${Math.round((item.line < 4 ? item.size * item.line : item.line) * 10) / 10}` : ''} pt`], box.x + 8, y, notes - 22, { size: k.s.label, line: 1.18, gap: 0, maxHeight: height - 4, min: 8, colour: toneOf(p) })
        k.rule(box.x + notes - 10, y + 8, left - 6, y + 8, { stroke: toneOf(k), width: 0.7 })
        k.para(item.sample ?? item.label, left, y, width, set(item, factor))
        y += height + Math.min(34, Math.max(0, loose))
      })
    } }
  },
  'type-use': { 'caption-column-rules': { label: 'Pale tiles', draw: drawRuleTiles((book) => book.guidance.type) } },
  grid: {
    'caption-column-sheets': { label: 'Ruled pages, headed', capacity: 3, draw: (k, box, book, { items }) => {
      headedColumns(k, box, items.map((grid) => grid.label)).forEach((cell, index) => {
        const grid = items[index]
        const { sheet } = drawPage(k, { ...cell, width: cell.width * 0.9, height: cell.height - 40 }, grid)
        k.para(grid.note ?? `${grid.columns} columns${grid.rows > 1 ? `, ${grid.rows} rows` : ''}, ${Math.round(grid.margin * 10) / 10} mm margin`, sheet.x, sheet.y + sheet.height + 9, cell.width - 10, { size: k.s.small, line: 1.2, maxHeight: 31, min: 10, colour: toneOf(k) })
      })
    } }
  },
  device: {
    'caption-column-strips': { label: 'Patterns side by side, headed', draw: (k, box, book) => {
      const titles = book.patterns.length ? book.patterns.slice(0, 4).map((pattern, index) => String(pattern.title ?? `Pattern ${index + 1}`).split(' / ').at(-1)) : ['Pattern']
      headedColumns(k, box, titles).forEach((cell, index) => {
        const height = Math.min(cell.height, cell.width)
        k.pattern({ ...cell, y: cell.y + (cell.height - height) / 2, height }, { index })
      })
    } }
  },
  illustration: { 'caption-column-rules': { label: 'Pale tiles', draw: drawRuleTiles((book) => book.guidance.illustration) } },
  photography: {
    'caption-column-wall': { label: 'Wall of pictures', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length === 4 ? 2 : Math.min(3, items.length), gap: 5, rowGap: 8 }).forEach((cell, index) => {
        const { title, text } = items[index]
        const words = title ? 46 : 0
        k.photo({ ...cell, height: cell.height - words }, { index, radius: 0 })
        if (words) k.para([`**${title}**`, text].filter(Boolean).join('  '), cell.x, cell.y + cell.height - words + 8, cell.width - 10, { size: k.s.small, line: 1.25, maxHeight: words - 10, min: 9.5, colour: toneOf(k) })
      })
    } }
  },
  'image-rules': { 'caption-column-rules': { label: 'Pale tiles', draw: drawRuleTiles((book) => book.imagery) } },
  applications: {
    'caption-column-tray': { label: 'On a pale tray', capacity: 6, draw: (k, box, book, { items }) => {
      const p = palePanel(k, box)
      cells({ x: box.x + 40, y: box.y + 34, width: box.width - 80, height: box.height - 56 }, items.length, { gap: 30, rowGap: 18, aspect: 1 }).forEach((cell, index) => {
        const at = p.nested(`templates/${items[index].id}`, { ...cell, height: cell.height - 26 }, { frame: false })
        p.text(items[index].label ?? items[index].id, at.x, at.y + at.height + 18, { size: k.s.label, maxWidth: Math.max(at.width, 120), colour: toneOf(p) })
      })
    } }
  },
  'in-use': {
    'caption-column-tray': { label: 'On a pale tray', draw: (k, box, book) => {
      const p = palePanel(k, box)
      cells({ x: box.x + 60, y: box.y + 36, width: box.width - 120, height: box.height - 60 }, 6, { columns: 6, gap: 34 }).forEach((cell, index) => {
        const id = Object.keys(SCENES)[index]
        const at = drawScene(p, { ...cell, height: cell.height - 40 }, book, id)
        p.text(SCENES[id].label, at.x, at.y + at.height + 22, { size: k.s.label, colour: toneOf(p) })
      })
    } }
  },
  accessibility: { 'caption-column-tiles': { label: 'Pale tiles', capacity: 8, draw: (k, box, book, { items }) => drawTiles(k, box, items) } },
  checklist: { 'caption-column-ticks': { label: 'Pale tiles with boxes to tick', capacity: 8, draw: (k, box, book, { items }) => drawTiles(k, box, items, { ticks: true }) } }
}

/** Pages set in large light words on the lead colour. */
const FLOODED = new Set(['introduction', 'strategy', 'values', 'personality', 'voice', 'messages', 'contact'])
/** Chapters about one part of the identity open on white; the others flood. */
const PARTS = new Set(['logo', 'colour', 'type', 'graphics'])
/** Figures that fill the column from its top: they draw their own headings or need none. */
const OPEN = new Set(['caption-column-statements', 'caption-column-annotated', 'caption-column-giant', 'caption-column-levels', 'caption-column-index', 'caption-column-bands', 'caption-column-smallest', 'caption-column-corners', 'caption-column-roles', 'caption-column-weighted', 'caption-column-stacks', 'caption-column-faces', 'caption-column-glyphs', 'caption-column-rules', 'caption-column-sheets', 'caption-column-strips', 'caption-column-wall', 'caption-column-tray'])
/** Figures that run out over the caption column to the left margin. */
const FULL = new Set(['caption-column-wall', 'caption-column-tray'])

const outerPage = (p, page) => {
  p.para([page.book.edition, page.book.date].filter(Boolean), M, 31, 600, { size: 16.6, font: 'running', caps: true, line: 1.1, gap: 0, maxHeight: 44 })
}

export default {
  id: 'caption-column',
  label: 'Caption column',
  description: 'One large drawing to a page, named in a narrow column at its foot, with small words beneath. Openers and statements flood with colour.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 43, title: 59, heading: 25, lead: 20, body: 15.4, small: 12, label: 11 },
    faces: { giant: ['extra', 'displayBold', 'black', 'display', 'bold'], running: ['displayRegular', 'label', 'body'], heading: ['displayRegular', 'heading', 'display', 'body'], thin: ['displayLight', 'light', 'displayRegular', 'body'] },
    radius: 0
  },
  figures: Object.fromEntries(Object.entries(figures).filter(([id]) => id !== 'contrast').map(([id, own]) => [id, Object.keys(own)[0]])),
  own: figures,
  cover: (k, page) => {
    const p = flood(k)
    outerPage(p, page)
    p.symbol({ x: RIGHT - 220, y: 32, width: 220, height: 36 }, { align: 'end', valign: 'top' })
    p.para(page.book.title, M, 122, 900, { size: k.s.cover, font: 'title', line: 1.1, maxHeight: 60 })
    fillWords(p, page.book.name, { x: M, y: 214, width: W - 2 * M, height: 448 })
  },
  contents: (k, page) => {
    const p = flood(k)
    runningHead(p, page)
    p.text('Table of contents', LEFT, 162, { size: STATEMENT, font: 'title' })
    const rows = Math.max(4, Math.ceil(page.contents.length / 2))
    page.contents.forEach((chapter, index) => {
      const x = LEFT + Math.floor(index / rows) * (WIDE / 2)
      const y = 218 + (index % rows) * Math.min(101, 444 / rows)
      p.text(String(chapter.page), x, y + 20, { size: 23, font: 'light' })
      p.para([`Chapter ${chapter.number}`, chapter.label], x + 76, y, WIDE / 2 - 90, { size: 23, font: 'light', line: 1.28, gap: 0, maxHeight: 62 })
    })
  },
  chapter: (k, page) => {
    const { chapter } = page
    if (PARTS.has(chapter.id)) {
      runningHead(k, page)
      k.text(`Chapter ${chapter.number}`, LEFT, 146, { size: k.s.body, caps: true, colour: toneOf(k) })
      k.text(chapter.label, LEFT, 222, { size: k.s.title, font: 'title', colour: toneOf(k), maxWidth: WIDE })
      k.para(`In this chapter: ${chapter.sections.map((section) => section.label.replace(/^The /, '')).join(', ').toLowerCase().replace(/\?/g, '')}.`, LEFT, FOOT - 1, 460, { size: k.s.body, line: 1.25, maxHeight: 82, colour: toneOf(k) })
      return
    }
    const p = flood(k)
    runningHead(p, page)
    p.text(`Chapter ${chapter.number}`, LEFT, 222, { size: k.s.title, font: 'title' })
    p.text(chapter.label, LEFT, 291, { size: k.s.title, font: 'thin', maxWidth: WIDE })
  },
  section: (k, page) => {
    const { section } = page
    const flooded = FLOODED.has(section.id)
    const p = flooded ? flood(k) : k
    const open = OPEN.has(section.figureId)
    runningHead(p, page)
    if (flooded) {
      const top = open ? 118 : p.para(section.title, LEFT, 120, WIDE, { size: STATEMENT, font: 'title', line: 1.1, maxHeight: 60 }).bottom + 4
      page.figure({ x: LEFT, y: top, width: WIDE, height: BOTTOM - top }, { k: p })
    } else {
      const x = FULL.has(section.figureId) ? M : LEFT
      const y = open ? TOP : TOP + HEAD
      const label = section.figure.heading ?? section.label
      if (!open) heading(k, x, TOP, RIGHT - x, page.parts > 1 ? `${label} (${page.part} of ${page.parts})` : label)
      page.figure({ x, y, width: RIGHT - x, height: BOTTOM - y })
    }
    caption(p, page)
  },
  closing: (k, page) => {
    const p = flood(k)
    outerPage(p, page)
    p.logo({ x: M, y: 122, width: W - 2 * M, height: 540 }, { align: 'start', valign: 'bottom' })
  }
}
