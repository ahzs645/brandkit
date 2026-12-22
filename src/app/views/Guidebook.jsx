import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { CHAPTERS, DEFAULT_GUIDEBOOK_LAYOUT, guideBook, guidebookFigures, guidebookLayouts, guidebookRecipe, guidebookSettingProblems, guidebookSnapshot, parseGuidebookRecipe } from '../../engine/guidebook/index.js'
import { guideSnapshotFiles } from '../../export/guide-templates.js'
import { download, rasterise, zip } from '../../export/render.js'
import { later } from '../../ui/draw-queue.js'
import { useEditPreviewDock } from '../../ui/EditPreviewDock.jsx'
import { MenuButton } from '../../ui/MenuButton.jsx'
import { useShared } from '../share.jsx'
import { Field, Segmented, Select, SvgImage } from '../ui.jsx'
import { LazyPage, useDrawn, useNear } from '../../ui/LazyPage.jsx'
import { useBookIssues } from './GuidebookPages.jsx'
import './guidebook.css'

const LAYOUTS = guidebookLayouts()
const FORMATS = [
  { id: 'pdf', label: 'PDF', hint: 'Every page in one vector document' },
  { id: 'pptx', label: 'PowerPoint', hint: 'Slides you can edit: text, shapes and theme' },
  { id: 'docx', label: 'Word', hint: 'One sheet a page, as artwork' },
  { id: 'html', label: 'Web page', hint: 'One file that opens in any browser' },
  { id: 'svg', label: 'SVG pages', hint: 'A ZIP with one vector file a page' }
]
const SWITCHES = [['contents', 'Contents page'], ['dividers', 'Chapter pages'], ['closing', 'Back page'], ['defaults', 'Sections with standard advice']]
const asText = (value) => (value == null ? '' : [value].flat().join('\n'))
const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key))

// The draft is kept in this browser until it is saved to the brand, so a reload loses nothing.
const draftKey = (brand) => `brandkit:guidebook:${brand.id}`
const readDraft = (brand) => {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(brand)))
    if (draft && !guidebookSettingProblems(draft).length && (!draft.layout || LAYOUTS.some((entry) => entry.id === draft.layout))) return draft
  } catch { /* No draft, or one from an older version. */ }
  return null
}

const readImage = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve({ href: reader.result, name: file.name })
  reader.onerror = () => reject(new Error(`${file.name} could not be read.`))
  reader.readAsDataURL(file)
})

/** Two pages of the brand's own book in a layout: enough to choose by. Planned once it is near. */
const LayoutCard = memo(({ ctx, cover, layout, selected, onSelect }) => {
  const [box, near] = useNear('200px')
  const plan = useCallback(() => {
    const book = guideBook(ctx, { ...cover, layout: layout.id, sections: {} })
    return [book.pages[0], book.pages.find((page) => page.section === 'palette') ?? book.pages.find((page) => page.kind === 'section')].filter(Boolean)
  }, [ctx, cover, layout])
  const pages = useDrawn(plan, near)
  return <button type="button" className="layout-card" aria-pressed={selected} onClick={() => onSelect(layout.id)}>
    <span ref={box} className="layout-card__pages">{pages ? pages.map((page) => <LazyPage key={page.id} page={page} alt="" />)
      : [0, 1].map((key) => <span key={key} className="book-page" style={{ aspectRatio: `${layout.width} / ${layout.height}` }} />)}</span>
    <strong>{layout.label}</strong>
    <span>{layout.description}</span>
  </button>
})

