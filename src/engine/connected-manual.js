// A small, explicit bridge between an identity manual and the application it describes.
// These four diagrams are rendered from the same signature, text and trim geometry that
// their annotations measure. Source scan placement remains evidence, never a replacement
// for a physical measurement or a claim that the substitute typeface is the original face.

import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import * as opentype from 'opentype.js'
import { lockup } from './artwork.js'
import { measureTemplate, renderTemplate, scopeIds, textValue, toUnits } from './templates.js'
import { resolveGuideMeasurement, typesetLine } from './template-guides.js'
import { escape, n6 } from './format.js'

const Path = opentype.Path ?? opentype.default.Path
const PDF_SHA256 = 'ca5e1bc22d8908d69b7f56e75ff84bbfbe7e7e2a4f45260d44bc7372ff775b18'
const BLACK = '#111111'
const FAILURE = '#B3261E'
const IDENTITY = [1, 0, 0, 1, 0, 0]
const XML = 'http://www.w3.org/2000/svg'
const clone = (value) => JSON.parse(JSON.stringify(value))
const ref = (element, edge) => ({ element, edge })
const finite = (value, fallback, name, positive = false) => {
  const result = value == null ? fallback : Number(value)
  if (!Number.isFinite(result) || (positive && result <= 0)) throw new Error(`${name} must be ${positive ? 'positive and ' : ''}finite.`)
  return result
}

export const CONNECTED_MANUAL_DIAGRAMS = [
  { id: 'anatomy', label: 'Signature anatomy', page: 'H02', printed: '1', templateId: null },
  { id: 'letterhead', label: 'Letterhead', page: 'H16', printed: '15', templateId: 'letterhead-standard' },
  { id: 'envelope', label: 'Envelope', page: 'H16', printed: '15', templateId: 'envelope-standard' },
  { id: 'card', label: 'Business card', page: 'H16', printed: '15', templateId: 'card-standard' }
]

// Registration is in source PDF points. Each transform is declared once, never fitted to
// a changed logo or changed text. Letterhead registration anchors its signature, because
// its drawn paper witnesses conflict with the printed physical dimensions.
const SOURCE_PLACEMENTS = {
  anatomy: { x: 292, y: 697.375, scale: 1, anchor: 'Source signature left and baseline rule centre', crop: [280, 630, 550, 733] },
  letterhead: { x: -6, y: 9, scale: 1, anchor: 'Source signature left and baseline; paper witnesses intentionally retain their physical residual', crop: [308, 0, 612, 114] },
  envelope: { x: 282.5, y: 261.25, scale: 1, anchor: 'Source paper left and top', crop: [244, 232, 603, 568] },
  card: { x: 245.6, y: 585.125, scale: 1, anchor: 'Source card left and top edge centres', crop: [239, 563, 612, 735] }
}

const multiply = (a, b) => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]
]
const point = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
const transform = (value = '') => {
  let matrix = IDENTITY
  for (const [, name, args] of value.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    const v = args.trim().split(/[\s,]+/).map(Number)
    let next
    if (name === 'matrix' && v.length === 6) next = v
    else if (name === 'translate') next = [1, 0, 0, 1, v[0], v[1] ?? 0]
    else if (name === 'scale') next = [v[0], 0, 0, v[1] ?? v[0], 0, 0]
    else if (name === 'rotate') {
      const angle = v[0] * Math.PI / 180
      next = [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0]
      if (v.length === 3) next = multiply(multiply([1, 0, 0, 1, v[1], v[2]], next), [1, 0, 0, 1, -v[1], -v[2]])
    } else throw new Error(`Unsupported signature transform: ${name}. Its anatomy must not be guessed.`)
    if (!next.every(Number.isFinite)) throw new Error('Invalid signature transform.')
    matrix = multiply(matrix, next)
  }
  return matrix
}
const union = (boxes) => {
  const present = boxes.filter(Boolean)
  if (!present.length) return null
  return { left: Math.min(...present.map(b => b.left)), top: Math.min(...present.map(b => b.top)), right: Math.max(...present.map(b => b.right)), bottom: Math.max(...present.map(b => b.bottom)) }
}
const svgBox = (node, parent = IDENTITY, records = []) => {
  if (node.nodeType !== 1 || ['defs', 'title', 'desc', 'metadata'].includes(node.localName)) return null
  const matrix = multiply(parent, transform(node.getAttribute('transform') ?? ''))
  const number = (name, fallback = 0) => Number(node.getAttribute(name) || fallback)
  let own
  if (node.localName === 'path') {
    const path = new Path()
    path.fromSVG(node.getAttribute('d') || '', { flipY: false })
    path.commands = path.commands.map(command => {
      const c = { ...command }
      for (const [x, y] of [['x', 'y'], ['x1', 'y1'], ['x2', 'y2']]) if (x in c) [c[x], c[y]] = point(matrix, c[x], c[y])
      return c
    })
    if (path.commands.length) { const b = path.getBoundingBox(); own = { left: b.x1, top: b.y1, right: b.x2, bottom: b.y2 } }
  } else if (node.localName === 'circle' || node.localName === 'ellipse') {
    const [cx, cy] = point(matrix, number('cx'), number('cy'))
    const rx = number(node.localName === 'circle' ? 'r' : 'rx'), ry = number(node.localName === 'circle' ? 'r' : 'ry')
    const stroke = node.getAttribute('stroke') && node.getAttribute('stroke') !== 'none' ? number('stroke-width', 1) / 2 : 0
    const w = Math.hypot(matrix[0] * (rx + stroke), matrix[2] * (ry + stroke))
    const h = Math.hypot(matrix[1] * (rx + stroke), matrix[3] * (ry + stroke))
    own = { left: cx - w, top: cy - h, right: cx + w, bottom: cy + h }
  } else if (node.localName === 'rect') {
    const x = number('x'), y = number('y'), w = number('width'), h = number('height')
    const p = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => point(matrix, px, py))
    own = { left: Math.min(...p.map(p => p[0])), right: Math.max(...p.map(p => p[0])), top: Math.min(...p.map(p => p[1])), bottom: Math.max(...p.map(p => p[1])) }
  }
  const children = []
  for (let child = node.firstChild; child; child = child.nextSibling) children.push(svgBox(child, matrix, records))
  const bounds = union([own, ...children])
  if (bounds) records.push({ node, matrix, bounds, text: node.getAttribute('data-text') || null })
  return bounds
}

