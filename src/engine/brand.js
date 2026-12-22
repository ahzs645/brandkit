// A brand definition, and the questions every generator asks of it.
//
// A brand is one JSON document (see brands/northwind/brand.json and docs/brand-schema.md). Nothing
// in the engine knows a brand by name: colours are asked for by key or by role, faces by role,
// and every piece of copy comes from the document.

import { interpolate } from './format.js'
import { withRevision } from './revisions.js'
import { sectionProblems } from './workspace-sections.js'
import { liveryProblems } from '../mockups/vehicle-livery.js'
import { deviceProblems } from '../mockups/device-project.js'
import { apparelDesignProblems } from '../mockups/apparel-design.js'
import { publicationsProblems } from './publications.js'
import { guidelineProblems } from './guidelines.js'
import { guidanceProblems } from './guidance.js'
import { guidebookProblems } from './guidebook/settings.js'
import { mapProblems } from './maps.js'

/** Roles the built-in templates and guide pages ask for. A brand maps each to one of its colours. */
export const COLOUR_ROLES = ['ink', 'paper', 'muted', 'primary', 'light', 'reverse', 'line', 'rule']

const ROLE_FALLBACKS = {
  ink: '#000000', paper: '#F7F6F3', muted: '#4B4F56', primary: '#0B2B4A',
  light: '#C8D7E8', reverse: '#FFFFFF', line: '#D9DCDF', rule: '#CFD2D4'
}

/**
 * Resolves a colour reference: a palette key ("midnight"), a role ("primary"), a literal
 * ("#0B2B4A", "currentColor", "none"). Roles may point at palette keys or at other literals.
 */
export const colour = (brand, value, seen = new Set()) => {
  if (value == null) return undefined
  const key = String(value)
  if (brand.colours?.[key]) return brand.colours[key]
  if (brand.roles?.[key] != null && !seen.has(key)) {
    seen.add(key)
    return colour(brand, brand.roles[key], seen)
  }
  if (ROLE_FALLBACKS[key]) return ROLE_FALLBACKS[key]
  return key
}

/** The name a palette key is shown under: "off-white" → "Off-white". */
export const colourName = (brand, key) => brand.colourNames?.[key]
  ?? key.split('-').map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word)).join('-')

