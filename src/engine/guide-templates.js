// A guide has two reusable forms: its original authored geometry and a native-text publication.
// Source rules stay attributed to the source brand. Applying the geometry to another brand needs
// explicit asset mappings and reviewed copy; changing the logo does not approve historical rules.
import { colour, colourName, fill } from './brand.js'
import { guidePages, guideSheets } from './guide.js'
import { documentProfile, validatePublication } from './documentation.js'
import { slugify } from './format.js'
import provinceTemplate from './guide-template-profiles/bc-province-1977.js'
import hydroTemplate from './guide-template-profiles/bc-hydro-1983.js'
import { validateManualSvg } from './manual-templates.js'

const clone = (value) => JSON.parse(JSON.stringify(value))
const object = (value) => value != null && typeof value === 'object' && !Array.isArray(value)
const identifier = (value) => typeof value === 'string' && value.trim().length > 0 && value.length <= 200 && !/[\u0000-\u001f]/.test(value) && !['__proto__', 'constructor', 'prototype'].includes(value)
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key)
const at = (object, path) => path.reduce((value, key) => value?.[key], object)
const safePath = (path) => Array.isArray(path) && path.length > 0 && path.length < 20 && path.every((key) => (typeof key === 'number' && Number.isInteger(key) && key >= 0) || (typeof key === 'string' && !['__proto__', 'constructor', 'prototype'].includes(key)))
const put = (object, path, value) => {
  if (!safePath(path)) throw new Error('Unsafe guide field target.')
  const parent = at(object, path.slice(0, -1))
  if (!parent || typeof parent !== 'object') throw new Error(`Missing guide field target ${path.join('.')}.`)
  parent[path.at(-1)] = value
}
const sectionId = (index) => `guide-${String(index + 1).padStart(2, '0')}`
const textValue = (value) => typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value)
const sourceTemplate = [provinceTemplate, hydroTemplate]

export const GUIDE_LAYOUT_PRESETS = Object.freeze([
  { id: 'handbook', label: 'Handbook', description: 'A cover, one section per topic, and production notes.' },
  { id: 'standards', label: 'Standards reference', description: 'Numbered sections, contents, and a source register.' },
  { id: 'compact', label: 'Essential', description: 'A shorter selection of identity, colour, spacing, and typography.' }
])

export const AUTHORED_GUIDE_TEMPLATES = Object.freeze(sourceTemplate.map((template) => ({ id: template.id, label: template.label, brandId: template.source.brandId, pageCount: template.guide.pages.length })))

const sectionsOf = (guide) => (guide.pages ?? []).map((page, index) => ({ id: sectionId(index), label: page.name ?? page.title, sourceIndex: index, sources: page.sources ?? [] }))
const sheetsOf = (guide) => (guide.sheets ?? []).map((sheet, index) => ({ id: sheet.id, label: sheet.title ?? sheet.id, sourceIndex: index }))

