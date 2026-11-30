import { CONNECTED_MANUAL_DIAGRAMS, connectedManualDiagram } from './connected-manual.js'
import { connectedProvinceDiagrams, connectedProvinceDiagram } from './connected-province.js'

/** Brand-specific adapters share the inspector, settings format and export pipeline. */
export const connectedDiagramChoices = brand => brand?.id === 'bc-hydro-1983'
  ? CONNECTED_MANUAL_DIAGRAMS
  : brand?.id === 'bc-province-1977' ? connectedProvinceDiagrams(brand) : []

export const renderConnectedDiagram = (ctx, id, options = {}) => {
  if (!connectedDiagramChoices(ctx.brand).some(item => item.id === id)) throw new Error('This connected diagram is not defined for the current brand.')
  return ctx.brand.id === 'bc-province-1977'
    ? connectedProvinceDiagram(ctx, id, options)
    : connectedManualDiagram(ctx, id, options)
}

const dangerousKey = value => ['__proto__', 'constructor', 'prototype'].includes(value)
const object = value => value && typeof value === 'object' && !Array.isArray(value)

export const setConnectedControl = (options, key, value) => {
  if (key.startsWith('values.')) return { ...options, values: { ...options.values, [key.slice(7)]: value } }
  if (key.startsWith('elementOverrides.')) {
    const path = key.slice(17), dot = path.lastIndexOf('.')
    const id = path.slice(0, dot), property = path.slice(dot + 1)
    if (dot < 1 || dangerousKey(id) || dangerousKey(property)) throw new Error('Invalid element control.')
    return { ...options, elementOverrides: { ...options.elementOverrides, [id]: { ...options.elementOverrides?.[id], [property]: value } } }
  }
  if (dangerousKey(key)) throw new Error('Invalid control.')
  const next = { ...options, [key]: value }
  if (key === 'logoWidthPt') delete next.typeSizePt
  if (key === 'typeSizePt') delete next.logoWidthPt
  return next
}

export const connectedOptionsFrom = model => {
  let options = { values: {} }
  for (const control of model.controls ?? []) {
    if (!control.coupledTo) options = setConnectedControl(options, control.key, control.value)
  }
  return options
}

/** Imports are validated against controls belonging to the selected diagram, then rendered. */
export const readConnectedSettings = (ctx, data) => {
  if (data?.schema !== 'brandkit.connected-manual@1' || !connectedDiagramChoices(ctx.brand).some(item => item.id === data.diagram)) throw new Error('Choose settings exported for a connected diagram in this brand.')
  if (data.brandId && data.brandId !== ctx.brand.id) throw new Error('These settings belong to a different brand.')
  if (!object(data.options)) throw new Error('The settings need an options object.')
  const baseline = renderConnectedDiagram(ctx, data.diagram).model
  const allowed = new Map(baseline.controls.map(control => [control.key, control]))
  const validateValue = (key, value) => {
    const control = allowed.get(key)
    if (!control) throw new Error(`The selected diagram has no ${key} control.`)
    if (control.type === 'number') {
      if (!Number.isFinite(value) || Math.abs(value) > 100000) throw new Error(`Invalid ${key} in settings.`)
      if (/(?:WidthPt|SizePt|leadingPt|\.(?:width|height|size|sizePt|leading|leadingPt))$/.test(key) && value <= 0) throw new Error(`${key} must be positive.`)
    } else if (typeof value !== 'string' || value.length > 4000) throw new Error(`Invalid text for ${key}.`)
  }
  let options = {}
  for (const [key, value] of Object.entries(data.options)) {
    if (dangerousKey(key)) throw new Error('Invalid settings property.')
    if (key === 'values') {
      if (!object(value) || Object.keys(value).length > 128) throw new Error('Invalid text fields in settings.')
      for (const [field, text] of Object.entries(value)) {
        if (dangerousKey(field) || typeof text !== 'string' || text.length > 4000) throw new Error('Invalid text field in settings.')
        // Older Hydro settings also carry unchanged brand fields. Keep only fields used here.
        if (allowed.has(`values.${field}`)) { validateValue(`values.${field}`, text); options = setConnectedControl(options, `values.${field}`, text) }
        else if (ctx.brand.id !== 'bc-hydro-1983') throw new Error(`The selected diagram has no ${field} field.`)
      }
    } else if (key === 'elementOverrides') {
      if (!object(value) || Object.keys(value).length > 512) throw new Error('Invalid element settings.')
      for (const [id, properties] of Object.entries(value)) {
        if (dangerousKey(id) || !object(properties)) throw new Error('Invalid element settings.')
        for (const [property, item] of Object.entries(properties)) {
          if (dangerousKey(property)) throw new Error('Invalid element property.')
          const path = `elementOverrides.${id}.${property}`
          validateValue(path, item); options = setConnectedControl(options, path, item)
        }
      }
    } else if (key === 'signature') {
      if (!ctx.brand.signatures?.some(signature => signature.id === value)) throw new Error('The saved signature is not available in this brand.')
      options.signature = value
    } else if (key === 'fontRole') {
      if (typeof value !== 'string' || !Object.hasOwn(ctx.brand.fonts ?? {}, value)) throw new Error('The saved font role is unavailable.')
      options.fontRole = value
    } else if (key === 'showAnnotations' && typeof value === 'boolean') options.showAnnotations = value
    else { validateValue(key, value); options = setConnectedControl(options, key, value) }
  }
  renderConnectedDiagram(ctx, data.diagram, options)
  return { diagram: data.diagram, options }
}
