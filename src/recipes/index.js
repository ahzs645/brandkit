// Browser-safe bridge. The host supplies rasterizers, so a text-only job needs no browser in Node.
import { createDiagramRegistry, mermaidAdapter } from 'document-kit/diagrams'
import { fitReportTables } from 'document-kit'
import { brandGraphAdapter } from './graph.js'
import { d3Adapter } from 'document-kit/diagrams/d3'
import { bindDeviceScreens, devicesAdapter } from './devices.js'
import { documentProfile } from '../engine/documentation.js'
import { tableLook } from '../export/table-styles.js'
import { applyTableLook } from '../export/table-look.js'
import { brandFaces } from '../export/brand-faces.js'
import { compileRecipe, renderRecipeWithCharts, sharedLibrary } from 'document-kit/recipe'
import { writeDocx } from 'document-kit/docx'
import { consumerProfile } from '../engine/consumer.js'
import { officeFont } from '../engine/office.js'

export { brandGraphAdapter }
export const RECIPE_SCHEMA = 'brandkit/recipe/1'

export function diagramConfig(profile) {
  const { colours, typography } = profile
  return {
    startOnLoad: false, securityLevel: 'strict', theme: 'base', htmlLabels: false,
    themeVariables: {
      fontFamily: typography.body.family, fontSize: '16px', primaryColor: colours.paper,
      primaryTextColor: colours.ink, primaryBorderColor: colours.muted, lineColor: colours.muted,
      xyChart: { plotColorPalette: colours.light, backgroundColor: colours.paper }
    },
    flowchart: { htmlLabels: false, useMaxWidth: false, nodeSpacing: 18, rankSpacing: 34, padding: 9, curve: 'linear' },
    xyChart: { width: 880, height: 300, useMaxWidth: false, showDataLabel: true }
  }
}

export function brandTheme(ctx, profile) {
  const { colours, typography } = profile
  const display = officeFont(ctx.brand, 'display')
  const heading = { font: display.name, bold: display.bold, color: colours.ink }
  const print = documentProfile(ctx.brand)
  return {
    body: { font: typography.body.family, color: colours.ink, size: 10.5, after: 7, line: 1.15, kern: true },
    headings: [{ ...heading, size: 23, before: 0, after: 10 }, { ...heading, size: 13, before: 13, after: 5 }],
    small: { font: typography.label.family, color: colours.muted, size: 8, before: 13 },
    footer: { font: typography.label.family, color: colours.muted, size: 8 },
    table: { size: print.typography.table.sizePt, headerFill: '', headerText: { bold: false }, headerAlign: 'left',
      outerBorder: { style: 'none' }, innerBorder: { style: 'none' } }
  }
}

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const decodeBase64 = base64 => Uint8Array.from(atob(base64), char => char.charCodeAt(0))

// Data values naming a job image ({"$image": id}) or workbook ({"$spreadsheet": id}) become their bytes.
function bindAssets(value, images, spreadsheets) {
  if (Array.isArray(value)) return value.map(item => bindAssets(item, images, spreadsheets))
  if (value === null || typeof value !== 'object' || value instanceof Uint8Array) return value
  if (Object.hasOwn(value, '$image')) {
    if (!images.has(value.$image)) throw new Error('Unknown recipe image: ' + value.$image)
    return images.get(value.$image)
  }
  if (Object.hasOwn(value, '$spreadsheet')) {
    if (!spreadsheets.has(value.$spreadsheet)) throw new Error('Unknown recipe spreadsheet: ' + value.$spreadsheet)
    return spreadsheets.get(value.$spreadsheet)
  }
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, bindAssets(child, images, spreadsheets)]))
}

/**
 * The job's workbooks by id, as `{ bytes }`. An entry is `{"type": XLSX_TYPE, "base64": "…"}`, or bytes a host has
 * already read (`{ bytes }`); a `{"path": …}` entry is read from disk by `exportRecipe` before it gets here.
 */
export function jobSpreadsheets(job) {
  const out = new Map()
  for (const [id, asset] of Object.entries(job.spreadsheets ?? {})) {
    if (asset?.bytes instanceof Uint8Array) out.set(id, { bytes: asset.bytes })
    else if (typeof asset?.base64 === 'string' && (asset.type === undefined || asset.type === XLSX_TYPE)) {
      out.set(id, { bytes: decodeBase64(asset.base64) })
    } else if (typeof asset?.path === 'string') {
      throw new Error('Spreadsheet ' + id + ' names a file (' + asset.path + '); only the command line reads files. Embed it as base64.')
    } else throw new Error('Expected an .xlsx workbook ({"type","base64"}) for spreadsheet ' + id)
  }
  return out
}