/** Available real assets for binding a template; IDs are stable and never inferred from labels. */
export const guideTemplateChoices = (brand, kind) => {
  if (kind === 'logo') return [
    { id: 'default', label: `${brand.name} · default logo` },
    ...(brand.signatures ?? []).map((entry) => ({ id: `signature:${entry.id}`, label: entry.label ?? entry.id })),
    ...(brand.families ?? []).flatMap((entry) => ['horizontal', 'stacked'].map((layout) => ({ id: `family:${entry.id}:${layout}`, label: `${entry.label ?? entry.id} · ${layout}` })))
  ]
  if (kind === 'paint') return [
    ...Object.entries(brand.colourways ?? {}).map(([id, entry]) => ({ id: `colourway:${id}`, label: entry.label ?? id })),
    ...Object.entries(brand.colours ?? {}).map(([id, hex]) => ({ id: `colour:${id}`, label: `${colourName(brand, id)} · ${hex}` }))
  ]
  if (kind === 'colour') return [
    ...Object.keys(brand.roles ?? {}).map((id) => ({ id, label: `${id} · ${colour(brand, id)}` })),
    ...Object.keys(brand.colours ?? {}).filter((id) => !own(brand.roles ?? {}, id)).map((id) => ({ id, label: `${colourName(brand, id)} · ${colour(brand, id)}` }))
  ]
  if (kind === 'font') return Object.entries(brand.fonts ?? {}).map(([id, face]) => ({ id, label: `${id} · ${face.family ?? face.stack ?? id}` }))
  if (kind === 'asset') return [
    ...(brand.templates ?? []).map((entry) => ({ id: `templates/${entry.id}`, label: entry.title ?? entry.name ?? entry.id })),
    ...(brand.patterns ?? []).map((entry) => ({ id: `patterns/${entry.id}`, label: entry.title ?? entry.name ?? entry.id })),
    ...(brand.icons?.items ?? []).map((entry) => ({ id: `icons/${entry.id}`, label: entry.title ?? entry.name ?? entry.id })),
    ...(brand.web ? [{ id: 'web/favicon', label: 'Favicon' }, { id: 'web/app-icon', label: 'App icon' }] : [])
  ]
  return []
}

const generatedFields = (guide) => {
  const fields = []
  const add = (id, label, kind, value, path, section, extra = {}) => fields.push({ id, label, kind, defaultValue: value, targets: [{ op: 'set', path }], section, sections: section ? [section] : [], ...extra })
  for (const key of ['title', 'pdfTitle', 'pageTitle', 'sheetsPdfTitle']) if (guide[key] != null) add(`meta.${key}`, key, 'text', guide[key], [key], undefined, { derive: { type: 'metadata', key } })
  for (const key of ['header', 'footer']) if (guide.frame?.[key]) add(`meta.${key}`, key, 'text', guide.frame[key], ['frame', key], undefined, { derive: { type: 'metadata', key } })
  fields.push({ id: 'review.sourceCopy', label: 'I reviewed the source wording for this brand', kind: 'boolean', defaultValue: false, targets: [], sections: [] })
  const elementFields = (element, path, id, section) => {
    if (element.text != null) add(`${id}.text`, String(element.text).slice(0, 90), element.type === 'para' ? 'multiline' : 'text', element.text, [...path, 'text'], section, { review: true })
    for (const property of ['font', 'colour', 'fill', 'stroke']) if (typeof element[property] === 'string' && element[property] !== 'none') add(`${id}.${property}`, `${id} ${property}`, property === 'font' ? 'font' : 'colour', element[property], [...path, property], section)
    if (element.src) add(`${id}.asset`, `${id} artwork`, 'asset', element.src, [...path, 'src'], section, { requiresMapping: true })
    if (element.type === 'logo' || id === 'frame.logo') {
      const value = element.signature ? `signature:${element.signature}` : element.family ? `family:${element.family}:${element.layout ?? 'horizontal'}` : 'default'
      fields.push({ id: `${id}.logo`, label: `${id} logo`, kind: 'logo', defaultValue: value, targets: [{ op: 'logo', path }], section, sections: section ? [section] : [], requiresMapping: true })
      if (element.colourway) fields.push({ id: `${id}.paint`, label: `${id} colourway`, kind: 'paint', defaultValue: `colourway:${element.colourway}`, targets: [{ op: 'paint', path }], section, sections: section ? [section] : [], requiresMapping: true })
    }
    for (const [rowIndex, row] of (element.rows ?? []).entries()) for (const [column, value] of row.entries()) if (typeof value === 'string') add(`${id}.row-${rowIndex + 1}.${column + 1}`, value.slice(0, 90), 'text', value, [...path, 'rows', rowIndex, column], section, { review: true })
    for (const [index, value] of (element.colours ?? []).entries()) add(`${id}.palette-${index + 1}`, `${id} colour ${index + 1}`, 'colour', value, [...path, 'colours', index], section, { requiresMapping: true })
  }
  if (guide.frame?.logo) elementFields(guide.frame.logo, ['frame', 'logo'], 'frame.logo')
  if (guide.frame?.background) add('theme.paper', 'Page background', 'colour', guide.frame.background, ['frame', 'background'])
  for (const [index, page] of (guide.pages ?? []).entries()) {
    const id = sectionId(index)
    add(`${id}.title`, `${page.title} · title`, 'text', page.title, ['pages', index, 'title'], id, { review: true })
    if (page.subtitle) add(`${id}.subtitle`, `${page.title} · introduction`, 'multiline', page.subtitle, ['pages', index, 'subtitle'], id, { review: true })
    page.elements.forEach((element, i) => elementFields(element, ['pages', index, 'elements', i], `${id}.element-${i + 1}`, id))
  }
  for (const [index, sheet] of (guide.sheets ?? []).entries()) {
    if (sheet.title) add(`sheet.${sheet.id}.title`, `${sheet.title} · title`, 'text', sheet.title, ['sheets', index, 'title'], sheet.id, { derive: { type: 'interpolate', text: '{name} / reference sheet' } })
    sheet.elements.forEach((element, i) => elementFields(element, ['sheets', index, 'elements', i], `sheet.${sheet.id}.element-${i + 1}`, sheet.id))
  }
  return fields
}

