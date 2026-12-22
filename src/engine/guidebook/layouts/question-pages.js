// Letter pages set like an office manual: a coloured title over a hairline, then questions in small
// coloured type, each with its answer under it, in one column that leaves the left margin free for a
// lettered key or a tip. The book has no divider pages: the first page of a chapter names it.
import { n } from '../../format.js'
import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
import { logoGrounds } from '../sections/logo-colour.js'

const W = 816
const H = 1056
const M = 48
const COL = 195
const RULE = 96
const TOP = 132
const FOOT = 984
const FULL = W - 2 * M
const KEY = (COL - M) / FULL

/** The lead colour, moved along its own shades until it reads on the ground. */
const leadOn = (k, least = 4.5) => {
  const lead = k.c('primary')
  if (k.contrast(lead, k.ground) >= least) return lead
  const near = k.shades(lead).filter((shade) => k.contrast(shade.hex, k.ground) >= least)
  return near.length ? near.reduce((best, shade) => (k.contrast(shade.hex, k.ground) < k.contrast(best.hex, k.ground) ? shade : best)).hex : k.ink
}
/** The palette's second hue, for links, tips and frames; the lead when there is none. */
const secondOn = (k) => {
  const lead = k.c('primary').toUpperCase()
  return k.book.palette.filter((entry) => entry.chroma > 0.3 && entry.hex !== lead).findLast((entry) => k.contrast(entry.hex, k.ground) >= 1.9)?.hex ?? leadOn(k, 3)
}
const readable = (k, hex) => (k.contrast(hex, k.ground) >= 4.5 ? hex : k.ink)
/** White, where the lead can carry it at a large size. */
const largeOn = (k, ground) => (k.contrast(k.c('reverse'), k.c(ground)) >= 3 ? 'reverse' : k.on(ground).ink)

const star = (k, cx, cy, r, colour) => {
  const arms = Array.from({ length: 5 }, (_, index) => { const angle = index * 0.4 * Math.PI; return `M${n(cx)} ${n(cy)}L${n(cx + Math.sin(angle) * r)} ${n(cy - Math.cos(angle) * r)}` })
  k.path(arms.join(''), { stroke: colour, width: r * 0.42 })
}
const capital = (k, value, x, y, options = {}) => k.text(value, x, y, { size: k.s.small, colour: leadOn(k), caps: true, ...options })

/** Sets `draw(size, dry)` at the largest size whose bottom stays inside `height`. */
const fitted = (size, least, height, draw) => {
  let at = size
  while (at > least && draw(at, true) > height) at = Math.max(least, at * 0.96)
  return draw(at, false)
}
const drawQuestion = (k, value, x, y, width, size, dry) => k.para(value, x, y, width, { size, font: 'strong', colour: leadOn(k), line: 1.32, dry }).bottom
const drawAnswer = (k, value, x, y, width, size, dry) => k.para(value, x, y, width, { size, line: 1.5, gap: 0.85, dry }).bottom

// What a reader would ask to land on each page. A section's own words may bring their own questions:
// any paragraph that ends in a question mark is set as one.
const QUESTIONS = {
  introduction: 'What is this manual for?', strategy: 'What do we stand for?', values: 'What do we value?', personality: 'What are we like?',
  voice: 'How do we sound?', messages: 'Which lines do we use?', words: 'Which words do we choose?', naming: 'How do we write the name in text?',
  logo: 'Which logo should I use?', construction: 'How is the symbol drawn?', versions: 'Which versions of the logo are there?', symbol: 'When can the symbol stand alone?', decision: 'How do I choose between them?',
  'logo-colour': 'What colours can the logo be?', 'clear-space': 'How much room does the logo need?', 'minimum-size': 'How small can the logo be?', placement: 'Where does the logo go?', partners: 'What if there is another company’s logo?',
  products: 'How are our products named?', 'app-icon': 'What goes in a small square space?', misuse: 'May I change the logo?', files: 'Which file should I send?',
  palette: 'What are our colours?', proportions: 'How much of each colour should I use?', pairs: 'Which colours go together?', shades: 'Can I use a lighter or darker shade?', contrast: 'Can people read it?',
  typefaces: 'Which typefaces do we use?', weights: 'Which weights are there?', characters: 'Which characters are in the typeface?', hierarchy: 'What size should each part be?', 'type-use': 'How should I set text?',
  grid: 'Where do things line up on a page?', device: 'What graphics can I add?', icons: 'What do our icons look like?', illustration: 'How do we draw?',
  photography: 'What should our pictures show?', 'image-rules': 'How do I choose a picture?', motion: 'How do things move?',
  applications: 'What should my piece look like?', 'in-use': 'How does it look on real things?', accessibility: 'Can everyone use it?', checklist: 'What should I check before it goes out?',
  faq: 'What do people ask us?', legal: 'What must I say about trademarks?', contact: 'Who can I ask?'
}
const isQuestion = (line) => /\?\s*$/.test(line)

const drawWords = (k, page, y) => {
  const { id, notes } = page.section
  const text = page.section.text.flatMap((line) => line.split('\n'))
  const inline = KEYED.has(id) ? notes : []
  const lines = text.length && isQuestion(text[0]) ? text : [ASKING.has(id) && !text.length ? null : QUESTIONS[id], ...text].filter(Boolean)
  const width = W - M - COL
  const bottom = fitted(k.s.body, k.s.body * 0.8, 330, (at, dry) => {
    let top = y
    lines.forEach((line, index) => {
      if (index) top += isQuestion(line) ? at * 1.6 : at * (isQuestion(lines[index - 1]) ? 0.55 : 0.9)
      top = isQuestion(line) ? drawQuestion(k, line, COL, top, width, at, dry) : drawAnswer(k, line, COL, top, width, at, dry)
    })
    if (inline.length) top = k.para(inline.map((note, index) => (index ? note : `Note: ${note}`)), COL, top + at * 0.8, width, { size: at * 0.88, colour: k.muted, dry }).bottom
    return top - (dry ? y : 0)
  })
  if (!KEYED.has(id) && notes.length) drawTip(k, { x: M, y, width: COL - M - 20, height: FOOT - y }, notes)
  return lines.length || inline.length ? bottom : y - 28
}
const drawTip = (k, box, notes) => {
  const colour = secondOn(k)
  star(k, box.x + 9, box.y + 8, 9, colour)
  k.text('Good to know', box.x + 23, box.y + 15, { size: k.s.body, colour: readable(k, colour), maxWidth: box.width - 23 })
  const y = box.y + 22
  const words = k.para(notes, box.x + 11, y + 13, box.width - 20, { size: k.s.small, colour: k.muted, line: 1.42, maxHeight: box.height - 48 })
  const [right, bottom, r] = [box.x + box.width, words.bottom + 12, 13]
  k.path(`M${n(box.x)} ${n(y)}H${n(right - r)}a${r} ${r} 0 0 1 ${r} ${r}V${n(bottom - r)}a${r} ${r} 0 0 1 ${-r} ${r}H${n(box.x + r)}a${r} ${r} 0 0 1 ${-r} ${-r}Z`, { stroke: colour, width: 1.4 })
}

