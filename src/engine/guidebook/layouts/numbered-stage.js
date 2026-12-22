// Every page starts with its number, large and marked in colour, beside the running head. Openers
// set the chapter on a stage: a stepped shape with one round end, in a deeper tone of the ground.
// Key words in a headline are marked with a block of colour.
import { contrast } from '../../brand.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
import { logoGrounds } from '../sections/logo-colour.js'
import { cornerOf, colourSpecs } from '../sections/shared.js'

const W = 1200
const H = 848
const M = 81
const RIGHT = W - M
const COLUMN = 370
const SECOND = 478
const LABEL = 196
const TOP = 226
const BOTTOM = 690
const SIDE = 686
const HEADLINE = 40

const page0 = { x: 0, y: 0, width: W, height: H }

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
/** How far apart two colours are to the eye when they are equally light. */
const apart = (a, b) => channels(a).reduce((sum, value, index) => sum + Math.abs(value - channels(b)[index]), 0)

/** A colour multiplied by itself: deeper, but plainly the same one. White and black step a little. */
const deepen = (k, hex) => {
  const deep = `#${channels(hex).map((value) => Math.round(value ** 2 / 255).toString(16).padStart(2, '0')).join('')}`
  return apart(deep, hex) >= 30 ? deep : k.mix(hex, contrast(hex, '#000000') < 3 ? '#FFFFFF' : '#000000', 0.08)
}

/** The brand's colours by the part they play here. */
const coloursOf = (k) => {
  const { palette } = k.book
  const byLight = palette.filter((entry) => entry.chroma > 0.12).map((entry) => entry.hex).sort((a, b) => contrast(b, '#000000') - contrast(a, '#000000'))
  const lead = k.c('primary')
  const light = k.c('light')
  const palest = byLight.find((hex) => hex !== lead && hex !== light) ?? lead
  const deepest = byLight.findLast((hex) => hex !== lead && hex !== palest) ?? [k.c('ink'), k.c('paper')].reduce((a, b) => (contrast(a, '#000000') < contrast(b, '#000000') ? a : b))
  const other = byLight.find((hex) => ![lead, palest, deepest, light].includes(hex)) ?? lead
  return { light, palest, lead, deepest, other, all: [...new Set([light, palest, lead, deepest, other])] }
}

/** The colour of large words on a ground: the brand's own pair, else its strongest colour that reads. */
const toneOn = (k, least = 3) => {
  const { book } = k
  const own = book.guidance.pairs.items.find((pair) => [k.c(pair.ground), deepen(k, k.c(pair.ground))].includes(k.ground))?.text ?? []
  const vivid = [k.c('primary'), ...book.palette.filter((entry) => entry.chroma > 0.12).sort((a, b) => b.chroma - a.chroma).map((entry) => entry.hex)]
  return [...own.map(k.c), ...vivid].find((hex) => contrast(hex, k.ground) >= least) ?? k.ink
}
/** A mark behind a word: on a plain page a second colour under the first, on a coloured one the reverse of it. */
const markOn = (k, least = 3) => {
  const tone = toneOn(k, least)
  const light = contrast(k.ground, '#000000') >= 13 && Math.max(...channels(k.ground)) - Math.min(...channels(k.ground)) < 45
  const plain = light || k.ground === k.c('paper')
  if (!plain) return { fill: tone, colour: k.ground }
  const second = [toneOn(k.on(tone), least), ...k.book.palette.map((entry) => entry.hex)].find((hex) => contrast(hex, tone) >= least && apart(hex, k.ground) >= 60)
  return second ? { fill: second, colour: tone } : { fill: tone, colour: k.ground }
}

/** Large words. The parts between == are set in italic on a mark; with none, the longest word is. */
const headline = (k, value, x, y, width, { size = HEADLINE, line = 1.08, maxHeight = 240, min = 20, dry = false } = {}) => {
  const text = k.fill(String(value)).replace(/\*\*/g, '')
  const longest = text.split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}-]/gu, '')).reduce((best, word) => (word.length > best.length ? word : best), '')
  const marked = text.includes('==') || !longest ? text : text.replace(longest, `==${longest}==`)
  const words = []
  marked.split('==').forEach((part, index) => part.split(/(\s+)/).filter(Boolean).forEach((word) => words.push(/^\s+$/.test(word) ? null : { text: word, mark: index % 2 === 1, run: index })))
  const layout = (at) => {
    const space = k.measure(' ', { font: 'title', size: at })
    const lines = [[]]
    let used = 0
    let gap = false
    for (const word of words) {
      if (!word) { gap = true; continue }
      const w = k.measure(word.text, { font: word.mark ? 'italic' : 'title', size: at })
      const lead = gap && lines.at(-1).length ? space : 0
      if (lead && used + lead + w > width) { lines.push([{ ...word, x: 0, width: w }]); used = w } else { lines.at(-1).push({ ...word, x: used + lead, width: w }); used += lead + w }
      gap = false
    }
    return { lines, height: lines.length * at * line, wide: Math.max(...lines.map((entry) => (entry.length ? entry.at(-1).x + entry.at(-1).width : 0))) }
  }
  let at = size
  let set = layout(at)
  while ((set.height > maxHeight || set.wide > width) && at > min) { at *= 0.95; set = layout(at) }
  const bottom = y + set.height
  if (dry) return { bottom, height: set.height, size: at }
  const least = at >= 24 ? 3 : 4.5
  const tone = toneOn(k, least)
  const mark = markOn(k, least)
  set.lines.forEach((entry, index) => {
    const base = y + (index * line + 0.84) * at
    // Neighbouring words of one mark share a single block.
    for (const [column, word] of entry.entries()) {
      if (!word.mark) { k.text(word.text, x + word.x, base, { size: at, font: 'title', colour: tone }); continue }
      const next = entry[column + 1]
      const end = next?.run === word.run ? next.x : word.x + word.width + at * 0.03
      k.rect(x + word.x - (entry[column - 1]?.run === word.run ? 0 : at * 0.03), base - at * 0.78, end - word.x + at * 0.03, at * 1.02, { fill: mark.fill })
      k.on(mark.fill).text(word.text, x + word.x, base, { size: at, font: 'italic', colour: mark.colour })
    }
  })
  return { bottom, height: set.height, size: at }
}