const normalizeTemplate = (input) => {
  if (!object(input) || input.format !== 'brandkit-guide-template' || input.version !== 1 || !object(input.guide) || !Array.isArray(input.guide.pages) || !input.guide.pages.length || input.guide.pages.length > 200) throw new Error('Expected a brandkit-guide-template, version 1, with 1–200 authored guide pages.')
  if (!identifier(input.id) || !identifier(input.label)) throw new Error('Guide templates need an id and label.')
  if (!object(input.source) || !identifier(input.source.brandId) || !identifier(input.source.brandName)) throw new Error('Guide template source needs a brandId and brandName.')
  const validSize = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 20000
  if (!validSize(input.guide.width) || !validSize(input.guide.height)) throw new Error('Authored guide dimensions must be positive finite pixels.')
  if (input.guide.frame != null && !object(input.guide.frame)) throw new Error('Guide frame must be an object.')
  if (input.guide.sheets != null && (!Array.isArray(input.guide.sheets) || input.guide.sheets.length > 200)) throw new Error('Guide sheets must be an array of at most 200 sheets.')
  for (const page of [...input.guide.pages, ...(input.guide.sheets ?? [])]) if (!object(page) || typeof page.title !== 'string' || !page.title.trim() || !Array.isArray(page.elements) || page.elements.length > 5000 || page.elements.some((element) => !object(element) || typeof element.type !== 'string')) throw new Error('Every authored page needs a title and an array of guide elements.')
  for (const sheet of input.guide.sheets ?? []) if (!identifier(sheet.id) || !validSize(sheet.width) || !validSize(sheet.height)) throw new Error('Every guide sheet needs an id and positive dimensions.')
  const template = clone(input)
  template.fields ??= generatedFields(template.guide)
  template.sections ??= sectionsOf(template.guide)
  template.sheets ??= sheetsOf(template.guide)
  if (!Array.isArray(template.fields) || template.fields.length > 20000) throw new Error('Guide fields must be an array of explicit bindings.')
  const catalog = (entries, pages, label) => {
    if (!Array.isArray(entries) || !entries.length && pages.length) throw new Error(`Guide ${label} must list the available pages.`)
    const ids = new Set(); const indexes = new Set()
    for (const entry of entries) {
      if (!object(entry) || !identifier(entry.id) || typeof entry.label !== 'string' || !entry.label.trim() || !Number.isInteger(entry.sourceIndex) || entry.sourceIndex < 0 || entry.sourceIndex >= pages.length || ids.has(entry.id) || indexes.has(entry.sourceIndex)) throw new Error(`Guide ${label} need unique IDs and valid source page indexes.`)
      ids.add(entry.id); indexes.add(entry.sourceIndex)
    }
  }
  catalog(template.sections, template.guide.pages, 'sections')
  catalog(template.sheets, template.guide.sheets ?? [], 'sheets')
  template.defaults ??= { values: {}, sections: template.sections.map((entry) => entry.id), sheets: [] }
  const sectionIds = new Set(['shared', ...template.sections.map((entry) => entry.id), ...template.sheets.map((entry) => entry.id)])
  const ids = new Set()
  for (const field of template.fields) {
    if (!object(field) || !identifier(field.id) || ids.has(field.id)) throw new Error('Guide field IDs must be unique.')
    ids.add(field.id)
    if (!['text', 'multiline', 'logo', 'asset', 'font', 'colour', 'paint', 'boolean'].includes(field.kind) || typeof field.label !== 'string') throw new Error(`Invalid kind or label for guide field ${field.id}.`)
    if (field.sections != null && (!Array.isArray(field.sections) || field.sections.some((id) => !sectionIds.has(id)))) throw new Error(`Invalid section reference for guide field ${field.id}.`)
    if (field.kind === 'boolean' ? typeof field.defaultValue !== 'boolean' : typeof field.defaultValue !== 'string') throw new Error(`Invalid default value for guide field ${field.id}.`)
    if (!Array.isArray(field.targets) || field.targets.some((target) => !object(target) || !safePath(target.path) || !['set', 'brand', 'logo', 'paint'].includes(target.op))) throw new Error(`Invalid binding for guide field ${field.id}.`)
    for (const target of field.targets) if (target.op !== 'brand' && !object(at(template.guide, target.path.slice(0, -1))) && !Array.isArray(at(template.guide, target.path.slice(0, -1)))) throw new Error(`Missing binding parent for guide field ${field.id}.`)
  }
  const validateOptions = (options) => {
    if (!object(options) || options.values != null && !object(options.values)) throw new Error('Guide template defaults and saved values must be objects.')
    for (const [id, value] of Object.entries(options.values ?? {})) {
      const field = template.fields.find((entry) => entry.id === id)
      if (!field || (field.kind === 'boolean' ? typeof value !== 'boolean' : typeof value !== 'string')) throw new Error(`Invalid saved guide field ${id}.`)
    }
    if (options.sections != null) selection(template.sections, options.sections, 'section')
    if (options.sheets != null) selection(template.sheets, options.sheets, 'sheet')
  }
  validateOptions(template.defaults)
  if (template.savedOptions != null) validateOptions(template.savedOptions)
  template.defaults.values ??= {}
  template.defaults.sections ??= template.sections.map((entry) => entry.id)
  template.defaults.sheets ??= []
  return template
}

