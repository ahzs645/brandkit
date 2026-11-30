import { useEffect, useMemo, useState } from 'react'
import { fill } from '../../engine/brand.js'
import { guidePages, guideSheets } from '../../engine/guide.js'
import { download, pdf, zip } from '../../export/render.js'
import { ManualLibrary } from '../../manuals/ManualLibrary.jsx'
import { ManualSources } from './Sources.jsx'
import { ConnectedManual } from './ConnectedManual.jsx'
import { GuideBuilder } from './GuideBuilder.jsx'

const pdfPage = (svg, page) => ({ svg, width: page.width * 0.75, height: page.height * 0.75, unit: 'pt' })

/** The brand's own guide, generated now, read in the same viewer as the historical manuals. */
export const Guide = ({ brand, fonts, openManual }) => {
  const ctx = useMemo(() => ({ brand, fonts }), [brand, fonts])
  const rendered = useMemo(() => {
    const pages = guidePages(ctx).map((page) => ({ ...page, svg: page.render() }))
    const sheets = guideSheets(ctx).map((page) => ({ ...page, svg: page.render() }))
    return { pages, sheets }
  }, [ctx])
  const [busy, setBusy] = useState(null)
  const [connected, setConnected] = useState(() => new URLSearchParams(globalThis.location?.search).has('connected'))
  const [builder, setBuilder] = useState(() => new URLSearchParams(globalThis.location?.search).get('builder'))
  const hasConnectedManual = ['bc-hydro-1983', 'bc-province-1977'].includes(brand.id)
  const province = brand.id === 'bc-province-1977'
  const closeTools = () => {
    setConnected(false); setBuilder(null)
    const url = new URL(location.href)
    for (const key of ['builder', 'connected', 'guide', 'page']) url.searchParams.delete(key)
    history.replaceState(null, '', url)
  }
  const showBuilder = () => {
    setBuilder('adaptive'); setConnected(false)
    const url = new URL(location.href); url.searchParams.set('builder', 'adaptive'); url.searchParams.delete('connected'); history.replaceState(null, '', url)
  }

  // Object URLs are made and revoked in one effect (see useSvgUrl in ../ui.jsx for why).
  const [books, setBooks] = useState(null)
  useEffect(() => {
    const urls = []
    const toPage = (page, printed) => {
      const src = URL.createObjectURL(new Blob([page.svg], { type: 'image/svg+xml' }))
      urls.push(src)
      return { id: page.id, title: page.name ?? page.title, printed, width: page.width, height: page.height, src, sources: page.sources }
    }
    const out = []
    if (rendered.pages.length) out.push({ id: 'guide', title: fill(brand, brand.guide?.title ?? '{name} brand guide'), edition: `v${brand.displayVersion ?? brand.version}`, pages: rendered.pages.map((page) => toPage(page, String(page.number))) })
    if (rendered.sheets.length) out.push({ id: 'sheets', title: 'Logo sheets and overview', edition: `v${brand.displayVersion ?? brand.version}`, pages: rendered.sheets.map((page) => toPage(page, null)) })
    setBooks(out)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [rendered, brand])

  const run = async (label, task) => { setBusy(label); try { await task() } finally { setBusy(null) } }
  const actions = (book) => {
    const pages = book.id === 'guide' ? rendered.pages : rendered.sheets
    return (
      <>
        <button type="button" className="button" disabled={Boolean(busy)} onClick={() => run('pdf', async () => download(await pdf(pages.map((page) => pdfPage(page.svg, page)), { title: book.title, author: brand.name }), `${brand.id}-${book.id === 'guide' ? 'brand-guide' : 'logo-sheets'}.pdf`))}>{busy === 'pdf' ? 'Making the PDF…' : '↓ PDF'}</button>
        <button type="button" className="button button--quiet" disabled={Boolean(busy)} onClick={() => run('svg', async () => download(await zip(new Map(pages.map((page) => [`${page.id}.svg`, new TextEncoder().encode(page.svg)])), book.id), `${brand.id}-${book.id}-svg.zip`))}>↓ SVG pages</button>
      </>
    )
  }

  if (!books) return null
  if (builder) return <div className="view"><GuideBuilder key={brand.id} brand={brand} fonts={fonts} initialMode={builder} initialBookId={new URLSearchParams(location.search).get('guide')} initialPageId={new URLSearchParams(location.search).get('page')} openManual={openManual} onClose={closeTools} /></div>
  if (hasConnectedManual && connected) return <div className="view"><p><button type="button" className="button button--quiet" onClick={closeTools}>← Brand guide</button></p><ConnectedManual key={brand.id} brand={brand} fonts={fonts} openManual={openManual} /></div>
  if (!books.length) return <div className="view"><p className="panel">This brand has no guide pages defined. Add a <code>guide</code> section to its brand.json.</p></div>
  return (
    <div className="view">
      <section className="panel cm-page-entry"><div><strong>Turn this guide into a reusable template</strong><p>Choose a document layout, edit the original guide fields, or reuse historical manual pages. Export to Word, PowerPoint, PDF, HTML or SVG.</p></div><button type="button" className="button" onClick={showBuilder}>Generate a guide</button></section>
      {hasConnectedManual && <section className="panel cm-page-entry"><div><strong>Source diagrams with live measurements</strong><p>{province ? 'Inspect the Province’s 113 application templates, edit their actual elements, and compare against the supplied template geometry.' : 'Inspect the four Hydro manual examples, edit their actual elements, and compare them with the original scan.'}</p></div><button type="button" className="button" onClick={() => { setConnected(true); const url = new URL(location.href); url.searchParams.set('connected', province ? 'gu-card' : 'card'); history.replaceState(null, '', url) }}>Inspect connected diagrams</button></section>}
      {!fonts && <p className="notice">Loading the brand’s fonts: until they arrive, the pages use stand-in type.</p>}
      <ManualLibrary key={`${brand.id}-${Boolean(fonts)}`} books={books} families={[{ id: 'brand', title: brand.name, books: books.map((book) => book.id) }]}
        heading="Brand guide" urlState={{ set: { view: 'guide' }, book: 'book', page: 'page' }}
        initialBook="guide" bookActions={actions} label="Brand guide"
        pageAside={(book, page) => <ManualSources brand={brand} sources={page.sources} openManual={openManual} heading="This page sums up" />} />
    </div>
  )
}