const stripSvg = (svg) => svg.replace(/^[\s\S]*?<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title\b[^>]*>[\s\S]*?<\/title>/g, '').replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/g, '')
const elementMarkup = (ctx, template, element) => {
  const svg = renderTemplate({ ...ctx, outline: true, showLayoutGuides: false }, { ...template, guides: undefined, elements: [element] }).svg
  const id = element.id ?? (element.type === 'logo' ? 'brand-logo' : element.type)
  return `<g data-element-id="${escape(id)}" aria-label="${escape(element.label ?? id)}">${stripSvg(svg)}</g>`
}

const fontMetrics = (ctx, role, size, baseline) => {
  if (!ctx.fonts?.has(role) || !ctx.fonts?.bounds) throw new Error(`Connected typography requires the loaded ${role} font and its actual outline bounds.`)
  const cap = ctx.fonts.bounds('H', role, size), x = ctx.fonts.bounds('x', role, size)
  const font = ctx.fonts.faces?.[role]?.font
  const upem = font?.unitsPerEm
  const ascender = font?.tables?.os2?.sTypoAscender
  const descender = font?.tables?.os2?.sTypoDescender
  return {
    fontSize: size, capHeight: -cap.y1, xHeight: -x.y1,
    cap: baseline + cap.y1, xHeightLine: baseline + x.y1,
    ...(upem && Number.isFinite(ascender) && Number.isFinite(descender) && ascender > descender ? { emTop: baseline - ascender * size / (ascender - descender), emBottom: baseline - descender * size / (ascender - descender), emMetricMethod: 'One nominal em, positioned by the OS/2 typographic ascender/descender ratio', fontTypographicHeight: (ascender - descender) * size / upem } : {}),
    metricMethod: 'Loaded font H and x outline bounds; nominal size is independent of ink height', fontRole: role,
    fontFamily: ctx.brand.fonts?.[role]?.family ?? role
  }
}

const addTextMetrics = (ctx, template, sources) => {
  for (const element of template.elements.filter(e => e.type === 'text' || e.type === 'lines')) {
    const box = sources.elements.get(element.id)
    if (!box) continue
    const role = element.font ?? 'body', size = toUnits(element.size, 'pt')
    const rows = element.type === 'lines' ? element.lines.map(line => textValue(ctx, { ...element, ...line, id: line.id })).filter(text => text.trim()) : [textValue(ctx, element)]
    const baselines = box.rows?.map(row => row.baseline) ?? [box.baseline]
    const ink = union(rows.map((text, i) => {
      const b = ctx.fonts.bounds(text, role, size)
      const width = ctx.fonts.width(text, role, size)
      const x = element.anchor === 'end' ? element.x - width : element.anchor === 'middle' ? element.x - width / 2 : element.x
      return { left: x + b.x1, top: baselines[i] + b.y1, right: x + b.x2, bottom: baselines[i] + b.y2 }
    }))
    const metrics = fontMetrics(ctx, role, size, box.baseline ?? box.firstBaseline)
    Object.assign(box, metrics, { ink, metrics: { ...metrics, leading: element.leading ?? size }, leading: element.leading ?? size, text: rows.join('\n') })
  }
}

const sourceFor = (descriptor) => ({
  document: 'BC Hydro Graphic Standards Manual — 1983', pdfSha256: PDF_SHA256,
  page: descriptor.page, pdfPage: Number(descriptor.page.slice(1)), printed: descriptor.printed,
  coordinateUnit: 'pt', pageSize: [612, 792],
  sourceKind: 'Original scanned manual; printed dimensions and raster geometry audited separately',
  fontStatus: 'TeX Gyre Termes is the supplied reconstruction face. Original Times has not been recovered from the scan.',
  sourceTemplate: descriptor.templateId,
  placement: { ...SOURCE_PLACEMENTS[descriptor.id] },
  crop: [...SOURCE_PLACEMENTS[descriptor.id].crop],
  scanMeasurementTolerancePt: 0.5
})

const sourceValues = (id) => id === 'card' ? { name: 'Mary E. Duncan', title: 'Land Use Planner', division: 'Properties Division', street: '1045 Howe Street', city: 'Vancouver', 'postal-code': 'V6Z 2B1', telephone: '(604) 663-0000' } : id === 'letterhead' ? { street: '970 Burrard Street', city: 'Vancouver', 'postal-code': 'V6Z 1Y3', telex: '04·54395' } : {}