export const authoredGuideTemplate = (id) => {
  const template = sourceTemplate.find((entry) => entry.id === id || entry.source.brandId === id)
  if (!template) throw new Error(`Unknown authored guide template ${id}.`)
  return normalizeTemplate(template)
}

/** Captures geometry and typed fields, not an SVG screenshot. Legacy v1 JSON is accepted. */
export const createGuideTemplate = (brand) => {
  if (!brand.guide?.pages?.length) throw new Error('This brand has no authored guide to capture.')
  const known = sourceTemplate.find((entry) => entry.source.brandId === brand.id)
  return normalizeTemplate({ format: 'brandkit-guide-template', version: 1, id: `${brand.id}-authored-guide`, label: `${brand.name} — original authored guide`, source: { brandId: brand.id, brandName: brand.name, brandVersion: brand.version, status: brand.status, reference: brand.source }, guide: clone(brand.guide), ...(known && JSON.stringify(known.guide) === JSON.stringify(brand.guide) ? { fields: known.fields, sections: known.sections, sheets: known.sheets, defaults: known.defaults } : {}) })
}

export const parseGuideTemplate = (value) => normalizeTemplate(typeof value === 'string' ? JSON.parse(value) : value)

const selection = (entries, chosen, label) => {
  const ids = entries.map((entry) => entry.id)
  if (chosen == null) return ids
  if (!Array.isArray(chosen) || chosen.some((id) => typeof id !== 'string' || !ids.includes(id)) || new Set(chosen).size !== chosen.length) throw new Error(`Invalid ${label} selection. Choose unique IDs from this template.`)
  return [...chosen]
}

