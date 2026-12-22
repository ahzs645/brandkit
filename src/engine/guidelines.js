// The reader-facing guidance a brand gives: what it stands for, where it lives online, the story of
// its logo, what each colour is for, how it uses images, the misuses to show, and a fluid type
// scale. Every key is optional; each reader returns sensible defaults so a brand without them
// still renders, and `given` / `has*` flags let a view hide what the brand has not written.
//
// Pure: no DOM. Views (src/app/views), the guide (guide.js) and the kit (kit.js) all read through
// these functions rather than reaching into brand.json, so the defaults live in one place.

import { colour, colourName, contrast, fill, rgb } from './brand.js'

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const list = (value) => (Array.isArray(value) ? value : [])
const slug = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const isSlug = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value)
const isHex6 = (value) => /^#[0-9a-f]{6}$/i.test(String(value ?? ''))
const isUrl = (value) => typeof value === 'string' && /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(value)
const isEmail = (value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const filled = (brand, value) => (value == null ? null : fill(brand, value))

/** A colour reference (palette key, role, or #rrggbb) that resolves to a six-digit hex. */
const resolves = (brand, value) => (typeof value === 'string' && isHex6(colour(brand, value)))

// --- About: mission, values, purpose, audience, press, contact ----------------------------------

/** Why a brand guide exists, when the brand does not say: about the guide, not the brand. */
export const DEFAULT_PURPOSE = [
  'Show how to use the {name} logo, colours, type and images the same way everywhere.',
  'Give partners, press and suppliers the right files and the facts they need.',
  'Answer the common questions, so fewer of them need an email.'
]

/**
 * `brand.about`, filled out. `{ mission, tagline, values: [{ title, text }], purpose: string[],
 * purposeGiven, audience, press: [{ question, answer }], contact: { email, url }, given }`.
 * `tagline` falls back to `copy.tagline`; `purpose` to DEFAULT_PURPOSE. `given` is true when the
 * brand wrote any of mission, values, purpose, audience, press or contact.
 */
export const aboutOf = (brand) => {
  const about = brand?.about && typeof brand.about === 'object' ? brand.about : {}
  const values = list(about.values).map((entry) => (typeof entry === 'string' ? { title: entry, text: '' } : { title: text(entry?.title) ?? '', text: text(entry?.text) ?? '' }))
    .filter((entry) => entry.title || entry.text).map((entry) => ({ title: filled(brand, entry.title), text: filled(brand, entry.text) }))
  const ownPurpose = list(about.purpose).map(text).filter(Boolean)
  const press = list(about.press).map((entry) => ({ question: text(entry?.question), answer: text(entry?.answer) }))
    .filter((entry) => entry.question && entry.answer).map((entry) => ({ question: filled(brand, entry.question), answer: filled(brand, entry.answer) }))
  const contact = { email: isEmail(about.contact?.email) ? about.contact.email : null, url: isUrl(about.contact?.url) ? about.contact.url : null }
  const mission = filled(brand, text(about.mission))
  const audience = filled(brand, text(about.audience))
  return {
    mission,
    tagline: filled(brand, text(about.tagline) ?? text(brand?.copy?.tagline)),
    values,
    purpose: (ownPurpose.length ? ownPurpose : DEFAULT_PURPOSE).map((line) => fill(brand, line)),
    purposeGiven: ownPurpose.length > 0,
    audience,
    press,
    contact,
    given: Boolean(mission || values.length || ownPurpose.length || audience || press.length || contact.email || contact.url)
  }
}

// --- Social profiles ------------------------------------------------------------------------------

export const SOCIAL_KINDS = ['social', 'video', 'code', 'other']
export const SOCIAL_KIND_LABELS = { social: 'Social', video: 'Video', code: 'Code', other: 'Other' }

/** Networks brandkit knows by id: how each is named and which kind it is. Any other id is allowed. */
export const SOCIAL_NETWORKS = {
  linkedin: { label: 'LinkedIn', kind: 'social' },
  instagram: { label: 'Instagram', kind: 'social' },
  facebook: { label: 'Facebook', kind: 'social' },
  x: { label: 'X', kind: 'social' },
  threads: { label: 'Threads', kind: 'social' },
  bluesky: { label: 'Bluesky', kind: 'social' },
  mastodon: { label: 'Mastodon', kind: 'social' },
  tiktok: { label: 'TikTok', kind: 'video' },
  youtube: { label: 'YouTube', kind: 'video' },
  vimeo: { label: 'Vimeo', kind: 'video' },
  twitch: { label: 'Twitch', kind: 'video' },
  github: { label: 'GitHub', kind: 'code' },
  gitlab: { label: 'GitLab', kind: 'code' },
  codeberg: { label: 'Codeberg', kind: 'code' },
  npm: { label: 'npm', kind: 'code' },
  dribbble: { label: 'Dribbble', kind: 'other' },
  behance: { label: 'Behance', kind: 'other' },
  medium: { label: 'Medium', kind: 'other' },
  substack: { label: 'Substack', kind: 'other' },
  rss: { label: 'RSS', kind: 'other' },
  website: { label: 'Website', kind: 'other' }
}

/**
 * `brand.social`, filled out: `[{ id, network, label, url, handle, kind }]` in the brand's order.
 * `label` and `kind` default from SOCIAL_NETWORKS (else the network id and 'other'); `id` from the
 * network, made unique; `handle` is null when not given. Entries without an http(s) url are left out.
 */
export const socialOf = (brand) => {
  const seen = new Set()
  return list(brand?.social).filter((entry) => entry && isUrl(entry.url)).map((entry) => {
    const network = slug(entry.network) || 'other'
    const known = SOCIAL_NETWORKS[network]
    let id = isSlug(entry.id) ? entry.id : network
    for (let n = 2; seen.has(id); n++) id = `${isSlug(entry.id) ? entry.id : network}-${n}`
    seen.add(id)
    return {
      id, network, url: entry.url,
      label: text(entry.label) ?? known?.label ?? network,
      handle: text(entry.handle),
      kind: SOCIAL_KINDS.includes(entry.kind) ? entry.kind : known?.kind ?? 'other'
    }
  })
}

/** Social accounts by kind, in SOCIAL_KINDS order, kinds with no account left out: `[{ kind, label, count, items }]`. */
export const socialGroups = (brand) => {
  const items = socialOf(brand)
  return SOCIAL_KINDS.map((kind) => ({ kind, label: SOCIAL_KIND_LABELS[kind], items: items.filter((item) => item.kind === kind) }))
    .filter((group) => group.items.length).map((group) => ({ ...group, count: group.items.length }))
}

/** How many accounts of each kind, with `all`: `{ all, social, video, code, other }`. */
export const socialCounts = (brand) => {
  const items = socialOf(brand)
  return Object.fromEntries([['all', items.length], ...SOCIAL_KINDS.map((kind) => [kind, items.filter((item) => item.kind === kind).length])])
}

// --- The logo's story ------------------------------------------------------------------------------

/**
 * `brand.logoStory`, filled out: `{ text, designer, year, keyColour, keyHex, keyName, grid, given }`.
 * `keyColour` is the reference as written (a palette key, role or hex), defaulting to the
 * `primary` role; `keyHex` and `keyName` resolve it. `grid` is text; a number n reads "n × n grid";
 * without one it is described from the symbol's rows and columns when the symbol has them.
 */
export const storyOf = (brand) => {
  const story = brand?.logoStory && typeof brand.logoStory === 'object' ? brand.logoStory : {}
  const key = resolves(brand, story.keyColour) ? story.keyColour : 'primary'
  const paletteKey = brand?.colours?.[key] ? key : brand?.colours?.[brand?.roles?.[key]] ? brand.roles[key] : null
  const symbol = brand?.symbol ?? {}
  const derivedGrid = Array.isArray(symbol.rows) && Array.isArray(symbol.columns) && symbol.rows.length && symbol.columns.length ? `${symbol.columns.length} × ${symbol.rows.length} grid` : null
  const grid = typeof story.grid === 'number' && story.grid > 0 ? `${story.grid} × ${story.grid} grid` : text(story.grid)
  const year = Number.isInteger(story.year) ? String(story.year) : text(story.year)
  const own = { text: filled(brand, text(story.text)), designer: text(story.designer), year, grid }
  return {
    ...own,
    grid: own.grid ?? derivedGrid,
    keyColour: key,
    keyHex: colour(brand, key),
    keyName: paletteKey ? colourName(brand, paletteKey) : isHex6(key) ? key.toUpperCase() : colourName(brand, key),
    given: Boolean(own.text || own.designer || own.year || own.grid || story.keyColour)
  }
}

// --- What each colour is for ----------------------------------------------------------------------

/** What a colour does when the brand has not said, by the first role it fills. */
export const ROLE_NOTES = {
  primary: 'The lead brand colour, for headings, links and large areas of colour.',
  ink: 'For text and the logo on light grounds.',
  paper: 'The background most things sit on.',
  muted: 'For captions, secondary text and quiet details.',
  light: 'A soft panel colour, behind text or the logo.',
  reverse: 'For text and the logo on dark or coloured grounds.',
  line: 'For hairlines and borders.',
  rule: 'For rules between sections.'
}

/**
 * What a colour is for, in plain words: `brand.colourNotes[key]` (keyed like `colours` and
 * `colourNames`; role names are also accepted), else the ROLE_NOTES sentence for the first role
 * that names this key, else null.
 */
export const colourNote = (brand, key) => {
  const own = text(brand?.colourNotes?.[key])
  if (own) return fill(brand, own)
  const role = Object.keys(ROLE_NOTES).find((name) => name === key || brand?.roles?.[name] === key)
  return role ? ROLE_NOTES[role] : null
}

/** Every palette colour with its note: `[{ key, name, hex, roles, note, given }]`; `given` when the brand wrote it. */
export const colourNotesOf = (brand) => Object.entries(brand?.colours ?? {}).map(([key, hex]) => ({
  key, name: colourName(brand, key), hex,
  roles: Object.entries(brand?.roles ?? {}).filter(([, value]) => value === key).map(([role]) => role),
  note: colourNote(brand, key),
  given: Boolean(text(brand?.colourNotes?.[key]))
}))

// --- Shades ----------------------------------------------------------------------------------------

export const SHADE_STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]

