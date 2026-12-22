import { lazy, startTransition, Suspense, useEffect, useMemo, useState } from 'react'
import { fill } from '../../engine/brand.js'
import { guidePages, guideSheets } from '../../engine/guide.js'
import { workspaceEnabled } from '../sections.js'
import { later } from '../../ui/draw-queue.js'
import { Loading } from '../../ui/Loading.jsx'
import { useShared } from '../share.jsx'
import { Segmented } from '../ui.jsx'
import { GuidePages } from './GuidePages.jsx'

const loadGuidebook = () => import('./Guidebook.jsx').then((module) => ({ default: module.Guidebook }))
const Guidebook = lazy(loadGuidebook)
const GuideBuilder = lazy(() => import('./GuideBuilder.jsx').then((module) => ({ default: module.GuideBuilder })))
const ConnectedManual = lazy(() => import('./ConnectedManual.jsx').then((module) => ({ default: module.ConnectedManual })))

const HINTS = {
  guide: 'The pages this brand designed for itself.',
  sheets: 'Every logo on its grounds, and the brand on one page.',
  guidebook: 'The whole guide written out, in the layout you choose.'
}

const params = () => new URLSearchParams(globalThis.location?.search)
const address = (changes) => {
  const url = new URL(globalThis.location.href)
  for (const [key, value] of Object.entries(changes)) {
    if (value == null) url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  }
  globalThis.history.replaceState(null, '', url)
}

// A page is drawn the first time it is looked at, and kept.
const drawnOnce = (page) => {
  let svg = null
  return { ...page, render: () => (svg ??= page.render()) }
}

/**
 * Everything there is to read about the brand, in one place: the guide it designed itself, its logo
 * sheets, and the guidebook, which sets the whole guide in a layout of choice. `?book=` names the
 * one that is open and `?page=` the page.
 */
export const Guide = ({ brand, fonts, openManual, entries = [], openComponent, setup, onSave, onRules }) => {
  const shared = useShared()
  // Nothing is drawn before the fonts are here: a page in stand-in type would only be drawn again.
  const books = useMemo(() => {
    if (!workspaceEnabled(brand, 'guide', shared)) return []
    const ctx = { brand, fonts }
    const edition = `v${brand.displayVersion ?? brand.version}`
    const page = (entry, printed) => drawnOnce({
      id: entry.id, title: entry.name ?? entry.title, printed, width: entry.width, height: entry.height,
      sources: entry.sources, elements: entry.elements, render: entry.render
    })
    return [
      { id: 'guide', label: 'Brand guide', title: fill(brand, brand.guide?.title ?? '{name} brand guide'), edition, pages: guidePages(ctx).map((entry) => page(entry, String(entry.number))) },
      { id: 'sheets', label: 'Logo sheets', title: 'Logo sheets and overview', edition, pages: guideSheets(ctx).map((entry) => page(entry, null)) }
    ].filter((book) => book.pages.length)
  }, [brand, fonts, shared])
  const choices = [
    ...books.map(({ id, label }) => ({ value: id, label, title: HINTS[id] })),
    ...(!shared || brand.guidebook ? [{ value: 'guidebook', label: 'Guidebook', title: HINTS.guidebook }] : [])
  ]
  const [asked, setAsked] = useState(() => params().get('book'))
  const open = choices.some((choice) => choice.value === asked) ? asked : choices[0]?.value
  const book = books.find((entry) => entry.id === open)
  const choose = (next) => {
    address({ view: 'guide', book: next, page: null })
    startTransition(() => setAsked(next))
  }
  useEffect(() => later(loadGuidebook), [])

  // The builder and the connected diagrams take the whole section, and lead back to the page they
  // were opened from.
  const [connected, setConnected] = useState(() => params().has('connected'))
  const [builder, setBuilder] = useState(() => params().get('builder'))
  const connects = ['bc-hydro-1983', 'bc-province-1977'].includes(brand.id)
  const show = (tool, mode) => {
    address({ builder: tool === 'builder' ? mode : null, connected: tool === 'connected' ? mode : null })
    startTransition(() => { setBuilder(tool === 'builder' ? mode : null); setConnected(tool === 'connected') })
    globalThis.scrollTo({ top: 0 })
  }
  const closeTools = () => {
    address({ builder: null, connected: null, guide: null, ...(params().has('book') ? {} : { page: null }) })
    startTransition(() => { setConnected(false); setBuilder(null) })
    globalThis.scrollTo({ top: 0 })
  }

  if (builder) {
    const at = params()
    return <div className="view"><Suspense fallback={<Loading label="Opening Guide builder…" />}>
      <GuideBuilder key={brand.id} brand={brand} fonts={fonts} initialMode={builder}
        initialSection={at.get('book') === 'guide' ? at.get('page') : null}
        initialBookId={at.get('guide')} initialPageId={at.get('page')} openManual={openManual} onClose={closeTools} />
    </Suspense></div>
  }
  if (connects && connected) return <div className="view"><Suspense fallback={<Loading label="Opening the connected diagrams…" />}>
    <ConnectedManual onClose={closeTools} key={brand.id} brand={brand} fonts={fonts} openManual={openManual}
      openVehicle={entries.some((entry) => entry.id === 'vehicles') ? openComponent : null} />
  </Suspense></div>
  if (!open) return <div className="view"><p className="panel">This brand has no guide pages yet. {setup && <button type="button" className="link" onClick={setup}>Browse application guides in Setup</button>}</p></div>
  return <div className="view guide">
    {choices.length > 1 && <div className="section-switch guide__books">
      <Segmented label="Which guide" value={open} onChange={choose} options={choices} />
      <p className="muted">{HINTS[open]}</p>
    </div>}
    {!fonts ? <Loading shape="pages" label="Loading the brand’s fonts…" className="panel" /> : book
      ? <GuidePages key={book.id} book={book} brand={brand} fonts={fonts} openManual={openManual} entries={entries} openComponent={openComponent} setup={setup}
        onBuild={book.id === 'guide' ? (mode) => show('builder', mode) : null}
        onConnected={connects ? () => show('connected', brand.id === 'bc-province-1977' ? 'gu-card' : 'card') : null} />
      : <Suspense fallback={<Loading label="Opening the guidebook…" />}>
        <Guidebook brand={brand} fonts={fonts} onSave={onSave} onRules={onRules} />
      </Suspense>}
  </div>
}