const derivedValue = (field, brand, values, fields) => {
  const d = field.derive
  if (!d) return undefined
  const ref = values[d.field] ?? fields.find((entry) => entry.id === d.field)?.defaultValue
  switch (d.type) {
    case 'brand': return at(brand, d.path)
    case 'edition': return brand.displayVersion ?? brand.version ?? ''
    case 'neutral': return d.text
    case 'metadata': return ({ title: `${brand.name} brand guide`, pdfTitle: `${brand.name} brand guide`, pageTitle: '{name} brand guide / {page}', sheetsPdfTitle: `${brand.name} reference sheets`, header: `${brand.name} / brand guide`, footer: brand.status ? textValue(brand.status) : brand.name })[d.key]
    case 'interpolate': return fill(brand, d.text)
    case 'choice-label': return [...guideTemplateChoices(brand, 'logo'), ...guideTemplateChoices(brand, 'asset')].find((entry) => entry.id === ref)?.label
    case 'font-label': return brand.fonts?.[ref]?.family
    case 'colour-label': return ref == null ? undefined : colourName(brand, ref)
    case 'print-spec': {
      const hex = colour(brand, ref)
      const spec = brand.print?.[ref]
      return hex ? [hex, spec ? textValue(spec) : 'Screen colour; print specification requires review.'].join(' · ') : undefined
    }
    case 'minimum-key': return brand.minimumSizes?.rows?.[d.row]?.[0]
    case 'minimum-values': return brand.minimumSizes?.rows?.[d.row]?.slice(1).join(' / ')
    case 'minimum-columns': return brand.minimumSizes?.columns?.slice(1).join(' / ')
    default: return undefined
  }
}

