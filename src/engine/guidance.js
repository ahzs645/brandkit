// The rules a full brand book states beyond the identity itself: how the brand talks, how much room
// the logo needs, how partners sit beside it, how much of each colour to use, grids, naming, legal
// lines and so on. All of it lives under one optional key, `brand.guidance`, one entry per topic, so
// a topic can be written, edited, copied to another brand or left out on its own.
//
// Pure, no DOM. `guidanceOf` fills every topic out with safe defaults; each topic carries `given`,
// true only when the brand wrote it, so a view or a guidebook can tell a rule from a default.

import { colour, fill, logoOptions } from './brand.js'

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const list = (value) => (Array.isArray(value) ? value : [])
const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {})
const number = (value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)

export const PLACEMENTS = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'top-center', 'bottom-center', 'center']
export const PARTNER_SEPARATORS = ['rule', 'times', 'plus', 'space']
export const PARTNER_ROLES = ['lead', 'joint', 'supporting']

/** The marks a second-mark rule can name besides the logos themselves: the app icon, the symbol and any further symbol. */
export const markOptions = (brand) => [
  ...logoOptions(brand).map((entry) => ({ value: entry.signature ?? entry.key, label: entry.label })),
  ...(brand.symbol && brand.logoPolicy?.standaloneSymbol !== false ? [
    { value: 'symbol', label: 'Symbol' },
    ...(brand.web?.icons === false ? [] : [{ value: 'app-icon', label: 'App icon' }]),
    ...Object.entries(brand.symbols ?? {}).map(([id, symbol]) => ({ value: `symbol:${id}`, label: symbol.title ?? symbol.name ?? id }))
  ] : [])
]

const SIDES = ['top', 'right', 'bottom', 'left']
const share = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null)
const percent = (value) => `${Math.round(value * 100)}%`
const inWords = ({ top, right, bottom, left }) => (top === right && right === bottom && bottom === left
  ? `${percent(top)} of its height`
  : top === bottom && left === right
    ? `${percent(top)} of its height above and below, ${percent(left)} at each side`
    : `${percent(top)} of its height above, ${percent(right)} right, ${percent(bottom)} below, ${percent(left)} left`)
/** The room round one logo: a share of its height for all sides, and any side that differs. */
const roomOf = (entry, base, say) => {
  const ratio = number(entry.ratio) ?? base
  const sides = Object.fromEntries(SIDES.map((side) => [side, share(entry[side]) ?? ratio]))
  return { ratio, ...sides, uniform: SIDES.every((side) => sides[side] === sides.top), measure: say(entry.measure) ?? inWords(sides) }
}
const SPACE_COLUMNS = [['ratio', 'number'], ...SIDES.map((side) => [side, 'share']), ['measure', 'text']]

/** The page shapes shown when a brand gives no grid of its own. */
export const DEFAULT_GRIDS = [
  { id: 'portrait', label: 'Portrait', width: 210, height: 297, columns: 6, rows: 8, margin: 12, gutter: 4 },
  { id: 'landscape', label: 'Landscape', width: 297, height: 210, columns: 12, rows: 6, margin: 12, gutter: 4 },
  { id: 'square', label: 'Square', width: 210, height: 210, columns: 6, rows: 6, margin: 12, gutter: 4 }
]

/**
 * Every topic of `brand.guidance`: its label, what it is for, and the fields an editor offers.
 * A field is [name, kind, details]. Kinds: text, number, lines (one entry per line), pairs (title and
 * text, or the columns given), items (a list of objects with the columns given), object (one of them),
 * choice and choices (from the list given). Columns have kinds of their own: text, long, number,
 * share (a number that may be 0), flag, lines, list (separated by commas), choice, colour, colours, font,
 * logo, and mark (a logo, the symbol, a further symbol or the app icon).
 */