/** Words that open with a headline: the first sentence large, the rest in up to two columns. */
const statement = (k, paragraphs, x, y, width, { maxHeight = 240, columns = 2, size } = {}) => {
  const [first = '', ...rest] = paragraphs
  const [, lead, more = ''] = first.match(/^([\s\S]{12,}?[.!?]["”]?)\s+([\s\S]+)$/) ?? [null, first]
  const body = [more, ...rest].filter(Boolean)
  const top = headline(k, lead, x, y, width, { maxHeight: body.length ? maxHeight * 0.62 : maxHeight, size }).bottom + 14
  if (!body.length) return top
  const room = y + maxHeight - top
  if (columns === 1 || body.length === 1) return k.para(body, x, top, columns === 1 ? width : Math.min(width, 720), { size: 18, font: columns === 1 ? 'body' : 'heading', line: 1.32, min: 11, maxHeight: room }).bottom + 18
  const half = Math.ceil(body.length / 2)
  return Math.max(...[body.slice(0, half), body.slice(half)].map((words, index) => k.para(words, index ? SECOND : M, top, COLUMN, { line: 1.3, min: 11, maxHeight: room }).bottom)) + 18
}

/** A shape as deep as its box with one round end, and a step cut from the corner opposite. */
const stage = ({ x, y, width, height }, step, turned = false) => {
  const r = height / 2
  const right = x + width
  return turned
    ? `M${right} ${y}H${x + r}A${r} ${r} 0 0 0 ${x + r} ${y + height}H${right - step.width}V${y + height - step.height}H${right}Z`
    : `M${x + step.width} ${y}H${right - r}A${r} ${r} 0 0 1 ${right - r} ${y + height}H${x}V${y + step.height}H${x + step.width}Z`
}
const flood = (k, value) => k.panel(page0, value, { radius: 0, stroke: 'none' })
const setStage = (k, box, step, turned) => {
  const deep = deepen(k, k.ground)
  k.path(stage(box, step, turned), { fill: deep })
  return k.on(deep)
}

const pageNumber = (k, page, second) => {
  const mark = markOn(k)
  const label = String(page.number).padStart(2, '0')
  const width = k.measure(label, { font: 'italic', size: 44 }) + 6
  k.rect(M, 64, width, 42, { fill: mark.fill })
  k.on(mark.fill).text(label, M + 2, 101, { size: 44, font: 'italic', colour: mark.colour })
  const x = M + width + 7
  const name = k.para(`**${page.book.name}** ${page.book.title}.`, x, 65, 620, { size: 15.5, line: 1.15, maxHeight: 19, min: 10 })
  k.text(second, x, 65 + name.height + 15, { size: 15.5, maxWidth: 500 })
}
const label = (k, value, x = M, y = LABEL, maxWidth = COLUMN) => k.text(value, x, y, { size: 17, font: 'heading', maxWidth })

/** Small words at the foot, their last line on the margin. */
const footNote = (k, words, { width = 508, x = M } = {}) => {
  if (!words.length) return
  const value = [`Note: ${words[0]}`, ...words.slice(1)]
  const set = { size: 12, line: 1.25, gap: 0.25, min: 9, maxHeight: 76 }
  const needed = k.para(value, 0, 0, width, { ...set, min: 12, dry: true }).height
  const wide = needed > 62 && width === 508 ? 760 : width
  k.para(value, x, 776 - Math.min(76, k.para(value, 0, 0, wide, { ...set, dry: true }).height), wide, set)
}

const entries = (k, box, items) => {
  const columns = items.length > 1 ? 2 : 1
  cells(box, items.length, { columns, gap: SECOND - M - COLUMN, rowGap: 14 }).forEach((at, index) => {
    const cell = { ...at, x: index % columns ? SECOND : M, width: columns > 1 ? COLUMN : 620 }
    const item = items[index]
    const top = k.para(item.title, cell.x, cell.y, cell.width, { size: 17, font: 'heading', line: 1.15, maxHeight: 38, min: 12 }).bottom + 5
    k.para([item.text, ...(item.do ?? []).map((line) => `**Do** ${line}`), ...(item.dont ?? []).map((line) => `**Don’t** ${line}`)], cell.x, top, cell.width, { line: 1.28, gap: 0.25, min: 10, maxHeight: cell.y + cell.height - top })
  })
}

/** Sheets standing on one line, each smaller than the last. `draw` adds to a sheet's live area. */
const standing = (k, box, grids, draw) => {
  const heights = grids.map((grid, index) => ({ grid, height: box.height * [1, 0.7, 0.52, 0.42][index] }))
  const gap = 24
  const shrink = Math.min(1, (box.width - gap * (grids.length - 1)) / heights.reduce((sum, { grid, height }) => sum + height * grid.width / grid.height, 0))
  let x = box.x
  return heights.map(({ grid, height: full }, index) => {
    const height = full * shrink
    const scale = height / grid.height
    const sheet = { x, y: box.y + box.height - height, width: grid.width * scale, height }
    const p = k.panel(sheet, 'reverse', { radius: 0, stroke: k.muted })
    const live = { x: sheet.x + grid.margin * scale, y: sheet.y + grid.margin * scale, width: sheet.width - 2 * grid.margin * scale, height: sheet.height - 2 * grid.margin * scale }
    for (const cell of cells(live, grid.columns, { columns: grid.columns, gap: grid.gutter * scale })) p.rect(cell.x, live.y, cell.width, live.height, { stroke: p.muted, width: 0.6 })
    draw(p, { sheet, live, grid, index })
    x += sheet.width + gap
    return sheet
  })
}

/** Blocks of colour side by side across the whole page. */
const band = (k, box, grounds, draw) => cells(box, grounds.length, { columns: grounds.length, gap: 0 }).forEach((cell, index) => draw(k.panel(cell, grounds[index], { radius: 0 }), cell, index))

const sizeOf = (item) => `${[item.mm && `${item.mm} mm`, item.px && `${item.px} px`].filter(Boolean).join(' / ')} ${item.by === 'height' ? 'in height' : 'in width'}`
const smallest = (k, book, item, box) => {
  const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.layout === item.logo) ?? book.logo
  const at = item.logo === 'symbol' ? k.symbol({ ...box, width: box.width * 0.2 }) : k.logo(box, { logo })
  const line = { stroke: k.accent, width: 1.4, dash: '2 2' }
  if (item.by === 'height') k.rule(at.x + at.width + 14, at.y, at.x + at.width + 14, at.y + at.height, line)
  else k.rule(at.x, at.y + at.height + 14, at.x + at.width, at.y + at.height + 14, line)
  k.text(sizeOf(item), at.x + at.width / 2, at.y + at.height + 42, { size: 12, anchor: 'middle', colour: k.muted })
}

/** Rows of different shapes, each row filling the width, in the number of rows that shows them largest. */
const mosaic = (box, shapes, gap) => {
  const arrange = (count) => {
    const share = shapes.reduce((sum, aspect) => sum + aspect, 0) / count
    const rows = Array.from({ length: count }, () => [])
    let before = 0
    for (const aspect of shapes) { rows[Math.min(count - 1, Math.floor((before + aspect / 2) / share))].push(aspect); before += aspect }
    const filled = rows.filter((row) => row.length).map((row) => ({ row, height: (box.width - gap * (row.length - 1)) / row.reduce((sum, aspect) => sum + aspect, 0) }))
    const scale = Math.min(1, (box.height - gap * (filled.length - 1)) / filled.reduce((sum, { height }) => sum + height, 0))
    return { rows: filled, scale, area: filled.reduce((sum, { row, height }) => sum + row.reduce((all, aspect) => all + aspect, 0) * (height * scale) ** 2, 0) }
  }
  const { rows, scale } = [1, 2, 3].map(arrange).reduce((best, next) => (next.area > best.area ? next : best))
  let y = box.y + (box.height - rows.reduce((sum, { height }) => sum + height * scale, 0) - gap * (rows.length - 1)) / 2
  return rows.flatMap(({ row, height }) => {
    let x = box.x + (box.width - row.reduce((sum, aspect) => sum + aspect * height * scale, 0) - gap * (row.length - 1)) / 2
    const placed = row.map((aspect) => { const cell = { x, y, width: aspect * height * scale, height: height * scale }; x += cell.width + gap; return cell })
    y += height * scale + gap
    return placed
  })
}
/** A figure that stands on this page's own lines. In another layout, `area` of the page is fitted into the box. */
const onPage = (draw, area = { x: M, y: TOP, width: RIGHT - M, height: BOTTOM - TOP }) => (k, box, book, data) => {
  if (data.layout.id === 'numbered-stage') return draw(k, box, book, data)
  const scale = Math.min(box.width / area.width, box.height / area.height)
  k.group({ x: box.x - area.x * scale, y: box.y - area.y * scale, scale }, (inner) => draw(inner, area, book, data))
}
/** A line split where its voice changes: at its first comma or full stop. */
const twoVoices = (value) => value.match(/^(.+?[.,:]) (.+)$/)?.slice(1)
const drawEntries = onPage((k, box, book, { items }) => entries(k, { ...box, height: Math.min(box.height, Math.ceil(items.length / 2) * 118) }, items))

const figures = {
  introduction: {
    'numbered-stage-opening': { label: 'Headline beside a picture', draw: onPage((k, box, book) => {
      const picture = { x: SIDE - 60, y: 130, width: W - SIDE + 60, height: 400 }
      k.photo(picture, { index: 0, radius: 0 })
      const veil = k.uid('veil')
      k.raw(`<defs><linearGradient id="${veil}"><stop offset="0" stop-color="${k.ground}"/><stop offset="0.5" stop-color="${k.ground}" stop-opacity="0"/></linearGradient></defs>`)
      k.raw(`<rect x="${picture.x}" y="${picture.y}" width="${picture.width}" height="${picture.height}" fill="url(#${veil})"/>`)
      statement(k, [...book.about.purpose, book.about.audience].filter(Boolean), M, box.y, 500, { maxHeight: BOTTOM - box.y, columns: 1, size: 34 })
      const line = book.about.tagline ?? book.guidance.voice.messages[0]
      if (!line) return
      const words = line.split(' ')
      const [first, second] = twoVoices(line) ?? [words.slice(0, -1).join(' '), words.at(-1)]
      const o = { font: 'italic', size: 52, colour: toneOn(k), anchor: 'end', maxWidth: RIGHT - SIDE + 60, min: 24 }
      k.text(first, RIGHT - 60, 594, { ...o, maxWidth: o.maxWidth - 60 })
      k.text(second, RIGHT, 672, { ...o, font: 'title', size: 84 })
    }, { x: M, y: 130, width: W - M, height: BOTTOM - 130 }) }
  },
  strategy: {
    'numbered-stage-statement': { label: 'One headline to a page', capacity: 1, draw: onPage((k, box, book, { items }) => statement(k, [items[0].text], M, box.y, 860, { maxHeight: 440, size: 56 })) }
  },
  values: { 'numbered-stage-entries': { label: 'Two columns of short entries', capacity: 8, draw: drawEntries } },
  personality: { 'numbered-stage-entries': { label: 'Two columns of short entries', capacity: 8, draw: drawEntries } },
  voice: { 'numbered-stage-entries': { label: 'Two columns of short entries', capacity: 6, draw: drawEntries } },
  messages: {
    'numbered-stage-lines': { label: 'Lines in two voices', capacity: 10, draw: onPage((k, box, book, { items }) => {
      cells({ ...box, height: Math.min(box.height, Math.ceil(items.length / 2) * 76) }, items.length, { columns: 2, gap: SECOND - M - COLUMN, rowGap: 12 }).forEach((cell, index) => {
        const [first, second] = twoVoices(items[index]) ?? [null, items[index]]
        const x = index % 2 ? SECOND : M
        const top = first ? k.para(first, x, cell.y, COLUMN, { size: 18, font: 'italic', line: 1.2, maxHeight: 26, min: 11 }).bottom + 3 : cell.y
        k.para(second, x, top, COLUMN, { size: 18, font: 'strong', line: 1.2, maxHeight: cell.y + cell.height - top, min: 11 })
      })
    }) }
  },
  logo: {
    'numbered-stage-lattice': { label: 'Symbol on its guide lines', draw: onPage((k, box, book) => {
      const [, , vw, vh] = book.symbol?.viewBox ?? [0, 0, book.logo.width, book.logo.height]
      const scale = Math.min((vw / vh > 1.6 ? 420 : 280) / vw, 280 / vh)
      const at = { width: vw * scale, height: vh * scale }
      at.x = 846 - at.width / 2
      at.y = 430 - at.height / 2
      const p = k.panel(at, contrast(k.c('light'), k.ground) >= 1.6 ? 'light' : 'reverse', { radius: 0 })
      p.symbol(at)
      const reach = 96
      for (const part of [0, 1 / 3, 2 / 3, 1]) {
        k.rule(at.x + at.width * part, at.y - reach, at.x + at.width * part, at.y + at.height + reach, { stroke: toneOn(k), dash: '3 3' })
        k.rule(at.x - reach, at.y + at.height * part, at.x + at.width + reach, at.y + at.height * part, { stroke: toneOn(k), dash: '3 3' })
      }
    }) }
  },
  versions: {
    'numbered-stage-blocks': { label: 'Main logo beside blocks', capacity: 7, draw: onPage((k, box, book, { items, part }) => {
      const [main, others] = part > 1 ? [null, items] : [items[0], items.slice(1)]
      if (main) k.logo({ x: M, y: 330, width: 400, height: 190 }, { logo: main, align: 'start' })
      const { light, palest, lead, deepest, other } = coloursOf(k)
      const grounds = [light, other, palest, deepest, lead, light]
      const area = main ? { x: 612, y: LABEL + 14, width: RIGHT - 612, height: 480 } : { ...box, height: 480 }
      const columns = others.length > 3 ? (main ? 2 : 3) : 1
      cells({ ...area, height: Math.min(area.height, Math.ceil(others.length / columns) * 160) }, others.length, { columns, gap: 0 }).forEach((cell, index) => {
        const p = k.panel(cell, grounds[(index + (columns === 2 ? Math.floor(index / 2) : 0)) % grounds.length], { radius: 0, stroke: 'none' })
        p.logo({ x: cell.x + cell.width * 0.14, y: cell.y + cell.height * 0.24, width: cell.width * 0.72, height: cell.height * 0.44 }, { logo: others[index] })
        p.text(others[index].label, cell.x + 12, cell.y + cell.height - 10, { size: 11, maxWidth: cell.width - 24, min: 8 })
      })
    }) }
  },
  'logo-colour': {
    'numbered-stage-sidebar': { label: 'Logo beside a stack of grounds', draw: onPage((k, box, book) => {
      k.logo({ x: M + 36, y: 350, width: 440, height: 170 }, { align: 'start' })
      const { lead, deepest, other, palest } = coloursOf(k)
      const readable = logoGrounds(book, 12).map((entry) => entry.hex)
      const grounds = [...new Set([...[lead, deepest, other, palest].filter((hex) => readable.includes(hex)), ...readable])].filter((hex) => hex !== k.ground).slice(0, 4)
      cells({ ...box, x: SIDE, width: W - SIDE }, grounds.length, { columns: 1, gap: 0 }).forEach((cell, index) => k.panel(cell, grounds[index], { radius: 0 }).logo({ x: cell.x + 98, y: cell.y + cell.height * 0.3, width: 266, height: cell.height * 0.36 }, { align: 'start' }))
    }, page0) }
  },
  'clear-space': {
    'numbered-stage-clearance': { label: 'Measured space, smallest sizes', draw: onPage((k, box, book) => {
      const { ratio } = book.guidance.clearSpace
      const { logo } = book
      const sizes = book.guidance.minimumSizes.items.slice(0, 2)
      const room = { width: sizes.length ? 520 : 760, height: 300 }
      const scale = Math.min(room.width / (logo.width + 2 * ratio * logo.height), room.height / (logo.height * (1 + 2 * ratio)))
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const outer = { x: M, y: 440 - h / 2 - m, width: w + 2 * m, height: h + 2 * m }
      const inner = { x: M + m, y: 440 - h / 2, width: w, height: h }
      const p = k.panel(outer, k.mix(k.ink, k.ground, 0.93), { radius: 0, stroke: 'none' })
      for (const [x, y] of [[inner.x + w / 2 - m / 2, outer.y], [inner.x + w / 2 - m / 2, inner.y + h], [outer.x, inner.y + h / 2 - m / 2], [inner.x + w, inner.y + h / 2 - m / 2]]) p.symbol({ x, y, width: m, height: m }, { opacity: 0.18 })
      const q = k.panel(inner, k.ground, { radius: 0, stroke: 'none' })
      q.logo(inner)
      for (const edge of [outer, inner]) k.rect(edge.x, edge.y, edge.width, edge.height, { stroke: k.muted, dash: '2 2' })
      k.text('Minimum clearance', M, outer.y + outer.height + 30, { size: 12, colour: k.muted })
      sizes.forEach((item, index) => smallest(k, book, item, { x: 838, y: 300 + index * 150, width: 168, height: 34 }))
    }) }
  },
  'minimum-size': {
    'numbered-stage-widths': { label: 'Small logos on their widths', capacity: 6, draw: (k, box, book, { items }) => {
      cells({ ...box, y: box.y + 60, height: 340 }, items.length, { columns: Math.min(3, items.length), gap: 30 }).forEach((cell, index) => {
        smallest(k, book, items[index], { x: cell.x + cell.width / 2 - 110, y: cell.y + 60, width: 220, height: 60 })
        if (items[index].label) k.text(items[index].label, cell.x + cell.width / 2, cell.y + 30, { size: 15.5, font: 'heading', anchor: 'middle', maxWidth: cell.width })
      })
    } }
  },
  placement: {
    'numbered-stage-corners': { label: 'Sheets with every position', draw: (k, box, book) => {
      const places = book.guidance.placement.positions
      standing(k, { ...box, y: box.y + 20, height: box.height - 30 }, book.guidance.grids.items.slice(0, 3), (p, { sheet, live, grid }) => {
        k.text(grid.label, sheet.x, sheet.y - 10, { size: 11.5, colour: k.muted, maxWidth: sheet.width })
        const first = grid.logo ?? places[0]
        for (const place of new Set([first, ...places])) {
          const size = p.logoSize({ width: live.width * 0.32, height: live.height * 0.1 })
          p.logo(cornerOf(live, place, size.width, size.height), place === first ? {} : { opacity: 0.3 })
        }
      })
    } }
  },
  'app-icon': {
    'numbered-stage-band': { label: 'Symbol across a band of colours', draw: (k, box, book) => {
      const { all } = coloursOf(k)
      band(k, box, [...new Set([...all, k.c('primary')])].slice(0, 5), (p, cell) => p.symbol({ x: cell.x + cell.width * 0.28, y: cell.y + 120, width: cell.width * 0.44, height: 163 }))
    } }
  },
  misuse: {
    'numbered-stage-rows': { label: 'Rule at left, mistake at right', capacity: 6, draw: onPage((k, box, book, { items }) => {
      cells(box, Math.max(6, items.length), { columns: 1, gap: 10 }).slice(0, items.length).forEach((cell, index) => {
        const { id } = items[index]
        k.para(MISUSE_SENTENCES[id] ?? items[index].label, M, cell.y + 26, 600, { size: 17, line: 1.2, maxHeight: 42 })
        const shown = { x: 850, y: cell.y, width: 190, height: cell.height }
        const scale = shown.width / MISUSE_TILE.width
        // Without the supplied tile's own frame and corner mark, which are drawn last.
        const art = misuseArt(k.ctx, id, { prefix: k.uid('misuse') }).art.replace(/<rect x="0\.5"[\s\S]*$/, '')
        k.group({ clip: shown }, (clipped) => clipped.group({ x: shown.x, y: shown.y + (shown.height - MISUSE_TILE.height * scale) / 2, scale }, (inner) => inner.raw(art)))
      })
    }) }
  },
  palette: {
    'numbered-stage-columns': { label: 'Tall columns of colour', capacity: 7, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length, gap: 0 }).forEach((cell, index) => {
        const entry = items[index]
        const p = k.panel(cell, entry.hex, { radius: 0 })
        const pad = Math.min(16, cell.width * 0.1)
        p.para(entry.name, cell.x + pad, cell.y + 34, cell.width - 1.4 * pad, { size: 28, font: 'title', line: 1.02, maxHeight: 100, min: 12, colour: toneOn(p) })
        const specs = colourSpecs(entry)
        specs.forEach(([name, value], line) => {
          const y = cell.y + cell.height - 24 - (specs.length - 1 - line) * 42
          p.text(name, cell.x + pad, y - 15, { size: 12, font: 'heading', caps: true })
          p.text(value, cell.x + pad, y, { size: 12, maxWidth: cell.width - 1.4 * pad, min: 7 })
        })
      })
    } }
  },
  proportions: {
    'numbered-stage-shares': { label: 'A band shared out by use', draw: (k, box, book) => {
      const items = book.proportions
      const total = items.reduce((sum, item) => sum + item.share, 0)
      let x = box.x
      for (const item of items) {
        const width = box.width * item.share / total
        const p = k.panel({ ...box, x, width }, item.hex, { radius: 0 })
        if (width > 46) p.text(`${Math.round(100 * item.share / total)}%`, x + 14, box.y + 36, { size: Math.min(24, width * 0.26), font: 'title' })
        if (width > 90) p.text(item.name, x + 14, box.y + box.height - 18, { size: 13, maxWidth: width - 24, min: 8 })
        x += width
      }
    } }
  },
  pairs: {
    'numbered-stage-partners': { label: 'Each ground with its partners', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length, gap: 0 }).forEach((cell, index) => {
        const { ground, name, texts } = items[index]
        const p = k.panel(cell, ground, { radius: 0 })
        const pad = Math.min(16, cell.width * 0.1)
        p.para(name, cell.x + pad, cell.y + 18, cell.width - 1.4 * pad, { size: 17, font: 'heading', line: 1.1, maxHeight: 40, min: 11 })
        texts.slice(0, 4).forEach((pair, line) => {
          const y = cell.y + 142 + line * 94
          p.text('Aa', cell.x + pad, y, { size: 52, font: 'title', colour: pair.text, decor: true })
          p.text(`${pair.textName}, ${pair.ratio.toFixed(1)}`, cell.x + pad, y + 22, { size: 12, maxWidth: cell.width - 1.4 * pad, min: 7 })
        })
      })
    } }
  },
  typefaces: {
    'numbered-stage-families': { label: 'Families under a headline', capacity: 3, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: Math.max(2, items.length), gap: 36 }).slice(0, items.length).forEach((cell, index) => {
        const { family, weights } = items[index]
        const main = weights.find((entry) => entry.weight >= 500 && entry.style !== 'italic') ?? weights[0]
        const step = Math.min(34, (cell.height - 200) / weights.length)
        label(k, family, cell.x, cell.y + 14, cell.width)
        k.text('Aa', cell.x, cell.y + 158, { size: Math.min(168, cell.width * 0.6), font: main.role, colour: toneOn(k) })
        weights.forEach((entry, line) => k.text(`${entry.name}`, cell.x, cell.y + 206 + line * step, { size: Math.min(24, step * 0.72), font: entry.role, maxWidth: cell.width }))
      })
    } }
  },
  hierarchy: {
    'numbered-stage-specimen': { label: 'A set page beside its sizes', capacity: 7, draw: onPage((k, box, book, { items }) => {
      const width = 600
      const biggest = Math.max(...items.map((item) => item.size))
      const set = (item, factor) => ({ size: Math.max(12, item.size * factor), font: item.font, line: item.line && item.line < 4 ? item.line : 1.25, caps: item.caps, tracking: item.tracking })
      const heights = (factor) => items.map((item) => Math.max(62, k.para(item.sample ?? item.label, 0, 0, width, { ...set(item, factor), dry: true }).height + 22))
      let factor = Math.min(1.4254, 64 / biggest)
      while (heights(factor).reduce((sum, height) => sum + height, 0) > box.height && factor > 0.2) factor *= 0.94
      k.rule(M + width + 40, box.y, M + width + 40, box.y + box.height)
      let y = box.y
      heights(factor).forEach((height, index) => {
        const item = items[index]
        k.para(item.sample ?? item.label, M, y, width, { ...set(item, factor), colour: item.size * factor >= 24 ? toneOn(k) : k.ink })
        const leading = item.line && `${Math.round((item.line < 4 ? item.size * item.line : item.line) * 10) / 10}`
        k.para([`**${item.label}**`, `${k.faceName(item.font)}, ${item.size}${leading ? `/${leading}` : ''} pt`, item.use].filter(Boolean), M + width + 64, y, RIGHT - M - width - 64, { size: 13.5, line: 1.25, gap: 0.05, maxHeight: height - 4, min: 9 })
        y += height
      })
    }) }
  },
  grid: {
    'numbered-stage-sheets': { label: 'Sheets in step, sizes beside', capacity: 3, draw: onPage((k, box, book, { items }) => {
      const area = { ...box, y: box.y + 10, width: 800, height: box.height - 10 }
      standing(k, area, items, () => {})
      cells({ x: 900, y: area.y, width: RIGHT - 900, height: area.height }, items.length, { columns: 1, gap: 12 }).forEach((cell, index) => {
        const grid = items[index]
        const round = (value) => Math.round(value * 10) / 10
        k.para([`**${grid.label}**`, `${round(grid.width)} × ${round(grid.height)} ${grid.unit ?? 'mm'}`, `${grid.columns} columns${grid.rows > 1 ? `, ${grid.rows} rows` : ''}`, `Gutter: ${round(grid.gutter)} ${grid.unit ?? 'mm'}`, `Margins: ${round(grid.margin)} ${grid.unit ?? 'mm'}`], cell.x, cell.y, cell.width, { size: 15.5, line: 1.25, gap: 0.05, maxHeight: cell.height })
      })
    }) }
  },
  device: {
    'numbered-stage-panels': { label: 'Patterns across a band', draw: (k, box, book) => {
      const count = Math.min(4, Math.max(2, book.brand.patterns?.length ?? 0))
      band(k, box, Array(count).fill(k.ground), (p, cell, index) => p.pattern(cell, { index }))
    } },
    'numbered-stage-spiral': { label: 'Pages divided by the golden ratio', draw: onPage((k, box, book) => {
      const golden = (1 + Math.sqrt(5)) / 2
      const thin = { stroke: k.muted, width: 0.8 }
      // Squares cut from a golden rectangle, each holding a quarter circle. `turn` picks the first side.
      const spiral = (frame, turn) => {
        let { x, y, width, height } = frame
        k.rect(x, y, width, height, thin)
        for (let step = turn; step < turn + 7; step++) {
          const side = Math.min(width, height)
          const [left, top] = [step % 4 === 2 ? x + width - side : x, step % 4 === 3 ? y + height - side : y]
          const corners = [[left, top + side], [left, top], [left + side, top], [left + side, top + side]]
          const [from, to] = [corners[step % 4], corners[(step + 2) % 4]]
          k.rect(left, top, side, side, thin)
          k.path(`M${from[0]} ${from[1]}A${side} ${side} 0 0 1 ${to[0]} ${to[1]}`, { stroke: k.ink, width: 1 })
          if (step % 2) { if (step % 4 === 1) y += side; height -= side } else { if (step % 4 === 0) x += side; width -= side }
        }
      }
      const live = { width: 196, height: 196 * golden }
      const sheet = (x, y, split) => {
        const at = { x: x + 24, y: y + 24, ...live }
        const p = k.panel({ x, y, width: live.width + 48, height: live.height + 48 }, 'reverse', { radius: 0, stroke: k.muted })
        p.rect(at.x, at.y, split === 'down' ? live.width / golden : live.width, split === 'down' ? live.height : live.height / golden, { fill: p.mix(toneOn(p), p.ground, 0.74) })
        for (const cell of cells(at, 8, { columns: 8, gap: 6 })) p.rect(cell.x, at.y, cell.width, live.height, { stroke: p.muted, width: 0.6 })
        return at
      }
      const y = BOTTOM - live.height - 48
      const across = sheet(400, y, 'across')
      spiral({ x: 170, y: across.y, ...live }, 1)
      k.rule(170, across.y + live.height / golden, 400 + live.width + 48, across.y + live.height / golden, { stroke: k.ink })
      const down = sheet(720, y, 'down')
      spiral({ x: down.x, y: y - 16 - live.width / golden, width: live.width, height: live.width / golden }, 0)
      k.rule(down.x + live.width / golden, y - 16 - live.width / golden, down.x + live.width / golden, BOTTOM, { stroke: k.ink })
    }) }
  },
  photography: {
    'numbered-stage-wall': { label: 'One wide, one tall, two small', capacity: 4, draw: onPage((k, box, book, { items }) => {
      const wall = [{ x: M, y: TOP, width: 520, height: 262 }, { x: M + 534, y: TOP, width: 300, height: 464 }, { x: M, y: TOP + 276, width: 253, height: 188 }, { x: M + 267, y: TOP + 276, width: 253, height: 188 }]
      items.forEach((item, index) => k.photo(wall[index], { index, radius: 0 }))
      k.para(items.filter((item) => item.title).flatMap((item) => [`**${item.title}**`, item.text]).filter(Boolean), M + 858, TOP, RIGHT - M - 858, { size: 13.5, line: 1.3, gap: 0.35, maxHeight: 464, min: 10 })
    }) }
  },
  applications: {
    'numbered-stage-mosaic': { label: 'Pieces packed in rows', capacity: 7, draw: onPage((k, box, book, { items }) => {
      const tiles = mosaic({ x: M, y: TOP - 6, width: RIGHT - M, height: BOTTOM - TOP + 6 }, items.map((item) => item.width / item.height), 14)
      items.forEach((item, index) => k.nested(`templates/${item.id}`, tiles[index]))
    }) }
  },
  'in-use': {
    'numbered-stage-phones': { label: 'Three posts on phones', draw: onPage((k, box, book) => {
      const { lead, palest, deepest, other } = coloursOf(k)
      const lines = [...book.guidance.voice.messages, book.about.tagline, book.name].filter(Boolean)
      cells({ x: 180, y: 216, width: 840, height: 478 }, 3, { columns: 3, gap: 74 }).forEach((cell, index) => {
        k.rect(cell.x, cell.y, cell.width, cell.height, { fill: '#111111', radius: 34, ...(contrast('#111111', k.ground) < 3 && { stroke: k.muted }) })
        const screen = { x: cell.x + 11, y: cell.y + 11, width: cell.width - 22, height: cell.height - 22 }
        k.rect(screen.x, screen.y, screen.width, screen.height, { fill: 'reverse', radius: 25 })
        k.rect(cell.x + cell.width * 0.27, cell.y + 9, cell.width * 0.46, 18, { fill: '#111111', radius: 9 })
        const dots = [lead, palest, deepest, other, lead]
        dots.forEach((hex, at) => { const p = k.on(hex); const cx = screen.x + 28 + at * (screen.width - 56) / 4; p.circle(cx, screen.y + 54, 17, { fill: hex }); p.symbol({ x: cx - 8, y: screen.y + 46, width: 16, height: 16 }) })
        const post = { x: screen.x, y: screen.y + 92, width: screen.width, height: screen.width }
        k.group({ clip: post }, (inner) => {
          const p = inner.panel(post, [lead, other, deepest][index], { radius: 0, stroke: 'none' })
          const q = setStage(p, { x: post.x - 20, y: post.y + 12, width: post.width * 0.96, height: post.height }, { width: post.width * 0.5, height: post.height * 0.3 })
          p.logo({ x: post.x + 16, y: post.y + 14, width: post.width * 0.42, height: 26 }, { align: 'start', valign: 'top' })
          headline(q, lines[index % lines.length], post.x + 16, post.y + post.height * 0.44, post.width * 0.72, { size: 26, maxHeight: post.height * 0.46, min: 15 })
        })
        for (const [line, width] of [0.7, 0.5, 0.6].entries()) k.rect(screen.x + 16, post.y + post.height + 22 + line * 16, screen.width * width, 6, { fill: k.mix('#111111', k.c('reverse'), 0.82), radius: 3 })
      })
    }) }
  }
}