/** Applies bindings to real brand elements, preserving the captured page geometry. */
export const renderGuideTemplate = (ctx, input, options = {}) => {
  const template = normalizeTemplate(input)
  const guide = clone(template.guide)
  const brand = { ...clone(ctx.brand), guide }
  const crossBrand = brand.id !== template.source?.brandId
  const sections = selection(template.sections, options.sections ?? template.defaults.sections, 'section')
  const sheets = selection(template.sheets, options.sheets ?? template.defaults.sheets ?? [], 'sheet')
  const selected = new Set(['shared', ...sections, ...sheets])
  const supplied = { ...(template.defaults.values ?? {}), ...(options.values ?? {}) }
  const issues = []
  const values = {}
  for (const key of Object.keys(supplied)) if (!template.fields.some((field) => field.id === key)) issues.push({ severity: 'error', field: key, message: `Unknown guide field ${key}.` })
  // Mapping choices resolve before derived captions, even when legacy JSON orders them differently.
  for (const field of template.fields) values[field.id] = own(supplied, field.id) ? supplied[field.id] : field.defaultValue
  for (const field of template.fields) {
    const active = !field.sections?.length || field.sections.some((id) => selected.has(id))
    if (!active) continue
    let value = values[field.id]
    const explicit = own(supplied, field.id)
    if (crossBrand && !explicit && field.derive) value = derivedValue(field, brand, values, template.fields)
    if (crossBrand && !explicit && (field.requiresMapping || field.review && !field.derive && !supplied['review.sourceCopy'])) {
      issues.push({ severity: 'error', field: field.id, message: field.requiresMapping ? `Map ${field.label} to an element in ${brand.name}.` : `Review or replace “${field.label}” for ${brand.name}.` })
    }
    if (value == null) {
      issues.push({ severity: 'error', field: field.id, message: `Provide a value for ${field.label}; the target brand has no matching source data.` })
      value = ''
    }
    if (field.kind === 'boolean' ? typeof value !== 'boolean' : typeof value !== 'string') {
      issues.push({ severity: 'error', field: field.id, message: `${field.label} has the wrong value type.` })
      continue
    }
    if (['logo', 'paint', 'asset', 'font'].includes(field.kind) && !guideTemplateChoices(brand, field.kind).some((entry) => entry.id === value)) {
      issues.push({ severity: 'error', field: field.id, message: `${field.label} refers to an unavailable ${field.kind}: ${value}.` })
      continue
    }
    if (field.kind === 'colour' && !/^#[\da-f]{3,8}$/i.test(colour(brand, value) ?? '') && !['none', 'currentColor'].includes(value)) {
      issues.push({ severity: 'error', field: field.id, message: `${field.label} refers to an unknown colour: ${value}.` })
      continue
    }
    values[field.id] = value
    for (const target of field.targets) {
      if (target.op === 'set' || target.op === 'brand') put(target.op === 'brand' ? brand : guide, target.path, value)
      else {
        const element = at(guide, target.path)
        if (!element || typeof element !== 'object') throw new Error(`Missing guide artwork target for ${field.id}.`)
        if (target.op === 'logo') {
          delete element.signature; delete element.family; delete element.layout
          const [kind, id, layout] = value.split(':')
          Object.assign(element, kind === 'signature' ? { signature: id } : kind === 'family' ? { family: id, layout } : {})
        } else {
          delete element.colourway; delete element.colour
          const [kind, id] = value.split(':')
          element[kind === 'colourway' ? 'colourway' : 'colour'] = id
        }
      }
    }
  }
  const pages = []
  if (!issues.some((issue) => issue.severity === 'error')) {
    const originalPages = guide.pages
    const originalSheets = guide.sheets ?? []
    const context = { ...ctx, brand }
    const availablePages = guidePages(context)
    const availableSheets = guideSheets(context)
    const rendered = [...sections.map((id) => ({ ...availablePages[template.sections.find((entry) => entry.id === id).sourceIndex], id })), ...sheets.map((id) => availableSheets[template.sheets.find((entry) => entry.id === id).sourceIndex])]
    for (const page of rendered) {
      try {
        const svg = page.render()
        validateManualSvg(svg)
        pages.push({ id: page.id, title: page.title, width: page.width * 0.75, height: page.height * 0.75, unit: 'pt', svg, sources: page.sources ?? [] })
      }
      catch (error) { issues.push({ severity: 'error', field: page.id, message: `Could not render ${page.title}: ${error.message}` }) }
    }
    guide.pages = sections.map((id) => originalPages[template.sections.find((entry) => entry.id === id).sourceIndex])
    guide.sheets = sheets.map((id) => originalSheets[template.sheets.find((entry) => entry.id === id).sourceIndex])
  }
  return { pages, fields: template.fields.map((field) => ({ ...field, value: values[field.id] })), sections: template.sections, sheets: template.sheets, guide, brand, issues, valid: !issues.some((issue) => issue.severity === 'error'), settings: { format: 'brandkit-authored-guide-settings', version: 1, templateId: template.id, brandId: brand.id, options: { values: supplied, sections, sheets } } }
}

