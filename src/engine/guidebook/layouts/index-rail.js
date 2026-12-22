// A small, plain manual. Every page is ruled at the head and foot; a rail of chapter numbers sits
// under the head rule with the current one lit, and names hang from two columns. Pages that say who
// the brand is are flooded; pages that show white sheets turn grey; the rest stay on the page colour.
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
import { colourSpecs, cornerOf } from '../sections/shared.js'
import { logoGrounds } from '../sections/logo-colour.js'

const W = 1280
const H = 905
const LEFT = 44.5
const RIGHT = 1235
const FIGURE = 448
const HEAD = 43
const RAIL = 70
const NAME = 94
const UNDER = 129
const TOP = 215
const FOOT = 831
const TAIL = 861
const WORDS = 352
const page = { x: 0, y: 0, width: W, height: H }
const figureBox = { x: FIGURE, y: TOP, width: RIGHT - FIGURE, height: FOOT - TOP }
const fullBox = { x: LEFT, y: TOP, width: RIGHT - LEFT, height: FOOT - TOP }

const hair = (k) => ({ stroke: k.ink, width: 0.9 })
/** A second colour for labels: the first other hue of the palette that reads on the ground. */
const signal = (k, least = 4.5) => k.book.palette.find((entry) => entry.chroma > 0.3 && entry.hex !== k.c('primary').toUpperCase() && entry.hex !== k.ground.toUpperCase() && k.contrast(entry.hex, k.ground) >= least)?.hex ?? k.ink
/** Black or the darkest brand colour, when it can be read at heading size. */
const shadeOn = (k) => [k.c('ink'), k.ink].find((hex) => k.contrast(hex, k.ground) >= 3)
const leadOn = (k) => (k.contrast(k.c('primary'), k.ground) >= 3 ? 'primary' : k.ink)
const pale = (k) => (k.contrast(k.ground, '#000000') > 10 ? k.mix(k.ground, '#000000', 0.05) : k.mix(k.ground, '#FFFFFF', 0.08))

const furniture = (k, { book, number, chapter, section, contents }) => {
  const title = k.text(book.title, LEFT, 32, { size: k.s.label, font: 'strong', maxWidth: 420 })
  k.text(book.edition, title.x + title.width + 5, 32, { size: k.s.label, maxWidth: 300 })
  k.text(String(number), RIGHT, 32, { size: k.s.label, anchor: 'end' })
  for (const y of [HEAD, UNDER, TAIL]) k.rule(LEFT, y, RIGHT, y, hair(k))
  k.text(book.name, LEFT, 878, { size: k.s.label, font: 'strong', colour: k.contrast(k.c('primary'), k.ground) >= 4.5 ? 'primary' : k.ink, maxWidth: 600 })
  const size = k.s.heading
  let x = LEFT
  for (const entry of contents) {
    const here = entry.id === chapter?.id
    const numeral = k.text(String(entry.number), x, RAIL, { size, font: 'strong', colour: here ? leadOn(k) : k.mix(k.ground, k.ink, 0.17), decor: !here })
    if (here && section) k.text(section.number, x, NAME, { size, font: 'strong', colour: shadeOn(k) })
    x += numeral.width + size * 0.2
  }
  if (chapter) k.text(chapter.label, FIGURE, RAIL, { size, font: 'strong', colour: leadOn(k), maxWidth: RIGHT - FIGURE })
  if (section) k.text(section.title, FIGURE, NAME, { size, font: 'strong', colour: shadeOn(k), maxWidth: RIGHT - FIGURE })
}

/** The symbol very large and close to its ground in tone. */
const watermark = (k, box, at) => {
  const light = k.contrast(k.c('reverse'), '#000000') > 10
  if (light) k.group({ blend: 'multiply', opacity: 0.22 }, (tint) => tint.group({ clip: box }, (inner) => inner.on('reverse').symbol(at)))
  else k.group({ clip: box }, (inner) => inner.symbol(at, { opacity: 0.1 }))
}

