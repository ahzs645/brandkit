import { useEffect, useMemo, useRef, useState } from 'react'
import { download } from '../../export/render.js'
import { BACKDROP_LABELS, backdrop, vehicleLogos, svgAspect, brandColours } from '../../mockups/vehicle-artwork.js'
import { stageStyle } from '../../mockups/stage-backdrop.js'
import { APPAREL_ASSET, APPAREL_PRODUCTS, APPAREL_SIZES, APPAREL_METHODS, APPAREL_VIEWS, apparelAreas, apparelLayerStatus, copyApparelLayer, createApparelLayer, createApparelProject, fitApparelLayer, validateApparelProject } from '../../mockups/apparel-layout.js'
import { MockupProjects } from '../../mockups/MockupProjects.jsx'
import { ModelCatalog } from '../../mockups/ModelCatalog.jsx'
import { StudioTabs, Swatches } from '../../mockups/StudioChrome.jsx'
import { apparelDesignProject, apparelDesigns } from '../../mockups/apparel-design.js'
import { Segmented } from '../ui.jsx'
import { readMockupDraft } from '../../mockups/mockup-draft.js'
import '../../mockups/mockup-studio.css'
import '../../mockups/apparel.css'

const SWATCHES = [['#162a49', 'Navy'], ['#d4d2cd', 'Heather grey'], ['#f4f0e7', 'Natural'], ['#292c30', 'Charcoal'], ['#263f32', 'Forest'], ['#763a38', 'Rust']]
const clone = (value) => JSON.parse(JSON.stringify(value))
const draftKey = (brand) => `brandkit-apparel-draft:${brand.id}`
const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
const rounded = (value) => Math.round(value * 10) / 10
const preferredLogo = (logos) => logos.find((entry) => /white|paper|light|reverse/i.test(entry.label) && !/black/i.test(entry.label)) ?? logos[0]
const layerAspect = (entry) => { try { return svgAspect(entry.make()) ?? 3.5 } catch { return 3.5 } }


const Numeric = ({ label, value, min, max, step = 1, disabled, onChange, suffix = 'mm' }) => <label className="field"><span className="field__label">{label}</span><span className="apparel__number"><input aria-label={label} type="number" min={min} max={max} step={step} value={rounded(value)} disabled={disabled} onChange={(event) => { const next = Number(event.target.value); if (event.target.value !== '' && Number.isFinite(next)) onChange(next) }} /><span>{suffix}</span></span></label>

