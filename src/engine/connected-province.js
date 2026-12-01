// Province applications are live templates, not independent copies of their annotations.
// This adapter measures the existing pack's rendered elements and retains their manual
// citations. A template baseline is explicitly different from an archival requirement.

import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import * as opentype from 'opentype.js'
import svgpath from 'svgpath'
import { measureTemplate, renderTemplate, scopeIds, templateFields, textValue, toUnits, wrapLines } from './templates.js'
import { illustrationFields } from './illustrations.js'
import { GUIDE_COLOUR, GUIDE_FAILURE_COLOUR, layoutGuides, resolveGuideMeasurement } from './template-guides.js'
import { escape, n6 } from './format.js'

const Path = opentype.Path ?? opentype.default.Path
const XML = 'http://www.w3.org/2000/svg'
const IDENTITY = [1, 0, 0, 1, 0, 0]
const clone = value => JSON.parse(JSON.stringify(value))
const ref = (element, edge) => ({ element, edge })
const strip = svg => svg.replace(/^[\s\S]*?<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<(title|desc)\b[^>]*>[\s\S]*?<\/\1>/g, '')
const union = boxes => {
  const present = boxes.filter(Boolean)
  return present.length ? { left: Math.min(...present.map(b => b.left)), top: Math.min(...present.map(b => b.top)), right: Math.max(...present.map(b => b.right)), bottom: Math.max(...present.map(b => b.bottom)) } : null
}
const multiply = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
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
    } else throw new Error(`Unsupported connected Province transform: ${name}`)
    if (!next.every(Number.isFinite)) throw new Error('Invalid connected Province transform.')
    matrix = multiply(matrix, next)
  }
  return matrix
}
const cornerBox = (matrix, x, y, width, height) => {
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(p => point(matrix, ...p))
  return { left: Math.min(...corners.map(p => p[0])), top: Math.min(...corners.map(p => p[1])), right: Math.max(...corners.map(p => p[0])), bottom: Math.max(...corners.map(p => p[1])) }
}
const outlinedPath = d => {
  // opentype's SVG reader omits repeated implicit commands and does not accept SVG's
  // scientific notation. svgpath parses the full grammar; retain every normalized segment.
  const parsed = svgpath(d).abs().unshort().unarc()
  if (parsed.err) throw new Error(`Invalid Province SVG path: ${parsed.err}`)
  const path = new Path()
  let x = 0, y = 0, startX = 0, startY = 0
  for (const [type, ...v] of parsed.segments) {
    if (type === 'M') { [x, y] = v; [startX, startY] = v; path.moveTo(x, y) }
    else if (type === 'L') { [x, y] = v; path.lineTo(x, y) }
    else if (type === 'H') { [x] = v; path.lineTo(x, y) }
    else if (type === 'V') { [y] = v; path.lineTo(x, y) }
    else if (type === 'C') { path.curveTo(...v); [x, y] = v.slice(4) }
    else if (type === 'Q') { path.quadTo(...v); [x, y] = v.slice(2) }
    else if (type === 'Z') { path.close(); x = startX; y = startY }
    else throw new Error(`Unsupported normalized Province SVG path: ${type}`)
  }
  return path
}

// Bounds of the paths actually drawn, including all nested transforms. Text is outlined
// with the loaded face before this step; OCR and an invisible measurement drawing are not used.
const svgBounds = (node, parent = IDENTITY, records = [], inherited = {}) => {
  if (node.nodeType !== 1 || ['defs', 'title', 'desc', 'metadata', 'clipPath', 'mask'].includes(node.localName) || node.getAttribute('display') === 'none' || node.getAttribute('opacity') === '0') return null
  let matrix = multiply(parent, transform(node.getAttribute('transform') ?? ''))
  const number = (name, fallback = 0) => Number(node.getAttribute(name) || fallback)
  let viewport
  if (node.localName === 'svg' && node.parentNode?.nodeType === 1 && node.hasAttribute('viewBox')) {
    const [x, y, w, h] = node.getAttribute('viewBox').split(/[\s,]+/).map(Number)
    const width = number('width', w), height = number('height', h)
    const scale = /slice/.test(node.getAttribute('preserveAspectRatio')) ? Math.max(width / w, height / h) : Math.min(width / w, height / h)
    viewport = cornerBox(matrix, number('x'), number('y'), width, height)
    matrix = multiply(matrix, [scale, 0, 0, scale, number('x') + (width - w * scale) / 2 - x * scale, number('y') + (height - h * scale) / 2 - y * scale])
  }
  const style = { stroke: node.getAttribute('stroke') || inherited.stroke, strokeWidth: node.hasAttribute('stroke-width') ? number('stroke-width') : inherited.strokeWidth }
  let own
  if (node.localName === 'path' && node.getAttribute('d')) {
    const path = outlinedPath(node.getAttribute('d'))
    path.commands = path.commands.map(command => {
      const value = { ...command }
      for (const [x, y] of [['x', 'y'], ['x1', 'y1'], ['x2', 'y2']]) if (x in value) [value[x], value[y]] = point(matrix, value[x], value[y])
      return value
    })
    if (path.commands.length) { const b = path.getBoundingBox(); own = { left: b.x1, top: b.y1, right: b.x2, bottom: b.y2 } }
  } else if (node.localName === 'rect') own = cornerBox(matrix, number('x'), number('y'), number('width'), number('height'))
  else if (node.localName === 'line' || ['polyline', 'polygon'].includes(node.localName)) {
    const points = node.localName === 'line' ? [[number('x1'), number('y1')], [number('x2'), number('y2')]] : (node.getAttribute('points').match(/-?[\d.e+]+/gi) ?? []).map(Number).reduce((out, value, i, list) => i % 2 ? out : [...out, [value, list[i + 1]]], [])
    const placed = points.map(p => point(matrix, ...p))
    if (placed.length) own = { left: Math.min(...placed.map(p => p[0])), top: Math.min(...placed.map(p => p[1])), right: Math.max(...placed.map(p => p[0])), bottom: Math.max(...placed.map(p => p[1])) }
  } else if (node.localName === 'circle' || node.localName === 'ellipse') {
    const [cx, cy] = point(matrix, number('cx'), number('cy'))
    const rx = number(node.localName === 'circle' ? 'r' : 'rx'), ry = number(node.localName === 'circle' ? 'r' : 'ry')
    const w = Math.hypot(matrix[0] * rx, matrix[2] * ry), h = Math.hypot(matrix[1] * rx, matrix[3] * ry)
    own = { left: cx - w, top: cy - h, right: cx + w, bottom: cy + h }
  }
  if (own && style.stroke && style.stroke !== 'none') {
    const half = (style.strokeWidth ?? 1) * Math.max(Math.hypot(matrix[0], matrix[1]), Math.hypot(matrix[2], matrix[3])) / 2
    own = { left: own.left - half, top: own.top - half, right: own.right + half, bottom: own.bottom + half }
  }
  const children = Array.from(node.childNodes).map(child => svgBounds(child, matrix, records, style))
  let bounds = union([own, ...children])
  if (bounds && viewport) bounds = { left: Math.max(bounds.left, viewport.left), top: Math.max(bounds.top, viewport.top), right: Math.min(bounds.right, viewport.right), bottom: Math.min(bounds.bottom, viewport.bottom) }
  if (bounds) records.push({ node, bounds, matrix })
  return bounds
}

