// A bound book laid open: every page is a spread, with the drawing on the left leaf and a few quiet
// words on the right. Each leaf has the same three columns, headed by a running line and its own page
// number, and everything hangs from one line a fifth of the way down.
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
import { colourSpecs, cornerOf } from '../sections/shared.js'
import { logoGrounds } from '../sections/logo-colour.js'

const W = 1280
const H = 905
const FOLD = W / 2
const LEFT = 45
const RIGHT = 716
const LEAF = 519
const COLUMN = 163
const PITCH = 178
const TOP = 187
const FOOT = 860
const PX_PER_MM = 96 / 25.4
const leaf = (x) => ({ x, y: TOP, width: LEAF, height: FOOT - TOP })
const leftPage = { x: 0, y: 0, width: FOLD, height: H }
const spreadPage = { x: 0, y: 0, width: W, height: H }

/** The palette's second hue, in the step nearest to it that can be read when small. */
const trimOf = (k, least = 4.6) => {
  const lead = k.c('primary').toUpperCase()
  const second = k.book.palette.find((entry) => entry.chroma > 0.12 && entry.hex !== lead && entry.hex !== k.ground.toUpperCase())
  if (!second) return k.muted
  const steps = [{ hex: second.hex, stop: 500 }, ...k.shades(second.hex)].sort((a, b) => Math.abs(a.stop - 500) - Math.abs(b.stop - 500))
  return steps.find((step) => k.contrast(step.hex, k.ground) >= least)?.hex ?? k.muted
}
const hairline = (k) => k.mix(trimOf(k), k.ground, 0.45)

// The cover is one leaf and each spread after it is two, so printed page numbers run ahead of the file's.
const folioOf = (number) => (number - 1) * 2
const lastFolio = (page) => (page.total - 1) * 2

const runningLine = (k, page, x, folio) => {
  const colour = trimOf(k)
  const heads = [page.book.title, page.chapter?.label, page.section && `${page.section.number.split('.').at(-1)}. ${page.section.label}`]
  heads.forEach((value, index) => { if (value) k.para(value, x + index * PITCH, 22, index === 2 ? 112 : COLUMN - 8, { size: k.s.label, font: index ? 'body' : 'strong', colour, line: 1.2, maxHeight: 26, min: 7 }) })
  k.text(`${folio} / ${lastFolio(page)}`, x + LEAF, 22 + k.s.label * 0.8, { size: k.s.label, colour, anchor: 'end', maxWidth: 54 })
}

/** The shadow where the leaves meet. */
const fold = (k, sides = ['left', 'right']) => {
  for (const side of sides) {
    const id = k.uid('fold')
    const [x, from, to] = side === 'left' ? [FOLD - 36, 0, 0.15] : [FOLD, 0.15, 0]
    k.raw(`<defs><linearGradient id="${id}"><stop offset="0" stop-color="#000000" stop-opacity="${from}"/><stop offset="1" stop-color="#000000" stop-opacity="${to}"/></linearGradient></defs><rect x="${x}" y="0" width="36" height="${H}" fill="url(#${id})"/>`)
  }
}

/** A measured line with small end marks, labelled beside or below. */
const measured = (k, x1, y1, x2, y2, label) => {
  const colour = trimOf(k)
  const across = y1 === y2
  k.rule(x1, y1, x2, y2, { stroke: colour, width: 0.8 })
  for (const [x, y] of [[x1, y1], [x2, y2]]) across ? k.rule(x, y - 4, x, y + 4, { stroke: colour, width: 0.8 }) : k.rule(x - 4, y, x + 4, y, { stroke: colour, width: 0.8 })
  if (across) k.text(label, (x1 + x2) / 2, y1 + 15, { size: k.s.label, colour, anchor: 'middle' })
  else k.text(label, x1 + 9, (y1 + y2) / 2 + 3.5, { size: k.s.label, colour })
}

/** A ten by ten lattice whose inner eight squares hold the drawing; returns that inner box. */
const lattice = (k, box, { heavy = 1.1, light = 0.35 } = {}) => {
  const side = Math.min(box.width, box.height)
  const step = side / 10
  for (let i = 0; i <= 10; i++) {
    const width = i === 1 || i === 9 ? heavy : light
    k.rule(box.x + i * step, box.y, box.x + i * step, box.y + side, { stroke: k.muted, width })
    k.rule(box.x, box.y + i * step, box.x + side, box.y + i * step, { stroke: k.muted, width })
  }
  return { x: box.x + step, y: box.y + step, width: side - 2 * step, height: side - 2 * step }
}

