import { useMemo, useState } from 'react'
import { download, pdf, zip } from '../../export/render.js'
import { MenuButton } from '../../ui/MenuButton.jsx'
import { ManualLibrary } from '../../manuals/ManualLibrary.jsx'
import { ManualSources } from './Sources.jsx'
import { guideTargets, pageConnections } from '../guide-components.js'
import { featuredPickup } from '../../mockups/province-fleet.js'
import { guideExamples } from '../guide-examples.js'
import { GuideLinks, GuideSpots } from './GuideLinks.jsx'
import './guide-home.css'

const PLACE = { set: { view: 'guide' }, book: 'book', page: 'page' }
const pdfPage = (svg, page) => ({ svg, width: page.width * 0.75, height: page.height * 0.75, unit: 'pt' })

/** One of the brand's own books (its guide, or its logo sheets), in the viewer the historical manuals use. */
export const GuidePages = ({ book, brand, fonts, openManual, entries = [], openComponent, setup, onBuild, onConnected }) => {
  const targets = useMemo(() => guideTargets(brand, entries, guideExamples(brand,fonts,entries)), [brand, fonts, entries])
  const vehicleGuides = Array.from(targets.values()).filter(target => target.view === 'vehicles' && (target.design?.project || target.study === featuredPickup))
  const connect = (book,page) => pageConnections(brand,book.id,page,targets)
  const books = useMemo(() => [book], [book])
  const [busy, setBusy] = useState(null)
  const [problem, setProblem] = useState(null)

  const run = async (label, task) => {
    setBusy(label); setProblem(null)
    try { await task() } catch (error) { setProblem(`The guide could not be downloaded: ${error.message}`) } finally { setBusy(null) }
  }
  const actions = () => {
    const pdfFile = () => run('pdf', async () => {
      const file = await pdf(book.pages.map((page) => pdfPage(page.render(), page)), { title: book.title, author: brand.name })
      download(file, `${brand.id}-${book.id === 'guide' ? 'brand-guide' : 'logo-sheets'}.pdf`)
    })
    const svgFiles = () => run('svg', async () => {
      const files = new Map(book.pages.map((page) => [page.id + '.svg', new TextEncoder().encode(page.render())]))
      download(await zip(files, book.id), `${brand.id}-${book.id}-svg.zip`)
    })
    return <>
      {onBuild && <button type="button" className="button button--quiet" onClick={() => onBuild('adaptive')}>Guide builder</button>}
      <MenuButton className="button" label={busy ? 'Preparing…' : 'Download'} disabled={Boolean(busy)}
        items={[{ label: 'PDF', hint: 'All pages in one document', onSelect: pdfFile }, { label: 'SVG pages', hint: 'Individual vector files in a ZIP', onSelect: svgFiles }]} />
      {onConnected && <button type="button" className="button button--quiet guide-home__diagrams" onClick={onConnected}>Connected diagrams</button>}
    </>
  }

  return (
    <div className="guide-home">
      {problem && <p className="notice notice--error" role="alert">{problem}</p>}
      <ManualLibrary books={books} urlState={PLACE} bookActions={actions} label={book.label}
        pageActions={() => onBuild && <button type="button" className="button guide-home__edit" aria-label="Edit this page in Guide builder" onClick={() => onBuild('authored')}>Edit page</button>}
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