const buildTemplate = (ctx, id, options) => {
  const descriptor = CONNECTED_MANUAL_DIAGRAMS.find(d => d.id === id)
  const original = id === 'anatomy' ? { id: 'anatomy', label: descriptor.label, unit: 'pt', width: 300, height: 100, elements: [{ type: 'logo', id: 'brand-logo', signature: 'standard', colourway: 'black', x: 0, y: 0, width: 174, anchorY: 'baseline' }] } : ctx.brand.templates?.find(t => t.id === descriptor.templateId)
  if (!original) throw new Error(`The brand does not define ${descriptor.templateId}. Supply an application template before connecting a manual diagram.`)
  const template = clone(original)
  const fromUnit = template.unit ?? 'px'
  const u = (value) => typeof value === 'number' ? toUnits(`${value}${fromUnit}`, 'pt') : toUnits(value, 'pt')
  template.width = u(template.width); template.height = u(template.height); template.unit = 'pt'
  template.physical = [`${template.width}pt`, `${template.height}pt`]
  delete template.guides
  template.elements = template.elements.filter(e => e.type !== 'background').map(element => {
    for (const key of ['x', 'y', 'width', 'height', 'size', 'leading', 'tracking']) if (element[key] != null) element[key] = u(element[key])
    if (element.type === 'logo') element.id = 'brand-logo'
    return element
  })
  const logo = template.elements.find(e => e.type === 'logo')
  if (!logo) throw new Error('A connected manual application requires a logo element.')
  const signature = options.signature ?? logo.signature
  if (!ctx.brand.signatures?.some(s => s.id === signature)) throw new Error(`Unknown signature: ${signature}`)
  Object.assign(logo, { signature, width: finite(options.logoWidthPt, id === 'anatomy' ? 174 : 108, 'Logo width', true), x: finite(options.logoXPt, id === 'anatomy' ? 0 : id === 'letterhead' ? template.width - 288 : id === 'envelope' ? 36 : template.width - 180, 'Logo x'), y: finite(options.logoBaselinePt, id === 'anatomy' ? 0 : id === 'letterhead' ? 72 : id === 'envelope' ? 54 : 45, 'Logo baseline'), anchorY: 'baseline', colourway: 'black' })
  if (id === 'anatomy' && options.typeSizePt != null) {
    const master = lockup(ctx, { signature, colourway: 'black' })
    const document = new DOMParser().parseFromString(`<svg xmlns="${XML}">${master.art}</svg>`, 'image/svg+xml')
    const records = []; svgBox(document.documentElement, IDENTITY, records)
    const H = records.find(r => r.text === 'H')
    const role = ctx.brand.signatures.find(s => s.id === signature)?.metrics?.font ?? 'body'
    const unitsPerEm = ctx.fonts.faces?.[role]?.font?.unitsPerEm
    if (!H || !unitsPerEm) throw new Error('Changing anatomy type size requires a semantic H glyph and the loaded font.')
    const nominal = Math.hypot(H.matrix[2], H.matrix[3]) * unitsPerEm
    logo.width = finite(options.typeSizePt, 0, 'Anatomy type size', true) * master.width / nominal
  }
  delete logo.height; delete logo.points
  const measured = measureTemplate(ctx, template).elements.get('brand-logo')
  if (!Number.isFinite(measured?.logotype) || !Number.isFinite(measured?.baseline)) throw new Error('This signature needs measured logotype and baseline anchors before it can drive the manual.')
  const master = lockup(ctx, { signature, colourway: 'black' })
  const masterDocument = new DOMParser().parseFromString(`<svg xmlns="${XML}">${master.art}</svg>`, 'image/svg+xml')
  const masterRecords = []; svgBox(masterDocument.documentElement, IDENTITY, masterRecords)
  const glyphInk = union(masterRecords.filter(r => r.text && r.node.localName === 'g').map(r => r.bounds))
  measured.logotypeInk = glyphInk ? measured.left + glyphInk.left * logo.width / master.width : measured.logotype
  const bindings = []
  const bind = (element, property, source, edge, offset = 0) => {
    const box = source === 'trim' ? { left: 0, top: 0, right: template.width, bottom: template.height } : source === 'brand-logotype' ? { inkLeft: measured.logotypeInk } : measured
    element[property] = box[edge] + offset
    bindings.push({ target: { element: element.id, property }, source: source === 'trim' ? `trim.${edge}` : ref(source, edge), offset, unit: 'pt' })
  }
  const bindCardInk = (element) => {
    const text = element.type === 'lines' ? textValue(ctx, element.lines[0]) : textValue(ctx, element)
    const bearing = text.trim() ? ctx.fonts.bounds(text, element.font, element.size).x1 : 0
    bind(element, 'x', 'brand-logotype', 'inkLeft', 3.25 - bearing)
  }
  for (const element of template.elements.filter(e => e.type === 'text' || e.type === 'lines')) {
    element.font = options.fontRole ?? element.font ?? 'body'
    if (element.id === 'address') { bind(element, 'x', 'brand-logo', 'logotype'); bind(element, 'y', 'brand-logo', 'baseline', 13.5); element.size = finite(options.bodySizePt, 10, 'Address size', true); element.leading = finite(options.leadingPt, 11, 'Address leading', true) }
    if (element.id === 'return-statement') { bind(element, 'x', 'brand-logo', 'logotype'); element.y = 18; element.size = finite(options.returnSizePt, 10, 'Return statement size', true) }
    if (element.id === 'form-number') { element.x = 18; element.y = 18; element.size = finite(options.formNumberSizePt, 6, 'Form number size', true) }
    if (element.id === 'name') { element.y = 81; element.size = finite(options.nameSizePt, 12, 'Name size', true); bindCardInk(element) }
    if (element.id === 'card-details') { bind(element, 'y', 'trim', 'bottom', -18); element.size = finite(options.bodySizePt, 8, 'Details size', true); element.leading = finite(options.leadingPt, 9, 'Details leading', true); bindCardInk(element) }
    if (element.id === 'card-telephone') { bind(element, 'x', 'brand-logo', 'left'); bind(element, 'y', 'trim', 'bottom', -18); element.size = finite(options.bodySizePt, 8, 'Telephone size', true); element.leading = finite(options.leadingPt, 9, 'Telephone leading', true) }
  }
  // A deliberate local edit may break a constraint. Keep its measured failure visible.
  for (const [id, changes] of Object.entries(options.elementOverrides ?? {})) {
    const element = template.elements.find(e => e.id === id)
    if (!element) throw new Error(`Unknown editable element: ${id}`)
    for (const [key, value] of Object.entries(changes)) {
      if (!['x', 'y', 'width', 'size', 'leading'].includes(key)) throw new Error(`Unsupported element override: ${key}`)
      element[key] = finite(value, element[key], `${id}.${key}`, ['width', 'size', 'leading'].includes(key))
    }
  }
  return { template, bindings }
}

const dimension = (id, axis, from, to, expected, route, label) => ({ id, type: 'dimension', axis, from, to, label, measurement: { unit: 'in', fraction: 16 }, constraint: { value: expected, unit: 'in', tolerance: 0.0001 }, route: { arrows: true, ...route } })
const callout = (id, element, metric, expected, route, label) => ({ id, type: 'callout', target: { element }, label, measurement: { metric, unit: 'pt', precision: 2, suffix: ' point' }, constraint: { value: expected, unit: 'pt', tolerance: 0.0001 }, route })
const alignment = (id, axis, refs, label) => ({ id, type: 'align', axis, refs, label, measurement: { unit: 'pt', precision: 3, display: 'both' }, constraint: { value: 0, unit: 'pt', tolerance: 0.01 }, inspectorOnly: true })

