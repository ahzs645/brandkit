// Shared report authoring surface. Each part chooses its own page master.
// All assets are caller-supplied bytes, and all content stays in the document model.
import { fitReportTables, reportSections, toComplete, walkDocument } from 'document-kit'
import { writeDocx } from 'document-kit/docx'
import { consumerProfile } from '../engine/consumer.js'
import { documentProfile } from '../engine/documentation.js'
import { tableLook } from '../export/table-styles.js'
import { applyTableLook } from '../export/table-look.js'
import { brandTheme, usedFaces } from './index.js'

function validate(document) {
  const missing = toComplete(document)
  if (missing.length) throw new Error('Incomplete report: ' + missing.map(item => item.what).join(', '))
  const marks = new Set()
  for (const {block} of walkDocument(document)) {
    if (!block.bookmark) continue
    if (marks.has(block.bookmark)) throw new Error('Duplicate report bookmark: ' + block.bookmark)
    marks.add(block.bookmark)
  }
  function visit(value) {
    if (typeof value === 'string' && /\{\{[^{}]+\}\}/.test(value)) throw new Error('Unresolved report placeholder')
    if (!value || typeof value !== 'object' || ArrayBuffer.isView(value)) return
    if (typeof value.link === 'string' && value.link.startsWith('#') && !marks.has(value.link.slice(1)))
      throw new Error('Unknown report link: ' + value.link)
    Object.values(value).forEach(visit)
  }
  visit(document.sections)
}

export function reportDocument(ctx, { masters, parts, metadata, theme = {}, tableOptions = {} }) {
  if (!parts?.length) throw new Error('Expected report parts')
  const print = documentProfile(ctx.brand)
  const look = tableLook(print, ctx.brand)
  // Own the cells we style, including repeated instances of a master.
  const sections = reportSections(masters, parts).map(section => structuredClone(section))
  const base = brandTheme(ctx, consumerProfile(ctx))
  const document = fitReportTables({ metadata, theme:{...base, ...theme}, sections }, {
    ...tableOptions,
    measure: (value, size, header) => ctx.fonts.width(header ? value.toUpperCase() : value, 'body', size)
  })
  for (const section of document.sections) {
    for (const blocks of [section.body, section.header, section.footer, section.firstPage?.header, section.firstPage?.footer])
      applyTableLook(blocks, look, print.typography.table)
  }
  validate(document)
  return document
}

export async function reportDocx(ctx, source) {
  const document = reportDocument(ctx, source)
  const faces = usedFaces(ctx, document)
  const bytes = await writeDocx(document, { embedFonts: faces })
  return { document, faces, bytes }
}