const sourceOf = template => ({
  family: 'province', referenceKind: 'reconstructed-template', document: 'Province of British Columbia Visual Identity Program, 1977–1982',
  page: template.sources?.[0]?.page ?? null, printed: template.sources?.[0]?.printed ?? null,
  sources: clone(template.sources ?? []), sourceTemplate: template.id, coordinateUnit: template.unit ?? 'px',
  placement: { x: 0, y: 0, scale: 1, anchor: 'Unchanged application coordinates; the reference is the original pack template.' },
  sourceKind: 'Existing authored brand-pack reconstruction. Original source scans have not been registered or remeasured for this application.',
  fontStatus: 'The Province pack uses open-licence substitute faces. These are not recovered original Helvetica or typewriter masters.',
  requirementStatus: 'Template baseline checks preserve authored defaults. Only explicitly identified manual transcriptions are historical requirements; those transcriptions have not been independently checked against an original scan.'
})

/** All existing Province applications, including physical layouts and source illustrations. */
export const connectedProvinceDiagrams = brand => (brand.templates ?? []).map(template => ({
  id: template.id, templateId: template.id, label: template.label ?? template.id, group: template.group ?? 'Applications',
  page: template.sources?.[0]?.page ?? null, printed: template.sources?.[0]?.printed ?? null, sources: template.sources ?? [],
  referenceKind: 'reconstructed-template', unit: template.unit ?? 'px',
  kind: template.elements?.some(e => e.type === 'illustration') ? 'illustration' : template.id.startsWith('explore-') ? 'exploration' : 'application'
}))

const normaliseTemplate = original => {
  const template = clone(original), seen = new Set()
  template.unit ??= 'px'
  template.elements.forEach((element, index) => {
    const proposed = element.id ?? (element.type === 'logo' ? 'brand-logo' : `${element.type}-${index + 1}`)
    element.id = seen.has(proposed) ? `${proposed}-${index + 1}` : proposed
    seen.add(element.id)
  })
  return template
}
const NUMBER_PROPERTIES = new Set(['x', 'y', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'size', 'leading', 'tracking', 'points', 'sizePt', 'leadingPt'])
const POSITIVE = new Set(['width', 'height', 'size', 'leading', 'points', 'sizePt', 'leadingPt'])
const applyOverrides = (template, options) => {
  const known = new Map(template.elements.map(e => [e.id, e]))
  for (const [id, overrides] of Object.entries(options.elementOverrides ?? {})) {
    const element = known.get(id)
    if (!element || !overrides || typeof overrides !== 'object' || Array.isArray(overrides)) throw new Error(`Unknown Province element override: ${id}`)
    for (const [property, value] of Object.entries(overrides)) {
      const target = property === 'sizePt' ? 'size' : property === 'leadingPt' ? 'leading' : property
      if (!NUMBER_PROPERTIES.has(property) || element[target] == null) throw new Error(`Unsupported Province property: ${id}.${property}`)
      if (!Number.isFinite(value) || Math.abs(value) > 100000 || (POSITIVE.has(property) && value <= 0)) throw new Error(`Invalid Province value: ${id}.${property}`)
      element[target] = property.endsWith('Pt') ? `${value}pt` : value
    }
  }
}