const applicationRules = (id, sources) => {
  const W = sources.width
  const logo = sources.elements.get('brand-logo')
  const commonWidth = dimension('signature-width', 'x', ref('brand-logo', 'left'), ref('brand-logo', 'right'), 1.5, { track: id === 'letterhead' ? 18 : id === 'envelope' ? -19 : -8 })
  if (id === 'letterhead') return [
    dimension('right-offset', 'x', ref('brand-logo', 'left'), 'trim.right', 4, { track: 0 }), commonWidth,
    dimension('top-baseline', 'y', 'trim.top', ref('brand-logo', 'baseline'), 1, { track: W, labelOffset: 3 }),
    dimension('address-gap', 'y', ref('brand-logo', 'baseline'), ref('address', 'firstBaseline'), 3 / 16, { track: W - 6 }),
    { ...callout('address-type-size', 'address', 'fontSize', 10, { textX: W + 18 }, 'Address type size'), inspectorOnly: true },
    { ...callout('address-leading', 'address', 'leading', 11, {}, 'Address leading'), inspectorOnly: true },
    alignment('address-logotype-alignment', 'x', [ref('brand-logo', 'logotype'), ref('address', 'left')], 'Address under logotype')
  ]
  if (id === 'envelope') return [
    dimension('form-left-offset', 'x', 'trim.left', ref('form-number', 'left'), 1 / 4, { track: -5 }),
    dimension('signature-left-offset', 'x', 'trim.left', ref('brand-logo', 'left'), 1 / 2, { track: -21 }), commonWidth,
    dimension('form-top-baseline', 'y', 'trim.top', ref('form-number', 'baseline'), 1 / 4, { track: -12, labelOffset: -14 }),
    dimension('signature-top-baseline', 'y', 'trim.top', ref('brand-logo', 'baseline'), 3 / 4, { track: -26.75 }),
    { ...callout('form-type-size', 'form-number', 'fontSize', 6, {}, 'Form number type size'), inspectorOnly: true },
    { ...callout('return-type-size', 'return-statement', 'fontSize', 10, {}, 'Return statement type size'), inspectorOnly: true },
    alignment('return-logotype-alignment', 'x', [ref('brand-logo', 'logotype'), ref('return-statement', 'left')], 'Return statement under logotype')
  ]
  return [
    dimension('right-offset', 'x', ref('brand-logo', 'left'), 'trim.right', 2.5, { track: -15 }), commonWidth,
    dimension('signature-top-baseline', 'y', 'trim.top', ref('brand-logo', 'baseline'), 5 / 8, { track: W + 10, labelOffset: 2 }),
    dimension('name-top-baseline', 'y', 'trim.top', ref('name', 'baseline'), 1.125, { track: W + 21, labelAt: 0.65 }),
    dimension('bottom-baseline', 'y', ref('card-details', 'lastBaseline'), 'trim.bottom', 1 / 4, { track: W + 10, labelOffset: 2 }),
    { id: 'signature-finish', type: 'note', target: { element: 'brand-logo' }, label: 'blind embossed\nsignature', route: { textX: W + 31, textY: logo.baseline - 9, at: 'baseline' }, property: 'finish', value: 'blind embossed' },
    callout('name-type-size', 'name', 'fontSize', 12, { textX: W + 31, at: 'baseline' }),
    callout('details-type-size', 'card-details', 'fontSize', 8, { textX: W + 31, at: 'firstBaseline', leadingTarget: true }),
    { ...callout('details-leading', 'card-details', 'leading', 9, {}, 'Details leading'), inspectorOnly: true },
    alignment('telephone-edge', 'x', [ref('brand-logo', 'left'), ref('card-telephone', 'right')], 'Telephone ends at symbol left'),
    alignment('telephone-baseline', 'y', [ref('card-telephone', 'lastBaseline'), ref('card-details', 'lastBaseline')], 'Telephone and last address baseline'),
    alignment('name-logotype-alignment', 'x', [{ ...ref('brand-logotype', 'inkLeft'), offset: 3.25 }, ref('name', 'inkLeft')], 'Name at source optical inset'),
    alignment('details-logotype-alignment', 'x', [{ ...ref('brand-logotype', 'inkLeft'), offset: 3.25 }, ref('card-details', 'inkLeft')], 'Details at source optical inset')
  ]
}

const anatomyParts = (ctx, template, sources, art) => {
  const document = new DOMParser().parseFromString(`<svg xmlns="${XML}">${art}</svg>`, 'image/svg+xml')
  const records = []; svgBox(document.documentElement, IDENTITY, records)
  const glyphs = records.filter(r => r.text && r.node.localName === 'g')
  const H = glyphs.find(g => g.text === 'H')
  const circle = records.find(r => r.node.localName === 'circle')
  if (!H || !circle || !glyphs.length) throw new Error('This outlined signature does not expose an H glyph and symbol circle. Supply semantic part metadata before generating anatomy.')
  const logo = sources.elements.get('brand-logo')
  const layoutBaseline = logo.baseline
  const role = ctx.brand.signatures.find(s => s.id === template.elements.find(e => e.type === 'logo').signature)?.metrics?.font ?? 'body'
  const unitsPerEm = ctx.fonts.faces?.[role]?.font?.unitsPerEm
  if (!unitsPerEm) throw new Error('Anatomy type size requires the loaded face unitsPerEm.')
  const size = Math.hypot(H.matrix[2], H.matrix[3]) * unitsPerEm
  const baseline = H.matrix[5]
  const metrics = fontMetrics(ctx, role, size, baseline)
  const logotypeBounds = union(glyphs.map(g => g.bounds))
  const common = { ...metrics, baseline, cap: H.bounds.top, ink: logotypeBounds, metrics: { ...metrics, capHeight: baseline - H.bounds.top }, metricMethod: 'Actual outlined H transform and path bounds; x-height from the loaded x outline at the same nominal font scale' }
  sources.elements.set('brand-symbol', { ...circle.bounds, ink: circle.bounds })
  sources.elements.set('brand-logotype', { ...logotypeBounds, ...common })
  sources.elements.set('brand-capital', { ...H.bounds, ...common, ink: H.bounds })
  Object.assign(logo, common, {
    ink: union([circle.bounds, logotypeBounds]),
    // Application dimensions measure the full-precision placement anchor that rendered
    // the logo. The serialized path transform is independently reported, so its six-place
    // rounding never rewrites a declared 72 pt baseline into 71.999906 pt.
    baseline: template.id === 'anatomy' ? baseline : layoutBaseline,
    serializedInkMetrics: { baseline, cap: H.bounds.top, logotypeBounds, symbolBounds: circle.bounds }
  })
  // IDs and targets are on the visible paths themselves; no invisible substitute drawing.
  const symbolGroup = circle.node.parentNode
  symbolGroup.setAttribute('data-element-id', 'brand-symbol')
  symbolGroup.setAttribute('id', 'brand-symbol')
  const glyphParent = glyphs[0].node.parentNode
  const logotypeGroup = document.createElementNS(XML, 'g')
  logotypeGroup.setAttribute('id', 'brand-logotype'); logotypeGroup.setAttribute('data-element-id', 'brand-logotype')
  glyphParent.insertBefore(logotypeGroup, glyphs[0].node)
  glyphs.forEach((glyph, i) => { glyph.node.setAttribute('id', glyph === H ? 'brand-capital' : `brand-glyph-${i}`); glyph.node.setAttribute('data-element-id', glyph === H ? 'brand-capital' : 'brand-logotype'); logotypeGroup.appendChild(glyph.node) })
  return stripSvg(new XMLSerializer().serializeToString(document.documentElement))
}