export const GUIDANCE_TOPICS = [
  { id: 'strategy', label: 'Strategy', group: 'Brand', description: 'Vision, positioning and the idea behind the brand.', fields: [['vision', 'text'], ['positioning', 'text'], ['idea', 'text'], ['personality', 'pairs']] },
  { id: 'voice', label: 'Tone of voice', group: 'Brand', description: 'How the brand sounds, with words to use and avoid.', fields: [['summary', 'text'], ['principles', 'pairs', [['title', 'text'], ['text', 'long'], ['do', 'lines'], ['dont', 'lines']]], ['messages', 'lines'], ['use', 'lines'], ['avoid', 'lines']] },
  { id: 'naming', label: 'Name in text', group: 'Brand', description: 'How to write the name in a sentence.', fields: [['text', 'text'], ['do', 'lines'], ['dont', 'lines']] },
  { id: 'clearSpace', label: 'Clear space', group: 'Logo', description: 'The empty room the logo needs, as a share of its height.', fields: [['text', 'text'], ['ratio', 'number'], ['measure', 'text'], ['items', 'items', [['logo', 'logo'], ...SPACE_COLUMNS, ['text', 'long']]]] },
  { id: 'minimumSizes', label: 'Minimum sizes', group: 'Logo', description: 'The smallest each logo may be, in print and on screen.', fields: [['text', 'text'], ['items', 'items', [['label', 'text'], ['logo', 'logo'], ['mm', 'number'], ['px', 'number'], ['by', 'choice', ['width', 'height']]]]] },
  { id: 'marks', label: 'Second marks', group: 'Logo', description: 'A mark with rules of its own, such as an app icon, a badge or a campaign lockup.', fields: [['text', 'text'], ['items', 'items', [['title', 'text'], ['logo', 'mark'], ['text', 'long'], ...SPACE_COLUMNS, ['mm', 'number'], ['px', 'number'], ['by', 'choice', ['width', 'height']], ['colour', 'colour'], ['grounds', 'colours'], ['do', 'lines'], ['dont', 'lines']]]] },
  { id: 'placement', label: 'Logo placement', group: 'Logo', description: 'Where on a page the logo goes.', fields: [['text', 'text'], ['positions', 'choices', PLACEMENTS]] },
  { id: 'partners', label: 'Partner logos', group: 'Logo', description: 'How another organisation’s logo sits beside this one.', fields: [['text', 'text'], ['separator', 'choice', PARTNER_SEPARATORS], ['names', 'lines'], ['rules', 'lines']] },
  { id: 'files', label: 'Logo files', group: 'Logo', description: 'Which file to use, and when.', fields: [['text', 'text'], ['items', 'items', [['label', 'text'], ['use', 'text'], ['formats', 'list'], ['logo', 'logo']]]] },
  { id: 'palette', label: 'Palette groups', group: 'Colour', description: 'Which colours lead, which support and which accent.', fields: [['text', 'text'], ['groups', 'items', [['label', 'text'], ['text', 'long'], ['colours', 'colours']]]] },
  { id: 'proportions', label: 'Colour proportions', group: 'Colour', description: 'Roughly how much of each colour a layout carries.', fields: [['text', 'text'], ['items', 'items', [['colour', 'colour'], ['share', 'number']]]] },
  { id: 'pairs', label: 'Colour pairs', group: 'Colour', description: 'Text and ground colours approved together.', fields: [['text', 'text'], ['items', 'items', [['ground', 'colour'], ['text', 'colours'], ['note', 'text']]]] },
  { id: 'type', label: 'Setting type', group: 'Type', description: 'Hierarchy, alignment and a fallback face.', fields: [['text', 'text'], ['do', 'lines'], ['dont', 'lines'], ['hierarchy', 'items', [['label', 'text'], ['font', 'font'], ['size', 'number'], ['line', 'number'], ['tracking', 'number'], ['caps', 'flag'], ['sample', 'text'], ['use', 'text']]], ['fallback', 'object', [['family', 'text'], ['text', 'text']]]] },
  { id: 'grids', label: 'Grids', group: 'Layout', description: 'Columns, rows and margins for each page shape.', fields: [['text', 'text'], ['items', 'items', [['label', 'text'], ['width', 'number'], ['height', 'number'], ['columns', 'number'], ['rows', 'number'], ['margin', 'number'], ['gutter', 'number'], ['logo', 'choice', PLACEMENTS], ['note', 'text']]]] },
  { id: 'device', label: 'Graphic device', group: 'Graphics', description: 'The supporting shape or pattern, and how to use it.', fields: [['text', 'text'], ['do', 'lines'], ['dont', 'lines']] },
  { id: 'icons', label: 'Icon style', group: 'Graphics', description: 'How icons are drawn.', fields: [['text', 'text'], ['do', 'lines'], ['dont', 'lines']] },
  { id: 'illustration', label: 'Illustration', group: 'Graphics', description: 'What illustrations look like and when to use one.', fields: [['text', 'text'], ['do', 'lines'], ['dont', 'lines']] },
  { id: 'photography', label: 'Photo categories', group: 'Imagery', description: 'The kinds of picture the brand uses.', fields: [['text', 'text'], ['categories', 'pairs']] },
  { id: 'motion', label: 'Motion principles', group: 'Motion', description: 'How things move.', fields: [['text', 'text'], ['principles', 'pairs']] },
  { id: 'accessibility', label: 'Accessibility', group: 'Governance', description: 'Rules that keep work readable for everyone.', fields: [['text', 'text'], ['rules', 'lines']] },
  { id: 'decision', label: 'Which logo?', group: 'Governance', description: 'A short set of yes or no questions that ends at the right version.', fields: [['text', 'text'], ['steps', 'items', [['question', 'text'], ['yes', 'text'], ['no', 'text'], ['logo', 'logo']]]] },
  { id: 'faq', label: 'Questions', group: 'Governance', description: 'Questions people ask, answered.', fields: [['items', 'items', [['question', 'text'], ['answer', 'long']]]] },
  { id: 'checklist', label: 'Checklist', group: 'Governance', description: 'What to check before work goes out.', fields: [['items', 'lines']] },
  { id: 'more', label: 'Other subjects', group: 'Governance', description: 'Anything no other topic covers: signs, uniforms, sound, QR codes. Each subject has its own words and rules.', fields: [['text', 'text'], ['items', 'items', [['title', 'text'], ['text', 'long'], ['do', 'lines'], ['dont', 'lines']]]] },
  { id: 'legal', label: 'Legal', group: 'Governance', description: 'Trademark lines and who approves use.', fields: [['text', 'text'], ['lines', 'lines'], ['approval', 'text']] }
]
export const GUIDANCE_IDS = GUIDANCE_TOPICS.map((topic) => topic.id)