export const Clothing = ({ brand, fonts }) => {
  const logos = useMemo(() => { try { return vehicleLogos(brand, fonts) } catch { return [] } }, [brand, fonts])
  const [restored] = useState(() => readMockupDraft({ key: draftKey(brand), validate: validateApparelProject }))
  const designs = useMemo(() => apparelDesigns(brand), [brand])
  const fromDesign = (design) => ({ ...apparelDesignProject(brand, design, { logos, aspectOf: layerAspect, fallback: preferredLogo(logos) }), design: design.id })
  const [project, setProject] = useState(() => {
    if (restored.project) return restored.project
    if (designs[0]) { try { return fromDesign(designs[0]) } catch { /* fall through to the default */ } }
    const logo = preferredLogo(logos)
    return createApparelProject({ logo: logo?.id ?? '', aspect: logo ? layerAspect(logo) : 3.5 })
  })
  const garments = useMemo(() => Object.entries(APPAREL_PRODUCTS).map(([id, spec]) => ({ id, label: spec.label, category: spec.category, detail: spec.detail, creator: spec.creator, thumbnail: spec.thumbnail })), [])
  const [section, setSection] = useState('product')
  const [message, setMessage] = useState({ text: 'Preparing the garment preview…', error: false })
  const [previewReady, setPreviewReady] = useState(false)
  const [modelReady, setModelReady] = useState(false)
  const [renderError, setRenderError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [historyVersion, setHistoryVersion] = useState(0)
  const [projectBinding, setProjectBinding] = useState(0)
    const stage = useRef(null), editor = useRef(null), fileInput = useRef(null), projectRef = useRef(project), history = useRef({ undo: [], redo: [] })
  projectRef.current = project
  const status = (text, error = false) => setMessage({ text, error })
  const change = (update, remember = true) => {
    if (exporting) return
    const before = projectRef.current
    const next = typeof update === 'function' ? update(clone(before)) : clone(update)
    if (JSON.stringify(before) === JSON.stringify(next)) return
    if (remember) { history.current.undo.push(clone(before)); history.current.undo = history.current.undo.slice(-30); history.current.redo = []; setHistoryVersion((value) => value + 1) }
    projectRef.current = next; setProject(next)
  }
  const travel = (direction) => {
    if (exporting) return
    const next = history.current[direction].pop()
    if (!next) return
    history.current[direction === 'undo' ? 'redo' : 'undo'].push(clone(projectRef.current))
    projectRef.current = next; setProject(next); setHistoryVersion((value) => value + 1)
    status(direction === 'undo' ? 'Change undone.' : 'Change restored.')
  }

  useEffect(() => {
    let live = true, instance
    import('../../mockups/apparel-studio.js').then(({ createApparelStudio }) => {
      if (!live) return
      try {
        instance = createApparelStudio({ container: stage.current, backdropFor: (id) => backdrop(id, brand), onReady: (ready) => { if (live) setModelReady(ready) }, onStatus: (text, error) => { if (live) { status(text, error); if (!error) setRenderError('') } } })
        editor.current = instance; setPreviewReady(true)
      } catch (error) {
        setRenderError(error.message)
        status(`The imported model preview is unavailable: ${error.message}`, true)
      }
    }).catch((error) => {
      if (!live) return
      setRenderError(error.message)
      status(`The imported model preview could not load: ${error.message}`, true)
    })
    return () => { live = false; instance?.dispose(); editor.current = null }
  }, [])
  useEffect(() => { if (previewReady) editor.current?.update(project, logos) }, [project, logos, previewReady])
  useEffect(() => {
    if (!restored.storageKey) return
    try { localStorage.setItem(restored.storageKey, JSON.stringify(project)) } catch { status('The browser could not save this draft. Download JSON to keep a copy.', true) }
  }, [project, restored.storageKey])
  useEffect(() => {
    const logo = preferredLogo(logos)
    if (!logo || !projectRef.current.layers.some((layer) => !layer.logo)) return
    change((next) => ({ ...next, layers: next.layers.map((layer) => layer.logo ? layer : fitApparelLayer({ ...layer, logo: logo.id, aspect: layerAspect(logo) }, next.product)) }), false)
  }, [logos])

  const selected = project.layers.find((layer) => layer.id === project.selectedLayerId)
  const areas = apparelAreas(project.product)
  const placementState = selected ? apparelLayerStatus(project, selected) : null
  const unplaced = project.layers.filter((layer) => !apparelLayerStatus(project, layer).placed)
  const selectedEntry = logos.find((entry) => entry.id === selected?.logo)
  const swatches = useMemo(() => {
    const known = new Set(SWATCHES.map(([hex]) => hex))
    return [...SWATCHES, ...brandColours(brand).filter((hex) => !known.has(hex)).slice(0, 4).map((hex) => [hex, `Brand ${hex}`])]
  }, [brand])
  const updateLayer = (changes, fit = false) => {
    if (!selected || selected.locked) return
    change((next) => ({ ...next, layers: next.layers.map((layer) => layer.id !== selected.id ? layer : fit ? fitApparelLayer({ ...layer, ...changes }, next.product) : { ...layer, ...changes }) }))
  }
  const toggleLayer = (id, key) => change((next) => ({ ...next, layers: next.layers.map((layer) => layer.id === id ? { ...layer, [key]: !layer[key] } : layer) }))
  const addLayer = () => {
    if (project.layers.length >= 24 || !logos.length) return
    const logo = selectedEntry ?? preferredLogo(logos)
    const area = project.layers.length ? 'back' : 'left-chest'
    const layer = createApparelLayer({ logo: logo.id, aspect: layerAspect(logo), area, product: project.product, name: area === 'back' ? 'Back lockup' : 'Brand lockup' })
    change((next) => ({ ...next, layers: [...next.layers, layer], selectedLayerId: layer.id, view: area === 'back' ? 'back' : 'front' }))
    setSection('artwork')
  }
  const removeSelected = () => {
    if (!selected || selected.locked) return
    change((next) => { const layers = next.layers.filter((layer) => layer.id !== selected.id); return { ...next, layers, selectedLayerId: layers[0]?.id ?? null } })
  }
  const duplicate = () => {
    if (!selected || project.layers.length >= 24) return
    const layer = copyApparelLayer(selected)
    change((next) => ({ ...next, layers: [...next.layers, layer], selectedLayerId: layer.id }))
  }
  const moveLayer = (direction) => {
    if (!selected || selected.locked) return
    change((next) => { const index = next.layers.findIndex((layer) => layer.id === selected.id), target = index + direction; if (target < 0 || target >= next.layers.length) return next; [next.layers[index], next.layers[target]] = [next.layers[target], next.layers[index]]; return next })
  }
  const openProject = (input) => {
    const next = validateApparelProject(input, { logos: logos.map((logo) => logo.id) })
    change(next); status('Clothing mockup opened.'); return true
  }
  const importFile = async (event) => {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file) return
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Choose a clothing JSON file smaller than 2 MB.')
      openProject(JSON.parse(await file.text()))
      setProjectBinding((value) => value + 1)
    } catch (error) { status(error.message, true) }
  }
  const exportPng = async () => {
    setExporting(true)
    try {
      const blob = await editor.current?.exportPng()
      if (!blob) throw new Error('Wait for the imported model preview to load.')
      download(blob, `${brand.id}-${project.product}-${project.mode === 'flat' ? `2d-${project.view}` : project.view}.png`)
      status('PNG exported.')
    } catch (error) { status(error.message, true) } finally { setExporting(false) }
  }
  const exportReview = async () => {
    setExporting(true)
    try {
      const svg = await editor.current?.exportReview(brand.name)
      if (!svg) throw new Error('Wait for the imported garment to load.')
      download(svg, `${brand.id}-${project.product}-review.svg`, 'image/svg+xml')
      status('Review sheet exported from the imported 3D model.')
    } catch (error) { status(error.message, true) } finally { setExporting(false) }
  }
  const applyDesign = (design) => {
    try { change(fromDesign(design)); setProjectBinding((value) => value + 1); status(`${design.label ?? design.id} applied: ${brand.name}’s own design.`) } catch (error) { status(error.message, true) }
  }
  const setArea = (area) => {
    const view = area === 'back' ? 'back' : area.endsWith('sleeve') ? area.split('-')[0] : 'front'
    updateLayer({ area, xMm: 0, yMm: 0 }, true)
    change((next) => ({ ...next, view }), false)
  }

  const product = APPAREL_PRODUCTS[project.product]
  const views = Object.entries(APPAREL_VIEWS).filter(([id]) => project.mode !== 'flat' || id !== 'angle')

  return <div className="view mockup apparel" data-history-version={historyVersion}>
    <section className="panel mockup__stage-panel" aria-label="Clothing mockup">
      <div className="mockup__toolbar">
        <div className="mockup__title"><strong>{product.label}</strong><span>Preview size {project.size} · {project.layers.length} artwork {project.layers.length === 1 ? 'layer' : 'layers'}</span></div>
        <div className="mockup__actions apparel__files">
          <button type="button" className="button button--quiet" disabled={exporting} onClick={() => fileInput.current?.click()}>Open…</button>
          <button type="button" className="button button--quiet" disabled={exporting} onClick={() => { download(JSON.stringify(project, null, 2), `${brand.id}-${project.product}-mockup.json`, 'application/json'); status('Mockup saved. Open it again here to keep editing.') }}>Save mockup</button>
          <button type="button" className="button" disabled={exporting || !modelReady} onClick={exportPng}>{exporting ? 'Exporting…' : 'Export PNG'}</button>
        </div>
      </div>
      <div className="mockup__tools">
        <fieldset disabled={exporting || Boolean(renderError)}><Segmented label="Model projection" value={project.mode} onChange={(mode) => change((next) => ({ ...next, mode, view: mode === 'flat' && next.view === 'angle' ? 'front' : next.view }), false)} options={[
          { value: '3d', label: '3D', title: 'Rotate the imported three-dimensional garment' },
          { value: 'flat', label: '2D views', title: 'Parallel views of the same 3D garment and artwork' }
        ]} /></fieldset>
        <span className="mockup__tools-note">{project.mode === 'flat' ? 'Same model · parallel views' : 'Drag to turn the garment'}</span>
        <div className="mockup__history">
          <button type="button" className="button button--quiet" onClick={() => travel('undo')} disabled={exporting || !history.current.undo.length}>Undo</button>
          <button type="button" className="button button--quiet" onClick={() => travel('redo')} disabled={exporting || !history.current.redo.length}>Redo</button>
        </div>
      </div>
      {restored.recovery && <div className="mockup__recovery" role="status"><p>{restored.recovery.message}</p>{restored.recovery.raw !== null && <button type="button" className="button button--quiet" disabled={exporting} onClick={() => download(restored.recovery.raw, `${brand.id}-clothing-recovered-draft.json`, 'application/json')}>Download recovered draft</button>}</div>}
      <div className="mockup__stage3d apparel__preview" data-backdrop={project.backdrop} style={stageStyle(backdrop(project.backdrop, brand))}>
        <div ref={stage} className="apparel-stage" />
        {!renderError && <div className="mockup__views" role="group" aria-label="Garment view">{views.map(([id, label]) => <button key={id} type="button" disabled={exporting} aria-pressed={project.view === id || (project.mode === 'flat' && project.view === 'angle' && id === 'front')} onClick={() => change((next) => ({ ...next, view: id, mode: id === 'angle' ? '3d' : next.mode }), false)}>{label}</button>)}</div>}
        {renderError && <div className="apparel__fallback"><p>{renderError}</p><p>The garment asset must load before a preview or image export is available.</p></div>}
      </div>
      <p role={message.error ? 'alert' : 'status'} className={`mockup__status${message.error ? ' mockup__status--error' : ''}`}>{message.text}</p>
      <div className="mockup__footer">
        <span className="mockup__hint">{project.mode === 'flat' ? 'Parallel views from the same 3D model · choose a view above' : 'Drag to turn the garment · scroll or pinch to zoom'}</span>
        <span className="mockup__credits"><span>Model: <a href={APPAREL_ASSET.source} target="_blank" rel="noopener noreferrer">{APPAREL_ASSET.title}</a>, {APPAREL_ASSET.author} · {APPAREL_ASSET.license}</span></span>
      </div>
    </section>

    <aside className="panel mockup__controls mockup__controls--tabs apparel__controls" aria-label="Clothing controls" aria-busy={exporting}>
      <StudioTabs label="Clothing tasks" idPrefix="apparel" value={section} onChange={setSection} tabs={[{ id: 'product', label: 'Product' }, { id: 'configure', label: 'Configure' }, { id: 'artwork', label: 'Artwork', count: unplaced.length }, { id: 'review', label: 'Review' }]} />
      <fieldset className="apparel__fieldset" disabled={exporting}>
      <div role="tabpanel" id="apparel-panel-product" aria-labelledby="apparel-tab-product" hidden={section !== 'product'}>
        <section><h2>Garment library</h2><p className="field__hint">Imported 3D garments, with model-rendered previews. Switch between 3D and 2D views while keeping the same artwork.</p>
          <ModelCatalog items={garments} value={project.product} onChange={(id) => change((next) => ({ ...next, product: id }))} preferenceKey="brandkit-apparel-catalogue/1" noun={['garment', 'garments']} all="All garments" placeholder="Search hoodie, tee, cap…" label="Garment library" />
        </section>
        {designs.length > 0 && <section>
          <h2>Brand designs</h2>
          <div className="mockup__designs">{designs.map((design) => <button key={design.id} type="button" className="mockup__design" aria-pressed={project.design === design.id} onClick={() => applyDesign(design)}><strong>{design.label ?? design.id}</strong>{design.description && <span>{design.description}</span>}</button>)}</div>
          <p className="field__hint">Designs {brand.name} defines for its clothing. Change anything below to adapt one; Undo goes back.</p>
        </section>}
      </div>

      <div role="tabpanel" id="apparel-panel-configure" aria-labelledby="apparel-tab-configure" hidden={section !== 'configure'}>
        <section>
          <h2>Colour and fit</h2>
          <label className="field"><span className="field__label">Preview size</span><select aria-label="Garment size" value={project.size} onChange={(event) => change((next) => ({ ...next, size: event.target.value }))}>{Object.keys(APPAREL_SIZES).map((size) => <option key={size}>{size}</option>)}</select><span className="field__hint">Scaled from the author’s one reference mesh: visual sizes, not supplier grading. Artwork keeps its size in millimetres.</span></label>
          <span className="field__label">Garment colour <code>{project.colour.toUpperCase()}</code></span>
          <Swatches label="Garment colour" colours={swatches} value={project.colour} onPick={(colour) => change((next) => ({ ...next, colour }))} />
          <p className="mockup__note"><strong>Decoration areas follow the garment</strong>Chest artwork stays clear of the centre zip; back artwork starts below the hood. Each design follows the imported surface in 3D and 2D.</p>
        </section>
        <section>
          <h2>Scene</h2>
          <Segmented label="Backdrop" value={project.backdrop} onChange={(next) => change((state) => ({ ...state, backdrop: next }))} options={Object.entries(BACKDROP_LABELS).map(([value, label]) => ({ value, label }))} />
          <p className="field__hint">Behind the garment on the stage and in every export. Vehicles has the same backdrops.</p>
        </section>
      </div>

      <div role="tabpanel" id="apparel-panel-artwork" aria-labelledby="apparel-tab-artwork" hidden={section !== 'artwork'}>
        <section aria-label="Artwork layers">
          <div className="mockup__heading"><h2>Artwork layers</h2><button type="button" className="button button--quiet" disabled={!logos.length || project.layers.length >= 24} onClick={addLayer}>+ Add layer</button></div>
          {!logos.length && <p className="mockup__note">The open brand has no supported logo artwork. Open a brand with an approved logo to add decoration.</p>}
          <div className="mockup__layers" role="list" aria-label="Garment artwork layers">{project.layers.map((layer) => <div role="listitem" key={layer.id} className={`mockup__layer apparel__layer${selected?.id === layer.id ? ' is-selected' : ''}`}>
            <button type="button" className="apparel__layer-select" aria-pressed={selected?.id === layer.id} onClick={() => change((next) => ({ ...next, selectedLayerId: layer.id }), false)}><strong>{layer.name}</strong><small>{areas[layer.area].label} · {rounded(layer.widthMm)} mm{!apparelLayerStatus(project, layer).placed ? ' · unplaced' : ''}{layer.locked ? ' · Locked' : ''}</small></button>
            <button type="button" className="apparel__layer-toggle" aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`} aria-pressed={layer.visible} title={layer.visible ? 'Visible' : 'Hidden'} onClick={() => toggleLayer(layer.id, 'visible')}>{layer.visible ? '◉' : '○'}</button>
            <button type="button" className="apparel__layer-toggle" aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`} aria-pressed={layer.locked} title={layer.locked ? 'Locked' : 'Unlocked'} onClick={() => toggleLayer(layer.id, 'locked')}>{layer.locked ? 'Locked' : 'Lock'}</button>
          </div>)}</div>
        </section>
        {selected && <section>
          <h2>Selected artwork</h2>
          <div className="mockup__preview" style={{ background: project.colour }}>{selectedEntry && <img src={svgUrl(selectedEntry.make())} alt="Original selected brand artwork" />}</div>
          {selected.locked && <p className="mockup__note">This layer is locked. Unlock it to change its placement or artwork.</p>}
          {!placementState.placed && <div role="status" className="mockup__warning"><p>{placementState.reason}</p></div>}
          <label className="field"><span className="field__label">Layer name</span><input aria-label="Layer name" type="text" maxLength={80} value={selected.name} disabled={selected.locked} onChange={(event) => updateLayer({ name: event.target.value })} /></label>
          <label className="field"><span className="field__label">Brand artwork</span><select aria-label="Garment brand artwork" value={selected.logo} disabled={selected.locked} onChange={(event) => { const logo = logos.find((entry) => entry.id === event.target.value); updateLayer({ logo: logo.id, aspect: layerAspect(logo) }, true) }}>{logos.map((logo) => <option key={logo.id} value={logo.id}>{logo.label}</option>)}</select></label>
          <div className="mockup__grid2">
            <label className="field"><span className="field__label">Decoration area</span><select aria-label="Decoration area" value={selected.area} disabled={selected.locked} onChange={(event) => setArea(event.target.value)}>{Object.entries(areas).map(([id, area]) => <option key={id} value={id}>{area.label}</option>)}</select></label>
            <label className="field"><span className="field__label">Method</span><select aria-label="Decoration method" value={selected.method} disabled={selected.locked} onChange={(event) => updateLayer({ method: event.target.value })}>{Object.entries(APPAREL_METHODS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            <Numeric label="Artwork width" value={selected.widthMm} min={20} max={400} disabled={selected.locked} onChange={(widthMm) => updateLayer({ widthMm }, true)} />
            <div className="field"><span className="field__label">Artwork height</span><output className="apparel__dimension">{rounded(selected.widthMm / selected.aspect)} <span>mm</span></output></div>
            <Numeric label="Horizontal offset" value={selected.xMm} min={-160} max={160} disabled={selected.locked} onChange={(xMm) => updateLayer({ xMm }, true)} />
            <Numeric label="Vertical offset" value={selected.yMm} min={-170} max={170} disabled={selected.locked} onChange={(yMm) => updateLayer({ yMm }, true)} />
            <Numeric label="Artwork rotation" value={selected.rotation} min={-180} max={180} suffix="°" disabled={selected.locked} onChange={(rotation) => updateLayer({ rotation }, true)} />
          </div>
          <p className="field__hint">{rounded(selected.widthMm)} × {rounded(selected.widthMm / selected.aspect)} mm on the {project.size} preview, proportions kept: a visual mockup, not a supplier print specification.</p>
          <div className="mockup__row">
            <button type="button" className="button button--quiet" disabled={selected.locked} onClick={() => updateLayer({ xMm: 0, yMm: 0, rotation: 0 }, true)}>Centre</button>
            <button type="button" className="button button--quiet" onClick={duplicate} disabled={project.layers.length >= 24}>Duplicate</button>
            <button type="button" className="button button--quiet" onClick={() => moveLayer(-1)} disabled={selected.locked || project.layers[0]?.id === selected.id}>Move down</button>
            <button type="button" className="button button--quiet" onClick={() => moveLayer(1)} disabled={selected.locked || project.layers.at(-1)?.id === selected.id}>Move up</button>
            <button type="button" className="button button--quiet" disabled={selected.locked} onClick={removeSelected}>Remove layer</button>
          </div>
          {['embroidery', 'patch'].includes(selected.method) && <p className="field__hint">{selected.method === 'embroidery' ? 'Thread relief is an appearance preview. Machine stitches and supplier digitization are not generated.' : 'Patch edge and backing are appearance previews. Confirm construction and attachment with the supplier.'}</p>}
        </section>}
      </div>

      <div role="tabpanel" id="apparel-panel-review" aria-labelledby="apparel-tab-review" hidden={section !== 'review'}>
        <MockupProjects brandId={brand.id} kind="apparel" project={project} resetKey={projectBinding} disabled={exporting} onOpen={openProject} onStatus={status} defaultName={`${brand.name} clothing`} />
        <section>
          <h2>Design handoff</h2>
          <dl className="apparel__spec"><div><dt>Garment</dt><dd>{product.label}</dd></div><div><dt>Preview size / colour</dt><dd>{project.size} / {project.colour.toUpperCase()}</dd></div><div><dt>Artwork</dt><dd>{project.layers.length} {project.layers.length === 1 ? 'layer' : 'layers'} · {project.layers.filter((layer) => layer.visible).length} visible</dd></div><div><dt>Model</dt><dd>{APPAREL_ASSET.author} · {APPAREL_ASSET.license} · v{project.assetVersion}</dd></div></dl>
          {unplaced.length > 0 && <div className="mockup__warning"><p>{unplaced.length} retained {unplaced.length === 1 ? 'layer needs' : 'layers need'} placement before exporting the design.</p></div>}
          <p className="field__hint">Export a sheet with rendered front and back views and each artwork layer’s size and method.</p>
          <button type="button" className="button" disabled={!modelReady} onClick={exportReview}>Export review sheet</button>
          <p className="field__hint">This is a visual approval aid. The model is not a supplier SKU; confirm the actual garment, print limits and embroidery digitization before production.</p>
        </section>
      </div>
      </fieldset>
    </aside>
    <input disabled={exporting} ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importFile} />
  </div>
}