const anatomyRules = (sources) => {
  const logo = sources.elements.get('brand-logo'), logotype = sources.elements.get('brand-logotype'), symbol = sources.elements.get('brand-symbol')
  const dim = (id, axis, from, to, label, route) => ({ id, type: 'dimension', axis, from, to, label, measurement: { unit: 'pt', precision: 2, display: 'label' }, route })
  return [
    dim('signature-span', 'x', ref('brand-logo', 'left'), ref('brand-logo', 'right'), 'signature', { track: logo.cap - 30, arrows: true }),
    dim('logotype-span', 'x', ref('brand-logotype', 'inkLeft'), ref('brand-logotype', 'inkRight'), 'logotype', { track: logo.cap - 13, arrows: true }),
    { id: 'symbol-part', type: 'note', target: { element: 'brand-symbol' }, label: 'symbol', route: { textX: (symbol.left + symbol.right) / 2, textY: symbol.top - 6, anchor: 'middle', noLeader: true } },
    dim('cap-height', 'y', ref('brand-capital', 'cap'), ref('brand-capital', 'baseline'), 'cap-height', { track: logo.right + 52, labelOffset: -12, arrows: true }),
    dim('x-height', 'y', ref('brand-logotype', 'xHeight'), ref('brand-logotype', 'baseline'), 'x-height', { track: logo.right + 4, labelOffset: 6, arrows: true }),
    { id: 'type-size', type: 'callout', target: { element: 'brand-logotype' }, label: 'typesize', measurement: { metric: 'fontSize', unit: 'pt', precision: 2, display: 'label' }, route: { typeExtent: true, track: logo.right + 67 } },
    { id: 'baseline', type: 'note', target: { element: 'brand-logotype' }, label: 'baseline', route: { textX: logotype.left + 80, textY: logo.baseline + 26, at: 'baseline', elbow: true } }
  ]
}

const labelSvg = (ctx, text, x, y, options = {}) => {
  const { size = 8, anchor = 'start', colour = BLACK, font = 'italic' } = options
  const role = ctx.fonts.has(font) ? font : 'body'
  return String(text).split('\n').map((line, i) => {
    const { runs, width } = typesetLine(line, size, (text, size) => ctx.fonts.width(text, role, size))
    const left = x - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0)
    return runs.map(run => `<path fill="${colour}" d="${ctx.fonts.path(run.text, role, run.size, left + run.dx, y + i * size * 1.15 + run.dy)}"/>`).join('')
  }).join('')
}
const lineSvg = (x1, y1, x2, y2, colour = BLACK, width = 0.35) => `<path d="M${n6(x1)} ${n6(y1)}L${n6(x2)} ${n6(y2)}" fill="none" stroke="${colour}" stroke-width="${width}"/>`
const targetsOf = (rule) => [...new Set([rule.from, rule.to, rule.target, ...(rule.refs ?? [])].filter(Boolean).map(r => typeof r === 'string' ? 'trim' : r.element).filter(Boolean))]
const renderRule = (ctx, rule, result, sources) => {
  if (rule.inspectorOnly) return ''
  const colour = result?.status === 'fail' ? FAILURE : BLACK
  const route = rule.route ?? {}
  let content = '', label = result?.label ?? rule.label
  if (rule.type === 'dimension') {
    const { from, to } = result.connections
    const a = from.at, b = to.at, track = route.track
    if (rule.axis === 'x') {
      const startY = c => c.box ? (track < c.box.top ? c.box.top : c.box.bottom) : sources.trim.top
      content += lineSvg(a, startY(from), a, track - 5, colour) + lineSvg(b, startY(to), b, track - 5, colour)
      content += lineSvg(a, track, b, track, colour)
      if (route.arrows) content += `<path fill="${colour}" d="M${n6(a)} ${n6(track)}l3 -1.1v2.2ZM${n6(b)} ${n6(track)}l-3 -1.1v2.2Z"/>`
      const size = 8, width = ctx.fonts.width(label, ctx.fonts.has('italic') ? 'italic' : 'body', size) + 4
      const x = (a + b) / 2
      // Explicit annotation-label knockout; it never covers underlying brand artwork.
      content += `<rect data-annotation-label-background="true" x="${n6(x - width / 2)}" y="${n6(track - 6)}" width="${n6(width)}" height="9" fill="white"/>`
      content += labelSvg(ctx, label, x, track + 2, { colour, anchor: 'middle', font: rule.label && !rule.constraint ? 'body' : 'italic' })
    } else {
      const startX = c => c.box ? (track < c.box.left ? c.box.left : c.box.right) : track < sources.trim.left ? sources.trim.left : sources.trim.right
      content += lineSvg(startX(from), a, track + 5, a, colour) + lineSvg(startX(to), b, track + 5, b, colour)
      content += lineSvg(track, a, track, b, colour)
      if (route.arrows) content += `<path fill="${colour}" d="M${n6(track)} ${n6(a)}l-1.1 3h2.2ZM${n6(track)} ${n6(b)}l-1.1 -3h2.2Z"/>`
      const labelY = a + (b - a) * (route.labelAt ?? 0.5) + 2
      if (rule.constraint) {
        const size = 8, width = typesetLine(label, size, (text, size) => ctx.fonts.width(text, ctx.fonts.has('italic') ? 'italic' : 'body', size)).width + 3
        content += `<rect data-annotation-label-background="true" x="${n6(track - width / 2)}" y="${n6(labelY - 7)}" width="${n6(width)}" height="9" fill="white"/>`
        content += labelSvg(ctx, label, track, labelY, { colour, anchor: 'middle' })
      } else content += labelSvg(ctx, label, track + (route.labelOffset ?? 4), labelY, { colour, font: 'body' })
    }
  } else if (rule.target) {
    const box = sources.elements.get(rule.target.element)
    if (!box) return ''
    const at = route.at ?? 'baseline'
    const y = box[at] ?? box.firstBaseline ?? (box.top + box.bottom) / 2
    const textX = route.textX ?? box.right + 14, textY = route.textY ?? y - 2
    if (route.typeExtent) {
      const top = box.cap, bottom = box.ink.bottom, x = route.track
      content += lineSvg(box.left + (box.right - box.left) * 0.22, top, x, top, colour)
      content += lineSvg(box.left + (box.right - box.left) * 0.56, bottom, x, bottom, colour)
      content += lineSvg(x, top - 20, x, top, colour) + lineSvg(x, bottom, x, bottom + 18, colour) + lineSvg(x - 10, bottom + 18, x, bottom + 18, colour)
      content += `<path fill="${colour}" d="M${n6(x)} ${n6(top)}l-1.1 -3h2.2ZM${n6(x)} ${n6(bottom)}l-1.1 3h2.2Z"/>`
      content += labelSvg(ctx, label, x - 35, bottom + 20, { colour, font: 'body' })
      return `<g id="annotation-${escape(rule.id)}" data-annotation-id="${escape(rule.id)}" data-target-ids="${escape(targetsOf(rule).join(' '))}" data-status="${result?.status ?? 'connected'}" aria-label="${escape(label)}">${content}</g>`
    }
    if (route.leadingTarget) {
      const leading = box.metrics.leading
      label = `${n6(result.value)} on ${n6(leading)} point${result.status === 'fail' || Math.abs(leading - 9) > 0.0001 ? ' (required 8 on 9)' : ''}`
    }
    if (!route.noLeader) {
      if (route.elbow) content += lineSvg(textX - 15, y, textX - 15, textY - 2, colour) + lineSvg(textX - 15, textY - 2, textX - 4, textY - 2, colour)
      else content += lineSvg(box.right + 3, y, textX - 5, y, colour)
    }
    content += labelSvg(ctx, label, textX, textY, { colour, anchor: route.anchor, font: rule.id === 'baseline' || rule.id === 'symbol-part' ? 'body' : 'italic' })
  }
  return `<g id="annotation-${escape(rule.id)}" data-annotation-id="${escape(rule.id)}" data-target-ids="${escape(targetsOf(rule).join(' '))}" data-status="${result?.status ?? 'connected'}" aria-label="${escape(label)}">${content}</g>`
}