const DEFAULT_ACCESSIBILITY = [
  'Set body text at a contrast of at least 4.5 : 1 with its ground.',
  'Never use colour as the only way to tell things apart.',
  'Align text left, and leave lines unjustified.',
  'Write alternative text for every image that carries meaning.',
  'Use sentence case; keep capitals for short labels.',
  'Keep print body copy at 9 pt or larger.'
]
const DEFAULT_CHECKLIST = [
  'The logo is an original file, with its clear space.',
  'The logo is larger than its minimum size.',
  'Every colour is in the palette.',
  'Text and its ground read well together.',
  'The typefaces and weights are the brand’s.',
  'Images follow the photography rules.'
]
const DEFAULT_TYPE_DO = ['Set text left-aligned with a ragged right edge.', 'Use size and weight, not colour, to show order.', 'Keep lines between 45 and 75 characters.']
const DEFAULT_TYPE_DONT = ['Don’t stretch, outline or shadow letters.', 'Don’t set long passages in capitals.', 'Don’t bring in other typefaces.']

/** `brand.guidance`, filled out. Every topic is present; `given` marks the ones the brand wrote. */
export const guidanceOf = (brand) => {
  const own = object(brand?.guidance)
  const say = (value) => { const found = text(value); return found == null ? null : fill(brand, found) }
  const lines = (value) => list(value).map(say).filter(Boolean)
  const pairs = (value) => list(value).map((entry) => (typeof entry === 'string' ? { title: say(entry), text: null } : { ...object(entry), title: say(entry?.title), text: say(entry?.text) })).filter((entry) => entry.title || entry.text)
  const topic = (id, make) => ({ ...make(object(own[id])), given: own[id] != null && Object.keys(object(own[id])).length > 0 })
  const rules = (entry) => ({ text: say(entry.text), do: lines(entry.do), dont: lines(entry.dont) })
  const clearRatio = number(own.clearSpace?.ratio) ?? 0.25
  return {
    strategy: topic('strategy', (e) => ({ vision: say(e.vision), positioning: say(e.positioning), idea: say(e.idea), personality: pairs(e.personality) })),
    voice: topic('voice', (e) => ({ summary: say(e.summary), principles: pairs(e.principles).map((p) => ({ ...p, do: lines(p.do), dont: lines(p.dont) })), messages: lines(e.messages), use: lines(e.use), avoid: lines(e.avoid) })),
    naming: topic('naming', rules),
    clearSpace: topic('clearSpace', (e) => ({ text: say(e.text) ?? say(brand?.lockup?.clearspaceRecommendation), ratio: clearRatio, measure: say(e.measure) ?? `${percent(clearRatio)} of the logo’s height`,
      items: list(e.items).filter((item) => text(item?.logo)).map((item) => ({ logo: text(item.logo), text: say(item.text), ...roomOf(item, clearRatio, say) })) })),
    minimumSizes: topic('minimumSizes', (e) => ({ text: say(e.text), items: list(e.items).map((item) => ({ label: say(item?.label), logo: text(item?.logo), mm: number(item?.mm), px: number(item?.px), by: item?.by === 'height' ? 'height' : 'width' })).filter((item) => item.mm || item.px) })),
    marks: topic('marks', (e) => ({ text: say(e.text), items: list(e.items).filter((item) => text(item?.title)).map((item) => ({
      title: say(item.title), logo: text(item.logo) || null, text: say(item.text),
      space: SPACE_COLUMNS.some(([key]) => item[key] != null) ? roomOf(item, clearRatio, say) : null,
      mm: number(item.mm), px: number(item.px), by: item.by === 'height' ? 'height' : 'width',
      colour: text(item.colour), grounds: list(item.grounds).filter((key) => brand?.colours?.[key]), do: lines(item.do), dont: lines(item.dont)
    })) })),
    placement: topic('placement', (e) => { const positions = list(e.positions).filter((id) => PLACEMENTS.includes(id)); return { text: say(e.text), positions: positions.length ? positions : ['top-left', 'bottom-right'] } }),
    partners: topic('partners', (e) => ({ text: say(e.text), separator: PARTNER_SEPARATORS.includes(e.separator) ? e.separator : 'rule', names: lines(e.names), rules: lines(e.rules) })),
    files: topic('files', (e) => ({ text: say(e.text), items: list(e.items).map((item) => ({ label: say(item?.label), use: say(item?.use), formats: list(item?.formats).map(String), logo: text(item?.logo), paint: text(item?.paint) })).filter((item) => item.label) })),
    palette: topic('palette', (e) => ({ text: say(e.text), groups: list(e.groups).map((group) => ({ label: say(group?.label), text: say(group?.text), colours: list(group?.colours).filter((key) => brand?.colours?.[key]) })).filter((group) => group.label && group.colours.length) })),
    proportions: topic('proportions', (e) => ({ text: say(e.text), items: list(e.items).map((item) => ({ colour: item?.colour, hex: colour(brand, item?.colour), share: number(item?.share) })).filter((item) => item.share && /^#[0-9a-f]{6}$/i.test(item.hex ?? '')) })),
    pairs: topic('pairs', (e) => ({ text: say(e.text), items: list(e.items).map((item) => ({ ground: item?.ground, text: list(item?.text ?? []).length ? item.text : [item?.text].filter(Boolean), note: say(item?.note) })).filter((item) => item.ground && item.text.length) })),
    type: topic('type', (e) => ({ text: say(e.text), do: lines(e.do).length ? lines(e.do) : DEFAULT_TYPE_DO, dont: lines(e.dont).length ? lines(e.dont) : DEFAULT_TYPE_DONT, hierarchy: list(e.hierarchy).map((h) => ({ label: say(h?.label), font: text(h?.font) ?? 'body', size: number(h?.size), line: number(h?.line), tracking: Number.isFinite(h?.tracking) ? h.tracking : 0, caps: h?.caps === true, sample: say(h?.sample), use: say(h?.use) })).filter((h) => h.label && h.size), fallback: text(e.fallback?.family) ? { family: e.fallback.family, text: say(e.fallback.text) } : null })),
    grids: topic('grids', (e) => { const items = list(e.items).filter((g) => number(g?.width) && number(g?.height)).map((g, i) => ({ id: text(g.id) ?? `grid-${i + 1}`, label: say(g.label) ?? `Grid ${i + 1}`, width: g.width, height: g.height, columns: Math.max(1, Math.round(number(g.columns) ?? 6)), rows: Math.max(1, Math.round(number(g.rows) ?? 1)), margin: Number.isFinite(g.margin) ? g.margin : Math.min(g.width, g.height) * 0.06, gutter: Number.isFinite(g.gutter) ? g.gutter : 0, logo: PLACEMENTS.includes(g.logo) ? g.logo : null, note: say(g.note) })); return { text: say(e.text), items: items.length ? items : DEFAULT_GRIDS.map((g) => ({ ...g, logo: null, note: null })) } }),
    device: topic('device', rules),
    icons: topic('icons', rules),
    illustration: topic('illustration', rules),
    photography: topic('photography', (e) => ({ text: say(e.text), categories: pairs(e.categories) })),
    motion: topic('motion', (e) => ({ text: say(e.text), principles: pairs(e.principles) })),
    accessibility: topic('accessibility', (e) => ({ text: say(e.text), rules: lines(e.rules).length ? lines(e.rules) : DEFAULT_ACCESSIBILITY })),
    decision: topic('decision', (e) => ({ text: say(e.text), steps: list(e.steps).map((s) => ({ question: say(s?.question), yes: say(s?.yes), no: say(s?.no), logo: text(s?.logo) })).filter((s) => s.question) })),
    faq: topic('faq', (e) => ({ items: list(e.items).map((q) => ({ question: say(q?.question), answer: say(q?.answer) })).filter((q) => q.question && q.answer) })),
    checklist: topic('checklist', (e) => ({ items: lines(e.items).length ? lines(e.items) : DEFAULT_CHECKLIST })),
    more: topic('more', (e) => ({ text: say(e.text), items: list(e.items).map((item) => ({ title: say(item?.title), text: say(item?.text), do: lines(item?.do), dont: lines(item?.dont) })).filter((item) => item.title && (item.text || item.do.length || item.dont.length)) })),
    legal: topic('legal', (e) => ({ text: say(e.text), lines: lines(e.lines), approval: say(e.approval) }))
  }
}

/** Whether a rule that names a logo means this one: by signature, by key ("north-stacked"), or by layout ("stacked"). */
export const namesLogo = (named, logo) => named != null && [logo.key, logo.signature ?? logo.options?.signature, logo.layout ?? logo.options?.layout].includes(named)

/** The clear space of one logo ({ key, signature?, layout? }): its own rule, its rule as a second mark, or the brand's. */
export const clearSpaceOf = (guidance, logo) => {
  const { items, ...every } = guidance.clearSpace
  const own = items.find((item) => namesLogo(item.logo, logo))
  if (own) return { ...own, given: true, own: true }
  const mark = guidance.marks.items.find((item) => item.space && item.logo && namesLogo(item.logo, logo))
  if (mark) return { ...mark.space, text: null, given: true, own: true }
  return { ...every, top: every.ratio, right: every.ratio, bottom: every.ratio, left: every.ratio, uniform: true, own: false }
}

/** The smallest sizes given for one logo: [{ mm, px, by }], empty when the brand gives none for it. */
export const minimumSizesOf = (guidance, logo) => {
  const own = guidance.minimumSizes.items.filter((item) => namesLogo(item.logo, logo))
  return own.length ? own : guidance.marks.items.filter((item) => (item.mm || item.px) && item.logo && namesLogo(item.logo, logo)).map(({ mm, px, by }) => ({ mm, px, by }))
}

/** What to say above the second marks when the brand says nothing. */
export const aboutMarks = ({ text: own, items }) => own ?? (items.length === 1 ? 'This mark has rules of its own. Where a rule is not given here, the logo’s applies.' : 'These marks have rules of their own. Where a rule is not given here, the logo’s applies.')

/** "12 mm or 40 px high" */
export const sizeInWords = ({ mm, px, by }) => `${[mm && `${mm} mm`, px && `${px} px`].filter(Boolean).join(' or ')} ${by === 'height' ? 'high' : 'wide'}`

/** What is wrong with `brand.guidance`, as sentences. Called by validateBrand. */
export const guidanceProblems = (brand) => {
  const own = brand?.guidance
  if (own == null) return []
  if (typeof own !== 'object' || Array.isArray(own)) return ['`guidance` must be an object.']
  const problems = []
  const need = (ok, message) => { if (!ok) problems.push(message) }
  for (const [id, entry] of Object.entries(own)) {
    const topic = GUIDANCE_TOPICS.find((item) => item.id === id)
    if (!topic) { problems.push(`\`guidance.${id}\` is not a topic; use ${GUIDANCE_IDS.join(', ')}.`); continue }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { problems.push(`\`guidance.${id}\` must be an object.`); continue }
    for (const [key, value] of Object.entries(entry)) {
      const field = topic.fields.find(([name]) => name === key)
      if (!field) { problems.push(`\`guidance.${id}.${key}\` is not a field; use ${topic.fields.map(([name]) => name).join(', ')}.`); continue }
      if (field[1] === 'text') need(typeof value === 'string', `\`guidance.${id}.${key}\` must be text.`)
      if (field[1] === 'number') need(number(value) != null, `\`guidance.${id}.${key}\` must be a positive number.`)
      if (['items', 'choices'].includes(field[1])) need(Array.isArray(value), `\`guidance.${id}.${key}\` must be a list.`)
      if (field[1] === 'object') need(value && typeof value === 'object' && !Array.isArray(value), `\`guidance.${id}.${key}\` must be an object.`)
      if (field[1] === 'lines') need(Array.isArray(value) && value.every((line) => text(line)), `\`guidance.${id}.${key}\` must be a list of text.`)
      if (field[1] === 'pairs') need(Array.isArray(value) && value.every((pair) => text(pair) || text(pair?.title)), `\`guidance.${id}.${key}\` must be a list of titles, each with optional text.`)
    }
  }
  const isColour = (value) => /^#[0-9a-f]{6}$/i.test(colour(brand, value) ?? '')
  for (const group of list(own.palette?.groups)) need(text(group?.label) && list(group?.colours).length && group.colours.every((key) => brand.colours?.[key]), `\`guidance.palette.groups\`: \`${group?.label ?? '?'}\` needs a label and colours from the palette.`)
  for (const item of list(own.proportions?.items)) need(isColour(item?.colour) && number(item?.share), `\`guidance.proportions\`: each item needs a \`colour\` in the palette and a positive \`share\` (got \`${item?.colour}\`).`)
  for (const item of list(own.pairs?.items)) need(isColour(item?.ground) && [item?.text].flat().every(isColour), `\`guidance.pairs\`: \`${item?.ground}\` needs a ground and text colours from the palette.`)
  const logos = logoOptions(brand)
  const marks = new Set(markOptions(brand).map((entry) => entry.value))
  const known = (named) => marks.has(named) || logos.some((logo) => namesLogo(named, logo))
  const sides = (item, where) => {
    if (item?.ratio != null) need(number(item.ratio), `${where}: \`ratio\` must be a positive number.`)
    for (const side of SIDES) if (item?.[side] != null) need(share(item[side]) != null, `${where}: \`${side}\` must be 0 or more.`)
  }
  for (const item of list(own.clearSpace?.items)) {
    const where = `\`guidance.clearSpace.items\`: \`${item?.logo ?? '?'}\``
    need(known(item?.logo), `${where} is not one of the brand’s logos.`)
    need(['ratio', ...SIDES].some((key) => item?.[key] != null), `${where} needs a \`ratio\`, or a share for a side.`)
    sides(item, where)
  }
  for (const item of list(own.marks?.items)) {
    const where = `\`guidance.marks.items\`: \`${item?.title ?? '?'}\``
    need(text(item?.title), `${where} needs a title.`)
    if (item?.logo) need(known(item.logo), `${where} names \`${item.logo}\` as its \`logo\`; use ${[...marks].join(', ')}, or leave it out when the artwork is not in the brand.`)
    need(item?.colour == null || isColour(item.colour), `${where}: \`${item?.colour}\` is not a colour of the brand.`)
    need(list(item?.grounds).every((key) => brand.colours?.[key]), `${where}: \`grounds\` must be colours from the palette.`)
    sides(item, where)
  }
  for (const id of list(own.placement?.positions)) need(PLACEMENTS.includes(id), `\`guidance.placement.positions\`: \`${id}\` is not one of ${PLACEMENTS.join(', ')}.`)
  if (own.partners?.separator != null) need(PARTNER_SEPARATORS.includes(own.partners.separator), `\`guidance.partners.separator\` must be one of ${PARTNER_SEPARATORS.join(', ')}.`)
  for (const entry of list(own.type?.hierarchy)) need(text(entry?.label) && number(entry?.size) && (entry.font == null || brand.fonts?.[entry.font]), `\`guidance.type.hierarchy\`: \`${entry?.label ?? '?'}\` needs a label, a size and a font the brand defines.`)
  for (const grid of list(own.grids?.items)) need(number(grid?.width) && number(grid?.height), `\`guidance.grids\`: \`${grid?.label ?? '?'}\` needs a width and height.`)
  return problems
}
