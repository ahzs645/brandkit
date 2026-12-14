import { Select } from '../../ui/Select.jsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AUTHORED_GUIDE_TEMPLATES, GUIDE_LAYOUT_PRESETS, authoredGuideTemplate, buildGuidePublication, createGuideTemplate, guideRecipe, guideTemplateChoices, parseGuideRecipe, parseGuideTemplate, renderGuideTemplate } from '../../engine/guide-templates.js'
import { captureManualTemplate, loadManualTemplateFonts, manualTemplateBooks, manualTemplateOverlay, parseManualTemplate, renderManualTemplate } from '../../engine/manual-templates.js'
import { guidePublicationFile, guideSnapshotFiles } from '../../export/guide-templates.js'
import { slugify } from '../../engine/format.js'
import { download, rasterise, zip } from '../../export/render.js'
import { useEditPreviewDock } from '../../ui/EditPreviewDock.jsx'
import { PdfPages } from '../../ui/PdfPages.jsx'
import { documentSnapshot, pdfFor, wordFor } from '../../export/document-pdf.js'
import { brandFaces } from '../../export/brand-faces.js'
import './guide-tools.css'
import './guide-builder.css'

const MODES = [
  { id: 'adaptive', title: 'New document', description: 'Create a document or slides with editable text.' },
  { id: 'authored', title: 'Original guide layout', description: 'Keep the original layout and edit its fields.' },
  { id: 'manual', title: 'Manual pages', description: 'Edit pages from the historical manuals.' }
]
const FORMATS = [['pdf', 'PDF'], ['docx', 'Word'], ['pptx', 'PowerPoint'], ['html', 'Print HTML'], ['svg', 'SVG pages']]
const attempt = task => { try { return { value: task() } } catch (error) { return { error: error.message } } }
const toggle = (values, id) => values.includes(id) ? values.filter(value => value !== id) : [...values, id]
const checkOrder = (entries, values) => entries.filter(entry => values.includes(entry.id)).map(entry => entry.id)
const jsonDownload = (value, name) => download(JSON.stringify(value, null, 2), name, 'application/json')
const svgUrl = svg => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
const useTask = () => {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const run = async (name, task) => { setBusy(name); setError(''); setMessage(''); try { await task(); setMessage(`${name} complete.`) } catch (error) { setError(error.message) } finally { setBusy('') } }
  return { busy, error, message, run, setError }
}
const TaskStatus = ({ busy, error, message }) => <>{busy && <p role="status" className="gb-notice">{busy}…</p>}{error && <p role="alert" className="gb-error">{error}</p>}{!busy && message && <p role="status" className="gb-muted">{message}</p>}</>
const SelectPages = ({ entries, values, onChange, label = 'Include pages' }) => <fieldset className="gb-checklist"><legend>{label}</legend><div className="gb-small-actions"><button className="button button--quiet button--small" type="button" onClick={() => onChange(entries.map(entry => entry.id))}>Select all</button><button className="button button--quiet button--small" type="button" onClick={() => onChange([])}>Clear</button></div>{entries.map(entry => <label key={entry.id}><input type="checkbox" checked={values.includes(entry.id)} onChange={() => onChange(checkOrder(entries, toggle(values, entry.id)))} /><span>{entry.label ?? entry.title ?? entry.id}</span></label>)}</fieldset>
const ExportButtons = ({ busy, disabled, onExport, adaptive }) => <div className="gb-export" aria-label="Export guide">{FORMATS.filter(([format]) => !adaptive || format !== 'svg').map(([format, label]) => <button className={format === 'pdf' ? 'button' : 'button button--quiet'} type="button" key={format} disabled={Boolean(busy || disabled)} onClick={() => onExport(format)}>{label}</button>)}</div>
const deliverFiles = async (files, name) => {
  if (files.length === 1) download(files[0].bytes, files[0].name)
  else download(await zip(new Map(files.map(file => [file.name, typeof file.bytes === 'string' ? new TextEncoder().encode(file.bytes) : file.bytes]))), `${slugify(name)}.zip`)
}
const FileInput = ({ onLoad, inputRef }) => <input hidden ref={inputRef} type="file" accept=".json,application/json" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onLoad(file) }} />
const readJson = async file => { if (file.size > 120_000_000) throw new Error('Choose a template JSON smaller than 120 MB.'); return JSON.parse(await file.text()) }

