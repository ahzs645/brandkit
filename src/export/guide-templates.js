// Adaptive guides keep native text and tables. Exact-layout guides keep SVG page artwork with a
// PNG fallback: Word/PowerPoint are containers for those pages, not native paragraph reconstructions.
import { createGuideKit } from '../engine/guide.js'
import { colour, fill } from '../engine/brand.js'
import { officeFont } from '../engine/office.js'
import { escape, slugify } from '../engine/format.js'
import { validateManualSvg } from '../engine/manual-templates.js'
import { publicationDocx, publicationPrintHtml } from './publication.js'
import { brandFaces } from './brand-faces.js'

const bytes = (value) => value instanceof Uint8Array ? value : new Uint8Array(value)
const base64 = (value) => {
  const data = typeof value === 'string' ? new TextEncoder().encode(value) : bytes(value)
  if (typeof Buffer !== 'undefined') return Buffer.from(data).toString('base64')
  let text = ''
  for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000))
  return btoa(text)
}
const clone = (value) => JSON.parse(JSON.stringify(value))
const hex = (value) => String(value ?? '#000000').replace(/^#/, '')
const asData = (type, value) => `data:${type};base64,${base64(value)}`

/** The graphic specimens refer to actual guide elements and are regenerated from the active brand. */
export const guideSpecimenSvg = (ctx, visuals) => {
  if (!visuals?.length) return null
  const kit = createGuideKit(ctx)
  const columns = Math.min(3, visuals.length)
  const cellWidth = 400
  const cellHeight = 290
  const width = columns * cellWidth
  const height = Math.ceil(visuals.length / columns) * cellHeight
  const panels = visuals.map(({ element, background }, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    const e = clone(element)
    let w = e.width ?? e.size ?? 300
    let h = e.height ?? e.size ?? 180
    if (e.type === 'swatches' || e.type === 'swatchStrip') { w = (e.colours.length - 1) * e.step + e.width; h = e.type === 'swatches' ? Math.max(e.height, 430) : e.height }
    const scale = Math.min((cellWidth - 36) / w, (cellHeight - 36) / h)
    const x = col * cellWidth + (cellWidth - w * scale) / 2
    const y = row * cellHeight + (cellHeight - h * scale) / 2
    const paint = e.colourway ? ctx.brand.colourways?.[e.colourway] : null
    const ground = background ?? paint?.ground ?? (colour(ctx.brand, e.colour) === '#FFFFFF' ? 'ink' : 'reverse')
    return `<rect x="${col * cellWidth + 6}" y="${row * cellHeight + 6}" width="${cellWidth - 12}" height="${cellHeight - 12}" fill="${colour(ctx.brand, ground)}" stroke="${colour(ctx.brand, 'line')}"/><g transform="translate(${x} ${y}) scale(${scale}) translate(${-Number(e.x ?? 0)} ${-Number(e.y ?? 0)})">${kit.element(e, ctx.brand.guide.width)}</g>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${colour(ctx.brand, 'paper')}"/>${panels}</svg>`
  validateManualSvg(svg)
  return { svg, width, height }
}

/** Adds actual rendered specimens while leaving all surrounding publication text native. */
export const guidePublicationWithArtwork = async (ctx, publication, { png } = {}) => {
  const output = clone(publication)
  if (output.pages.some((page) => page.guideVisuals?.length) && typeof png !== 'function') throw new Error('A PNG renderer is required for guide specimens.')
  for (const page of output.pages) {
    const plate = guideSpecimenSvg(ctx, page.guideVisuals)
    if (!plate) continue
    const availableWidth = output.profile.paper.widthMm - output.profile.margins.leftMm - output.profile.margins.rightMm
    // Reserve room for the table and its references. The table adds a
    // header and several rows below the swatches on the colour sheet.
    const maxHeight = page.blocks.some(block => block.type === 'table') ? 72 : 88
    const widthMm = Math.min(availableWidth, maxHeight * plate.width / plate.height)
    const heightMm = widthMm * plate.height / plate.width
    page.blocks.splice(Math.min(page.blocks.length, page.blocks[1]?.style === 'subtitle' ? 2 : 1), 0, {
      type: 'figure', src: asData('image/png', await png(plate.svg, Math.min(2400, Math.round(widthMm / 25.4 * 220)))), widthMm, heightMm, alt: `${page.title} — generated brand specimens`
    })
  }
  return output
}

const powerpoint = async () => { const module = await import('pptxgenjs'); return module.default ?? module }
const newPresentation = async (title, author, width, height) => {
  const PptxGenJS = await powerpoint()
  const deck = new PptxGenJS()
  deck.defineLayout({ name: 'GUIDE', width, height })
  deck.layout = 'GUIDE'; deck.title = title; deck.author = author ?? 'Brandkit'; deck.subject = 'Brand guide'; deck.company = author ?? 'Brandkit'; deck.lang = 'en-CA'
  return deck
}

// Explicit SVG extensions make the same dual image available in both Node and the browser.
// PptxGenJS otherwise tries to create its own browser canvas fallback for an SVG.
const finishPresentation = async (deck, artwork = []) => {
  const result = bytes(await deck.write({ outputType: 'arraybuffer' }))
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import('fflate')
  const parts = unzipSync(result)
  let manifest = strFromU8(parts['[Content_Types].xml'])
  manifest = manifest.replace(/<Override\b[^>]*\/>/g, (entry) => {
    const path = /\bPartName="([^"]+)"/.exec(entry)?.[1]
    return /application\/vnd\.openxmlformats-officedocument\.presentationml\.slideMaster\+xml/.test(entry) && path && !ownPart(parts, path.slice(1)) ? '' : entry
  })
  if (artwork.length && !/Extension="svg"/.test(manifest)) manifest = manifest.replace('</Types>', '<Default Extension="svg" ContentType="image/svg+xml"/></Types>')
  for (const [index, art] of artwork.entries()) {
    const file = `guide-vector-${index + 1}.svg`
    parts[`ppt/media/${file}`] = strToU8(art.svg)
    const slidePath = `ppt/slides/slide${art.slide}.xml`
    const relPath = `ppt/slides/_rels/slide${art.slide}.xml.rels`
    let relationships = strFromU8(parts[relPath])
    const id = `rIdGuideSvg${index + 1}`
    relationships = relationships.replace('</Relationships>', `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${file}"/></Relationships>`)
    parts[relPath] = strToU8(relationships)
    let seen = 0
    const slide = strFromU8(parts[slidePath]).replace(/<a:blip\b([^>]*?)(?:\/>|>([\s\S]*?)<\/a:blip>)/g, (match, attributes, children = '') => {
      if (seen++ !== (art.imageIndex ?? 0)) return match
      return `<a:blip${attributes}>${children}<a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${id}"/></a:ext></a:extLst></a:blip>`
    })
    parts[slidePath] = strToU8(slide)
  }
  parts['[Content_Types].xml'] = strToU8(manifest)
  return zipSync(parts, { level: 6 })
}
const ownPart = (parts, key) => Object.prototype.hasOwnProperty.call(parts, key)

const wrapWords = (text, width, measure) => String(text).split('\n').flatMap((paragraph) => {
  const lines = []; let line = ''
  for (const word of paragraph.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && measure(next) > width) { lines.push(line); line = word } else line = next
  }
  lines.push(line)
  return lines
})