const modelControls = (id, template, values) => {
  const logo = template.elements.find(e => e.type === 'logo')
  const defaultX = id === 'anatomy' ? 0 : id === 'letterhead' ? 324 : id === 'envelope' ? 36 : 72
  const defaultY = id === 'anatomy' ? 0 : id === 'letterhead' ? 72 : id === 'envelope' ? 54 : 45
  const controls = [
    { key: 'logoWidthPt', label: 'Signature width', type: 'number', unit: 'pt', value: logo.width, target: { element: 'brand-logo', property: 'width' }, min: 36, max: 240, step: 1 },
    { key: 'logoXPt', label: 'Signature x', type: 'number', unit: 'pt', value: logo.x, target: { element: 'brand-logo', property: 'x' }, min: defaultX - 72, max: defaultX + 72, step: 1 },
    { key: 'logoBaselinePt', label: 'Signature baseline', type: 'number', unit: 'pt', value: logo.y, target: { element: 'brand-logo', property: 'y' }, min: defaultY - 36, max: defaultY + 72, step: 1 }
  ]
  const add = (key, elementId, property, label) => {
    const element = template.elements.find(e => e.id === elementId)
    if (element) controls.push({ key, label, type: 'number', unit: 'pt', value: element[property], target: { element: elementId, property }, min: 4, max: 30, step: 0.5 })
  }
  add('nameSizePt', 'name', 'size', 'Name type size')
  add('bodySizePt', id === 'card' ? 'card-details' : 'address', 'size', 'Body type size')
  add('leadingPt', id === 'card' ? 'card-details' : 'address', 'leading', 'Body leading')
  add('returnSizePt', 'return-statement', 'size', 'Return type size')
  add('formNumberSizePt', 'form-number', 'size', 'Form number type size')
  for (const key of id === 'card' ? ['name', 'title', 'division', 'street', 'city', 'postal-code', 'telephone'] : id === 'letterhead' ? ['street', 'city', 'postal-code', 'telex'] : id === 'envelope' ? ['return-statement', 'form-number'] : []) {
    const element = template.elements.find(e => e.id === key)
    controls.push({ key: `values.${key}`, field: key, label: key, type: 'text', value: values[key] ?? element?.text ?? '', target: { element: element?.id ?? (id === 'card' ? 'card-details' : 'address'), property: 'text' } })
  }
  return controls
}

/**
 * Render one of the four audited manual diagrams from the current brand/application data.
 * Options are expressed in physical points. `elementOverrides` is intentionally explicit:
 * moving a linked target locally breaks its rule and produces a visible failed measurement.
 */