const drawIcon = (k, book, icon, box) => {
  const size = icon.size ?? book.brand.icons.size ?? 64
  k.raw(`<g color="${k.accentOn(4.5)}">`)
  k.nested(`icons/${icon.id}`, box, { width: size, height: size, frame: false })
  k.raw('</g>')
}

/** A page outline with its name in the corner. */
const outlined = (k, box, spec, scale) => {
  const sheet = { x: box.x, y: box.y, width: spec.width * scale, height: spec.height * scale }
  k.rect(sheet.x, sheet.y, sheet.width, sheet.height, { stroke: hairline(k), width: 0.8 })
  return sheet
}

const own = {
  logo: {
    'folio-hung': { label: 'Hung from the top line', draw: (k, box) => { k.logo({ ...box, width: box.width * 0.66, height: box.height * 0.5 }, { align: 'start', valign: 'top' }) } }
  },
  versions: {
    'folio-columns': { label: 'Named, three to a row', capacity: 12, draw: (k, box, book, { items }) => {
      const across = items.length < 3 ? items.length : 3
      const rows = Math.ceil(items.length / across)
      const each = Math.min(box.height / rows, 168)
      items.forEach((logo, index) => {
        const x = box.x + (index % across) * PITCH * (across < 3 ? 1.5 : 1)
        const y = box.y + Math.floor(index / across) * each
        const name = k.para(logo.label.replace(/^\w/, (letter) => letter.toUpperCase()), x, y, COLUMN - 10, { size: k.s.small, font: 'strong', line: 1.25, maxHeight: 30 })
        k.logo({ x, y: Math.max(name.bottom + 14, y + 34), width: across < 3 ? 210 : 128, height: each - 84 }, { logo, align: 'start', valign: 'top' })
      })
    } }
  },
  construction: {
    'folio-tracing': { label: 'Traced on a square lattice', draw: (k, box) => {
      const inner = lattice(k, { ...box, height: box.height - 36 }, { heavy: 0.35 })
      const at = k.symbol(inner, { opacity: 0.5 })
      const r = at.width * 0.13
      const colour = trimOf(k)
      k.circle(at.x + r, at.y + r, r * 1.3, { stroke: colour })
      measured(k, at.x, inner.y + inner.height * 1.125 + 14, at.x + at.width, inner.y + inner.height * 1.125 + 14, 'x')
    } }
  },
  symbol: {
    'folio-lattice': { label: 'On a square lattice', draw: (k, box) => { k.symbol(lattice(k, box)) } }
  },
  'logo-colour': {
    'folio-plates': { label: 'Stacked plates', draw: (k, box, book) => {
      const grounds = logoGrounds(book, 3)
      cells(box, grounds.length, { columns: 1, gap: 0 }).forEach((cell, index) => {
        const p = k.panel(cell, grounds[index].hex, { radius: 0 })
        p.logo({ x: cell.x + LEFT, y: cell.y + cell.height * 0.36, width: LEAF * 0.5, height: cell.height * 0.36 }, { align: 'start' })
        p.text(grounds[index].name, cell.x + LEFT + 2 * PITCH, cell.y + cell.height * 0.54 + 4, { size: k.s.small, maxWidth: COLUMN })
      })
    } }
  },
  'clear-space': {
    'folio-halves': { label: 'Hairline margin and measures', draw: (k, box, book) => {
      const { ratio, measure } = book.guidance.clearSpace
      const { logo } = book
      const scale = Math.min((box.width - 70) / (logo.width + 2 * ratio * logo.height), box.height * 0.55 / (logo.height * (1 + 2 * ratio)), 300 / logo.width)
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const [x, y] = [box.x + m, box.y + m]
      const line = { stroke: hairline(k), width: 0.8 }
      k.rect(box.x, box.y, w + 2 * m, h + 2 * m, line)
      k.rect(box.x, box.y, m, m, line)
      k.rect(x + w, y + h, m, m, line)
      for (const [from, to] of [[y, y], [y + h, y + h]]) k.rule(x + w, from, x + w + m + 26, to, { ...line, dash: '3 3' })
      for (const at of [x, x + w]) k.rule(at, y + h, at, y + h + m + 26, { ...line, dash: '3 3' })
      k.logo({ x, y, width: w, height: h })
      measured(k, x + w + m + 26, y, x + w + m + 26, y + h, 'x')
      measured(k, x, y + h + m + 26, x + w, y + h + m + 26, 'y')
      k.para(`Margin: ${measure}`, box.x, y + h + m + 78, LEAF, { size: k.s.small, colour: trimOf(k), maxHeight: 60 })
    } }
  },
  'minimum-size': {
    'folio-descending': { label: 'Stepping down to the smallest', capacity: 1, draw: (k, box, book, { items: [item] }) => {
      const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo || entry.options.layout === item.logo) ?? book.logo
      const shape = item.logo === 'symbol' && book.symbol ? { width: book.symbol.viewBox[2], height: book.symbol.viewBox[3] } : logo
      const least = item.mm ? item.mm * PX_PER_MM : item.px
      const unit = item.by === 'height' ? shape.height : shape.width
      const step = Math.min(134, box.height / 5)
      const most = Math.min(LEAF * 0.62 / shape.width, (step - 30) / shape.height)
      const smallest = Math.min(least / unit, most * 0.86)
      const word = item.by === 'height' ? 'high' : 'wide'
      ;[1, 0.8, 0.58, 0.3, 0].forEach((share, index) => {
        const scale = smallest + (most - smallest) * share
        const y = box.y + index * step
        const at = { x: box.x, y, width: shape.width * scale + 0.01, height: shape.height * scale + 0.01 }
        if (shape === logo) k.logo(at, { logo, align: 'start', valign: 'top' })
        else k.symbol(at, { align: 'start', valign: 'top' })
        const size = Math.round(least * scale / smallest / (item.mm ? PX_PER_MM : 1))
        const label = index < 4 ? [`${size} ${item.mm ? 'mm' : 'px'} ${word}`] : [item.mm && `**${item.mm} mm ${word}**`, item.px && `${item.px} px ${word}`].filter(Boolean)
        k.para(index || !item.label ? label : [`**${item.label}**`, ...label], box.x + 2 * PITCH, y, COLUMN, { size: k.s.small, gap: 0.1 })
      })
    } }
  },
  placement: {
    'folio-format': { label: 'One format and its measures', draw: (k, box, book) => {
      const chosen = book.guidance.grids.items.filter((grid) => grid.logo)
      const grids = (chosen.length ? chosen : book.guidance.grids.items).slice(0, 3)
      const place = (grid, area, small) => {
        const scale = Math.min(area.width / grid.width, area.height / grid.height)
        const sheet = outlined(k, area, grid, scale)
        k.text(grid.label, sheet.x + 14, sheet.y + 24, { size: k.s.small, maxWidth: sheet.width - 24 })
        const m = grid.margin * scale
        const live = { x: sheet.x + m, y: sheet.y + m, width: sheet.width - 2 * m, height: sheet.height - 2 * m }
        const wide = Math.sqrt(sheet.width * sheet.height)
        const size = k.logoSize({ width: wide * 0.26, height: wide * 0.09 })
        const positions = grid.logo ? [grid.logo] : book.guidance.placement.positions
        const at = cornerOf(live, positions.find((entry) => !entry.startsWith('top')) ?? positions[0], size.width, size.height)
        const clash = at.y < sheet.y + 34 && at.x < sheet.x + 100
        k.logo(clash ? { ...at, y: at.y + 28 } : at)
        if (small || clash) return
        const [edge, foot] = [sheet.x + sheet.width, sheet.y + sheet.height]
        const base = at.y + at.height
        if (m < 6 || Math.abs(foot - base - m) > 1) return
        k.rule(at.x + at.width, base, edge + 22, base, { stroke: hairline(k), width: 0.8 })
        k.rule(edge, foot, edge + 22, foot, { stroke: hairline(k), width: 0.8 })
        measured(k, edge + 22, base, edge + 22, foot, `${Math.round(grid.margin * 10) / 10} mm`)
      }
      place(grids[0], { ...box, width: LEAF - 70, height: grids.length > 1 ? box.height * 0.62 : box.height * 0.8 })
      grids.slice(1).forEach((grid, index) => place(grid, { x: box.x + index * PITCH * 1.5, y: box.y + box.height * 0.68, width: 240, height: box.height * 0.3 }, true))
    } }
  },
  'app-icon': {
    'folio-stamps': { label: 'Square and round, in three sizes', draw: (k, box, book) => {
      const ground = book.brand.web?.appIcon?.background ?? 'primary'
      ;[163, 96, 48].forEach((side, row) => {
        const y = box.y + [0, 200, 330][row]
        for (const [index, tone] of [ground, 'reverse', 'ink'].entries()) {
          const at = { x: box.x + index * PITCH, y, width: side, height: side }
          k.panel(at, tone, { radius: index === 1 ? side / 2 : side * 0.2 }).symbol({ x: at.x + side * 0.24, y: y + side * 0.24, width: side * 0.52, height: side * 0.52 })
        }
      })
    } }
  },
  misuse: {
    'folio-faults': { label: 'Three to a row', capacity: 12, draw: (k, box, book, { items }) => {
      const scale = COLUMN / MISUSE_TILE.width
      const each = Math.min(box.height / Math.ceil(items.length / 3), 190)
      items.forEach((item, index) => {
        const [x, y] = [box.x + (index % 3) * PITCH, box.y + Math.floor(index / 3) * each]
        const tile = misuseArt(k.ctx, item.id, { prefix: k.uid('fault') })
        if (tile) k.group({ x, y, scale }, (inner) => inner.raw(tile.art))
        k.para(MISUSE_SENTENCES[item.id] ?? `${item.label}.`, x, y + MISUSE_TILE.height * scale + 8, COLUMN, { size: k.s.small, line: 1.3, maxHeight: each - MISUSE_TILE.height * scale - 14 })
      })
    } }
  },
  palette: {
    'folio-flood': { label: 'Flooded leaf, values in columns', capacity: 5, draw: (k, box, book, { items }) => {
      const first = items.length === 1 ? box.height : Math.max(box.height * (0.62 - items.length * 0.05), 380)
      const rest = items.length > 1 ? (box.height - first) / (items.length - 1) : 0
      items.forEach((entry, index) => {
        const y = index ? box.y + first + (index - 1) * rest : box.y
        const p = k.panel({ x: box.x, y, width: box.width, height: index ? rest : first }, entry.hex, { radius: 0 })
        const top = index ? y + Math.min(26, rest * 0.18) : box.y + TOP
        const room = index ? rest - Math.min(36, rest * 0.28) : first - TOP - 20
        const values = Object.fromEntries(colourSpecs(entry))
        const columns = [[`**${entry.name}**`, values.Pantone && `Pantone ${values.Pantone}`, !index && entry.note], ['**CMYK**', values.CMYK], ['**RGB**', values.RGB, `**Hex** ${values.Hex}`]]
        columns.forEach((lines, column) => p.para(lines.filter(Boolean), box.x + LEFT + column * PITCH, top, COLUMN, { size: k.s.small, gap: 0.12, line: 1.35, maxHeight: room }))
      })
    } }
  },
  characters: {
    'folio-alphabet': { label: 'The alphabet, page high', capacity: 1, draw: (k, box, book, { items: [item], part }) => {
      const { name, role } = book.faces.find((face) => face.family === item.family).weights.at(-1)
      const sets = [['ABCDEF', 'GHIJKL', 'MNOPQR', 'STUVW', 'XYZ'], ['abcdefg', 'hijklmn', 'opqrstuv', 'wxyz'], ['01234', '56789', '()?!', '#@&%']]
      const lines = sets[(part - 1) % 3]
      const widest = Math.max(...lines.map((line) => k.measure(line, { font: role, size: 100 })))
      const size = Math.min(124, LEAF / widest * 100, (box.height - 30) / lines.length)
      lines.forEach((line, index) => k.text(line, box.x, box.y + size * 0.74 + index * size * 0.98, { size, font: role, colour: k.accentOn() }))
      k.text(`${item.family} ${name}`, box.x, box.y + size * lines.length + 24, { size: k.s.small, maxWidth: LEAF })
    } }
  },
  weights: {
    'folio-table': { label: 'Every weight, in columns', draw: (k, box, book) => {
      const faces = book.faces.flatMap((face) => face.weights.map((weight) => ({ ...weight, title: `${face.family} ${weight.name}` })))
      const rows = Math.ceil(faces.length / 2)
      const each = Math.min(box.height / rows, 148)
      faces.forEach((face, index) => {
        const x = box.x + (index % 2) * PITCH * 1.5
        const y = box.y + Math.floor(index / 2) * each
        const name = k.text(face.title, x, y + 11, { size: k.s.small, font: face.role, maxWidth: 236 })
        k.rule(x, y + 16, x + name.width, y + 16, { stroke: k.ink, width: 0.7 })
        k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789()?!#@&%'], x, y + 24, 246, { size: 14, font: face.role, gap: 0, line: 1.4, maxHeight: each - 34, min: 7 })
      })
    } }
  },
  grid: {
    'folio-division': { label: 'Divided sheets with measures', capacity: 2, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      const tone = trimOf(k)
      items.forEach((grid, index) => {
        const area = { x: box.x, y: box.y + index * each, width: 2 * PITCH - 40, height: each - 56 }
        const scale = Math.min(area.width / grid.width, area.height / grid.height)
        const sheet = outlined(k, area, grid, scale)
        const [m, g] = [grid.margin * scale, grid.gutter * scale]
        const live = { x: sheet.x + m, y: sheet.y + m, width: sheet.width - 2 * m, height: sheet.height - 2 * m }
        cells(live, grid.columns * grid.rows, { columns: grid.columns, gap: g }).forEach((cell) => k.rect(cell.x, cell.y, cell.width, cell.height, { stroke: tone, width: 0.7 }))
        measured(k, sheet.x, sheet.y + sheet.height + 12, sheet.x + sheet.width, sheet.y + sheet.height + 12, `${grid.width} mm`)
        measured(k, sheet.x + sheet.width + 12, sheet.y, sheet.x + sheet.width + 12, sheet.y + sheet.height, `${grid.height} mm`)
        k.para([`**${grid.label}**`, grid.columns * grid.rows > 1 && `${grid.columns} column${grid.columns > 1 ? 's' : ''}${grid.rows > 1 ? ` by ${grid.rows} rows` : ''}`, `${Math.round(grid.margin * 10) / 10} mm margin`, grid.gutter > 0 && `${grid.gutter} mm gutter`, grid.note].filter(Boolean), box.x + 2 * PITCH + 24, sheet.y, COLUMN - 24, { size: k.s.small, gap: 0.15, maxHeight: each - 30 })
      })
    } }
  },
  device: {
    'folio-bleed': { label: 'Pattern over the whole leaf', draw: (k, box) => k.pattern(box, { radius: 0 }) }
  },
  icons: {
    'folio-tiles': { label: 'Each on its lattice', capacity: 30, draw: (k, box, book, { items }) => {
      const across = items.length > 12 ? 5 : items.length > 4 ? 3 : 2
      const gap = 14
      const side = Math.min((box.width - gap * (across - 1)) / across, box.height / Math.ceil(items.length / across) - 24)
      items.forEach((icon, index) => {
        const at = { x: box.x + (index % across) * (side + gap), y: box.y + Math.floor(index / across) * (side + 24), width: side, height: side }
        drawIcon(k, book, icon, lattice(k, at, { heavy: 0.5, light: 0.16 }))
        k.text(String(icon.title ?? icon.label ?? icon.id).replaceAll('-', ' '), at.x, at.y + side + 12, { size: k.s.label, maxWidth: side, min: 6.5 })
      })
    } }
  },
  photography: {
    'folio-stack': { label: 'Stacked pictures', capacity: 2, draw: (k, box, book, { items, part }) => {
      const each = box.height / 2
      items.forEach((item, index) => {
        const y = box.y + index * each
        const high = each - (item.title ? 74 : 14)
        k.photo({ x: box.x, y, width: LEAF, height: high }, { index: (part - 1) * 2 + index, radius: 0 })
        if (item.title) k.para([`**${item.title}**`, item.text].filter(Boolean), box.x, y + high + 12, LEAF, { size: k.s.small, gap: 0.1, maxHeight: 54 })
      })
    } }
  },
  applications: {
    'folio-measured': { label: 'Outlined pieces with sizes', capacity: 3, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((spec, index) => {
        const room = { x: box.x, y: box.y + index * each, width: 2 * PITCH - 36, height: each - 44 }
        const at = k.nested(`templates/${spec.id}`, room, { align: 'start', frame: false })
        k.rect(at.x, at.y, at.width, at.height, { stroke: hairline(k), width: 0.8 })
        const [wide, high] = (Array.isArray(spec.physical) ? spec.physical : [spec.width, spec.height].map((value) => `${value} ${spec.unit ?? 'px'}`)).map((value) => String(value).replace(/(\d)([a-z])/i, '$1 $2'))
        measured(k, at.x, at.y + at.height + 10, at.x + at.width, at.y + at.height + 10, wide)
        measured(k, at.x + at.width + 12, at.y, at.x + at.width + 12, at.y + at.height, high)
        k.para([`**${spec.label ?? spec.id}**`, spec.description].filter(Boolean), box.x + 2 * PITCH + 34, at.y, COLUMN - 34, { size: k.s.small, maxHeight: each - 30, gap: 0.2 })
      })
    } }
  }
}