const SectionWords = ({ book, id, settings, change }) => {
  const own = settings.sections?.[id] ?? {}
  // What the section says when nothing is rewritten, shown as the placeholder.
  const shown = book.contents.flatMap((chapter) => chapter.sections).find((entry) => entry.id === id)
  const figures = guidebookFigures(id)
  const set = (key, value) => {
    const next = value === '' || value == null ? without(own, key) : { ...own, [key]: value }
    const sections = Object.keys(next).length ? { ...settings.sections, [id]: next } : without(settings.sections ?? {}, id)
    change({ sections })
  }
  return <div className="book-words">
    <Field label="Heading"><input type="text" maxLength={120} value={own.title ?? ''} placeholder={shown?.title} onChange={(event) => set('title', event.target.value)} /></Field>
    <Field label="Text" hint="One paragraph per line. Empty keeps the standard text."><textarea rows={4} value={asText(own.text)} onChange={(event) => set('text', event.target.value)} /></Field>
    <Field label="Small print"><textarea rows={2} value={asText(own.notes)} onChange={(event) => set('notes', event.target.value)} /></Field>
    {figures.length > 1 && <Field label="Drawing"><Select value={own.figure ?? ''} onChange={(value) => set('figure', value)} options={[{ value: '', label: 'As the layout sets it' }, ...figures.map((figure) => ({ value: figure.id, label: figure.label }))]} /></Field>}
    {Object.keys(own).length > 0 && <button type="button" className="button button--quiet button--small" onClick={() => change({ sections: without(settings.sections, id) })}>Use the standard words</button>}
  </div>
}

const SectionList = ({ book, settings, change, active, onOpen, onRules }) => {
  const status = Object.fromEntries(book.sections.map((entry) => [entry.id, entry]))
  // The order as it stands, every section included, so a move is always between neighbours.
  const order = book.sections.map((entry) => entry.id)
  const hidden = settings.hidden ?? []
  const toggle = (id) => change({ hidden: hidden.includes(id) ? hidden.filter((entry) => entry !== id) : [...hidden, id] })
  const move = (id, by) => {
    const near = order.filter((entry) => status[entry].chapter === status[id].chapter && status[entry].state !== 'empty')
    const other = near[near.indexOf(id) + by]
    if (!other) return
    const next = [...order]
    ;[next[order.indexOf(id)], next[order.indexOf(other)]] = [other, id]
    change({ order: next })
  }
  const chapters = [...new Set(order.map((id) => status[id].chapter))]
  const empty = book.sections.filter((entry) => entry.state === 'empty')
  return <>
    {chapters.map((chapter) => {
      const entries = order.map((id) => status[id]).filter((entry) => entry.chapter === chapter && entry.state !== 'empty')
      if (!entries.length) return null
      return <fieldset key={chapter} className="book-chapter">
        <legend>{CHAPTERS.find((entry) => entry.id === chapter).label}</legend>
        {entries.map((entry, index) => {
          // From the settings, not the book: the book is drawn a moment later, and a tick must not wait for it.
          const on = entry.state !== 'default-left-out' && !hidden.includes(entry.id)
          const open = active === entry.id && on
          return <div key={entry.id} className="book-section" data-open={open || undefined}>
            <div className="book-section__row">
              <label title={entry.state === 'default-left-out' ? 'Nothing written yet: turn on “Sections with standard advice” to show it' : undefined}>
                <input type="checkbox" checked={on} disabled={entry.state === 'default-left-out'} onChange={() => toggle(entry.id)} aria-label={`Include ${entry.label}`} />
              </label>
              <button type="button" className="book-section__name" aria-expanded={open} disabled={!on} onClick={() => onOpen(open ? null : entry.id)}>
                {entry.label}{!entry.given && on && <span className="book-section__note">standard</span>}
              </button>
              {open && <span className="book-section__moves">
                <button type="button" className="button button--quiet icon-button" aria-label={`Move ${entry.label} earlier`} disabled={index === 0} onClick={() => move(entry.id, -1)}>↑</button>
                <button type="button" className="button button--quiet icon-button" aria-label={`Move ${entry.label} later`} disabled={index === entries.length - 1} onClick={() => move(entry.id, 1)}>↓</button>
              </span>}
            </div>
            {open && <SectionWords book={book} id={entry.id} settings={settings} change={change} />}
          </div>
        })}
      </fieldset>
    })}
    {empty.length > 0 && <p className="muted book-empty">Nothing to show yet for {empty.map((entry) => entry.label.toLowerCase()).join(', ')}. {onRules && <button type="button" className="link" onClick={onRules}>Write them in Brand rules</button>}</p>}
  </>
}