const textRows = (ctx, element, unit) => {
  const u = value => toUnits(value, unit), type = element.type, role = element.font ?? 'body'
  if (!['text', 'lines', 'paragraph'].includes(type)) return null
  const size = u(element.size), leading = u(element.leading ?? (type === 'paragraph' ? size * 1.2 : element.size))
  let rows
  if (type === 'lines') rows = element.lines.map(line => ({ font: role, size: element.size, tracking: element.tracking, anchor: element.anchor, ...line })).map(row => ({ ...row, text: textValue(ctx, row) })).filter(row => element.collapse === false || row.text.trim())
  else if (type === 'paragraph') {
    const value = textValue(ctx, element), text = element.caps ? value.toUpperCase() : value
    const wrapped = wrapLines(text, u(element.width), line => ctx.fonts.width(line, role, size, u(element.tracking ?? 0) / size))
    rows = wrapped.slice(0, element.maxLines ?? Infinity).map(text => ({ font: role, size: element.size, text, tracking: element.tracking }))
    rows.clipped = wrapped.length > (element.maxLines ?? Infinity) ? { available: element.maxLines, required: wrapped.length } : null
  } else rows = [{ ...element, text: textValue(ctx, element) }]
  let factor = 1
  if (element.fitWidth != null && rows.length) {
    const widest = Math.max(...rows.map(row => ctx.fonts.width(row.caps ? row.text.toUpperCase() : row.text, row.font ?? role, u(row.size), u(row.tracking ?? 0) / u(row.size))))
    if (widest > u(element.fitWidth)) factor = u(element.fitWidth) / widest
  }
  const first = type === 'lines' && element.align === 'bottom' ? u(element.y) - (rows.length - 1) * leading : u(element.y)
  return { clipped: rows.clipped, rows: rows.map((row, index) => ({ ...row, font: row.font ?? role, text: row.caps ? row.text.toUpperCase() : row.text, size: u(row.size) * factor, baseline: first + index * leading, leading })).filter(row => row.text.trim()) }
}

const fontMetrics = (ctx, row) => {
  if (!ctx.fonts.has(row.font)) throw new Error(`Connected Province type requires the loaded ${row.font} face.`)
  const cap = ctx.fonts.bounds('H', row.font, row.size), x = ctx.fonts.bounds('x', row.font, row.size)
  return { fontSize: row.size, leading: row.leading, capHeight: -cap.y1, xHeight: -x.y1, fontRole: row.font, fontFamily: ctx.brand.fonts?.[row.font]?.family ?? row.font, method: 'Loaded font outline metrics at the rendered type size' }
}