const sectionOptions = (brand) => sectionsOf(brand.guide ?? {})
const compactSections = (brand) => {
  const sections = sectionOptions(brand)
  const useful = sections.filter((section, index) => index === 0 || /colou?r|typograph|typeface|spacing/i.test(section.label))
  return (useful.length ? useful : sections.slice(0, 4)).map((section) => section.id)
}
const normalizeOptions = (brand, options = {}) => {
  const template = options.template === 'essential' ? 'compact' : options.template ?? 'handbook'
  if (!GUIDE_LAYOUT_PRESETS.some((entry) => entry.id === template)) throw new Error(`Unknown guide layout ${template}.`)
  const paper = options.paper ?? 'letter'
  if (!['letter', 'a4'].includes(paper)) throw new Error('Guide paper must be letter or a4.')
  const available = sectionOptions(brand)
  if (!available.length) throw new Error('This brand has no authored guide sections.')
  // Old recipes used exact titles; IDs are written on every new save.
  const chosen = options.sections?.map((value) => available.some((entry) => entry.id === value) ? value : available.find((entry) => entry.label === value)?.id ?? value)
  const sections = selection(available, chosen ?? (template === 'compact' ? compactSections(brand) : undefined), 'guide section')
  if (!sections.length) throw new Error('Choose at least one guide section.')
  for (const key of ['title', 'edition']) if (options[key] != null && (typeof options[key] !== 'string' || options[key].length > 300 || /[\r\n\t]/.test(options[key]))) throw new Error(`Guide ${key} must be a single line no longer than 300 characters.`)
  if (options.includeSources != null && typeof options.includeSources !== 'boolean') throw new Error('includeSources must be true or false.')
  return { template, paper, title: options.title?.trim() || `${brand.name} ${template === 'compact' ? 'essential guide' : 'brand guide'}`, edition: options.edition?.trim() || `Identity ${brand.displayVersion ?? brand.version ?? ''}`.trim(), sections, includeSources: options.includeSources !== false }
}

export const guideRecipe = (brand, options = {}) => ({ format: 'brandkit-guide-recipe', version: 1, brandId: brand.id, brandVersion: brand.version, sectionCatalog: sectionOptions(brand).map(({ id, label }) => ({ id, title: label })), options: normalizeOptions(brand, options) })
export const parseGuideRecipe = (brand, value) => {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value
  if (!parsed || parsed.format !== 'brandkit-guide-recipe' || parsed.version !== 1 || !parsed.options || typeof parsed.options !== 'object') throw new Error('Expected brandkit-guide-recipe, version 1.')
  if (parsed.brandId && parsed.brandId !== brand.id) throw new Error(`These settings belong to ${parsed.brandId}; load that brand before applying them.`)
  if (parsed.sectionCatalog != null) {
    const current = sectionOptions(brand).map(({ id, label }) => ({ id, title: label }))
    if (JSON.stringify(parsed.sectionCatalog) !== JSON.stringify(current)) throw new Error('The guide topics were renamed or reordered after these settings were saved. Review the section selection and save a new recipe.')
  }
  return normalizeOptions(brand, parsed.options)
}

const sourceText = (source) => [source.manual ?? source.book, source.printed != null ? `p. ${source.printed}` : null, source.title, source.page ? `[${source.page}]` : null].filter(Boolean).join(' — ')
const paragraph = (text, style) => ({ type: 'paragraph', text, ...(style ? { style } : {}) })
const heading = (text, level = 1, style) => ({ type: 'heading', text, level, ...(style ? { style } : {}) })
const contentBlocks = (brand, page) => {
  const blocks = [heading(fill(brand, page.title))]
  if (page.subtitle) blocks.push(paragraph(fill(brand, page.subtitle), 'subtitle'))
  for (const element of page.elements ?? []) {
    if (element.type === 'label') blocks.push(heading(fill(brand, element.text), 2))
    else if (['text', 'para'].includes(element.type)) blocks.push(paragraph(fill(brand, element.text)))
    else if (element.type === 'specTable' || element.type === 'list') blocks.push({ type: 'table', headers: ['Item', 'Specification'], rows: element.rows.map((row) => row.map((cell) => fill(brand, cell))), showHeaders: false })
    else if (element.type === 'swatches') blocks.push({ type: 'table', headers: ['Colour', 'Screen value'], rows: element.colours.map((key) => [colourName(brand, key), colour(brand, key)]) })
  }
  return blocks
}