export const connectedManualDiagram = (context, id, options = {}) => {
  const descriptor = CONNECTED_MANUAL_DIAGRAMS.find(d => d.id === id)
  if (!descriptor) throw new Error(`Unknown connected manual diagram: ${id}`)
  const values = { ...sourceValues(id), ...context.values, ...options.values }
  const ctx = { ...context, values, outline: true }
  if (!ctx.fonts?.has('body')) throw new Error('Connected manual diagrams require loaded brand fonts.')
  const { template, bindings } = buildTemplate(ctx, id, options)
  const sources = { ...measureTemplate(ctx, template), width: template.width, height: template.height, unit: 'pt', trim: { left: 0, top: 0, right: template.width, bottom: template.height } }
  addTextMetrics(ctx, template, sources)
  let artSvg = template.elements.map(element => elementMarkup(ctx, template, element)).join('\n')
  artSvg = anatomyParts(ctx, template, sources, artSvg)
  const rules = id === 'anatomy' ? anatomyRules(sources) : applicationRules(id, sources)
  const measurements = rules.filter(rule => rule.measurement).map(rule => resolveGuideMeasurement(rule, sources)).filter(Boolean)
  const byId = new Map(measurements.map(m => [m.id, m]))
  const annotations = rules.map(rule => ({ ...rule, targetIds: targetsOf(rule), measurement: byId.get(rule.id) ?? null, ...(rule.route?.typeExtent ? { visualExtent: { top: { ref: ref('brand-logotype', 'cap'), at: sources.elements.get('brand-logotype').cap }, bottom: { ref: ref('brand-logotype', 'inkBottom'), at: sources.elements.get('brand-logotype').ink.bottom }, meaning: 'The source-style external arrows mark ink extents. Nominal type size is a separate font metric.' } } : {}), source: { page: descriptor.page, printed: descriptor.printed } }))
  const annotationSvg = rules.map(rule => byId.has(rule.id) || !rule.measurement ? renderRule(ctx, rule, byId.get(rule.id), sources) : '').join('\n')
  const logo = sources.elements.get('brand-logo')
  let viewBox, trimSvg = ''
  if (id === 'anatomy') viewBox = [logo.left - 5, logo.cap - 40, Math.max(300, logo.right - logo.left + 125), Math.max(108, logo.bottom - logo.cap + 78)]
  if (id === 'letterhead') viewBox = [Math.min(logo.left, template.width - 288) - 6, -8, Math.max(330, template.width - Math.min(logo.left, template.width - 288) + 44), 123]
  if (id === 'envelope') { viewBox = [-49, -32, Math.max(362, logo.right + 65), template.height + 42]; trimSvg = lineSvg(0, 0, 312, 0) + lineSvg(0, 0, 0, template.height) + lineSvg(0, template.height, 312, template.height) }
  if (id === 'card') { viewBox = [-8, -25, template.width + 112, template.height + 43]; trimSvg = `<rect x="0" y="0" width="${n6(template.width)}" height="${n6(template.height)}" fill="none" stroke="${BLACK}" stroke-width="0.45"/>` }
  const trim = { id: 'trim', type: 'trim', bounds: { ...sources.trim }, unit: 'pt', source: { page: descriptor.page }, visible: id !== 'anatomy' }
  const trimGroup = `<g id="trim" data-element-id="trim" aria-label="Application trim">${trimSvg}</g>`
  const contentSvg = `${trimGroup}\n${artSvg}\n${options.showAnnotations === false ? '' : `<g id="connected-annotations">${annotationSvg}</g>`}`
  const contentDocument = new DOMParser().parseFromString(`<svg xmlns="${XML}">${contentSvg}</svg>`, 'image/svg+xml')
  const contentBounds = svgBox(contentDocument.documentElement)
  if (contentBounds) {
    const left = Math.min(viewBox[0], contentBounds.left - 5), top = Math.min(viewBox[1], contentBounds.top - 5)
    const right = Math.max(viewBox[0] + viewBox[2], contentBounds.right + 5), bottom = Math.max(viewBox[1] + viewBox[3], contentBounds.bottom + 5)
    viewBox = [left, top, right - left, bottom - top]
  }
  const source = sourceFor(descriptor)
  const warnings = [source.fontStatus]
  const layoutChecks = id === 'anatomy' ? [] : template.elements.filter(e => ['logo', 'text', 'lines'].includes(e.type)).map(element => {
    const box = sources.elements.get(element.id)
    if (!box) return null
    const bounds = box.ink ?? box, trim = sources.trim
    const overflow = { left: Math.max(0, trim.left - bounds.left), top: Math.max(0, trim.top - bounds.top), right: Math.max(0, bounds.right - trim.right), bottom: Math.max(0, bounds.bottom - trim.bottom) }
    return { id: `${element.id}-inside-trim`, type: 'containment', elementId: element.id, bounds, trim, overflow, unit: 'pt', tolerance: 0.01, status: Object.values(overflow).some(value => value > 0.01) ? 'fail' : 'pass' }
  }).filter(Boolean)
  for (const check of layoutChecks.filter(c => c.status === 'fail')) warnings.push(`${check.elementId} extends beyond the application trim (${Object.entries(check.overflow).filter(([, value]) => value > check.tolerance).map(([edge, value]) => `${edge}: ${n6(value)} pt`).join(', ')}).`)
  if (id === 'letterhead') warnings.push('The scan’s drawn 4-inch and 1-inch witness spans do not equal the printed values. This model follows the printed dimensions; its diagram cannot also match those source witness coordinates exactly.')
  if (id === 'envelope') warnings.push('The source shows only the left portion of the envelope. The 9.5 × 4.125 inch overall trim is an adopted format, not established by this source diagram.')
  if (id === 'card') warnings.push('Black signature paths are a construction drawing of the blind embossing specification; the card’s production signature is blind embossed.')
  if (id === 'card') warnings.push('The source card name and details begin about 3.25 pt to the right of the B ink. Their actual font ink is bound to the actual outlined logotype ink with this inset; scan registration and replacement glyph shapes remain visible residuals.')
  if (id === 'anatomy') warnings.push('The typesize callout retains the source’s external arrows at cap and descender ink extents. Its measured value is the nominal font size; it is not the distance between these arrows. The separate em metrics use the supplied face’s OS/2 typographic ratio.')
  const controls = modelControls(id, template, values)
  if (id === 'anatomy') controls.push({ key: 'typeSizePt', label: 'Nominal type size', type: 'number', unit: 'pt', value: logo.metrics.fontSize, target: { element: 'brand-logotype', property: 'fontSize' }, min: 12, max: 72, step: 0.5, coupledTo: 'logoWidthPt' })
  const elements = [trim, ...[...sources.elements].map(([elementId, bounds]) => ({ id: elementId, type: elementId.startsWith('brand-') ? 'signature-part' : template.elements.find(e => e.id === elementId)?.type, visible: bounds != null, bounds, unit: 'pt', text: bounds?.text, metrics: bounds?.metrics, templatePath: template.elements.some(e => e.id === elementId) ? `${template.id}.elements.${elementId}` : `signatures.${template.elements.find(e => e.type === 'logo').signature}.${elementId}`, source: { page: descriptor.page, printed: descriptor.printed } }))]
  const model = { id, label: descriptor.label, source, elements, annotations, measurements, constraints: measurements.filter(m => m.required), layoutChecks, valid: measurements.every(m => m.status !== 'fail') && layoutChecks.every(c => c.status !== 'fail'), bindings, controls, currentValues: Object.fromEntries(controls.map(c => [c.key, c.value])), values, warnings, physicalTrim: { width: template.width, height: template.height, unit: 'pt' }, rendering: { logoScale: 'uniform', text: 'actual loaded font outlines', presentation: 'source diagram topology with physically measured geometry' } }
  const svg = `<svg xmlns="${XML}" width="${n6(viewBox[2])}pt" height="${n6(viewBox[3])}pt" viewBox="${viewBox.map(n6).join(' ')}" role="img" aria-label="${escape(descriptor.label)}" data-connected-manual="${id}"><title>${escape(descriptor.label)}</title><desc>${escape(warnings.join(' '))}</desc><rect x="${n6(viewBox[0])}" y="${n6(viewBox[1])}" width="${n6(viewBox[2])}" height="${n6(viewBox[3])}" fill="white"/>${contentSvg}</svg>`
  return { svg, contentSvg, artSvg, annotationSvg, trimSvg, contentBounds, viewBox, sourcePlacement: source.placement, width: viewBox[2], height: viewBox[3], unit: 'pt', physical: [`${viewBox[2]}pt`, `${viewBox[3]}pt`], template, model }
}