/** Pages on a colour, by the part it plays; every other page is plain. */
const FLOODED = { introduction: ({ other }) => other, strategy: ({ palest, deepest, lead }, part) => [palest, deepest, lead][(part - 1) % 3], personality: ({ deepest }) => deepest, values: ({ lead }) => lead, logo: ({ lead }) => lead, versions: ({ light }) => light, 'logo-colour': ({ light }) => light, applications: ({ light }) => light }
/** Figures that run off the page or stand higher than the rest. */
const across = { x: 0, y: 234, width: W, height: 403 }
const FRAMES = { 'numbered-stage-band': across, 'numbered-stage-shares': across, 'numbered-stage-panels': across, 'numbered-stage-sidebar': page0, 'numbered-stage-columns': { x: M, y: 181, width: RIGHT - M, height: 524 } }
/** Pages that open with a headline instead of ending with a note. */
const SPOKEN = new Set(['values', 'personality', 'voice', 'messages', 'typefaces'])

const giantStack = (k, box) => {
  const { book } = k
  const { other, deepest, palest, lead } = coloursOf(k)
  const steps = k.shades(lead)
  const colours = [...new Set([other, deepest, palest, lead, ...[700, 300, 900].map((stop) => steps.find((step) => step.stop === stop)?.hex).filter(Boolean)])].slice(0, 4)
  const [, , vw, vh] = book.symbol?.viewBox ?? [0, 0, book.logo.width, book.logo.height]
  const width = Math.min(box.width * 1.085, 560 * vw / vh)
  const height = width * vh / vw
  const step = (box.height / 2 + 40 - height / 2) / (colours.length - 1)
  // Copies step down from the top and up from the foot; each shows the half that faces its edge.
  k.group({ clip: box }, (clipped) => colours.map((hex, index) => ({ hex, index })).reverse().forEach(({ hex, index }) => {
    for (const [y, half] of [[box.y + index * step, 0], [box.y + box.height - height - index * step, 1]]) {
      const shown = { x: box.x, y: y + half * (height / 2 + 1), width: width + 2, height: height / 2 - 1 }
      clipped.group({ clip: book.symbol ? shown : { ...shown, y, height } }, (inner) => inner.symbol({ x: box.x, y, width, height }, { colour: hex }))
    }
  }))
}