const AdaptiveGuide = ({ ctx }) => {
  const dock = useEditPreviewDock({ label: 'Guide settings or preview', labels: { preview: 'Preview & export' } })
  const initial = useMemo(() => attempt(() => guideRecipe(ctx.brand).options), [ctx.brand])
  const [options, setOptions] = useState(initial.value ?? {})
  const upload = useRef(null)
  const task = useTask()
  const result = useMemo(() => attempt(() => buildGuidePublication(ctx, options)), [ctx, options])
  const sections = (ctx.brand.guide?.pages ?? []).map((page, index) => ({ id: `guide-${String(index + 1).padStart(2, '0')}`, label: page.name ?? page.title }))
  // Use the Documents snapshot for both the on-screen pages and the
  // files. One edit invalidates both caches, including the brand faces.
  const snapshot = useMemo(() => result.value && ctx.fonts ? documentSnapshot({
    title: result.value.title,
    faces: brandFaces(ctx),
    name: slugify(options.title) + '-' + options.template,
    word: () => guidePublicationFile(ctx, result.value, 'docx', { png: rasterise })
  }) : null, [ctx, result.value, options.title, options.template])
  if (initial.error) return <p className="gb-notice">{initial.error} You can still select a historical page master in Manual pages.</p>
  const change = (key, value) => setOptions(current => ({ ...current, [key]: value }))
  const choosePreset = id => setOptions(current => guideRecipe(ctx.brand, { ...current, template: id, sections: undefined }).options)
  const onExport = format => task.run(`Export ${format.toUpperCase()}`, async () => {
    const data = format === 'pdf' ? (await pdfFor(snapshot)).bytes
      : format === 'docx' ? await wordFor(snapshot)
      : await guidePublicationFile(ctx, result.value, format, { png: rasterise })
    download(data, `${snapshot.name}.${format}`)
  })
  return <div ref={dock.ref} className={`gb-layout ${dock.className}`}>
    <aside className="panel gb-controls" {...dock.panel('edit')}>
      <fieldset className="gb-presets"><legend>Document template</legend>{GUIDE_LAYOUT_PRESETS.map(preset => <label key={preset.id} className={options.template === preset.id ? 'is-selected' : ''}><input type="radio" name="guide-preset" value={preset.id} checked={options.template === preset.id} onChange={() => choosePreset(preset.id)} /><span><strong>{preset.label}</strong><small>{preset.description}</small></span></label>)}</fieldset>
      <label className="field gb-field">Title<input value={options.title} maxLength={300} onChange={event => change('title', event.target.value)} /></label>
      <label className="field gb-field">Edition<input value={options.edition} maxLength={300} onChange={event => change('edition', event.target.value)} /></label>
      <label className="field gb-field">Paper<Select value={options.paper} onChange={value => change('paper', value)} options={[{ value: 'letter', label: 'US Letter · 8½ × 11 inches' }, { value: 'a4', label: 'A4 · 210 × 297 mm' }]} /></label>
      <SelectPages entries={sections} values={options.sections ?? []} onChange={value => change('sections', value)} label="Include topics" />
      <label className="gb-check"><input type="checkbox" checked={options.includeSources} onChange={event => change('includeSources', event.target.checked)} /> Include source references</label>
      <div className="gb-small-actions"><button className="button button--quiet button--small" type="button" disabled={Boolean(result.error)} onClick={() => jsonDownload(guideRecipe(ctx.brand, options), `${ctx.brand.id}-guide-recipe.json`)}>Save settings</button><button className="button button--quiet button--small" type="button" onClick={() => upload.current.click()}>Load settings</button></div>
      <FileInput inputRef={upload} onLoad={file => task.run('Load settings', async () => setOptions(parseGuideRecipe(ctx.brand, await readJson(file))))} />
    </aside>
    <section className="panel gb-preview" {...dock.panel('preview')}><div className="gb-preview-heading"><div><h3>Document preview</h3><p>Preview the PDF pages. Choose Word or PowerPoint to edit text and tables.</p></div></div>
      <ExportButtons adaptive busy={task.busy} disabled={!snapshot} onExport={onExport} /><TaskStatus {...task} />
      {result.error && <p role="alert" className="gb-error">{result.error}</p>}
      {snapshot && <PdfPages snapshot={snapshot} label="Generated guide document" />}
    </section>
    {dock.bar}
  </div>
}