const renderElements = (ctx, template) => {
  const sources = { ...measureTemplate(ctx, template), width: template.width, height: template.height, unit: template.unit, trim: { left: 0, top: 0, right: template.width, bottom: template.height } }
  // Capture the font calls that make the visible paths. This keeps nested signature and
  // illustration type metrics tied to the actual renderer instead of guessing from ink height.
  const pathMetrics = new Map(), fonts = { ...ctx.fonts, path: (text, font, size, x, y, tracking = 0, anchor = 'start') => {
    const d = ctx.fonts.path(text, font, size, x, y, tracking, anchor)
    pathMetrics.set(d, { text, font, size, x, y, tracking, anchor })
    return d
  } }
  const chunks = template.elements.map(element => `<g data-element-id="${escape(element.id)}" aria-label="${escape(element.label ?? element.id)}">${scopeIds(strip(renderTemplate({ ...ctx, fonts, outline: true, showLayoutGuides: false }, { ...template, guides: undefined, elements: [element] }).svg), `province-${element.id}`)}</g>`)
  const document = new DOMParser().parseFromString(`<svg xmlns="${XML}">${chunks.join('\n')}</svg>`, 'image/svg+xml')
  if (document.getElementsByTagName('text').length) throw new Error('Connected Province measurements require every rendered text face to be loaded as outlines.')
  const records = []; svgBounds(document.documentElement, IDENTITY, records)
  const clipped = [], components = []
  for (const element of template.elements) {
    const record = records.find(r => r.node.getAttribute('data-element-id') === element.id)
    const ink = record?.bounds ?? null, before = sources.elements.get(element.id)
    let bounds = ink ? { ...(before ?? ink), ink } : null
    if (element.type === 'background') bounds = { ...sources.trim, ink: { ...sources.trim } }
    if (element.type === 'symbol' && bounds) {
      const [,, sw, sh] = ctx.brand.symbol.viewBox
      const height = toUnits(element.height ?? element.width * sh / sw, template.unit)
      bounds = { ...bounds, left: toUnits(element.x, template.unit), top: toUnits(element.y, template.unit), right: toUnits(element.x, template.unit) + height * sw / sh, bottom: toUnits(element.y, template.unit) + height }
    }
    if (element.type === 'line' && bounds) {
      const x1 = toUnits(element.x1, template.unit), x2 = toUnits(element.x2, template.unit), y1 = toUnits(element.y1, template.unit), y2 = toUnits(element.y2, template.unit)
      Object.assign(bounds, { left: Math.min(x1, x2), right: Math.max(x1, x2), top: Math.min(y1, y2), bottom: Math.max(y1, y2), baseline: y1, firstBaseline: y1, lastBaseline: y2 })
    }
    const text = textRows(ctx, element, template.unit)
    if (text?.clipped) clipped.push({ id: `${element.id}-text-complete`, type: 'text-completeness', elementId: element.id, status: 'fail', ...text.clipped, message: 'Text exceeds maxLines; the renderer would omit the remaining lines.' })
    if (bounds && text?.rows.length) {
      const first = text.rows[0], metrics = fontMetrics(ctx, first)
      Object.assign(bounds, { baseline: first.baseline, firstBaseline: first.baseline, lastBaseline: text.rows.at(-1).baseline, cap: first.baseline - metrics.capHeight, xHeightLine: first.baseline - metrics.xHeight, metrics, fontSize: metrics.fontSize, leading: metrics.leading, text: text.rows.map(row => row.text).join('\n') })
      // Paragraphs are omitted by the shared lightweight measurement layer. Their logical
      // horizontal bounds use advances; actual glyph ink remains separately inspectable.
      if (!before) {
        const advances = text.rows.map(row => ctx.fonts.width(row.text, row.font, row.size, toUnits(row.tracking ?? 0, template.unit) / row.size))
        const width = Math.max(...advances), x = toUnits(element.x, template.unit)
        bounds.left = element.anchor === 'middle' ? x - width / 2 : element.anchor === 'end' ? x - width : x
        bounds.right = bounds.left + width
      }
    }
    sources.elements.set(element.id, bounds)
    if (!record) continue
    const descendants = records.filter(r => r.node !== record.node && (() => { let node = r.node.parentNode; while (node) { if (node === record.node) return true; node = node.parentNode } return false })())
    let symbolIndex = 0, textIndex = 0
    for (const item of descendants) {
      let id, type
      if (item.node.hasAttribute('data-brand-symbol') && element.type !== 'symbol') { id = `${element.id}.symbol-${++symbolIndex}`; type = 'signature-symbol' }
      else if (item.node.hasAttribute('data-zone')) { id = `zone:${item.node.getAttribute('data-zone')}`; type = 'branding-zone' }
      else if (['logo', 'illustration'].includes(element.type) && item.node.localName === 'path' && item.node.getAttribute('aria-label')) { id = `${element.id}.text-${++textIndex}`; type = 'signature-text' }
      if (!id) continue
      item.node.setAttribute('data-element-id', id)
      let part = { ...item.bounds, ink: item.bounds }
      if (type === 'signature-symbol') { const [x, y, w, h] = ctx.brand.symbol.viewBox; part = { ...cornerBox(item.matrix, x, y, w, h), ink: item.bounds } }
      const textMetric = type === 'signature-text' ? pathMetrics.get(item.node.getAttribute('d')) : null
      if (textMetric) {
        const scale = Math.hypot(item.matrix[2], item.matrix[3]), baseline = point(item.matrix, textMetric.x, textMetric.y)[1]
        const metrics = fontMetrics(ctx, { ...textMetric, size: textMetric.size * scale })
        Object.assign(part, { metrics: { ...metrics, method: 'Actual renderer font call and visible path transform', transform: item.matrix }, fontSize: metrics.fontSize, baseline, cap: baseline - metrics.capHeight, xHeightLine: baseline - metrics.xHeight, text: textMetric.text })
      }
      sources.elements.set(id, part)
      components.push({ id, type, parent: element.id, text: item.node.getAttribute('aria-label') || undefined })
    }
  }
  return { sources, artSvg: strip(new XMLSerializer().serializeToString(document.documentElement)), components, clipped }
}