export default {
  id: 'numbered-stage',
  label: 'Numbered stage',
  description: 'Large marked page numbers, headlines with marked words, and openers on a stepped, round-ended stage of colour.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 31, title: HEADLINE, heading: 24, lead: 20, body: 15.7, small: 13, label: 12 },
    faces: { title: ['semibold', 'display', 'bold'], italic: ['displayItalic', 'italic', 'display', 'bold'], heading: ['medium', 'displayMedium', 'strong', 'bold'] },
    radius: 0
  },
  figures: Object.fromEntries(Object.entries(figures).map(([id, own]) => [id, Object.keys(own)[0]])),
  own: figures,
  cover: (k, page) => {
    const p = flood(k, 'light')
    const q = setStage(p, { x: 5, y: -24, width: 708, height: 792 }, { width: 194, height: 262 }, true)
    giantStack(p, { x: 712, y: 0, width: W - 712, height: H })
    q.logo({ x: M, y: 272, width: 510, height: 120 }, { align: 'start', paint: k.brand.defaultColourway })
    q.para(page.book.title, M, 468, 520, { size: k.s.cover, font: 'heading', line: 1.1, maxHeight: 72, colour: toneOn(q) })
    const { edition, date } = page.book
    const width = edition ? k.measure(edition, { font: 'italic', size: 17 }) + 7 : 0
    if (edition) {
      const mark = markOn(k)
      q.rect(M, 551, width, 21, { fill: mark.fill })
      q.on(mark.fill).text(edition, M + 3, 566, { size: 17, font: 'italic' })
    }
    if (date) q.text(date, M + (width && width + 14), 566, { size: 17 })
  },
  contents: (k, page) => {
    const p = flood(k, 'light')
    const q = setStage(p, { x: 0, y: -24, width: W, height: 834 }, { width: 512, height: 178 })
    pageNumber(p, page, 'Introduction and contents')
    k.photo({ x: 872, y: 0, width: W - 872, height: H }, { index: 0, radius: 0 })
    const top = headline(q, 'This ==guide== is the reference for everything we make in the name of ==our brand==.', M, 190, 720, { maxHeight: 132 }).bottom + 26
    const rows = page.contents.flatMap((chapter) => [{ entry: chapter, opens: true }, ...chapter.sections.map((entry) => ({ entry }))])
    const units = rows.map((row, index) => (row.opens && index ? 1.9 : 1))
    const half = units.reduce((sum, unit) => sum + unit, 0) / 2
    // The second column starts with the chapter nearest the middle of the list.
    const starts = rows.map((row, index) => ({ row, index, before: units.slice(0, index).reduce((sum, unit) => sum + unit, 0) })).filter(({ row }) => row.opens)
    const turn = starts.reduce((best, next) => (Math.abs(next.before - half) < Math.abs(best.before - half) ? next : best))
    const deepestColumn = Math.max(turn.before, 2 * half - turn.before)
    const step = Math.min(19, (790 - top) / deepestColumn)
    let y = top
    rows.forEach((row, index) => {
      if (index === turn.index && index) y = top
      else if (index) y += step * units[index]
      const x = index >= turn.index && turn.index ? SECOND : M
      const size = Math.min(row.opens ? 17 : 14.3, step * (row.opens ? 0.9 : 0.76))
      const base = y + step * 0.7
      const name = q.text(row.opens ? row.entry.label : row.entry.title, x, base, { size, font: row.opens ? 'heading' : 'body', maxWidth: 250 })
      if (row.opens) return
      const number = q.text(String(row.entry.page).padStart(2, '0'), x + 300, base, { size, anchor: 'end' })
      q.rule(name.x + name.width + 5, base - 1, number.x - 5, base - 1, { stroke: q.ink, dash: '1.2 2.4' })
    })
  },
  chapter: (k, page) => {
    const grounds = coloursOf(k).all
    const p = flood(k, grounds[(page.chapter.number - 1) % grounds.length])
    const q = setStage(p, { x: 0, y: -24, width: 1119, height: 896 }, { width: 532, height: 303 })
    q.para(page.chapter.label, M, 332, 740, { size: 114, font: 'title', line: 1.02, maxHeight: 370, min: 48, colour: toneOn(q) })
    p.symbol({ x: 1078, y: 727, width: 60, height: 40 }, { align: 'end' })
  },
  section: (k, page) => {
    const { section } = page
    const wanted = FLOODED[section.id]?.(coloursOf(k), page.part)
    const own = section.figureId.startsWith('numbered-stage')
    // The opening page and the lead logo page take the colour in its deeper or plain tone.
    const p = wanted && own ? flood(k, section.id === 'introduction' ? deepen(k, wanted) : wanted) : k
    pageNumber(p, page, page.chapter.label)
    const spoken = SPOKEN.has(section.id) && own
    const count = page.parts > 1 ? ` (${page.part} of ${page.parts})` : ''
    const title = section.id === 'strategy' && own && page.parts > 1 ? page.items[0].title : spoken && !section.text.length ? section.label : section.title
    // The tall columns stand where the label would.
    if (section.figureId !== 'numbered-stage-columns') label(p, `${title}${section.id === 'strategy' ? '' : count}`, M, LABEL, 640)
    if (section.id === 'logo' && own) {
      statement(p, section.text, M, LABEL + 18, 400, { maxHeight: 440, columns: 1, size: 34 })
      page.figure({ x: 600, y: TOP, width: 520, height: BOTTOM - TOP }, { k: p })
      footNote(p, section.notes)
      return
    }
    const top = spoken ? statement(p, section.text.length ? section.text : [section.title], M, LABEL + 14, 790, { maxHeight: page.items?.length ? 250 : 420 }) + 8 : TOP
    page.figure(FRAMES[section.figureId] ?? { x: M, y: top, width: RIGHT - M, height: BOTTOM + (spoken ? 20 : 0) - top }, { k: p })
    footNote(p, spoken ? section.notes : [...(section.id === 'introduction' && own ? [] : section.text), ...section.notes])
  },
  closing: (k, page) => {
    const { contact } = page.book.about
    const lines = [contact?.email, contact?.url?.replace(/^https?:\/\/|\/$/g, '')].filter(Boolean)
    k.para(['**Need assistance?**', lines.length ? `If you have any questions about the ${page.book.name} brand, please get in touch at ${lines.map((line) => `**${line}**`).join(' or ')}.` : `${page.book.name} ${page.book.title}.`], M, 700, 480, { size: 15, line: 1.3, gap: 0.3, maxHeight: 84 })
    k.symbol({ x: 1078, y: 727, width: 60, height: 40 }, { align: 'end' })
  }
}