const FieldEditor = ({ field, brand, onChange }) => {
  const choices = ['logo', 'paint', 'font', 'asset', 'colour'].includes(field.kind) ? guideTemplateChoices(brand, field.kind) : []
  if (field.kind === 'boolean') return <label className="gb-check"><input type="checkbox" checked={Boolean(field.value)} onChange={event => onChange(event.target.checked)} />{field.label}</label>
  return <label className="field gb-field"><span>{field.label}</span>{choices.length ? <><Select aria-label={field.label} value={field.value} placeholder={`Choose a ${field.kind}…`} onChange={onChange} options={[{ value: '', label: `Choose a ${field.kind}…` }, ...choices.map(choice => ({ value: choice.id, label: choice.label }))]} />{field.kind === 'colour' && <input aria-label={`${field.label} custom value`} value={field.value ?? ''} onChange={event => onChange(event.target.value)} placeholder="Colour ID or #hex" />}</> : field.kind === 'multiline' ? <textarea value={field.value ?? ''} rows={3} onChange={event => onChange(event.target.value)} /> : <input value={field.value ?? ''} onChange={event => onChange(event.target.value)} />}</label>
}

const AuthoredGuide = ({ ctx }) => {
  const dock = useEditPreviewDock({ label: 'Guide settings or preview', labels: { preview: 'Preview & export' } })
  const initial = useMemo(() => attempt(() => createGuideTemplate(ctx.brand)), [ctx.brand])
  const [template, setTemplate] = useState(initial.value ?? authoredGuideTemplate(AUTHORED_GUIDE_TEMPLATES[0].id))
  const [options, setOptions] = useState({})
  const [pageId, setPageId] = useState('')
  const [fieldSection, setFieldSection] = useState('global')
  const [query, setQuery] = useState('')
  const [comparison, setComparison] = useState('edited')
  const upload = useRef(null)
  const task = useTask()
  const result = useMemo(() => attempt(() => renderGuideTemplate(ctx, template, options)), [ctx, template, options])
  const data = result.value
  const page = data?.pages.find(page => page.id === pageId) ?? data?.pages[0]
  const baseline = useMemo(() => attempt(() => renderGuideTemplate(ctx, template, { sections: options.sections, sheets: options.sheets })), [ctx, template, options.sections, options.sheets])
  const sourcePage = baseline.value?.pages.find(entry => entry.id === page?.id)
  const comparisonSvg = page && attempt(() => comparison === 'source' && sourcePage ? sourcePage.svg : comparison !== 'edited' && sourcePage ? manualTemplateOverlay(sourcePage.svg, page.svg, { mode: comparison }) : page.svg)
  const sections = options.sections ?? template.defaults.sections
  const sheets = options.sheets ?? template.defaults.sheets ?? []
  const fields = (data?.fields ?? []).filter(field => (fieldSection === 'all' || (fieldSection === 'global' ? !field.sections?.length || field.section === 'shared' : field.sections?.includes(fieldSection))) && `${field.label} ${field.id}`.toLowerCase().includes(query.toLowerCase()))
  const useTemplate = value => { setTemplate(value); setOptions({}); setPageId(''); setFieldSection('global'); setComparison('edited'); task.setError('') }
  const setField = (id, value) => setOptions(current => ({ ...current, values: { ...current.values, [id]: value } }))
  const load = file => task.run('Load template', async () => {
    const value = await readJson(file)
    if (value.format === 'brandkit-authored-guide-settings') {
      if (value.version !== 1 || value.brandId !== ctx.brand.id || value.templateId !== template.id) throw new Error('These settings need the matching brand and guide template. Choose that template first.')
      if (!value.options || typeof value.options !== 'object' || Array.isArray(value.options)) throw new Error('Guide settings need an options object.')
      const validation = renderGuideTemplate(ctx, template, value.options)
      setOptions(validation.settings.options)
    } else useTemplate(parseGuideTemplate(value))
  })
  return <div ref={dock.ref} className={`gb-layout ${dock.className}`}>
    <aside className="panel gb-controls" {...dock.panel('edit')}>
      <label className="field gb-field">Guide master<Select value={template.id} onChange={value => useTemplate(value === initial.value?.id ? initial.value : authoredGuideTemplate(value))}
        options={[
          ...(initial.value ? [{ value: initial.value.id, label: `Current brand’s guide · ${initial.value.guide.pages.length} pages` }] : []),
          ...AUTHORED_GUIDE_TEMPLATES.filter(item => item.id !== initial.value?.id).map(item => ({ value: item.id, label: `${item.label} · ${item.pageCount} pages` })),
          ...(!AUTHORED_GUIDE_TEMPLATES.some(item => item.id === template.id) && template.id !== initial.value?.id ? [{ value: template.id, label: `${template.label} · imported` }] : [])
        ]} /></label>
      {template.source.brandId !== ctx.brand.id && <p className="gb-notice">Map this layout’s artwork and review its wording for {ctx.brand.name}. Export becomes available when the selected pages have valid bindings.</p>}
      <SelectPages entries={template.sections} values={sections} onChange={value => setOptions(current => ({ ...current, sections: value }))} />
      {template.sheets.length > 0 && <SelectPages entries={template.sheets} values={sheets} onChange={value => setOptions(current => ({ ...current, sheets: value }))} label="Reference sheets" />}
      <label className="field gb-field">Fields to edit<Select value={fieldSection} onChange={setFieldSection} options={[{ value: 'global', label: 'Global fields and review' }, ...[...template.sections, ...template.sheets].map(section => ({ value: section.id, label: section.label })), { value: 'all', label: 'All fields' }]} /></label>
      <label className="field gb-field">Find a field<input type="search" placeholder="Text, logo, colour, font…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="gb-field-list">{fields.map(field => <FieldEditor key={field.id} field={field} brand={ctx.brand} onChange={value => setField(field.id, value)} />)}{!fields.length && <p className="gb-muted">No fields match this selection.</p>}</div>
      <div className="gb-small-actions"><button className="button button--quiet button--small" type="button" onClick={() => { setOptions(current => ({ ...current, values: {} })); setComparison('edited') }}>Reset fields</button><button className="button button--quiet button--small" type="button" onClick={() => jsonDownload({ ...template, defaults: data?.settings.options ?? template.defaults }, `${template.id}.template.json`)}>Save template</button><button className="button button--quiet button--small" type="button" disabled={!data} onClick={() => jsonDownload(data.settings, `${template.id}.settings.json`)}>Save settings</button><button className="button button--quiet button--small" type="button" onClick={() => upload.current.click()}>Load template or settings</button></div><FileInput inputRef={upload} onLoad={load} />
    </aside>
    <section className="panel gb-preview" {...dock.panel('preview')}><div className="gb-preview-heading"><div><h3>Guide preview</h3><p>Compare the edited pages with the original layout.</p></div></div>
      <ExportButtons busy={task.busy} disabled={!ctx.fonts || !data?.valid || !data.pages.length} onExport={format => task.run(`Export ${format.toUpperCase()}`, async () => deliverFiles(await guideSnapshotFiles(data.pages, format, { png: rasterise, title: template.label, author: ctx.brand.name }), template.id))} /><TaskStatus {...task} />
      {result.error && <p className="gb-error" role="alert">{result.error}</p>}
      {Boolean(data?.issues.length) && <details className="gb-issues" open><summary>{data.issues.length} fields need attention</summary><ul>{data.issues.map((issue, index) => <li key={index}><button type="button" className="link" onClick={() => { setFieldSection('all'); setQuery(issue.field); dock.show('edit') }}>{issue.message}</button></li>)}</ul></details>}
      {page && <><div className="gb-preview-tools"><label>Preview page<Select value={page.id} onChange={setPageId} options={data.pages.map(entry => ({ value: entry.id, label: entry.title }))} /></label><div className="segmented gb-modes">{[['edited', 'Edited'], ['source', 'Template'], ['overlay', 'Overlay'], ['difference', 'Difference']].map(([id, label]) => <button type="button" key={id} disabled={id !== 'edited' && !sourcePage} aria-pressed={comparison === id} onClick={() => setComparison(id)}>{label}</button>)}</div></div>{comparisonSvg?.value && <div className="gb-paper"><img src={svgUrl(comparisonSvg.value)} alt={`${page.title} · ${comparison}`} /></div>}</>}
      <p className="gb-muted">The comparison uses the authored guide master. Word and PowerPoint exports contain exact-layout page artwork; edit the master fields here and regenerate. Choose New document for native Office text.</p>
    </section>
    {dock.bar}
  </div>
}