const sheet = (k, at) => {
  k.rect(at.x + 3, at.y + 4, at.width, at.height, { fill: '#000000', opacity: 0.16 })
  return k.panel(at, 'reverse', { radius: 0 })
}
const chip = (k, x, y, width, height) => k.rect(x, y, width, height, { fill: k.mix(k.ground, k.ink, 0.2) })
const under = (k, value, cell, y, height = 44) => k.para(value, cell.x, y, cell.width, { size: k.s.lead, font: 'strong', anchor: 'middle', line: 1.15, maxHeight: height })

const statement = (k, value, box) => k.para(value, box.x, box.y, box.width, { size: 36, font: 'strong', line: 1.22, gap: 0.5, min: 20, maxHeight: box.height })

const own = {
  introduction: {
    'index-rail-statement': { label: 'One bold statement', draw: (k, box, book) => { statement(k, book.about.purpose, box) } }
  },
  strategy: {
    'index-rail-answers': { label: 'Labelled bold answers', capacity: 4, draw: (k, box, book, { items }) => {
      let y = box.y
      for (const item of items) {
        k.text(item.title, box.x, y + 18, { size: 26, font: 'strong', colour: signal(k, 3) })
        y = k.para(item.text, box.x, y + 30, box.width, { size: 26, font: 'strong', line: 1.24, min: 17, maxHeight: box.height / items.length - 52 }).bottom + 22
      }
    } }
  },
  personality: {
    'index-rail-traits': { label: 'A column of traits', capacity: 7, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 92)
      items.forEach((item, index) => {
        const y = box.y + index * each
        k.text(item.title, box.x, y + 22, { size: 30, font: 'strong', maxWidth: box.width })
        if (item.text) k.para(item.text, box.x, y + 36, box.width * 0.8, { size: k.s.lead, line: 1.35, maxHeight: each - 42 })
      })
    } }
  },
  values: {
    'index-rail-columns': { label: 'Two columns of values', capacity: 8, draw: (k, box, book, { items }) => {
      const half = Math.ceil(items.length / 2)
      const w = (box.width - 32) / 2
      items.forEach((item, index) => {
        const each = Math.min(box.height / half, 170)
        const [x, y] = [box.x + Math.floor(index / half) * (w + 32), box.y + (index % half) * each]
        k.text(item.title, x, y + 17, { size: k.s.heading, font: 'strong', maxWidth: w })
        k.para(item.text, x, y + 27, w, { size: 20, line: 1.3, maxHeight: each - 40 })
      })
    } }
  },
  logo: {
    'index-rail-framed': { label: 'In two hairline frames', draw: (k, box, book) => {
      const { ratio } = book.guidance.clearSpace
      const { logo } = book
      const scale = Math.min(box.width * 0.78 / (logo.width + 2 * ratio * logo.height), box.height * 0.66 / (logo.height * (1 + 2 * ratio)))
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const at = { x: box.x + (box.width - w) / 2, y: box.y + m, width: w, height: h }
      k.rect(at.x - m, box.y, w + 2 * m, h + 2 * m, hair(k))
      k.rect(at.x, at.y, w, h, hair(k))
      k.logo(at)
      const x = at.x + w / 2
      const label = `${Math.round(ratio * 100)}% of height`
      const gap = m > 46 ? 11 : 0
      if (gap) k.text(label, x, box.y + m / 2 + 4, { size: k.s.small, anchor: 'middle' })
      else k.text(label, x + 12, box.y + m / 2 + 4, { size: k.s.small })
      for (const [end, turn] of [[box.y, 1], [at.y, -1]]) {
        k.rule(x, end, x, box.y + m / 2 - gap * turn, hair(k))
        k.path(`M${x - 4} ${end + 5 * turn}L${x} ${end}L${x + 4} ${end + 5 * turn}`, hair(k))
      }
    } }
  },
  symbol: {
    'index-rail-tall': { label: 'As tall as the page allows', draw: (k, box) => { k.symbol({ x: box.x, y: box.y - 40, width: box.width, height: box.height + 40 }) } }
  },
  versions: {
    'index-rail-frames': { label: 'Ruled entries with framed logos', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: 2, gap: 23, rowGap: 24 }).forEach((cell, index) => {
        k.rule(cell.x, cell.y, cell.x + cell.width, cell.y, hair(k))
        k.text(items[index].label, cell.x, cell.y + 26, { size: k.s.lead, font: 'strong', maxWidth: cell.width })
        const frame = { x: cell.x, y: cell.y + 42, width: Math.min(cell.width, 270), height: Math.min(cell.height - 46, 166) }
        k.rect(frame.x, frame.y, frame.width, frame.height, hair(k))
        k.logo({ x: frame.x + frame.width * 0.16, y: frame.y + frame.height * 0.2, width: frame.width * 0.68, height: frame.height * 0.6 }, { logo: items[index] })
      })
    } }
  },
  'logo-colour': {
    'index-rail-quarters': { label: 'Four grounds, edge to edge', draw: (k, box, book) => {
      const grounds = logoGrounds(book, 5).filter((entry) => entry.hex !== k.ground.toUpperCase()).slice(0, 3)
      const own = book.palette.find((entry) => entry.hex === k.ground.toUpperCase())
      const all = [...grounds, ...(own ? [own] : [])]
      cells(box, all.length, { columns: all.length > 1 ? 2 : 1, gap: 0 }).forEach((cell, index) => k.panel(cell, all[index].hex, { radius: 0 }).logo({ x: cell.x + cell.width * 0.12, y: cell.y + cell.height * 0.22, width: cell.width * 0.76, height: cell.height * 0.54 }))
    } }
  },
  'clear-space': {
    'index-rail-margin': { label: 'Frame and margin', draw: (k, box, book, more) => own.logo['index-rail-framed'].draw(k, box, book, more) }
  },
  'minimum-size': {
    'index-rail-smallest': { label: 'Between two rules, at true size', capacity: 5, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 190)
      items.forEach((item, index) => {
        const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo || entry.options.layout === item.logo) ?? book.logo
        const symbol = item.logo === 'symbol' && book.symbol
        const shape = symbol ? { width: symbol.viewBox[2], height: symbol.viewBox[3] } : logo
        const least = item.mm ? item.mm * 96 / 25.4 : item.px
        const scale = Math.min(least / (item.by === 'height' ? shape.height : shape.width), 260 / shape.width, (each - 60) / shape.height)
        const y = box.y + index * each
        const at = { x: box.x, y: y + 28, width: shape.width * scale + 0.01, height: shape.height * scale + 0.01 }
        k.text(item.label, box.x, y + 14, { size: k.s.lead, font: 'strong', maxWidth: 420 })
        for (const edge of [at.y - 3, at.y + at.height + 3]) k.rule(box.x, edge, box.x + 440, edge, hair(k))
        if (symbol) k.symbol(at)
        else k.logo(at, { logo })
        k.text([item.mm && `${item.mm} mm`, item.px && `${item.px} px`].filter(Boolean).join(' or ') + (item.by === 'height' ? ' high' : ' wide'), box.x + 440, at.y + at.height / 2 + 4, { size: k.s.small, anchor: 'end' })
      })
    } }
  },
  placement: {
    'index-rail-sheets': { label: 'White sheets with measures', draw: (k, box, book) => {
      const grids = book.guidance.grids.items.slice(0, 2)
      const gap = 60
      const scale = Math.min((box.width - 90 - gap * (grids.length - 1)) / grids.reduce((sum, grid) => sum + grid.width, 0), (box.height - 48) / Math.max(...grids.map((grid) => grid.height)))
      let x = box.x + (box.width - grids.reduce((sum, grid) => sum + grid.width * scale, gap * (grids.length - 1))) / 2
      for (const grid of grids) {
        const at = { x, y: box.y + 28, width: grid.width * scale, height: grid.height * scale }
        k.text(grid.label, at.x, box.y + 14, { size: k.s.lead, font: 'strong', maxWidth: at.width })
        const p = sheet(k, at)
        const m = grid.margin * scale
        const live = { x: at.x + m, y: at.y + m, width: at.width - 2 * m, height: at.height - 2 * m }
        const short = Math.min(at.width, at.height)
        const size = p.logoSize({ width: live.width * 0.6, height: short * 0.15 })
        const spot = cornerOf(live, grid.logo ?? book.guidance.placement.positions[0], size.width, size.height)
        p.logo({ ...spot, ...size })
        const away = spot.x + size.width / 2 < at.x + at.width / 2
        const edge = away ? at.x + at.width - 26 : at.x + 26
        for (const y of [spot.y, spot.y + size.height]) p.rule(Math.min(spot.x, edge), y, Math.max(spot.x + size.width, edge), y, hair(p))
        p.text(`${Math.round(size.height / short * 100)}%`, edge - (away ? 12 : -12), spot.y + size.height / 2 + 4, { size: k.s.small, anchor: away ? 'end' : 'start' })
        p.rule(edge, spot.y, edge, spot.y + size.height, hair(p))
        const foot = spot.y > at.y + at.height / 2 ? at.y + 28 : at.y + at.height - 28
        p.rule(at.x, foot, at.x + at.width / 2 - 26, foot, hair(p))
        p.rule(at.x + at.width / 2 + 26, foot, at.x + at.width, foot, hair(p))
        p.text('100%', at.x + at.width / 2, foot + 4, { size: k.s.small, anchor: 'middle' })
        x += at.width + gap
      }
    } }
  },
  partners: {
    'index-rail-standing': { label: 'Leading, joint and supporting', draw: (k, box) => {
      const gap = 80
      const w = Math.min((box.width - 2 * gap) / 3, (box.height - 40) / 1.414)
      const spread = (box.width - 3 * w) / 2
      ;['As the lead', 'As an equal', 'In support'].forEach((label, index) => {
        const at = { x: box.x + index * (w + spread), y: box.y, width: w, height: Math.min(w * 1.414, box.height - 40) }
        const p = sheet(k, at)
        const m = w * 0.06
        const [cw, ch] = [w * 0.29, w * 0.145]
        const foot = at.y + at.height - m - w * 0.1
        if (index < 2) p.logo({ x: at.x + m, y: at.y + m, width: cw, height: ch }, { align: 'start', valign: 'top' })
        if (index) chip(p, index === 1 ? at.x + 2 * m + cw : at.x + m, at.y + m, cw, ch)
        if (index === 2) p.logo({ x: at.x + m, y: foot, width: w * 0.19, height: w * 0.1 }, { align: 'start' })
        else chip(p, at.x + m, foot, w * 0.19, w * 0.1)
        chip(p, at.x + m * 1.7 + w * 0.19, foot, w * 0.19, w * 0.1)
        under(k, label, at, at.y + at.height + 18, 22)
      })
    } }
  },
  misuse: {
    'index-rail-struck': { label: 'Struck through, two to a row', capacity: 6, draw: (k, box, book, { items }) => {
      const rows = Math.ceil(items.length / 2)
      const each = Math.min(box.height / rows, 206)
      const w = (box.width - 46) / 2
      const scale = Math.min((each - 62) / MISUSE_TILE.height, w * 0.8 / MISUSE_TILE.width)
      items.forEach((item, index) => {
        const cell = { x: box.x + (index % 2) * (w + 46), width: w }
        const y = box.y + Math.floor(index / 2) * each
        const tile = misuseArt(k.ctx, item.id, { prefix: k.uid('fault') })
        if (tile) k.group({ x: cell.x + (w - MISUSE_TILE.width * scale) / 2, y, scale }, (inner) => inner.raw(tile.art))
        k.rule(cell.x + 8, y + MISUSE_TILE.height * scale + 2, cell.x + w - 8, y - 2, hair(k))
        under(k, (MISUSE_SENTENCES[item.id] ?? item.label).replace(/^Don’t/, 'Do not').replace(/\.$/, ''), cell, y + MISUSE_TILE.height * scale + 14)
      })
    } }
  },
  files: {
    'index-rail-entries': { label: 'Ruled entries, two to a row', capacity: 4, draw: (k, box, book, { items }) => {
      cells(box, Math.max(items.length, 3), { columns: 2, gap: 23, rowGap: 22 }).slice(0, items.length).forEach((cell, index) => {
        const item = items[index]
        k.rule(cell.x, cell.y, cell.x + cell.width, cell.y, hair(k))
        k.text(item.label, cell.x, cell.y + 26, { size: k.s.lead, font: 'strong', maxWidth: cell.width })
        k.para([`Supplied as ${item.formats.join(', ')}.`, item.use], cell.x, cell.y + 37, cell.width, { gap: 0, line: 1.38, maxHeight: 74 })
        const frame = { x: cell.x, y: cell.y + 121, width: Math.min(cell.width, 240), height: Math.min(cell.height - 122, 158) }
        const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo || entry.options.layout === item.logo) ?? book.logo
        const ground = book.brand.colourways?.[item.paint]?.ground
        const p = ground ? k.panel(frame, ground, { radius: 0 }) : k
        if (p.ground === k.ground) k.rect(frame.x, frame.y, frame.width, frame.height, hair(k))
        const at = { x: frame.x + frame.width * 0.14, y: frame.y + frame.height * 0.2, width: frame.width * 0.72, height: frame.height * 0.6 }
        if (item.logo === 'symbol') p.symbol(at, { paint: item.paint })
        else p.logo(at, { logo, paint: item.paint })
      })
    } }
  },
  palette: {
    'index-rail-tiles': { label: 'Tiles, edge to edge', capacity: 9, draw: (k, box, book, { items }) => {
      const columns = Math.min(3, items.length)
      cells(box, items.length, { columns, gap: 0 }).forEach((cell, index) => {
        const p = k.panel(cell, items[index].hex, { radius: 0 })
        const name = p.para(items[index].name, cell.x + 12, cell.y + 12, cell.width - 20, { size: 21, font: 'strong', line: 1.1, maxHeight: 46 })
        p.para(colourSpecs(items[index]).map(([key, value]) => `**${key.toUpperCase()}** ${value}`), cell.x + 12, name.bottom + 8, cell.width - 20, { size: 15, gap: 0, line: 1.38, maxHeight: cell.height - name.height - 30 })
      })
    } }
  },
  pairs: {
    'index-rail-lists': { label: 'Text colours named on each ground', capacity: 9, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: Math.min(3, items.length), gap: 0 }).forEach((cell, index) => {
        const p = k.panel(cell, items[index].ground, { radius: 0 })
        const step = Math.min(25, (cell.height - 24) / (items[index].texts.length + 1))
        const large = items[index].texts.filter((entry) => entry.ratio >= 3)
        const small = large.filter((entry) => entry.ratio >= 4.5)
        large.forEach((entry, row) => p.text(entry.textName, cell.x + 12, cell.y + 28 + row * step, { size: 24, font: 'strong', colour: entry.text, maxWidth: cell.width - 20, min: 24 * 0.6, decor: entry.ratio < 4.5 }))
        const top = cell.y + 28 + large.length * step + 6
        if (small.length) p.para(`Small text: ${small.map((entry) => entry.textName).join(', ')}`, cell.x + 12, top, cell.width - 24, { size: k.s.small, line: 1.3, maxHeight: cell.y + cell.height - top - 8 })
      })
    } }
  },
  typefaces: {
    'index-rail-family': { label: 'A bold statement over the weights', capacity: 1, draw: (k, box, book, { items: [face] }) => {
      const tone = leadOn(k)
      const heavy = face.weights.at(-1).role
      const said = k.para(face.note ?? `${face.family} is used for everything we write.`, box.x, box.y, box.width, { size: 36, font: heavy, bold: heavy, colour: tone, line: 1.14, min: 22, maxHeight: box.height * 0.56 })
      const top = Math.max(said.bottom + 44, box.y + box.height * 0.5)
      const half = Math.max(4, Math.ceil(face.weights.length / 2))
      const step = Math.min(42, (box.y + box.height - top) / half)
      face.weights.forEach((weight, index) => k.text(weight.name, box.x + Math.floor(index / half) * 300, top + (index % half + 0.8) * step, { size: step * 0.85, font: weight.role, colour: tone, maxWidth: 280 }))
    } }
  },
  device: {
    'index-rail-watermarks': { label: 'The symbol as a watermark', draw: (k, box, book) => {
      cells(box, 2, { columns: 2, gap: 0 }).forEach((cell, index) => {
        const p = k.panel(cell, index ? 'light' : 'primary', { radius: 0 })
        if (book.patterns.length) p.pattern(cell, { index, radius: 0 })
        else watermark(p, cell, { x: cell.x - cell.width * 0.1, y: cell.y - cell.height * 0.04, width: cell.width * 1.5, height: cell.height * 1.2 })
      })
    } }
  },
  applications: {
    'index-rail-pieces': { label: 'Sheets with a name below', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length > 4 ? 3 : Math.min(2, items.length), gap: 46, rowGap: 14 }).forEach((cell, index) => {
        const spec = items[index]
        const scale = Math.min(cell.width / spec.width, (cell.height - 44) / spec.height)
        const at = { x: cell.x + (cell.width - spec.width * scale) / 2, y: cell.y, width: spec.width * scale, height: spec.height * scale }
        sheet(k, at)
        k.nested(`templates/${spec.id}`, at, { frame: false })
        under(k, spec.label ?? spec.id, cell, at.y + at.height + 16, 24)
      })
    } }
  }
}