const templateTolerance = unit => unit === 'px' ? 0.01 : toUnits('0.01pt', unit)
const elementLabel = element => element.label ?? (element.type === 'lines' && element.lines.some(row => row.id === 'street') ? 'Address block' : element.type === 'lines' && element.lines.some(row => row.text === 'Province of') ? 'Provincial logotype' : element.type === 'logo' ? 'Signature' : element.type === 'illustration' ? 'Illustration' : element.id.replaceAll('-', ' '))
const rulesFor = (template, baseline) => {
  const unit = template.unit, rules = []
  const add = rule => rules.push({ ...rule, provenance: { kind: 'template-baseline', reference: 'Unedited authored brand-pack template', sources: clone(template.sources ?? []) } })
  const dim = (id, axis, from, to, label, visible = false, expected) => add({ id, type: 'dimension', axis, from, to, label, measurement: { unit, precision: 3, display: 'both' }, ...(expected == null ? {} : { constraint: { value: expected, unit, tolerance: templateTolerance(unit) } }), inspectorOnly: !visible })
  dim('paper-width', 'x', 'trim.left', 'trim.right', unit === 'px' ? 'Canvas width' : 'Paper width', true, template.width)
  dim('paper-height', 'y', 'trim.top', 'trim.bottom', unit === 'px' ? 'Canvas height' : 'Paper height', true, template.height)
  let primary = false, typeCount = 0
  for (const element of template.elements.filter(e => e.type !== 'background')) {
    const box = baseline.sources.elements.get(element.id)
    if (!box) continue
    const named = elementLabel(element)
    const visual = !primary && ['symbol', 'logo', 'illustration'].includes(element.type)
    if (visual) primary = true
    // The position check follows the placement anchor. Widths of editable text are measured,
    // but are deliberately not fixed to their placeholder widths.
    dim(`${element.id}.left`, 'x', 'trim.left', ref(element.id, 'left'), `${named} left`, visual, element.anchor || element.anchorX ? undefined : Math.abs(box.left))
    dim(`${element.id}.top`, 'y', 'trim.top', ref(element.id, 'top'), `${named} top`, false, ['symbol', 'rect', 'illustration', 'path'].includes(element.type) ? Math.abs(box.top) : undefined)
    dim(`${element.id}.width`, 'x', ref(element.id, 'left'), ref(element.id, 'right'), `${named} width`, visual, ['symbol', 'rect', 'line'].includes(element.type) ? box.right - box.left : undefined)
    dim(`${element.id}.height`, 'y', ref(element.id, 'top'), ref(element.id, 'bottom'), `${named} height`, visual, ['symbol', 'rect', 'line'].includes(element.type) ? box.bottom - box.top : undefined)
    if (Number.isFinite(box.baseline)) {
      const baselineEdge = element.align === 'bottom' ? 'lastBaseline' : 'baseline'
      dim(`${element.id}.baseline`, 'y', 'trim.top', ref(element.id, baselineEdge), `${named} baseline`, false, Math.abs(box[baselineEdge]))
    }
    if (element.anchor === 'middle' || element.anchor === 'end' || element.anchorX === 'logotype') {
      const edge = element.anchorX === 'logotype' ? 'logotype' : element.anchor === 'middle' ? 'center' : 'right'
      const position = edge === 'center' ? (box.left + box.right) / 2 : box[edge]
      if (Number.isFinite(position)) dim(`${element.id}.anchor`, 'x', 'trim.left', ref(element.id, edge), `${named} ${edge} anchor`, false, Math.abs(position))
    }
    if (box.metrics) {
      add({ id: `${element.id}.type-size`, type: 'callout', target: { element: element.id }, label: `${named} type`, measurement: { metric: 'fontSize', unit: 'pt', precision: 3, display: 'both' }, constraint: { value: box.metrics.fontSize, unit, tolerance: templateTolerance(unit) }, inspectorOnly: element.id === 'ministry-split' || typeCount++ >= 3 })
      if (['lines', 'paragraph'].includes(element.type)) add({ id: `${element.id}.leading`, type: 'callout', target: { element: element.id }, label: `${named} leading`, measurement: { metric: 'leading', unit: 'pt', precision: 3, display: 'both' }, constraint: { value: box.leading, unit, tolerance: templateTolerance(unit) }, inspectorOnly: true })
      add({ id: `${element.id}.cap-height`, type: 'callout', target: { element: element.id }, label: `${named} cap height`, measurement: { metric: 'capHeight', unit: 'pt', precision: 3, display: 'both' }, inspectorOnly: true })
    }
  }
  for (const component of baseline.components) {
    dim(`${component.id}.width`, 'x', ref(component.id, 'left'), ref(component.id, 'right'), `${component.type} width`, false)
    dim(`${component.id}.height`, 'y', ref(component.id, 'top'), ref(component.id, 'bottom'), `${component.type} height`, false)
    const box = baseline.sources.elements.get(component.id)
    if (box?.metrics) for (const [metric, label] of [['fontSize', 'type size'], ['capHeight', 'cap height'], ['xHeight', 'x height']]) add({ id: `${component.id}.${metric}`, type: 'callout', target: { element: component.id }, label: `${component.text ?? component.type} ${label}`, measurement: { metric, unit: unit === 'px' ? 'px' : 'pt', precision: 3, display: 'both' }, inspectorOnly: true })
  }
  // These requirements are explicit in the supplied pack's manual transcriptions. The
  // citation and evidence level are retained; this is not a fresh original-scan audit.
  const historical = (id, required, evidence) => {
    const rule = rules.find(r => r.id === id)
    if (!rule) return
    rule.constraint = { ...required, tolerance: required.tolerance ?? 0.01 }
    rule.provenance = { kind: 'manual-transcription', evidence, sources: clone(template.sources ?? []), independentlyVerifiedAgainstOriginalScan: false }
    if (id === 'rule.baseline' || id.endsWith('.symbol-1.height')) rule.inspectorOnly = false
  }
  if (template.id === 'gu-letterhead') historical('rule.baseline', { value: 29, unit: 'mm' }, 'Pack description: rule at 29 mm; Reproduction Manual R08 / printed 7.')
  if (['gu-envelope', 'gu-envelope-kraft'].includes(template.id)) historical('rule.baseline', { value: 24, unit: 'mm' }, 'Pack description: rule at 24 mm; Reproduction Manual R08 / printed 7.')
  if (template.id === 'gu-card') for (const element of template.elements) {
    if (!['text', 'lines', 'paragraph'].includes(element.type) || element.id === 'ministry-split') continue
    historical(`${element.id}.type-size`, { value: toUnits(element.y, unit) < 19.5 ? 9 : 7, unit: 'pt' }, 'Pack description: 9 point above the rule and 7 point below; R08 / printed 7.')
    if (element.type === 'lines' && toUnits(element.y, unit) > 19.5) historical(`${element.id}.leading`, { value: 3, unit: 'mm' }, 'Pack description: address on 3 mm leading; R08 / printed 7.')
  }
  if (template.id === 'vehicle-door') {
    const symbol = baseline.components.find(c => c.type === 'signature-symbol')
    if (symbol) historical(`${symbol.id}.height`, { value: 5, unit: 'in', tolerance: 0.005 }, 'Pack description: 5 inch symbol; V05 / printed 3, V06 / printed 4, V07 / printed 5.')
  }
  return rules
}