// Mixed in OKLab, so equal steps look equal: toward white above 500, toward a deep, less saturated
// version of the colour below it. 500 is the colour itself.
const LIGHT_MIX = { 50: 0.93, 100: 0.85, 200: 0.69, 300: 0.51, 400: 0.27 }
const DARK_MIX = { 600: 0.24, 700: 0.48, 800: 0.7, 900: 0.88 }

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

const oklab = (hex) => {
  const [r, g, b] = rgb(hex).map((value) => toLinear(value / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

const fromOklab = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return `#${linear.map((c) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, c))))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

const mix = (from, to, amount) => from.map((value, index) => value + (to[index] - value) * amount)

const normalHex = (hex) => {
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(hex ?? '').trim())
  const value = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : String(hex ?? '').trim().replace(/^#?/, '#')
  return isHex6(value) ? value.toUpperCase() : null
}

/**
 * Ten shades of a colour, light to dark: `[{ stop, hex, text, ratio }]` for stops 50 to 900, with
 * the colour itself (upper-cased) at 500. `text` is whichever of `dark` and `light` reads better on
 * the shade, and `ratio` its WCAG contrast. An unreadable colour gives [].
 */
export const shadesOf = (hex, { dark = '#000000', light = '#FFFFFF' } = {}) => {
  const base = normalHex(hex)
  if (!base) return []
  const lab = oklab(base)
  const chroma = Math.hypot(lab[1], lab[2])
  const deep = [Math.min(0.2, lab[0] * 0.5), lab[1] * 0.75, lab[2] * 0.75]
  const white = [1, 0, 0]
  return SHADE_STOPS.map((stop) => {
    const shade = stop === 500 ? base : fromOklab(stop < 500 ? mix(lab, white, LIGHT_MIX[stop]) : mix(lab, chroma < 1e-4 ? [deep[0], 0, 0] : deep, DARK_MIX[stop]))
    const textColour = contrast(dark, shade) >= contrast(light, shade) ? dark : light
    return { stop, hex: shade, text: textColour, ratio: contrast(textColour, shade) }
  })
}

/** shadesOf a brand colour (palette key, role or hex), with the brand's ink and reverse as text colours. */
export const brandShades = (brand, key) => shadesOf(colour(brand, key), { dark: normalHex(colour(brand, 'ink')) ?? '#000000', light: normalHex(colour(brand, 'reverse')) ?? '#FFFFFF' })

// --- Imagery ---------------------------------------------------------------------------------------

export const IMAGE_TREATMENTS = ['original', 'pixelate', 'dither', 'duotone']
export const IMAGE_TREATMENT_LABELS = { original: 'Original', pixelate: 'Pixelate', dither: 'Dither', duotone: 'Duotone' }

/** The shapes images are cut to, in pixels for export. */
export const IMAGE_FORMATS = [
  { id: 'hero', label: 'Hero', width: 1920, height: 1080 },
  { id: 'square', label: 'Square', width: 1080, height: 1080 },
  { id: 'portrait', label: 'Portrait', width: 1080, height: 1350 },
  { id: 'banner', label: 'Banner', width: 1500, height: 500 },
  { id: 'story', label: 'Story', width: 1080, height: 1920 }
]

const gcd = (a, b) => (b ? gcd(b, a % b) : a)
const ratioOf = (width, height) => { const d = gcd(Math.round(width), Math.round(height)) || 1; return `${Math.round(width) / d}:${Math.round(height) / d}` }

/**
 * `brand.imagery`, filled out: `{ policy, do, dont, formats: [{ id, label, width, height, ratio }],
 * treatments, duotone: [darkRef, lightRef], duotoneHex: [dark, light], given }`. Defaults: no
 * policy, empty lists, IMAGE_FORMATS, every treatment, and a duotone of the `primary` and `light`
 * roles. `given` is true when the brand wrote a policy or any do or don't.
 */
export const imageryOf = (brand) => {
  const imagery = brand?.imagery && typeof brand.imagery === 'object' ? brand.imagery : {}
  const own = list(imagery.formats).filter((entry) => isSlug(entry?.id) && entry.width > 0 && entry.height > 0)
  const formats = (own.length ? own : IMAGE_FORMATS).map((entry) => ({ id: entry.id, label: text(entry.label) ?? entry.id, width: entry.width, height: entry.height, ratio: ratioOf(entry.width, entry.height) }))
  const treatments = list(imagery.treatments).filter((id) => IMAGE_TREATMENTS.includes(id))
  const duotone = Array.isArray(imagery.duotone) && imagery.duotone.length === 2 && imagery.duotone.every((ref) => resolves(brand, ref)) ? imagery.duotone : ['primary', 'light']
  const policy = filled(brand, text(imagery.policy))
  const lines = (value) => list(value).map(text).filter(Boolean).map((line) => fill(brand, line))
  const [dos, donts] = [lines(imagery.do), lines(imagery.dont)]
  return {
    policy, do: dos, dont: donts, formats,
    treatments: treatments.length ? IMAGE_TREATMENTS.filter((id) => treatments.includes(id)) : [...IMAGE_TREATMENTS],
    duotone,
    duotoneHex: duotone.map((ref) => colour(brand, ref)),
    given: Boolean(policy || dos.length || donts.length)
  }
}

// --- How not to use the logo ------------------------------------------------------------------------

/**
 * The misuses a guide can show, each with a label, a sentence and `demo`: how to draw the wrong
 * version (a CSS transform, filter or opacity; a clip as a fraction of the width kept; or a
 * colour to paint the logo in that is not the brand's).
 */
export const MISUSE_RULES = [
  { id: 'crop', label: 'Don’t crop', text: 'Always show the whole logo, with its clear space.', demo: { keep: 0.55 } },
  { id: 'opacity', label: 'Don’t fade', text: 'Use the logo at full strength, never see-through.', demo: { opacity: 0.35 } },
  { id: 'recolour', label: 'Don’t recolour', text: 'Use only the logo colours this guide gives.', demo: { colour: '#D6336C' } },
  { id: 'distort', label: 'Don’t distort', text: 'Scale the logo evenly; never stretch or squash it.', demo: { transform: 'scale(1.45, 0.8)' } },
  { id: 'effects', label: 'Don’t add effects', text: 'No shadows, glows, outlines or gradients.', demo: { filter: 'drop-shadow(4px 6px 3px rgba(0, 0, 0, 0.55))' } },
  { id: 'rotate', label: 'Don’t rotate', text: 'Keep the logo level.', demo: { transform: 'rotate(-14deg)' } }
]
export const MISUSE_IDS = MISUSE_RULES.map((rule) => rule.id)
/** More faults a brand may list in `logoMisuse`. They are not shown unless it does. */
export const MORE_MISUSE_RULES = [
  { id: 'outline', label: 'Don’t outline', text: 'Keep the logo solid; never draw it as an outline.' },
  { id: 'gradient', label: 'Don’t add a gradient', text: 'Use flat brand colours, never a blend.' },
  { id: 'low-contrast', label: 'Don’t lose contrast', text: 'Choose a ground the logo stands out from.' },
  { id: 'busy', label: 'Don’t use busy grounds', text: 'Keep the logo off patterns and detailed pictures.' },
  { id: 'container', label: 'Don’t box it in', text: 'Never put the logo in a shape it was not drawn with.' },
  { id: 'flip', label: 'Don’t flip', text: 'Never mirror the logo.' },
  { id: 'rearrange', label: 'Don’t rearrange', text: 'Keep the parts where they are, at the sizes they are.' },
  { id: 'retype', label: 'Don’t retype', text: 'Never set the name in a typeface; use the drawn logo.' }
]
const EVERY_MISUSE_RULE = [...MISUSE_RULES, ...MORE_MISUSE_RULES]
export const misuseRule = (id) => EVERY_MISUSE_RULE.find((rule) => rule.id === id)

/** The misuse rules to show, in the brand's order: `brand.logoMisuse` (ids), else all of MISUSE_RULES. */
export const misuseOf = (brand) => {
  const ids = list(brand?.logoMisuse).filter((id, index, all) => misuseRule(id) && all.indexOf(id) === index)
  return (Array.isArray(brand?.logoMisuse) ? ids : MISUSE_IDS).map(misuseRule)
}

// --- Type ------------------------------------------------------------------------------------------

/** The default seven steps, largest first. `font` is the brand font role each is set in. */
export const TYPE_STEPS = [
  { id: 'display', label: 'Display', step: 5, font: 'display', lineHeight: 1.05 },
  { id: 'h1', label: 'H1', step: 4, font: 'display', lineHeight: 1.1 },
  { id: 'h2', label: 'H2', step: 3, font: 'display', lineHeight: 1.15 },
  { id: 'h3', label: 'H3', step: 2, font: 'display', lineHeight: 1.2 },
  { id: 'lead', label: 'Lead', step: 1, font: 'body', lineHeight: 1.45 },
  { id: 'body', label: 'Body', step: 0, font: 'body', lineHeight: 1.55 },
  { id: 'caption', label: 'Caption', step: -1, font: 'label', lineHeight: 1.4 }
]

export const TYPE_SCALE_DEFAULTS = { base: 16, maxBase: 20, ratio: 1.2, maxRatio: 1.25, minViewport: 360, maxViewport: 1240 }

/**
 * `brand.typeScale`, filled out: `{ base, maxBase, ratio, maxRatio, minViewport, maxViewport, steps }`.
 * `base`/`ratio` hold at the narrow viewport and `maxBase`/`maxRatio` at the wide one (px); sizes
 * grow linearly between, as Utopia's fluid scales do. A brand giving only `base` gets
 * maxBase = base × 1.25; only `ratio` gets maxRatio = ratio. Bad values fall back to the defaults.
 */
export const typeScaleOf = (brand) => {
  const own = brand?.typeScale && typeof brand.typeScale === 'object' ? brand.typeScale : {}
  const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0
  const ratioOk = (value) => positive(value) && value > 1 && value <= 3
  const base = positive(own.base) ? own.base : TYPE_SCALE_DEFAULTS.base
  const ratio = ratioOk(own.ratio) ? own.ratio : TYPE_SCALE_DEFAULTS.ratio
  const minViewport = positive(own.minViewport) ? own.minViewport : TYPE_SCALE_DEFAULTS.minViewport
  const maxViewport = positive(own.maxViewport) && own.maxViewport > minViewport ? own.maxViewport : Math.max(TYPE_SCALE_DEFAULTS.maxViewport, minViewport + 1)
  const steps = list(own.steps).filter((entry) => isSlug(entry?.id) && Number.isInteger(entry.step))
  return {
    base,
    maxBase: positive(own.maxBase) ? own.maxBase : positive(own.base) ? base * 1.25 : TYPE_SCALE_DEFAULTS.maxBase,
    ratio,
    maxRatio: ratioOk(own.maxRatio) ? own.maxRatio : ratioOk(own.ratio) ? ratio : TYPE_SCALE_DEFAULTS.maxRatio,
    minViewport,
    maxViewport,
    steps: steps.length
      ? steps.map((entry) => { const known = TYPE_STEPS.find((item) => item.id === entry.id); return { id: entry.id, label: text(entry.label) ?? known?.label ?? entry.id, step: entry.step, font: text(entry.font) ?? known?.font ?? 'body', lineHeight: positive(entry.lineHeight) ? entry.lineHeight : known?.lineHeight ?? 1.4 } })
      : TYPE_STEPS.map((entry) => ({ ...entry }))
  }
}

const round = (value, places = 4) => Number(value.toFixed(places))

/**
 * The fluid type scale, largest first: `[{ id, label, step, font, lineHeight, cssVar, minPx, maxPx,
 * clamp }]`. `cssVar` is `--step-N` (`--step--1` for step −1); `clamp` is the CSS value, in rem
 * (16 px) and vw, from minPx at minViewport to maxPx at maxViewport.
 */
export const typeScale = (brand) => {
  const scale = typeScaleOf(brand)
  return scale.steps.map((entry) => {
    const minPx = round(scale.base * scale.ratio ** entry.step, 2)
    const maxPx = round(scale.maxBase * scale.maxRatio ** entry.step, 2)
    const slope = (maxPx - minPx) / (scale.maxViewport - scale.minViewport)
    const intercept = minPx - slope * scale.minViewport
    const [lo, hi] = [Math.min(minPx, maxPx), Math.max(minPx, maxPx)]
    const clamp = `clamp(${round(lo / 16)}rem, ${round(intercept / 16)}rem + ${round(slope * 100)}vw, ${round(hi / 16)}rem)`
    return { ...entry, cssVar: `--step-${entry.step}`, minPx, maxPx, clamp }
  })
}

/** The scale as CSS custom properties: `:root {\n  --step-5: clamp(…);\n  …\n}\n`. */
export const typeScaleCss = (brand, selector = ':root') => `${selector} {\n${typeScale(brand).map((entry) => `  ${entry.cssVar}: ${entry.clamp}; /* ${entry.label} */`).join('\n')}\n}\n`

export const WEIGHT_NAMES = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' }

/**
 * The weights the brand's faces come in, lightest first: `[{ weight, name, family, roles, stack }]`,
 * one per family and weight, `roles` being the `fonts` keys that use it.
 */
export const weightLadder = (brand) => {
  const rows = new Map()
  for (const [role, spec] of Object.entries(brand?.fonts ?? {})) {
    if (!spec || typeof spec !== 'object') continue
    const weight = Number(spec.weight ?? 400)
    const family = spec.family ?? String(spec.stack ?? 'sans-serif').split(',')[0].trim()
    const key = `${family}|${weight}|${spec.style ?? 'normal'}`
    if (!rows.has(key)) rows.set(key, { weight, name: WEIGHT_NAMES[Math.round(weight / 100) * 100] ?? String(weight), family, style: spec.style ?? 'normal', stack: spec.stack ?? family, roles: [] })
    rows.get(key).roles.push(role)
  }
  return [...rows.values()].sort((a, b) => a.weight - b.weight || a.family.localeCompare(b.family))
}

// --- Checks ----------------------------------------------------------------------------------------

/** What is wrong with the guideline keys, as sentences. Called by validateBrand. */
export const guidelineProblems = (brand) => {
  const problems = []
  const need = (condition, message) => { if (!condition) problems.push(message) }
  const isText = (value) => typeof value === 'string'
  const object = (value, where) => { const ok = value && typeof value === 'object' && !Array.isArray(value); need(ok, `\`${where}\` must be an object.`); return ok }
  const textList = (value, where) => { if (value == null) return; need(Array.isArray(value) && value.every((item) => isText(item) && item.trim()), `\`${where}\` must be a list of text.`) }
  const colourRef = (value, where) => need(resolves(brand, value), `\`${where}\` names \`${value}\`, which is not a palette colour, a role or a six-digit hex value.`)

  if (brand.about != null && object(brand.about, 'about')) {
    const about = brand.about
    for (const key of ['mission', 'tagline', 'audience']) if (about[key] != null) need(isText(about[key]), `\`about.${key}\` must be text.`)
    if (about.values != null) {
      need(Array.isArray(about.values), '`about.values` must be a list.')
      for (const [index, entry] of list(about.values).entries()) need(isText(entry) || (entry && isText(entry.title) && entry.title.trim() && (entry.text == null || isText(entry.text))), `\`about.values\` ${index + 1} needs a \`title\` (and optional \`text\`).`)
    }
    textList(about.purpose, 'about.purpose')
    if (about.press != null) {
      need(Array.isArray(about.press), '`about.press` must be a list.')
      for (const [index, entry] of list(about.press).entries()) need(entry && isText(entry.question) && entry.question.trim() && isText(entry.answer) && entry.answer.trim(), `\`about.press\` ${index + 1} needs a \`question\` and an \`answer\`.`)
    }
    if (about.contact != null && object(about.contact, 'about.contact')) {
      if (about.contact.email != null) need(isEmail(about.contact.email), `\`about.contact.email\` "${about.contact.email}" is not an email address.`)
      if (about.contact.url != null) need(isUrl(about.contact.url), `\`about.contact.url\` "${about.contact.url}" must start with https:// or http://.`)
    }
  }

  if (brand.social != null) {
    need(Array.isArray(brand.social), '`social` must be a list of accounts.')
    const ids = new Set()
    for (const [index, entry] of list(brand.social).entries()) {
      const name = entry?.id ?? entry?.network ?? index + 1
      if (!entry || typeof entry !== 'object') { need(false, `Social account ${index + 1} must be an object.`); continue }
      need(isText(entry.network) && entry.network.trim(), `Social account \`${name}\` needs a \`network\` (such as linkedin or github).`)
      need(isUrl(entry.url), `Social account \`${name}\`: \`url\` must start with https:// or http://.`)
      if (entry.id != null) need(isSlug(entry.id), `Social account \`${name}\`: \`id\` must be lower-case letters, digits and hyphens.`)
      const id = isSlug(entry.id) ? entry.id : null
      if (id) { need(!ids.has(id), `Social account \`${id}\` is listed twice.`); ids.add(id) }
      for (const key of ['label', 'handle']) if (entry[key] != null) need(isText(entry[key]), `Social account \`${name}\`: \`${key}\` must be text.`)
      if (entry.kind != null) need(SOCIAL_KINDS.includes(entry.kind), `Social account \`${name}\`: \`kind\` must be one of ${SOCIAL_KINDS.join(', ')}.`)
    }
  }

  if (brand.logoStory != null && object(brand.logoStory, 'logoStory')) {
    const story = brand.logoStory
    for (const key of ['text', 'designer']) if (story[key] != null) need(isText(story[key]), `\`logoStory.${key}\` must be text.`)
    if (story.year != null) need((Number.isInteger(story.year) && story.year > 0) || isText(story.year), '`logoStory.year` must be a year (such as 2024) or text.')
    if (story.grid != null) need(isText(story.grid) || (typeof story.grid === 'number' && story.grid > 0), '`logoStory.grid` must be text or a positive number.')
    if (story.keyColour != null) colourRef(story.keyColour, 'logoStory.keyColour')
  }

  if (brand.colourNotes != null && object(brand.colourNotes, 'colourNotes')) {
    for (const [key, value] of Object.entries(brand.colourNotes)) {
      need(Boolean(brand.colours?.[key]) || brand.roles?.[key] != null, `\`colourNotes.${key}\` is for \`${key}\`, which is not a palette colour or a role.`)
      need(isText(value) && value.trim(), `\`colourNotes.${key}\` must be text.`)
    }
  }

  if (brand.imagery != null && object(brand.imagery, 'imagery')) {
    const imagery = brand.imagery
    if (imagery.policy != null) need(isText(imagery.policy), '`imagery.policy` must be text.')
    textList(imagery.do, 'imagery.do')
    textList(imagery.dont, 'imagery.dont')
    if (imagery.formats != null) {
      need(Array.isArray(imagery.formats) && imagery.formats.length > 0, '`imagery.formats` needs at least one format.')
      const ids = new Set()
      for (const entry of list(imagery.formats)) {
        need(isSlug(entry?.id), `Image format \`${entry?.id ?? '?'}\`: \`id\` must be lower-case letters, digits and hyphens.`)
        need(!ids.has(entry?.id), `Image format \`${entry?.id}\` is listed twice.`)
        ids.add(entry?.id)
        need(Number.isFinite(entry?.width) && entry.width > 0 && Number.isFinite(entry?.height) && entry.height > 0, `Image format \`${entry?.id ?? '?'}\` needs a positive \`width\` and \`height\` in pixels.`)
        if (entry?.label != null) need(isText(entry.label), `Image format \`${entry?.id ?? '?'}\`: \`label\` must be text.`)
      }
    }
    if (imagery.treatments != null) {
      need(Array.isArray(imagery.treatments) && imagery.treatments.length > 0, '`imagery.treatments` needs at least one treatment.')
      for (const id of list(imagery.treatments)) need(IMAGE_TREATMENTS.includes(id), `Image treatment \`${id}\` is not one of ${IMAGE_TREATMENTS.join(', ')}.`)
    }
    if (imagery.duotone != null) {
      need(Array.isArray(imagery.duotone) && imagery.duotone.length === 2, '`imagery.duotone` must be two colours: [dark, light].')
      if (Array.isArray(imagery.duotone)) imagery.duotone.forEach((ref, index) => colourRef(ref, `imagery.duotone.${index}`))
    }
  }

  if (brand.logoMisuse != null) {
    need(Array.isArray(brand.logoMisuse), '`logoMisuse` must be a list of rule ids.')
    const seen = new Set()
    for (const id of list(brand.logoMisuse)) {
      need(misuseRule(id), `Logo misuse \`${id}\` is not one of ${EVERY_MISUSE_RULE.map((rule) => rule.id).join(', ')}.`)
      need(!seen.has(id), `Logo misuse \`${id}\` is listed twice.`)
      seen.add(id)
    }
  }

  if (brand.typeScale != null && object(brand.typeScale, 'typeScale')) {
    const scale = brand.typeScale
    for (const key of ['base', 'maxBase']) if (scale[key] != null) need(Number.isFinite(scale[key]) && scale[key] >= 6 && scale[key] <= 64, `\`typeScale.${key}\` must be a size in pixels from 6 to 64.`)
    for (const key of ['ratio', 'maxRatio']) if (scale[key] != null) need(Number.isFinite(scale[key]) && scale[key] > 1 && scale[key] <= 3, `\`typeScale.${key}\` must be a number above 1 and at most 3 (such as 1.25).`)
    for (const key of ['minViewport', 'maxViewport']) if (scale[key] != null) need(Number.isFinite(scale[key]) && scale[key] > 0, `\`typeScale.${key}\` must be a positive width in pixels.`)
    if (Number.isFinite(scale.minViewport) && Number.isFinite(scale.maxViewport)) need(scale.maxViewport > scale.minViewport, '`typeScale.maxViewport` must be wider than `typeScale.minViewport`.')
    if (scale.steps != null) {
      need(Array.isArray(scale.steps) && scale.steps.length > 0, '`typeScale.steps` needs at least one step.')
      const ids = new Set()
      for (const entry of list(scale.steps)) {
        need(isSlug(entry?.id), `Type step \`${entry?.id ?? '?'}\`: \`id\` must be lower-case letters, digits and hyphens.`)
        need(!ids.has(entry?.id), `Type step \`${entry?.id}\` is listed twice.`)
        ids.add(entry?.id)
        need(Number.isInteger(entry?.step) && entry.step >= -3 && entry.step <= 10, `Type step \`${entry?.id ?? '?'}\`: \`step\` must be a whole number from -3 to 10.`)
        if (entry?.font != null) need(Boolean(brand.fonts?.[entry.font]), `Type step \`${entry?.id ?? '?'}\` names font \`${entry.font}\`, which is not defined.`)
      }
    }
  }
  return problems
}