const footer = (k, page) => {
  const { name, title, edition } = page.book
  const y = H - 36
  k.text(edition, M, y, { size: k.s.label, colour: k.muted, maxWidth: 260 })
  const end = k.text(`  |  ${page.number}`, W - M, y, { size: k.s.label, font: 'strong', colour: k.muted, anchor: 'end' })
  const own = k.text(title, end.x - 3, y, { size: k.s.label, font: 'strong', colour: k.muted, anchor: 'end', maxWidth: 260 })
  if (!title.includes(name)) k.text(name, own.x - 4, y, { size: k.s.label, colour: k.muted, anchor: 'end', maxWidth: own.x - 330 })
}
const heading = (k, value, { continued = false } = {}) => {
  const colour = leadOn(k, 3)
  const title = k.text(value, M, 79, { size: k.s.title, font: 'title', colour, min: 20, maxWidth: FULL - (continued ? 130 : 0) })
  if (continued) k.text('(continued)', title.x + title.width + 9, 79, { size: 24, font: 'title', colour })
  k.rule(M, RULE, W - M, RULE, { stroke: k.muted, width: 0.8 })
}
/** "Chapter: Section" on a chapter's first page, unless the two say the same word. */
const titleOf = ({ chapter, section }) => {
  if (chapter.sections[0].id !== section.id) return section.title
  const stem = chapter.label.toLowerCase().split(' ').reduce((long, word) => (word.length > long.length ? word : long)).slice(0, 3)
  return section.title.toLowerCase().includes(stem) ? section.title : `${chapter.label}: ${section.title}`
}

/** Items as questions with their answers. */
const drawAnswers = (ask) => (k, box, book, { items }) => {
  fitted(k.s.body, 8, box.height, (at, dry) => {
    let y = box.y
    items.forEach((item, index) => {
      const { question, answer } = ask(item)
      y = drawQuestion(k, question, box.x, y + (index ? at * 2 : 0), box.width, at, dry)
      if (answer) y = drawAnswer(k, answer, box.x, y + at * 0.55, box.width, at, dry)
    })
    return y - (dry ? box.y : 0)
  })
}
const drawPurpose = (k, box, book) => { fitted(k.s.body, 8, box.height, (at, dry) => drawAnswer(k, book.about.purpose, box.x, box.y, box.width, at, dry) - (dry ? box.y : 0)) }
const drawLegal = (k, box, book) => {
  const { text, lines } = book.guidance.legal
  fitted(k.s.body, 8, box.height, (at, dry) => {
    const first = text ? drawAnswer(k, text, box.x, box.y, box.width, at, dry) + at * 1.4 : box.y
    return k.para(lines, box.x, first, box.width, { size: at * 0.88, colour: k.muted, line: 1.45, dry }).bottom - (dry ? box.y : 0)
  })
}
const STATEMENTS = { Mission: 'What is our mission?', Vision: 'What is our vision?', Positioning: 'Where do we stand?', 'Brand idea': 'What idea holds it together?' }
const bare = (value) => String(value).replace(/[.!]$/, '')

/** Labels set right, what they stand for set left, under a heading for each group. */
const drawReferences = (groupsOf) => (k, box, book, { items }) => {
  const at = box.width * 0.2
  const colour = leadOn(k)
  fitted(k.s.body, 8, box.height, (size, dry) => {
    let y = box.y
    groupsOf(book, items).forEach(({ title, text, rows }, index) => {
      if (index) y += size * 2
      if (title) y = drawQuestion(k, title, box.x, y, box.width, size, dry) + size * 0.55
      if (text) y = drawAnswer(k, text, box.x, y, box.width, size, dry) + size * 0.9
      for (const [label, value] of rows) {
        if (label) k.para(label, box.x, y, at, { size, colour, anchor: 'end', dry })
        y = k.para(value, box.x + at + 14, y, box.width - at - 14, { size, dry }).bottom + size * 0.65
      }
    })
    return y - size * 0.65 - (dry ? box.y : 0)
  })
}
const rowsOf = (lists) => lists.flatMap(([label, values]) => values.map((value, index) => [index ? '' : label, value]))
const rulesOf = (rules) => [{ rows: rowsOf([['Do:', rules.do]]) }, { rows: rowsOf([['Don’t:', rules.dont]]) }].filter((group) => group.rows.length)

const drawLine = (k, box, book, { items }) => {
  const each = Math.min(box.height / items.length, 110)
  const colour = leadOn(k, 3)
  items.forEach((item, index) => {
    const y = box.y + index * each
    star(k, box.x + 11, y + 15, 11, colour)
    k.para(item, box.x + 32, y, box.width - 32, { size: k.s.title * 0.86, font: 'title', line: 1.15, colour, maxHeight: each - 14, min: 24 })
  })
}