// Sections whose words lead: the left leaf is flooded and the right one carries everything.
const SPOKEN = new Set(['introduction', 'strategy', 'personality', 'messages', 'decision', 'legal', 'contact'])
// Sections whose drawing fills the left leaf to its edges.
const BLEED = { palette: (page) => page.items[0].hex, 'logo-colour': (page) => logoGrounds(page.book, 1)[0]?.hex, device: () => null }

const words = (k, section, x) => {
  const title = k.para(section.title, x, TOP, 250, { size: k.s.body, font: 'strong', line: 1.35, maxHeight: 60 })
  k.para(section.text, x, title.bottom + 3, 250, { line: 1.38, gap: 1.3, maxHeight: 430 })
  if (section.notes.length) k.para(section.notes, x + 268, TOP, 250, { colour: k.muted, line: 1.38, gap: 0.8, maxHeight: 430 })
}

export default {
  id: 'folio',
  label: 'Folio',
  description: 'An open book: the drawing on the left leaf, a few quiet words on the right, and flooded spreads between chapters.',
  width: W,
  height: H,
  theme: { sizes: { cover: 48, title: 35, heading: 26, lead: 19, body: 13, small: 12, label: 10 }, radius: 0, faces: { title: ['heading', 'bold', 'display'] } },
  figures: { logo: 'folio-hung', versions: 'folio-columns', construction: 'folio-tracing', symbol: 'folio-lattice', misuse: 'folio-faults', 'logo-colour': 'folio-plates', 'clear-space': 'folio-halves', 'minimum-size': 'folio-descending', placement: 'folio-format', 'app-icon': 'folio-stamps', palette: 'folio-flood', characters: 'folio-alphabet', weights: 'folio-table', grid: 'folio-division', device: 'folio-bleed', icons: 'folio-tiles', photography: 'folio-stack', applications: 'folio-measured' },
  capacity: { pairs: 8, values: 6, products: 8, files: 6, checklist: 9, accessibility: 8, faq: 5, hierarchy: 6, personality: 5 },
  own,

  cover: (k, page) => {
    const p = k.panel(spreadPage, 'primary', { radius: 0 })
    const name = p.para(page.book.name, 77, 88, W - 300, { size: k.s.cover, font: 'strong', colour: trimOf(p, 3), line: 1.05, maxHeight: 110 })
    p.para(page.book.title, 77, name.bottom + 8, W - 300, { size: k.s.cover, line: 1.1, maxHeight: 170 })
    p.text([page.book.edition, page.book.date].filter(Boolean).join(', '), 77, H - 70, { size: k.s.lead, maxWidth: 700 })
  },

  contents: (k, page) => {
    fold(k)
    for (const [x, folio] of [[LEFT, 2], [RIGHT, 3]]) runningLine(k, page, x, folio)
    const rows = cells({ x: 0, y: 0, width: 1, height: 1 }, page.contents.length, { columns: 6 })
    const step = 19
    let y = TOP
    for (let row = 0; row <= rows.at(-1).row; row++) {
      const chapters = page.contents.filter((chapter, index) => rows[index].row === row)
      chapters.forEach((chapter, index) => {
        const x = (index < 3 ? LEFT : RIGHT) + (index % 3) * PITCH
        k.text(chapter.label, x, y, { size: k.s.small, font: 'strong', maxWidth: COLUMN - 8 })
        chapter.sections.forEach((section, line) => {
          const at = y + (line + 1) * step
          k.text(`${line + 1}. ${section.label}`, x, at, { size: k.s.small, maxWidth: COLUMN - 34 })
          k.text(String(folioOf(section.page)), x + COLUMN - 8, at, { size: k.s.small, colour: trimOf(k), anchor: 'end' })
        })
      })
      y += (Math.max(...chapters.map((chapter) => chapter.sections.length)) + 3) * step
    }
  },

  chapter: (k, page) => {
    const p = k.panel(spreadPage, 'primary', { radius: 0 })
    fold(p)
    for (const [x, side] of [[LEFT, 0], [RIGHT, 1]]) runningLine(p, page, x, folioOf(page.number) + side)
    const { sections } = page.chapter
    const step = Math.min(47, (FOOT - TOP) / (sections.length + 1))
    const size = Math.min(k.s.title, step * 0.75)
    const indent = p.measure(sections.length > 9 ? '00. ' : '0. ', { size })
    p.text(page.chapter.label, RIGHT, TOP + size * 0.74, { size, font: 'strong', maxWidth: LEAF })
    sections.forEach((section, index) => {
      const y = TOP + size * 0.74 + (index + 1) * step
      p.text(`${index + 1}.`, RIGHT, y, { size })
      p.text(section.label, RIGHT + indent, y, { size, maxWidth: LEAF - indent })
    })
  },

  section: (k, page) => {
    const { section } = page
    const folio = folioOf(page.number)
    if (SPOKEN.has(section.id)) {
      const p = k.panel(leftPage, 'primary', { radius: 0 })
      fold(p, ['left'])
      runningLine(p, page, LEFT, folio)
      runningLine(k, page, RIGHT, folio + 1)
      const title = k.para(section.title, RIGHT, TOP - 6, LEAF, { size: k.s.title, line: 1.2, maxHeight: 130 })
      const text = k.para(section.text, RIGHT, title.bottom + 18, 340, { line: 1.38, maxHeight: 130 })
      const top = Math.max(title.bottom, text.bottom) + 40
      const notes = section.notes.length ? k.para(section.notes, RIGHT, FOOT - 60, LEAF, { size: k.s.small, colour: k.muted, maxHeight: 60 }) : { height: 0 }
      page.figure({ x: RIGHT, y: top, width: LEAF, height: FOOT - top - (notes.height ? 80 : 0) })
      return
    }
    const bleed = BLEED[section.id]
    page.figure(bleed ? leftPage : leaf(LEFT))
    fold(k)
    const ground = bleed ? bleed(page) : k.ground
    if (ground) runningLine(k.on(ground), page, LEFT, folio)
    runningLine(k, page, RIGHT, folio + 1)
    words(k, section, RIGHT)
    if (section.id === 'device' && page.book.patterns.length > 1) {
      cells({ x: RIGHT, y: FOOT - 245, width: LEAF, height: 245 }, Math.min(3, page.book.patterns.length - 1), { columns: 3, gap: PITCH - COLUMN }).forEach((cell, index) => { k.pattern(cell, { index: index + 1 }); k.rect(cell.x, cell.y, cell.width, cell.height, { stroke: hairline(k), width: 0.8 }) })
    }
  },

  closing: (k, page) => {
    const p = k.panel(spreadPage, 'primary', { radius: 0 })
    const { email, url } = page.book.about.contact
    const lines = [email, url?.replace(/^https?:\/\//, '')].filter(Boolean)
    lines.forEach((value, index) => p.text(value, W / 2, H - 226 + index * 20, { size: k.s.body, anchor: 'middle', maxWidth: 600 }))
    p.logo({ x: W / 2 - 90, y: H - 160, width: 180, height: 46 })
    p.text(page.book.date ?? page.book.edition, W / 2, H - 78, { size: k.s.small, anchor: 'middle', maxWidth: 600 })
  }
}