/**
 * Replace the specifically audited H02/H16 diagram objects in an existing reconstructed
 * vector page. The surrounding typography remains the prior reconstruction. No scan,
 * masking rectangle, or raster patch is used to conceal the objects being replaced.
 * Unknown page structures fail explicitly, so a later manual revision cannot lose prose.
 */
export const composeConnectedManualPage = (ctx, pageId, sourceSvg, optionsByDiagram = {}) => {
  if (!['H02', 'H16'].includes(pageId)) throw new Error('Connected page composition is audited only for H02 and H16.')
  if (typeof sourceSvg !== 'string' || !sourceSvg.includes('<svg')) throw new Error('Supply the existing reconstructed vector page SVG.')
  const document = new DOMParser().parseFromString(sourceSvg, 'image/svg+xml')
  const root = document.documentElement
  const pageNumber = pageId.slice(1)
  const title = Array.from(root.getElementsByTagName('title')).find(node => node.getAttribute('id') === `manual-${pageNumber}-title`)
  if (root.localName !== 'svg' || !title || root.getAttribute('viewBox') !== '0 0 612 792') throw new Error(`The ${pageId} reconstructed page structure is not the audited version.`)
  const removed = []
  const nodeText = node => node.getAttribute('data-manual-text') ?? node.textContent
  const remove = (node, reason) => {
    removed.push({ element: node.localName, id: node.getAttribute('id') || null, role: node.getAttribute('data-role') || null, reason, ...(node.localName === 'text' || node.hasAttribute('data-manual-text') ? { text: nodeText(node) } : {}) })
    node.parentNode.removeChild(node)
  }
  if (pageId === 'H02') {
    const oldLogo = Array.from(root.getElementsByTagName('g')).find(node => node.getAttribute('id') === 'manual-02-92')
    if (!oldLogo) throw new Error('H02’s audited anatomy artwork object is missing; no objects were replaced.')
    remove(oldLogo, 'Audited static anatomy signature')
    const labels = new Set(['signature', 'symbol', 'logotype', 'cap-height', 'x-height', 'baseline', 'typesize'])
    for (const node of Array.from(root.childNodes)) {
      if (node.nodeType !== 1) continue
      const role = node.getAttribute('data-role')
      if (role === 'live-lettering' && labels.has(nodeText(node).trim()) && Number(node.getAttribute('x')) >= 280 && Number(node.getAttribute('y')) >= 630) remove(node, 'Audited static anatomy label')
      else if (role === 'authored-rule' || role === 'authored-dimension-arrow') {
        // The inspected H02 uses these roles exclusively for the anatomy diagram. Validate
        // its coordinates before removal instead of deleting a newly introduced rule elsewhere.
        const bounds = node.localName === 'line' ? { left: Math.min(Number(node.getAttribute('x1')), Number(node.getAttribute('x2'))), top: Math.min(Number(node.getAttribute('y1')), Number(node.getAttribute('y2'))) } : null
        if (bounds && (bounds.left < 280 || bounds.top < 630)) throw new Error('H02 contains an unexpected authored rule outside the audited anatomy region.')
        remove(node, 'Audited static anatomy dimension')
      }
    }
  } else {
    const logos = Array.from(root.childNodes).filter(node => node.nodeType === 1 && node.getAttribute('data-role') === 'source-registered-shared-native-artwork')
    if (logos.length !== 3 || !logos.every(node => /manual-16-(4-letterhead|10-envelope|14-business-card)/.test(new XMLSerializer().serializeToString(node)))) throw new Error('H16’s three audited stationery artwork objects are not present.')
    for (const node of Array.from(root.childNodes)) {
      if (node.nodeType !== 1) continue
      const role = node.getAttribute('data-role')
      if (['source-registered-shared-native-artwork', 'authored-rule', 'authored-rectangle'].includes(role)) remove(node, 'Audited static stationery diagram')
      else if (role === 'live-lettering' && nodeText(node).trim() !== 'page 15') remove(node, 'Audited static stationery text or dimension label')
    }
  }
  const diagramIds = pageId === 'H02' ? ['anatomy'] : ['letterhead', 'envelope', 'card']
  const diagrams = diagramIds.map(id => connectedManualDiagram(ctx, id, optionsByDiagram[id] ?? {}))
  for (const diagram of diagrams) {
    const { x, y, scale } = diagram.sourcePlacement
    const group = document.createElementNS(XML, 'g')
    group.setAttribute('id', `connected-${diagram.model.id}`)
    group.setAttribute('data-connected-diagram', diagram.model.id)
    group.setAttribute('transform', `translate(${n6(x)} ${n6(y)}) scale(${n6(scale)})`)
    const fragment = new DOMParser().parseFromString(`<svg xmlns="${XML}">${scopeIds(diagram.contentSvg, `connected-${diagram.model.id}`)}</svg>`, 'image/svg+xml').documentElement
    for (const child of Array.from(fragment.childNodes)) group.appendChild(document.importNode(child, true))
    root.appendChild(group)
  }
  const provenance = {
    schema: 'brandkit-connected-manual-page/v1', page: pageId, pdfSha256: PDF_SHA256,
    connectedDiagrams: diagramIds, removedObjects: removed,
    basePage: 'Existing reconstructed vector page. Non-diagram text and artwork are retained, and are not newly certified against the scan.',
    replacements: 'Actual brand signature and loaded text outlines; dimension geometry is resolved from the same objects. No raster or white-out replacement patches.',
    sourceRegistration: Object.fromEntries(diagrams.map(d => [d.model.id, d.sourcePlacement])),
    warnings: [...new Set(diagrams.flatMap(d => d.model.warnings))]
  }
  const metadata = document.createElementNS(XML, 'metadata')
  metadata.setAttribute('id', 'connected-manual-provenance')
  metadata.appendChild(document.createTextNode(JSON.stringify(provenance)))
  root.appendChild(metadata)
  title.textContent += ' — connected diagram revision'
  const desc = Array.from(root.getElementsByTagName('desc'))[0]
  if (desc) desc.textContent += ` ${provenance.basePage} ${provenance.replacements}`
  root.setAttribute('data-connected-manual-page', pageId)
  const svg = new XMLSerializer().serializeToString(document)
  return { svg, contentSvg: stripSvg(svg), width: 612, height: 792, unit: 'pt', physical: ['612pt', '792pt'], diagrams, model: { ...provenance, valid: diagrams.every(d => d.model.valid), diagrams: diagrams.map(d => d.model) } }
}