/** Native text, native editable tables, and separately editable graphic objects. */
export const guidePublicationPptx = async (ctx, publication, { png } = {}) => {
  if (typeof png !== 'function') throw new Error('A PNG renderer is required for PowerPoint guide specimens.')
  const deck = await newPresentation(publication.title, ctx.brand.name, 13.333333, 7.5)
  const profile = publication.profile
  const bodyFace = officeFont(ctx.brand, profile.typography.body.font)
  const headingFace = officeFont(ctx.brand, profile.typography.heading1.font)
  deck.theme = { headFontFace: headingFace.name, bodyFontFace: bodyFace.name, lang: 'en-CA' }
  const vectors = []
  let slideCount = 0
  const open = (title, continuation = false) => {
    const slide = deck.addSlide(); slideCount += 1
    slide.background = { color: hex(profile.colours.paper) }
    slide.addText(`${title}${continuation ? ' · continued' : ''}`, { x: 0.65, y: 0.48, w: 12, h: 0.65, fontFace: headingFace.name, fontSize: 27, bold: headingFace.bold, color: hex(profile.colours.ink), margin: 0, breakLine: false })
    slide.addShape('line', { x: 0.65, y: 1.25, w: 12, h: 0, line: { color: hex(profile.colours.line), width: 0.7 } })
    slide.addText(`${ctx.brand.name}  /  ${publication.edition ?? ''}`, { x: 0.65, y: 7.02, w: 11.5, h: 0.18, fontFace: bodyFace.name, fontSize: 8, color: hex(profile.colours.muted), margin: 0 })
    slide.addText(String(slideCount), { x: 12.25, y: 7.02, w: 0.4, h: 0.18, fontFace: bodyFace.name, fontSize: 8, align: 'right', color: hex(profile.colours.muted), margin: 0 })
    return slide
  }
  for (const page of publication.pages) {
    let slide = open(page.title)
    let y = 1.53
    const ensure = (height) => { if (y + height > 6.77) { slide = open(page.title, true); y = 1.53 } }
    for (const block of page.blocks) {
      if (block.type === 'heading' && block.text === page.title && block.level === 1) continue
      if (block.type === 'table') {
        const rows = [...(block.showHeaders === false ? [] : [block.headers ?? []]), ...block.rows]
        for (let index = 0; index < rows.length;) {
          const fit = Math.max(1, Math.floor((6.77 - y) / 0.55))
          if (fit < 2 && index + 1 < rows.length) { slide = open(page.title, true); y = 1.53; continue }
          const chunk = rows.slice(index, index + Math.min(fit, 7)).map((row) => row.map((value) => typeof value === 'object' ? String(value.text ?? '') : String(value)))
          const h = Math.min(chunk.length * 0.55, 5.1)
          slide.addTable(chunk, { x: 0.67, y, w: 11.95, h, rowH: 0.55, fontFace: bodyFace.name, fontSize: 13, color: hex(profile.colours.ink), fill: hex(profile.colours.paper), border: { type: 'solid', color: hex(profile.colours.line), pt: 0.5 }, margin: 0.08, autoPage: false, valign: 'mid' })
          y += h + 0.2; index += chunk.length
        }
        continue
      }
      const values = block.type === 'list' ? block.items.map((item, index) => `${block.ordered ? `${index + 1}.` : '•'} ${typeof item === 'object' ? item.text : item}`) : [block.text]
      for (const value of values.filter((value) => value != null)) {
        const heading = block.type === 'heading'
        const small = block.style === 'caption' || block.style === 'label'
        const size = heading ? 19 : small ? 11 : 15
        const leading = size * 1.3 / 72
        const key = heading ? profile.typography.heading1.font : profile.typography.body.font
        const measure = (text) => ctx.fonts?.has(key) ? ctx.fonts.width(text, key, size) : text.length * size * 0.53
        const lines = wrapWords(fill(ctx.brand, String(value)), 11.95 * 72, measure)
        while (lines.length) {
          ensure(leading + 0.15)
          const count = Math.max(1, Math.floor((6.77 - y - 0.12) / leading))
          const taken = lines.splice(0, count)
          const height = taken.length * leading
          slide.addText(taken.join('\n'), { x: 0.67, y, w: 11.95, h: height + 0.06, fontFace: heading ? headingFace.name : bodyFace.name, fontSize: size, bold: heading ? headingFace.bold : bodyFace.bold, italic: heading ? headingFace.italic : bodyFace.italic, color: hex(small ? profile.colours.muted : profile.colours.ink), margin: 0, breakLine: false, valign: 'top', lineSpacingMultiple: 1.3, paraSpaceAfterPt: 0 })
          y += height + 0.15
        }
      }
    }
    const plate = guideSpecimenSvg(ctx, page.guideVisuals)
    if (plate) {
      const visual = open(`${page.title} · specimens`)
      const scale = Math.min(11.95 / plate.width, 5.1 / plate.height)
      const w = plate.width * scale; const h = plate.height * scale
      visual.addImage({ data: asData('image/png', await png(plate.svg, 2200)), x: (13.333333 - w) / 2, y: 1.5 + (5.1 - h) / 2, w, h, altText: `${page.title} generated from brand elements` })
      vectors.push({ slide: slideCount, svg: plate.svg })
      visual.addNotes('Graphic specimens are regenerated from the active brand definition. Edit the guide master to change their underlying elements. Other guide slides contain native editable text and tables.')
    }
  }
  return finishPresentation(deck, vectors)
}