export const rgb = (hex) => {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim())
  if (!match) return null
  const value = parseInt(match[1], 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export const luminance = (hex) => {
  const channels = rgb(hex)
  if (!channels) return 0
  const [r, g, b] = channels.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const isDark = (hex) => luminance(hex) < 0.3

/** The WCAG contrast ratio of two colours, 1 to 21. */
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** How a product family's lockup can be arranged, and how its app tiles can be drawn (./products.js). */
export const PRODUCT_ARRANGEMENTS = ['endorsed', 'label', 'product-led', 'compact']
export const PRODUCT_TILE_STYLES = ['symbol', 'icon', 'paper']
export const PRODUCT_SEPARATORS = ['rule', 'neutral', 'space']
/** A product logotype's variants beside the positive artwork, and how it is sized (./products.js). */
export const PRODUCT_LOGOTYPE_COLOURWAYS = ['reverse', 'mono']
export const PRODUCT_LOGOTYPE_FITS = ['cap-height', 'height']

/** Values computed from the definition, available to copy as {derived.*}. */
export const derive = (brand) => {
  const symbol = brand.symbol ?? {}
  const [, , width = 0, height = 0] = symbol.viewBox ?? []
  const centres = symbol.centres ?? []
  const pitch = symbol.horizontalPitch
  return {
    symbolWidth: width,
    symbolHeight: height,
    diameter: symbol.radius != null ? 2 * symbol.radius : undefined,
    gap: pitch != null && symbol.radius != null ? pitch - 2 * symbol.radius : undefined,
    dotCount: centres.length || undefined,
    rows: symbol.rows ? symbol.rows.join(' / ') : undefined
  }
}

/** Everything copy can refer to: the definition itself plus a few conveniences. */
export const copyContext = (brand, extra = {}) => ({
  ...brand,
  upperName: String(brand.name ?? '').toUpperCase(),
  displayVersion: brand.displayVersion ?? String(brand.version ?? '').split('-')[0],
  derived: derive(brand),
  ...extra
})

export const fill = (brand, text, extra) => interpolate(text, copyContext(brand, extra))

export const family = (brand, id) => brand.families?.find((entry) => entry.id === id) ?? brand.families?.[0]

/** The face a role refers to, or the body face when a brand does not define that role. */
export const face = (brand, key = 'body') => brand.fonts?.[key] ?? brand.fonts?.body ?? { stack: 'sans-serif', weight: 400 }

/**
 * Structural checks. Returns a list of problems rather than throwing, so the app can show all of
 * them at once while someone is editing a definition.
 */
export const validateBrand = (brand) => {
  const problems = []
  const need = (condition, message) => { if (!condition) problems.push(message) }
  need(brand && typeof brand === 'object', 'The definition is not an object.')
  if (!brand || typeof brand !== 'object') return problems
  need(typeof brand.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(brand.id), '`id` must be lower-case letters, digits and hyphens.')
  need(typeof brand.name === 'string' && brand.name, '`name` is required.')
  need(brand.colours && Object.keys(brand.colours).length > 0, '`colours` needs at least one colour.')
  for (const [key, value] of Object.entries(brand.colours ?? {})) {
    need(/^#[0-9a-f]{6}$/i.test(value), `Colour \`${key}\` must be a six-digit hex value, not "${value}".`)
  }
  const symbol = brand.symbol
  need(symbol && Array.isArray(symbol.viewBox) && symbol.viewBox.length === 4, '`symbol.viewBox` must be four numbers.')
  need(symbol && (symbol.centres || symbol.paths || symbol.markup), '`symbol` needs `centres`, `paths` or `markup`.')
  need((Array.isArray(brand.families) && brand.families.length > 0) || (Array.isArray(brand.signatures) && brand.signatures.length > 0), 'The brand needs `families` (fixed wordmarks) or `signatures` (composed lockups).')
  if (brand.logoPolicy) {
    const policy = brand.logoPolicy
    need(Array.isArray(policy.allowedColours) && policy.allowedColours.length > 0, '`logoPolicy.allowedColours` needs at least one palette colour.')
    for (const key of Array.isArray(policy.allowedColours) ? policy.allowedColours : []) need(Boolean(brand.colours?.[key]), `Logo colour \`${key}\` must name a palette colour.`)
    for (const key of ['allowInheritedColour', 'standaloneSymbol']) if (policy[key] != null) need(typeof policy[key] === 'boolean', `logoPolicy.${key} must be true or false.`)
    if (policy.minimumWidthMm != null) need(Number.isFinite(policy.minimumWidthMm) && policy.minimumWidthMm > 0, 'logoPolicy.minimumWidthMm must be positive.')
    if (policy.clearSpaceRatio != null) need(Number.isFinite(policy.clearSpaceRatio) && policy.clearSpaceRatio >= 0, 'logoPolicy.clearSpaceRatio must be non-negative.')
  }
  if (brand.organization) {
    need(typeof brand.organization.name === 'string' && brand.organization.name.trim(), '`organization.name` is required.')
    need(brand.organization.naming?.mode === 'document-text', 'Organizational naming must use separate document text; supplied sub-logos remain fixed artwork.')
  }
  // Other drawings of a logo, each for one colourway or, as `reverse`, for every dark ground.
  const drawings = (item, name, ok, needs) => {
    if (item?.colourways == null) return
    need(typeof item.colourways === 'object' && !Array.isArray(item.colourways), `${name}: \`colourways\` must be an object.`)
    for (const [key, other] of Object.entries(item.colourways)) {
      need(key === 'reverse' || brand.colourways?.[key], `${name} has a drawing for \`${key}\`, which is not a colourway; use one of them, or \`reverse\` for dark grounds.`)
      need(other && ok(other), `${name}: the drawing for \`${key}\` needs ${needs}.`)
      if (other?.viewBox != null) need(Array.isArray(other.viewBox) && other.viewBox.length === 4 && other.viewBox[2] > 0 && other.viewBox[3] > 0, `${name}: the \`viewBox\` of the drawing for \`${key}\` must be four numbers.`)
    }
  }
  const drawn = (other) => other.centres || other.paths || other.markup
  drawings(symbol, 'The symbol', drawn, '`centres`, `paths` or `markup`')
  for (const [id, other] of Object.entries(brand.symbols ?? {})) drawings(other, `Symbol \`${id}\``, drawn, '`centres`, `paths` or `markup`')
  for (const signature of brand.signatures ?? []) {
    need(signature.id && Array.isArray(signature.elements), `Signature \`${signature.id ?? '?'}\` needs an id and elements.`)
    drawings(signature, `Signature \`${signature.id}\``, (other) => Array.isArray(other.elements), '`elements`')
    for (const element of [signature, ...Object.values(signature.colourways ?? {})].flatMap((entry) => entry?.elements ?? [])) {
      if (element.type === 'symbol' && element.symbol) need(brand.symbols?.[element.symbol], `Signature \`${signature.id}\` uses symbol \`${element.symbol}\`, which is not in \`symbols\`.`)
    }
  }
  for (const key of ['favicon', 'appIcon']) {
    const id = brand.web?.[key]?.symbol
    if (id != null) need(brand.symbols?.[id], `\`web.${key}.symbol\` names \`${id}\`, which is not in \`symbols\`.`)
  }
  if (brand.signatures?.length) need(brand.colourways && Object.keys(brand.colourways).length, 'A brand with signatures needs `colourways`.')
  for (const entry of brand.families ?? []) {
    need(brand.wordmark?.variants?.[entry.wordmark], `Family \`${entry.id}\` names wordmark \`${entry.wordmark}\`, which is not defined.`)
    if (entry.stackedWordmark != null) need(brand.wordmark?.variants?.[entry.stackedWordmark], `Family \`${entry.id}\` names stacked wordmark \`${entry.stackedWordmark}\`, which is not defined.`)
    if (entry.lockupSymbol != null) need(typeof entry.lockupSymbol === 'boolean', `Family \`${entry.id}\`: \`lockupSymbol\` must be true or false.`)
  }
  if (brand.wordmark?.optionalSubtext) {
    for (const key of ['withFamily', 'withoutFamily']) need(brand.families?.some((entry) => entry.id === brand.wordmark.optionalSubtext[key]), `Optional subtext \`${key}\` must name an existing family.`)
  }
  for (const [id, variant] of Object.entries(brand.wordmark?.variants ?? {})) {
    if (variant.height != null) need(typeof variant.height === 'number' && variant.height > 0, `Wordmark \`${id}\`: \`height\` must be a positive number.`)
    for (const part of variant.parts ?? []) {
      if (part.glyph) need(brand.wordmark.glyphs?.[part.glyph], `Wordmark \`${id}\` uses glyph \`${part.glyph}\`, which is not defined.`)
      if (part.text) need(brand.fonts?.[part.font ?? 'display'], `Wordmark \`${id}\` sets text in font \`${part.font ?? 'display'}\`, which is not defined.`)
    }
  }
  for (const template of brand.templates ?? []) {
    need(template.id && template.width > 0 && template.height > 0, `Template \`${template.id ?? '?'}\` needs an id, width and height.`)
    // A colourway this brand does not define would paint the signature in a non-colour (a ring
    // stroked "positive" is not drawn at all).
    for (const element of template.elements ?? []) {
      if (element.type === 'logo' && element.colourway != null) need(brand.colourways?.[element.colourway], `Template \`${template.id}\` paints its logo in colourway \`${element.colourway}\`, which is not in \`colourways\`.`)
    }
  }
  const templateIds = new Set((brand.templates ?? []).map((template) => template.id))
  for (const set of brand.sets ?? []) {
    for (const variant of set.variants ?? []) need(templateIds.has(variant.template), `Set \`${set.id}\` names template \`${variant.template}\`, which is not defined.`)
  }
  for (const document of brand.documents ?? []) {
    need(['docx', 'pptx', 'html'].includes(document.format), `Document \`${document.id}\` has format \`${document.format}\`; use docx, pptx or html.`)
    for (const id of [...(document.pages ?? []), ...(document.layouts ?? []), ...(document.template ? [document.template] : [])]) need(templateIds.has(id), `Document \`${document.id}\` names template \`${id}\`, which is not defined.`)
  }
  // A product family: named products under the unchanged parent logo.
  if (brand.products != null) {
    const products = brand.products
    const known = (value, list, what) => need(list.includes(value), `${what} \`${value}\` is not one of ${list.join(', ')}.`)
    need(products && typeof products === 'object' && Array.isArray(products.items) && products.items.length > 0, '`products.items` needs at least one product.')
    const items = Array.isArray(products?.items) ? products.items : []
    // A logotype: the product's name as finished artwork, inline (a generator reads the files), and
    // outlined, since the lockups it goes into must stay self-contained vector geometry.
    const logotypeProblems = (art, where, { inherits = false, nested = false } = {}) => {
      if (!art || typeof art !== 'object' || Array.isArray(art)) { need(false, `${where}\` must be an object.`); return }
      if (art.file != null) need(false, `${where}.file\` is not read; inline the artwork as \`markup\` (a generator can read the file).`)
      const box = art.bounds
      const boxed = Array.isArray(box) && box.length === 4 && box.every((value) => typeof value === 'number' && Number.isFinite(value)) && box[2] > box[0] && box[3] > box[1]
      if (box != null || !inherits) need(boxed, `${where}.bounds\` must be [x1, y1, x2, y2] with x2 > x1 and y2 > y1.`)
      need(typeof art.markup === 'string' && art.markup.trim(), `${where}.markup\` must be the artwork's SVG markup.`)
      if (typeof art.markup === 'string') need(!/<(?:text|image|script|foreignObject)\b/i.test(art.markup) && !/(?:href|xlink:href)\s*=/i.test(art.markup), `${where}.markup\` must be outlined vector artwork, with no text, images, scripts or links.`)
      for (const key of ['baseline', 'capHeight', 'size']) {
        if (art[key] != null) need(typeof art[key] === 'number' && Number.isFinite(art[key]) && (key === 'baseline' || art[key] > 0), `${where}.${key}\` must be ${key === 'baseline' ? 'a number (in the artwork\'s units)' : 'a positive number'}.`)
      }
      if (boxed && typeof art.baseline === 'number') need(art.baseline > box[1] && art.baseline <= box[3], `${where}.baseline\` must fall inside its bounds.`)
      if (art.fit != null) known(art.fit, PRODUCT_LOGOTYPE_FITS, `${where}.fit\``)
      for (const key of ['label', 'source']) if (art[key] != null) need(typeof art[key] === 'string', `${where}.${key}\` must be text.`)
      if (art.colourways != null) {
        if (typeof art.colourways !== 'object' || Array.isArray(art.colourways)) need(false, `${where}.colourways\` must be an object.`)
        else for (const [key, entry] of Object.entries(art.colourways)) {
          known(key, PRODUCT_LOGOTYPE_COLOURWAYS, `${where}.colourways\` key`)
          logotypeProblems(entry, `${where}.colourways.${key}`, { inherits: true, nested: true })
        }
      }
      if (art.arrangements != null) {
        if (nested || typeof art.arrangements !== 'object' || Array.isArray(art.arrangements)) need(false, `${where}.arrangements\` must be an object, and only at the top of the logotype.`)
        else for (const [key, entry] of Object.entries(art.arrangements)) {
          known(key, PRODUCT_ARRANGEMENTS, `${where}.arrangements\` key`)
          logotypeProblems(entry, `${where}.arrangements.${key}`, { nested: true })
        }
      }
    }
    const seen = new Set()
    for (const item of items) {
      const id = item?.id
      need(typeof id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(id), `Product \`${id ?? '?'}\`: \`id\` must be lower-case letters, digits and hyphens.`)
      need(!seen.has(id), `Product \`${id}\` is listed twice.`)
      seen.add(id)
      need(typeof item?.name === 'string' && item.name.trim(), `Product \`${id ?? '?'}\` needs a name.`)
      need(/^#[0-9a-f]{6}$/i.test(colour(brand, item?.accent) ?? ''), `Product \`${id ?? '?'}\`: \`accent\` must be a palette colour, a role or a six-digit hex value.`)
      if (item?.accentText != null) need(/^#[0-9a-f]{6}$/i.test(colour(brand, item.accentText) ?? ''), `Product \`${id ?? '?'}\`: \`accentText\` must be a palette colour, a role or a six-digit hex value.`)
      if (item?.onAccent != null) need(/^#[0-9a-f]{6}$/i.test(colour(brand, item.onAccent) ?? ''), `Product \`${id ?? '?'}\`: \`onAccent\` must be a palette colour, a role or a six-digit hex value.`)
      if (item?.accentOnDark != null) need(/^#[0-9a-f]{6}$/i.test(colour(brand, item.accentOnDark) ?? ''), `Product \`${id ?? '?'}\`: \`accentOnDark\` must be a palette colour, a role or a six-digit hex value.`)
      if (typeof item?.icon === 'string') need(brand.icons?.items?.some((entry) => entry.id === item.icon), `Product \`${id ?? '?'}\` names icon \`${item.icon}\`, which is not in \`icons.items\`.`)
      else if (item?.icon != null) need(typeof item.icon === 'object' && typeof item.icon.content === 'string' && item.icon.content, `Product \`${id ?? '?'}\`: \`icon\` must be an icon id or { content }.`)
      if (item?.logotype != null) logotypeProblems(item.logotype, `Product \`${id ?? '?'}\`: \`logotype`)
    }
    const parent = products?.parent ?? {}
    if (parent.family != null) need(brand.families?.some((entry) => entry.id === parent.family), `\`products.parent.family\` names family \`${parent.family}\`, which is not defined.`)
    if (parent.signature != null) need(brand.signatures?.some((entry) => entry.id === parent.signature), `\`products.parent.signature\` names signature \`${parent.signature}\`, which is not defined.`)
    if (parent.colourway != null) need(brand.colourways?.[parent.colourway], `\`products.parent.colourway\` names colourway \`${parent.colourway}\`, which is not in \`colourways\`.`)
    const arrangements = products?.lockup?.arrangements
    if (arrangements != null) {
      need(Array.isArray(arrangements) && arrangements.length > 0, '`products.lockup.arrangements` needs at least one arrangement.')
      for (const value of Array.isArray(arrangements) ? arrangements : []) known(value, PRODUCT_ARRANGEMENTS, 'Product arrangement')
    }
    for (const key of ['name', 'label']) {
      const font = products?.lockup?.[key]?.font
      if (font != null) need(brand.fonts?.[font], `\`products.lockup.${key}.font\` names font \`${font}\`, which is not defined.`)
      const size = products?.lockup?.[key]?.size
      if (size != null) need(typeof size === 'number' && Number.isFinite(size) && size > 0, `\`products.lockup.${key}.size\` must be a positive number (a fraction of the parent logo's height).`)
      const leadSize = key === 'name' ? products?.lockup?.name?.leadSize : null
      if (leadSize != null) need(typeof leadSize === 'number' && Number.isFinite(leadSize) && leadSize > 0, '`products.lockup.name.leadSize` must be a positive number (a fraction of the parent logo\'s height).')
    }
    const styles = products?.tile?.styles
    if (styles != null) {
      need(Array.isArray(styles) && styles.length > 0, '`products.tile.styles` needs at least one style.')
      for (const value of Array.isArray(styles) ? styles : []) known(value, PRODUCT_TILE_STYLES, 'Product tile style')
    }
    const directions = new Set()
    for (const direction of products?.directions ?? []) {
      need(typeof direction?.id === 'string' && direction.id && typeof direction.label === 'string' && direction.label, `Product direction \`${direction?.id ?? '?'}\` needs an id and a label.`)
      need(!directions.has(direction?.id), `Product direction \`${direction?.id}\` is listed twice.`)
      directions.add(direction?.id)
      known(direction?.arrangement, arrangements ?? PRODUCT_ARRANGEMENTS, `Product direction \`${direction?.id ?? '?'}\`: arrangement`)
      known(direction?.tile, styles ?? PRODUCT_TILE_STYLES, `Product direction \`${direction?.id ?? '?'}\`: tile style`)
    }
    if (products?.direction != null) need(directions.has(products.direction), `\`products.direction\` names direction \`${products.direction}\`, which is not in \`products.directions\`.`)
    // Lockup variants: named settings over `lockup`, and what they may set.
    const lockupProblems = (spec, where, { sizes = true } = {}) => {
      if (spec == null) return
      if (typeof spec !== 'object') { need(false, `\`${where}\` must be an object.`); return }
      if (spec.separator != null) known(spec.separator, PRODUCT_SEPARATORS, `\`${where}.separator\``)
      if (spec.stack != null) need(typeof spec.stack === 'boolean', `\`${where}.stack\` must be true or false.`)
      if (spec.name?.colour != null) known(spec.name.colour, ['logo', 'accent'], `\`${where}.name.colour\``)
      for (const key of sizes ? ['name', 'label'] : []) {
        const font = spec[key]?.font
        if (font != null) need(brand.fonts?.[font], `\`${where}.${key}.font\` names font \`${font}\`, which is not defined.`)
        for (const size of ['size', 'leadSize', 'tracking']) {
          const value = spec[key]?.[size]
          if (value != null) need(typeof value === 'number' && Number.isFinite(value) && (size === 'tracking' || value > 0), `\`${where}.${key}.${size}\` must be ${size === 'tracking' ? 'a number (ems)' : 'a positive number (a fraction of the parent logo\'s height)'}.`)
        }
      }
    }
    lockupProblems(products?.lockup, 'products.lockup', { sizes: false })
    const variants = new Set()
    for (const variant of products?.variants ?? []) {
      need(typeof variant?.id === 'string' && variant.id && typeof variant.label === 'string' && variant.label, `Product variant \`${variant?.id ?? '?'}\` needs an id and a label.`)
      need(!variants.has(variant?.id), `Product variant \`${variant?.id}\` is listed twice.`)
      variants.add(variant?.id)
      lockupProblems(variant?.lockup, `products.variants.${variant?.id ?? '?'}.lockup`)
    }
    if (products?.variant != null) need(variants.has(products.variant), `\`products.variant\` names variant \`${products.variant}\`, which is not in \`products.variants\`.`)
    for (const direction of products?.directions ?? []) {
      if (direction?.variant != null) need(variants.has(direction.variant), `Product direction \`${direction.id}\` names variant \`${direction.variant}\`, which is not in \`products.variants\`.`)
    }
    if (products?.naming?.fullName != null) need(typeof products.naming.fullName === 'string' && products.naming.fullName.includes('{name}'), '`products.naming.fullName` must be text containing {name}.')
    if (products?.positioning != null) need(typeof products.positioning?.line === 'string', '`products.positioning.line` must be text.')
  }
  // Dots and lines, in patterns and in templates.
  const number = (value) => typeof value === 'number' && Number.isFinite(value)
  for (const spec of brand.patterns ?? []) {
    for (const dot of spec.dots ?? []) need(number(dot.cx) && number(dot.cy) && number(dot.r) && dot.r >= 0, `Pattern \`${spec.id}\` has a dot without a numeric cx, cy and non-negative r.`)
    for (const line of spec.lines ?? []) need(Array.isArray(line.points) && line.points.length >= 2, `Pattern \`${spec.id}\` has a line with fewer than two points.`)
    for (const place of spec.place ?? []) {
      need(number(place.x) && number(place.y) && number(place.scale) && place.scale > 0, `Pattern \`${spec.id}\` needs numeric x, y and a positive scale for each placement.`)
      if (place.symbol != null) need(brand.symbols?.[place.symbol], `Pattern \`${spec.id}\` uses symbol \`${place.symbol}\`, which is not in \`symbols\`.`)
      if (place.rotation != null) need(number(place.rotation), `Pattern \`${spec.id}\` needs a numeric rotation in degrees.`)
    }
  }
  for (const template of brand.templates ?? []) {
    for (const element of template.elements ?? []) {
      if (element.type === 'pattern') {
        need(brand.patterns?.some(spec => spec.id === element.pattern), `Template \`${template.id}\` names pattern \`${element.pattern}\`, which is not defined.`)
        need(number(element.x) && number(element.y) && number(element.width) && number(element.height) && element.width > 0 && element.height > 0, `Template \`${template.id}\` needs numeric pattern coordinates and positive dimensions.`)
      }
      if (element.type === 'dots') need(Array.isArray(element.dots) && element.dots.every((dot) => Array.isArray(dot) && number(dot[0]) && number(dot[1]) && number(dot[2]) && dot[2] >= 0), `Template \`${template.id}\` has a dots element whose dots are not [cx, cy, r] numbers with r of zero or more.`)
      if (element.type === 'polyline') need(Array.isArray(element.points) && element.points.length >= 2, `Template \`${template.id}\` has a polyline with fewer than two points.`)
    }
  }
  // Motion: a library page and its studies.
  if (brand.motion) {
    const studies = brand.motion.studies ?? []
    need(Array.isArray(studies) && studies.length > 0, '`motion.studies` needs at least one study.')
    const seen = new Set()
    for (const study of studies) {
      need(['id', 'name', 'kind', 'timing', 'use', 'description'].every((key) => typeof study[key] === 'string' && study[key]), `Motion study \`${study.id ?? '?'}\` needs an id, name, kind, timing, use and description.`)
      need(!seen.has(study.id), `Motion study \`${study.id}\` is listed twice.`)
      seen.add(study.id)
    }
    for (const [key, value] of Object.entries(brand.motion.tokens?.durations ?? {})) need(number(value) && value > 0, `Motion duration \`${key}\` must be a positive number of milliseconds.`)
  }
  // `$append` belongs only in a revision's changes.
  const appendOutside = (value, path) => {
    if (!value || typeof value !== 'object') return
    if (!Array.isArray(value) && Object.hasOwn(value, '$append')) problems.push(`\`${path}\` uses $append, which belongs only in a revision's changes.`)
    for (const [key, child] of Object.entries(value)) if (!(path === '' && key === 'revisions')) appendOutside(child, path ? `${path}.${key}` : key)
  }
  appendOutside(brand, '')
  // Revisions: each named, with a status and changes, once; and each valid once applied.
  if (!brand.revision) {
    const ids = new Set()
    for (const revision of brand.revisions ?? []) {
      need(typeof revision.id === 'string' && revision.id && typeof revision.status === 'string' && revision.changes && typeof revision.changes === 'object', `Revision \`${revision.id ?? '?'}\` needs an id, a status and changes.`)
      need(!ids.has(revision.id), `Revision \`${revision.id}\` is listed twice.`)
      ids.add(revision.id)
      if (!revision.id || !revision.changes) continue
      try {
        for (const problem of validateBrand(withRevision(brand, revision.id))) problems.push(`Revision \`${revision.id}\`: ${problem}`)
      } catch (error) {
        problems.push(`Revision \`${revision.id}\`: ${error.message}`)
      }
    }
  }
  // Vehicle liveries: the brand's own designs for the Vehicles tab.
  problems.push(...sectionProblems(brand))
  problems.push(...liveryProblems(brand))
  // Device mockups and frames: what the brand says for the Devices tab.
  problems.push(...deviceProblems(brand))
  // Clothing designs: what the brand says for the Clothing tab.
  problems.push(...apparelDesignProblems(brand))
  // The publication system: designed document styles, kinds and documents (publications.js).
  problems.push(...publicationsProblems(brand))
  // Guideline content: about, social, logo story, colour notes, imagery, misuse, type scale (guidelines.js).
  problems.push(...guidelineProblems(brand))
  // Brand-book topics (guidance.js) and the brand's own guidebook choices (guidebook/settings.js).
  problems.push(...guidanceProblems(brand))
  problems.push(...guidebookProblems(brand))
  // Map styling: basemap themes, overlays, markers, areas and ramps (maps.js).
  problems.push(...mapProblems(brand))
  return problems
}

/**
 * The brand's logos, however it defines them: each fixed family in each layout, or each composed
 * signature. `{ key, label, family?, layout?, signature? }`, in order, primary first.
 */
export const logoOptions = (brand) => (brand.families?.length
  ? brand.families.flatMap((entry) => ['horizontal', 'stacked', 'wordmark', ...(entry.stackedWordmark ? ['wordmark-stacked'] : [])].map((layout) => ({ key: `${entry.id}-${layout}`, label: `${entry.label ?? entry.id}, ${layout.replaceAll('-', ' ')}`, family: entry.id, layout })))
  : (brand.signatures ?? []).map((entry) => ({ key: entry.id, label: entry.label ?? entry.id, signature: entry.id })))

/**
 * What a logo can be painted in: palette colours for a fixed family (`logoColours`), or the
 * signature brand's colourways. `{ id, label, colour?, colourway?, raster }`.
 */
export const paintOptions = (brand) => (brand.families?.length
  ? (brand.logoColours ?? ['black']).map((key) => ({ id: key === 'currentColor' ? 'currentcolor' : key, label: key === 'currentColor' ? 'Inherited colour' : colourName(brand, key), colour: key, raster: key !== 'currentColor' }))
  : [...Object.entries(brand.colourways ?? {}).map(([id, spec]) => ({ id, label: spec.label ?? id, colourway: id, raster: true, ground: spec.ground })), ...(brand.logoPolicy?.allowInheritedColour === false ? [] : [{ id: 'currentcolor', label: 'Inherited colour', colour: 'currentColor', raster: false }])])
