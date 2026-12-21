import { reportDocx } from './report.js'
import { layoutPdf } from '../export/node.js'
import { writeHtml } from 'document-kit/html'

/**
 * Resolve printed contents against the actual Word layout. A caller can supply a
 * page indexer for its own headings, dividers and other non-textual targets.
 * Allow the contents itself to grow, but refuse to publish unstable references.
 */
export async function renderReport(ctx, source, { indexPages, lang = 'en' } = {}) {
  if (indexPages && typeof source !== 'function') throw new Error('Measured contents require a source function')
  let pages = {}
  for (let pass = 0; pass < 5; pass++) {
    const spec = typeof source === 'function' ? source(pages) : source
    const { document, faces, bytes } = await reportDocx(ctx, spec)
    const pdf = await layoutPdf(bytes, { ctx, title: spec.metadata?.title })
    if (indexPages) {
      const next = indexPages(pdf.pageText)
      if (!Object.keys(next).length || Object.values(next).some(n => !Number.isInteger(n) || n < 1 || n > pdf.pageCount))
        throw new Error('Report contents have invalid page numbers')
      if (JSON.stringify(next) !== JSON.stringify(pages)) {
        pages = next
        continue
      }
    }
    const html = writeHtml(document, { fonts: faces, lang })
    return { docx: bytes, pdf: pdf.bytes, html, pages, pageCount: pdf.pageCount, notices: pdf.notices }
  }
  throw new Error('Report contents did not stabilize in five passes')
}