const ManualGuide = ({ ctx, initialBookId, initialPageId, manualBase, readPage, openManual }) => {
  const dock = useEditPreviewDock({ label: 'Guide settings or preview', labels: { preview: 'Preview & export' } })
  const books = useMemo(() => manualTemplateBooks(), [])
  const preferred = books.find(book => book.id === initialBookId) ?? manualTemplateBooks(ctx.brand.id)[0] ?? books[0]
  const [bookId, setBookId] = useState(preferred.id)
  const [pageId, setPageId] = useState(preferred.pages.some(page => page.id === initialPageId) ? initialPageId : preferred.pages[0].id)
  const [selected, setSelected] = useState(initialPageId && preferred.pages.some(page => page.id === initialPageId) ? [initialPageId] : preferred.pages.map(page => page.id))
  const [imported, setImported] = useState([])
  const [values, setValues] = useState({})
  const [master, setMaster] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [comparison, setComparison] = useState('edited')
  const cache = useRef(new Map())
  const assets = useRef(new Map())
  const selections = useRef(new Map())
  const upload = useRef(null)
  const task = useTask()
  const book = bookId === 'imported' ? { id: 'imported', title: 'Imported page masters', pages: imported.map(page => ({ id: page.id, title: page.label })) } : books.find(book => book.id === bookId)
  const read = useCallback(async path => {
    if (!assets.current.has(path)) {
      const promise = fetch(`${manualBase}${path}`).then(response => { if (!response.ok) throw new Error(`Could not load manual asset ${path} (${response.status}).`); return response.arrayBuffer() }).then(buffer => new Uint8Array(buffer))
      assets.current.set(path, promise); promise.catch(() => assets.current.delete(path))
    }
    return assets.current.get(path)
  }, [manualBase])
  const getMaster = useCallback(async (bookId, pageId) => {
    if (bookId === 'imported') { const found = imported.find(page => page.id === pageId); if (!found) throw new Error('The imported page is missing.'); return found }
    const key = `${bookId}/${pageId}`
    if (!cache.current.has(key)) {
      const book = books.find(book => book.id === bookId)
      const page = book?.pages.find(page => page.id === pageId)
      if (!page) throw new Error('Choose a page from the manual library.')
      const pending = Promise.resolve(readPage ? readPage(book, page) : read(page.path)).then(raw => captureManualTemplate(typeof raw === 'string' ? raw : new TextDecoder().decode(raw), { id: page.id, label: page.title, book: book.id, printed: page.printed }))
      cache.current.set(key, pending); pending.catch(() => cache.current.delete(key))
    }
    return cache.current.get(key)
  }, [books, imported, read, readPage])
  useEffect(() => {
    let current = true
    setLoading(true); setLoadError(''); setMaster(null)
    getMaster(bookId, pageId).then(value => { if (current) setMaster(value) }).catch(error => { if (current) setLoadError(error.message) }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [getMaster, bookId, pageId])
  const key = `${bookId}/${pageId}`
  const result = useMemo(() => master ? attempt(() => renderManualTemplate(master, { values: values[key] })) : {}, [master, values, key])
  const rendered = result.value
  const editableFields = master?.slots.map(field => ({ ...field, value: values[key]?.[field.id] ?? (values[key] == null ? master.values?.[field.id] : undefined) ?? field.defaultValue ?? master.defaults?.[field.id] ?? field.expected ?? '' })) ?? []
  const preview = rendered && attempt(() => comparison === 'source' ? master.sourceSvg : comparison === 'edited' ? rendered.svg : manualTemplateOverlay(master.sourceSvg, rendered.svg, { mode: comparison }))
  const chooseBook = id => { selections.current.set(bookId, { selected, pageId }); const next = id === 'imported' ? { pages: imported } : books.find(book => book.id === id); const saved = selections.current.get(id); setBookId(id); setPageId(saved?.pageId ?? next.pages[0].id); setSelected(saved?.selected ?? next.pages.map(page => page.id)); setComparison('edited'); setQuery('') }
  const masters = async () => { if (!selected.length) throw new Error('Choose at least one page.'); return Promise.all(book.pages.filter(page => selected.includes(page.id)).map(page => getMaster(bookId, page.id))) }
  const onExport = format => task.run(`Export ${format.toUpperCase()}`, async () => {
    const pages = []
    for (const source of await masters()) {
      const outline = format !== 'svg'
      const fontProvider = outline ? await loadManualTemplateFonts({ book: source.source?.book ?? (bookId === 'imported' ? undefined : bookId), page: source.source?.page ?? source.id, template: source, read }) : undefined
      pages.push(renderManualTemplate(source, { values: values[`${bookId}/${source.id}`], fontProvider, outline }))
    }
    await deliverFiles(await guideSnapshotFiles(pages, format, { png: rasterise, title: book.title, author: 'Brandkit' }), `${book.id}-pages`)
  })
  const load = file => task.run('Load manual template', async () => {
    const data = await readJson(file)
    if (data.format === 'brandkit-manual-settings') {
      if (data.version !== 1 || !books.some(book => book.id === data.bookId) || !Array.isArray(data.pages) || !data.pages.length || new Set(data.pages).size !== data.pages.length) throw new Error('These manual settings need a known book and unique page IDs.')
      const nextValues = {}
      for (const id of data.pages) {
        const source = await getMaster(data.bookId, id)
        if (data.fingerprints?.[id] && data.fingerprints[id] !== source.sourceFingerprint) throw new Error(`The source of ${id} changed; review the saved template before applying its settings.`)
        renderManualTemplate(source, { values: data.values?.[id] })
        nextValues[`${data.bookId}/${id}`] = data.values?.[id] ?? {}
      }
      setValues(current => ({ ...current, ...nextValues })); setBookId(data.bookId); setPageId(data.pages[0]); setSelected(data.pages)
    } else {
      const parsed = parseManualTemplate(data)
      const pages = parsed.format === 'brandkit-manual-template-pack' ? parsed.pages : [parsed]
      if (new Set(pages.map(page => page.id)).size !== pages.length) throw new Error('Imported pages need unique IDs.')
      for (const page of pages) renderManualTemplate(page, { values: page.values ?? {} })
      setImported(pages); setBookId('imported'); setPageId(pages[0].id); setSelected(pages.map(page => page.id)); selections.current.delete('imported'); setValues(current => ({ ...Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith('imported/'))), ...Object.fromEntries(pages.map(page => [`imported/${page.id}`, page.values ?? {}])) }))
    }
  })
  const pageSelector = <label className="field gb-field">Page to edit<Select value={pageId} onChange={setPageId} options={book.pages.map(page => ({ value: page.id, label: `${page.id} · ${page.title ?? page.label}` }))} /></label>
  return <div ref={dock.ref} className={`gb-layout ${dock.className}`}>
    <aside className="panel gb-controls" {...dock.panel('edit')}><label className="field gb-field">Manual book<Select value={bookId} onChange={chooseBook} options={[...books.map(book => ({ value: book.id, label: `${book.title} · ${book.pages.length} pages` })), ...(imported.length ? [{ value: 'imported', label: `Imported page masters · ${imported.length} pages` }] : [])]} /></label>
      {dock.compact && pageSelector}
      <SelectPages entries={book.pages} values={selected} onChange={setSelected} label={`Export selection · ${selected.length} ${selected.length === 1 ? 'page' : 'pages'}`} />
      <label className="field gb-field">Find a field on this page<input type="search" value={query} placeholder="Search the original wording…" onChange={event => setQuery(event.target.value)} /></label>
      <div className="gb-field-list">{editableFields.filter(field => `${field.label} ${field.id}`.toLowerCase().includes(query.toLowerCase())).map(field => field.kind === 'art' ? <details key={field.id}><summary>{field.label}</summary><p className="gb-muted">Paste SVG artwork in the page’s existing coordinate system.</p><textarea aria-label={field.label} rows={5} value={field.value} onChange={event => setValues(current => ({ ...current, [key]: { ...current[key], [field.id]: event.target.value } }))} /></details> : <label className="field gb-field" key={field.id}><span>{field.label}</span><input value={field.value} onChange={event => setValues(current => ({ ...current, [key]: { ...current[key], [field.id]: event.target.value } }))} /></label>)}</div>
      <div className="gb-small-actions"><button className="button button--quiet button--small" type="button" onClick={() => setValues(current => ({ ...current, [key]: {} }))}>Reset this page</button><button className="button button--quiet button--small" type="button" disabled={Boolean(task.busy)} onClick={() => task.run('Save template', async () => { const pages = (await masters()).map(source => ({ ...source, values: values[`${bookId}/${source.id}`] ?? source.values ?? {} })); for (const page of pages) renderManualTemplate(page, { values: page.values }); jsonDownload({ format: 'brandkit-manual-template-pack', version: 1, id: `${book.id}-templates`, label: book.title, pages }, `${book.id}.template.json`) })}>Save template</button><button className="button button--quiet button--small" type="button" disabled={Boolean(task.busy) || bookId === 'imported'} onClick={() => task.run('Save settings', async () => { const pages = await masters(); jsonDownload({ format: 'brandkit-manual-settings', version: 1, bookId, pages: pages.map(page => page.id), fingerprints: Object.fromEntries(pages.map(page => [page.id, page.sourceFingerprint])), values: Object.fromEntries(pages.map(page => [page.id, values[`${bookId}/${page.id}`] ?? {}])) }, `${bookId}.settings.json`) })}>Save settings</button><button className="button button--quiet button--small" type="button" onClick={() => upload.current.click()}>Load template or settings</button></div><FileInput inputRef={upload} onLoad={load} />
    </aside>
    <section className="panel gb-preview" {...dock.panel('preview')}><div className="gb-preview-heading"><div><h3>Manual preview</h3><p>Edit text in place and check the result against the original page.</p></div></div>
      <ExportButtons busy={task.busy} disabled={!selected.length || Boolean(loadError || result.error)} onExport={onExport} /><TaskStatus {...task} />
      <div className="gb-preview-tools">{!dock.compact && pageSelector}<div className="segmented gb-modes">{[['edited', 'Edited'], ['source', 'Template'], ['overlay', 'Overlay'], ['difference', 'Difference']].map(([id, label]) => <button type="button" key={id} aria-pressed={comparison === id} onClick={() => setComparison(id)}>{label}</button>)}</div></div>
      {loading && <p role="status">Loading the page master…</p>}{(loadError || result.error || preview?.error) && <p className="gb-error" role="alert">{loadError || result.error || preview?.error}</p>}
      {preview?.value && <div className="gb-paper"><img src={svgUrl(preview.value)} alt={`${master.label} · ${comparison}`} /></div>}
      {rendered?.warnings.map(warning => <p className="gb-notice" key={warning}>{warning}</p>)}
      <p className="gb-muted">Overlay and difference compare against the repository’s reconstructed page. Original Province scans are not included. These page masters preserve artwork; application measurements are editable in Connected diagrams.</p>
      <p className="gb-muted">Word and PowerPoint contain page artwork. PDF and Office exports outline the supplied manual fonts; SVG keeps the editable source text. Changed wording keeps its baseline and needs a fit check. Pages with different sizes are grouped into separate PowerPoint files.</p>
      {openManual && bookId !== 'imported' && <button type="button" className="button button--quiet" onClick={() => openManual(bookId, pageId)}>Open this page in the manual library</button>}
    </section>
    {dock.bar}
  </div>
}