export function diagramSource(asset) {
  if (asset && typeof asset.renderer === 'string') return { renderer: asset.renderer, source: asset.source }
  if (typeof asset?.mermaid === 'string') return { renderer: 'mermaid', source: asset.mermaid }
}

export function brandD3Adapter(ctx) {
  const profile = consumerProfile(ctx)
  const { colours, typography } = profile
  const regular = 'body'
  const strong = ctx.fonts.has('bold') ? 'bold' : ctx.fonts.has('display') ? 'display' : regular
  const typeface = bold => bold ? strong : regular
  return d3Adapter({
    font: typography.body.family, ink: colours.ink, paper: colours.paper, muted: colours.muted,
    accent: colours.primary, onAccent: colours.reverse, panel: colours.light, rule: colours.rule
  }, {
    measure: (text, size, bold) => ctx.fonts.width(text, typeface(bold), size),
    outline: (text, size, bold, x, y) => ctx.fonts.path(text, typeface(bold), size, x, y)
  })
}

export async function recipeDocx(ctx, job, { png, mermaid, logo, diagrams = [] } = {}) {
  if (job?.schema !== RECIPE_SCHEMA || job.recipe?.kind !== 'recipe' || !Array.isArray(job.components)
    || !job.data || typeof job.data !== 'object' || Array.isArray(job.data)) {
    throw new Error('Expected a brandkit/recipe/1 job with a recipe, components and data.')
  }
  const profile = consumerProfile(ctx)
  const recipe = structuredClone(job.recipe)
  recipe.document ??= {}
  recipe.document.theme = { ...brandTheme(ctx, profile), ...recipe.document.theme }
  const library = sharedLibrary({ recipes: [recipe], components: job.components })
  const compiled = compileRecipe(recipe.id, library)
  const images = new Map()
  const adapters = [brandD3Adapter(ctx), devicesAdapter({ brandColour: profile.colours.primary }), ...diagrams]
  if (!diagrams.some(d => d.id === 'graph-kit')) adapters.push(brandGraphAdapter(ctx))
  if (mermaid) adapters.push(mermaidAdapter(async source => ({ bytes: await mermaid(source, profile) })))
  const registry = createDiagramRegistry(adapters, png)
  for (const [id, asset] of Object.entries(job.images ?? {})) {
    const spec = diagramSource(asset)
    if (spec) {
      const source = spec.renderer === 'devices' ? bindDeviceScreens(spec.source, job.images) : spec.source
      images.set(id, await registry.image({ ...spec, source }))
    } else if (typeof asset?.base64 === 'string' && ['image/jpeg', 'image/png'].includes(asset.type)) {
      images.set(id, { bytes: decodeBase64(asset.base64) })
    } else throw new Error('Expected a PNG, JPEG or diagram source for ' + id)
  }
  const data = bindAssets(job.data, images, jobSpreadsheets(job))
  const mark = profile.logos.primary
  data.logo = { bytes: logo?.bytes ?? await png(mark.svg, 400) }
  data.logoWidth = 72
  data.logoHeight = data.logoWidth * (logo ? logo.height / logo.width : mark.viewBox[3] / mark.viewBox[2])
  data.brandName = profile.name
  const rendered = await renderRecipeWithCharts(compiled, data, registry)
  if (rendered.toComplete.length) throw new Error('Unresolved recipe fields: ' + JSON.stringify(rendered.toComplete))
  if (!job.recipe.document?.theme?.table) {
    const print = documentProfile(ctx.brand)
    const look = tableLook(print, ctx.brand)
    for (const section of rendered.document.sections) {
      for (const blocks of [section.body, section.header, section.footer, section.firstPage?.header, section.firstPage?.footer]) {
        applyTableLook(blocks, look, print.typography.table)
      }
    }
  }
  const document = job.reportTables ? fitReportTables(rendered.document, {
    measure: (value, size, header) => ctx.fonts.width(header ? value.toUpperCase() : value, 'body', size)
  }) : rendered.document
  return writeDocx(document, { embedFonts: usedFaces(ctx, document) })
}

/** The brand's faces a document names anywhere (its theme, styles and runs): the faces its Word file embeds. */
export function usedFaces(ctx, document) {
  const used = new Set()
  const visit = (value) => {
    if (Array.isArray(value)) value.forEach(visit)
    else if (value && typeof value === 'object' && !ArrayBuffer.isView(value)) {
      if (typeof value.font === 'string') used.add(value.font.toLowerCase())
      Object.values(value).forEach(visit)
    }
  }
  visit(document)
  return brandFaces(ctx).filter((face) => used.has(face.family.toLowerCase()))
}