const targetsOf = rule => [...new Set([rule.from, rule.to, rule.target, ...(rule.refs ?? [])].filter(Boolean).map(target => typeof target === 'string' ? 'trim' : target.element ?? (target.zone ? `zone:${target.zone}` : null)).filter(Boolean))]
const signatureFields = (brand, id) => {
  const signature = brand.signatures?.find(s => s.id === id)
  return (signature?.elements ?? []).flatMap(part => [part, ...(part.items ?? []), ...(part.parts ?? [])]).filter(item => item.field)
}
const usesField = (brand, element, id) => {
  if (element.locked) return false
  if (['text', 'paragraph'].includes(element.type)) return element.compose ? element.compose.includes(`{${id}}`) : element.id === id
  if (element.type === 'lines') return element.lines.some(row => usesField(brand, { type: 'text', ...row }, id))
  if (element.type === 'logo') return !Object.hasOwn(element.values ?? {}, id) && signatureFields(brand, element.signature).some(field => field.field === id)
  if (element.type === 'illustration') return illustrationFields(element, brand).some(field => field.id === id) || Object.values(element.zones ?? {}).some(zone => zone.signature && !Object.hasOwn(zone.values ?? {}, id) && signatureFields(brand, zone.signature).some(field => field.field === id))
  return false
}
const fieldDefault = (ctx, element, field) => {
  const id = field.id
  if (element.type !== 'illustration') {
    const row = element.type === 'lines' ? element.lines.find(row => usesField(ctx.brand, { type: 'text', ...row }, id)) : element
    if (row?.compose) return ctx.brand.fields?.[id]?.placeholder ?? `{${id}}`
    return row ? textValue({ ...ctx, values: {} }, row) : field.placeholder ?? ctx.brand.fields?.[id]?.placeholder ?? ''
  }
  const defaults = []
  for (const [zoneId, zone] of Object.entries(element.zones ?? {})) {
    if (zone.id === id) defaults.push(zone.text ?? ctx.brand.illustrations?.[element.illustration]?.zones?.find(z => z.id === zoneId)?.default ?? '')
    for (const item of signatureFields(ctx.brand, zone.signature).filter(item => item.field === id && !Object.hasOwn(zone.values ?? {}, id))) defaults.push(zone.defaults?.[id] ?? ctx.brand.fields?.[id]?.placeholder ?? item.text ?? '')
  }
  if (element.lettering) (ctx.brand.illustrations?.[element.illustration]?.lettering ?? []).forEach((line, index) => {
    if (`${element.lettering.prefix}-${index + 1}` === id) defaults.push(line.text)
  })
  const unique = [...new Set(defaults)]
  // Empty illustration overrides intentionally retain each zone's distinct default. Saving
  // settings must not replace multiple authored labels with a fabricated common placeholder.
  return unique.length === 1 ? unique[0] : ''
}
const controlsFor = (ctx, template, values) => {
  const controls = []
  for (const element of template.elements.filter(e => !['background', 'path', 'pattern'].includes(e.type))) {
    for (const property of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'size', 'leading']) {
      if (element[property] == null) continue
      const pointProperty = ['size', 'leading'].includes(property), key = pointProperty ? `${property}Pt` : property
      const value = pointProperty ? toUnits(element[property], template.unit) * toUnits(`1${template.unit}`, 'pt') : typeof element[property] === 'number' ? element[property] : toUnits(element[property], template.unit)
      const unit = pointProperty || property === 'points' ? 'pt' : template.unit
      const fitLimit = ['logo', 'illustration'].includes(element.type) && element.width != null && element.height != null && ['width', 'height'].includes(property)
      controls.push({ key: `elementOverrides.${element.id}.${key}`, label: `${elementLabel(element)} ${property === 'size' ? 'type size' : property}${fitLimit ? ' limit' : ''}`, type: 'number', unit, value, target: { element: element.id, property }, min: POSITIVE.has(property) ? Math.max(0.01, value * 0.25) : value - Math.max(20, Math.abs(value)), max: Math.max(value * 2, value + 20), step: unit === 'mm' ? 0.1 : 1, group: element.id })
    }
  }
  for (const field of templateFields(template, ctx.brand)) {
    const element = template.elements.find(e => usesField(ctx.brand, e, field.id))
    if (!element) continue
    controls.push({ key: `values.${field.id}`, field: field.id, label: field.label, type: 'text', multiline: field.multiline, value: values[field.id] ?? fieldDefault(ctx, element, field), target: { element: element.id, property: 'text' }, group: 'Content', ...(element.type === 'illustration' && { emptyBehaviour: 'restore-authored-defaults' }) })
  }
  // Signature fields such as ministry are used by logo placements even when they are not
  // independent application text elements. Preserve these actual signature dependencies.
  for (const element of template.elements.filter(e => e.type === 'logo')) {
    for (const field of signatureFields(ctx.brand, element.signature)) {
      if (Object.hasOwn(element.values ?? {}, field.field) || controls.some(c => c.field === field.field)) continue
      controls.push({ key: `values.${field.field}`, field: field.field, label: ctx.brand.fields?.[field.field]?.label ?? field.field, type: 'text', multiline: Boolean(ctx.brand.fields?.[field.field]?.multiline), value: values[field.field] ?? ctx.brand.fields?.[field.field]?.placeholder ?? field.text ?? '', target: { element: element.id, property: 'text' }, group: 'Content' })
    }
  }
  return controls
}