/** Returns bytes (DOCX/PPTX/PDF) or self-contained HTML. PDF follows the same Word document. */
export const guidePublicationFile = async (ctx, publication, format, { png, layout } = {}) => {
  if (format === 'pptx') return guidePublicationPptx(ctx, publication, { png })
  if (!['docx', 'pdf', 'html'].includes(format)) throw new Error(`Unsupported guide format ${format}.`)
  const withArtwork = await guidePublicationWithArtwork(ctx, publication, { png })
  if (format === 'html') return publicationPrintHtml(ctx, withArtwork, { png })
  const word = await publicationDocx(ctx, withArtwork, { png })
  if (format === 'docx') return word
  const write = layout ?? (await import('./layout-client.js')).layoutInWorker
  const pdf = await write(word, { title: publication.title, namedFonts: brandFaces(ctx) })
  return pdf.bytes ?? pdf
}

const validatePages = (pages) => {
  if (!Array.isArray(pages) || !pages.length) throw new Error('Choose at least one guide page.')
  for (const page of pages) {
    validateManualSvg(page.svg)
    if (page.unit !== 'pt' || !(page.width > 0 && page.height > 0 && page.width < 10000 && page.height < 10000)) throw new Error('Snapshot page sizes must be positive points.')
    if (/<text\b/i.test(page.svg)) throw new Error('Outline the source fonts before exporting exact page snapshots; otherwise another renderer may substitute them.')
  }
}

