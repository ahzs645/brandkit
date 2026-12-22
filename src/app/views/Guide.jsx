import { useEffect, useMemo, useState } from 'react'
import { fill } from '../../engine/brand.js'
import { guidePages, guideSheets } from '../../engine/guide.js'
import { download, pdf, zip } from '../../export/render.js'
import { MenuButton } from '../../ui/MenuButton.jsx'
import { ManualLibrary } from '../../manuals/ManualLibrary.jsx'
import { ManualSources } from './Sources.jsx'
import { ConnectedManual } from './ConnectedManual.jsx'
import { guideTargets, pageConnections } from '../guide-components.js'
import { featuredPickup } from '../../mockups/province-fleet.js'
import { guideExamples } from '../guide-examples.js'
import { GuideLinks, GuideSpots } from './GuideLinks.jsx'
import { GuideBuilder } from './GuideBuilder.jsx'
import './guide-home.css'

const pdfPage = (svg, page) => ({ svg, width: page.width * 0.75, height: page.height * 0.75, unit: 'pt' })

/** The brand's own guide, generated now, read in the same viewer as the historical manuals. */
export const Guide = ({ brand, fonts, openManual, entries = [], openComponent, setup }) => {
  const ctx = useMemo(() => ({ brand, fonts }), [brand, fonts])
  const rendered = useMemo(() => {
    const pages = guidePages(ctx).map((page) => ({ ...page, svg: page.render() }))
    const sheets = guideSheets(ctx).map((page) => ({ ...page, svg: page.render() }))
    return { pages, sheets }
  }, [ctx])
  const targets = useMemo(() => guideTargets(brand, entries, guideExamples(brand,fonts,entries)), [brand, fonts, entries])
  const vehicleGuides = Array.from(targets.values()).filter(target => target.view === 'vehicles' && (target.design?.project || target.study === featuredPickup))
  const connect = (book,page) => pageConnections(brand,book.id,page,targets)
  const [busy, setBusy] = useState(null)
  const [problem, setProblem] = useState(null)
  const [connected, setConnected] = useState(() => new URLSearchParams(globalThis.location?.search).has('connected'))
  const [builder, setBuilder] = useState(() => new URLSearchParams(globalThis.location?.search).get('builder'))
  const hasConnectedManual = ['bc-hydro-1983', 'bc-province-1977'].includes(brand.id)
  const province = brand.id === 'bc-province-1977'
  const openConnected = () => {
    setConnected(true)
    const url = new URL(location.href)
    url.searchParams.set('connected', province ? 'gu-card' : 'card')
    history.replaceState(null, '', url)
    globalThis.scrollTo({ top: 0 })
  }
  const closeTools = () => {
    setConnected(false); setBuilder(null)
    const url = new URL(location.href)
    if (!url.searchParams.has('book')) url.searchParams.delete('page')
    for (const key of ['builder', 'connected', 'guide']) url.searchParams.delete(key)
    history.replaceState(null, '', url)
    globalThis.scrollTo({ top: 0 })
  }
  const showBuilder = (mode = 'adaptive') => {
    setBuilder(mode)
    setConnected(false)
    const url = new URL(location.href)
    url.searchParams.set('builder', mode)
    url.searchParams.delete('connected')
    history.replaceState(null, '', url)
    globalThis.scrollTo({ top: 0 })
  }

  // Object URLs are made and revoked in one effect (see useSvgUrl in ../ui.jsx for why).
  const [books, setBooks] = useState(null)
  useEffect(() => {
    const urls = []
    const toPage = (page, printed) => {
      const src = URL.createObjectURL(new Blob([page.svg], { type: 'image/svg+xml' }))
      urls.push(src)
      return { id: page.id, title: page.name ?? page.title, printed, width: page.width, height: page.height, src, sources: page.sources, elements: page.elements }
    }
    const out = []
    if (rendered.pages.length) out.push({ id: 'guide', title: fill(brand, brand.guide?.title ?? '{name} brand guide'), edition: `v${brand.displayVersion ?? brand.version}`, pages: rendered.pages.map((page) => toPage(page, String(page.number))) })
    if (rendered.sheets.length) out.push({ id: 'sheets', title: 'Logo sheets and overview', edition: `v${brand.displayVersion ?? brand.version}`, pages: rendered.sheets.map((page) => toPage(page, null)) })
    setBooks(out)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [rendered, brand])

  const run = async (label, task) => {
    setBusy(label); setProblem(null)
    try { await task() } catch (error) { setProblem(`The guide could not be downloaded: ${error.message}`) } finally { setBusy(null) }
  }
  const actions = (book) => {
    const pages = book.id === 'guide' ? rendered.pages : rendered.sheets
    const pdfFile = () => run('pdf', async () => {
      const file = await pdf(pages.map(page => pdfPage(page.svg, page)), { title: book.title, author: brand.name })
      download(file, `${brand.id}-${book.id === 'guide' ? 'brand-guide' : 'logo-sheets'}.pdf`)
    })
    const svgFiles = () => run('svg', async () => {
      const files = new Map(pages.map(page => [page.id + '.svg', new TextEncoder().encode(page.svg)]))
      download(await zip(files, book.id), `${brand.id}-${book.id}-svg.zip`)
    })
    return <>
      {rendered.pages.length > 0 && <button type="button" className="button button--quiet" onClick={() => showBuilder()}>Guide builder</button>}
      <MenuButton className="button" label={busy ? 'Preparing…' : 'Download'} disabled={Boolean(busy)}
        items={[{ label: 'PDF', hint: 'All pages in one document', onSelect: pdfFile }, { label: 'SVG pages', hint: 'Individual vector files in a ZIP', onSelect: svgFiles }]} />
      {hasConnectedManual && <button type="button" className="button button--quiet guide-home__diagrams" onClick={openConnected}>Connected diagrams</button>}
    </>
  }

  if (!books) return null
  if (builder) {
    const params = new URLSearchParams(location.search)
    return <div className="view"><GuideBuilder key={brand.id} brand={brand} fonts={fonts} initialMode={builder}
      initialSection={params.get('book') === 'guide' ? params.get('page') : null}
      initialBookId={params.get('guide')} initialPageId={params.get('page')} openManual={openManual} onClose={closeTools} /></div>
  }
  if (hasConnectedManual && connected) return <div className="view">
    <ConnectedManual onClose={closeTools} key={brand.id} brand={brand} fonts={fonts} openManual={openManual}
      openVehicle={entries.some(entry => entry.id === 'vehicles') ? openComponent : null} />
  </div>
  if (!books.length) return <div className="view"><p className="panel">This brand has no guide pages yet. {setup && <button type="button" className="link" onClick={setup}>Browse application guides in Setup</button>}</p></div>
  return (
    <div className="view guide-home">
      {!fonts && <p className="notice">Loading the brand’s fonts: until they arrive, the pages use stand-in type.</p>}
      {problem && <p className="notice notice--error" role="alert">{problem}</p>}
      <ManualLibrary key={`${brand.id}-${Boolean(fonts)}`} books={books} families={[{ id: 'brand', title: brand.name, books: books.map((book) => book.id) }]}
        heading="All guides" urlState={{ set: { view: 'guide' }, book: 'book', page: 'page' }}
        initialBook={books[0].id} bookActions={actions} label="Brand guide"
        pageActions={book => book.id === 'guide' && <button type="button" className="button guide-home__edit" aria-label="Edit this page in Guide builder" onClick={() => showBuilder('authored')}>Edit page</button>}
        pageOverlay={(book, page) => <GuideSpots page={page} spots={connect(book,page).spots} open={openComponent} />}
        pageAside={(book, page) => <>
          <GuideLinks links={connect(book,page).links} open={openComponent} />
          <ManualSources brand={brand} sources={page.sources} openManual={openManual} heading="This page sums up" />
        </>} />
      {setup && <section className="panel setup-quick">
        <div><h2>Application guides</h2><p className="muted">Open an example or manage its links to guide pages.</p></div>
        <button type="button" className="button button--quiet" onClick={setup}>Guides in Setup</button>
        {vehicleGuides.length > 0 && <div className="setup-quick__examples">
          <GuideLinks compact links={vehicleGuides} open={openComponent} />
        </div>}
      </section>}
    </div>
  )
}