const baselineCache = new WeakMap()
const baselineFor = (ctx, original) => {
  let fonts = baselineCache.get(ctx.brand)
  if (!fonts) baselineCache.set(ctx.brand, fonts = new WeakMap())
  let cache = fonts.get(ctx.fonts)
  if (!cache) fonts.set(ctx.fonts, cache = new Map())
  if (!cache.has(original)) {
    const template = normaliseTemplate(original), baseline = renderElements({ ...ctx, values: {}, outline: true }, template)
    cache.set(original, { ...baseline, template, rules: rulesFor(template, baseline) })
  }
  return cache.get(original)
}

/**
 * Measure and render one of the Province pack's actual application templates.
 * elementOverrides use original template units; sizePt/leadingPt explicitly use points.
 * The default reference is always the unchanged authored template, never relabelled a scan.
 */
export const connectedProvinceDiagram = (context, id, options = {}) => {
  const original = context.brand.templates?.find(t => t.id === id)
  if (!original) throw new Error(`Unknown connected Province template: ${id}`)
  if (!context.fonts?.has('body') || !context.fonts?.bounds) throw new Error('Connected Province templates require loaded brand fonts and outline metrics.')
  if (options.annotationIds != null && (!Array.isArray(options.annotationIds) || options.annotationIds.some(id => typeof id !== 'string'))) throw new Error('Province annotationIds must be an array of annotation identifiers.')
  const values = { ...context.values, ...options.values }, ctx = { ...context, values, outline: true }
  const baseline = baselineFor(ctx, original), template = normaliseTemplate(original)
  applyOverrides(template, options)
  const rendered = renderElements(ctx, template), { sources, artSvg, components } = rendered
  const rules = clone(baseline.rules)
  // Source fields can introduce new signature rows. Their actual parts remain inspectable.
  const measurements = rules.filter(rule => !targetsOf(rule).some(id => id !== 'trim' && !sources.elements.has(id))).map(rule => {
    const measured = resolveGuideMeasurement(rule, sources)
    if (!measured) return null
    const requirementKind = rule.provenance.kind
    const label = requirementKind === 'template-baseline' ? measured.label.replace('(required ', '(template baseline ') : measured.label.replace(/\(required ([^)]+)\)$/, '(required $1; manual transcription)')
    return { ...measured, label, provenance: clone(rule.provenance), requirementKind: measured.required ? requirementKind : undefined }
  }).filter(Boolean)
  const byId = new Map(measurements.map(m => [m.id, m]))
  const annotations = rules.map(rule => ({ ...rule, targetIds: targetsOf(rule), measurement: byId.get(rule.id) ?? null, source: { page: original.sources?.[0]?.page, printed: original.sources?.[0]?.printed } })).filter(a => a.measurement)
  const font = ctx.fonts.has('italic') ? 'italic' : 'body'
  // Lay out the labels just resolved from the live objects. Keeping the resolved text here
  // allows baseline/transcription wording without changing the shared measurement engine.
  const visibleRules = annotations.filter(a => !a.inspectorOnly && (options.annotationIds == null || options.annotationIds.includes(a.id))).map(({ measurement, constraint, ...rule }) => ({ ...rule, label: measurement.label }))
  const labelSize = template.unit === 'px' ? Math.max(10, Math.min(30, template.width * 0.014)) : Math.max(toUnits('7pt', template.unit), template.width * 0.014)
  const layout = layoutGuides({ labelSize, elements: visibleRules }, { ...sources, font, measure: (text, size) => ctx.fonts.width(text, font, size) })
  const annotationSvg = layout.annotations.filter(a => a.type !== 'trim').map(annotation => {
    const rule = annotations.find(a => a.id === annotation.id)
    const parts = rule.measurement.status === 'fail' ? annotation.parts.map(part => ({ ...part, ...(part.stroke === GUIDE_COLOUR && { stroke: GUIDE_FAILURE_COLOUR }), ...(part.colour === GUIDE_COLOUR && { colour: GUIDE_FAILURE_COLOUR }) })) : annotation.parts
    const svg = strip(renderTemplate(ctx, { id: `${id}-annotation`, width: template.width, height: template.height, unit: template.unit, elements: parts }).svg)
    return `<g data-annotation-id="${escape(annotation.id)}" data-target-ids="${escape(rule.targetIds.join(' '))}" data-status="${rule.measurement.status}">${scopeIds(svg, `annotation-${annotation.id}`)}</g>`
  }).join('\n')
  const trimSvg = `<g data-element-id="trim"><rect x="0" y="0" width="${n6(template.width)}" height="${n6(template.height)}" fill="none" stroke="#777" stroke-width="${n6(toUnits('0.4pt', template.unit))}"/></g>`
  const contentSvg = `${artSvg}\n${trimSvg}\n${options.showAnnotations === false ? '' : annotationSvg}`
  const frame = layout.frame
  const currentInk = union([...sources.elements.values()].map(b => b?.ink)), margin = labelSize
  const left = Math.min(-frame.left, (currentInk?.left ?? 0) - margin), top = Math.min(-frame.top, (currentInk?.top ?? 0) - margin)
  const right = Math.max(template.width + frame.right, (currentInk?.right ?? template.width) + margin), bottom = Math.max(template.height + frame.bottom, (currentInk?.bottom ?? template.height) + margin)
  const viewBox = [left, top, right - left, bottom - top]
  const source = sourceOf(original)
  const layoutChecks = template.elements.filter(e => ['logo', 'symbol', 'text', 'lines', 'paragraph'].includes(e.type)).flatMap(element => {
    const box = sources.elements.get(element.id)?.ink
    if (!box) return []
    const overflow = { left: Math.max(0, -box.left), top: Math.max(0, -box.top), right: Math.max(0, box.right - template.width), bottom: Math.max(0, box.bottom - template.height) }
    return [{ id: `${element.id}-inside-trim`, type: 'containment', elementId: element.id, bounds: box, trim: sources.trim, overflow, unit: template.unit, tolerance: templateTolerance(template.unit), status: Object.values(overflow).some(v => v > templateTolerance(template.unit)) ? 'fail' : 'pass' }]
  }).concat(rendered.clipped)
  const warnings = [source.fontStatus, source.requirementStatus, 'The reference and overlay compare the unchanged authored application with its edited connected version. They do not constitute an original-manual scan comparison.']
  if (template.unit === 'px') warnings.push('This illustration or exploration is measured in drawing pixels. Those pixels do not establish physical fabrication dimensions.')
  if (template.elements.some(e => e.type === 'illustration')) warnings.push('Empty illustration text controls restore their authored zone or lettering defaults, following the supplied template renderer.')
  if (template.elements.some(e => e.colourway === 'reverse' || Object.values(e.zones ?? {}).some(z => z.colourway === 'reverse'))) warnings.push('The supplied reverse colourway recolours the positive artwork. The historical reverse optical master has not been reconstructed.')
  for (const failure of layoutChecks.filter(c => c.status === 'fail')) warnings.push(failure.message ?? `${failure.elementId} extends beyond the application trim.`)
  const controls = controlsFor(ctx, template, values)
  const elements = [{ id: 'trim', type: 'trim', bounds: sources.trim, visible: true, unit: template.unit }, ...[...sources.elements].map(([elementId, bounds]) => ({ id: elementId, type: template.elements.find(e => e.id === elementId)?.type ?? components.find(c => c.id === elementId)?.type, visible: Boolean(bounds), bounds, metrics: bounds?.metrics, text: bounds?.text ?? components.find(c => c.id === elementId)?.text, unit: template.unit, templatePath: `${id}.elements.${components.find(c => c.id === elementId)?.parent ?? elementId}` }))]
  const model = { id, label: original.label ?? id, group: original.group, source, elements, annotations, measurements, constraints: annotations.filter(a => a.measurement.required).map(a => ({ ...a.measurement, provenance: a.provenance })), layoutChecks, valid: measurements.every(m => m.status !== 'fail') && layoutChecks.every(c => c.status !== 'fail'), controls, values, currentValues: Object.fromEntries(controls.map(c => [c.key, c.value])), warnings, bindings: annotations.map(a => ({ annotation: a.id, targets: a.targetIds, kind: 'measurement-reference' })), physicalTrim: { width: template.width, height: template.height, unit: template.unit }, rendering: { text: 'actual loaded font outlines', presentation: 'Existing Province application with measurements connected to its visible elements', reference: 'Unchanged authored brand-pack template' } }
  const svg = `<svg xmlns="${XML}" width="${n6(viewBox[2])}${template.unit}" height="${n6(viewBox[3])}${template.unit}" viewBox="${viewBox.map(n6).join(' ')}" role="img" aria-label="${escape(model.label)}" data-connected-province="${escape(id)}"><title>${escape(model.label)}</title><desc>${escape(warnings.join(' '))}</desc><rect x="${n6(left)}" y="${n6(top)}" width="${n6(viewBox[2])}" height="${n6(viewBox[3])}" fill="white"/>${contentSvg}</svg>`
  model.rendering.bounds = 'Visible paths after nested transforms; elliptical arcs use cubic conversion, and strokes use a conservative envelope. Logical placement boxes and visible ink are stored separately.'
  const referenceViewBox = [0, 0, original.width, original.height]
  const referenceSvg = `<svg xmlns="${XML}" viewBox="${referenceViewBox.map(n6).join(' ')}" width="${original.width}${template.unit}" height="${original.height}${template.unit}" role="img" aria-label="Existing authored Province template"><title>Existing authored Province template</title>${baseline.artSvg}</svg>`
  return { svg, contentSvg, artSvg, annotationSvg, trimSvg, viewBox, contentBounds: { left, top, right, bottom }, width: viewBox[2], height: viewBox[3], unit: template.unit, physical: [`${viewBox[2]}${template.unit}`, `${viewBox[3]}${template.unit}`], template, model, sourcePlacement: source.placement, referenceSvg, referenceViewBox, referenceLabel: 'Existing Province application reconstruction — not the original scan' }
}
