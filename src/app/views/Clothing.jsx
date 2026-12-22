import { hasProvinceFleet } from '../../engine/workspace-sections.js'
import { Select } from '../../ui/Select.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { download } from '../../export/render.js'
import { BackgroundPicker, backgroundLabel } from '../../mockups/BackgroundPicker.jsx'
import { backdrop, vehicleLogos, svgAspect, brandColours, wrapPatterns } from '../../mockups/vehicle-artwork.js'
import { stageStyle } from '../../mockups/stage-backdrop.js'
import { apparelFrames, apparelLayerFrom, apparelPlacementOf, apparelViewFor, apparelAreaLabel, changeGarment, APPAREL_PRODUCTS, APPAREL_SIZES, APPAREL_METHODS, APPAREL_VIEWS, apparelAreas, apparelLayerStatus, copyApparelLayer, createApparelLayer, createApparelProject, drawnApparelLayer, fitApparelLayer, validateApparelProject } from '../../mockups/apparel-layout.js'
import { VectorStage } from '../../mockups/VectorStage.jsx'
import { PictureTracer } from '../../mockups/TracePicture.jsx'
import { LayerRow } from '../../mockups/LayerRow.jsx'
import { CombineControls, DrawButtons, DrawnControls, drawingChange, drawingFor, drawingTools } from '../../mockups/DrawnControls.jsx'
import { TEXT_LIMIT, drawnArtwork, drawnName, showsOn, stretches } from '../../mockups/drawn-artwork.js'
import { MockupProjects } from '../../mockups/MockupProjects.jsx'
import { ModelCatalog } from '../../mockups/ModelCatalog.jsx'
import { apparelExamples } from '../../mockups/examples.js'
import { DesignLibrary, ReviewSummary, StagePeek, StudioTabs, Swatches } from '../../mockups/StudioChrome.jsx'
import { apparelDesignProject, apparelDesigns } from '../../mockups/apparel-design.js'
import { Segmented } from '../ui.jsx'
import { readMockupDraft } from '../../mockups/mockup-draft.js'
import { Loading } from '../../ui/Loading.jsx'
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