/** Native publication source, so the same words feed editable Word, slides, print HTML and PDF. */
export const buildGuidePublication = (ctx, options = {}) => {
  const brand = ctx.brand ?? ctx
  const settings = normalizeOptions(brand, options)
  const profile = documentProfile(brand, { paper: settings.paper })
  if (settings.template === 'compact') {
    profile.margins = { topMm: 16, rightMm: 16, bottomMm: 16, leftMm: 16 }
    profile.typography.title.sizePt = 27; profile.typography.heading1.sizePt = 19; profile.typography.body.lineHeight = 1.3
  }
  const status = profile.status
  const note = status.historical ? 'This is a contemporary guide layout using a historical reconstruction. It is not an original historical manual or current official identity guidance.' : 'Generated from the supplied brand definition. Review copy and production specifications before release.'
  const subtitle = { handbook: 'Brand handbook', standards: 'Standards reference', compact: 'Essential guide' }[settings.template]
  const sources = []
  const pages = [{ id: 'guide-cover', kind: 'cover', title: settings.title, blocks: [paragraph(subtitle, 'label'), heading(settings.title, 1, 'title'), paragraph(settings.edition, 'subtitle'), paragraph(note), ...(brand.status ? [paragraph(textValue(brand.status), 'caption')] : []), ...(settings.includeSources && brand.source ? [paragraph(textValue(brand.source), 'caption')] : [])] }]
  const sections = settings.sections.map((id) => ({ id, ...brand.guide.pages[Number(id.slice(-2)) - 1] }))
  if (settings.template === 'standards') pages.push({ id: 'guide-contents', kind: 'content', title: 'Contents', blocks: [heading('Contents'), paragraph('Section numbers identify topics. Pagination depends on the output format and later edits.'), { type: 'list', ordered: true, items: sections.map((page) => fill(brand, page.title)) }] })
  sections.forEach((page, index) => {
    const title = `${settings.template === 'standards' ? `${index + 1}  ` : ''}${fill(brand, page.title)}`
    const blocks = contentBlocks(brand, { ...page, title })
    const refs = page.sources ?? []
    for (const source of refs) if (!sources.some((entry) => entry.book === source.book && entry.page === source.page)) sources.push(clone(source))
    if (settings.includeSources && refs.length) blocks.push(paragraph(`Sources: ${refs.map(sourceText).join('; ')}`, 'caption'))
    pages.push({ id: page.id, kind: 'content', title, guideSectionId: page.id, sources: clone(refs), guideVisuals: page.elements.filter((element) => ['logo', 'symbol', 'nested', 'swatches', 'symbolConstruction'].includes(element.type)).map((element) => ({ type: element.type, element: clone(element) })), blocks })
  })
  const notes = [brand.print?.note, brand.typography?.note, ...Object.values(brand.fonts ?? {}).flatMap((face) => [face.usage, face.office && face.office !== face.family ? `Font mapping recorded in the pack: ${face.office} is the Office face; ${face.family} is the supplied rendering face.` : null])].filter((value) => typeof value === 'string' && value)
  pages.push({ id: 'guide-production-notes', kind: 'closing', title: 'Production and source notes', blocks: [heading('Production and source notes'), ...[...new Set(notes)].map((value) => paragraph(value)), paragraph('The exact authored artwork is available as separate page exports. This publication keeps headings, body copy and tables editable.', 'caption'), paragraph(note, 'caption')] })
  if (settings.template === 'standards' && settings.includeSources) pages.push({ id: 'guide-source-register', kind: 'closing', title: 'Source register', blocks: [heading('Source register'), paragraph('These references are carried by the supplied pack. The guide generator does not independently verify the original manuals.'), ...sources.map((source) => paragraph(sourceText(source), 'caption'))] })
  const publication = { schema: 'brandkit/publication/1', id: `${slugify(brand.id)}-guide-${settings.template}-${settings.paper}`, title: settings.title, subtitle, edition: settings.edition, purpose: 'portfolio', paper: settings.paper, example: false, profile, logo: profile.logo, status, guide: { version: 1, template: settings.template, sections: settings.sections, status, sources, warnings: [], includeSources: settings.includeSources, generatedNote: note }, pages }
  const problems = validatePublication(publication)
  if (problems.length) throw new Error(`Invalid guide publication: ${problems.join('; ')}`)
  return publication
}