/** Old and wrong logos, loose on the page, each with one line through it. */
const drawStruck = (k, box, book, { items }) => {
  const caption = 26
  const columns = box.width > box.height * 1.2 ? 4 : 2
  const rows = Math.ceil(items.length / columns)
  // The middle of each tile, without the margin that holds its red mark.
  const crop = { x: 14, y: 54, width: MISUSE_TILE.width - 28, height: MISUSE_TILE.height - 108 }
  cells({ ...box, height: Math.min(box.height, rows * 170) }, items.length, { columns, gap: 36, rowGap: 18 }).forEach((cell, index) => {
    const scale = Math.min(cell.width / crop.width, (cell.height - caption) / crop.height)
    const [w, h] = [crop.width * scale, crop.height * scale]
    k.para(MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`, cell.x, cell.y, cell.width, { colour: k.muted, line: 1.1, size: k.s.small, min: 7, maxHeight: caption - 4 })
    const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('struck') })
    if (tile) k.group({ clip: { x: cell.x, y: cell.y + caption, width: w, height: h } }, (outer) => outer.group({ x: cell.x - crop.x * scale, y: cell.y + caption - crop.y * scale, scale }, (inner) => inner.raw(tile.art)))
    k.rule(cell.x, cell.y + caption + h * 0.06, cell.x + w, cell.y + caption + h * 0.94, { stroke: k.ink, width: 1.8 })
  })
}

const inksOf = (entry) => { const inks = new Map(Array.from(entry.cmyk.matchAll(/([CMYK])\s*(\d+)/gi), ([, ink, amount]) => [ink.toUpperCase(), amount])); return Array.from('CMYK', (ink) => inks.get(ink) ?? '0').join(' / ') }
const madeFor = (book) => (book.brand.logoPolicy ? Object.entries(book.brand.colourways ?? {}) : []).map(([id, spec]) => ({ paint: id, label: spec.label ?? id, ground: book.palette.find((entry) => entry.key === spec.ground) })).filter((way) => way.ground)

/** The same logos twice, for process inks and for spot inks or screen, with a line from each colour to its values. */
const drawCallouts = (k, box, book) => {
  const made = madeFor(book)
  const ways = (made.length > 1 ? made : logoGrounds(book, 5).map((ground) => ({ ground, label: `Logo on ${ground.name}` }))).slice(0, 5)
  const middle = box.x + box.width / 2
  const w = box.width / 2 - 30
  const head = 38
  const each = Math.min((box.height - head) / ways.length, 142)
  const size = k.s.label * 0.94
  const spot = book.palette.some((entry) => entry.pantone)
  k.path(`M${n(middle + 12)} ${n(box.y)}H${n(middle)}V${n(box.y + head + each * ways.length)}`, { stroke: k.ink })
  ;[['CMYK', inksOf], spot ? ['Pantone', (entry) => entry.pantone ?? entry.name] : ['Screen', (entry) => entry.hex]].forEach(([title, valueOf], column) => {
    const x = column ? middle + 24 : box.x
    k.text(title, x, box.y + 14, { size: k.s.body })
    ways.forEach(({ ground, label, paint }, index) => {
      const y = box.y + head + index * each
      k.text(label, x, y + 8, { size, colour: k.muted, maxWidth: w })
      const plate = { x: x + 20, y: y + 32, width: w * 0.62, height: each - 54 }
      const p = k.on(ground.hex)
      if (k.contrast(ground.hex, k.ground) >= 1.06) k.rect(plate.x, plate.y, plate.width, plate.height, { fill: ground.hex })
      const logo = p.logo({ x: plate.x + plate.width * 0.12, y: plate.y + plate.height * 0.14, width: plate.width * 0.76, height: plate.height * 0.72 }, { paint })
      const way = logo.paint?.colourway && book.brand.colourways[logo.paint.colourway]
      const colours = [...new Set((way ? (way.all ? [way.all] : Object.values(way.roles ?? {})) : [logo.paint?.colour]).filter(Boolean).map((value) => k.c(value).toUpperCase()))].slice(0, 3)
      const edge = plate.x + plate.width
      const spots = [
        { text: [x, y + 22], out: `M${n(x + 6)} ${n(y + 26)}V${n(logo.y + logo.height * 0.35)}H${n(plate.x)}`, into: `M${n(plate.x)} ${n(logo.y + logo.height * 0.35)}H${n(logo.x - 3)}` },
        { text: [edge + 14, logo.y + logo.height * 0.3 + 3], out: `M${n(edge)} ${n(logo.y + logo.height * 0.3)}H${n(edge + 11)}`, into: `M${n(logo.x + logo.width + 3)} ${n(logo.y + logo.height * 0.3)}H${n(edge)}` },
        { text: [edge + 14, logo.y + logo.height * 0.9 + 3], out: `M${n(edge)} ${n(logo.y + logo.height * 0.9)}H${n(edge + 11)}`, into: `M${n(logo.x + logo.width + 3)} ${n(logo.y + logo.height * 0.9)}H${n(edge)}` }
      ]
      colours.forEach((hex, spot) => {
        const entry = book.palette.find((item) => item.hex === hex)
        k.path(spots[spot].out, { stroke: k.ink, width: 0.7 })
        p.path(spots[spot].into, { stroke: p.ink, width: 0.7 })
        k.text(entry ? valueOf(entry) : hex, ...spots[spot].text, { size, maxWidth: x + w + 18 - spots[spot].text[0], min: 6.5 })
      })
    })
  })
}

/** Swatches by group, with their values as right-set labels. */
const drawSwatches = (k, box, book, { items }) => {
  const groups = Map.groupBy(items, (entry) => entry.group)
  const rows = [...groups.values()].reduce((sum, list) => sum + Math.ceil(list.length / 2), 0)
  const each = Math.min(118, (box.height - groups.size * 34) / rows)
  const w = (box.width - 30) / 2
  let y = box.y
  for (const [group, list] of groups) {
    capital(k, group, box.x, y + 10, { maxWidth: box.width })
    y += 20
    list.forEach((entry, index) => {
      const cell = { x: box.x + (index % 2) * (w + 30), y: y + Math.floor(index / 2) * each }
      const [sw, sh] = [w * 0.34, each - 20]
      k.rect(cell.x, cell.y, sw, sh, { fill: entry.hex, stroke: k.ink, width: 1 })
      const size = Math.min(k.s.small, (sh - 2) / 7)
      const x = cell.x + sw + 58
      const head = k.text(entry.name, cell.x + sw + 14, cell.y + size, { size: size * 1.1, font: 'strong', maxWidth: w - sw - 14 })
      const values = [['Pantone', entry.pantone?.replace(/^Pantone\s+/i, '')], ['CMYK', `${inksOf(entry)}${entry.converted ? ' *' : ''}`], ['RGB', entry.rgb.split(' ').join(' / ')], ['Hex', entry.hex]].filter(([, value]) => value)
      values.forEach(([label, value], line) => {
        const base = head.y + size * 1.55 * (line + 1)
        k.text(`${label}:`, x, base, { size: size * 0.94, colour: leadOn(k), anchor: 'end' })
        k.text(value, x + 6, base, { size: size * 0.94, maxWidth: cell.x + w - x - 6 })
      })
    })
    y += Math.ceil(list.length / 2) * each + 14
  }
}

/** One rounded frame holding a row for each logo: artwork, a dotted line, what it is for. */
const drawSuite = (rowOf) => (k, box, book, { items }) => {
  const each = Math.min(box.height / items.length, 112)
  const colour = secondOn(k)
  const split = box.x + box.width * 0.49
  const height = each * items.length
  k.rect(box.x, box.y, box.width, height, { stroke: colour, width: 1.6, radius: 13 })
  k.rule(split, box.y + 12, split, box.y + height - 12, { stroke: k.muted, dash: '1.5 3' })
  items.forEach((item, index) => {
    const y = box.y + index * each
    if (index) k.rule(box.x + 12, y, box.x + box.width - 26, y, { stroke: k.muted, dash: '1.5 3' })
    const { logo, paint, label, text } = rowOf(book, item)
    // A version made for a coloured ground is shown on it.
    const ground = k.c(book.brand.colourways?.[paint]?.ground ?? 'reverse')
    const on = k.contrast(ground, k.c('reverse')) > 1.2 ? k.panel({ x: box.x + 10, y: y + 8, width: box.width * 0.46, height: each - 16 }, ground, { radius: 0 }) : k
    on.logo({ x: box.x + 18, y: y + each * 0.2, width: box.width * 0.4, height: each * 0.6 }, { logo, paint, align: 'start' })
    const x = split + 24
    const width = box.x + box.width - x - 18
    const size = Math.min(k.s.body, each * 0.17)
    const lines = [{ value: `**${label}**` }, { value: text }].filter((line) => line.value)
    const total = k.para(lines.map((line) => line.value), x, y, width, { size, line: 1.35, gap: 0.2, min: 7, maxHeight: each - 12, dry: true }).height
    k.para(lines.map((line) => line.value), x, y + (each - total) / 2, width, { size, line: 1.35, gap: 0.2, min: 7, maxHeight: each - 12 })
  })
}
const logoFor = (book, key) => book.logos.find((entry) => entry.key === key || entry.options.signature === key) ?? book.logo
const versionRow = (book, logo) => ({ logo, label: logo.label.replace(/^\w/, (letter) => letter.toUpperCase()), text: book.brand.signatures?.find((entry) => entry.id === logo.options.signature)?.use })
const fileRow = (book, item) => ({ logo: logoFor(book, item.logo), paint: item.paint, label: item.label, text: [item.use, item.formats.join(', ')].filter(Boolean).join('\n') })

const framed = (k, x, y, w, h) => { const colour = leadOn(k, 1.9); k.rect(x + 2.5, y + 2.5, w - 5, h - 5, { fill: k.ground, stroke: colour, width: 5 }) }
const arrow = (k, x1, x2, y) => { k.rule(x1, y, x2 - 9, y, { stroke: k.muted, width: 1.8 }); k.path(`M${n(x2)} ${n(y)}l-11 -4.5v9z`, { fill: k.muted }) }
const centred = (k, value, box, size) => {
  const options = { size, colour: k.muted, line: 1.3, anchor: 'middle', maxHeight: box.height, min: 7 }
  const { height } = k.para(value, box.x, box.y, box.width, { ...options, dry: true })
  k.para(value, box.x, box.y + (box.height - height) / 2, box.width, options)
}
/** Heavy frames joined by grey lines: questions down the left, the logo each leads to on the right. */
const drawFrames = (k, box, book, { items }) => {
  const last = items.at(-1).no
  const each = Math.min((box.height - (last ? 26 : 0)) / items.length, 132)
  const w = box.width * 0.42
  const h = each - 26
  items.forEach((item, index) => {
    const y = box.y + index * each
    const right = box.x + box.width - w
    framed(k, box.x, y, w, h)
    centred(k, item.question, { x: box.x + 16, y: y + 13, width: w - 32, height: h - 26 }, k.s.body)
    arrow(k, box.x + w + 6, right - 6, y + h / 2)
    k.text('Yes', (box.x + w + right) / 2 - 4, y + h / 2 - 7, { size: k.s.small, anchor: 'middle' })
    framed(k, right, y, w, h)
    const logo = item.logo && logoFor(book, item.logo)
    if (logo) k.logo({ x: right + 24, y: y + 13, width: w - 48, height: (h - 24) * 0.52 }, { logo })
    const top = y + (logo ? 18 + (h - 24) * 0.52 : 15)
    centred(k, item.yes, { x: right + 14, y: top, width: w - 28, height: y + h - 10 - top }, k.s.small)
    if (index === items.length - 1 && !item.no) return
    const x = box.x + w / 2
    k.rule(x, y + h, x, y + each, { stroke: k.muted, width: 1.8 })
    k.text(item.no ? `No: ${item.no}` : 'No', x + 9, y + h + 17, { size: k.s.small, maxWidth: box.width - w / 2 - 12 })
  })
}
/** The parent logo at the top level and a frame for each product under it. */
const drawLevels = (k, box, book, { items }) => {
  const columns = Math.min(3, items.length)
  const rows = Math.ceil(items.length / columns)
  const each = Math.min(box.height / (rows + 1), 96)
  const h = each - 22
  const top = Math.min(260, box.width)
  const trunk = box.x + 60
  k.rule(trunk, box.y + h, trunk, box.y + rows * each + 4, { stroke: k.muted, width: 1.8 })
  framed(k, box.x, box.y, top, h)
  k.logo({ x: box.x + 22, y: box.y + 17, width: top - 44, height: h - 34 })
  k.text('Parent', box.x + top + 14, box.y + h / 2 + 4, { size: k.s.small, colour: k.muted })
  cells({ ...box, y: box.y + each, height: rows * each }, items.length, { columns, gap: 14, rowGap: 0 }).forEach((cell, index) => {
    framed(k, cell.x, cell.y, cell.width, h)
    centred(k, items[index].name, { x: cell.x + 12, y: cell.y + 9, width: cell.width - 24, height: h - 18 }, k.s.lead)
  })
}

/** The key in the left margin: a chevron, then letters with their notes. */
const drawKey = (k, box, entries) => {
  const colour = leadOn(k, 3)
  k.path(`M${n(box.x + 2)} ${n(box.y + 2)}l12 6.5l-12 6.5`, { stroke: colour, width: 4.4 })
  k.text('Guides', box.x, box.y + 36, { size: k.s.lead * 1.1, colour: k.muted })
  let y = box.y + 50
  for (const [letter, notes] of entries) {
    k.text(letter, box.x, y + 14, { size: k.s.lead * 1.1, font: 'strong', colour: leadOn(k) })
    y = k.para(notes, box.x, y + 21, box.width, { size: k.s.small * 0.92, colour: k.muted, line: 1.35, gap: 0.1, min: 7, maxHeight: Math.max(24, (box.y + box.height - box.y - 50) / entries.length - 24) }).bottom + 9
  }
}
const letters = (index) => String.fromCharCode(65 + index)
const pin = (k, letter, x, y, to) => {
  k.text(letter, x, y + 5, { size: k.s.lead * 1.1, font: 'strong', colour: leadOn(k) })
  if (to) k.rule(x + 14, y, to, y, { stroke: k.muted, width: 0.7 })
}

/** Two slides carrying the type sizes, lettered, with the specification in the margin. */
const drawTypeGuide = (k, box, book, { items }) => {
  const key = { x: box.x, y: box.y, width: box.width * KEY - 34, height: box.height }
  drawKey(k, key, items.map((item, index) => [letters(index), [`**${item.label}**`, `Font: ${k.faceName(item.font)}`, item.size && `Size: ${item.size} pt${item.line && item.line < 4 ? ` on ${Math.round(item.size * item.line * 10) / 10}` : ''}`].filter(Boolean)]))
  const x = box.x + box.width * KEY
  const width = box.width - box.width * KEY
  const cover = Math.min(box.height * 0.32, 210)
  const p = k.panel({ x, y: box.y, width, height: cover }, 'primary', { radius: 0 })
  const [first, ...rest] = items
  const caseOf = (item) => ({ font: item.font, caps: item.caps, tracking: item.tracking ?? 0 })
  p.para(first.sample ?? first.label, x + 24, box.y + 30, width - 48, { ...caseOf(first), size: 38, min: 24, colour: largeOn(k, 'primary'), line: 1.12, maxHeight: cover - 86 })
  p.logo({ x: x + width - 174, y: box.y + cover - 50, width: 150, height: 32 }, { align: 'end' })
  pin(k, 'A', x - 20, box.y + 48, x)
  if (!rest.length) return
  const sheet = { x, y: box.y + cover + 18, width, height: Math.min(box.height - cover - 18, rest.length * 92 + 20) }
  k.rect(sheet.x, sheet.y, sheet.width, sheet.height, { stroke: k.muted })
  const biggest = Math.max(...rest.map((item) => item.size ?? 12))
  const each = (sheet.height - 28) / rest.length
  rest.forEach((item, index) => {
    const y = sheet.y + 18 + index * each
    const size = Math.max(9, Math.min(34, each * 0.6) * Math.sqrt((item.size ?? 12) / biggest))
    k.para(item.sample ?? item.label, x + 24, y, width - 48, { ...caseOf(item), size, line: 1.25, min: 7.5, maxHeight: each - 8 })
    pin(k, letters(index + 1), x - 20, y + size * 0.5, x + 18)
  })
}

/** Pages with their columns drawn in, the logo on its mark and a lettered key. */
const drawGridGuide = (k, box, book, { items }) => {
  const mm = (value) => Math.round(value * 10) / 10
  const listed = (say) => items.map((grid) => (items.length > 1 ? `**${grid.label}:** ${say(grid)}` : say(grid)))
  drawKey(k, { x: box.x, y: box.y, width: box.width * KEY - 34, height: box.height }, [
    ['A', ['**Margin**', ...listed((grid) => `${mm(grid.margin)} mm`)]],
    ['B', ['**Columns**', ...listed((grid) => `${grid.columns}, ${mm(grid.gutter)} mm apart`)]],
    ['C', ['**Logo**', 'On the margin, never in between.']]
  ])
  const x = box.x + box.width * KEY
  const width = box.width - box.width * KEY
  const second = secondOn(k)
  const each = box.height / items.length
  items.forEach((grid, index) => {
    const y = box.y + index * each
    capital(k, grid.label, x, y + 10, { maxWidth: width })
    const scale = Math.min((width - 26) / grid.width, (each - 66) / grid.height)
    const sheet = { x, y: y + 40, width: grid.width * scale, height: grid.height * scale }
    const p = k.panel(sheet, 'reverse', { radius: 0, stroke: k.ink })
    const [margin, gutter] = [grid.margin * scale, grid.gutter * scale]
    const live = { x: sheet.x + margin, y: sheet.y + margin, width: sheet.width - 2 * margin, height: sheet.height - 2 * margin }
    const column = (live.width - gutter * (grid.columns - 1)) / grid.columns
    for (let i = 0; i < grid.columns; i++) p.rect(live.x + i * (column + gutter), live.y, column, live.height, { stroke: '#D92D20', width: 0.7, opacity: 0.5 })
    const place = grid.logo ?? 'top-right'
    const size = p.logoSize({ width: Math.min(live.width * 0.34, 170), height: live.height * 0.16 })
    const at = { x: place.endsWith('left') ? live.x : live.x + live.width - size.width, y: place.startsWith('top') ? live.y : live.y + live.height - size.height, ...size }
    p.logo(at)
    const mark = place.endsWith('left') ? at.x : at.x + at.width
    p.rule(mark, sheet.y - 8, mark, sheet.y + sheet.height, { stroke: second, width: 1.4, dash: '4 3' })
    k.text('C', mark, sheet.y - 11, { size: k.s.lead, font: 'strong', colour: leadOn(k), anchor: 'middle' })
    pin(k, 'A', x - 20, sheet.y + margin, live.x)
    pin(k, 'B', x - 20, sheet.y + sheet.height * 0.5, live.x + column / 2)
  })
}

/** Finished pieces in plain outlines, each named in small capitals. */
const drawOutlined = (k, box, book, { items }) => {
  const columns = box.width > box.height * 1.4 ? 3 : 2
  const w = (box.width - 18 * (columns - 1)) / columns
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => items.slice(row * columns, (row + 1) * columns))
  const room = box.height - rows.length * 44
  const tallest = (row, most) => Math.max(...row.map((item) => Math.min(most, w * item.height / item.width)))
  let most = 280
  while (rows.reduce((sum, row) => sum + tallest(row, most), 0) > room) most *= 0.95
  let y = box.y
  for (const row of rows) {
    row.forEach((item, index) => {
      const x = box.x + index * (w + 18)
      capital(k, item.label ?? item.id, x, y + 10, { maxWidth: w })
      const scale = Math.min(w / item.width, most / item.height)
      const [width, height] = [item.width * scale, item.height * scale]
      k.nested(`templates/${item.id}`, { x, y: y + 20, width, height }, { frame: false })
      k.rect(x, y + 20, width, height, { stroke: k.ink })
    })
    y += tallest(row, most) + 44
  }
}

/** A van from the side and the back, and both faces of a badge, drawn only in outline. */
const drawFleet = (k, box, book) => {
  drawKey(k, { x: box.x, y: box.y, width: box.width * KEY - 34, height: box.height }, [
    ['A', ['A plain vehicle with the logo on both sides, on the flat part of the panel.']],
    ['B', ['The logo again on the back, under the window.']],
    ['C', ['A badge: logo and name in front, the address on the back.']]
  ])
  const x = box.x + box.width * KEY
  const scale = Math.min((box.width - box.width * KEY) / 573, box.height / 440)
  k.group({ x, y: box.y, scale }, (g) => {
    const ink = { stroke: g.ink, width: 1.3 }
    const body = { ...ink, fill: 'reverse' }
    const p = g.on('reverse')
    const wheel = (cx, cy) => { g.circle(cx, cy, 27, { fill: g.ink }); g.circle(cx, cy, 15, body) }
    g.path('M12 176V50q0 -14 14 -14H232q24 0 38 16l34 42q38 6 48 14q8 8 8 24v36q0 8 -10 8H20q-8 0 -8 -8Z', body)
    g.path('M212 52h18q15 0 24 11l26 33H212Z', { ...ink, fill: 'light' })
    g.path('M200 36V170M206 112h16', ink)
    wheel(84, 180)
    wheel(292, 180)
    p.logo({ x: 28, y: 66, width: 160, height: 56 })
    g.path('M402 178V56q0 -20 20 -20H526q20 0 20 20V178q0 8 -8 8H410q-8 0 -8 -8Z', body)
    g.path('M416 58q0 -10 10 -10H466V88H416ZM482 48H522q10 0 10 10V88H482Z', { ...ink, fill: 'light' })
    g.path('M474 36V96M474 146V186M402 166H546', ink)
    g.rect(414, 186, 24, 20, { fill: g.ink })
    g.rect(510, 186, 24, 20, { fill: g.ink })
    p.logo({ x: 424, y: 102, width: 100, height: 38 })
    const [front, back] = [{ x: 0.5, y: 270 }, { x: 294, y: 270 }]
    for (const [side, at] of [['Front', front], ['Back', back]]) {
      g.text(side, at.x + (side === 'Front' ? 26 : 0), at.y - 14, { size: g.s.small, caps: true, colour: leadOn(g) })
      g.rect(at.x, at.y, 278, 168, body)
      g.rect(at.x + 109, at.y + 14, 60, 9, { ...ink, radius: 4.5 })
    }
    p.logo({ x: front.x + 14, y: front.y + 36, width: 150, height: 50 }, { align: 'start' })
    p.rect(front.x + 186, front.y + 34, 76, 92, ink)
    p.text('First and last name', front.x + 14, front.y + 142, { size: g.s.lead, font: 'strong', maxWidth: 160 })
    p.text(book.name, back.x + 139, back.y + 52, { size: g.s.lead, font: 'strong', anchor: 'middle', maxWidth: 250, min: 6 })
    p.rule(back.x + 14, back.y + 62, back.x + 264, back.y + 62, { stroke: p.ink })
    p.para(['Department', 'Street and number', 'Town and postcode', 'Telephone'], back.x + 20, back.y + 74, 238, { size: g.s.small, anchor: 'middle', gap: 0.1, line: 1.4 })
    for (const [letter, at] of [['A', [0, 26]], ['B', [386, 26]], ['C', [0, 256]]]) g.text(letter, ...at, { size: g.s.lead * 1.1, font: 'strong', colour: leadOn(g) })
  })
}

/** Grey outlines on the left; on the right, the first ones at work on a slide and a page. */
const drawTools = (k, box, book, { items }) => {
  const colour = leadOn(k)
  const icon = (at, item, tone) => { const size = item.size ?? book.brand.icons.size ?? 64; k.raw(`<g color="${tone}">`); k.nested(`icons/${item.id}`, at, { width: size, height: size, frame: false }); k.raw('</g>') }
  const height = Math.min(box.height, 470)
  const left = { x: box.x, y: box.y + 28, width: box.width * 0.4, height: height - 28 }
  k.text('sample icons', box.x, box.y + k.s.lead * 0.92, { size: k.s.lead * 1.1, font: 'title', colour, maxWidth: left.width })
  const rows = Math.ceil(items.length / 3)
  cells({ ...left, height: Math.min(left.height, rows * 92) }, items.length, { columns: 3, gap: 14, rowGap: 8 }).forEach((cell, index) => {
    const side = Math.min(cell.width * 0.72, cell.height - 18)
    icon({ x: cell.x, y: cell.y, width: side, height: side }, items[index], k.muted)
    k.text(String(items[index].title ?? items[index].label ?? items[index].id).replaceAll('-', ' '), cell.x, cell.y + side + 12, { size: k.s.label, colour: k.muted, maxWidth: cell.width + 10, min: 6.5 })
  })
  const x = box.x + box.width * 0.47
  const width = box.width * 0.53
  k.text('icons at work', x, box.y + k.s.lead * 0.92, { size: k.s.lead * 1.1, font: 'title', colour })
  const slide = { x, y: box.y + 28, width, height: Math.min(width * 0.6, height * 0.42) }
  const p = k.panel(slide, 'primary', { radius: 0 })
  const large = k.c(largeOn(k, 'primary'))
  icon({ x: x + 20, y: slide.y + 20, width: slide.height * 0.42, height: slide.height * 0.42 }, items[0], large)
  p.text(book.name, x + 20, slide.y + slide.height - 24, { size: 26, min: 24, font: 'title', colour: large, maxWidth: width - 40 })
  const page = { x, y: slide.y + slide.height + 16, width, height: Math.min(box.y + height - slide.y - slide.height - 16, 230) }
  k.rect(page.x, page.y, page.width, page.height, { stroke: k.muted })
  const shown = items.slice(1, 4)
  const each = (page.height - 28) / Math.max(shown.length, 1)
  shown.forEach((item, index) => {
    const y = page.y + 14 + index * each
    const side = Math.min(each - 12, 46)
    icon({ x: x + 18, y, width: side, height: side }, item, colour)
    for (const [row, share] of [[0, 0.62], [1, 0.5]]) k.rule(x + 34 + side, y + side * 0.36 + row * 11, x + 34 + side + (width - 70 - side) * share, y + side * 0.36 + row * 11, { stroke: k.line, width: 4 })
  })
}

const drawFaces = (k, box, book, { items }) => {
  const weights = items.reduce((sum, face) => sum + face.weights.length, 0)
  const each = Math.min(96, (box.height - items.length * 44) / weights)
  const at = box.width * 0.2
  let y = box.y
  for (const face of items) {
    k.text(face.family, box.x, y + 22, { size: 24, font: face.weights[0].role, colour: leadOn(k, 3), maxWidth: box.width })
    k.rule(box.x, y + 31, box.x + box.width, y + 31)
    y += 44
    for (const weight of face.weights) {
      const size = Math.min(17, each * 0.24)
      k.text(`${weight.name}:`, box.x + at, y + size * 0.8, { size: k.s.small, colour: leadOn(k), anchor: 'end', maxWidth: at })
      k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789'], box.x + at + 14, y, box.width - at - 14, { size, font: weight.role, line: 1.3, gap: 0, maxHeight: each - 6 })
      y += each
    }
  }
}

const drawLinks = (k, box, book) => {
  const { email, url } = book.about.contact
  const colour = secondOn(k)
  const rows = [['Email', email], ['Website', url], ...book.social.map((entry) => [entry.label ?? entry.network, entry.url ?? entry.handle])].filter(([label, value]) => label && value)
  rows.slice(0, Math.floor(box.height / 30)).forEach(([label, value], index) => {
    const y = box.y + 14 + index * 30
    const lead = k.text(`${label}:`, box.x, y, { size: k.s.body * 1.1 })
    const link = k.text(value.replace(/^https?:\/\/|\/$/g, ''), lead.x + lead.width + 6, y, { size: k.s.body * 1.1, font: 'strong', colour: readable(k, colour), maxWidth: box.width - lead.width - 8 })
    k.rule(link.x, y + 3, link.x + link.width, y + 3, { stroke: colour })
  })
}

// Sections whose figure is itself questions, and those that keep a key in the left margin.
const ASKING = new Set(['strategy', 'values', 'personality', 'faq'])
const KEYED = new Set(['hierarchy', 'grid', 'in-use'])
// How tall a drawing may be: the rest of the page stays empty, as on any page that has said enough.
const HEIGHTS = {
  introduction: 300, logo: 230, symbol: 260, construction: 420, 'clear-space': 340, 'minimum-size': 250, placement: 360, partners: 260, 'app-icon': 420, device: 430,
  proportions: 300, pairs: 480, shades: 480, contrast: 480, characters: 480, weights: 420, illustration: 420, photography: 520, motion: 360, checklist: 560, accessibility: 480
}

export default {
  id: 'question-pages',
  label: 'Question pages',
  description: 'Letter pages set as questions and answers in one column, with tips and lettered keys in the left margin.',
  width: W,
  height: H,
  theme: {
    sizes: { cover: 43, title: 32, heading: 20, lead: 15, body: 12.5, small: 11, label: 10 },
    ground: 'reverse',
    radius: 0
  },
  figures: {
    introduction: 'question-pages-purpose', strategy: 'question-pages-statements', values: 'question-pages-values', personality: 'question-pages-traits', faq: 'question-pages-answers',
    voice: 'question-pages-voice', messages: 'question-pages-lines', words: 'question-pages-words', naming: 'question-pages-naming', 'type-use': 'question-pages-type-rules', 'image-rules': 'question-pages-image-rules',
    versions: 'question-pages-suite', files: 'question-pages-files', decision: 'question-pages-frames', products: 'question-pages-levels', 'logo-colour': 'question-pages-callouts', misuse: 'question-pages-struck',
    palette: 'question-pages-swatches', typefaces: 'question-pages-faces', hierarchy: 'question-pages-type-guide', grid: 'question-pages-grid-guide', icons: 'question-pages-tools',
    applications: 'question-pages-outlined', 'in-use': 'question-pages-fleet', legal: 'question-pages-small-print', contact: 'question-pages-links'
  },
  own: {
    introduction: { 'question-pages-purpose': { label: 'Plain paragraphs', draw: drawPurpose } },
    strategy: { 'question-pages-statements': { label: 'Questions and answers', capacity: 4, draw: drawAnswers(({ title, text }) => ({ question: STATEMENTS[title] ?? title, answer: text })) } },
    values: { 'question-pages-values': { label: 'Questions and answers', capacity: 8, draw: drawAnswers(({ title, text }) => ({ question: `What do we mean by “${bare(title)}”?`, answer: text })) } },
    personality: { 'question-pages-traits': { label: 'Questions and answers', capacity: 8, draw: drawAnswers(({ title, text }) => ({ question: `What does “${bare(title)}” look like?`, answer: text })) } },
    faq: { 'question-pages-answers': { label: 'Questions and answers', capacity: 8, draw: drawAnswers((item) => item) } },
    voice: { 'question-pages-voice': { label: 'Principles with labelled lines', capacity: 4, draw: drawReferences((book, items) => items.map((item) => ({ title: item.title, text: item.text, rows: rowsOf([['Do:', item.do], ['Don’t:', item.dont]]) }))) } },
    messages: { 'question-pages-lines': { label: 'Large lines with a star', capacity: 5, draw: drawLine } },
    words: { 'question-pages-words': { label: 'Labelled lines', draw: drawReferences((book) => { const { use, avoid } = book.guidance.voice; return [{ rows: rowsOf([['We say:', use]]) }, { rows: rowsOf([['We don’t say:', avoid]]) }].filter((group) => group.rows.length) }) } },
    naming: { 'question-pages-naming': { label: 'Labelled lines', draw: drawReferences((book) => rulesOf(book.guidance.naming)) } },
    'type-use': { 'question-pages-type-rules': { label: 'Labelled lines', draw: drawReferences((book) => rulesOf(book.guidance.type)) } },
    'image-rules': { 'question-pages-image-rules': { label: 'Labelled lines', draw: drawReferences((book) => rulesOf(book.imagery)) } },
    versions: { 'question-pages-suite': { label: 'Rows in a rounded frame', capacity: 6, draw: drawSuite(versionRow) } },
    files: { 'question-pages-files': { label: 'Rows in a rounded frame', capacity: 6, draw: drawSuite(fileRow) } },
    decision: { 'question-pages-frames': { label: 'Heavy frames and arrows', capacity: 5, draw: drawFrames } },
    products: { 'question-pages-levels': { label: 'Levels in heavy frames', capacity: 12, draw: drawLevels } },
    'logo-colour': { 'question-pages-callouts': { label: 'Values on lines, in two systems', draw: drawCallouts } },
    misuse: { 'question-pages-struck': { label: 'Loose logos struck through', capacity: 8, draw: drawStruck } },
    palette: { 'question-pages-swatches': { label: 'Swatches with labelled values', capacity: 12, draw: drawSwatches } },
    typefaces: { 'question-pages-faces': { label: 'Alphabets with labels', capacity: 2, draw: drawFaces } },
    hierarchy: { 'question-pages-type-guide': { label: 'Lettered slides with a key', capacity: 7, draw: drawTypeGuide } },
    grid: { 'question-pages-grid-guide': { label: 'Lettered pages with a key', capacity: 2, draw: drawGridGuide } },
    icons: { 'question-pages-tools': { label: 'Outlines and icons at work', capacity: 15, draw: drawTools } },
    applications: { 'question-pages-outlined': { label: 'Named outlines', capacity: 6, draw: drawOutlined } },
    'in-use': { 'question-pages-fleet': { label: 'Vehicle and badge outlines', draw: drawFleet } },
    legal: { 'question-pages-small-print': { label: 'Paragraph and small print', draw: drawLegal } },
    contact: { 'question-pages-links': { label: 'Labelled links', draw: drawLinks } }
  },
  cover: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'primary', { radius: 0 })
    const colour = largeOn(k, 'primary')
    const { name, title, edition, date, about } = page.book
    const head = p.para(title.includes(name) ? title : [name, title], M, 286, FULL, { size: k.s.cover, font: 'title', line: 1.22, gap: 0, colour, maxHeight: 220, min: 24 })
    if (about.tagline) p.para(about.tagline, M, head.bottom + 26, FULL, { size: 24, font: 'light', colour, line: 1.3, min: 24, maxHeight: 64 })
    p.logo({ x: W - M - 210, y: H - M - 66, width: 210, height: 66 }, { align: 'end', valign: 'bottom' })
    p.para([edition, date].filter(Boolean), M, H - M - 62, 380, { size: 24, font: 'light', colour, line: 1.25, gap: 0, min: 24, maxHeight: 64 })
  },
  contents: (k, page) => {
    heading(k, 'Contents')
    const colour = leadOn(k)
    const rows = page.contents.reduce((sum, chapter) => sum + chapter.sections.length + 2.1, 0)
    const step = Math.min(20, (FOOT - TOP) / rows)
    const size = Math.min(k.s.body * 1.08, step * 0.7)
    let y = TOP + size * 0.8
    const line = (label, number, x, options) => {
      k.text(label, x, y, { size, maxWidth: 370, ...options })
      k.text(String(number), 603, y, { size, colour: k.muted })
      y += step
    }
    for (const chapter of page.contents) {
      line(chapter.label, chapter.page, COL, { font: 'strong', colour })
      for (const section of chapter.sections) line(section.title, section.page, COL + 13, { colour: k.muted })
      y += step * 1.1
    }
    footer(k, page)
  },
  section: (k, page) => {
    const { id } = page.section
    const continued = page.part > 1
    heading(k, titleOf(page), { continued })
    const y = continued ? TOP : drawWords(k, page, TOP) + 28
    const x = KEYED.has(id) ? M : COL
    page.figure({ x, y: id === 'introduction' ? y - 16 : y, width: W - M - x, height: Math.min(FOOT - y, HEIGHTS[id] ?? 720) })
    footer(k, page)
  },
  closing: (k, page) => {
    const { name, about, edition, guidance } = page.book
    const colour = leadOn(k, 3)
    star(k, M + 9, 200, 10, colour)
    k.para(about.tagline ?? name, M + 26, 183, 560, { size: k.s.title * 0.92, font: 'title', line: 1.15, colour, maxHeight: 120, min: 24 })
    const { email, url } = about.contact
    const lines = [email, url?.replace(/^https?:\/\/|\/$/g, '')].filter(Boolean)
    const top = H - 80 - lines.length * 16
    k.text(name, M, top, { size: k.s.small, font: 'strong', colour: leadOn(k), maxWidth: 420 })
    lines.forEach((line, index) => k.text(line, M + 17, top + 18 + index * 16, { size: k.s.small, maxWidth: 420 }))
    k.text(edition, M, H - 36, { size: k.s.label, maxWidth: 420 })
    if (guidance.legal.lines.length) k.group({ x: W - 98, y: H - 40, rotate: -90 }, (inner) => inner.para(guidance.legal.lines, 0, 0, 780, { size: 9, line: 1.45, gap: 0, min: 6, maxHeight: 60 }))
  }
}