export const Clothing = ({ openManual, brand, fonts, example }) => {
  const logos = useMemo(() => { try { return vehicleLogos(brand, fonts) } catch { return [] } }, [brand, fonts])
  const patterns = useMemo(() => { try { return wrapPatterns(brand, fonts) } catch { return [] } }, [brand, fonts])
  const patternIds = patterns.map((entry) => entry.id)
  const drawContext = { brand, fonts, patterns }
  const [restored] = useState(() => example ? {} : readMockupDraft({ key: draftKey(brand), validate: validateApparelProject }))
  const designs = useMemo(() => apparelDesigns(brand), [brand])
  const fromDesign = (design) => ({ ...apparelDesignProject(brand, design, { logos, aspectOf: layerAspect, fallback: preferredLogo(logos) }), design: design.id })
  const [project, setProject] = useState(() => {
    if (example?.design) return fromDesign(example.design)
    if (restored.project) return restored.project
    if (designs[0]) { try { return fromDesign(designs[0]) } catch { /* fall through to the default */ } }
    const logo = preferredLogo(logos)
    return createApparelProject({ logo: logo?.id ?? '', aspect: logo ? layerAspect(logo) : 3.5 })
  })
  const garments = useMemo(() => Object.entries(APPAREL_PRODUCTS).map(([id, spec]) => ({ id, label: spec.label, category: spec.category, detail: spec.detail, creator: spec.creator, thumbnail: spec.thumbnail })), [])
  const [section, setSection] = useState(example?.task ?? 'product')
  const [message, setMessage] = useState({ text: 'Preparing the garment preview…', error: false })
  const seen = useRef(false)
  const [previewReady, setPreviewReady] = useState(false)
  const [modelReady, setModelReady] = useState(false)
  if (modelReady) seen.current = true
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
    if (next.design && next.design === before.design && remember && typeof update === 'function') delete next.design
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
  // The vector drawing over the 3D stage: false, true, or 'leaving' while it hands back. Artwork
  // dragged there is put on the model once, when it is let go.
  const [vector, setVector] = useState(false)
  const [held, setHeld] = useState(false)
  const holding = useRef(false), vectorView = useRef('sheet')
  const frames = useMemo(() => apparelFrames(project), [project.product, project.size])
  // Drawn artwork is offered to the preview beside the brand's logos, each under its own layer's id.
  const artwork = useMemo(() => [...logos, ...project.layers.filter((layer) => layer.drawing).map((layer) => ({ id: layer.logo, label: layer.name, make: () => drawnArtwork(layer.drawing, drawContext).svg }))], [logos, project.layers, brand, fonts])
  const flatLayers = useMemo(() => project.layers.map((layer) => ({ ...layer, stretches: stretches(layer.drawing), visible: layer.visible && Boolean(layer.logo), unplaced: !apparelLayerStatus(project, layer).placed, placement: apparelPlacementOf(layer) })), [project])
  useEffect(() => { if (previewReady && !held) editor.current?.update(project, artwork) }, [project, artwork, previewReady, held])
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
  const selectLayer = (layer) => change((next) => ({ ...next, selectedLayerId: layer.id, view: apparelViewFor(layer.area) }), false)
  const placementState = selected ? apparelLayerStatus(project, selected) : null
  const unplaced = project.layers.filter((layer) => !apparelLayerStatus(project, layer).placed)
  const selectedEntry = artwork.find((entry) => entry.id === selected?.logo)
  const swatches = useMemo(() => {
    const known = new Set(SWATCHES.map(([hex]) => hex))
    return [...SWATCHES, ...brandColours(brand).filter((hex) => !known.has(hex)).slice(0, 4).map((hex) => [hex, `Brand ${hex}`])]
  }, [brand])
  const chooseMode = (mode) => {
    if (mode === 'vector') {
      setVector(true)
      if (matchMedia('(max-width: 760px)').matches) stage.current?.closest('.mockup__stage-panel').scrollIntoView({ block: 'start' })
      return
    }
    change((next) => ({ ...next, mode, view: mode === 'flat' && next.view === 'angle' ? 'front' : next.view }), false)
    if (vector) setVector('leaving')
  }
  const release = () => { holding.current = false; setHeld(false) }
  const vectorEdit = {
    select: (id) => { change((next) => ({ ...next, selectedLayerId: id }), false); setSection('artwork') },
    place: (placement) => {
      change((next) => ({ ...next, layers: next.layers.map((layer) => layer.id === next.selectedLayerId && !layer.locked ? fitApparelLayer({ ...layer, ...apparelLayerFrom(placement) }, next.product) : layer) }), !holding.current)
      holding.current = true
      setHeld(true)
    },
    commit: release,
    // Put back as it was, without a step to undo.
    cancel: () => {
      if (holding.current && history.current.undo.length) { projectRef.current = history.current.undo.pop(); setProject(projectRef.current); setHistoryVersion((value) => value + 1) }
      release()
    },
    reshape: (placement, ratio) => updateLayer({ ...apparelLayerFrom(placement), aspect: ratio, drawing: { ...selected.drawing, ratio } }, true),
    remove: () => removeSelected()
  }
  // --- Artwork drawn here: words, shapes and patterns ---
  // A run of typing, or one drag of a slider, is one step to undo.
  const drawingRun = useRef(false)
  const changeDrawing = (changes, { live = false } = {}) => {
    const layer = projectRef.current.layers.find((item) => item.id === selected.id)
    if (!layer?.drawing || layer.locked) return
    const next = drawingChange(layer.drawing, changes, apparelPlacementOf(layer), drawContext)
    if (!next) { status('Those shapes do not overlap.', true); return }
    const name = layer.name === drawnName(layer.drawing).slice(0, 80) ? drawnName(next.drawing).slice(0, 80) : layer.name
    change((state) => ({ ...state, layers: state.layers.map((item) => item.id === layer.id ? fitApparelLayer({ ...item, name, drawing: next.drawing, aspect: next.aspect, ...apparelLayerFrom(next.placement) }, state.product) : item) }), !drawingRun.current)
    drawingRun.current = live
  }
  const endDrawingRun = () => { drawingRun.current = false }
  // Drawings taken out and others put in their place: how shapes are combined and separated.
  const exchangeDrawings = (ids, items, message) => {
    const { layers, product } = projectRef.current, at = layers.findIndex((layer) => ids.includes(layer.id)), { area, method } = layers[at]
    if (layers.length - ids.length + items.length > 24) { status('Use at most 24 artwork layers.', true); return }
    const made = items.map((item) => ({ ...drawnApparelLayer({ ...item, area, product }), method }))
    change((next) => { const kept = next.layers.filter((layer) => !ids.includes(layer.id)); return { ...next, layers: [...kept.slice(0, at), ...made, ...kept.slice(at)], selectedLayerId: made[0].id } })
    status(message)
  }
  const addDrawing = async ({ type, choice, area: asked, placement, aspect, drawing: ready }) => {
    if (projectRef.current.layers.length >= 24) { status('Use at most 24 artwork layers.', true); return null }
    const area = asked ?? (areas[selected?.area] ? selected.area : Object.keys(areas)[0])
    const drawing = ready ?? drawingFor({ type, choice, aspect }, showsOn(brandColours(brand), project.colour))
    const { width, height } = drawnArtwork(drawing, drawContext)
    const layer = drawnApparelLayer({ drawing, aspect: width / height, area, product: project.product, placement: placement ?? { u: 0, v: 0, rotation: 0, width: Math.min(areas[area].width * 0.6, areas[area].height * 0.6 * width / height) / 1000 } })
    change((next) => ({ ...next, layers: [...next.layers, layer], selectedLayerId: layer.id, ...(asked ? {} : { view: apparelViewFor(area) }) }))
    setSection('artwork')
    return layer.id
  }
  const choosePicture = useRef(null)
  const drawTools = useMemo(() => drawingTools(patterns), [patterns])
  const textAspect = useMemo(() => { const { width, height } = drawnArtwork(drawingFor({ type: 'text' }, '#000000'), drawContext); return width / height }, [brand, fonts])
  const exportVector = async () => {
    try {
      const options = await editor.current.drawing(brand.name)
      const { svg, value, label } = options.find((item) => item.value === vectorView.current) ?? options[0]
      download(svg, `${brand.id}-${project.product}-${value}.svg`, 'image/svg+xml')
      status(`${label} downloaded. The garment and artwork are separate groups, two pixels to the millimetre.`)
    } catch (error) { status(error.message, true) }
  }
  const updateLayer = (changes, fit = false) => {
    if (!selected || selected.locked) return
    change((next) => ({ ...next, layers: next.layers.map((layer) => layer.id !== selected.id ? layer : fit ? fitApparelLayer({ ...layer, ...changes }, next.product) : { ...layer, ...changes }) }))
  }
  const toggleLayer = (id, key) => change((next) => ({ ...next, layers: next.layers.map((layer) => layer.id === id ? { ...layer, [key]: !layer[key] } : layer) }))
  const addLayer = () => {
    if (project.layers.length >= 24 || !logos.length) return
    const logo = logos.find((entry) => entry.id === selected?.logo) ?? preferredLogo(logos)
    const area = ['left-chest', 'back', 'left-sleeve', 'right-chest', 'right-sleeve', 'front'].find((id) => areas[id] && !project.layers.some((layer) => layer.area === id)) ?? 'back'
    const layer = createApparelLayer({ logo: logo.id, aspect: layerAspect(logo), area, product: project.product, name: area === 'back' ? 'Back lockup' : 'Brand lockup' })
    change((next) => ({ ...next, layers: [...next.layers, layer], selectedLayerId: layer.id, view: apparelViewFor(area) }))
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
    const next = validateApparelProject(input, { logos: logos.map((logo) => logo.id), patterns: patternIds })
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
    try { change(fromDesign(design)); setProjectBinding((value) => value + 1); status(`${design.label ?? design.id} applied.`) } catch (error) { status(error.message, true) }
  }
  const setArea = (area) => {
    const view = apparelViewFor(area)
    updateLayer({ area, xMm: 0, yMm: 0 }, true)
    change((next) => ({ ...next, view }), false)
  }

  const product = APPAREL_PRODUCTS[project.product]
  const { asset } = product
  const views = Object.entries(APPAREL_VIEWS).filter(([id]) => project.mode !== 'flat' || id !== 'angle')

  return <div className="view mockup apparel" data-history-version={historyVersion}>
    <section className="panel mockup__stage-panel" aria-label="Clothing mockup">
      <div className="mockup__toolbar">
        <div className="mockup__title"><strong>{product.label}</strong><span>Preview size {project.size} · {project.layers.length} artwork {project.layers.length === 1 ? 'layer' : 'layers'}</span></div>
        <div className="mockup__actions apparel__files">
          <button type="button" className="button button--quiet" disabled={exporting} onClick={() => fileInput.current?.click()}>Open…</button>
          <button type="button" className="button button--quiet" disabled={exporting} onClick={() => { download(JSON.stringify(project, null, 2), `${brand.id}-${project.product}-mockup.json`, 'application/json'); status('Mockup saved. Open it again here to keep editing.') }}>Save mockup</button>
          {vector ? <button type="button" className="button" disabled={exporting || !modelReady} onClick={exportVector}>Download SVG</button>
            : <button type="button" className="button" disabled={exporting || !modelReady} onClick={exportPng}>{exporting ? 'Exporting…' : 'Export PNG'}</button>}
        </div>
      </div>
      <div className="mockup__tools">
        <fieldset disabled={exporting || Boolean(renderError)}><Segmented label="Model projection" value={vector === true ? 'vector' : project.mode} onChange={chooseMode} options={[
          { value: '3d', label: '3D', title: 'Rotate the imported three-dimensional garment' },
          { value: 'flat', label: '2D views', title: 'Parallel views of the same 3D garment and artwork' },
          { value: 'vector', label: 'Vector', title: 'The flat drawing as editable vector paths: move artwork here and it moves in 3D' }
        ]} /></fieldset>
        <span className="mockup__tools-note">{vector ? 'Drag artwork to move it here and in 3D' : project.mode === 'flat' ? 'Same model · parallel views' : 'Drag to turn the garment'}</span>
        <div className="mockup__history">
          <button type="button" className="button button--quiet" aria-label="Undo" onClick={() => travel('undo')} disabled={exporting || !history.current.undo.length}>Undo</button>
          <button type="button" className="button button--quiet" aria-label="Redo" onClick={() => travel('redo')} disabled={exporting || !history.current.redo.length}>Redo</button>
        </div>
      </div>
      {restored.recovery && <div className="mockup__recovery" role="status"><p>{restored.recovery.message}</p>{restored.recovery.raw !== null && <button type="button" className="button button--quiet" disabled={exporting} onClick={() => download(restored.recovery.raw, `${brand.id}-clothing-recovered-draft.json`, 'application/json')}>Download recovered draft</button>}</div>}
      <StagePeek><div className="mockup__stage3d apparel__preview" data-backdrop={project.backdrop} style={stageStyle(backdrop(project.backdrop, brand))}>
        <div ref={stage} className="apparel-stage" />
        {!seen.current && !renderError && <Loading shape="stage" cover label="Preparing the garment…" />}
        {!renderError && <div className="mockup__views" role="group" aria-label="Garment view">{views.map(([id, label]) => <button key={id} type="button" disabled={exporting} aria-pressed={project.view === id || (project.mode === 'flat' && project.view === 'angle' && id === 'front')} onClick={() => change((next) => ({ ...next, view: id, mode: id === 'angle' ? '3d' : next.mode }), false)}>{label}</button>)}</div>}
        {vector && !renderError && <VectorStage name={brand.name} draw={() => editor.current.drawing(brand.name)} swing={(...args) => editor.current?.swing(...args)} waiting="Drawing the four sides…"
          version={project} ready={modelReady && !held} layers={flatLayers} areas={frames} selectedId={project.selectedLayerId} edit={vectorEdit} side={project.view === 'angle' ? 'front' : project.view}
          tools={drawTools} onDraw={addDrawing} onPicture={() => choosePicture.current?.()} textAspect={textAspect} words={selected?.drawing?.type === 'text' && !selected.drawing.text.includes('\n') ? { value: selected.drawing.text, limit: TEXT_LIMIT, change: (text) => changeDrawing({ text }, { live: true }), done: endDrawingRun } : null}
          disabled={exporting} leaving={vector === 'leaving'} onView={(value) => { vectorView.current = value }} onError={(error) => { setVector(false); status(error.message, true) }} onLeft={() => setVector((now) => now === 'leaving' ? false : now)} />}
        {renderError && <div className="apparel__fallback"><p>{renderError}</p><p>The garment asset must load before a preview or image export is available.</p></div>}
      </div></StagePeek>
      <p role={message.error ? 'alert' : 'status'} className={`mockup__status${message.error ? ' mockup__status--error' : ''}`}>{message.text}</p>
      <div className="mockup__footer">
        <span className="mockup__hint">{vector ? 'Drag artwork to move it · draw text, shapes and patterns with the tools below · scroll or pinch to zoom' : project.mode === 'flat' ? 'Parallel views from the same 3D model · choose a view above' : 'Drag to turn the garment · scroll or pinch to zoom'}</span>
        <span className="mockup__credits"><span>Model: <a href={asset.source} target="_blank" rel="noopener noreferrer">{asset.title}</a>, {asset.author} · {asset.license}</span></span>
      </div>
    </section>

    <aside className="panel mockup__controls mockup__controls--tabs apparel__controls" aria-label="Clothing controls" aria-busy={exporting}>
      <StudioTabs label="Clothing tasks" idPrefix="apparel" value={section} onChange={setSection} tabs={[{ id: 'product', label: 'Product' }, { id: 'configure', label: 'Configure' }, { id: 'artwork', label: 'Artwork', count: unplaced.length }, { id: 'review', label: 'Review' }]} />
      <fieldset className="apparel__fieldset" disabled={exporting}>
      <div role="tabpanel" id="apparel-panel-product" aria-labelledby="apparel-tab-product" hidden={section !== 'product'}>
        <DesignLibrary brand={brand} kind="clothing" designs={designs} examples={apparelExamples(brand, logos)} value={project.design} onChoose={applyDesign} />
        <details className="mockup__more"><summary>Garment library</summary><section><p className="field__hint">Switch garments to keep your layers at their current widths. Check Artwork for placements that no longer fit.</p>
          <ModelCatalog items={garments} value={project.product} onChange={(id) => change((next) => changeGarment(next, id))} preferenceKey="brandkit-apparel-catalogue/1" noun={['garment', 'garments']} all="All garments" placeholder="Search hoodie, polo, T-shirt…" label="Garment library" />
        </section></details>
        {openManual && hasProvinceFleet(brand) && <details className="mockup__more"><summary>Uniform reference</summary><section>
          <p className="field__hint">Compare the position of badges on jackets, hats and sleeves in the 1977 Province manual.</p>
          <button type="button" className="link" onClick={() => openManual('general', 'G15')}>Uniform insignia · G15</button>
        </section></details>}

      </div>

      <div role="tabpanel" id="apparel-panel-configure" aria-labelledby="apparel-tab-configure" hidden={section !== 'configure'}>
        <BackgroundPicker brand={brand} value={project.backdrop} onChange={(backdrop) => change((state) => ({ ...state, backdrop }))} />
        <section>
          <h2>Colour and fit</h2>
          <label className="field"><span className="field__label">Preview size</span><Select aria-label="Garment size" value={project.size} onChange={(size) => change((next) => ({ ...next, size }))} options={Object.keys(APPAREL_SIZES)} /><span className="field__hint">Size changes scale the garment preview. Artwork keeps its dimensions in millimetres. Confirm sizing with the supplier.</span></label>
          <span className="field__label">Garment colour <code>{project.colour.toUpperCase()}</code></span>
          <Swatches label="Garment colour" colours={swatches} value={project.colour} onPick={(colour) => change((next) => ({ ...next, colour }))} />
          <p className="mockup__note"><strong>Decoration areas follow the garment</strong>{Object.values(areas).map((area) => area.label).join(' · ')}</p>
        </section>
      </div>

      <div role="tabpanel" id="apparel-panel-artwork" aria-labelledby="apparel-tab-artwork" hidden={section !== 'artwork'}>
        <section aria-label="Artwork layers">
          <div className="mockup__heading"><h2>Artwork layers</h2><button type="button" className="button button--quiet" disabled={!logos.length || project.layers.length >= 24} onClick={addLayer}>+ Add layer</button></div>
          <DrawButtons disabled={project.layers.length >= 24} onPicture={() => choosePicture.current?.()} onDraw={(type) => addDrawing({ type, choice: drawTools[type]?.[0].value })} />
          {!logos.length && <p className="mockup__note">The open brand has no supported logo artwork. Open a brand with an approved logo to add decoration.</p>}
          <div className="mockup__layers" role="list" aria-label="Garment artwork layers">{project.layers.map((layer) => <LayerRow key={layer.id} id={layer.id} name={layer.name} type={layer.drawing?.type}
            visible={layer.visible} locked={layer.locked} selected={selected?.id === layer.id} unplaced={!apparelLayerStatus(project, layer).placed}
            detail={`${apparelAreaLabel(project.product, layer.area)} · ${rounded(layer.widthMm)} mm`}
            onSelect={() => selectLayer(layer)} onVisible={() => toggleLayer(layer.id, 'visible')} onLock={() => toggleLayer(layer.id, 'locked')} />)}</div>
        </section>
        {selected && <section>
          <h2>Selected artwork</h2>
          <div className="mockup__preview" style={{ background: project.colour }}>{selectedEntry && <img src={svgUrl(selectedEntry.make())} alt="Original selected brand artwork" />}</div>
          {selected.locked && <p className="mockup__note">This layer is locked. Unlock it to change its placement or artwork.</p>}
          {!placementState.placed && <div role="status" className="mockup__warning"><p>{placementState.reason}</p></div>}
          <label className="field"><span className="field__label">Layer name</span><input aria-label="Layer name" type="text" maxLength={80} value={selected.name} disabled={selected.locked} onChange={(event) => updateLayer({ name: event.target.value })} /></label>
          {selected.drawing ? <DrawnControls key={selected.id} drawing={selected.drawing} brand={brand} fonts={fonts} patterns={patterns} colours={swatches} disabled={selected.locked} change={changeDrawing} commit={endDrawingRun}>
            <CombineControls layer={{ ...selected, placement: apparelPlacementOf(selected) }} context={drawContext} disabled={selected.locked} exchange={exchangeDrawings} onError={(message) => status(message, true)}
              others={project.layers.filter((layer) => layer.drawing && layer.id !== selected.id && layer.area === selected.area && layer.visible && !layer.locked).map((layer) => ({ ...layer, placement: apparelPlacementOf(layer) }))} />
          </DrawnControls>
          : <label className="field"><span className="field__label">Brand artwork</span><Select aria-label="Garment brand artwork" value={selected.logo} disabled={selected.locked} onChange={(id) => { const logo = logos.find((entry) => entry.id === id); updateLayer({ logo: id, aspect: layerAspect(logo) }, true) }} options={logos.map((logo) => ({ value: logo.id, label: logo.label }))} /></label>}
          <div className="mockup__grid2">
            <label className="field"><span className="field__label">Decoration area</span><Select aria-label="Decoration area" value={selected.area} disabled={selected.locked} onChange={setArea} placeholder="Choose a new area" options={Object.entries(areas).map(([value, area]) => ({ value, label: area.label }))} /></label>
            <label className="field"><span className="field__label">Method</span><Select aria-label="Decoration method" value={selected.method} disabled={selected.locked} onChange={(method) => updateLayer({ method })} options={Object.entries(APPAREL_METHODS).map(([value, label]) => ({ value, label }))} /></label>
            {areas[selected.area] && <>
            <Numeric label="Artwork width" step={0.1} value={selected.widthMm} min={10} max={600} disabled={selected.locked} onChange={(widthMm) => updateLayer({ widthMm }, true)} />
            <div className="field"><span className="field__label">Artwork height</span><output className="apparel__dimension">{rounded(selected.widthMm / selected.aspect)} <span>mm</span></output></div>
            <Numeric label="Horizontal offset" value={selected.xMm} min={-160} max={160} disabled={selected.locked} onChange={(xMm) => updateLayer({ xMm }, true)} />
            <Numeric label="Vertical offset" value={selected.yMm} min={-170} max={170} disabled={selected.locked} onChange={(yMm) => updateLayer({ yMm }, true)} />
            <Numeric label="Artwork rotation" value={selected.rotation} min={-180} max={180} suffix="°" disabled={selected.locked} onChange={(rotation) => updateLayer({ rotation }, true)} />
            </>}
          </div>
          {areas[selected.area] && <p className="field__hint">Available area {areas[selected.area].width} × {areas[selected.area].height} mm. Offsets start at its centre. A patch adds a 5 mm border.</p>}
          <p className="field__hint">{rounded(selected.widthMm)} × {rounded(selected.widthMm / selected.aspect)} mm on the {project.size} preview. Confirm the print size with your supplier.</p>
          <div className="mockup__row">
            {areas[selected.area] && <button type="button" className="button button--quiet" disabled={selected.locked} onClick={() => updateLayer({ xMm: 0, yMm: 0, rotation: 0 }, true)}>Centre</button>}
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
          <ReviewSummary layers={project.layers} unplaced={unplaced} onArtwork={() => { selectLayer(unplaced[0]); setSection('artwork') }}
            details={[['Garment', product.label], ['Preview size / colour', `${project.size} / ${project.colour.toUpperCase()}`], ['Background', backgroundLabel(project.backdrop)], ['Model', `${asset.author} · ${asset.license}`]]} />
          <p className="field__hint">The SVG includes front and back views, any decorated sleeves, and a list of layers with dimensions and methods.</p>
          <button type="button" className="button" disabled={!modelReady} onClick={exportReview}>Export review sheet</button>
          <p className="field__hint">Use this sheet for visual approval. Confirm the garment, print limits and embroidery digitization before production.</p>
        </section>
      </div>
      </fieldset>
    </aside>
    <input disabled={exporting} ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importFile} />
    <PictureTracer brand={brand} onUse={(drawing) => addDrawing({ drawing })} useLabel="Add to the garment">{(choose) => { choosePicture.current = choose; return null }}</PictureTracer>
  </div>
}