const snapshotDocx = async (pages, { png, title, author }) => {
  const { Document, Packer, Paragraph, ImageRun } = await import('docx')
  const sections = []
  for (const page of pages) {
    const image = new ImageRun({ type: 'svg', data: new TextEncoder().encode(page.svg), fallback: { type: 'png', data: await png(page.svg, Math.min(3000, Math.round(page.width / 72 * 180))) }, transformation: { width: page.width * 4 / 3, height: page.height * 4 / 3 }, altText: { title: page.title ?? page.id, description: 'Exact-layout page artwork. Edit the source template fields and regenerate; this is not native Word paragraph text.', name: page.id }, floating: { horizontalPosition: { relative: 'page', offset: 0 }, verticalPosition: { relative: 'page', offset: 0 }, allowOverlap: true, behindDocument: false, lockAnchor: true, wrap: { type: 'none' } } })
    sections.push({ properties: { type: 'nextPage', page: { size: { width: Math.round(page.width * 20), height: Math.round(page.height * 20) }, margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 } } }, children: [new Paragraph({ children: [image], spacing: { before: 0, after: 0, line: 1 } })] })
  }
  return bytes(await Packer.toArrayBuffer(new Document({ title, creator: author ?? 'Brandkit', description: 'Exact-layout SVG page snapshots with PNG fallbacks. Master fields remain editable in Brandkit; Office page artwork is not native text.', sections })))
}

/** One exact-size deck per page size; PowerPoint cannot give different sizes to individual slides. */
export const guideSnapshotFiles = async (pages, format, { png, title = 'Guide pages', author = 'Brandkit', pdf: writePdf } = {}) => {
  if (format === 'svg') {
    for (const page of pages) validateManualSvg(page.svg)
    return pages.map((page) => ({ name: `${slugify(page.id || page.title) || 'page'}.svg`, bytes: page.svg }))
  }
  validatePages(pages)
  const name = slugify(title) || 'guide-pages'
  if (format === 'html') {
    const css = pages.map((page, index) => `@page p${index}{size:${page.width}pt ${page.height}pt;margin:0}.p${index}{page:p${index};width:${page.width}pt;height:${page.height}pt}`).join('')
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><style>body{margin:0;background:#ddd}.page{margin:20px auto;background:#fff;break-after:page;overflow:hidden}.page svg{display:block;width:100%;height:100%}@media print{body{background:#fff}.page{margin:0}}${css}</style></head><body>${pages.map((page, index) => `<section class="page p${index}" aria-label="${escape(page.title ?? page.id)}">${page.svg.replace(/^<\?xml[^>]*>\s*/, '')}</section>`).join('')}</body></html>`
    return [{ name: `${name}.html`, bytes: html }]
  }
  if (format === 'pdf') {
    const renderer = writePdf ?? (await import('./render.js')).pdf
    return [{ name: `${name}.pdf`, bytes: await renderer(pages, { title, author, subject: 'Exact-layout reconstructed guide pages' }) }]
  }
  if (!['docx', 'pptx'].includes(format)) throw new Error(`Unsupported snapshot format ${format}.`)
  if (typeof png !== 'function') throw new Error('A PNG renderer is required for Office image fallbacks.')
  if (format === 'docx') return [{ name: `${name}.docx`, bytes: await snapshotDocx(pages, { png, title, author }) }]
  const groups = new Map()
  for (const page of pages) {
    const key = `${page.width}x${page.height}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(page)
  }
  const files = []
  for (const [size, group] of groups) {
    const deck = await newPresentation(title, author, group[0].width / 72, group[0].height / 72)
    const artwork = []
    for (const [index, page] of group.entries()) {
      const slide = deck.addSlide()
      slide.addImage({ data: asData('image/png', await png(page.svg, Math.min(3000, Math.round(page.width / 72 * 180)))), x: 0, y: 0, w: page.width / 72, h: page.height / 72, altText: page.title ?? page.id })
      slide.addNotes(`Source page ${page.id}. Exact-layout SVG artwork with a PNG fallback. Edit the master fields in Brandkit and regenerate; this is not native PowerPoint text.`)
      artwork.push({ slide: index + 1, svg: page.svg })
    }
    files.push({ name: `${name}${groups.size > 1 ? `-${size}pt` : ''}.pptx`, bytes: await finishPresentation(deck, artwork) })
  }
  if (groups.size > 1) files.push({ name: `${name}-page-order.json`, bytes: JSON.stringify({ format: 'brandkit-snapshot-page-order', version: 1, note: 'PowerPoint uses one slide size per file. Decks are grouped by source size; this list preserves the original selection order.', pages: pages.map((page) => ({ id: page.id, title: page.title, width: page.width, height: page.height, unit: 'pt', file: `${name}-${page.width}x${page.height}pt.pptx`, slide: groups.get(`${page.width}x${page.height}`).findIndex((entry) => entry === page) + 1 })) }, null, 2) })
  return files
}
