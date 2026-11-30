// Exact reconstructed-manual layouts: original SVG geometry, explicitly addressed text/art slots,
// and optional font outlines. These are page masters, not inferred live application templates.
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import * as opentype from 'opentype.js'
import { BC_BOOKS, BC_FAMILIES } from '../../manuals/bc/index.js'
import { escape, n } from './format.js'

const parseFont = opentype.parse ?? opentype.default?.parse
const serialize = (node) => new XMLSerializer().serializeToString(node)
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key)
const nodes = (root, tag) => Array.from(root.getElementsByTagName(tag))
const clone = (value) => JSON.parse(JSON.stringify(value))
const bytesOf = (value) => value instanceof Uint8Array ? value : new Uint8Array(value)
const decode = (value) => new TextDecoder().decode(bytesOf(value))
const fingerprint = (text) => {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return `fnv1a32-${(hash >>> 0).toString(16).padStart(8, '0')}-${text.length}`
}

/** Reject active or remote SVG content instead of silently altering an exact-layout source. */
export const validateManualSvg = (source) => {
  if (typeof source !== 'string' || source.length > 20_000_000) throw new Error('Manual artwork must be SVG text smaller than 20 MB.')
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(source)) throw new Error('Manual artwork cannot contain DTDs, entities or external stylesheets.')
  const problems = []
  const document = new DOMParser({ onError: (level, message) => { if (level !== 'warning') problems.push(message) } }).parseFromString(source, 'image/svg+xml')
  if (document.documentElement?.localName !== 'svg' || problems.length) throw new Error('Manual artwork must be well-formed SVG.')
  const allowed = new Set('svg g defs style title desc metadata path rect circle ellipse line polyline polygon text tspan image use symbol pattern clipPath mask linearGradient radialGradient stop'.toLowerCase().split(' '))
  const safeUrl = (value) => /^#[\w:.-]+$/.test(value) || /^data:(?:font\/(?:woff2?|ttf|otf)|application\/(?:font-woff|x-font-ttf|x-font-opentype)|image\/(?:png|jpeg|webp));base64,[a-z\d+/=\s]+$/i.test(value)
  const checkCss = (css) => {
    if (/\\|@import|expression\s*\(|javascript\s*:|behavior\s*:|-moz-binding/i.test(css)) throw new Error('Manual artwork contains active CSS.')
    for (const match of css.matchAll(/url\s*\(([^)]*)\)/gi)) if (!safeUrl(match[1].trim().replace(/^['"]|['"]$/g, ''))) throw new Error('Manual artwork cannot load external resources.')
  }
  for (const node of nodes(document, '*')) {
    if (!allowed.has(node.localName.toLowerCase())) throw new Error(`Manual artwork contains unsupported element ${node.localName}.`)
    for (const attribute of Array.from(node.attributes)) {
      if (/^on/i.test(attribute.name)) throw new Error('Manual artwork cannot contain event handlers.')
      if (attribute.name.toLowerCase() === 'xml:base') throw new Error('Manual artwork cannot redefine the base for local resource references.')
      if (['d', 'transform', 'viewBox', 'points', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'dx', 'dy', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'stroke-width', 'font-size', 'textLength'].includes(attribute.name) && /NaN|Infinity/i.test(attribute.value)) throw new Error(`Manual artwork contains non-finite geometry in ${attribute.name}.`)
      if (['href', 'xlink:href'].includes(attribute.name) && !safeUrl(attribute.value)) throw new Error('Manual artwork cannot load external resources.')
      if (attribute.name === 'style' || /url\s*\(/i.test(attribute.value)) checkCss(attribute.value)
    }
    if (node.localName === 'style') checkCss(node.textContent)
  }
  return document
}

/** All six books are available when no brand is specified; imported brands can use either family. */
export const manualTemplateBooks = (brandId) => {
  const family = brandId === 'bc-hydro-1983' ? BC_FAMILIES.find((entry) => entry.id === 'bc-hydro') : brandId === 'bc-province-1977' ? BC_FAMILIES.find((entry) => entry.id === 'visual-identity-program') : null
  return BC_BOOKS.filter((book) => !family || family.books.includes(book.id)).map((book) => ({ ...book, pages: book.pages.map((page) => ({ ...page, book: book.id, path: `${book.id}/${page.id}.svg` })) }))
}

const geometry = (node) => Object.fromEntries(['x', 'y', 'font-family', 'font-size', 'font-weight', 'font-style', 'fill', 'transform', 'textLength', 'lengthAdjust', 'text-anchor'].filter((key) => node.hasAttribute(key)).map((key) => [key, node.getAttribute(key)]))
const generalCover = ['brandName', 'programLine1', 'programLine2', 'manualLine1', 'manualLine2', 'edition']
const generalLabels = ['Brand name', 'Program title, first line', 'Program title, second line', 'Manual title, first line', 'Manual title, second line', 'Edition']

export const captureManualTemplate = (svg, { id, label, book, printed } = {}) => {
  const doc = validateManualSvg(svg)
  const root = doc.documentElement
  const viewBox = root.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number)
  const width = viewBox[2] || parseFloat(root.getAttribute('width'))
  const height = viewBox[3] || parseFloat(root.getAttribute('height'))
  if (!(width > 0 && height > 0)) throw new Error('Manual page dimensions must be positive.')
  const slots = nodes(doc, 'text').map((node, index) => ({
    id: book === 'general' && id === 'G01' && generalCover[index] ? generalCover[index] : book === 'hydro' && id === 'H01' && index < 2 ? `coverTitleLine${index + 1}` : `text-${String(index + 1).padStart(4, '0')}`,
    kind: 'text', label: book === 'general' && id === 'G01' && generalLabels[index] ? generalLabels[index] : node.textContent.trim().slice(0, 100) || `Text ${index + 1}`,
    target: { tag: 'text', index }, expected: node.textContent, defaultValue: node.textContent, geometry: geometry(node),
    review: 'Keeps the source baseline, font, transforms and textLength. Changed wording needs fit review; it does not reflow.'
  }))
  if (book === 'general' && id === 'G01') {
    const group = nodes(doc, 'g').find((node) => node.getAttribute('data-role') === 'shared-vector-logo')
    if (group) slots.push({ id: 'logo', kind: 'art', label: 'Cover logo artwork', target: { tag: 'g', role: 'shared-vector-logo', index: 0, content: 'inner' }, expected: Array.from(group.childNodes).map(serialize).join(''), defaultValue: Array.from(group.childNodes).map(serialize).join(''), review: 'Vector artwork in the original local coordinate system; this edits the cover only.' })
  }
  if (book === 'hydro' && id === 'H01') {
    const group = nodes(doc, 'g')[0]
    if (group) slots.push({ id: 'primaryLogo', kind: 'art', label: 'Cover logo artwork', target: { tag: 'g', index: 0, content: 'outer' }, expected: serialize(group), defaultValue: serialize(group), review: 'Vector artwork in the source coordinate system; other manual logos are separate source artwork.' })
  }
  return { format: 'brandkit-manual-template', version: 1, id: id ?? 'manual-page', label: label ?? id ?? 'Manual page', width, height, unit: 'pt', viewBox: viewBox.length === 4 ? viewBox : [0, 0, width, height], physical: [root.getAttribute('width'), root.getAttribute('height')], sourceSvg: svg, sourceFingerprint: fingerprint(svg), source: { book, page: id, printed, reconstruction: true }, slots, notes: ['Exact relative to the repository reconstruction. Source artwork and font substitutions are not the historical printed original.', 'Page snapshots in Word and PowerPoint remain artwork; edit the master fields and regenerate.'] }
}

export const parseManualTemplate = (value) => {
  const input = typeof value === 'string' ? JSON.parse(value) : value
  if (!input || input.version !== 1 || !['brandkit-manual-template', 'brandkit-manual-template-pack'].includes(input.format)) throw new Error('Expected a version 1 manual template or manual template pack.')
  const template = clone(input)
  const pages = template.format === 'brandkit-manual-template-pack' ? template.pages : [template]
  if (!Array.isArray(pages) || !pages.length || pages.length > 200) throw new Error('Manual template packs need between 1 and 200 pages.')
  for (const page of pages) {
    const doc = validateManualSvg(page.sourceSvg)
    if (!Array.isArray(page.slots)) throw new Error('Manual templates need explicit field slots.')
    if (!(page.width > 0 && page.height > 0 && page.width < 10000 && page.height < 10000) || page.unit !== 'pt') throw new Error('Manual page dimensions must be in points.')
    const ids = new Set()
    for (const slot of page.slots) {
      if (!slot.id || ids.has(slot.id) || !['text', 'art'].includes(slot.kind)) throw new Error('Manual field IDs must be unique and fields must be text or art.')
      ids.add(slot.id)
      const target = slot.target
      if (!target || !['text', 'g'].includes(target.tag) || !Number.isInteger(target.index) || target.index < 0) throw new Error(`Invalid target for ${slot.id}.`)
      const candidates = nodes(doc, target.tag).filter((node) => !target.role || node.getAttribute('data-role') === target.role)
      if (!candidates[target.index]) throw new Error(`Missing target for ${slot.id}.`)
    }
    if (page.values != null) {
      if (!page.values || typeof page.values !== 'object' || Array.isArray(page.values)) throw new Error('Saved manual values must be an object.')
      for (const [id, value] of Object.entries(page.values)) if (!ids.has(id) || typeof value !== 'string') throw new Error(`Invalid saved manual field ${id}.`)
    }
  }
  return template
}

const fontCache = new Map()
const readFontIndex = async (read) => {
  if (typeof read !== 'function') throw new Error('Provide a manual asset reader to load the source fonts.')
  const raw = await read('template-fonts/index.json')
  const index = typeof raw === 'object' && raw?.format ? raw : JSON.parse(typeof raw === 'string' ? raw : decode(raw))
  if (index.format !== 'brandkit-manual-template-fonts' || index.version !== 1) throw new Error('Unsupported manual font index.')
  return index
}

/** Resolve an old manual/file/page master by its actual source bytes, not a guessed book label. */
const sourceFromIndex = (template, index) => {
  const actual = fingerprint(template.sourceSvg)
  const known = new Set(BC_BOOKS.flatMap((book) => book.pages.map((page) => `${book.id}/${page.id}`)))
  const matches = Object.entries(index.pages).filter(([key, entry]) => known.has(key) && entry.sourceFingerprint === actual)
  if (matches.length !== 1) return null
  const [book, page] = matches[0][0].split('/')
  return { book, page, sourceFingerprint: actual, sourceSha256: matches[0][1].sourceSha256 }
}
export const resolveManualTemplateSource = async (input, { read }) => {
  const template = parseManualTemplate(input)
  if (template.format !== 'brandkit-manual-template') throw new Error('Resolve one manual source page at a time.')
  return sourceFromIndex(template, await readFontIndex(read))
}
const canonicalFamily = (value) => String(value).replace(/["']/g, '').trim().replace(/^(?:ManualKit\s+)?Helvetica$/i, 'ManualKit Helvetica').replace(/^(?:ManualKit\s+)?Times(?: New Roman)?$/i, 'ManualKit Times')
const fontFor = (provider, family, weight, style, char) => {
  const families = family.split(',').map(canonicalFamily)
  const faces = provider.faces ?? provider
  for (const name of families) {
    const candidates = faces.filter((face) => canonicalFamily(face.family) === name).sort((a, b) => (a.style !== style) - (b.style !== style) || Math.abs((a.weight ?? 400) - weight) - Math.abs((b.weight ?? 400) - weight))
    for (const face of candidates) if (face.font.charToGlyphIndex(char) || /\s/.test(char)) return { font: face.font, syntheticItalic: style === 'italic' && face.style !== 'italic' }
  }
  throw new Error(`The source fonts do not cover ${JSON.stringify(char)} in ${family}, ${weight} ${style}. Supply that face before exporting edited text.`)
}

/** read(relativePath) returns bytes/text, relative to the manuals page base. Fonts load on demand. */
export const loadManualTemplateFonts = async ({ book, page, template, read }) => {
  const index = await readFontIndex(read)
  if (!book && template) {
    const resolved = sourceFromIndex(parseManualTemplate(template), index)
    if (!resolved) throw new Error('This imported SVG does not match a known source page. Its source fonts cannot be assigned from a guessed book name.')
    book = resolved.book; page = resolved.page
  }
  const entry = index.pages[`${book}/${typeof page === 'string' ? page : page.id}`]
  if (!entry) throw new Error(`No source font record for ${book}/${page?.id ?? page}.`)
  const requested = [...entry.fonts]
  const families = new Set(entry.fonts.map((face) => `${face.family}|${face.weight}|${face.style}`))
  // Four Policy reconstruction annotations have an unembedded Helvetica fallback.
  if (book === 'policy-1982') families.add('ManualKit Helvetica|400|normal')
  for (const family of families) for (const id of index.fallbacks[family] ?? []) if (!requested.some((face) => face.id === id)) requested.push({ id, ...index.fonts[id] })
  const faces = await Promise.all(requested.map(async (face) => {
    const spec = index.fonts[face.id]
    if (!spec || !/^font-[a-f\d]+\.(?:otf|ttf)$/.test(spec.file)) throw new Error('Invalid source font path.')
    if (!fontCache.has(face.id)) {
      const pending = Promise.resolve(read(`template-fonts/${spec.file}`)).then((data) => { const bytes = bytesOf(data); return parseFont(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) })
      fontCache.set(face.id, pending)
      pending.catch(() => fontCache.delete(face.id))
    }
    return { ...spec, ...face, font: await fontCache.get(face.id) }
  }))
  return { faces, sourceSha256: entry.sourceSha256 }
}

const inherited = (node, name, fallback) => {
  let current = node
  while (current?.nodeType === 1) {
    if (current.hasAttribute(name)) return current.getAttribute(name)
    current = current.parentNode
  }
  return fallback
}

// opentype.js toPathData's optimized curve serializer can produce NaN for finite CFF commands
// at fractional x offsets (for example the G01 bold "s" at x=223.996, size 29). Serialize its
// already-scaled commands directly, with explicit coordinates and no optimizer.
const glyphPathData = (path) => path.commands.map((command) => {
  const keys = { M: ['x', 'y'], L: ['x', 'y'], C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'], Q: ['x1', 'y1', 'x', 'y'], Z: [] }[command.type]
  if (!keys) throw new Error(`Unsupported source glyph command ${command.type}.`)
  if (keys.some((key) => !Number.isFinite(command[key]))) throw new Error('A source glyph produced non-finite geometry; the export was stopped instead of omitting the glyph.')
  return command.type + keys.map((key) => n(command[key], 5)).join(' ')
}).join('')

const outlineText = (node, provider) => {
  if (Array.from(node.childNodes).some((child) => child.nodeType === 1)) throw new Error('This manual text has nested runs; preserve the source SVG or flatten those runs before outlining.')
  const text = node.textContent
  const family = inherited(node, 'font-family', 'ManualKit Helvetica')
  const size = parseFloat(inherited(node, 'font-size', '12'))
  const weight = parseInt(inherited(node, 'font-weight', '400'), 10) || 400
  const style = inherited(node, 'font-style', 'normal')
  let x = parseFloat(node.getAttribute('x') || '0')
  let y = parseFloat(node.getAttribute('y') || '0')
  const letterSpacing = parseFloat(inherited(node, 'letter-spacing', '0')) || 0
  const runs = Array.from(text).map((char) => ({ char, ...fontFor(provider, family, weight, style, char) }))
  let natural = 0
  const paths = runs.map(({ char, font, syntheticItalic }, index) => {
    const shape = font.getPath(char, natural, 0, size, { kerning: false })
    // The source asks for italic Symbols when that embedded face only supplies regular.
    // Match the CSS fallback with an explicit 14-degree oblique instead of dropping fractions.
    if (syntheticItalic) for (const command of shape.commands) for (const suffix of ['', '1', '2']) if (Number.isFinite(command[`x${suffix}`]) && Number.isFinite(command[`y${suffix}`])) command[`x${suffix}`] -= command[`y${suffix}`] * Math.tan(14 * Math.PI / 180)
    const path = glyphPathData(shape)
    natural += (font.charToGlyph(char).advanceWidth ?? 0) / font.unitsPerEm * size + (index < runs.length - 1 ? letterSpacing : 0)
    return path
  }).join('')
  const constrained = parseFloat(node.getAttribute('textLength'))
  const width = Number.isFinite(constrained) && constrained > 0 ? constrained : natural
  const anchor = inherited(node, 'text-anchor', 'start')
  if (anchor === 'middle') x -= width / 2
  if (anchor === 'end') x -= width
  if (node.getAttribute('dominant-baseline') === 'middle' && runs[0]) y += (runs[0].font.charToGlyph('x').getBoundingBox().y2 || runs[0].font.unitsPerEm * 0.5) / runs[0].font.unitsPerEm * size / 2
  const group = node.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g')
  for (const key of ['transform', 'fill', 'stroke', 'stroke-width', 'stroke-opacity', 'fill-opacity', 'opacity', 'clip-path', 'id']) if (node.hasAttribute(key)) group.setAttribute(key, node.getAttribute(key))
  group.setAttribute('data-manual-text', text)
  group.setAttribute('aria-label', text)
  const path = node.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', paths)
  path.setAttribute('transform', `translate(${n(x)} ${n(y)})${natural && width !== natural ? ` scale(${n(width / natural)} 1)` : ''}`)
  group.appendChild(path)
  node.parentNode.replaceChild(group, node)
}

/** A default render returns the original SVG bytes; changed fields replace only their targets. */
export const renderManualTemplate = (input, { values: overrides, fontProvider, outline = false } = {}) => {
  const template = parseManualTemplate(input)
  if (template.format !== 'brandkit-manual-template') throw new Error('Render one manual page at a time.')
  const values = overrides ?? template.values ?? {}
  const doc = validateManualSvg(template.sourceSvg)
  const warnings = []
  let changed = false
  for (const key of Object.keys(values)) if (!template.slots.some((slot) => slot.id === key)) throw new Error(`Unknown manual field ${key}.`)
  const replacements = []
  for (const slot of template.slots) {
    const value = own(values, slot.id) ? values[slot.id] : slot.defaultValue ?? template.defaults?.[slot.id] ?? slot.expected
    if (typeof value !== 'string') throw new Error(`Manual field ${slot.label ?? slot.id} must be text.`)
    const candidates = nodes(doc, slot.target.tag).filter((node) => !slot.target.role || node.getAttribute('data-role') === slot.target.role)
    let target = candidates[slot.target.index]
    if (slot.kind === 'text' && slot.expected != null && target.textContent !== slot.expected) throw new Error(`The source text for ${slot.id} no longer matches its binding.`)
    const original = slot.defaultValue ?? template.defaults?.[slot.id] ?? slot.expected
    if (value === original) continue
    changed = true
    if (slot.kind === 'text') {
      if (/[\r\n]/.test(value)) throw new Error(`${slot.label ?? slot.id} is one source line; use its separate line fields.`)
      replacements.push({ index: slot.target.index, value })
      target.textContent = value
      warnings.push(`${slot.label ?? slot.id}: changed wording keeps the original baseline${target.hasAttribute('textLength') ? ' and fitted width' : ''}; review its fit.`)
    } else {
      // Older Hydro masters captured a precise inner logo range, while the SVG also has a
      // surrounding source-registration group. Honor that captured range instead of replacing
      // the wrapper merely because its <g> index is zero.
      if (slot.range) {
        const { start, end } = slot.range
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > template.sourceSvg.length || template.sourceSvg.slice(start, end) !== original) throw new Error(`The source artwork range for ${slot.id} no longer matches its binding.`)
        const expected = validateManualSvg(`<svg xmlns="http://www.w3.org/2000/svg">${original}</svg>`).documentElement
        const element = Array.from(expected.childNodes).find((node) => node.nodeType === 1)
        const matching = element ? nodes(doc, slot.target.tag).filter((node) => serialize(node) === serialize(element)) : []
        if (matching.length !== 1) throw new Error(`The source artwork for ${slot.id} does not resolve to one exact group.`)
        target = matching[0]
      }
      const fragment = validateManualSvg(`<svg xmlns="http://www.w3.org/2000/svg">${value}</svg>`).documentElement
      const inner = slot.target.content === 'inner' || slot.target.role === 'shared-vector-logo' && !/^\s*<g\b/.test(original)
      if (inner) { while (target.firstChild) target.removeChild(target.firstChild); for (const node of Array.from(fragment.childNodes)) target.appendChild(doc.importNode(node, true)) }
      else { for (const node of Array.from(fragment.childNodes)) target.parentNode.insertBefore(doc.importNode(node, true), target); target.parentNode.removeChild(target) }
      warnings.push(`${slot.label ?? slot.id}: artwork replaced in the source coordinate system; compare alignment against the source.`)
    }
  }
  if (outline) {
    if (!fontProvider) throw new Error('Load the source manual fonts before making an outlined export.')
    for (const node of nodes(doc, 'text')) outlineText(node, fontProvider)
    for (const node of nodes(doc, 'style')) node.parentNode.removeChild(node)
  }
  let svg = outline || template.slots.some((slot) => slot.kind === 'art' && own(values, slot.id) && values[slot.id] !== (slot.defaultValue ?? template.defaults?.[slot.id] ?? slot.expected)) ? serialize(doc) : template.sourceSvg
  if (!outline && changed && svg === template.sourceSvg) {
    let index = 0
    svg = svg.replace(/(<text\b[^>]*>)([\s\S]*?)(<\/text>)/g, (match, open, content, close) => { const targetIndex = index++; const replacement = replacements.find((entry) => entry.index === targetIndex); return replacement ? `${open}${escape(replacement.value)}${close}` : match })
  }
  if (outline) validateManualSvg(svg)
  return { id: template.id, title: template.label, svg, width: template.width, height: template.height, unit: 'pt', fields: template.slots.map((slot) => ({ ...slot, value: values[slot.id] ?? slot.defaultValue ?? template.defaults?.[slot.id] ?? slot.expected })), warnings, sourceFingerprint: template.sourceFingerprint, changed, outlined: outline }
}

/** A 50% source overlay or a difference blend, with both pages registered to the same viewBox. */
export const manualTemplateOverlay = (sourceSvg, renderedSvg, { mode = 'overlay', opacity = 0.5 } = {}) => {
  const source = validateManualSvg(sourceSvg).documentElement
  const candidate = validateManualSvg(renderedSvg).documentElement
  if (source.getAttribute('viewBox') !== candidate.getAttribute('viewBox')) throw new Error('Source and candidate need matching viewBoxes for an overlay.')
  if (!['overlay', 'difference'].includes(mode)) throw new Error('Overlay mode must be overlay or difference.')
  const alpha = Math.max(0, Math.min(1, Number(opacity)))
  const width = source.getAttribute('width'); const height = source.getAttribute('height')
  for (const root of [source, candidate]) { root.setAttribute('x', '0'); root.setAttribute('y', '0'); root.setAttribute('width', '100%'); root.setAttribute('height', '100%') }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${escape(source.getAttribute('viewBox'))}" width="${escape(width)}" height="${escape(height)}"><g>${serialize(source)}</g><g opacity="${mode === 'difference' ? 1 : alpha}"${mode === 'difference' ? ' style="mix-blend-mode:difference"' : ''}>${serialize(candidate)}</g></svg>`
}