// Chapters whose pages say who the brand is, and sections that show white sheets.
const FLOODED = new Set(['brand', 'voice'])
const GREY = new Set(['placement', 'partners', 'grid', 'applications', 'in-use'])
const WIDE = new Set(['index-rail-standing', 'index-rail-entries'])

const PLAIN = { font: 'light', line: 1.42, gap: 0.55 }

const words = (k, section) => {
  const text = k.para(section.text, LEFT, TOP - 3, WORDS, { ...PLAIN, maxHeight: section.notes.length ? (FOOT - TOP) * 0.62 : FOOT - TOP })
  if (section.notes.length) k.para(section.notes, LEFT, text.height ? text.bottom + 24 : TOP - 3, WORDS, { ...PLAIN, maxHeight: FOOT - text.bottom - 24 })
}

/** Words above a figure that needs the whole width: the text in the first column, rules in the second. */
const wordsAbove = (k, section) => {
  const said = [
    section.text.length && k.para(section.text, LEFT, TOP - 40, section.notes.length ? WORDS : 760, { ...PLAIN, maxHeight: 120 }),
    section.notes.length && k.para(section.notes, FIGURE, TOP - 40, RIGHT - FIGURE, { ...PLAIN, gap: 0.2, maxHeight: 120 })
  ].filter(Boolean)
  return Math.max(TOP, ...said.map((block) => block.bottom + 26))
}