/** Shared entry point used by Brandkit and the PofBC guide library. */
export const GuideBuilder = ({ brand, fonts, initialMode = 'adaptive', initialBookId, initialPageId, manualBase = `${import.meta.env.BASE_URL ?? '/'}manuals/bc/`, readPage, openManual, onClose }) => {
  const [mode, setMode] = useState(MODES.some(entry => entry.id === initialMode) ? initialMode : 'adaptive')
  const [visited, setVisited] = useState([mode])
  const ctx = useMemo(() => ({ brand, fonts }), [brand, fonts])
  const base = manualBase.replace(/\/?$/, '/')
  const chooseMode = id => {
    setMode(id); setVisited(current => current.includes(id) ? current : [...current, id])
    const url = new URL(globalThis.location.href)
    if (url.searchParams.has('builder')) url.searchParams.set('builder', id)
    if (url.searchParams.has('guide-mode')) url.searchParams.set('guide-mode', id)
    globalThis.history.replaceState(null, '', url)
  }
  return <section className="guide-builder" aria-label="Generate a guide">
    <header className="panel gb-header"><div><h2>Generate a guide</h2><p>{brand.name}</p></div>{onClose && <button type="button" className="button button--quiet" onClick={onClose}>Back to guides</button>}</header>
    <nav className="gb-mode-picker" aria-label="Guide format">{MODES.map(entry => <button key={entry.id} type="button" aria-pressed={mode === entry.id} onClick={() => chooseMode(entry.id)}><strong>{entry.title}</strong><span>{entry.description}</span></button>)}</nav>
    {!fonts && mode !== 'manual' && <p className="gb-notice" role="status">Loading the brand fonts before generating the guide…</p>}
    {fonts && visited.includes('adaptive') && <div hidden={mode !== 'adaptive'}><AdaptiveGuide key={brand.id} ctx={ctx} /></div>}
    {fonts && visited.includes('authored') && <div hidden={mode !== 'authored'}><AuthoredGuide key={brand.id} ctx={ctx} /></div>}
    {visited.includes('manual') && <div hidden={mode !== 'manual'}><ManualGuide key={`${brand.id}:${base}`} ctx={ctx} initialBookId={initialBookId} initialPageId={initialPageId} manualBase={base} readPage={readPage} openManual={openManual} /></div>}
  </section>
}