/** The brand's whole guide, set in a layout of choice, with its sections, words and drawings to pick. */
export const Guidebook = ({ brand, fonts, onSave, onRules }) => {
  const shared = useShared()
  const [settings, setSettings] = useState(() => (!shared && readDraft(brand)) || brand.guidebook || {})
  const [images, setImages] = useState([])
  const [panel, setPanel] = useState('layout')
  const [view, setView] = useState('page')
  // `?page=` names the page that is open, so a link or a reload comes back to it.
  const [at, setAt] = useState(() => Math.max(0, (Number(/^p(\d+)$/.exec(new URLSearchParams(globalThis.location?.search).get('page') ?? '')?.[1]) || 1) - 1))
  const [active, setActive] = useState(null)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState(null)
  const recipeInput = useRef(null)
  const imageInput = useRef(null)
  const dock = useEditPreviewDock({ initial: 'preview', labels: { edit: 'Choose', preview: 'Read' }, label: 'Choose or read' })
  const ctx = useMemo(() => ({ brand, fonts, ...(images.length ? { images } : {}) }), [brand, fonts, images])
  // `brand.guidebook` is the starting point; from here on the settings are the whole choice.
  const plain = useMemo(() => ({ ...ctx, brand: without(brand, 'guidebook') }), [ctx, brand])
  const drawn = useDeferredValue(settings)
  const book = useMemo(() => guideBook(plain, drawn), [plain, drawn])
  const { issues, done } = useBookIssues(book, !shared)
  const page = book.pages[Math.min(at, book.pages.length - 1)]
  const svg = useMemo(() => page.render(), [page])
  // The pages either side are drawn while nothing else is going on, so turning is immediate.
  useEffect(() => {
    const undo = [at + 1, at - 1].map((index) => book.pages[index]).filter(Boolean).map((near) => later(() => near.render()))
    return () => undo.forEach((take) => take())
  }, [book, at])
  useEffect(() => {
    const url = new URL(globalThis.location.href)
    if (at > 0) url.searchParams.set('page', page.id)
    else url.searchParams.delete('page')
    if (url.href !== globalThis.location.href) globalThis.history.replaceState(null, '', url)
  }, [at, page.id])
  // What a layout's card shows of the settings; the rest leaves the cards as they are.
  const { title, edition, date } = drawn
  const cover = useMemo(() => Object.fromEntries(Object.entries({ title, edition, date }).filter(([, value]) => value != null)), [title, edition, date])
  const saved = JSON.stringify(brand.guidebook ?? {}) === JSON.stringify(settings)

  useEffect(() => {
    if (shared) return
    try { if (saved) localStorage.removeItem(draftKey(brand)); else localStorage.setItem(draftKey(brand), JSON.stringify(settings)) } catch { /* Kept for this visit only. */ }
  }, [settings, saved, brand, shared])

  const change = (next) => {
    setMessage(null)
    setSettings((now) => {
      const merged = { ...now, ...next }
      for (const key of ['title', 'edition', 'date']) if (!merged[key]) delete merged[key]
      for (const key of ['hidden', 'order']) if (!merged[key]?.length) delete merged[key]
      for (const [key] of SWITCHES) if (merged[key] !== false) delete merged[key]
      if (merged.sections && !Object.keys(merged.sections).length) delete merged.sections
      return merged
    })
  }
  const pick = useRef(null)
  pick.current = (id) => { change({ layout: id }); if (dock.compact) dock.show('preview') }
  const pickLayout = useCallback((id) => pick.current(id), [])
  const goTo = (next) => setAt(Math.max(0, Math.min(book.pages.length - 1, next)))
  const openSection = (id) => {
    setActive(id)
    const index = id ? book.pages.findIndex((entry) => entry.section === id) : -1
    if (index >= 0) { goTo(index); setView('page') }
  }
  const run = async (label, task) => {
    setBusy(label); setMessage(null)
    try { await task() } catch (error) { setMessage({ bad: true, text: error.message }) } finally { setBusy('') }
  }
  const name = `${brand.id}-guidebook`
  const save = (format, only) => run(format, async () => {
    if (format === 'pptx') {
      const { guidebookPptx } = await import('../../export/guidebook-pptx.js')
      const deck = await guidebookPptx(plain, settings, { png: rasterise, only: only && [only.id] })
      download(deck.bytes, only ? `${name}-${only.id}.pptx` : `${name}.pptx`)
      if (deck.notices.length) setMessage({ text: deck.notices.join(' ') })
      return
    }
    const pages = guidebookSnapshot(only ? { pages: [only] } : book)
    const files = await guideSnapshotFiles(pages, format, { png: rasterise, title: `${brand.name} ${book.title}`, author: brand.name })
    if (files.length === 1) return download(files[0].bytes, only ? `${name}-${only.id}.${format}` : `${name}.${format}`)
    download(await zip(new Map(files.map((file) => [file.name, typeof file.bytes === 'string' ? new TextEncoder().encode(file.bytes) : file.bytes])), name), `${name}-${format}.zip`)
  })
  const png = (only) => run('png', async () => download(await rasterise(only.render(), only.width * 2), `${name}-${only.id}.png`))
  const openRecipe = (file) => run('recipe', async () => {
    const next = parseGuidebookRecipe(await file.text())
    if (next.layout && !LAYOUTS.some((entry) => entry.id === next.layout)) throw new Error(`These settings use a layout this version does not have (${next.layout}).`)
    setSettings(next); setAt(0)
    setMessage({ text: 'Settings opened.' })
  })
  const layout = book.layout
  const turned = (event) => {
    if (event.target.closest('input, textarea')) return
    if (event.key === 'ArrowRight') goTo(at + 1)
    else if (event.key === 'ArrowLeft') goTo(at - 1)
    else return
    event.preventDefault()
  }

  const controls = !shared && <section className="panel guidebook__controls" aria-label="Guidebook settings" {...dock.panel('edit')}>
    <Segmented label="Settings" value={panel} onChange={setPanel} options={[{ value: 'layout', label: 'Layout' }, { value: 'sections', label: 'Sections' }, { value: 'cover', label: 'Cover & file' }]} />
    {panel === 'layout' && <>
      <p className="muted">Every layout takes every brand. The words and drawings stay; the page around them changes.</p>
      <div className="layout-cards">{LAYOUTS.map((entry) => <LayoutCard key={entry.id} ctx={plain} cover={cover} layout={entry} selected={entry.id === (settings.layout ?? DEFAULT_GUIDEBOOK_LAYOUT)} onSelect={pickLayout} />)}</div>
    </>}
    {panel === 'sections' && <>
      <p className="muted">Untick a section to leave it out. Open one to change its words or its drawing.</p>
      <SectionList book={book} settings={settings} change={change} active={active} onOpen={openSection} onRules={onRules} />
    </>}
    {panel === 'cover' && <div className="book-words">
      <Field label="Title"><input type="text" maxLength={120} value={settings.title ?? ''} placeholder="Brand guidelines" onChange={(event) => change({ title: event.target.value })} /></Field>
      <Field label="Edition"><input type="text" maxLength={80} value={settings.edition ?? ''} placeholder={book.settings.edition ?? `Version ${brand.displayVersion ?? brand.version ?? '1.0'}`} onChange={(event) => change({ edition: event.target.value })} /></Field>
      <Field label="Date"><input type="text" maxLength={80} value={settings.date ?? ''} placeholder="Not shown" onChange={(event) => change({ date: event.target.value })} /></Field>
      <fieldset className="book-switches"><legend className="field__label">Include</legend>
        {SWITCHES.map(([key, label]) => <label key={key}><input type="checkbox" checked={settings[key] !== false} onChange={(event) => change({ [key]: event.target.checked })} />{label}</label>)}
      </fieldset>
      <div className="field">
        <span className="field__label">Photographs</span>
        <div className="row book-row">
          <button type="button" className="button button--quiet" onClick={() => imageInput.current.click()}>Add photographs…</button>
          {images.length > 0 && <button type="button" className="button button--quiet" onClick={() => setImages([])}>Remove {images.length}</button>}
        </div>
        <span className="field__hint">Used wherever the layout shows a picture, for this visit. They stay in this browser.</span>
        <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(event) => { const files = [...event.target.files]; event.target.value = ''; run('images', async () => setImages(await Promise.all(files.map(readImage)))) }} />
      </div>
      <div className="field">
        <span className="field__label">Reuse these settings</span>
        <div className="row book-row">
          <button type="button" className="button button--quiet" onClick={() => download(JSON.stringify(guidebookRecipe(settings, brand), null, 2), `${name}-settings.json`)}>Save settings</button>
          <button type="button" className="button button--quiet" onClick={() => recipeInput.current.click()}>Open settings…</button>
        </div>
        <span className="field__hint">Layout, order and words in a small file, to use on another brand.</span>
        <input ref={recipeInput} type="file" accept="application/json,.json" hidden onChange={(event) => { const [file] = event.target.files; event.target.value = ''; if (file) openRecipe(file) }} />
      </div>
    </div>}
    <div className="guidebook__save" data-changed={saved ? undefined : ''}>
      <span role="status">{saved ? (brand.guidebook ? 'Saved with the brand.' : 'Standard settings.') : 'Kept as a draft in this browser.'}</span>
      <div className="row book-row">
        {!saved && <button type="button" className="button button--quiet" onClick={() => { setSettings(brand.guidebook ?? {}); setActive(null) }}>Undo changes</button>}
        {onSave && <button type="button" className="button" disabled={saved} onClick={() => run('save', async () => onSave(Object.keys(settings).length ? { ...brand, guidebook: settings } : without(brand, 'guidebook')))}>Save to brand</button>}
      </div>
    </div>
  </section>

  return <div ref={dock.ref} className={`guidebook ${shared ? 'guidebook--shared' : dock.className}`}>
    {controls}
    <section className="panel guidebook__reader" aria-label="Guidebook pages" {...(shared ? {} : dock.panel('preview'))} onKeyDown={turned}>
      <div className="guidebook__bar">
        <div className="guidebook__title"><strong>{book.title}</strong><span className="muted">{layout.label}, {book.pages.length} pages</span></div>
        <Segmented label="View" value={view} onChange={setView} options={[{ value: 'page', label: 'Page' }, { value: 'all', label: 'All pages' }]} />
        <MenuButton className="button" label={busy ? 'Preparing…' : 'Download'} disabled={Boolean(busy) || !fonts} items={[
          { heading: 'Whole guidebook' }, ...FORMATS.map((format) => ({ label: format.label, hint: format.hint, onSelect: () => save(format.id) })),
          { heading: 'This page' }, { label: 'PNG image', onSelect: () => png(page) }, { label: 'SVG drawing', onSelect: () => save('svg', page) }, { label: 'One-page PDF', onSelect: () => save('pdf', page) }, { label: 'One slide', onSelect: () => save('pptx', page) }
        ]} />
      </div>
      {message && <p className={`notice${message.bad ? ' notice--error' : ''}`} role={message.bad ? 'alert' : 'status'}>{message.text}</p>}
      {!shared && done && issues.length > 0 && <details className="notice"><summary>{issues.length === 1 ? 'One thing' : `${issues.length} things`} to check in the text</summary>
        <ul>{issues.slice(0, 20).map((issue) => <li key={issue.page + issue.message}><button type="button" className="link" onClick={() => { goTo(book.pages.findIndex((entry) => entry.id === issue.page)); setView('page') }}>{issue.title}</button>: {issue.message}</li>)}</ul></details>}
      {view === 'page' ? <>
        <div className="guidebook__stage" tabIndex={0} role="group" aria-label="Page. Use the left and right arrow keys to turn it" style={{ aspectRatio: `${page.width} / ${page.height}`, '--ratio': page.width / page.height }}><SvgImage svg={svg} alt={`${page.title}, page ${at + 1}`} /></div>
        <div className="guidebook__turn">
          <button type="button" className="button button--quiet" disabled={at <= 0} onClick={() => goTo(at - 1)} aria-label="Previous page">←<span> Previous</span></button>
          <Select aria-label="Go to page" value={String(Math.min(at, book.pages.length - 1))} onChange={(value) => goTo(Number(value))} options={book.pages.map((entry, index) => ({ value: String(index), label: `${index + 1}. ${entry.title}` }))} />
          <button type="button" className="button button--quiet" disabled={at >= book.pages.length - 1} onClick={() => goTo(at + 1)} aria-label="Next page"><span>Next </span>→</button>
        </div>
      </> : <div className="guidebook__all">{book.pages.map((entry, index) => <button key={entry.id} type="button" aria-current={index === at ? 'page' : undefined} onClick={() => { goTo(index); setView('page') }}>
        <LazyPage page={entry} alt="" /><span>{index + 1}. {entry.title}</span>
      </button>)}</div>}
    </section>
    {!shared && dock.bar}
  </div>
}