export default {
  id: 'index-rail',
  label: 'Index rail',
  description: 'A rail of chapter numbers under a ruled head with the current one lit, words at the left, and drawings butted edge to edge at the right.',
  width: W,
  height: H,
  theme: { sizes: { cover: 113, title: 36, heading: 24, lead: 17, body: 16.5, small: 13, label: 11 }, radius: 0, faces: { strong: ['bold', 'semibold', 'medium'], title: ['bold', 'semibold', 'heading'], heading: ['bold', 'semibold', 'heading'] } },
  figures: { introduction: 'index-rail-statement', strategy: 'index-rail-answers', personality: 'index-rail-traits', values: 'index-rail-columns', logo: 'index-rail-framed', symbol: 'index-rail-tall', versions: 'index-rail-frames', 'logo-colour': 'index-rail-quarters', 'clear-space': 'index-rail-margin', 'minimum-size': 'index-rail-smallest', placement: 'index-rail-sheets', partners: 'index-rail-standing', misuse: 'index-rail-struck', files: 'index-rail-entries', palette: 'index-rail-tiles', pairs: 'index-rail-lists', typefaces: 'index-rail-family', device: 'index-rail-watermarks', applications: 'index-rail-pieces' },
  own,

  cover: (k, { book }) => {
    const p = k.panel(page, 'primary', { radius: 0 })
    watermark(p, page, { x: -170, y: -60, width: 920, height: 1100 })
    p.logo({ x: 54, y: 54, width: 420, height: 135 }, { align: 'start', valign: 'top' })
    const title = p.para(book.title, 57, 344, W - 114, { size: k.s.cover, font: 'strong', colour: shadeOn(p), line: 1, min: 60, maxHeight: 230 })
    p.text([book.edition, book.date].filter(Boolean).join(', '), 60, title.bottom + 42, { size: k.s.heading, font: 'strong', colour: signal(p, 3), maxWidth: 800 })
    if (book.about.contact.url) p.text(book.about.contact.url.replace(/^https?:\/\/(www\.)?|\/$/g, ''), 57, 861, { size: k.s.heading, font: 'strong', colour: signal(p, 3), maxWidth: 800 })
  },

  contents: (k, spread) => {
    furniture(k, spread)
    k.text('Contents', FIGURE, RAIL, { size: k.s.heading, font: 'strong', colour: leadOn(k) })
    const { contents } = spread
    const columns = 3
    const w = (RIGHT - LEFT) / columns
    const total = contents.reduce((sum, chapter) => sum + chapter.sections.length + 2.2, 0)
    const step = Math.min(24, (FOOT - 172) / (total / columns + 6))
    let [column, y] = [0, 172]
    for (const chapter of contents) {
      if (y > 172 && y + (chapter.sections.length / 2 + 1.1) * step > 172 + total * step / columns && column < columns - 1) [column, y] = [column + 1, 172]
      const x = LEFT + column * w
      k.text(`${chapter.number}  ${chapter.label}`, x, y + step * 0.7, { size: k.s.lead, font: 'strong', colour: k.accentOn(4.5), maxWidth: w - 40 })
      chapter.sections.forEach((section, index) => {
        const at = y + (index + 1.75) * step
        const size = Math.min(k.s.body, step * 0.72)
        k.text(section.number, x, at, { size, font: 'light' })
        k.text(section.title, x + 42, at, { size, font: 'light', maxWidth: w - 100 })
        k.text(String(section.page), x + w - 34, at, { size, font: 'light', anchor: 'end' })
      })
      y += (chapter.sections.length + 2.2) * step
    }
  },

  chapter: (k, spread) => {
    const p = k.panel(page, 'primary', { radius: 0 })
    furniture(p, spread)
    const { sections } = spread.chapter
    const step = Math.min(46, (FOOT - TOP) / sections.length)
    sections.forEach((section, index) => p.text(section.title, FIGURE, TOP + 22 + index * step, { size: step * 0.78, font: 'strong', maxWidth: RIGHT - FIGURE }))
  },

  section: (k, spread) => {
    const { section, chapter, figure } = spread
    const flooded = FLOODED.has(chapter.id)
    const p = flooded ? k.panel(page, 'primary', { radius: 0 }) : GREY.has(section.id) ? k.panel(page, pale(k), { radius: 0 }) : k
    furniture(p, spread)
    if (WIDE.has(section.figureId)) {
      const top = wordsAbove(p, section)
      figure({ ...fullBox, y: top, height: FOOT - top }, { k: p })
      return
    }
    words(p, section)
    figure(figureBox, { k: p })
  },

  closing: (k, { book }) => {
    const p = k.panel(page, 'primary', { radius: 0 })
    watermark(p, page, { x: 560, y: -60, width: 920, height: 1100 })
    p.logo({ x: 54, y: 54, width: 420, height: 135 }, { align: 'start', valign: 'top' })
    const { email, url } = book.about.contact
    ;[email, url?.replace(/^https?:\/\/(www\.)?|\/$/g, '')].filter(Boolean).forEach((value, index, all) => p.text(value, 57, 861 - (all.length - 1 - index) * 32, { size: k.s.heading, font: 'strong', colour: signal(p, 3), maxWidth: 800 }))
  }
}
